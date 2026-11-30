/* Phosfor · Lanternfall: page choreography. Plain script, UMD globals (gsap, ScrollTrigger, CustomEase, Lenis, THREE).
   speed-test copy (phosfor-fast-main2.js; phosfor-fast-main.js + a stage-visibility fix): identical to phosfor-main.js except
   (1) the intro's growing key-art window is drawn with clip-path on a full-size box instead of animating its
       width/height (same pixels, but no layout shifts), and
   (2) the three.js stages (hero card hover, handheld, knight) attach later through window.BB_attach3D(), once the
       page loader has fetched three.js on the first scroll / pointer / key / touch. Until then hh/kn are null, which
       the original code already handles; scroll progress is kept and handed over on attach, and
   (3) the key art (hidden until the intro opens its window) is requested 0.1 s into the intro instead of with the
       HTML, so the loader's scripts get the bandwidth first (<img data-bb-src> in the hero section), and
   (4) while the intro plays, the set-up of everything below the intro (§1 onwards) runs one frame later, after the
       loader text has been painted (see rest()). */
(function () {
  var Q = new URLSearchParams(location.search);
  var STATIC = Q.has('static');
  var REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SKIP = STATIC || REDUCED || Q.has('skip-intro');
  var MOBILE = matchMedia('(max-width: 767px)').matches;
  var FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  window.BB_STATIC = STATIC;
  /* Tunables: each Composer section's uichemy_controller_bridge publishes its values into window.BB_MOTION.
     Outside WordPress nothing sets it and every default below is the original value. */
  var MO = window.BB_MOTION || {};
  var M = function (k, d) { var v = MO[k]; return (v === undefined || v === null || v === '') ? d : v; };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;
  if (SKIP) root.classList.add('no-intro');
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  /* images: retry once, never show alt text on a broken image */
  $$('img').forEach(function (img) {
    img.addEventListener('error', function () {
      if (!img.dataset.retry) { img.dataset.retry = '1'; var s = img.getAttribute('src'); img.src = s + (s.indexOf('?') > -1 ? '&' : '?') + 'r=1'; }
      else img.classList.add('is-broken');
    });
  });

  gsap.registerPlugin(ScrollTrigger, CustomEase);
  // Hero card growth, fitted to the frame samples: scale progress 0.45 at 1/3 and 0.83 at 2/3 of the first 100vh.
  CustomEase.create('heroGrow', 'M0,0 C0.26,0.42 0.55,0.93 1,1');
  var css = getComputedStyle(root);
  var TOK = {}; ['cobalt', 'pink', 'acid', 'mint', 'white', 'black'].forEach(function (k) { TOK[k] = css.getPropertyValue('--' + k).trim(); });

  /* smooth scroll */
  var lenis = null;
  if (!REDUCED) {
    lenis = new Lenis({ duration: M('smooth_duration', 1.1), smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
  }
  $$('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href'); if (id.length < 2) return;
      var el = $(id); if (!el) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(el, { duration: M('anchor_duration', 1.4) }); else el.scrollIntoView();
    });
  });
  if (STATIC) gsap.globalTimeline.timeScale(1);

  /* ---------------- §0 loader ----------------
     Measured: counter 0 -> 100 over 2.1 s power2.inOut. Timeline defaults power4.inOut:
     text in 0.6 s power2.out; box autoAlpha 0.05 s (-=0.3); box -> 4rem 0.6 s power4.out (-=0.3); hold 0.2 s;
     box -> 45vw x 25vw 0.8 s; box -> 100vw x 100vh 0.8 s with text autoAlpha 0 0.5 s power2.in and x -3em 0.8 s;
     content and nav y -> 0, autoAlpha 1, 1 s power4.out at +=0.5. Mobile steps 3rem -> 70vw x 40vw -> full. */
  var media = $('#heroMedia'), duo = $('#heroDuo'), loader = $('#loader'), count = $('#loaderCount');
  var intro = $$('.reveal-in').concat([$('.hero__words')]), nav = $('#nav');
  /* speed-test copy: the window onto the key art is a clip-path inset on the full 100vw x 100vh box (centred, like the
     original width/height box), so nothing is laid out again while it grows. */
  function win(w, h) {
    var W = media.offsetWidth, H = media.offsetHeight, x = Math.max(0, (W - w) / 2), y = Math.max(0, (H - h) / 2);
    return 'inset(' + y + 'px ' + x + 'px ' + y + 'px ' + x + 'px)';
  }
  var REM = parseFloat(getComputedStyle(root).fontSize) || 16, VW = function (n) { return n * innerWidth / 100; };
  /* the tweens run on this plain box (same values, eases and timing the original gave width/height) */
  var box = { w: 0, h: 0 };
  function paintBox() { media.style.clipPath = win(box.w, box.h); }
  function introDone() {
    root.classList.add('no-intro');
    window.BB_INTRO_DONE = true;
    gsap.set(media, { clearProps: 'width,height,visibility,opacity,clipPath' });
    gsap.set(duo, { clearProps: 'opacity,clipPath' });
    if (lenis) lenis.start();
    ScrollTrigger.refresh();
    try { dispatchEvent(new Event('bb:introdone')); } catch (e) {}
  }
  /* speed-test copy: hero key art requested from data-bb-src (see header note 3) */
  function heroSrc() { $$('img[data-bb-src]').forEach(function (im) { if (!im.getAttribute('src')) im.src = im.getAttribute('data-bb-src'); }); }
  drawDuotone();
  if (SKIP) {
    heroSrc();
    window.BB_INTRO_DONE = true;
    setTimeout(function () { try { dispatchEvent(new Event('bb:introdone')); } catch (e) {} }, 0);
    gsap.set(intro.concat([nav]), { autoAlpha: 1, y: 0 });
  } else {
    scrollTo(0, 0);
    if (lenis) lenis.stop();
    gsap.set(media, { xPercent: -50, yPercent: -50, x: 0, y: 0, width: '100vw', height: '100vh', autoAlpha: 0 });
    paintBox();
    gsap.set(intro, { y: '3rem', autoAlpha: 0 });
    gsap.set(nav, { y: '-1em', autoAlpha: 0 });
    var c = { v: 0 };
    gsap.to(c, { v: 100, duration: M('loader_count_dur', 2.1), ease: 'power2.inOut', onUpdate: function () { count.textContent = String(Math.round(c.v)).padStart(3, '0'); } });
    var items = $$('.loader__item');
    gsap.timeline({ defaults: { ease: 'power4.inOut' }, onComplete: introDone })
      .to(items, { autoAlpha: 1, duration: 0.6, ease: 'power2.out' })
      .call(heroSrc, null, 0.1)
      .to(media, { autoAlpha: 1, duration: 0.05 }, '-=0.3')
      .to(box, { w: (MOBILE ? 3 : 4) * REM, h: (MOBILE ? 3 : 4) * REM, duration: 0.6, ease: 'power4.out', onUpdate: paintBox }, '-=0.3')
      .to({}, { duration: 0.2 })
      .to(box, { w: function () { return VW(MOBILE ? 70 : 45); }, h: function () { return VW(MOBILE ? 40 : 25); }, duration: 0.8, onUpdate: paintBox })
      .to(box, { w: function () { return media.offsetWidth; }, h: function () { return media.offsetHeight; }, duration: 0.8, onUpdate: paintBox })
      .to(items, { autoAlpha: 0, duration: 0.5, ease: 'power2.in' }, '<')
      .to('.loader__text', { x: '-3em', duration: 0.8 }, '<')
      // ours: once full bleed, the art steps down into the cobalt pixel field (8 hard rows, no crossfade)
      .fromTo(duo, { opacity: 1, clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.5, ease: 'steps(8)' }, '-=0.15')
      .to(intro, { y: 0, autoAlpha: 1, duration: 1, ease: M('intro_ease', 'power4.out') }, '+=0.5')
      .to(nav, { y: 0, autoAlpha: 1, duration: 1, ease: 'power4.out' }, '<');
  }

  /* duotone pixel field behind the hero words: the key art drawn small, shown with nearest-neighbour scaling */
  function drawDuotone() {
    var cv = $('#heroPix'), img = $('#heroMedia img');
    function draw() {
      if (!img.naturalWidth) return;
      var cell = MOBILE ? 10 : 14, w = Math.ceil(innerWidth / cell), h = Math.ceil(innerHeight / cell);
      cv.width = w; cv.height = h;
      var g = cv.getContext('2d'), s = Math.max(w / img.naturalWidth, h / img.naturalHeight), dw = img.naturalWidth * s, dh = img.naturalHeight * s;
      g.imageSmoothingEnabled = true;
      g.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }
    if (img.complete && img.naturalWidth) draw(); img.addEventListener('load', draw);   /* speed-test copy: src may arrive later */
    addEventListener('resize', draw);
  }

  /* speed-test copy: everything below (§1 onwards) is unchanged, but while the intro plays it is set up right after
     the loader's first frame has been painted instead of in the same task (it is all hidden behind the intro).
     Without the intro (?static, ?skip-intro, reduced motion) it runs straight away, as before. */
  function rest() {
  /* ---------------- §1 hero ----------------
     Estimated from the digest at 1440x900: line 1 moves -1.24 px per px scrolled (-77.5vw per 100vh), line 2 +0.987 px/px
     (+61.7vw per 100vh). The tilted card reaches full bleed at 100vh: scale 1 -> ~1.9 (33vh) -> 2.66 (67vh) -> cover,
     rotation -8° -> 0. It then holds for 50vh before the next section slides over it. */
  var card = $('#heroCard'), cardIn = $('.hero__cardin'), capFull = $('.hero__capfull');
  function cardTarget() {
    var b = card.getBoundingClientRect(), w = cardIn.offsetWidth, h = cardIn.offsetHeight;
    var s = Math.max(innerWidth / w, innerHeight / h) * 1.02;
    return { s: s, x: innerWidth / 2 - (b.left + b.width / 2), y: innerHeight / 2 - (b.top + b.height / 2) };
  }
  var heroTL = gsap.timeline({
    scrollTrigger: { trigger: '#hero', start: 'top top', end: '+=100%', scrub: true, invalidateOnRefresh: true, onUpdate: function (s) { window.BB_HERO_P = s.progress; } }
  });
  heroTL.to('#wordA', { x: function () { return M('word_a_speed', -0.775) * innerWidth; }, ease: 'none', duration: 1 }, 0)
    .to('#wordB', { x: function () { return M('word_b_speed', 0.617) * innerWidth; }, ease: 'none', duration: 1 }, 0)
    .fromTo(cardIn, { rotation: M('card_tilt', -8), scale: 1, x: 0, y: 0 }, {
      rotation: 0, ease: 'heroGrow', duration: 1,
      scale: function () { return cardTarget().s; }, x: function () { return cardTarget().x; }, y: function () { return cardTarget().y; }
    }, 0)
    .to('.hero__copy, .hero__hint', { y: -40, autoAlpha: 0, ease: 'none', duration: 0.3 }, 0)
    .to('.hero__card .corner', { autoAlpha: 0, duration: 0.2 }, 0.7)
    .to(capFull, { opacity: 1, duration: 0.2 }, 0.8);
  /* speed-test copy: BBScenes.HeroCard is attached in attach3D() below */

  /* ---------------- §2 handheld ----------------
     Pixel seam: the section's leading edge is a row of stepped columns that collapse as it covers the hero.
     The giant word wipes in with steps(12). Model rotation lives in scenes.js (0.1°/px, edge-on -> face-on -> edge-on). */
  var edge = $('#pixedge'), cols = [], NC = MOBILE ? 14 : 36;
  for (var i = 0; i < NC; i++) { var col = document.createElement('i'); edge.appendChild(col); cols.push({ el: col, b: 0.25 + Math.random() * 0.75, o: Math.random() * 0.35 }); }
  ScrollTrigger.create({
    trigger: '#handheld', start: 'top bottom', end: 'top top', scrub: true,
    onUpdate: function (s) {
      cols.forEach(function (c) {
        var k = Math.min(1, Math.max(0, (s.progress - c.o) / (1 - c.o)));
        c.el.style.height = (Math.round(c.b * (1 - k) * 4) / 4 * 100) + '%';   // quantised to quarter steps
      });
    },
    onLeave: function () { cols.forEach(function (c) { c.el.style.height = '0%'; }); }
  });
  cols.forEach(function (c) { c.el.style.height = Math.round(c.b * 4) / 4 * 100 + '%'; });
  gsap.fromTo('#hhWord', { clipPath: 'inset(0% 100% 0% 0%)' }, {
    clipPath: 'inset(0% 0% 0% 0%)', ease: 'steps(' + M('word_steps', 12) + ')',
    scrollTrigger: { trigger: '#handheld', start: 'top 70%', end: 'top 5%', scrub: true }
  });
  var hh = null, hhP = 0;   /* speed-test copy: created in attach3D() */
  var cartState = $('#cartState'), cartIn = false;
  ScrollTrigger.create({ trigger: '#handheld', start: 'top top', end: 'bottom bottom', scrub: true, onUpdate: function (s) { hhP = s.progress; hh && hh.setProgress(s.progress); } });
  if (!STATIC && !REDUCED) gsap.to('#floatCard', { y: M('float_y', -8), duration: M('float_dur', 2.4), ease: 'sine.inOut', yoyo: true, repeat: -1 });
  lasers();

  /* laser lines: 12 thin white lines (6 on phones) at 35% that sweep slowly; half converge on the device */
  function lasers() {
    var cv = $('#lasers'), g = cv.getContext('2d'), n = MOBILE ? 6 : 12, L = [], vis = false, dpr = Math.min(devicePixelRatio || 1, 2), sp = 0;
    for (var i = 0; i < n; i++) {
      var conv = i % 2 === 0;
      L.push({ ax: conv ? 0.5 + (Math.random() - .5) * 0.12 : Math.random(), ay: conv ? 0.42 + (Math.random() - .5) * 0.1 : (Math.random() < .5 ? -0.02 : 1.02),
        a0: (Math.random() * 140 + 20) * Math.PI / 180, amp: (4 + Math.random() * 7) * Math.PI / 180, w: 0.15 + Math.random() * 0.25, ph: Math.random() * 6.28, dir: Math.random() < .5 ? -1 : 1 });
    }
    function size() { cv.width = cv.clientWidth * dpr; cv.height = cv.clientHeight * dpr; draw(0); }
    function draw(t) {
      var W = cv.width, H = cv.height, R = Math.hypot(W, H);
      g.clearRect(0, 0, W, H); g.strokeStyle = TOK.white; g.globalAlpha = M('laser_alpha', 0.35); g.lineWidth = Math.max(1, dpr);
      L.forEach(function (l) {
        var a = l.a0 + Math.sin(t * l.w + l.ph) * l.amp + sp * 0.5 * l.dir, x = l.ax * W, y = l.ay * H;
        g.beginPath(); g.moveTo(x - Math.cos(a) * R, y - Math.sin(a) * R); g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); g.stroke();
      });
      g.globalAlpha = 1;
    }
    new IntersectionObserver(function (e) { vis = e[0].isIntersecting; }).observe($('#handheld'));
    ScrollTrigger.create({ trigger: '#handheld', start: 'top bottom', end: 'bottom top', onUpdate: function (s) { sp = s.progress; if (STATIC || REDUCED) draw(0); } });
    size(); addEventListener('resize', size);
    if (!STATIC && !REDUCED) gsap.ticker.add(function (t) { if (vis) draw(t); });
  }

  /* ---------------- §3 knight ----------------
     Estimated from frames: pin ~250vh; the three spec boxes open with a clip from inset(0 100% 0 0) to inset(0%) as the
     scan passes them; the counter under the pedestal reads the pin progress 000 -> 100. */
  var kn = null;   /* speed-test copy: created in attach3D() */
  var knCount = $('#knCount'), callouts = $$('.callout'), wires = $('#knWires'), kp = 0;
  callouts.forEach(function (c) { c._v = $('.callout__v', c); c._t = c._v.getAttribute('data-type'); c._v.textContent = ''; c._on = false; });
  function setCallouts(p) {
    callouts.forEach(function (c) {
      var on = p >= parseFloat(c.dataset.at);
      if (on === c._on) return;
      c._on = on;
      gsap.to(c, { clipPath: on ? 'inset(0% 0% 0% 0%)' : 'inset(0% 100% 0% 0%)', duration: on ? M('callout_dur', 0.6) : 0.3, ease: on ? M('callout_ease', 'power3.out') : 'power2.in' });
      if (on) PX.typeOn(c._v, c._t, Math.min(1.1, 0.3 + c._t.length * 0.02)); else c._v.textContent = '';
    });
  }
  ScrollTrigger.create({
    trigger: '#knight', start: 'top top', end: 'bottom bottom', scrub: true,
    onUpdate: function (s) { kp = s.progress; kn && kn.setProgress(kp); knCount.textContent = String(Math.round(kp * 100)).padStart(3, '0'); setCallouts(kp); }
  });
  if (STATIC) { callouts.forEach(function (c) { c._v.textContent = c._t; }); }
  function drawWires() {
    if (!kn || MOBILE) return;
    var a = kn.project(); if (!a) return;
    var sb = wires.getBoundingClientRect(), html = '';
    callouts.forEach(function (c) {
      if (!c._on) return;
      var p = a[c.dataset.anchor]; if (!p) return;
      var b = c.getBoundingClientRect(), left = b.left + b.width / 2 < sb.width / 2;
      var x1 = (left ? b.right : b.left) - sb.left, y1 = b.top + 18 - sb.top;
      html += '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '"/>' +
        '<rect x="' + (p[0] - 3).toFixed(1) + '" y="' + (p[1] - 3).toFixed(1) + '" width="6" height="6"/>';
    });
    if (html !== wires._h) { wires.innerHTML = html; wires._h = html; }
  }

  window.BB = { hh: hh, kn: kn };
  /* speed-test copy: build the three.js stages once three.js + phosfor-scenes.js are on the page, in the original
     order (hero card hover, handheld, knight), and hand them the scroll progress recorded so far. */
  var attached = false;
  function attach3D() {
    if (attached || !window.BBScenes) return; attached = true;
    BBScenes.HeroCard($('#heroGL'), $('.hero__cardin img'));
    hh = new BBScenes.Handheld($('#hhCanvas'), $('#handheld'));
    hh.onCart = function (k) { var now = k > 0.98; if (now !== cartIn) { cartIn = now; cartState.textContent = now ? 'Clicked in' : 'Half in'; } };
    hh.setProgress(hhP);
    kn = new BBScenes.Knight($('#knCanvas'), $('#knight'));
    kn.setProgress(kp);
    window.BB = { hh: hh, kn: kn };
    /* A stage built mid-scroll can get its first IntersectionObserver entries batched ([hidden, visible]) and the
       stage reads only the first one. .visible is therefore taken over by this observer (same root margin), which
       always uses the latest entry; the stage's own writes to .visible are ignored. */
    [[hh, '#handheld'], [kn, '#knight']].forEach(function (p) {
      var st = p[0]; if (!st || !st.r) return;
      var v = !!st.visible;
      Object.defineProperty(st, 'visible', { configurable: true, enumerable: true, get: function () { return v; }, set: function () {} });
      new IntersectionObserver(function (es) { v = es[es.length - 1].isIntersecting; if (v) st.dirty = true; }, { rootMargin: '10% 0px' }).observe($(p[1]));
    });
  }
  window.BB_attach3D = attach3D;
  if (window.BBScenes) attach3D();
  /* render loop for both 3D stages */
  gsap.ticker.add(function () { if (hh) hh.tick(); if (kn) { kn.tick(); if (kn.visible) drawWires(); } });

  /* ---------------- §4 worlds ----------------
     Estimated from the digest: each sticker drifts at its own rate, translateY between -0.35 and +0.4 px per px
     scrolled, translateX 0 to 0.17 px/px, rotation 0.05 to 0.2 deg/px (either direction). Cards slide in from the
     sides in staggered rows with a tilt. */
  var stickBox = $('#stickers');
  var SPEC = [
    ['lantern', { a: TOK.cobalt, b: TOK.acid }, 6, 4, 120], ['coin', { a: TOK.acid }, 84, 7, 92], ['moon', { a: TOK.white }, 70, 22, 110],
    ['key', { a: TOK.acid }, 12, 30, 100], ['mushroom', { a: TOK.cobalt }, 88, 40, 116], ['star', { a: TOK.mint }, 40, 46, 84],
    ['coin', { a: TOK.mint }, 4, 60, 76], ['lantern', { a: TOK.white, b: TOK.cobalt }, 78, 62, 104], ['star', { a: TOK.acid }, 56, 74, 96],
    ['moon', { a: TOK.cobalt }, 22, 82, 118], ['key', { a: TOK.white }, 90, 86, 88], ['mushroom', { a: TOK.mint }, 46, 94, 100]
  ];
  var stickers = SPEC.slice(0, MOBILE ? 6 : 12).map(function (s, i) {
    var el = document.createElement('div'); el.className = 'sticker';
    // phones: keep stickers in the outer gutters so they never sit on the text column
    el.style.left = (MOBILE ? (i % 2 ? 78 : -4) : s[2]) + '%'; el.style.top = s[3] + '%'; el.style.setProperty('--s', (MOBILE ? s[4] * 0.62 : s[4]) + 'px');
    el.innerHTML = PX.sprite(s[0], s[1], true); stickBox.appendChild(el);
    var r = function (a, b) { return a + ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * (b - a); };
    return { el: el, vy: r(-0.35, 0.4), vx: r(0, 0.17) * (i % 2 ? -1 : 1), vr: r(0.05, 0.2) * (i % 3 ? 1 : -1), r0: r(-30, 30) };
  });
  ScrollTrigger.create({
    trigger: '#worlds', start: 'top bottom', end: 'bottom top',
    onUpdate: function (s) {
      var d = (s.progress - 0.5) * (s.end - s.start);
      stickers.forEach(function (k) { gsap.set(k.el, { x: k.vx * d, y: k.vy * d, rotation: k.r0 + k.vr * d }); });
    }
  });
  stickers.forEach(function (k) { gsap.set(k.el, { rotation: k.r0 }); });
  if (!MOBILE) {
    var tilt = [-7, 5, 4, -6];
    $$('.wcard').forEach(function (c, i) {
      var from = parseFloat(c.dataset.from);
      gsap.fromTo(c, { xPercent: from * M('card_slide', 140), rotation: from * M('card_spin', 16) }, {
        xPercent: 0, rotation: tilt[i], ease: 'power2.out',
        scrollTrigger: { trigger: c, start: 'top bottom', end: 'top 35%', scrub: true }
      });
      gsap.fromTo(c, { y: M('card_parallax', 12) + 'vh' }, { y: -M('card_parallax', 12) + 'vh', ease: 'none', scrollTrigger: { trigger: c, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
  } else {
    $$('.wcard').forEach(function (c, i) { gsap.set(c, { rotation: [-3, 2.5, 2, -2.5][i] }); });
  }

  /* ---------------- §5 devlog ----------------
     Fan: cards rise from a stack into a tilted fan (alternating tilts, arched rows) scrubbed over the fan's entry.
     Word slab: the line crossing the centre swaps from the UI face to the giant pixel face; the leaving face blurs to
     7.5px, the arriving one comes from 6px blur (0.55 s). Side frames re-tilt per word with expo.out. */
  if (!MOBILE) {
    var fc = $$('.fcard');
    var fan = fc.map(function (c, i) { var o = i - 2; return { x: o * M('fan_spread', 17.8) + 'vw', y: (o * o * M('fan_arch', 1.1)) + 'vw', r: o * 6 + [-1.5, 1, -1, 1.5, -1][i] }; });
    fc.forEach(function (c, i) {
      gsap.fromTo(c, { x: 0, y: '18vw', rotation: [-3, 2, -1, 3, -2][i] }, {
        x: fan[i].x, y: fan[i].y, rotation: fan[i].r, ease: 'power3.out',
        scrollTrigger: { trigger: '#fan', start: 'top 85%', end: 'top 15%', scrub: true }
      });
    });
  }
  var lines = $$('#slabList li'), boxL = $('#slabBoxL'), boxR = $('#slabBoxR'), imgs = $$('img', boxL), icon = $('#slabIcon'), stat = $('#slabStat');
  var POSE = [[-12, -24, 10.9], [30, -16, 3.3], [-9, -41, -1.9], [-23, -41, -13.8], [14, -10, 6.2], [-6, -28, -5.4]];
  var ICONC = [{ a: TOK.cobalt, b: TOK.white }, { a: TOK.pink }, { a: TOK.cobalt }, { a: TOK.pink }, { a: TOK.white }, { a: TOK.pink }];
  var active = -1;
  function setWord(i) {
    if (i === active) return; active = i;
    lines.forEach(function (l, j) { l.classList.toggle('is-on', j === i); });
    imgs.forEach(function (m, j) { m.classList.toggle('is-on', j === i); });
    var p = POSE[i], q = POSE[(i + 3) % POSE.length];
    gsap.to(boxL, { x: p[0], y: p[1], rotation: p[2], duration: M('slab_dur', 1), ease: M('slab_ease', 'expo.out') });
    gsap.to(boxR, { x: -q[0], y: q[1], rotation: -q[2], duration: M('slab_dur', 1), ease: M('slab_ease', 'expo.out') });
    icon.innerHTML = PX.sprite(lines[i].dataset.icon, ICONC[i], true);
    PX.typeOn(stat, lines[i].dataset.stat, 0.5);
  }
  lines.forEach(function (l, i) {
    ScrollTrigger.create({ trigger: l, start: 'top 55%', end: 'bottom 45%', onToggle: function (s) { if (s.isActive) setWord(i); } });
  });
  setWord(0);

  // FAQ: one open at a time, height 0.5 s power3.out
  $$('.faq__item').forEach(function (it) {
    var q = $('.faq__q', it), a = $('.faq__a', it);
    q.addEventListener('click', function () {
      var open = q.getAttribute('aria-expanded') === 'true';
      $$('.faq__item').forEach(function (o) {
        var oq = $('.faq__q', o); if (oq.getAttribute('aria-expanded') === 'true' && o !== it) { oq.setAttribute('aria-expanded', 'false'); gsap.to($('.faq__a', o), { height: 0, duration: 0.45, ease: 'power3.inOut' }); }
      });
      q.setAttribute('aria-expanded', String(!open));
      gsap.to(a, { height: open ? 0 : 'auto', duration: M('faq_dur', 0.5), ease: 'power3.out', onComplete: function () { ScrollTrigger.refresh(); } });
    });
  });

  // diagonal tickers (two bands cross at -4.7deg, opposite directions)
  $$('.ticker__track').forEach(function (t) {
    var unit = new Array(5).join('<span>WISHLIST<i class="sep"></i></span>');
    t.innerHTML = '<div style="display:flex">' + unit + '</div><div style="display:flex">' + unit + '</div>';
    var dir = parseFloat(t.dataset.dir);
    if (STATIC || REDUCED) return;
    gsap.fromTo(t, { xPercent: dir < 0 ? 0 : -50 }, { xPercent: dir < 0 ? -50 : 0, duration: M('ticker_dur', 16), ease: 'none', repeat: -1 });
  });

  // studio row drifts left as you pass
  if (!MOBILE) {
    gsap.fromTo('#studioRow', { x: 0 }, {
      x: function () { return -Math.max(0, $('#studioRow').scrollWidth - innerWidth + innerWidth * M('drift_extra', 0.02)); }, ease: 'none',
      scrollTrigger: { trigger: '#studio', start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true }
    });
  }

  /* ---------------- §6 footer marquee ----------------
     Estimated from end frames: the giant word strip advances ~640 px per sample at 1440 wide, read as ~42vw per second,
     looping seamlessly. */
  (function () {
    var tr = $('#marquee'), span = tr.firstElementChild, x = 0, w = 0, vis = false;
    function measure() { w = span.getBoundingClientRect().width; }
    measure(); addEventListener('resize', measure);
    if (document.fonts) document.fonts.ready.then(measure);
    new IntersectionObserver(function (e) { vis = e[0].isIntersecting; }).observe(tr);
    if (STATIC || REDUCED) return;
    gsap.ticker.add(function (t, dt) {
      if (!vis || !w) return;
      x -= innerWidth * M('marquee_speed', 0.42) * dt / 1000;
      if (x <= -w) x += w;
      tr.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,0)';
    });
  })();

  // newsletter: local confirmation only, nothing is sent anywhere
  $('#saveForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var em = $('#email'), msg = $('#saveMsg'), ok = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em.value.trim());
    msg.textContent = ok ? 'Saved to slot 02. See you in the mailbag.' : 'That email looks pixel-broken. Try again?';
    if (ok) { $('.savecard__bar span:last-child').textContent = 'SAVED'; em.value = ''; }
  });

  /* ---------------- signature: save slot + section accent ----------------
     "SAVE 0N · hh:mm:ss" ticks real session time; crossing into a new section saves (three stepped blinks). */
  var t0 = Date.now(), saveTime = $('#saveTime'), saveSlot = $('#saveSlot'), save = $('#save'), cur = -1, accent = TOK.acid, booted = false;
  function pad(n) { return String(n).padStart(2, '0'); }
  function clock() { var s = Math.floor((Date.now() - t0) / 1000); saveTime.textContent = pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60); }
  clock(); setInterval(clock, 1000);
  var secs = $$('section[data-accent], #footer'), links = $$('.nav__links a');
  function enter(i) {
    if (i === cur) return; cur = i;
    var sec = secs[i];
    accent = TOK[(sec.dataset.accent || '--acid').slice(2)] || TOK.acid;
    links.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === '#' + sec.id); });
    saveSlot.textContent = 'SAVE ' + pad(i + 1);
    if (!booted || REDUCED) return;
    gsap.timeline()
      .call(function () { save.classList.add('is-saving'); saveSlot.textContent = 'SAVING'; })
      .call(function () { save.classList.remove('is-saving'); }, null, 0.12)
      .call(function () { save.classList.add('is-saving'); }, null, 0.24)
      .call(function () { save.classList.remove('is-saving'); }, null, 0.36)
      .call(function () { save.classList.add('is-saving'); }, null, 0.48)
      .call(function () { save.classList.remove('is-saving'); saveSlot.textContent = 'SAVE ' + pad(cur + 1); }, null, 0.9);
  }
  secs.forEach(function (s, i) {
    ScrollTrigger.create({ trigger: s, start: 'top 50%', end: 'bottom 50%', onToggle: function (st) { if (st.isActive) enter(i); } });
  });
  enter(0); setTimeout(function () { booted = true; }, 400);

  // compact menu (tablet and phone)
  var menuBtn = $('#navMenu');
  function menu(open) { root.classList.toggle('menu-open', open); menuBtn.setAttribute('aria-expanded', String(open)); menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); }
  menuBtn.addEventListener('click', function () { menu(!root.classList.contains('menu-open')); });
  $$('#navLinks a').forEach(function (a) { a.addEventListener('click', function () { menu(false); }); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') menu(false); });

  if (FINE && !REDUCED && !STATIC) PX.bloom($('#bloom'), function () { return accent; });

  if (document.readyState === 'complete') ScrollTrigger.refresh(); else addEventListener('load', function () { ScrollTrigger.refresh(); });
  if (document.fonts) document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
  }
  if (SKIP) rest(); else requestAnimationFrame(function () { setTimeout(rest, 0); });
})();

