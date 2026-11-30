/* Pixel utilities: icon sprites as crisp SVG, the pixel-bloom cursor trail, and a type-on effect. */
(function () {
  var C = { cobalt: '#062FFF', pink: '#FF62A0', acid: '#F5FF00', mint: '#6CFF8E', white: '#FFFFFF', black: '#000000' };

  // 12x12 sprites. k = outline, a = main fill, b = second fill, w = highlight, . = empty
  var SPRITES = {
    lantern: [
      '....kkkk....', '....k..k....', '...kkkkkk...', '..kaaaaaak..', '..kabbbbak..', '..kabwwbak..',
      '..kabwwbak..', '..kabbbbak..', '..kaaaaaak..', '...kkkkkk...', '....kaak....', '....kkkk....'],
    key: [
      '............', '.kkkk.......', 'kaaaak......', 'kakkaak.....', 'kak.kaakkkkk', 'kakkaaaaaaak',
      'kaaaakkkaakk', '.kkkk..kaak.', '.......kkkk.', '............', '............', '............'],
    moon: [
      '....kkkk....', '..kkaaaak...', '.kaaaakk....', '.kaaak......', 'kaaak.......', 'kaaak.......',
      'kaaak.......', 'kaaak.......', '.kaaak......', '.kaaaakk....', '..kkaaaak...', '....kkkk....'],
    mushroom: [
      '....kkkk....', '..kkaaaakk..', '.kaawwaaaak.', '.kaawwaawak.', 'kaaaaaaaaaak', 'kkkkkkkkkkkk',
      '...kwwwwk...', '...kwkkwk...', '...kwwwwk...', '...kwwwwk...', '...kkkkkk...', '............'],
    coin: [
      '...kkkkkk...', '..kaaaaaak..', '.kaawaaaaak.', 'kaawakkaaaak', 'kaaaakaaaaak', 'kaaaakaaaaak',
      'kaaaakaaaaak', 'kaaaakaaaaak', 'kaaakkkaaaak', '.kaaaaaaaak.', '..kaaaaaak..', '...kkkkkk...'],
    star: [
      '.....kk.....', '....kaak....', '....kaak....', 'kkkkkaakkkkk', 'kaaaaaaaaaak', '.kaaaaaaaak.',
      '..kaaaaaak..', '..kaaaaaak..', '.kaaakkaaak.', '.kaak..kaak.', 'kaak....kaak', 'kkk......kkk']
  };

  function sprite(name, colors, shadow) {
    var rows = SPRITES[name] || SPRITES.star, out = [], pal = { k: C.black, w: C.white, a: colors.a || C.acid, b: colors.b || C.cobalt };
    function runs(filter, dx, dy, fixed) {
      rows.forEach(function (row, y) {
        var x = 0;
        while (x < row.length) {
          var ch = row[x];
          if (ch === '.' || !filter(ch)) { x++; continue; }
          var x0 = x; while (x < row.length && row[x] === ch) x++;
          out.push('<rect x="' + (x0 + dx) + '" y="' + (y + dy) + '" width="' + (x - x0) + '" height="1" fill="' + (fixed || pal[ch]) + '"/>');
        }
      });
    }
    if (shadow) runs(function () { return true; }, 1, 1, C.black);
    runs(function () { return true; }, 0, 0);
    return '<svg viewBox="0 0 13 13" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" aria-hidden="true">' + out.join('') + '</svg>';
  }

  /* Pixel bloom: the cursor drops 8x8 cells on a fixed canvas; each blooms outward 1 -> 3 cells in the
     current section accent and fades over 380 ms. Max 120 live cells. */
  function bloom(canvas, getAccent) {
    var ctx = canvas.getContext('2d'), cells = [], CELL = 8, LIFE = 380, MAX = 120, dpr = 1, running = false, last = null;
    function size() { dpr = Math.min(window.devicePixelRatio || 1, 2); canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; }
    size(); addEventListener('resize', size);
    function drop(x, y) {
      var gx = Math.floor(x / CELL), gy = Math.floor(y / CELL);
      if (last && last[0] === gx && last[1] === gy) return;
      last = [gx, gy];
      cells.push({ x: gx, y: gy, t: performance.now(), c: getAccent() });
      if (cells.length > MAX) cells.splice(0, cells.length - MAX);
      if (!running) { running = true; requestAnimationFrame(draw); }
    }
    addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      // fill the gap between fast moves so the trail stays continuous
      if (last) {
        var px = last[0] * CELL, py = last[1] * CELL, dx = e.clientX - px, dy = e.clientY - py, n = Math.min(6, Math.floor(Math.hypot(dx, dy) / (CELL * 2)));
        for (var i = 1; i < n; i++) drop(px + dx * i / n, py + dy * i / n);
      }
      drop(e.clientX, e.clientY);
    }, { passive: true });
    function draw(now) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var s = CELL * dpr;
      cells = cells.filter(function (c) { return now - c.t < LIFE; });
      for (var i = 0; i < cells.length; i++) {
        var c = cells[i], k = (now - c.t) / LIFE, r = 1 + Math.min(2, Math.floor(k * 3)); // stepped 1 -> 3
        ctx.fillStyle = c.c;
        ctx.globalAlpha = 1 - k;
        ctx.fillRect(c.x * s, c.y * s, s, s);
        ctx.globalAlpha = (1 - k) * 0.85;
        // ring of cells at Manhattan distance r (the bloom front)
        for (var d = -r; d <= r; d++) {
          var e = r - Math.abs(d);
          ctx.fillRect((c.x + d) * s, (c.y + e) * s, s, s);
          if (e) ctx.fillRect((c.x + d) * s, (c.y - e) * s, s, s);
        }
      }
      ctx.globalAlpha = 1;
      if (cells.length) requestAnimationFrame(draw); else { running = false; ctx.clearRect(0, 0, canvas.width, canvas.height); }
    }
  }

  /* Type-on: random glyphs resolve left to right into the target text. */
  var GLYPHS = '#%&*+=<>/\\▖▗▘▙▚▛▜▝▞▟';
  function typeOn(el, text, dur) {
    dur = dur || 0.6;
    if (el._typeTween) el._typeTween.kill();
    var o = { p: 0 };
    el._typeTween = gsap.to(o, {
      p: 1, duration: dur, ease: 'none',
      onUpdate: function () {
        var n = Math.floor(o.p * text.length), s = text.slice(0, n);
        for (var i = n; i < Math.min(text.length, n + 3); i++) s += text[i] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        el.textContent = s;
      },
      onComplete: function () { el.textContent = text; }
    });
  }

  window.PX = { C: C, sprite: sprite, bloom: bloom, typeOn: typeOn };
})();

