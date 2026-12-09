/* ==========================================================================
   Chaitanya Mishra — portfolio motion + interaction
   One Lenis + GSAP + ScrollTrigger setup. One easing (expo.out ≈
   cubic-bezier(0.22, 1, 0.36, 1)). Content is complete without JS; this
   file only adds motion and the TV / desk behaviour.
   ========================================================================== */
(function () {
  'use strict';

  var doc = document.documentElement;
  var gsap = window.gsap;
  var ST = window.ScrollTrigger;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var EASE = 'expo.out';
  var lenis = null;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function navH() { return parseFloat(getComputedStyle(doc).getPropertyValue('--nav-h')) || 72; }
  function safe(name, fn) { try { fn(); } catch (err) { if (window.console) console.warn('[site] ' + name + ' skipped:', err); } }
  function ready() {
    doc.classList.remove('intro-pending');
    window.__siteReady = true;
    document.dispatchEvent(new Event('site:ready'));
  }

  /* Without GSAP (CDN blocked) the page stays fully readable and static. */
  if (!gsap || !ST) {
    doc.classList.remove('intro-pending');
    safe('form', initForm);
    safe('menu', initMenuBasic);
    return;
  }
  gsap.registerPlugin(ST);
  gsap.defaults({ ease: EASE });

  /* ---------- Smooth scroll ---------- */
  safe('lenis', function () {
    if (reduced || !window.Lenis) return;
    lenis = new window.Lenis({ lerp: 0.08, smoothWheel: true });
    lenis.on('scroll', ST.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
    window.__lenis = lenis;
  });

  function scrollToTarget(target) {
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return;
    var offset = el.matches('.stack-card, .tv-scene, #main') ? 0 : -navH() + 1;
    if (el.id === 'main' || el.id === 'top') { lenis ? lenis.scrollTo(0, { duration: 1.4 }) : window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); }
    else if (lenis) lenis.scrollTo(el, { offset: offset, duration: 1.4 });
    else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset, behavior: reduced ? 'auto' : 'smooth' });
    // Move focus for keyboard and screen-reader users
    if (!el.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|TEXTAREA|SELECT|SUMMARY)$/.test(el.tagName)) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var hash = a.getAttribute('href');
    if (hash.length < 2) return;
    var el = document.querySelector(hash);
    if (!el) return;
    e.preventDefault();
    closeMenu && closeMenu();
    // Open a research channel's notes when jumping to it
    var det = el.querySelector && el.querySelector('details');
    if (det && el.classList.contains('channel')) det.open = true;
    scrollToTarget(el);
    if (history.replaceState) history.replaceState(null, '', hash);
  });

  /* The pinned TV adds scroll distance, so it is created before any trigger below it. */
  safe('tv', initTV);

  /* ---------- Nav: scrolled state + active section ---------- */
  var closeMenu = null;
  safe('nav', function () {
    var nav = $('.nav');
    ST.create({ start: 24, end: 'max', onToggle: function (s) { nav.classList.toggle('is-scrolled', s.isActive); } });
    $$('.nav__pills .pill').forEach(function (pill) {
      var sec = document.querySelector(pill.getAttribute('href'));
      if (!sec) return;
      ST.create({
        trigger: sec, start: 'top 45%', end: 'bottom 45%',
        onToggle: function (s) { pill.classList.toggle('is-active', s.isActive); }
      });
    });
  });

  /* ---------- Mobile menu (dropdown with blur-to-clear) ---------- */
  safe('menu', function () {
    var btn = $('#menu-toggle'), panel = $('#menu-panel');
    if (!btn || !panel) return;
    var links = $$('a', panel);
    var open = false;
    function show() {
      open = true; panel.hidden = false; btn.setAttribute('aria-expanded', 'true');
      gsap.fromTo(panel, { opacity: 0, y: -10, scale: 0.96, filter: 'blur(8px)' }, { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: reduced ? 0 : 0.45, ease: EASE, clearProps: 'filter' });
      gsap.fromTo(links, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: reduced ? 0 : 0.45, stagger: 0.05, ease: EASE });
      lenis && lenis.stop();
    }
    function hide(focusBtn) {
      if (!open) return;
      open = false; btn.setAttribute('aria-expanded', 'false');
      lenis && lenis.start();
      gsap.to(panel, { opacity: 0, y: -10, scale: 0.96, filter: 'blur(8px)', duration: reduced ? 0 : 0.3, ease: EASE, onComplete: function () { panel.hidden = true; gsap.set(panel, { clearProps: 'all' }); } });
      if (focusBtn) btn.focus();
    }
    closeMenu = function () { hide(false); };
    btn.addEventListener('click', function () { open ? hide(false) : show(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(true); });
    document.addEventListener('pointerdown', function (e) { if (open && !panel.contains(e.target) && !btn.contains(e.target)) hide(false); });
    window.addEventListener('resize', function () { if (open && window.innerWidth > 1080) hide(false); });
  });

  /* ---------- Split headings into masked words ---------- */
  function splitWords(el) {
    if (el.dataset.splitDone) return;
    el.dataset.splitDone = '1';
    var label = el.textContent.replace(/\s+/g, ' ').trim();
    var nodes = Array.prototype.slice.call(el.childNodes);
    el.textContent = '';
    nodes.forEach(function (n) {
      if (n.nodeType === 3) {
        n.textContent.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { el.appendChild(document.createTextNode(' ')); return; }
          var w = document.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true');
          var wi = document.createElement('span'); wi.className = 'wi'; wi.textContent = part;
          w.appendChild(wi); el.appendChild(w);
        });
      } else {
        el.appendChild(n);
      }
    });
    el.setAttribute('aria-label', label);
  }

  /* ---------- Hero ---------- */
  safe('hero', function () {
    var lines = $$('.hero__title .mask__in');
    var fades = $$('[data-hero-fade]');
    var pill = $('.wave-pill');
    var scrollBtn = $('.hero__scroll');
    var nav = $('.nav__inner');

    if (reduced) {
      gsap.from([nav].concat(lines, fades, pill), { opacity: 0, duration: 0.6, ease: 'none' });
      return;
    }

    gsap.set(nav, { y: -40, opacity: 0 });
    gsap.set(lines, { yPercent: 110, filter: 'blur(12px)' });
    gsap.set(pill, { scale: 0, opacity: 0 });
    gsap.set(fades, { y: 24, opacity: 0, filter: 'blur(8px)' });

    var tl = gsap.timeline({ paused: true, defaults: { ease: EASE } });
    tl.to(nav, { y: 0, opacity: 1, duration: 1.1 }, 0)
      .to(lines, { yPercent: 0, filter: 'blur(0px)', duration: 1.4, stagger: 0.12 }, 0.1)
      .to(pill, { scale: 1, opacity: 1, duration: 1.1, ease: 'back.out(1.7)' }, 0.55)
      .to(fades, { y: 0, opacity: 1, filter: 'blur(0px)', duration: 1.1, stagger: 0.08, clearProps: 'filter' }, 0.8)
      .from(scrollBtn, { scale: 0, duration: 0.9, ease: 'back.out(1.7)' }, 1.1)
      .add(function () {
        gsap.to(scrollBtn.querySelector('svg'), { y: 6, duration: 1.1, ease: 'sine.inOut', yoyo: true, repeat: -1 });
      });

    var go = function () { tl.play(); };
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(go, go);

    // Scroll parallax
    var hero = $('.hero');
    var st = { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6 };
    // Layered drift: headline lines at slightly different speeds, side copy faster
    gsap.utils.toArray('.hero__title .hero__line').forEach(function (l, i) {
      gsap.to(l, { yPercent: -20 - i * 12, ease: 'none', scrollTrigger: st });
    });
    gsap.to('.hero__side', { y: -120, ease: 'none', scrollTrigger: st });
    gsap.to('.hero__grid', { opacity: 0.25, scale: 0.96, filter: 'blur(6px)', ease: 'none', scrollTrigger: { trigger: hero, start: 'center top', end: 'bottom top', scrub: 0.6 } });

    // Pointer micro-parallax
    if (finePointer) {
      var t1 = gsap.quickTo('.hero__title', 'x', { duration: 0.8, ease: EASE });
      var t2 = gsap.quickTo('.hero__title', 'y', { duration: 0.8, ease: EASE });
      var p1 = gsap.quickTo(pill, 'x', { duration: 0.8, ease: EASE });
      var p2 = gsap.quickTo(pill, 'y', { duration: 0.8, ease: EASE });
      hero.addEventListener('pointermove', function (e) {
        var nx = e.clientX / window.innerWidth - 0.5, ny = e.clientY / window.innerHeight - 0.5;
        t1(nx * -12); t2(ny * -8); p1(nx * 14); p2(ny * 10);
      });
    }
  });

  /* ---------- Hero waveform pill (speech-like signal) ---------- */
  safe('wave', function () {
    var canvas = $('.wave-pill__canvas');
    if (!canvas) return;
    var c = canvas.getContext('2d');
    var w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), t = 0, running = false, energy = 0;
    function size() {
      w = canvas.offsetWidth; h = canvas.offsetHeight;   // layout size, unaffected by the intro scale
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function draw() {
      if (!w) return;
      c.clearRect(0, 0, w, h);
      var bars = Math.max(18, Math.round(w / 7));
      var gap = w / bars, bw = Math.max(2, gap * 0.42);
      c.fillStyle = '#111111';
      for (var i = 0; i < bars; i++) {
        var x = (i + 0.5) * gap;
        var u = i / bars;
        // syllable-like envelope travelling across the pill
        var env = Math.pow(Math.sin(Math.PI * u), 0.8) * (0.55 + 0.45 * Math.sin(u * 7.1 - t * 1.7) * Math.sin(u * 3.3 + t * 0.9));
        var a = Math.abs(env) * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.7 + t * 6.3)));
        a = Math.min(1, a * (1 + energy));
        var bh = Math.max(2, a * h * 0.72);
        c.beginPath();
        if (c.roundRect) c.roundRect(x - bw / 2, h / 2 - bh / 2, bw, bh, bw / 2); else c.rect(x - bw / 2, h / 2 - bh / 2, bw, bh);
        c.fill();
      }
    }
    function tick(time, dt) { t += (dt || 16) / 1000; energy *= 0.94; draw(); }
    size(); draw();
    if (reduced) return;
    var io = new IntersectionObserver(function (es) {
      var vis = es[0].isIntersecting;
      if (vis && !running) { gsap.ticker.add(tick); running = true; }
      else if (!vis && running) { gsap.ticker.remove(tick); running = false; }
    });
    io.observe(canvas);
    window.addEventListener('resize', function () { size(); draw(); });
    document.addEventListener('pointermove', function (e) {
      var r = canvas.getBoundingClientRect();
      var d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
      if (d < 220) energy = Math.min(0.9, energy + 0.05);
    }, { passive: true });
  });

  /* ---------- Statement poster: scroll-read ---------- */
  safe('poster', function () {
    var quote = $('[data-poster]');
    if (!quote) return;
    var words = $$('.pw', quote);
    var marks = $$('.mk', quote);
    var lines = $$('.poster__line', quote);
    if (reduced) return;
    gsap.set(words, { color: '#CFCFCB' });
    gsap.set(marks, { opacity: 0, scale: 0.6 });
    gsap.set(lines, { '--s': 0 });
    gsap.to(lines, { '--s': 1, duration: 1.2, stagger: 0.1, ease: EASE, scrollTrigger: { trigger: quote, start: 'top 85%', once: true } });
    var tl = gsap.timeline({ scrollTrigger: { trigger: quote, start: 'top 75%', end: 'bottom 45%', scrub: 1 } });
    words.forEach(function (w, i) {
      tl.to(w, { color: '#111111', duration: 1, ease: 'none' }, i);
      var mk = w.querySelector('.mk');
      if (mk) tl.to(mk, { opacity: 1, scale: 1, duration: 0.6, ease: 'none' }, i + 0.6);
    });
    gsap.matchMedia().add('(min-width: 900px)', function () {
      lines.forEach(function (l, i) {
        gsap.fromTo(l, { x: i % 2 ? -30 : 30 }, { x: i % 2 ? 30 : -30, ease: 'none', scrollTrigger: { trigger: quote, start: 'top bottom', end: 'bottom top', scrub: 1 } });
      });
    });
  });

  /* ---------- Section headings + generic reveals ---------- */
  safe('reveals', function () {
    $$('[data-split]').forEach(function (el) {
      splitWords(el);
      if (reduced) return;
      var wis = $$('.wi', el);
      gsap.set(wis, { yPercent: 110, filter: 'blur(12px)' });
      ST.create({
        trigger: el, start: 'top 85%', once: true,
        onEnter: function () { gsap.to(wis, { yPercent: 0, filter: 'blur(0px)', duration: 1.3, stagger: 0.06, ease: EASE, clearProps: 'filter' }); }
      });
    });

    var items = $$('[data-reveal]');
    if (reduced) {
      gsap.set(items, { opacity: 0 });
      ST.batch(items, { start: 'top 90%', once: true, onEnter: function (b) { gsap.to(b, { opacity: 1, duration: 0.4, ease: 'none' }); } });
      return;
    }
    gsap.set(items, { opacity: 0, y: 60, scale: 0.98, filter: 'blur(12px)' });
    ST.batch(items, {
      start: 'top 85%', once: true,
      onEnter: function (b) { gsap.to(b, { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 1.2, stagger: 0.1, ease: EASE, clearProps: 'filter,transform' }); }
    });
  });

  /* ---------- Selected work: stacked cards ---------- */
  safe('work', function () {
    var cards = $$('.stack-card');
    if (!cards.length) return;
    var counter = $('.work__counter'), track = $('.work__counter-track');

    // Prepare diagram lines to draw in
    cards.forEach(function (card) {
      var paths = $$('.ln:not(.dash), .pay', card);
      var text = $$('.stack-card__idx, .stack-card__title, .stack-card__for, .stack-card__lede, .stack-card__sub, .dash-list li, .stack-card__stack', card);
      var frame = $('.diagram', card);
      if (reduced) return;
      paths.forEach(function (p) {
        var len = p.getTotalLength ? p.getTotalLength() : 400;
        gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
      });
      gsap.set(text, { opacity: 0, y: 24, filter: 'blur(8px)' });
      gsap.set(frame, { clipPath: 'inset(100% 0% 0% 0%)' });
      ST.create({
        trigger: card, start: 'top 70%', once: true,
        onEnter: function () {
          gsap.to(text, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.1, stagger: 0.06, ease: EASE, clearProps: 'filter' });
          gsap.to(frame, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: EASE, delay: 0.15 });
          gsap.to(paths, { strokeDashoffset: 0, duration: 1.6, stagger: 0.05, ease: EASE, delay: 0.45 });
        }
      });
    });

    var mm = gsap.matchMedia();
    mm.add('(min-width: 901px) and (prefers-reduced-motion: no-preference)', function () {
      cards.forEach(function (card, i) {
        var next = cards[i + 1];
        if (!next) return;
        gsap.to(card, {
          scale: 0.94, opacity: 0.5, filter: 'blur(6px)', ease: 'none',
          scrollTrigger: { trigger: next, start: 'top bottom', end: function () { return 'top ' + navH() + 'px'; }, scrub: 1 }
        });
      });
      ST.create({
        trigger: '.stack', start: 'top 60%', end: 'bottom 40%',
        onToggle: function (s) { counter.classList.toggle('is-visible', s.isActive); }
      });
      cards.forEach(function (card, i) {
        ST.create({
          trigger: card, start: 'top center', end: 'bottom center',
          onToggle: function (s) { if (s.isActive) track.style.transform = 'translateY(' + (-i * 1.5) + 'em)'; }
        });
      });
    });
  });

  /* ---------- Engineering evidence: count up ---------- */
  safe('metrics', function () {
    if (reduced) return;
    $$('[data-count]').forEach(function (el) {
      var end = parseFloat(el.dataset.count), dec = parseInt(el.dataset.decimals || '0', 10);
      var o = { v: 0 };
      el.textContent = (0).toFixed(dec);
      ST.create({
        trigger: el, start: 'top 85%', once: true,
        onEnter: function () {
          gsap.to(o, { v: end, duration: 1.8, ease: EASE, onUpdate: function () { el.textContent = o.v.toFixed(dec); } });
        }
      });
    });
  });

  /* ==========================================================================
     The research TV
     ========================================================================== */

  function initTV() {
    var scene = $('[data-tv-scene]');
    if (!scene) return;
    var tv = $('[data-tv]', scene);
    var stage = $('.tv-stage', scene);
    var picture = $('[data-tv-picture]', scene);
    var noise = $('[data-tv-noise]', scene);
    var beam = $('[data-tv-beam]', scene);
    var osd = $('[data-tv-osd]', scene);
    var chEl = $('[data-tv-ch]', scene), titleEl = $('[data-tv-title]', scene), metaEl = $('[data-tv-meta]', scene), stateEl = $('[data-tv-state]', scene);
    var visit = $('[data-tv-visit]', scene);
    var progress = $('[data-tv-progress]', scene);
    var live = $('[data-tv-live]', scene);
    var btnPrev = $('[data-tv-prev]', scene), btnNext = $('[data-tv-next]', scene), btnPlay = $('[data-tv-play]', scene), btnPower = $('[data-tv-power]', scene);
    var SLIDE_TIME = 6;

    // Starburst (14 points)
    (function () {
      var poly = $('.tv-burst polygon', scene); if (!poly) return;
      var pts = [], n = 14;
      for (var i = 0; i < n * 2; i++) {
        var r = i % 2 ? 72 : 100, a = (Math.PI * i) / n - Math.PI / 2;
        pts.push((100 + r * Math.cos(a)).toFixed(1) + ',' + (100 + r * Math.sin(a)).toFixed(1));
      }
      poly.setAttribute('points', pts.join(' '));
    })();

    var works = [
      { title: 'IndicTTS deepfake detection', meta: 'Competition · Audio ML · 16 languages', href: '#ch-indictts', svg: slideSpeech() },
      { title: 'Multilingual sentiment', meta: 'LLM fine-tuning · 13 languages', href: '#ch-sentiment', svg: slideLora() },
      { title: 'Low-light enhancement', meta: 'Restoration · Denoise + 4× SR', href: '#ch-lowlight', svg: slideLowLight() },
      { title: 'Depth in low light', meta: 'Monocular depth estimation', href: '#ch-depth', svg: slideDepth() },
      { title: 'Mosquito detection', meta: 'Object detection · Screening aid', href: '#ch-mosquito', svg: slideMosquito() },
      { title: 'Offline RAG over sheets', meta: 'Exploration · Local LLMs', href: '#ch-rag', svg: slideRag() }
    ];
    picture.innerHTML = works.map(function (w, i) {
      return '<figure class="tv-slide' + (i === 0 ? ' is-active' : '') + '" aria-hidden="true">' + w.svg + '</figure>';
    }).join('');
    var slides = $$('.tv-slide', picture);

    var on = false, busy = false, playing = !reduced, hoverPaused = false, idx = 0, prog = null, osdTimer = null;

    /* First-visit tutorial: hold on CH 01 and point at the next key until the visitor presses it
       (or 12s pass, then the loop starts but the hint stays until a press). Remembered per browser. */
    var COACH_KEY = 'cm-tv-coached';
    var coach = $('[data-tv-coach]', scene);
    var coachDone = (function () { try { return localStorage.getItem(COACH_KEY) === '1'; } catch (e) { return false; } })();
    var coachShown = false, waiting = false, waitTimer = null;
    function stateText() { return waiting ? '› Press next' : (playing ? '▶ Auto' : '❚❚ Paused'); }
    function placeCoach() { if (coach) coach.style.left = (btnNext.offsetLeft + btnNext.offsetWidth / 2) + 'px'; }
    function showCoach() {
      if (coachDone || coachShown || !coach) return;
      coachShown = true; waiting = true;
      placeCoach();
      btnNext.classList.add('is-coached');
      scene.classList.add('is-coaching');
      stateEl.textContent = stateText();
      live.textContent = 'Channel ' + (idx + 1) + ': ' + works[idx].title + '. Use the next channel button to see the other projects.';
      gsap.set(coach, { visibility: 'visible' });
      gsap.fromTo(coach, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: reduced ? 0 : 0.6, ease: EASE, delay: reduced ? 0 : 0.3 });
      gsap.fromTo($('.tv-coach__line', coach), { scaleY: 0 }, { scaleY: 1, transformOrigin: '50% 0%', duration: reduced ? 0 : 0.6, ease: EASE, delay: reduced ? 0 : 0.3 });
      clearTimeout(waitTimer);
      waitTimer = setTimeout(function () { waiting = false; stateEl.textContent = stateText(); startProgress(); }, 12000);
    }
    function hideCoach() {
      clearTimeout(waitTimer);
      waiting = false;
      if (!coachShown) return;
      coachShown = false;
      btnNext.classList.remove('is-coached');
      scene.classList.remove('is-coaching');
      gsap.to(coach, { opacity: 0, y: -6, duration: reduced ? 0 : 0.3, ease: EASE, onComplete: function () { gsap.set(coach, { visibility: 'hidden' }); } });
    }
    function completeCoach() {
      if (coachDone) return;
      coachDone = true;
      try { localStorage.setItem(COACH_KEY, '1'); } catch (e) { /* storage blocked */ }
      hideCoach();
    }
    window.addEventListener('resize', placeCoach);

    function setOSD() {
      var w = works[idx];
      chEl.textContent = 'CH ' + String(idx + 1).padStart(2, '0');
      titleEl.textContent = w.title;
      metaEl.textContent = w.meta;
      visit.setAttribute('href', w.href);
      visit.setAttribute('aria-label', 'Read the notes for ' + w.title);
      stateEl.textContent = stateText();
      gsap.killTweensOf(osd);
      gsap.to(osd, { opacity: 1, duration: 0.3, ease: EASE });
      clearTimeout(osdTimer);
      osdTimer = setTimeout(function () { gsap.to(osd, { opacity: 0.55, duration: 0.6, ease: EASE }); }, 1500);
    }
    function announce() { live.textContent = 'Channel ' + (idx + 1) + ': ' + works[idx].title; }

    function startProgress() {
      if (prog) prog.kill();
      gsap.set(progress, { scaleX: 0 });
      if (!on || waiting) return;
      prog = gsap.to(progress, { scaleX: 1, duration: SLIDE_TIME, ease: 'none', onComplete: function () { change(1); } });
      if (!playing || hoverPaused) prog.pause();
    }

    /* Static noise */
    var nctx = noise.getContext('2d');
    var nimg = nctx.createImageData(noise.width, noise.height);
    function paintNoise() {
      var d = nimg.data;
      for (var i = 0; i < d.length; i += 4) { var v = (Math.random() * 255) | 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
      nctx.putImageData(nimg, 0, 0);
    }
    function staticBurst(ms, peak) {
      if (reduced) return;
      var until = performance.now() + ms;
      function f() { paintNoise(); if (performance.now() < until) requestAnimationFrame(f); else gsap.to(noise, { opacity: 0, duration: 0.12, ease: 'none' }); }
      gsap.set(noise, { opacity: peak || 0.9 });
      f();
    }

    function showSlide(i) {
      slides.forEach(function (s, k) { s.classList.toggle('is-active', k === i); });
    }

    function change(dir, toIndex) {
      if (busy) return;
      if (!on) { powerOn(); return; }
      var nextIdx = typeof toIndex === 'number' ? toIndex : (idx + dir + works.length) % works.length;
      if (reduced) { idx = nextIdx; showSlide(idx); setOSD(); announce(); startProgress(); return; }
      busy = true;
      staticBurst(450, 0.85);
      var tl = gsap.timeline({ onComplete: function () { busy = false; } });
      tl.to(picture, { y: '2%', skewX: 1, filter: 'brightness(1.8)', duration: 0.08, ease: 'none' })
        .to(picture, { y: '-1.5%', skewX: -1, duration: 0.08, ease: 'none' })
        .add(function () { idx = nextIdx; showSlide(idx); setOSD(); announce(); }, 0.2)
        .to(picture, { y: 0, skewX: 0, filter: 'brightness(1)', duration: 0.29, ease: EASE }, 0.16);
      startProgress();
    }

    function powerOn() {
      if (on || busy) return;
      on = true; busy = true;
      tv.classList.add('is-on');
      btnPower.setAttribute('aria-pressed', 'true');
      window.siteSound && window.siteSound.tvOn();
      showSlide(idx);
      if (reduced) {
        gsap.set(picture, { opacity: 1 }); gsap.set(osd, { opacity: 1 });
        busy = false; setOSD(); announce(); showCoach(); startProgress(); return;
      }
      var screenH = picture.parentNode.getBoundingClientRect().height || 300;
      var tl = gsap.timeline({ onComplete: function () { busy = false; showCoach(); startProgress(); } });
      tl.set(beam, { opacity: 1, scaleX: 0, scaleY: 1 })
        .set(picture, { opacity: 0, scaleY: 1, scaleX: 1, filter: 'brightness(2.5) contrast(1.4)' })
        .to(beam, { scaleX: 1, duration: 0.35, ease: EASE })
        .to(beam, { scaleY: screenH / 3, duration: 0.45, ease: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })
        .to(picture, { opacity: 1, duration: 0.25, ease: 'none' }, '<0.1')
        .to(beam, { opacity: 0, duration: 0.3, ease: 'none' }, '<0.15')
        .to(picture, { filter: 'brightness(1) contrast(1)', duration: 0.6, ease: EASE }, '<')
        .add(function () { staticBurst(150, 0.5); setOSD(); announce(); }, '-=0.35');
    }

    function powerOff() {
      if (!on) return;
      on = false; busy = true;
      hideCoach();
      if (prog) prog.kill();
      gsap.set(progress, { scaleX: 0 });
      btnPower.setAttribute('aria-pressed', 'false');
      window.siteSound && window.siteSound.tvOff();
      gsap.to(osd, { opacity: 0, duration: 0.2 });
      live.textContent = 'TV off';
      if (reduced) { gsap.set(picture, { opacity: 0 }); tv.classList.remove('is-on'); busy = false; return; }
      var tl = gsap.timeline({ onComplete: function () { tv.classList.remove('is-on'); gsap.set(picture, { clearProps: 'transform,filter' }); gsap.set(picture, { opacity: 0 }); gsap.set(beam, { opacity: 0, scaleX: 0, scaleY: 1 }); busy = false; } });
      tl.to(picture, { scaleY: 0.012, filter: 'brightness(3)', duration: 0.25, ease: 'power2.in' })
        .set(beam, { opacity: 1, scaleX: 1, scaleY: 1 })
        .set(picture, { opacity: 0 })
        .to(beam, { scaleX: 0.012, duration: 0.2, ease: 'power2.in' })
        .to(beam, { opacity: 0, duration: 0.4, ease: 'none' });
    }

    function setPlaying(v) {
      playing = v;
      btnPlay.setAttribute('aria-pressed', String(v));
      stateEl.textContent = stateText();
      if (prog) { (v && !hoverPaused) ? prog.resume() : prog.pause(); }
      if (on) setOSD();
    }

    // A visitor's own channel change completes the tutorial and starts the loop
    btnPrev.addEventListener('click', function () { if (on) completeCoach(); change(-1); });
    btnNext.addEventListener('click', function () { if (on) completeCoach(); change(1); });
    btnPlay.addEventListener('click', function () { if (!on) { powerOn(); return; } setPlaying(!playing); });
    btnPower.addEventListener('click', function () { on ? powerOff() : powerOn(); });
    tv.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); if (on) completeCoach(); change(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); if (on) completeCoach(); change(-1); }
    });
    if (finePointer) {
      tv.addEventListener('pointerenter', function () { hoverPaused = true; if (prog) prog.pause(); });
      tv.addEventListener('pointerleave', function () { hoverPaused = false; if (prog && playing) prog.resume(); });
    }
    btnPlay.setAttribute('aria-pressed', String(playing));
    gsap.set(picture, { opacity: 0 });

    /* Scroll choreography */
    var mm = gsap.matchMedia();
    mm.add('(min-width: 901px) and (hover: hover) and (prefers-reduced-motion: no-preference)', function () {
      var auto = false;
      // Entrance: layers rise at different depths
      gsap.from('.tv-burst', { yPercent: 8, ease: 'none', scrollTrigger: { trigger: scene, start: 'top bottom', end: 'top top', scrub: 1 } });
      gsap.from('.tv-marquee', { yPercent: 10, ease: 'none', scrollTrigger: { trigger: scene, start: 'top bottom', end: 'top top', scrub: 1 } });
      gsap.from(tv, { yPercent: 33, ease: 'none', scrollTrigger: { trigger: scene, start: 'top bottom', end: 'top top', scrub: 1 } });
      gsap.from('.tv-cabinet', { yPercent: 220, ease: 'none', scrollTrigger: { trigger: scene, start: 'top bottom', end: 'top top', scrub: 1 } });
      // Pinned: zoom toward the TV, power on at 30%
      var tl = gsap.timeline({
        scrollTrigger: {
          trigger: scene, start: 'top top', end: '+=180%', pin: true, scrub: 1, anticipatePin: 1, invalidateOnRefresh: true,
          onUpdate: function (s) { if (!auto && s.progress > 0.3) { auto = true; powerOn(); } },
          onLeaveBack: function () { auto = false; powerOff(); },
          onLeave: function () { powerOff(); },
          onEnterBack: function () { auto = true; powerOn(); }
        }
      });
      var fit = function () {
        var w = tv.offsetWidth || 600, h = tv.offsetHeight || 500;   // layout size, not the scaled box
        var byW = (window.innerWidth * 0.62) / w;
        var byH = ((window.innerHeight - navH() * 2) * 0.96) / h;
        return Math.min(1.3, Math.max(1, Math.min(byW, byH)));
      };
      tl.to(stage, { scale: fit, ease: 'none', duration: 0.4 })
        .to('.tv-marquee', { opacity: 0.5, ease: 'none', duration: 0.4 }, 0)
        .to({}, { duration: 0.6 });
      return function () { auto = false; };
    });
    mm.add('(max-width: 900px), (hover: none), (prefers-reduced-motion: reduce)', function () {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting && e.intersectionRatio > 0.45) powerOn();
          else if (!e.isIntersecting) powerOff();
        });
      }, { threshold: [0, 0.45, 0.6] });
      io.observe(tv);
      return function () { io.disconnect(); };
    });
  }

  /* ---------- TV screen artwork (phosphor line drawings, 400×300) ---------- */
  function wrap(inner, label) {
    // Artwork lives in the middle band; the OSD owns the corners and the bottom third.
    return '<svg class="scr" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-label="' + label + '"><rect width="400" height="300" fill="#070707"/>' +
      '<g class="kb"><g transform="translate(40 -6) scale(.8)">' + inner + '</g></g></svg>';
  }
  function slideSpeech() {
    var d = 'M28 150', x, y;
    for (x = 28; x <= 372; x += 3) {
      var u = (x - 28) / 344;
      var env = Math.pow(Math.sin(Math.PI * u), 0.6) * (0.5 + 0.5 * Math.sin(u * 19));
      y = 150 + Math.sin(x * 0.9) * 46 * env * (0.6 + 0.4 * Math.sin(x * 0.13));
      d += ' L' + x + ' ' + y.toFixed(1);
    }
    return wrap(
      '<path class="st" d="' + d + '"/>' +
      '<path class="st-dim" d="M200 92v116"/>' +
      '<text x="120" y="232" text-anchor="middle">GENUINE</text><text x="280" y="232" text-anchor="middle">SYNTHETIC?</text>',
      'SPEECH AUTHENTICITY');
  }
  function slideLora() {
    return wrap(
      '<rect x="40" y="96" width="150" height="110" rx="6" class="st"/><text x="115" y="146" text-anchor="middle">LLAMA 3.1</text><text x="115" y="166" text-anchor="middle" class="dim">8B INSTRUCT</text>' +
      '<rect x="212" y="96" width="16" height="110" rx="3" class="fl"/><rect x="236" y="140" width="72" height="16" rx="3" class="fl"/>' +
      '<text x="240" y="186" class="dim">LoRA A·B</text>' +
      '<path class="st-dim" d="M190 151h20M308 148h22"/>' +
      '<text x="352" y="124" text-anchor="middle" font-size="22">−</text><text x="352" y="156" text-anchor="middle" font-size="22">0</text><text x="352" y="188" text-anchor="middle" font-size="22">+</text>' +
      '<text x="40" y="244">13 INDIAN LANGUAGES</text>',
      'PARAMETER-EFFICIENT FINE-TUNING');
  }
  function slideLowLight() {
    return wrap(
      '<defs><filter id="nz"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed="4"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .55 0"/></filter>' +
      '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfcfcb"/><stop offset="1" stop-color="#4a4a48"/></linearGradient></defs>' +
      '<g><rect x="28" y="70" width="160" height="150" fill="#141414"/><path d="M28 190 L80 140 L120 170 L160 120 L188 160 V220 H28Z" fill="#1d1d1d"/><circle cx="150" cy="100" r="10" fill="#2a2a2a"/><rect x="28" y="70" width="160" height="150" filter="url(#nz)" opacity=".8"/></g>' +
      '<g><rect x="212" y="70" width="160" height="150" fill="url(#sky)"/><path d="M212 190 L264 140 L304 170 L344 120 L372 160 V220 H212Z" fill="#2a2a2a"/><circle cx="334" cy="100" r="10" fill="#f4f4f2"/></g>' +
      '<rect x="28" y="70" width="160" height="150" class="st-dim"/><rect x="212" y="70" width="160" height="150" class="st-dim"/>' +
      '<text x="108" y="246" text-anchor="middle" class="dim">DIM · NOISY</text><text x="292" y="246" text-anchor="middle">DENOISED · 4× SR</text>',
      'IMAGE RESTORATION');
  }
  function slideDepth() {
    var rings = '';
    for (var i = 0; i < 9; i++) {
      var v = Math.round(240 - i * 26);
      rings += '<ellipse cx="293" cy="150" rx="' + (72 - i * 7.5) + '" ry="' + (72 - i * 7.5) + '" fill="rgb(' + v + ',' + v + ',' + v + ')"/>';
    }
    return wrap(
      '<rect x="28" y="75" width="150" height="150" fill="#111"/><path d="M28 225 L70 150 L100 185 L140 110 L178 225Z" fill="#1c1c1c"/><rect x="28" y="75" width="150" height="150" class="st-dim"/>' +
      '<path class="st" d="M186 150h26"/><path class="st" d="M204 142l8 8-8 8"/>' +
      '<rect x="218" y="75" width="150" height="150" fill="#0b0b0b"/>' + '<g clip-path="inset(0)">' + rings + '</g><rect x="218" y="75" width="150" height="150" class="st-dim"/>' +
      '<text x="103" y="250" text-anchor="middle" class="dim">RGB · LOW LIGHT</text><text x="293" y="250" text-anchor="middle">DEPTH MAP</text>',
      'MONOCULAR DEPTH');
  }
  function slideMosquito() {
    function bug(x, y, s, r) {
      return '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + s + ')">' +
        '<ellipse cx="0" cy="0" rx="10" ry="2.6" class="fl"/><circle cx="-11" cy="0" r="2.4" class="fl"/>' +
        '<path class="st" stroke-width="1" d="M-13 0l-8 -1M-3 0l-6 -9M-3 0l-6 9M1 0l2 -11M1 0l2 11M5 0l8 -8M5 0l8 8"/>' +
        '<path d="M-2 -1 q6 -12 12 -10 M-2 1 q6 12 12 10" fill="none" stroke="rgba(237,237,233,.45)" stroke-width="1"/></g>';
    }
    function box(x, y, w, h) {
      return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="none" stroke="#EDEDE9" stroke-width="1.5" stroke-dasharray="5 3"/>' +
        '<rect x="' + x + '" y="' + (y - 14) + '" width="62" height="14" fill="#EDEDE9"/><text x="' + (x + 4) + '" y="' + (y - 3) + '" font-size="9" fill="#070707" style="fill:#070707">MOSQUITO</text>';
    }
    return wrap(
      bug(110, 120, 1.6, -18) + box(76, 96, 70, 50) +
      bug(270, 170, 1.3, 24) + box(242, 148, 60, 46) +
      bug(320, 92, 1, -40) + box(300, 74, 44, 38) +
      '<circle cx="190" cy="220" r="1.5" class="fl" opacity=".4"/><circle cx="60" cy="230" r="1.5" class="fl" opacity=".4"/>' +
      '<text x="28" y="262" class="dim">SCREENING AID · NOT A DIAGNOSIS</text>',
      'OBJECT DETECTION');
  }
  function slideRag() {
    var cells = '';
    for (var r = 0; r < 6; r++) for (var c = 0; c < 4; c++) cells += '<rect x="' + (28 + c * 26) + '" y="' + (80 + r * 20) + '" width="26" height="20" class="st-dim"/>';
    var dots = '';
    var pts = [[220, 100], [238, 132], [214, 160], [250, 176], [232, 204], [262, 112], [270, 150], [244, 228]];
    pts.forEach(function (p, i) { dots += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i === 3 || i === 6 ? 5 : 3) + '" class="fl"' + (i === 3 || i === 6 ? '' : ' opacity=".5"') + '/>'; });
    return wrap(
      cells + '<text x="80" y="220" text-anchor="middle" class="dim">XLSX</text>' +
      '<path class="st" d="M140 140h40"/><path class="st" d="M172 132l8 8-8 8"/>' +
      dots + '<text x="242" y="250" text-anchor="middle" class="dim">EMBEDDINGS</text>' +
      '<path class="st-dim" d="M250 176L300 150M270 150L300 150"/>' +
      '<rect x="300" y="122" width="76" height="56" rx="6" class="st"/><text x="338" y="146" text-anchor="middle" font-size="11">GROUNDED</text><text x="338" y="162" text-anchor="middle" font-size="11">ANSWER</text>',
      'OFFLINE · QUANTISED LLM');
  }

  /* ---------- Contact desk ---------- */
  safe('desk', function () {
    var desk = $('[data-desk]');
    if (!desk) return;
    var tip = $('[data-desk-tip]', desk);
    var objs = $$('.desk__obj', desk);
    function showTip(el) {
      var dr = desk.getBoundingClientRect(), r = el.getBoundingClientRect();
      tip.textContent = el.dataset.tip;
      tip.style.left = (r.left - dr.left + r.width / 2) + 'px';
      tip.style.top = (r.top - dr.top) + 'px';
      tip.classList.add('is-visible');
    }
    function hideTip() { tip.classList.remove('is-visible'); }
    objs.forEach(function (o) {
      o.addEventListener('pointerenter', function () { showTip(o); });
      o.addEventListener('pointerleave', hideTip);
      o.addEventListener('focus', function () { showTip(o); });
      o.addEventListener('blur', hideTip);
    });

    // The phone gives a small two-wobble ring every 7s while on screen
    var phone = $('.desk__obj--phone', desk);
    if (!reduced && phone) {
      var timer = null;
      var io = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting && !timer) {
          timer = setInterval(function () {
            phone.classList.remove('is-ringing'); void phone.offsetWidth; phone.classList.add('is-ringing');
          }, 7000);
        } else if (!es[0].isIntersecting && timer) { clearInterval(timer); timer = null; }
      });
      io.observe(phone);
      phone.addEventListener('animationend', function () { phone.classList.remove('is-ringing'); });
      phone.addEventListener('click', function () { phone.classList.remove('is-ringing'); void phone.offsetWidth; phone.classList.add('is-ringing'); });
    }

    // Gentle depth parallax on the objects (desktop)
    if (finePointer && !reduced) {
      var depths = { monitor: 0.10, phone: 0.12, paper: 0.16 };
      var movers = objs.map(function (o) {
        var k = o.className.match(/desk__obj--(\w+)/)[1];
        return { d: depths[k] || 0.1, x: gsap.quickTo(o, 'x', { duration: 0.8, ease: EASE }), y: gsap.quickTo(o, 'y', { duration: 0.8, ease: EASE }) };
      });
      desk.addEventListener('pointermove', function (e) {
        var r = desk.getBoundingClientRect();
        var nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
        movers.forEach(function (m) { m.x(nx * m.d * 40); m.y(ny * m.d * 24); });
      });
      desk.addEventListener('pointerleave', function () { movers.forEach(function (m) { m.x(0); m.y(0); }); });
    }
  });

  safe('form', initForm);
  safe('year', function () { $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); }); });

  /* ---------- Final measurement after fonts ---------- */
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () { ST.refresh(); });
  window.addEventListener('load', function () { ST.refresh(); });

  ready();

  /* ========================================================================== */
  function initForm() {
    var form = document.getElementById('contact-form');
    if (!form) return;
    var status = form.querySelector('.form__status');
    var btn = form.querySelector('button[type="submit"]');
    function setStatus(msg, isError) { status.textContent = msg; status.classList.toggle('is-error', !!isError); }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = null;
      Array.prototype.forEach.call(form.querySelectorAll('[required]'), function (f) {
        var ok = f.value.trim() !== '' && (f.type !== 'email' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value.trim()));
        f.closest('.field').classList.toggle('is-invalid', !ok);
        f.setAttribute('aria-invalid', String(!ok));
        if (!ok && !bad) bad = f;
      });
      if (bad) { setStatus(bad.type === 'email' && bad.value ? 'Enter an email address like name@example.com.' : 'Fill in your name, email and message to send.', true); bad.focus(); return; }
      btn.disabled = true;
      setStatus('Sending…');
      fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
        .then(function (r) {
          if (!r.ok) throw new Error('status ' + r.status);
          form.reset();
          setStatus('Message sent. I’ll reply by email.');
        })
        .catch(function () { setStatus('Message not sent. Check your connection and try again, or reach me on GitHub.', true); })
        .then(function () { btn.disabled = false; });
    });
  }

  function initMenuBasic() {
    var btn = document.getElementById('menu-toggle'), panel = document.getElementById('menu-panel');
    if (!btn || !panel) return;
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open)); panel.hidden = open;
    });
    panel.addEventListener('click', function (e) { if (e.target.closest('a')) { btn.setAttribute('aria-expanded', 'false'); panel.hidden = true; } });
  }
})();
