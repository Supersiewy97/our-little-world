/* Our Little World - original pixel art, drawn in code: nature and props.
   Also holds the small drawing kit (OLW.Art.Buf and friends) that
   art-buildings.js uses, so this file must load first. */
window.OLW = window.OLW || {};
OLW.Art = OLW.Art || { tex: {} };
(function () {
  'use strict';
  var Art = OLW.Art;
  Art.tex = Art.tex || {};

  /* ---------- drawing kit ---------- */

  // Seeded hash, 0..1. Same input always gives the same pixel.
  function hash(x, y, s) {
    var n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  // An off-screen grid of colours. Everything is clipped to its box.
  function Buf(w, h) { this.w = w; this.h = h; this.d = new Array(w * h).fill(null); }
  Buf.prototype = {
    p: function (c, x, y) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; },
    g: function (x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : null; },
    r: function (c, x, y, w, h) {
      for (var j = y; j < y + h; j++) for (var i = x; i < x + w; i++) this.p(c, i, j);
      return this;
    },
    // Filled rectangle with a 1px border.
    box: function (line, fill, x, y, w, h) { this.r(line, x, y, w, h); this.r(fill, x + 1, y + 1, w - 2, h - 2); return this; },
    // String sprite: '.' and ' ' are transparent.
    map: function (rows, pal, x, y) {
      for (var j = 0; j < rows.length; j++) for (var i = 0; i < rows[j].length; i++) {
        var c = pal[rows[j][i]]; if (c) this.p(c, (x || 0) + i, (y || 0) + j);
      }
      return this;
    },
    // Filled ellipse; centre and radii may be fractional. c is a colour or f(nx, ny, x, y).
    ell: function (c, cx, cy, rx, ry) {
      for (var y = Math.floor(cy - ry); y <= cy + ry; y++) for (var x = Math.floor(cx - rx); x <= cx + rx; x++) {
        var nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
        if (nx * nx + ny * ny <= 1) { var v = typeof c === 'function' ? c(nx, ny, x, y) : c; if (v) this.p(v, x, y); }
      }
      return this;
    },
    // Recolours the outermost pixels, so the outline stays inside the box.
    outline: function (c) {
      var hit = [], x, y;
      for (y = 0; y < this.h; y++) for (x = 0; x < this.w; x++)
        if (this.g(x, y) && (!this.g(x - 1, y) || !this.g(x + 1, y) || !this.g(x, y - 1) || !this.g(x, y + 1))) hit.push(x, y);
      for (var i = 0; i < hit.length; i += 2) this.p(typeof c === 'function' ? c(hit[i], hit[i + 1]) : c, hit[i], hit[i + 1]);
      return this;
    },
    blit: function (b, x, y) {
      for (var j = 0; j < b.h; j++) for (var i = 0; i < b.w; i++) { var c = b.d[j * b.w + i]; if (c) this.p(c, x + i, y + j); }
      return this;
    },
    // Copy with rows above `line` pushed sideways: foliage sway.
    sway: function (line, dx) {
      var o = new Buf(this.w, this.h);
      for (var y = 0; y < this.h; y++) for (var x = 0; x < this.w; x++) { var c = this.g(x, y); if (c) o.p(c, x + (y < line ? dx : 0), y); }
      return o;
    },
    flush: function (ctx) {
      for (var y = 0; y < this.h; y++) for (var x = 0; x < this.w;) {
        var c = this.d[y * this.w + x], n = 1;
        while (x + n < this.w && this.d[y * this.w + x + n] === c) n++;
        if (c) { ctx.fillStyle = c; ctx.fillRect(x, y, n, 1); }
        x += n;
      }
    }
  };

  // Registers a texture. paint(buf, frame) runs once per frame, then is cached.
  function reg(key, w, h, frames, paint, extra) {
    var cache = [], t = { w: w, h: h, frames: frames };
    t.draw = function (ctx, frame) {
      var f = ((frame | 0) % frames + frames) % frames;
      if (!cache[f]) { var b = new Buf(w, h); cache[f] = paint(b, f) || b; }
      cache[f].flush(ctx);
    };
    for (var k in extra || {}) t[k] = extra[k];
    Art.tex[key] = t;
  }

  // Leafy ball, lit from the top-left. ramp runs dark -> light (5 tones).
  function leaf(b, cx, cy, rx, ry, ramp, seed) {
    b.ell(function (nx, ny, x, y) {
      var d = nx * nx + ny * ny;
      if (d > 0.86 && hash(x, y, seed) < 0.35) return null;
      var l = -(nx * 0.5 + ny * 0.8) + (hash((x + (y >> 1 & 1)) >> 1, y >> 1, seed + 7) - 0.5) * 0.5 + ((x + (y >> 1 & 1)) % 2 + y % 2 === 0 ? 0.12 : 0);
      if (d > 0.72 && nx + ny > 0.55) return ramp[0];
      return ramp[l < -0.5 ? 0 : l < -0.08 ? 1 : l < 0.36 ? 2 : l < 0.74 ? 3 : 4];
    }, cx, cy, rx, ry);
  }

  // Heart shape test over a unit box: u, v in -1..1, v downwards.
  function inHeart(u, v) {
    var x = u * 1.14, y = 0.12 - v * 1.12, a = x * x + y * y - 1;
    return a * a * a - x * x * y * y * y <= 0;
  }
  var TINY = { 4: ['#.#.', '###.', '.#..'], 5: ['.#.#.', '#####', '#####', '.###.', '..#..'], 6: ['.#..#.', '######', '######', '.####.', '..##..'],
    7: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'] };
  function heart(b, x, y, w, h, c) {
    if (TINY[w]) { b.map(TINY[w], { '#': c }, x, y); return; }   // too small for the formula
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      var u = (i + 0.5) / w * 2 - 1, v = (j + 0.5) / h * 2 - 1;
      if (inHeart(u, v)) { var k = typeof c === 'function' ? c(u, v, x + i, y + j) : c; if (k) b.p(k, x + i, y + j); }
    }
  }

  var LINE = '#4a3028';
  var STONE = ['#6c5c50', '#988c78', '#c8bca0', '#e4dcc4', '#f8f4e4'];
  var WOOD = ['#5c3828', '#8a5430', '#b87840', '#d89858', '#f0bc7c'];
  var ROSE = ['#a03858', '#e06088', '#f8a0b8', '#fcd4dc'];
  var LEAF = ['#1c5444', '#2c7048', '#3f8c4c', '#5caa50', '#90cc60'];

  function rose(b, x, y) {
    b.map(['.PP.', 'PLPD', 'PPDD', '.DD.'], { P: ROSE[2], L: ROSE[3], D: ROSE[1] }, x, y);
  }
  function rosebud(b, x, y) { b.map(['LP', 'PD'], { P: ROSE[2], L: ROSE[3], D: ROSE[1] }, x, y); }

  Art.Buf = Buf; Art.hash = hash; Art.reg = reg; Art.leaf = leaf; Art.heart = heart;
  Art.rose = rose; Art.rosebud = rosebud;
  Art.C = { LINE: LINE, STONE: STONE, WOOD: WOOD, ROSE: ROSE, LEAF: LEAF };

  /* ---------- trees ---------- */

  function trunk(b, x, y, w, h) {
    b.r(WOOD[1], x, y, w, h);
    b.r(WOOD[2], x + 1, y, 2, h);
    b.r(WOOD[3], x + 1, y + 1, 1, h - 3);
    b.r(WOOD[0], x + w - 2, y, 2, h);
    b.r(WOOD[0], x, y, w, 3);
    b.r(WOOD[1], x - 2, y + h - 2, 2, 2); b.p(WOOD[1], x - 1, y + h - 3);
    b.r(WOOD[0], x + w, y + h - 2, 2, 2); b.p(WOOD[0], x + w, y + h - 3);
  }

  // canopy(c) paints the crown; frames ease the crown right and back.
  function treeTex(key, w, h, canopy, line, base) {
    reg(key, w, h, 3, function (b, f) {
      base(b);
      var c = new Buf(w, h); canopy(c); c.outline(line);
      if (f) c = c.sway(f === 1 ? Math.round(h * 0.3) : Math.round(h * 0.55), 1);
      b.blit(c, 0, 0);
    });
  }

  treeTex('tree', 32, 44, function (c) {
    leaf(c, 16, 23, 13, 12, LEAF, 1);
    leaf(c, 23.5, 25, 6.5, 7.5, LEAF, 2);
    leaf(c, 8, 25, 7, 8, LEAF, 3);
    leaf(c, 16, 29, 8, 6.5, LEAF, 4);
    leaf(c, 22, 14, 8, 8, LEAF, 5);
    leaf(c, 10, 14, 8.5, 8.5, LEAF, 6);
    leaf(c, 16, 8.5, 9, 8, LEAF, 7);
    leaf(c, 15, 19, 7.5, 6.5, LEAF, 8);
  }, '#184838', function (b) { trunk(b, 13, 32, 7, 12); });

  var OAK = ['#1c4c50', '#246450', '#347e50', '#50a058', '#84c468'];
  treeTex('tree2', 36, 48, function (c) {
    leaf(c, 18, 22, 15, 13, OAK, 11);
    leaf(c, 27, 27, 7.5, 7.5, OAK, 12);
    leaf(c, 9, 28, 8, 7, OAK, 13);
    leaf(c, 18, 31, 9, 5.5, OAK, 14);
    leaf(c, 27, 16, 7.5, 7.5, OAK, 15);
    leaf(c, 8.5, 17.5, 7.5, 7.5, OAK, 16);
    leaf(c, 20, 9, 9.5, 8.5, OAK, 17);
    leaf(c, 12, 11, 7.5, 7, OAK, 18);
    leaf(c, 18, 21, 8, 6.5, OAK, 19);
    [[8, 21], [26, 20], [16, 12], [19, 29], [28, 30], [9, 31]].forEach(function (a) {
      c.map(['.g..', 'HRR.', 'RRD.', '.D..'], { g: OAK[0], H: '#fcc0a0', R: '#e05040', D: '#a02c38' }, a[0], a[1]);
    });
  }, '#16403c', function (b) {
    trunk(b, 14, 34, 8, 14);
    b.r(WOOD[0], 11, 35, 3, 2); b.r(WOOD[0], 22, 35, 3, 2);
  });

  var PINE = ['#164a48', '#205c4c', '#2f7854', '#48945a', '#7cba6c'];
  treeTex('pine', 28, 48, function (c) {
    // Four skirts of needles, drawn bottom-up so each hangs over the next.
    [[24, 42, 13, 34], [15, 34, 11, 25], [7, 25, 8.6, 16], [1, 16, 6, 0]].forEach(function (t, n) {
      for (var y = t[0]; y <= t[1]; y++) {
        var k = (y - t[0]) / (t[1] - t[0]), hw = 1 + (t[2] - 1) * Math.pow(k, 0.85);
        for (var x = 0; x < 28; x++) {
          var u = x + 0.5 - 14;
          if (Math.abs(u) > hw) continue;
          var tooth = Math.abs(((x + n * 2) % 5) - 2);
          var end = t[1] - tooth - Math.floor(Math.abs(u) / 5);
          if (y > end) continue;
          var l = -u / t[2] * 0.7 + 0.42 - k * 0.45 + (hash(x, y >> 1, 30 + n) - 0.5) * 0.6;
          var i = l < -0.55 ? 0 : l < -0.05 ? 1 : l < 0.38 ? 2 : l < 0.72 ? 3 : 4;
          if (y < t[3] + 1 - Math.floor(Math.abs(u) / 5)) i = 0; else if (y < t[3] + 3 - Math.floor(Math.abs(u) / 5)) i = Math.min(i, 1);
          if (y === end) i = 0; else if (y === end - 1 && u < 2) i = Math.max(i, 3);
          c.p(PINE[i], x, y);
        }
      }
    });
  }, '#123a3a', function (b) { trunk(b, 11, 38, 6, 10); });

  var CHERRY = ['#c05880', '#e07ca0', '#f4a0bc', '#fcc4d4', '#fff0f0'];
  treeTex('blossom', 32, 44, function (c) {
    leaf(c, 16, 21, 13.5, 11, CHERRY, 41);
    leaf(c, 24, 23, 7, 7, CHERRY, 42);
    leaf(c, 7.5, 23, 6.5, 7, CHERRY, 43);
    leaf(c, 16, 27, 8, 5.5, CHERRY, 44);
    leaf(c, 23, 13, 7.5, 7.5, CHERRY, 45);
    leaf(c, 9.5, 12.5, 8, 7.5, CHERRY, 46);
    leaf(c, 17, 8, 8.5, 7.5, CHERRY, 47);
    leaf(c, 15, 18, 7.5, 6, CHERRY, 48);
  }, '#984468', function (b) {
    trunk(b, 13, 28, 6, 16);
    b.r(WOOD[0], 10, 30, 3, 2); b.r(WOOD[0], 19, 30, 3, 2);
    [[7, 42], [23, 41], [26, 43], [10, 43], [4, 43]].forEach(function (a) { b.p(CHERRY[3], a[0], a[1]); b.p(CHERRY[2], a[0] + 1, a[1]); });
  });

  reg('bush', 20, 16, 2, function (b, f) {
    var c = new Buf(20, 16);
    leaf(c, 5.5, 10.5, 5, 5, LEAF, 51); leaf(c, 14, 10.5, 5, 5, LEAF, 52);
    leaf(c, 9.5, 11.5, 6.5, 4.5, LEAF, 53); leaf(c, 9.5, 6.5, 6.5, 6, LEAF, 54);
    c.r(LEAF[1], 4, 14, 12, 2);
    c.outline('#184838');
    [[6, 5], [12, 8], [4, 10], [9, 11], [15, 11]].forEach(function (a) { rosebud(c, a[0], a[1]); });
    return f ? c.sway(8, 1) : c;
  });

  /* ---------- small plants ---------- */

  // One tall bloom and one small one sharing a tuft of leaves.
  function flower(key, big, small, pal) {
    reg(key, 10, 12, 2, function (b, f) {
      var c = new Buf(10, 12), P = { g: '#3f8c4c', G: '#2c7048', l: '#5caa50' };
      for (var k in pal) P[k] = pal[k];
      c.map(['...g....g.', '...g....g.', '.l.g..l.g.', '.lgg..lgG.', '..ggG.gG..', '..lggGGG..', '...GGGG...'], P, 0, 5);
      c.map(big, P, 1, 0); c.map(small, P, 6, 3);
      return f ? c.sway(6, 1) : c;
    });
  }
  flower('flowerR', ['A.R.D', 'ARRRD', 'HRRRD', 'ARRDD', '.ADD.'], ['R.D', 'HRD', '.D.'], { R: '#e84848', A: '#f07058', H: '#fca890', D: '#a82840' });
  flower('flowerY', ['.HYH.', 'HYoYY', 'YoOoY', 'YYoYD', '.DYD.'], ['HYY', 'YoY', 'DYD'], { Y: '#fcd840', H: '#fff4a0', o: '#d88830', O: '#905030', D: '#d09828' });
  flower('flowerB', ['.HBB.', 'HBBBD', 'HBBBD', 'BBBDD', 'B.D.D'], ['HBD', 'BBD', 'B.D'], { B: '#6078e0', H: '#a8c0fc', D: '#3c48a8' });
  flower('flowerP', ['.PHP.', 'PHPPD', 'PPDPD', 'PDPDD', '.DDD.'], ['HPD', 'PDP', 'DDD'], { P: '#f8a0b8', H: '#fcd4dc', D: '#d85080' });
  flower('flowerW', ['.W.W.', 'WWoWW', '.oOo.', 'WWoWS', '.S.S.'], ['WWW', 'WoS', 'WSS'], { W: '#fffcf4', o: '#fcd040', O: '#e09830', S: '#c8d0e0' });

  reg('tuft', 10, 8, 2, function (b, f) {
    b.map(['...g..g...', '.g.gl.g.g.', '.gl.gGg.g.', '..gGgGglG.', '.GgGgGgG..', '..GGgGGG..', '..GGGGGG..', '...GGGG...'],
      { g: '#4c9c48', G: '#347848', l: '#78bc58' });
    return f ? b.sway(4, 1) : b;
  });

  reg('reeds', 14, 20, 2, function (b, f) {
    var g = ['#2c7048', '#4c9c48', '#78bc58'];
    [[2, 9, 0], [4, 4, 1], [6, 8, 2], [8, 2, 1], [10, 7, 0], [11, 5, 1]].forEach(function (s) { b.r(g[s[2]], s[0], s[1], 1, 20 - s[1]); });
    b.r(g[2], 1, 12, 1, 5); b.r(g[1], 12, 11, 1, 6); b.r(g[0], 7, 11, 1, 9); b.r(g[1], 5, 13, 1, 7); b.r(g[0], 3, 14, 1, 6); b.r(g[0], 9, 12, 1, 8);
    [[3, 4], [7, 2], [10, 5]].forEach(function (s) {   // cattails
      b.r('#8a5430', s[0], s[1], 3, 5); b.r('#b87840', s[0], s[1], 1, 4); b.r('#5c3828', s[0] + 2, s[1] + 1, 1, 4);
      b.r(g[2], s[0] + 1, s[1] - 2, 1, 2);
    });
    return f ? b.sway(11, 1) : b;
  });

  reg('lily', 14, 8, 1, function (b) {
    b.ell('#205c50', 7, 4.5, 7, 3.5); b.ell('#3f9858', 7, 4, 6, 2.8);
    b.r('#78c068', 3, 2, 4, 1); b.r('#2c7850', 3, 5, 3, 1); b.r('#2c7850', 1, 4, 2, 1);
    b.map(['..L..', 'P.L.P', 'PLYLP', '.PPP.', '..D..'], { P: ROSE[2], L: '#fff0f0', Y: '#fcd840', D: ROSE[1] }, 6, 0);
  });

  function butterfly(key, A, B, D) {
    var P = { A: A, B: B, D: D, k: LINE };
    reg(key, 8, 8, 2, function (b, f) {
      if (f) b.map(['...DD...', '..DAk...', '..ABk...', '..DAk...', '...Dk...', '...Ak...', '...D....'], P, 0, 0);
      else b.map(['k.....k.', 'DD.k.DD.', 'DAAkAAD.', 'DABkBAD.', '.DAkAD..', '.DAkAD..', '..D.D...'], P, 0, 0);
    });
  }
  butterfly('butterflyA', '#fca040', '#fff0a0', '#c05028');
  butterfly('butterflyB', '#a8d8fc', '#ffffff', '#5880d0');

  /* ---------- fences, hedges ---------- */

  function rail2(b, y) {
    b.r(LINE, 0, y, 16, 4); b.r(WOOD[2], 0, y + 1, 16, 2); b.r(WOOD[3], 0, y + 1, 16, 1);
    b.r(WOOD[1], 6, y + 2, 4, 1); b.r(WOOD[4], 11, y + 1, 3, 1);
  }
  reg('fence', 16, 14, 1, function (b) {
    rail2(b, 3); rail2(b, 8);
    // One picket per half tile keeps the rhythm even across tiles.
    [1, 9].forEach(function (x) {
      b.map(['..kk..', '.kLWk.', 'kLWWDk'], { k: LINE, L: WOOD[4], W: WOOD[3], D: WOOD[2] }, x, 0);
      b.r(LINE, x, 3, 6, 11); b.r(WOOD[3], x + 1, 3, 4, 10); b.r(WOOD[4], x + 1, 3, 1, 10); b.r(WOOD[2], x + 4, 3, 1, 10);
      b.p(WOOD[0], x + 2, 5); b.p(WOOD[0], x + 2, 10); b.r(WOOD[1], x + 1, 12, 4, 1);
    });
  });
  reg('fencePost', 6, 14, 1, function (b) {
    b.box(LINE, WOOD[2], 0, 2, 6, 12); b.r(WOOD[3], 1, 3, 2, 10); b.r(WOOD[1], 4, 4, 1, 9); b.r(WOOD[1], 1, 12, 4, 1); b.p(WOOD[1], 2, 8);
    b.box(LINE, WOOD[4], 0, 0, 6, 4); b.r(WOOD[3], 3, 2, 2, 1);
  });

  function hedge(b, roses) {
    for (var y = 0; y < 20; y++) for (var x = 0; x < 16; x++) {
      var n = hash((x + (y >> 1 & 1)) >> 1, y >> 1, 61), top = y < 13;
      var i = top ? (n < 0.22 ? 1 : n < 0.7 ? 2 : hash(x, y, 62) < 0.12 ? 4 : 3) : (n < 0.45 ? 0 : n < 0.88 ? 1 : 2);
      b.p(LEAF[i], x, y);
    }
    b.r('#184838', 0, 0, 16, 1); b.r('#184838', 0, 19, 16, 1);
    for (var k = 0; k < 16; k++) { b.p(LEAF[hash(k, 1, 5) < 0.3 ? 3 : 4], k, 1); b.p(LEAF[hash(k, 2, 5) < 0.6 ? 3 : 4], k, 12); }
    // Soft notches hint at separate trimmed blocks.
    b.r(LEAF[1], 0, 4, 1, 3); b.r(LEAF[1], 0, 9, 1, 3); b.r(LEAF[0], 0, 13, 1, 6);
    if (roses) { rose(b, 2, 3); rose(b, 9, 6); rosebud(b, 5, 10); rosebud(b, 12, 2); rosebud(b, 3, 15); rosebud(b, 10, 15); }
  }
  reg('hedge', 16, 20, 1, function (b) { hedge(b, false); });
  reg('hedgeRose', 16, 20, 1, function (b) { hedge(b, true); });

  /* ---------- garden ---------- */

  reg('arch', 40, 44, 1, function (b) {
    var c = new Buf(40, 44), x, y;
    // White lattice frame, mostly hidden under the climbing roses.
    [2, 30].forEach(function (x0) {
      c.r('#f8f4e4', x0, 16, 8, 28);
      for (var j = 16; j < 44; j++) for (var i = 1; i < 7; i++) if ((i + j) % 4 && (i - j + 64) % 4) c.p('#a8b098', x0 + i, j);
      c.r('#e0d4bc', x0 + 7, 16, 1, 28);
    });
    for (y = 0; y < 22; y++) for (x = 0; x < 40; x++) {
      var u = x + 0.5 - 20, o = u * u / 390 + (y - 21) * (y - 21) / 430, n = u * u / 110 + (y - 21) * (y - 21) / 130;
      if (o <= 1 && n > 1) c.p('#f8f4e4', x, y);
    }
    c.outline(LINE);
    var v = new Buf(40, 44);
    [[5, 40, 5, 4], [35, 40, 5, 4], [5, 33, 4.5, 5], [35, 33, 4.5, 5], [5, 25, 4.8, 5], [35, 25, 4.8, 5], [5, 17, 4.8, 5.5], [35, 17, 4.8, 5.5],
     [9, 10, 5.5, 5], [31, 10, 5.5, 5], [15, 6, 5.5, 4.5], [25, 6, 5.5, 4.5], [20, 5, 5, 4.6]].forEach(function (a, i) {
      leaf(v, a[0], a[1], a[2], a[3], LEAF, 70 + i);
    });
    // Keep the passage clear.
    for (y = 12; y < 44; y++) for (x = 10; x < 30; x++) { var q = x + 0.5 - 20; if (y >= 21 || q * q / 100 + (y - 21) * (y - 21) / 100 <= 1) { v.d[y * 40 + x] = null; c.d[y * 40 + x] = null; } }
    v.outline('#184838');
    b.blit(c, 0, 0); b.blit(v, 0, 0);
    [[2, 37], [34, 38], [5, 30], [32, 31], [1, 25], [36, 24], [4, 19], [32, 17], [3, 12], [33, 10], [8, 6], [27, 5], [14, 2], [21, 1], [18, 6]].forEach(function (a) { rose(b, a[0], a[1]); });
    [[7, 41], [31, 42], [2, 33], [37, 34], [6, 24], [33, 27], [1, 16], [37, 15], [7, 11], [30, 9], [13, 7], [24, 7], [19, 3]].forEach(function (a) { rosebud(b, a[0], a[1]); });
  });

  function stoneBlock(b, x, y, w, h, seed) {
    b.r(LINE, x, y, w, h); b.r(STONE[2], x + 1, y + 1, w - 2, h - 2);
    b.r(STONE[3], x + 1, y + 1, w - 2, 1); b.r(STONE[3], x + 1, y + 1, 1, h - 2);
    b.r(STONE[1], x + w - 3, y + 2, 2, h - 3); b.r(STONE[1], x + 2, y + h - 2, w - 3, 1);
    for (var i = 0; i < w * h / 26; i++) b.r(STONE[1], x + 3 + Math.floor(hash(i, 1, seed) * (w - 8)), y + 3 + Math.floor(hash(i, 2, seed) * Math.max(1, h - 5)), 2, 1);
  }

  reg('heartStone', 32, 36, 1, function (b) {
    stoneBlock(b, 3, 28, 26, 7, 81);
    stoneBlock(b, 7, 17, 18, 12, 82);
    stoneBlock(b, 5, 14, 22, 5, 83);
    b.box(WOOD[1], '#f0c860', 10, 21, 12, 5); b.r('#fce8a0', 11, 22, 9, 1); b.r('#b08038', 12, 24, 8, 1);
    var c = new Buf(32, 36);
    heart(c, 7, 0, 18, 17, function (u, v) { return u + v > 0.75 ? '#c84878' : u + v > 0.2 ? '#e06088' : u + v < -0.75 ? '#fcc0cc' : '#f484a4'; });
    c.outline('#8c2c54'); c.r('#fff0f0', 10, 3, 3, 1); c.r('#fff0f0', 9, 4, 2, 2); b.blit(c, 0, 0);
    leaf(b, 4, 33, 4, 3, LEAF, 84); leaf(b, 27.5, 33, 4, 3, LEAF, 85); leaf(b, 11, 34, 4, 2, LEAF, 86); leaf(b, 20, 34, 4, 2, LEAF, 87);
    b.r(LEAF[1], 2, 35, 28, 1);
    rosebud(b, 1, 31); rosebud(b, 5, 32); rosebud(b, 25, 32); rosebud(b, 29, 31); rosebud(b, 15, 33);
    [[10, 33], [20, 33]].forEach(function (a) { b.r('#fffcf4', a[0], a[1], 3, 1); b.r('#fffcf4', a[0] + 1, a[1] - 1, 1, 3); b.p('#fcd040', a[0] + 1, a[1]); });
  });

  reg('fountain', 48, 44, 3, function (b, f) {
    var W = ['#3878c0', '#58a8e0', '#88ccf0', '#c8ecfc', '#ffffff'];
    // Outer basin: a drum of blocks topped by a rim.
    b.ell(LINE, 24, 31, 24, 13);
    b.ell(function (nx, ny, x, y) { return (x + (y > 38 ? 4 : 0)) % 8 === 0 ? STONE[0] : nx > 0.45 ? STONE[1] : nx < -0.5 ? STONE[3] : STONE[2]; }, 24, 31, 23, 12);
    b.ell(STONE[0], 24, 26.5, 24, 12); b.ell(function (nx, ny) { return nx + ny > 0.7 ? STONE[2] : STONE[3]; }, 24, 25.5, 23, 11.5);
    b.ell(STONE[4], 23, 25, 21, 10.5); b.ell(STONE[2], 24, 25.5, 21, 10); b.ell(STONE[0], 24, 25.5, 20, 9.5);
    b.ell(function (nx, ny, x, y) {
      var d = Math.sqrt(nx * nx + ny * ny), k = (d * 9 - f + 9) % 3;
      if (ny < -0.62) return W[0];
      return k < 0.55 && hash(x >> 2, y, 91 + f) < 0.75 ? W[2] : hash(x >> 1, y, 95 + f) < 0.05 ? W[3] : W[1];
    }, 24, 26, 19, 8.8);
    // Pillar and upper bowl.
    b.r(LINE, 19, 15, 10, 14); b.r(STONE[2], 20, 15, 8, 13); b.r(STONE[3], 20, 15, 2, 13); b.r(STONE[1], 26, 15, 2, 13);
    b.r(STONE[1], 20, 18, 8, 1); b.r(STONE[4], 20, 26, 5, 1);
    b.r(LINE, 17, 28, 14, 2); b.r(W[3], 16, 30, 16, 1); b.r(W[4], 17 + f, 29, 3, 1); b.r(W[4], 27 - f, 30, 4, 1);
    b.ell(LINE, 24, 13, 13, 5); b.ell(function (nx) { return nx > 0.4 ? STONE[1] : nx < -0.4 ? STONE[3] : STONE[2]; }, 24, 12.7, 12, 4.4);
    b.ell(STONE[4], 24, 10.8, 12, 3.2); b.ell(W[1], 24, 10.9, 10.4, 2.4); b.r(W[2], 17 + f, 10, 5, 1); b.r(W[2], 26 - f, 11, 5, 1);
    // Falling water.
    [[13, 0], [16, 1], [31, 1], [34, 0]].forEach(function (s, i) {
      var x = s[0], y0 = 13 + s[1] * 2, y1 = 27 + s[1] * 2;
      for (var y = y0; y < y1; y++) { b.p(W[(y - f + i + 30) % 3 === 0 ? 4 : 3], x, y); b.p(W[(y - f + i + 31) % 3 === 0 ? 3 : 2], x + (x < 24 ? -1 : 1), y); }
      b.r(W[4], x - 2 + (f + i) % 2, y1, 4, 1); b.r(W[3], x - 2, y1 + 1, 5, 1);
    });
    // Jet from the top.
    b.r(W[3], 23, 3, 2, 8); b.r(W[4], 23, 2 + f % 2, 1, 8);
    var arc = [[[20, 4], [27, 4], [18, 7], [29, 7], [22, 1], [25, 1]], [[19, 5], [28, 5], [21, 2], [26, 2], [17, 8], [30, 8]], [[21, 3], [26, 3], [18, 6], [29, 6], [23, 0], [24, 0]]][f];
    arc.forEach(function (a) { b.r(W[4], a[0], a[1], 1, 2); b.p(W[2], a[0], a[1] + 2); });
    b.r(W[3], 21, 3, 1, 2); b.r(W[3], 26, 3, 1, 2);
  });

  reg('well', 28, 32, 1, function (b) {
    var y, x;
    b.r(LINE, 4, 9, 4, 12); b.r(WOOD[2], 5, 9, 2, 12); b.r(WOOD[3], 5, 9, 1, 12);
    b.r(LINE, 20, 9, 4, 12); b.r(WOOD[1], 21, 9, 2, 12); b.r(WOOD[2], 21, 9, 1, 12);
    b.r(LINE, 7, 12, 14, 3); b.r(WOOD[3], 8, 13, 12, 1); b.r('#d8c098', 13, 13, 1, 4);
    b.map(['kkkkkk', 'kLWWDk', 'kSSSSk', 'kLWWDk', '.kkkk.'], { k: LINE, L: WOOD[4], W: WOOD[2], D: WOOD[1], S: STONE[1] }, 11, 16);
    b.ell(LINE, 14, 22.5, 13, 4); b.r(LINE, 1, 22, 26, 7); b.ell(LINE, 14, 28.3, 13, 3.7);
    for (y = 23; y < 32; y++) for (x = 2; x < 26; x++) {
      var u = (x + 0.5 - 14) / 12, r = Math.floor((y - 23) / 3), s = (x + r * 3) % 6;
      if (y > 28 && u * u + Math.pow((y + 0.5 - 28) / 3, 2) > 1) continue;
      b.p((y - 23) % 3 === 2 || s === 0 ? STONE[0] : u > 0.5 ? STONE[1] : u < -0.4 || hash(Math.floor((x + r * 3) / 6), r, 9) < 0.3 ? STONE[3] : STONE[2], x, y);
    }
    var rim = new Buf(28, 32); rim.ell(STONE[3], 14, 22, 12, 3.2); rim.ell(STONE[0], 14, 22, 9.5, 2.1); rim.ell('#283850', 14, 22.4, 9, 1.6);
    for (y = 0; y < 32; y++) for (x = 0; x < 28; x++) if (rim.g(x, y) && !(y < 22 && x > 10 && x < 17)) b.p(rim.g(x, y), x, y);
    b.r('#58a8e0', 9, 22, 2, 1); b.r('#58a8e0', 17, 22, 3, 1);
    // Little shingled roof.
    var c = new Buf(28, 32), R = ['#803030', '#a83c30', '#d8603c', '#f08c64'];
    for (y = 0; y < 11; y++) for (x = 0; x < 28; x++) {
      if (Math.abs(x + 0.5 - 14) > 8 + y * 0.6) continue;
      var row = Math.floor((y - 1) / 3);
      c.p((y - 1) % 3 === 2 || (x + (row & 1) * 2) % 5 === 0 ? R[1] : (y - 1) % 3 === 0 ? R[3] : R[2], x, y);
    }
    c.outline(LINE); b.blit(c, 0, 0); b.r(WOOD[0], 5, 11, 18, 1);
  });

  /* ---------- street furniture ---------- */

  reg('lamp', 12, 36, 1, function (b) {
    var I = ['#2c3440', '#48586c', '#7890a0'];
    b.r(I[0], 4, 12, 4, 20); b.r(I[2], 5, 12, 1, 20); b.r(I[1], 6, 12, 1, 20);
    b.r(I[0], 3, 18, 6, 2); b.r(I[2], 4, 18, 2, 1);
    b.r(I[0], 3, 29, 6, 4); b.r(I[1], 4, 30, 4, 3); b.r(I[2], 4, 30, 1, 3);
    b.r(I[0], 1, 33, 10, 3); b.r(I[1], 2, 34, 8, 1); b.r(I[2], 2, 34, 3, 1);
    b.r(I[0], 5, 0, 2, 2); b.r(I[0], 3, 2, 6, 1); b.r(I[0], 1, 3, 10, 2); b.r(I[1], 3, 3, 6, 1); b.r(I[2], 3, 3, 2, 1);
    b.r(I[0], 1, 5, 10, 6); b.r('#f0e8c0', 2, 5, 8, 6); b.r('#fffcec', 3, 5, 2, 4); b.r('#d8c890', 8, 6, 2, 5); b.r(I[0], 2, 9, 1, 2); b.r(I[0], 9, 9, 1, 2);
    b.r(I[0], 3, 11, 6, 2); b.r(I[1], 4, 11, 4, 1);
  }, { lit: [[2, 5, 8, 4], [3, 9, 6, 2]] });

  reg('bench', 28, 16, 1, function (b) {
    b.r(LINE, 2, 1, 3, 15); b.r(LINE, 23, 1, 3, 15); b.r('#586878', 3, 1, 1, 14); b.r('#586878', 24, 1, 1, 14);
    [0, 4].forEach(function (y) { b.box(LINE, WOOD[2], 0, y, 28, 5); b.r(WOOD[3], 1, y + 1, 26, 1); b.r(WOOD[1], 1, y + 3, 26, 1); b.r(WOOD[1], 8, y + 2, 5, 1); });
    b.box(LINE, WOOD[3], 0, 8, 28, 5); b.r(WOOD[4], 1, 9, 26, 1); b.r(WOOD[1], 1, 11, 26, 1); b.r(WOOD[2], 17, 10, 6, 1);
    heart(b, 12, 2, 5, 5, ROSE[1]);
  });

  reg('sign', 16, 18, 1, function (b) {
    b.box(LINE, WOOD[1], 6, 9, 4, 9); b.r(WOOD[2], 7, 10, 1, 7);
    b.r(LINE, 0, 1, 16, 10); b.r(WOOD[2], 1, 2, 14, 8); b.r(WOOD[3], 1, 2, 14, 4); b.r(WOOD[4], 1, 2, 14, 1); b.r(WOOD[1], 1, 6, 14, 1);
    b.r(WOOD[0], 3, 4, 5, 1); b.r(WOOD[0], 3, 8, 4, 1); heart(b, 9, 5, 5, 5, ROSE[1]);
    b.p(WOOD[0], 1, 2); b.p(WOOD[0], 14, 2); b.r(LINE, 6, 0, 4, 1);
    b.map(['g...g.', 'gg.gGg', 'GgGGgG'], { g: '#4c9c48', G: '#2c7048' }, 5, 15);
  });

  reg('mailbox', 14, 20, 1, function (b) {
    var R = ['#7c2430', '#b83038', '#e04c44', '#f88868'];
    b.r(LINE, 3, 0, 8, 1); b.r(LINE, 1, 1, 12, 4); b.r(LINE, 1, 17, 12, 3); b.r(LINE, 2, 4, 10, 14);
    b.r(R[3], 3, 1, 5, 1); b.r(R[2], 2, 2, 10, 2); b.r(R[3], 2, 2, 4, 1); b.r(R[1], 9, 2, 3, 2);
    b.r(R[2], 3, 5, 8, 12); b.r(R[3], 3, 5, 2, 12); b.r(R[1], 9, 5, 2, 12); b.r(R[0], 3, 5, 8, 1);
    b.r(LINE, 4, 7, 6, 2); b.r('#fffcf0', 5, 8, 4, 1);
    b.box('#c8b098', '#fff8e0', 4, 11, 6, 4); b.p(ROSE[1], 6, 12); b.p(ROSE[1], 7, 12); b.p(ROSE[1], 7, 13); b.p('#c8b098', 5, 12); b.p('#c8b098', 8, 12);
    b.r('#584858', 2, 18, 10, 1); b.r('#887888', 2, 18, 4, 1);
  });

  reg('barrel', 14, 16, 1, function (b) {
    var c = new Buf(14, 16);
    c.r(WOOD[2], 1, 2, 12, 13); c.r(WOOD[2], 0, 5, 14, 7); c.r(WOOD[2], 2, 15, 10, 1);
    [[1, 3], [4, 3], [5, 2]].forEach(function (a) { c.r(WOOD[a[1]], a[0], 3, 2, 12); });
    c.r(WOOD[1], 10, 3, 3, 12); c.r(WOOD[1], 7, 3, 1, 12); c.r(WOOD[1], 3, 3, 1, 12);
    c.r('#687080', 0, 5, 14, 2); c.r('#a0a8b0', 2, 5, 4, 1); c.r('#687080', 0, 11, 14, 2); c.r('#a0a8b0', 2, 11, 4, 1);
    c.r(WOOD[2], 3, 0, 8, 1); c.outline(LINE);
    c.ell(LINE, 7, 2, 6, 2); c.ell(WOOD[4], 7, 2, 5, 1.2); c.r(WOOD[2], 5, 2, 5, 1); b.blit(c, 0, 0);
  });

  reg('crate', 14, 14, 1, function (b) {
    b.box(LINE, WOOD[3], 0, 0, 14, 14); b.r(WOOD[4], 1, 1, 12, 1); b.r(WOOD[2], 1, 3, 12, 1);
    b.r(LINE, 1, 4, 12, 1); b.r(WOOD[1], 3, 5, 8, 7);
    for (var i = 0; i < 7; i++) { b.r(WOOD[3], 3 + i, 5 + i, 2, 1); b.p(WOOD[0], 3 + i, 6 + i > 11 ? 11 : 6 + i); }
    b.r(WOOD[3], 1, 5, 2, 8); b.r(WOOD[2], 11, 5, 2, 8); b.r(WOOD[2], 1, 12, 12, 1); b.p(WOOD[0], 1, 5); b.p(WOOD[0], 12, 5); b.p(WOOD[0], 1, 12); b.p(WOOD[0], 12, 12);
  });

  reg('rock', 16, 12, 1, function (b) {
    var c = new Buf(16, 12);
    c.r(STONE[2], 3, 1, 8, 11); c.r(STONE[2], 1, 4, 14, 8); c.r(STONE[2], 2, 2, 11, 3); c.r(STONE[2], 0, 7, 16, 4); c.r(STONE[2], 5, 0, 5, 1);
    c.r(STONE[3], 3, 2, 6, 3); c.r(STONE[4], 4, 2, 3, 1); c.r(STONE[3], 2, 5, 3, 2);
    c.r(STONE[1], 9, 5, 5, 6); c.r(STONE[1], 2, 9, 12, 2); c.r(STONE[1], 10, 3, 2, 2); c.r(STONE[0], 11, 8, 3, 3); c.r(STONE[0], 6, 5, 1, 3); c.p(STONE[0], 7, 7);
    c.outline('#54463e'); b.blit(c, 0, 0);
    b.map(['.gg..', 'gGgg.', 'GGGgG'], { g: '#5caa50', G: '#2c7048' }, 0, 9);
  });

  reg('table', 28, 26, 1, function (b) {
    // Stools, table, then the parasol over it.
    [0, 20].forEach(function (x) {
      b.r(LINE, x + 1, 20, 2, 6); b.r(LINE, x + 5, 20, 2, 6);
      b.ell(LINE, x + 4, 19.5, 4, 2.6); b.ell(ROSE[1], x + 4, 19.2, 3, 1.6); b.r(ROSE[2], x + 2, 18, 3, 1);
    });
    b.r(LINE, 12, 19, 4, 6); b.r(WOOD[2], 13, 19, 1, 6); b.r(WOOD[1], 14, 19, 1, 6); b.r(LINE, 9, 24, 10, 2); b.r(WOOD[2], 10, 24, 7, 1);
    b.ell(LINE, 14, 17.8, 9, 4); b.ell(WOOD[1], 14, 17.8, 8, 3.2); b.ell('#fff8e8', 14, 17, 8, 2.8); b.r('#e0d0b8', 13, 18, 7, 1);
    b.r(LINE, 13, 9, 2, 8);
    b.map(['wwwh', 'wwwh'], { w: '#ffffff', h: '#c8a080' }, 8, 15); b.map(['PL', 'Pg'], { P: ROSE[1], L: ROSE[2], g: '#4c9c48' }, 17, 15);
    var c = new Buf(28, 26);
    for (var y = 0; y < 12; y++) for (var x = 0; x < 28; x++) {
      var hw = 13.8 * Math.sqrt(1 - Math.pow((11.5 - y) / 12.5, 2)), u = (x + 0.5 - 14) / hw;
      if (Math.abs(u) > 1 || y > 9 + (Math.floor((u + 1) * 3.5) % 2 ? 2 : 1)) continue;
      var red = Math.floor((u + 1) * 3.5) % 2 === 0, sh = u > 0.45 || y > 9;
      c.p(red ? (sh ? '#c84870' : u < -0.4 && y < 6 ? '#f8a0b8' : '#e87090') : (sh ? '#e0c8b0' : '#fff8e8'), x, y);
    }
    c.outline(LINE); c.r(WOOD[3], 13, 0, 2, 1); b.blit(c, 0, 0);
  });

  /* ---------- lake ---------- */

  reg('boat', 32, 16, 1, function (b) {
    var c = new Buf(32, 16), x, y;
    for (y = 4; y < 16; y++) for (x = 0; x < 32; x++) {
      var hw = y < 8 ? 16 : 16 - Math.pow((y - 7) / 8, 2) * 5;
      if (Math.abs(x + 0.5 - 16) > hw) continue;
      c.p(y < 10 ? '#fff4e0' : y < 12 ? ROSE[1] : y === 12 ? WOOD[1] : WOOD[2], x, y);
    }
    c.r(WOOD[3], 5, 13, 10, 1); c.r(ROSE[2], 2, 10, 10, 1); c.r('#e0c8a8', 20, 9, 11, 1);
    for (y = 4; y < 8; y++) for (x = 0; x < 32; x++) if (Math.pow((x + 0.5 - 16) / 16, 2) + Math.pow((y + 0.5 - 7.5) / 4.5, 2) > 1) c.d[y * 32 + x] = null;
    c.ell(WOOD[3], 16, 7, 16, 4); c.outline(LINE);
    c.ell(LINE, 16, 7, 13.6, 2.9); c.ell(WOOD[0], 16, 7.2, 12.8, 2.2); c.r(WOOD[1], 6, 8, 20, 1);
    [8, 20].forEach(function (s) { c.r(LINE, s - 1, 4, 6, 6); c.r(WOOD[3], s, 5, 4, 4); c.r(WOOD[4], s, 5, 1, 4); });
    b.blit(c, 0, 0);
    for (x = 0; x < 11; x++) { b.r(WOOD[4], 13 + x, 7 - (x >> 1), 1, 1); b.r(LINE, 13 + x, 8 - (x >> 1), 1, 1); }   // oar at rest
    b.map(['.kkkk.', 'kLLLLk', 'kLLWk.', '.kkk..'], { k: LINE, L: WOOD[4], W: WOOD[3] }, 23, 0);
    heart(b, 13, 10, 6, 5, '#fff4e0');
  });

  reg('swan', 16, 16, 2, function (b, f) {
    var P = { w: '#ffffff', s: '#c8d4ec', d: '#8c9cc4', o: '#f09040', k: '#383040', b: '#c8ecfc' };
    b.map([
      '...dddd.........',
      '..dwwwwd........',
      '.dwwwwwsd.......',
      '.kkkwwwsd.......',
      'oookddwsd.......',
      '.oo..dwsd.......',
      '....dwwsd...dd..',
      '...dwwsd.dddwwd.',
      '...dwwsddwwwwwsd',
      '..dwwwwwwwwwwwsd',
      '..dwwwwwsswwwsd.',
      '..dwwwwssssswsd.',
      '..dswwwwwwwssd..',
      '...dssssssssd...',
      '....dddddddd....'], P, 0, f ? 1 : 0);
    if (f) b.r(P.b, 2, 15, 11, 1); else { b.r(P.b, 1, 14, 3, 1); b.r(P.b, 12, 14, 3, 1); b.r(P.b, 4, 15, 8, 1); }
  });

  reg('pier', 16, 16, 1, function (b) {
    for (var r = 0; r < 4; r++) {
      var y = r * 4, seam = [3, 11, 6, 14][r];
      b.r(WOOD[2], 0, y, 16, 3); b.r(WOOD[3], 0, y, 16, 1); b.r(WOOD[1], 0, y + 3, 16, 1);
      b.r(r & 1 ? '#c88848' : WOOD[2], 0, y + 1, 16, 1);
      b.r(WOOD[1], (seam + 5) % 12, y + 2, 4, 1); b.r(WOOD[4], (seam + 2) % 13, y, 3, 1);
      b.r(WOOD[0], seam, y, 1, 4); if (r & 1) b.p(WOOD[0], (seam + 2) % 16, y + 1);
    }
  });

  /* ---------- railway ---------- */

  reg('rail', 16, 12, 1, function (b) {
    for (var y = 0; y < 12; y++) for (var x = 0; x < 16; x++) { var n = hash(x, y, 111); b.p(n < 0.2 ? STONE[1] : n < 0.5 ? '#b4a68c' : STONE[2], x, y); }
    [1, 9].forEach(function (x) { b.r(LINE, x, 0, 6, 12); b.r(WOOD[1], x + 1, 1, 4, 10); b.r(WOOD[2], x + 1, 1, 1, 10); b.r(WOOD[2], x + 3, 4, 1, 3); });
    [2, 8].forEach(function (y) { b.r('#404858', 0, y, 16, 3); b.r('#c8d0d8', 0, y, 16, 1); b.r('#8894a4', 0, y + 1, 16, 1); });
  });

  function wheel(b, cx, cy, r, rim, hub) {
    b.ell(LINE, cx, cy, r, r); b.ell(rim, cx, cy, r - 1, r - 1); b.ell('#5c2830', cx, cy, r - 2, r - 2);
    b.r(rim, Math.floor(cx - r + 1.5), Math.floor(cy), Math.round(2 * r - 3), 1); b.r(rim, Math.floor(cx), Math.floor(cy - r + 1.5), 1, Math.round(2 * r - 3));
    b.r(hub, Math.floor(cx) - 1, Math.floor(cy) - 1, 2, 2);
  }
  var trainLit = [[50, 12, 5, 8], [58, 12, 5, 8]];
  [84, 97, 110, 123].forEach(function (x) { trainLit.push([x, 13, 4, 8], [x + 5, 13, 4, 8]); });

  reg('train', 144, 44, 1, function (b) {
    var G = ['#1c3c50', '#286070', '#3c8890', '#68b4b0', '#a8dcd0'], K = ['#282830', '#484858', '#787890'], Y = ['#a07030', '#e8b848', '#fce898'];
    var R = ['#802c38', '#b84040', '#dc6450', '#f49070'], x;
    // Undercarriage and coupling.
    b.r(K[0], 6, 32, 66, 5); b.r(K[1], 6, 32, 66, 1); b.r(K[0], 70, 34, 12, 2); b.r(K[0], 78, 33, 64, 4);
    // Cowcatcher.
    for (x = 0; x < 9; x++) b.r(x % 3 === 0 ? LINE : R[2], x, 41 - x, 1, x + 2 > 3 ? 3 + (x >> 1) : 2);
    b.r(LINE, 0, 42, 10, 1); b.box(LINE, R[2], 3, 30, 6, 5); b.r(R[3], 4, 31, 4, 1);
    // Boiler, shaded as a cylinder.
    b.r(LINE, 6, 14, 42, 19);
    [[15, 1, 2], [16, 2, 3], [18, 2, 4], [20, 4, 3], [24, 4, 2], [28, 3, 1], [31, 1, 0]].forEach(function (s) { b.r(G[s[2]], 7, s[0], 40, s[1]); });
    b.r(K[0], 4, 15, 9, 17); b.r(K[1], 5, 16, 7, 14); b.r(K[2], 6, 17, 5, 2); b.r(K[0], 5, 28, 7, 3);   // smokebox
    [20, 38].forEach(function (x) { b.r(Y[1], x, 15, 2, 17); b.r(Y[2], x, 17, 2, 3); b.r(Y[0], x, 28, 2, 4); });
    b.r(G[1], 6, 29, 41, 1);
    // Headlamp, chimney, dome, whistle.
    b.box(LINE, Y[2], 1, 17, 5, 6); b.r('#ffffff', 2, 18, 2, 2);
    b.r(K[0], 10, 5, 7, 11); b.r(K[1], 11, 5, 5, 10); b.r(K[2], 11, 5, 1, 10); b.r(K[0], 8, 1, 11, 5); b.r(R[1], 9, 2, 9, 3); b.r(R[3], 9, 2, 4, 1); b.r(K[0], 10, 1, 7, 1);
    b.ell(LINE, 30, 14, 6, 6); b.ell(Y[1], 30, 14, 5, 5); b.r(Y[2], 27, 10, 3, 2); b.r(Y[0], 32, 11, 2, 4); b.r(LINE, 24, 14, 12, 1);
    b.r(LINE, 41, 9, 3, 6); b.r(Y[1], 42, 9, 1, 5); b.r(Y[2], 41, 8, 3, 1);
    // Cab.
    b.r(LINE, 45, 7, 23, 27); b.r(G[2], 46, 8, 21, 25); b.r(G[3], 46, 8, 1, 25); b.r(G[1], 65, 8, 2, 25);
    b.r(Y[1], 47, 23, 18, 1); b.r(Y[1], 47, 31, 18, 1); b.r(Y[1], 47, 23, 1, 9); b.r(Y[1], 64, 23, 1, 9);
    heart(b, 52, 24, 7, 7, ROSE[2]);
    [49, 57].forEach(function (x) { b.r(LINE, x, 11, 7, 10); b.r('#a8dcf0', x + 1, 12, 5, 8); b.r('#e0f8fc', x + 1, 12, 2, 3); });
    b.r(LINE, 42, 3, 29, 5); b.r(R[1], 43, 4, 27, 3); b.r(R[3], 43, 4, 18, 1); b.r(R[0], 43, 6, 27, 1);
    // Wheels and rod.
    wheel(b, 14, 39.5, 4.5, R[2], Y[1]); wheel(b, 29, 38, 6, R[2], Y[1]); wheel(b, 43, 38, 6, R[2], Y[1]); wheel(b, 58, 38, 6, R[2], Y[1]);
    b.r(LINE, 14, 37, 46, 3); b.r('#c8d0d8', 15, 38, 44, 1);
    // Passenger carriage.
    b.r(LINE, 78, 8, 64, 27); b.r(R[2], 79, 9, 62, 25); b.r('#f8e8c0', 79, 10, 62, 13); b.r('#e0c490', 79, 10, 62, 1);
    b.r(Y[1], 79, 23, 62, 1); b.r(R[3], 79, 24, 62, 1); b.r(R[1], 79, 32, 62, 2); b.r(R[1], 139, 24, 2, 10); b.r('#e0c490', 139, 11, 2, 12);
    for (x = 86; x < 139; x += 6) b.r(R[1], x, 25, 1, 7);
    b.box(LINE, '#f8e8c0', 98, 25, 24, 7); heart(b, 107, 26, 6, 5, ROSE[1]); b.r(Y[0], 101, 28, 4, 1); b.r(Y[0], 115, 28, 4, 1);
    [84, 97, 110, 123].forEach(function (x) {
      b.r(LINE, x - 1, 12, 11, 10); b.r('#a8dcf0', x, 13, 4, 8); b.r('#a8dcf0', x + 5, 13, 4, 8); b.r('#e0f8fc', x, 13, 2, 3); b.r('#e0f8fc', x + 5, 13, 2, 3);
      b.r(Y[2], x - 1, 21, 11, 1);
    });
    b.r(LINE, 80, 3, 60, 1); b.r(LINE, 76, 4, 68, 5); b.r(K[2], 80, 4, 60, 1); b.r(K[1], 77, 5, 66, 3); b.r(K[2], 77, 5, 40, 1); b.r(K[0], 77, 7, 66, 1);
    b.box(LINE, K[1], 98, 0, 8, 4); b.box(LINE, K[1], 118, 0, 8, 4);
    [86, 96, 124, 134].forEach(function (x) { wheel(b, x, 39, 5, R[2], Y[1]); });
    b.r(K[0], 84, 37, 14, 2); b.r(K[0], 122, 37, 14, 2); b.r(K[2], 85, 37, 12, 1); b.r(K[2], 123, 37, 12, 1);
  }, { lit: trainLit, chimney: [13, 1] });

  reg('smoke', 10, 10, 3, function (b, f) {
    var W = ['#c4c8d4', '#e4e8f0', '#ffffff'];
    if (f === 0) { b.map(['.www.', 'wwwwg', 'wwwwg', 'wwwgg', '.ggg.'], { w: W[2], g: W[0] }, 3, 4); return; }
    if (f === 1) { b.ell(W[0], 5, 5.5, 3.8, 3.5); b.ell(W[1], 4.6, 5, 3, 2.8); b.ell(W[2], 4, 4.4, 2, 1.8); return; }
    b.ell(W[0], 3.2, 6.2, 3.1, 2.9); b.ell(W[0], 6.8, 5.8, 3.1, 3.4); b.ell(W[1], 4.6, 3.9, 3.4, 3.3); b.ell(W[1], 6.6, 5.4, 2.4, 2.4);
    b.ell(W[2], 4.2, 3.5, 2.3, 2); b.r(W[2], 1, 5, 2, 1);
  });
})();
