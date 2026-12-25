/* Our Little World - original pixel art, drawn in code: buildings.
   Needs art-props.js (drawing kit) loaded first. */
window.OLW = window.OLW || {};
OLW.Art = OLW.Art || { tex: {} };
(function () {
  'use strict';
  var Art = OLW.Art, Buf = Art.Buf, hash = Art.hash, heart = Art.heart, leaf = Art.leaf;
  var LINE = Art.C.LINE, STONE = Art.C.STONE, WOOD = Art.C.WOOD, ROSE = Art.C.ROSE, LEAF = Art.C.LEAF;

  // Ramps: outline, dark, base, light, highlight.
  var RED = ['#7c2c30', '#a83c30', '#d8603c', '#f08c64', '#fcb488'];
  var VIOLET = ['#3c3870', '#5058a0', '#7480c8', '#98a8e4', '#c0ccf8'];
  var TEAL = ['#1c4c50', '#287068', '#3c9c84', '#68c09c', '#a0e0b8'];
  var SLATE = ['#2c3c58', '#40587c', '#5c7ca4', '#84a4c4', '#b0cce0'];
  var BROWN = ['#50302c', '#744434', '#9c6444', '#c08858', '#dcb080'];
  var CREAM = ['#b89468', '#e0c490', '#f8e8c0', '#fff8e0'];
  var WHITE = ['#9c98b8', '#d0cce0', '#f4f0f4', '#ffffff'];
  var GLASS = ['#5c98c8', '#88c4e8', '#b8e4f8', '#f0fcff'];

  var STAINED = ['#f8a0b8', '#a8b8f8', '#fce08c', '#a0e0c8', '#fff0c0', '#fcb8cc', '#d85088', '#f07ca0'];

  // Keeps only glass that nothing was painted over (pots, cakes), as few rects.
  function visibleGlass(b, rects) {
    var glass = GLASS.concat(STAINED), out = [], open = {};
    var mask = new Buf(b.w, b.h);
    rects.forEach(function (r) {
      for (var j = r[1]; j < r[1] + r[3]; j++) for (var i = r[0]; i < r[0] + r[2]; i++) if (glass.indexOf(b.g(i, j)) >= 0) mask.p('1', i, j);
    });
    for (var y = 0; y < b.h; y++) {
      var now = {};
      for (var x = 0; x < b.w; x++) {
        if (!mask.g(x, y)) continue;
        var n = 1; while (mask.g(x + n, y)) n++;
        var id = x + ',' + n, r = open[id];
        if (r) r[3]++; else out.push(r = [x, y, n, 1]);
        now[id] = r; x += n;
      }
      open = now;
    }
    return out;
  }

  // Buildings never animate, so each is painted once and kept.
  function building(key, w, h, paint) {
    var b = new Buf(w, h), info = { lit: [] };
    paint(b, info);
    info.lit = visibleGlass(b, info.lit);
    Art.reg(key, w, h, 1, function () { return b; }, info);
  }

  /* ---------- parts ---------- */

  function tile(x, y, ramp, seed) {   // one pixel of overlapping round shingles
    var row = Math.floor(y / 5), ty = y - row * 5, sx = x + (row & 1) * 3 + 600, tx = sx % 6, t = hash(Math.floor(sx / 6), row, seed);
    if (ty === 4) return tx === 0 || tx === 5 ? ramp[0] : ramp[1];
    if (ty === 3 && (tx === 0 || tx === 5)) return ramp[1];
    if (tx === 5) return ramp[1];
    if (ty === 0) return t < 0.25 ? ramp[2] : ramp[3];
    if (tx === 0 && ty < 3) return ramp[3];
    return t < 0.14 ? ramp[3] : t > 0.88 ? ramp[1] : ramp[2];
  }

  // Front slope of a roof. Widths are half-widths around the centre cx.
  function slope(b, cx, y0, y1, hw0, hw1, ramp, seed) {
    var c = new Buf(b.w, b.h);
    for (var y = y0; y <= y1; y++) {
      var hw = hw0 + (hw1 - hw0) * (y - y0) / (y1 - y0);
      for (var x = 0; x < b.w; x++) {
        var u = x + 0.5 - cx;
        if (Math.abs(u) > hw) continue;
        var e = hw - Math.abs(u), k = tile(x, y - y0 - 3, ramp, seed);
        if (y < y0 + 3) k = y === y0 + 1 ? ramp[4] : y === y0 + 2 ? ramp[2] : ramp[3];     // ridge cap
        else if (e < 4) k = u < 0 ? (e < 2 ? ramp[2] : ramp[4]) : (e < 2 ? ramp[1] : ramp[2]); // side trim
        if (y > y1 - 4) k = y === y1 - 3 ? ramp[0] : y === y1 - 2 ? ramp[3] : ramp[1];     // eave board
        c.p(k, x, y);
      }
    }
    c.outline(LINE); b.blit(c, 0, 0);
  }

  // Wall with a shadow under the eave. kind: plaster | plank | board.
  function wall(b, x, y, w, h, ramp, kind, seed) {
    b.r(LINE, x, y, w, h);
    for (var j = y; j < y + h; j++) for (var i = x + 1; i < x + w - 1; i++) {
      var k = ramp[2], n;
      if (kind === 'plank') {        // horizontal boards
        var r = Math.floor((j - y) / 4), t = (j - y) % 4;
        n = hash((i + r * 5) >> 2, r, seed);
        k = t === 3 ? ramp[0] : t === 0 ? ramp[3] : n < 0.15 ? ramp[1] : ramp[2];
        if ((i + r * 13) % 27 === 0 && t < 3) k = ramp[0];
      } else if (kind === 'board') { // white weatherboard
        k = (j - y) % 5 === 4 ? ramp[1] : ramp[2];
      } else {
        n = hash(i >> 2, j, seed);
        if (n < 0.05) k = ramp[1]; else if (n > 0.95) k = ramp[3];
      }
      if (i > x + w - 4) k = ramp[1];
      b.p(k, i, j);
    }
    b.r(ramp[0], x + 1, y, w - 2, 2); b.r(ramp[1], x + 1, y + 2, w - 2, 2);
  }

  function footing(b, x, y, w, h, seed) {
    b.r(LINE, x, y, w, h);
    for (var j = 1; j < h; j++) for (var i = 1; i < w - 1; i++) {
      var r = Math.floor((j - 1) / 3), s = (i + r * 4) % 8, n = hash(Math.floor((i + r * 4) / 8), r, seed);
      b.p((j - 1) % 3 === 2 || s === 0 ? STONE[0] : (j - 1) % 3 === 0 && n > 0.3 ? STONE[3] : n < 0.3 ? STONE[1] : STONE[2], x + i, y + j);
    }
    b.r(LINE, x, y + h - 1, w, 1);
  }

  // Gabled front: roof edge in two slopes, wall face under it.
  function gable(b, cx, y0, hw, k, th, y1, ramp, face) {
    var c = new Buf(b.w, b.h), x, y;
    for (x = 0; x < b.w; x++) {
      var u = x + 0.5 - cx, a = Math.abs(u), top = Math.floor(y0 + a * k);
      if (a > hw) continue;
      if (a < hw - 3) for (y = top + th; y <= y1; y++) c.p(y < top + th + 2 ? face[0] : y < top + th + 4 ? face[1] : face[2], x, y);
      for (y = top; y < top + th; y++) {
        var d = y - top, q = Math.floor(a) % 5;
        c.p(d === th - 1 ? ramp[0] : d === th - 2 ? ramp[1] : d === 1 ? ramp[4] : q === 4 ? ramp[1] : u > 0 ? ramp[2] : ramp[3], x, y);
      }
    }
    c.outline(LINE); b.blit(c, 0, 0);
  }

  function pane(b, lit, x, y, w, h) {
    b.r(GLASS[1], x, y, w, h); b.r(GLASS[0], x, y, w, 1);
    for (var i = 0; i < h - 1; i++) { var gx = w - 1 - i; if (gx >= 0 && gx < w) b.p(GLASS[2], x + gx, y + 1 + i); if (gx - 1 >= 0 && gx - 1 < w) b.p(GLASS[3], x + gx - 1, y + 1 + i); }
    lit.push([x, y, w, h]);
  }

  // Four-pane window; w x h is the outside of the frame.
  function win(b, lit, x, y, w, h, o) {
    o = o || {};
    var f = o.frame || '#fff8e8', fd = o.frameDark || '#d0b088';
    b.r(LINE, x, y, w, h); b.r(f, x + 1, y + 1, w - 2, h - 2); b.r(fd, x + 1, y + h - 2, w - 2, 1); b.r(fd, x + w - 2, y + 1, 1, h - 2);
    var ix = x + 3, iy = y + 3, iw = w - 6, ih = h - 6, m = Math.floor(iw / 2), n = Math.floor(ih / 2), odd = iw % 2, cu = o.curtain ? 2 : 0;
    b.r(LINE, ix - 1, iy - 1, iw + 2, ih + 2);
    var lw = m - (odd ? 0 : 1), rx = ix + m + 1;
    [[ix + cu, lw - cu], [rx, ix + iw - rx - cu]].forEach(function (a) {
      pane(b, lit, a[0], iy + cu, a[1], n - cu); pane(b, lit, a[0], iy + n + 1, a[1], ih - n - 1);
    });
    b.r(f, ix + lw, iy, rx - ix - lw, ih); b.r(f, ix, iy + n, iw, 1);
    if (cu) {
      var C = o.curtain;
      b.r(C[1], ix, iy, iw, 2); for (var i = 0; i < iw; i += 2) b.p(C[0], ix + i, iy + 1);
      b.r(C[1], ix, iy, 2, ih); b.r(C[1], ix + iw - 2, iy, 2, ih); b.r(C[0], ix, iy + 2, 1, ih - 2); b.r(C[0], ix + iw - 1, iy + 2, 1, ih - 2);
    }
    if (o.sill) { b.r(LINE, x - 1, y + h - 1, w + 2, 3); b.r(f, x, y + h, w, 1); }
  }

  function flowerBox(b, x, y, w, seed) {
    b.r(LINE, x, y + 3, w, 5); b.r(WOOD[2], x + 1, y + 4, w - 2, 3); b.r(WOOD[3], x + 1, y + 4, w - 2, 1); b.r(WOOD[1], x + 1, y + 6, w - 2, 1);
    for (var i = 0; i < w; i++) { var n = hash(i, 0, seed); b.r(LEAF[n < 0.5 ? 1 : 2], x + i, y + (n < 0.5 ? 1 : 2), 1, 3); }
    var cs = [ROSE[2], '#e84848', '#fcd840', ROSE[2], '#fffcf4'];
    for (i = 0; i * 4 + 2 < w - 1; i++) { var fy = y + (i & 1 ? 1 : 0), c = cs[(i + seed) % 5]; b.r(c, x + 1 + i * 4, fy, 3, 2); b.p('#fff4d8', x + 1 + i * 4, fy); b.p(ROSE[1], x + 3 + i * 4, fy + 1); }
  }

  // Plank door. The caller adds windows and ornaments.
  function door(b, x, y, w, h, ramp, arch) {
    var c = new Buf(w, h);
    c.r(ramp[2], 0, 0, w, h);
    if (arch) for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      var u = (i + 0.5 - w / 2) / (w / 2), v = (j + 0.5 - w / 2) / (w / 2);
      if (j < w / 2 && u * u + v * v > 1) c.d[j * w + i] = null;
    }
    for (j = 0; j < h; j++) for (i = 0; i < w; i++) if (c.g(i, j)) c.p((i - 1) % 4 === 3 ? ramp[0] : (i - 1) % 4 === 0 ? ramp[3] : j > h - 4 ? ramp[1] : ramp[2], i, j);
    c.outline(LINE); b.blit(c, x, y);
  }

  function doormat(b, x, y, w) { b.r('#a04848', x, y, w, 2); b.r('#d87868', x + 1, y, w - 2, 1); b.p('#f8e8c0', x, y); b.p('#f8e8c0', x + w - 1, y); }

  function chimney(b, x, y, w, h) {
    b.r(LINE, x, y, w, h);
    for (var j = 1; j < h; j++) for (var i = 1; i < w - 1; i++) {
      var r = Math.floor(j / 3), s = (i + r * 3) % 6;
      b.p(j % 3 === 2 || s === 0 ? '#7c3c38' : i > w - 4 ? '#a04c40' : hash(Math.floor((i + r * 3) / 6), r, 3) < 0.3 ? '#e09070' : '#c86850', x + i, y + j);
    }
    b.r(LINE, x - 1, y, w + 2, 5); b.r(STONE[3], x, y + 1, w, 2); b.r(STONE[1], x, y + 3, w, 1); b.r('#382830', x + 2, y + 1, w - 4, 1);
  }

  function ivy(b, pts, seed) {
    pts.forEach(function (p, i) { leaf(b, p[0], p[1], p[2], p[3] || p[2], LEAF, seed + i); });
  }

  function pot(b, x, y, bloom) {   // 10 x 14 potted shrub
    var c = new Buf(b.w, b.h);
    leaf(c, x + 5, y + 4.5, 5, 4.8, LEAF, x); c.outline('#184838'); b.blit(c, 0, 0);
    if (bloom) { Art.rosebud(b, x + 2, y + 2); Art.rosebud(b, x + 6, y + 3); Art.rosebud(b, x + 4, y + 6); }
    b.r(LINE, x + 1, y + 8, 8, 3); b.r(LINE, x + 2, y + 10, 6, 4); b.r('#d87850', x + 2, y + 9, 6, 1); b.r('#f0a070', x + 2, y + 9, 2, 1); b.r('#c06040', x + 3, y + 11, 4, 2); b.r('#e08860', x + 3, y + 11, 1, 2);
  }

  /* ---------- home ---------- */

  building('house', 96, 96, function (b, info) {
    chimney(b, 71, 2, 13, 26); info.chimney = [77, 2];
    slope(b, 48, 11, 57, 35, 48, RED, 1);
    wall(b, 5, 58, 86, 34, CREAM, 'plaster', 2);
    footing(b, 4, 88, 88, 8, 3);
    // Corner posts and a rail of timber.
    [[5, 4], [87, 4]].forEach(function (p) { b.r(LINE, p[0], 58, p[1], 31); b.r(WOOD[2], p[0] + 1, 60, p[1] - 2, 28); b.r(WOOD[1], p[0] + 1, 58, p[1] - 2, 3); });
    // Entry gable.
    gable(b, 48, 24, 25, 1.25, 8, 90, RED, CREAM);
    b.r(LINE, 27, 62, 42, 1); b.r(WOOD[2], 27, 63, 42, 2); b.r(WOOD[3], 27, 63, 42, 1); b.r(LINE, 27, 65, 42, 1);
    b.r(CREAM[1], 27, 66, 42, 2);
    [26, 67].forEach(function (x) { b.r(LINE, x, 60, 4, 30); b.r(WOOD[2], x + 1, 61, 2, 28); b.r(WOOD[3], x + 1, 61, 1, 28); });
    footing(b, 26, 88, 45, 8, 4);
    // Attic window: a little heart of glass.
    b.ell(LINE, 48, 52, 8.5, 8.5); b.ell(WOOD[3], 48, 52, 7.4, 7.4); b.ell(LINE, 48, 52, 6, 6); b.ell(GLASS[1], 48, 52, 5, 5);
    b.r(GLASS[3], 45, 50, 2, 1); b.r(GLASS[2], 45, 51, 1, 2); b.r(GLASS[2], 50, 53, 2, 1);
    b.r(WOOD[3], 47, 47, 2, 10); b.r(WOOD[3], 43, 51, 10, 2);
    info.lit.push([45, 48, 2, 3], [44, 49, 1, 2], [49, 48, 2, 3], [51, 49, 1, 2], [45, 53, 2, 3], [44, 53, 1, 2], [49, 53, 2, 3], [51, 53, 1, 2]);
    // Door with a heart, stone steps, mat.
    b.r(LINE, 38, 68, 20, 28); b.r(WOOD[3], 39, 69, 18, 27); b.r(WOOD[1], 56, 69, 1, 27);
    door(b, 40, 70, 16, 23, ['#7c3438', '#a04440', '#c46050', '#e08468'], true);
    heart(b, 44, 77, 7, 6, '#ffd0d8'); b.r('#fce898', 52, 83, 2, 2); b.p('#a07030', 53, 84);
    b.r(LINE, 36, 92, 24, 4); b.r(STONE[3], 37, 93, 22, 1); b.r(STONE[2], 37, 94, 22, 1); doormat(b, 41, 93, 14);
    [9, 71].forEach(function (x, i) {
      win(b, info.lit, x, 64, 16, 17, { curtain: ['#e88098', '#fcc8d0'] });
      flowerBox(b, x - 1, 79, 18, i + 1);
    });
    // Ivy up the right corner, roses by the wall.
    ivy(b, [[92, 88, 3.5, 6], [92, 79, 3, 5], [93, 70, 2.6, 5], [91, 63, 3.6, 4], [87, 59, 4, 3], [90, 55, 3.4, 3.4], [82, 58, 3.4, 2.4]], 20);
    Art.rosebud(b, 90, 60); Art.rosebud(b, 91, 75); Art.rosebud(b, 85, 58); Art.rosebud(b, 92, 85);
    ivy(b, [[6, 92, 5.5, 4], [15, 93, 5, 3], [23, 93, 4, 3], [76, 93, 5, 3], [84, 92, 5, 4], [92, 93, 4, 3]], 30);
    [[4, 90], [12, 92], [20, 92], [75, 92], [82, 90], [90, 91]].forEach(function (p) { Art.rosebud(b, p[0], p[1]); });
    b.r('#184838', 1, 95, 26, 1); b.r('#184838', 72, 95, 24, 1);
  });

  /* ---------- chapel ---------- */

  function archWin(b, lit, x, y, w, h) {   // stained glass, pointed-round top
    var c = new Buf(w, h), g = new Buf(w, h), r = w / 2, i, j;
    for (j = 0; j < h; j++) for (i = 0; i < w; i++) {
      var u = i + 0.5 - r, v = j + 0.5 - r;
      if (j >= r || u * u + v * v <= r * r) c.p(STONE[4], i, j);
    }
    c.outline(LINE);
    var P = ['#f8a0b8', '#a8b8f8', '#fce08c', '#a0e0c8'];
    for (j = 2; j < h - 2; j++) {
      var run = null;
      for (i = 2; i < w - 2; i++) {
        u = i + 0.5 - r; v = j + 0.5 - r;
        if (j < r && u * u + v * v > (r - 1.8) * (r - 1.8)) continue;
        if (i === w >> 1 && w % 2 || j % 5 === 1 && j > 3) { g.p('#6c5c80', i, j); run = null; continue; }
        g.p(P[(Math.floor(j / 5) + (i < r ? 0 : 1)) % 4], i, j);
        if (run) run[2]++; else lit.push(run = [x + i, y + j, 1, 1]);
      }
    }
    b.blit(c, x, y); b.blit(g, x, y);
    b.r(LINE, x - 1, y + h - 1, w + 2, 3); b.r(STONE[3], x, y + h, w, 1);
  }

  building('church', 112, 136, function (b, info) {
    var x, y, c, lit = info.lit;
    slope(b, 56, 58, 97, 46, 56, VIOLET, 5);
    wall(b, 5, 98, 102, 34, WHITE, 'plaster', 6);
    footing(b, 4, 126, 104, 10, 7);
    [5, 101].forEach(function (x) { b.r(LINE, x - 1, 104, 8, 32); b.r(WHITE[2], x, 106, 6, 29); b.r(WHITE[1], x + 4, 106, 2, 29); b.r(STONE[3], x, 105, 6, 2); b.r(STONE[1], x, 107, 6, 1); b.r(STONE[2], x, 130, 6, 5); b.r(STONE[1], x + 4, 130, 2, 5); });
    [15, 26, 77, 88].forEach(function (x) { archWin(b, lit, x, 104, 9, 19); });
    // Tower.
    wall(b, 36, 44, 40, 92, WHITE, 'plaster', 8);
    b.r(WHITE[1], 72, 46, 3, 88); b.r(WHITE[3], 37, 48, 2, 84);
    for (y = 50; y < 126; y += 8) { b.r(STONE[2], 37, y, y % 16 === 2 ? 5 : 3, 4); b.r(STONE[1], 37, y + 3, y % 16 === 2 ? 5 : 3, 1); b.r(STONE[1], y % 16 === 2 ? 70 : 72, y, y % 16 === 2 ? 5 : 3, 4); }
    // Belfry with its bell.
    c = new Buf(20, 22);
    for (y = 0; y < 22; y++) for (x = 0; x < 20; x++) { var u = x + 0.5 - 10, v = y + 0.5 - 10; if (y >= 10 || u * u + v * v <= 100) c.p(STONE[3], x, y); }
    c.outline(LINE);
    for (y = 2; y < 22; y++) for (x = 2; x < 18; x++) { u = x + 0.5 - 10; v = y + 0.5 - 10; if (y >= 10 || u * u + v * v <= 58) c.p(y < 9 ? '#383860' : '#50508c', x, y); }
    b.blit(c, 46, 47);
    b.r(WOOD[1], 48, 53, 16, 1);
    b.map(['....kk....', '...kYYk...', '..kHYYDk..', '..kHYYDk..', '..kHYYDk..', '.kHYYYDDk.', '.kHYYYDDk.', 'kHHYYYYDDk', 'kkkkkkkkkk', '....kDk...', '.....k....'],
      { k: LINE, H: '#fff0a8', Y: '#f0c048', D: '#b87830' }, 51, 53);
    b.r(LINE, 34, 68, 44, 5); b.r(STONE[4], 35, 69, 42, 2); b.r(STONE[2], 35, 71, 42, 1); b.r(WHITE[0], 37, 73, 38, 1); b.r(WHITE[1], 37, 74, 38, 1);
    // Spire, lit from the left.
    c = new Buf(112, 136);
    for (y = 9; y < 48; y++) {
      var hw = y < 40 ? 1.5 + (y - 9) * 0.56 : 19 + (y - 40) * 0.6;
      for (x = 0; x < 112; x++) {
        u = x + 0.5 - 56; if (Math.abs(u) > hw) continue;
        var k = tile(x, y - 1, u < -hw * 0.35 ? [VIOLET[1], VIOLET[2], VIOLET[3], VIOLET[4], VIOLET[4]] : u > hw * 0.4 ? [VIOLET[0], VIOLET[0], VIOLET[1], VIOLET[2], VIOLET[2]] : VIOLET, 9);
        if (y > 44) k = y === 45 ? VIOLET[4] : VIOLET[1];
        c.p(k, x, y);
      }
    }
    c.outline(LINE); b.blit(c, 0, 0);
    b.map(['...kkkk...', '...kHYk...', 'kkkkHYkkkk', 'kHHHHYYYYk', 'kkkkHYkkkk', '...kHYk...', '...kHYk...', '...kHYk...', '...kHYk...', '..kHYYYk..', '..kkkkkk..'],
      { k: LINE, H: '#fff0a8', Y: '#f0c048' }, 51, 0);
    // Heart-shaped rose window.
    c = new Buf(112, 136); heart(c, 47, 78, 18, 17, LINE);
    [LINE, STONE[4], LINE].forEach(function (col) {   // grow the frame outwards ring by ring
      var o = c.d.slice();
      for (y = 70; y < 100; y++) for (x = 40; x < 72; x++) if (!o[y * 112 + x] && (o[y * 112 + x - 1] || o[y * 112 + x + 1] || o[y * 112 + x - 112] || o[y * 112 + x + 112])) c.p(col, x, y);
    });
    b.blit(c, 0, 0);
    heart(b, 47, 78, 18, 17, function (u, v, x, y) {
      if (x === 55 || x === 56) return '#a03c68';
      if (y === 85) return '#a03c68';
      var d = Math.abs(u) + Math.abs(v + 0.1);
      return d < 0.42 ? '#fff0c0' : d < 0.8 ? '#fcb8cc' : (x + y) % 5 === 0 ? '#f8a0b8' : u + v > 0.6 ? '#d85088' : '#f07ca0';
    });
    for (y = 78; y < 95; y++) { var run = null; for (x = 47; x < 65; x++) { var g = b.g(x, y); if (['#fff0c0', '#fcb8cc', '#f8a0b8', '#d85088', '#f07ca0'].indexOf(g) >= 0) { if (run) run[2]++; else lit.push(run = [x, y, 1, 1]); } else run = null; } }
    // Door, steps, garland.
    c = new Buf(30, 34);
    for (y = 0; y < 34; y++) for (x = 0; x < 30; x++) { u = x + 0.5 - 15; v = y + 0.5 - 15; if (y >= 15 || u * u + v * v <= 225) c.p(STONE[3], x, y); }
    c.outline(LINE); b.blit(c, 41, 100);
    door(b, 45, 104, 22, 29, [WOOD[0], WOOD[1], WOOD[2], WOOD[3]], true);
    b.r(LINE, 55, 105, 2, 27); [47, 59].forEach(function (x) { b.r('#d8b058', x, 116, 6, 1); b.r('#d8b058', x, 126, 6, 1); });
    b.r('#fce898', 53, 121, 1, 3); b.r('#fce898', 58, 121, 1, 3);
    for (var a = 0; a <= 16; a++) {
      var t = Math.PI * a / 16; leaf(b, 56 - Math.cos(t) * 13.5, 115 - Math.sin(t) * 13, 2.8, 2.8, LEAF, 40 + a);
    }
    ivy(b, [[42.5, 119, 2.5, 3], [69.5, 119, 2.5, 3], [42.5, 124, 2, 3], [69.5, 124, 2, 3]], 60);
    [[41, 113], [43, 106], [48, 101], [54, 99], [60, 101], [65, 106], [67, 113]].forEach(function (p, i) {
      if (i % 2) Art.rose(b, p[0], p[1]); else b.map(['.WW.', 'WLWS', 'WWSS', '.SS.'], { W: '#fffcf4', L: '#fce8b0', S: '#d8d0e4' }, p[0], p[1]);
    });
    Art.rosebud(b, 41, 119); Art.rosebud(b, 69, 119); Art.rosebud(b, 42, 124); Art.rosebud(b, 69, 124);
    b.r(LINE, 39, 131, 34, 5); b.r(STONE[4], 40, 132, 32, 1); b.r(STONE[2], 40, 133, 32, 2); b.r(LINE, 37, 135, 38, 1);
    b.r('#e06088', 47, 131, 18, 4); b.r('#f8a0b8', 48, 131, 16, 1); b.r('#f8a0b8', 48, 133, 16, 1);
    // White and pink bushes along the wall.
    [[16, 131], [27, 131], [83, 131], [94, 131]].forEach(function (p, i) { ivy(b, [[p[0], p[1], 6, 4.6]], 70 + i); Art.rosebud(b, p[0] - 4, p[1] - 1); Art.rosebud(b, p[0] + 1, p[1] - 3); Art.rosebud(b, p[0] + 2, p[1] + 1); });
  });

  /* ---------- post office ---------- */

  function envelope(b, x, y) {   // 14 x 10
    b.box(LINE, '#fffcf0', x, y, 14, 10); b.r('#e0d0b0', x + 1, y + 8, 12, 1);
    for (var i = 0; i < 6; i++) { b.p('#b09878', x + 1 + i, y + 1 + Math.floor(i * 0.8)); b.p('#b09878', x + 12 - i, y + 1 + Math.floor(i * 0.8)); }
    b.map(['.R.R.', 'RRRRR', '.RRR.', '..R..'], { R: '#e04c64' }, x + 5, y + 4); 
  }

  building('post', 88, 84, function (b, info) {
    slope(b, 44, 8, 46, 34, 44, TEAL, 11);
    wall(b, 5, 47, 78, 33, CREAM, 'plaster', 12);
    // Brick lower wall.
    for (var y = 68; y < 78; y++) for (var x = 6; x < 82; x++) { var r = Math.floor((y - 68) / 3); b.p((y - 68) % 3 === 2 || (x + r * 3) % 6 === 0 ? '#a85848' : (y - 68) % 3 === 0 ? '#e09878' : '#d07c60', x, y); }
    b.r(LINE, 5, 67, 78, 1); footing(b, 4, 77, 80, 7, 13);
    gable(b, 44, 12, 23, 0.95, 7, 80, TEAL, CREAM);
    // Round plaque with the letter.
    b.ell(LINE, 44, 34, 11, 9.5); b.ell('#f0c860', 44, 34, 10, 8.5); b.ell('#b83c44', 44, 34, 9, 7.5); envelope(b, 37, 29);
    b.r(LINE, 24, 46, 40, 6); b.r(TEAL[1], 25, 47, 38, 4); b.r(TEAL[3], 25, 47, 38, 1); 
    [29, 33, 37, 41, 45, 49, 53, 57].forEach(function (x, i) { b.r('#fff8e0', x, 48, i % 3 ? 2 : 3, 2); });
    b.r(CREAM[1], 25, 52, 38, 2);
    [23, 62].forEach(function (x) { b.r(LINE, x, 52, 4, 30); b.r('#fff8e8', x + 1, 52, 2, 29); b.r('#d0b088', x + 2, 52, 1, 29); });
    footing(b, 24, 77, 40, 7, 14);
    // Door with a glazed top and a mail slot.
    b.r(LINE, 34, 54, 20, 27); b.r('#fff8e8', 35, 55, 18, 26); door(b, 36, 56, 16, 25, [TEAL[0], TEAL[1], TEAL[2], TEAL[3]]);
    b.r(LINE, 38, 58, 12, 9); pane(b, info.lit, 39, 59, 4, 7); pane(b, info.lit, 45, 59, 4, 7); b.r(TEAL[3], 43, 59, 2, 7);
    b.r(LINE, 40, 70, 8, 3); b.r('#f0c860', 41, 71, 6, 1); b.r('#fce898', 49, 69, 1, 3);
    b.r(LINE, 32, 80, 24, 4); b.r(STONE[3], 33, 81, 22, 1); b.r(STONE[2], 33, 82, 22, 1); doormat(b, 37, 81, 14);
    [7, 65].forEach(function (x) { win(b, info.lit, x, 51, 16, 16, { sill: true, curtain: ['#58a890', '#b8e4cc'] }); });
    // Hanging sign on an iron arm, left; stamp poster and parcel, right.
    b.r('#383c48', 0, 50, 7, 1); b.r('#383c48', 1, 51, 1, 2); b.r('#383c48', 8, 51, 1, 1);
    b.box(LINE, '#fffcf0', 0, 53, 9, 8); b.p('#b09878', 2, 55); b.p('#b09878', 3, 56); b.p('#b09878', 4, 57); b.p('#b09878', 5, 56); b.p('#b09878', 6, 55); b.r('#e04c64', 1, 59, 7, 1);
    b.box(LINE, WOOD[3], 68, 73, 13, 11); b.r(WOOD[4], 69, 74, 11, 1); b.r(WOOD[1], 69, 82, 11, 1); b.r('#e04c64', 73, 74, 2, 9); b.r('#e04c64', 69, 78, 11, 1);
    b.box(LINE, '#e8c088', 71, 67, 9, 7); b.r('#58a8e0', 75, 68, 1, 5); b.r('#fce0b0', 72, 68, 3, 1);
    pot(b, 11, 70, true);
  });

  /* ---------- station ---------- */

  building('station', 128, 92, function (b, info) {
    var x, y, PL = [WOOD[1], '#c08850', '#dca868', '#ecc488'];
    slope(b, 64, 18, 52, 52, 64, SLATE, 15);
    wall(b, 7, 53, 114, 34, PL, 'plank', 16);
    footing(b, 6, 82, 116, 10, 17);
    // Platform posts with brackets.
    [8, 38, 86, 116].forEach(function (x) {
      b.r(LINE, x - 1, 53, 6, 36); b.r('#fff4dc', x, 53, 4, 35); b.r('#d0b088', x + 3, 53, 1, 35); b.r(SLATE[1], x, 84, 4, 4);
    });
    // Centre gable with the clock.
    gable(b, 64, 2, 30, 0.95, 8, 84, SLATE, CREAM);
    b.ell(LINE, 64, 26, 11, 11); b.ell('#f0c860', 64, 26, 10, 10); b.ell('#a07030', 64, 26, 8.6, 8.6); b.ell('#fffcf0', 64, 26, 8, 8);
    b.r(LINE, 63, 19, 2, 2); b.r(LINE, 63, 31, 2, 2); b.r(LINE, 57, 25, 2, 2); b.r(LINE, 69, 25, 2, 2);
    b.r(LINE, 63, 21, 1, 6); b.r(LINE, 63, 26, 4, 1); b.p('#e04c64', 63, 26); b.p(LINE, 67, 27);
    // Name board with a little engine on it.
    b.box(LINE, SLATE[1], 40, 40, 48, 15); b.r(SLATE[2], 41, 41, 46, 1); b.box('#f0c860', SLATE[1], 42, 42, 44, 11);
    b.map([
      '.ww......wwwww.',
      '..w..w....w..w.',
      '..w.www...w..w.',
      'wwwwwwwwwwwwww.',
      'wwwwwwwwwwwwwww',
      'wwwwwwwwwwwwwww',
      '..oo..oo..ooo..',
      '..oo..oo..ooo..'], { w: '#fff8e0', o: '#f0c860' }, 57, 44);
    [47, 77].forEach(function (x) { heart(b, x, 45, 5, 5, '#f8a0b8'); });
    b.r(CREAM[0], 38, 55, 52, 2);
    for (y = 57; y < 84; y++) for (x = 38; x < 90; x++) b.p((x - 38) % 5 === 4 ? '#c08850' : (x - 38) % 5 === 0 ? '#ecc488' : '#dca868', x, y);
    [37, 87].forEach(function (x) { b.r(LINE, x, 55, 5, 32); b.r('#fff4dc', x + 1, 55, 3, 31); b.r('#d0b088', x + 3, 55, 1, 31); });
    footing(b, 37, 82, 55, 10, 18);
    // Wide double door.
    b.r(LINE, 48, 57, 32, 31); b.r('#fff4dc', 49, 58, 30, 30); b.r('#d0b088', 78, 58, 1, 30);
    [51, 64].forEach(function (x) {
      door(b, x, 60, 13, 28, [SLATE[0], SLATE[1], SLATE[2], SLATE[3]]);
      b.r(LINE, x + 2, 62, 9, 13); pane(b, info.lit, x + 3, 63, 7, 5); pane(b, info.lit, x + 3, 69, 7, 5); b.r(SLATE[3], x + 3, 68, 7, 1);
    });
    b.r('#fce898', 61, 77, 1, 4); b.r('#fce898', 66, 77, 1, 4);
    b.r(LINE, 45, 87, 38, 5); b.r(STONE[4], 46, 88, 36, 1); b.r(STONE[2], 46, 89, 36, 2); b.r('#f0c860', 49, 88, 30, 1);
    // Windows, waiting bench, luggage.
    [16, 95].forEach(function (x) { win(b, info.lit, x, 57, 18, 17, { sill: true, frame: '#fff4dc' }); });
    b.r(LINE, 14, 76, 22, 4); b.r(RED[2], 15, 77, 20, 2); b.r(RED[3], 15, 77, 20, 1); b.r(LINE, 13, 81, 24, 4); b.r(RED[2], 14, 82, 22, 2); b.r(RED[3], 14, 82, 22, 1); b.r(LINE, 15, 85, 3, 6); b.r(LINE, 32, 85, 3, 6);
    b.box(LINE, '#b06848', 94, 80, 15, 11); b.r('#d08c60', 95, 81, 13, 1); b.r('#e8c088', 97, 81, 2, 9); b.r('#e8c088', 104, 81, 2, 9); b.r(LINE, 99, 78, 5, 1); b.r(LINE, 99, 78, 1, 3); b.r(LINE, 103, 78, 1, 3);
    b.box(LINE, '#5890a8', 97, 73, 11, 6); b.r('#90c4cc', 98, 74, 9, 1); b.r('#f0c860', 102, 75, 2, 2); 
    pot(b, 108, 77, true); 
  });

  /* ---------- cafe ---------- */

  function awning(b, x, y, w, h) {
    for (var i = 0; i < w; i++) {
      var s = Math.floor(i / 5), red = s % 2 === 0, m = i % 5, drop = m === 0 || m === 4 ? 0 : 1;
      for (var j = 0; j < h + drop; j++) {
        var c = red ? (j < 2 ? '#f08878' : j > h - 5 ? '#b83c48' : '#dc5454') : (j < 2 ? '#ffffff' : j > h - 5 ? '#e0c8a0' : '#fff4dc');
        if (m === 0 && s && j > h - 4) c = LINE;
        b.p(c, x + i, y + j);
      }
      b.p(LINE, x + i, y + h + drop); b.p(LINE, x + i, y - 1);
    }
    b.r(LINE, x - 1, y - 1, 1, h + 1); b.r(LINE, x + w, y - 1, 1, h + 1);
  }

  building('cafe', 96, 88, function (b, info) {
    var lit = info.lit;
    chimney(b, 13, 2, 12, 24); info.chimney = [19, 2];
    slope(b, 48, 11, 46, 37, 48, BROWN, 21);
    wall(b, 4, 47, 88, 37, ['#b08060', '#e8c4a0', '#fce4c4', '#fff4e0'], 'plaster', 22);
    // Wainscot of painted boards.
    b.r(LINE, 4, 73, 88, 1); for (var x = 5; x < 91; x++) b.r(x % 5 === 0 ? '#803c3c' : x % 5 === 1 ? '#c87060' : '#a85450', x, 74, 1, 10);
    footing(b, 3, 82, 90, 6, 23);
    // Cup sign on the roof line.
    b.ell(LINE, 48, 29.5, 16, 14.5); b.ell('#f0c860', 48, 29.5, 15, 13.5); b.ell('#b07838', 48, 29.5, 13.6, 12.1); b.ell('#fff8e0', 48, 29.5, 13, 11.5);
    b.map([
      '.....s....s.........',
      '....s....s..........',
      '.....s....s.........',
      '....................',
      'kkkkkkkkkkkkkkk.....',
      'kbbbbbbbbbbbbbk.....',
      'kHRRRRRRRRRRRDkkkk..',
      'kHRRRRRRRRRRRDk..kk.',
      'kHRRRRRRRRRRRDk...k.',
      'kHRRRRRRRRRRRDk..kk.',
      '.kHRRRRRRRRRDkkkkk..',
      '.kHRRRRRRRRRDk......',
      '..kDRRRRRRRDk.......',
      'kkkkkkkkkkkkkkkk....',
      '.kcccccccccccck.....',
      '..kkkkkkkkkkkk......'], { k: LINE, s: '#c09878', b: '#7c4830', H: '#f8a090', R: '#dc5454', D: '#a83c48', c: '#e8c890' }, 39, 20);
    heart(b, 44, 27, 5, 5, '#fff4dc');
    // Door.
    b.r(LINE, 37, 58, 22, 27); b.r(WOOD[3], 38, 59, 20, 26); b.r(WOOD[1], 57, 59, 1, 26);
    door(b, 40, 61, 16, 24, ['#5c3030', '#803c3c', '#a85450', '#c87060']);
    b.r(LINE, 42, 63, 12, 13); pane(b, lit, 43, 64, 4, 11); pane(b, lit, 49, 64, 4, 11); b.r('#c87060', 47, 64, 2, 11);
    b.r('#fce898', 53, 78, 2, 2);
    // Big windows, then one long awning.
    [[7, 28], [61, 28]].forEach(function (w) { win(b, lit, w[0], 54, w[1], 21, { frame: WOOD[3], frameDark: WOOD[1] }); });
    // Cakes and a vase on the window sill.
    [[11, 0], [65, 0]].forEach(function (p) {
      b.map(['.r...', 'ppppp', 'wwwww', 'ppppp'], { r: '#e04848', p: '#f89cb4', w: '#fff4e0' }, p[0], 68);
    });
    b.r('#fffcf0', 26, 69, 3, 3); b.r('#fffcf0', 80, 69, 3, 3); b.p('#e06088', 27, 68); b.p('#e06088', 81, 68);
    awning(b, 3, 48, 90, 11);
    b.r(LINE, 35, 84, 26, 4); b.r(STONE[3], 36, 85, 24, 1); b.r(STONE[2], 36, 86, 24, 1); doormat(b, 41, 85, 14);
    pot(b, 25, 74, true); pot(b, 1, 74, false); pot(b, 85, 74, true);
    // Menu board.
    b.r(LINE, 64, 72, 16, 16); b.r(WOOD[3], 65, 73, 14, 13); b.r(LINE, 66, 74, 12, 11); b.r('#34504c', 67, 75, 10, 9); b.r('#fff4dc', 69, 76, 6, 1);
    b.r('#f8a0b8', 68, 78, 4, 1); b.r('#fff4dc', 74, 78, 2, 1); b.r('#fce08c', 68, 80, 5, 1); b.r('#fff4dc', 74, 80, 2, 1); b.r('#a0e0c8', 68, 82, 3, 1); b.r('#fff4dc', 74, 82, 2, 1);
    b.r(WOOD[1], 65, 86, 14, 1); b.d[87 * 96 + 70] = b.d[87 * 96 + 71] = b.d[87 * 96 + 72] = b.d[87 * 96 + 73] = LINE;
  });
})();
