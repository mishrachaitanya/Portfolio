/* ==========================================================================
   Sound: off by default. One AudioContext, created only after the visitor
   turns sound on. Decorative only — nothing is conveyed by sound alone.
   Hotspots: data-sound="tv" | "phone" | "paper".
   ========================================================================== */
(function () {
  'use strict';
  if (window.__soundInit) return;
  window.__soundInit = true;

  var FILES = {
    crtOn: 'audio/crt-on.mp3',
    crtOff: 'audio/crt-off.mp3',
    staticLoop: 'audio/tv-static-loop.mp3',
    ring: 'audio/phone-ring-1970.mp3',
    ringCycle: 'audio/phone-ring-cycle.mp3',
    paper: 'audio/paper-rustle.mp3'
  };
  var KEY = 'cm-sound';
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');

  var ctx = null, master = null, buffers = {}, loading = null;
  var enabled = false;
  var tvLoop = null;          // { src, gain }
  var phone = null;           // { src, count, stopped }
  var cooldown = { ring: 0, paper: 0 };

  function readPref() { try { return localStorage.getItem(KEY) === 'on'; } catch (e) { return false; } }
  function writePref(v) { try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch (e) { /* storage blocked */ } }

  function ensureContext() {
    if (ctx) return Promise.resolve();
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return Promise.resolve();
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(ctx.destination);
    loading = Promise.all(Object.keys(FILES).map(function (k) {
      return fetch(FILES[k])
        .then(function (r) { if (!r.ok) throw new Error(); return r.arrayBuffer(); })
        .then(function (ab) { return new Promise(function (res, rej) { ctx.decodeAudioData(ab, res, rej); }); })
        .then(function (buf) { buffers[k] = buf; })
        .catch(function () { /* skip silently */ });
    }));
    return loading;
  }

  function play(name, gain, opts) {
    if (!enabled || !ctx || !buffers[name]) return null;
    try {
      if (ctx.state === 'suspended') ctx.resume();
      var src = ctx.createBufferSource();
      var g = ctx.createGain();
      src.buffer = buffers[name];
      g.gain.value = gain;
      src.connect(g); g.connect(master);
      if (opts && opts.loop) { src.loop = true; src.loopStart = 0; src.loopEnd = opts.loopEnd || src.buffer.duration; }
      src.start(0);
      return { src: src, gain: g };
    } catch (e) { return null; }
  }

  /* ---------- TV ---------- */
  function tvOn() {
    if (!enabled) return;
    play('crtOn', 0.6);
    stopLoop(0);
    var start = function () {
      if (!enabled) return;
      var n = play('staticLoop', 0, { loop: true, loopEnd: 6.0 });
      if (!n) return;
      var t = ctx.currentTime;
      n.gain.gain.setValueAtTime(0, t);
      n.gain.gain.linearRampToValueAtTime(0.18, t + 0.4);
      tvLoop = n;
    };
    setTimeout(start, 650);
  }
  function stopLoop(fade) {
    if (!tvLoop || !ctx) { tvLoop = null; return; }
    var n = tvLoop; tvLoop = null;
    try {
      var t = ctx.currentTime;
      n.gain.gain.cancelScheduledValues(t);
      n.gain.gain.setValueAtTime(n.gain.gain.value, t);
      n.gain.gain.linearRampToValueAtTime(0, t + (fade || 0.001));
      n.src.stop(t + (fade || 0.001) + 0.02);
    } catch (e) { /* already stopped */ }
  }
  function tvOff() {
    var had = !!tvLoop;
    stopLoop(0.25);
    if (had || enabled) play('crtOff', 0.5);
  }

  /* ---------- Phone ---------- */
  function stopPhone() {
    if (phone) { phone.stopped = true; try { phone.src.stop(); } catch (e) {} phone = null; }
  }
  function ringOnce() {
    var now = performance.now();
    if (now < cooldown.ring || phone) return;
    cooldown.ring = now + 2000;
    var n = play('ring', 0.35);
    if (n) { phone = { src: n.src, stopped: false }; n.src.onended = function () { phone = null; }; }
  }
  function ringCycle() {
    if (phone) { stopPhone(); return; }
    var count = 0;
    var p = { stopped: false, src: null };
    phone = p;
    (function next() {
      if (p.stopped || !enabled) { if (phone === p) phone = null; return; }
      var n = play('ringCycle', 0.5);
      if (!n) { phone = null; return; }
      p.src = n.src;
      n.src.onended = function () { count++; if (count < 2 && !p.stopped) next(); else if (phone === p) phone = null; };
    })();
  }

  /* ---------- Paper ---------- */
  function rustle() {
    var now = performance.now();
    if (now < cooldown.paper) return;
    cooldown.paper = now + 1200;
    play('paper', 0.4);
  }

  function stopAll() {
    stopLoop(0);
    stopPhone();
  }

  /* ---------- Toggle ---------- */
  function setEnabled(v, fromClick) {
    enabled = v;
    writePref(v);
    toggles().forEach(function (b) {
      b.setAttribute('aria-pressed', String(v));
      var label = b.querySelector('.sound-label');
      if (label) label.textContent = v ? 'Sound on' : 'Sound off';
      var text = b.querySelector('[data-sound-text]');
      if (text) text.textContent = v ? 'Sound on' : 'Turn sound on';
    });
    if (!v) { stopAll(); return; }
    if (fromClick) {
      ensureContext().then(function () {
        if (ctx && ctx.state === 'suspended') ctx.resume();
        // If the TV is already playing, start its loop now
        var tv = document.querySelector('[data-tv].is-on');
        if (tv && enabled && !tvLoop) tvOn();
      });
    }
  }

  function toggles() { return Array.prototype.slice.call(document.querySelectorAll('#sound-toggle, [data-sound-toggle]')); }

  function bind() {
    toggles().forEach(function (b) {
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () { setEnabled(!enabled, true); });
    });

    // Browsers only allow audio after a click or key press. If the visitor turned sound on
    // during an earlier visit, switch it back on at their first click or key press this visit.
    if (readPref()) {
      var resume = function (e) {
        document.removeEventListener('click', resume, true);
        document.removeEventListener('keydown', resume, true);
        if (e.target.closest && e.target.closest('#sound-toggle, [data-sound-toggle]')) return; // the toggle handles itself
        if (!enabled) setEnabled(true, true);
      };
      document.addEventListener('click', resume, true);
      document.addEventListener('keydown', resume, true);
    }

    // Hover sounds (fine pointers only), delegated
    document.addEventListener('pointerover', function (e) {
      if (!enabled || !fine.matches || e.pointerType !== 'mouse') return;
      var el = e.target.closest && e.target.closest('[data-sound]');
      if (!el || (e.relatedTarget && el.contains(e.relatedTarget))) return;
      if (el.dataset.sound === 'phone') ringOnce();
      else if (el.dataset.sound === 'paper') rustle();
    }, { passive: true });

    // Click / tap / keyboard activation (Enter on links fires click)
    document.addEventListener('click', function (e) {
      if (!enabled) return;
      var el = e.target.closest && e.target.closest('[data-sound]');
      if (!el) return;
      if (el.dataset.sound === 'phone') { stopPhone(); ringCycle(); }
      else if (el.dataset.sound === 'paper') { cooldown.paper = 0; rustle(); }
    });

    document.addEventListener('visibilitychange', function () { if (document.hidden) stopAll(); });
    window.addEventListener('pagehide', stopAll);
  }

  window.siteSound = {
    tvOn: tvOn,
    tvOff: tvOff,
    ring: function () { if (enabled) { stopPhone(); ringCycle(); } },
    get enabled() { return enabled; },
    // For debugging: whether audio is running and how many sound files have loaded
    get state() { return { context: ctx ? ctx.state : 'none', loaded: Object.keys(buffers).length + '/' + Object.keys(FILES).length }; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
