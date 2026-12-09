/* ==========================================================================
   Custom cursor (fine pointers only). Arrow, pad that morphs around
   interactive elements with a small magnet, and a text caret.
   Uses the page's GSAP; never initialises Lenis or GSAP itself.
   ========================================================================== */
(function () {
  'use strict';
  if (window.__cursorInit) return;
  window.__cursorInit = true;

  var mq = window.matchMedia('(hover: hover) and (pointer: fine)');
  var rmq = window.matchMedia('(prefers-reduced-motion: reduce)');
  var api = null;

  var NATIVE_SEL = 'select, option, video[controls], audio[controls], iframe, [data-cursor="native"]';
  var PAD_SEL = 'a[href], button, [role="button"], [role="link"], input[type="submit"], input[type="button"], input[type="checkbox"], input[type="radio"], label[for], summary, [data-cursor="pad"], [data-sound], .pill';
  var TEXT_SEL = 'p, li, blockquote, figcaption, dd, input:not([type]), input[type="text"], input[type="email"], input[type="search"], input[type="url"], textarea, [contenteditable="true"], [data-cursor="text"]';

  function init() {
    if (api || !mq.matches || !window.gsap) return;
    try { api = create(); } catch (err) { destroyAfterError(); }
  }

  function destroyAfterError() {
    document.documentElement.classList.remove('has-cursor');
    var el = document.getElementById('cursor');
    if (el) el.remove();
    api = null;
  }

  function create() {
    var gsap = window.gsap;
    var ac = new AbortController();
    var sig = { signal: ac.signal };
    var passive = { signal: ac.signal, passive: true };
    var reduced = rmq.matches;
    var D = function (d) { return reduced ? 0 : d; };

    var root = document.createElement('div');
    root.id = 'cursor';
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML =
      '<div class="c-pad"></div>' +
      '<div class="c-ibeam"></div>' +
      '<div class="c-arrow"><svg viewBox="0 0 400 520"><path d="M20 20 L378 358 L166 364 L20 500 Z" fill="#111111" stroke="#F4F4F2" stroke-width="24" stroke-linejoin="round" paint-order="stroke"/></svg></div>';
    document.body.appendChild(root);
    var arrow = root.querySelector('.c-arrow');
    var pad = root.querySelector('.c-pad');
    var ibeam = root.querySelector('.c-ibeam');

    gsap.set(arrow, { transformOrigin: '0 0' });
    gsap.set(pad, { transformOrigin: '50% 50%' });

    var ax = gsap.quickTo(arrow, 'x', { duration: D(0.18), ease: 'expo.out' });
    var ay = gsap.quickTo(arrow, 'y', { duration: D(0.18), ease: 'expo.out' });
    var ix = gsap.quickTo(ibeam, 'x', { duration: D(0.18), ease: 'expo.out' });
    var iy = gsap.quickTo(ibeam, 'y', { duration: D(0.18), ease: 'expo.out' });
    var px = gsap.quickTo(pad, 'x', { duration: D(0.3), ease: 'expo.out' });
    var py = gsap.quickTo(pad, 'y', { duration: D(0.3), ease: 'expo.out' });
    var pw = gsap.quickTo(pad, 'width', { duration: D(0.3), ease: 'expo.out' });
    var ph = gsap.quickTo(pad, 'height', { duration: D(0.3), ease: 'expo.out' });
    var lastRad = -1;
    var pr = function (rad) {
      if (Math.abs(rad - lastRad) < 0.5) return;
      lastRad = rad;
      gsap.to(pad, { borderRadius: rad + 'px', duration: D(0.3), ease: 'expo.out', overwrite: 'auto' });
    };

    var mouse = { x: -100, y: -100 };
    var seen = false, visible = false;
    var state = 'default';
    var target = null;        // current pad target or text element
    var magnet = null;        // { el, proxy }

    function setState(next, el) {
      if (next === state && el === target) return;
      state = next; target = el;
      if (magnet && magnet.el !== el) releaseMagnet();

      var big = false;
      if (next === 'pad') {
        var r = el.getBoundingClientRect();
        big = r.width > 480 || r.height > window.innerHeight * 0.5;
      }
      var showArrow = next === 'default' || (next === 'pad' && big);
      var showPad = next === 'pad' && !big;

      gsap.to(arrow, { opacity: showArrow && visible ? 1 : 0, scale: next === 'pad' && big ? 1.15 : (showArrow ? 1 : 0.6), duration: D(0.2), ease: 'expo.out', overwrite: 'auto' });
      gsap.to(pad, { opacity: showPad && visible ? 1 : 0, duration: D(0.2), ease: 'expo.out', overwrite: 'auto' });
      gsap.to(ibeam, { opacity: next === 'text' && visible ? 1 : 0, duration: D(0.2), ease: 'expo.out', overwrite: 'auto' });

      if (next === 'text') {
        var fs = parseFloat(getComputedStyle(el).fontSize) || 16;
        var h = Math.max(16, Math.min(48, fs * 1.25));
        gsap.set(ibeam, { height: h, yPercent: -50 });
      }
      if (showPad) startMagnet(el);
      active = showPad ? el : null;
    }

    var active = null;
    function padRect(el) {
      var r = el.getBoundingClientRect();
      var off = magnet && magnet.el === el ? magnet.proxy : { x: 0, y: 0 };
      return { left: r.left - off.x, top: r.top - off.y, width: r.width, height: r.height };
    }
    function updatePad(instant) {
      if (!active) return;
      if (!active.isConnected) { setState('default', null); return; }
      var r = active.getBoundingClientRect();
      var w = r.width + 16, h = r.height + 8;
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var dx = (mouse.x - cx) * 0.15, dy = (mouse.y - cy) * 0.15;
      dx = Math.max(-6, Math.min(6, dx)); dy = Math.max(-6, Math.min(6, dy));
      var cs = getComputedStyle(active);
      var br = parseFloat(cs.borderTopLeftRadius) || 0;
      var rad = (br >= 999 || br > r.height / 2) ? h / 2 : br + 8;
      rad = Math.max(8, rad);
      var x = cx + dx - w / 2, y = cy + dy - h / 2;
      if (instant || reduced) {
        lastRad = rad;
        gsap.set(pad, { x: x, y: y, width: w, height: h, borderRadius: rad + 'px' });
      } else { px(x); py(y); pw(w); ph(h); pr(rad); }
    }

    function startMagnet(el) {
      if (reduced || el.dataset.cursor === 'no-magnet') return;
      if (magnet && magnet.el === el) return;
      var r = el.getBoundingClientRect();
      if (r.width > 240 || r.height > 80) return;
      var inlineT = el.style.translate;
      if ((inlineT && inlineT !== 'none') || (getComputedStyle(el).translate && getComputedStyle(el).translate !== 'none')) return;
      magnet = { el: el, proxy: { x: 0, y: 0 } };
    }
    function driveMagnet() {
      if (!magnet) return;
      var m = magnet, r = padRect(m.el);
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var tx = Math.max(-6, Math.min(6, (mouse.x - cx) * 0.25));
      var ty = Math.max(-6, Math.min(6, (mouse.y - cy) * 0.25));
      gsap.to(m.proxy, {
        x: tx, y: ty, duration: 0.4, ease: 'expo.out', overwrite: true,
        onUpdate: function () { m.el.style.translate = m.proxy.x.toFixed(2) + 'px ' + m.proxy.y.toFixed(2) + 'px'; }
      });
    }
    function releaseMagnet() {
      if (!magnet) return;
      var m = magnet; magnet = null;
      gsap.to(m.proxy, {
        x: 0, y: 0, duration: 0.5, ease: 'expo.out', overwrite: true,
        onUpdate: function () { m.el.style.translate = m.proxy.x.toFixed(2) + 'px ' + m.proxy.y.toFixed(2) + 'px'; },
        onComplete: function () { m.el.style.translate = ''; }
      });
    }

    function resolve() {
      var el = document.elementFromPoint(mouse.x, mouse.y);
      if (!el || el === document.documentElement) { setState('default', null); return; }
      if (el.closest(NATIVE_SEL)) { setState('native', el.closest(NATIVE_SEL)); return; }
      var p = el.closest(PAD_SEL);
      if (p && !p.closest('[data-cursor="arrow"]') && p.getAttribute('aria-disabled') !== 'true' && !p.disabled) {
        if (p !== target) {
          var wasPad = state === 'pad' && !!active;
          setState('pad', p);
          updatePad(!wasPad);
        }
        return;
      }
      var t = el.closest(TEXT_SEL);
      if (t && !t.closest('[data-cursor="arrow"]')) { setState('text', t); return; }
      setState('default', null);
    }

    function show() {
      visible = true;
      setStateForce();
    }
    function hide() {
      visible = false;
      gsap.to([arrow, pad, ibeam], { opacity: 0, duration: D(0.2), overwrite: 'auto' });
    }
    function setStateForce() {
      var s = state, t = target;
      state = '__'; target = undefined;
      setState(s, t || null);
    }

    function onMove(e) {
      mouse.x = e.clientX; mouse.y = e.clientY;
      if (!seen || !visible) {
        seen = true;
        document.documentElement.classList.add('has-cursor');
        gsap.set([arrow], { x: mouse.x, y: mouse.y });
        gsap.set([ibeam], { x: mouse.x, y: mouse.y });
        ax(mouse.x); ay(mouse.y); ix(mouse.x); iy(mouse.y);
        ax.tween && ax.tween.progress(1); ay.tween && ay.tween.progress(1);
        visible = true;
        resolve();
        setStateForce();
        return;
      }
      ax(mouse.x); ay(mouse.y); ix(mouse.x); iy(mouse.y);
      resolve();
      if (magnet) driveMagnet();
    }

    function onDown() {
      gsap.to(arrow, { scale: (state === 'pad' ? 1.15 : 1) * 0.86, duration: D(0.2), ease: 'expo.out', overwrite: 'auto' });
      gsap.to(pad, { scale: 0.96, duration: D(0.2), ease: 'expo.out', overwrite: 'auto' });
    }
    function onUp() {
      var big = state === 'pad' && !active;
      gsap.to(arrow, { scale: big ? 1.15 : (state === 'default' ? 1 : 0.6), duration: D(0.4), ease: 'expo.out', overwrite: 'auto' });
      gsap.to(pad, { scale: 1, duration: D(0.4), ease: 'expo.out', overwrite: 'auto' });
    }

    var scrollQueued = false;
    function onScroll() {
      if (!seen || scrollQueued) return;
      scrollQueued = true;
      requestAnimationFrame(function () { scrollQueued = false; if (api) resolve(); });
    }

    function tick() { if (active) updatePad(false); }
    gsap.ticker.add(tick);

    window.addEventListener('pointermove', onMove, passive);
    window.addEventListener('pointerdown', onDown, passive);
    window.addEventListener('pointerup', onUp, passive);
    document.addEventListener('mouseleave', hide, sig);
    document.documentElement.addEventListener('mouseleave', hide, sig);
    window.addEventListener('blur', hide, sig);
    document.addEventListener('visibilitychange', function () { if (document.hidden) hide(); }, sig);
    if (window.__lenis) window.__lenis.on('scroll', onScroll);
    else window.addEventListener('scroll', onScroll, passive);

    return {
      destroy: function () {
        ac.abort();
        gsap.ticker.remove(tick);
        if (window.__lenis && window.__lenis.off) window.__lenis.off('scroll', onScroll);
        if (magnet) { magnet.el.style.translate = ''; magnet = null; }
        root.remove();
        document.documentElement.classList.remove('has-cursor');
      }
    };
  }

  function destroy() { if (api) { api.destroy(); api = null; } }

  function boot() {
    init();
    mq.addEventListener('change', function () { mq.matches ? init() : destroy(); });
    rmq.addEventListener('change', function () { destroy(); init(); });
    window.addEventListener('pageshow', function (e) { if (e.persisted) init(); });
    window.addEventListener('pagehide', function (e) { if (!e.persisted) destroy(); });
  }

  if (window.__siteReady) boot();
  else document.addEventListener('site:ready', boot, { once: true });
})();
