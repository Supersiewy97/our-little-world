/* 地面：一次过逐像素画好草地、石板路、湖泊和阴影 */
(function () {
  const OLW = window.OLW, { W, H, T } = OLW.Config, World = OLW.World, hash = World.hash;
  const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const C = Object.fromEntries(Object.entries({
    g1: '#8ccc58', g2: '#84c452', g3: '#9cd868', g4: '#6cb048', edge: '#5a9c40',
    p1: '#ecd8a4', p2: '#e2ca92', p3: '#f4e4b8', joint: '#c4a470', rim: '#a08050',
    w1: '#58a8e0', w2: '#52a2dc', w3: '#7cc4ee', w4: '#a8e0f8', foam: '#e8f8f8', sand: '#e8d49c', bank: '#a87848', bank2: '#805430',
  }).map(([k, v]) => [k, rgb(v)]));

  function grass(x, y) {
    // 大块深浅 + 小草痕
    const big = Math.sin(x * 0.021 + Math.sin(y * 0.017) * 2) + Math.sin(y * 0.026 + x * 0.008);
    const cx = x >> 3, cy = y >> 3, lx = x & 7, ly = y & 7, h = hash(cx, cy + 999);
    if (h < 0.2) { // 一个小小的 v 形
      const ox = 1 + Math.floor(h * 20), v = (lx === ox && ly === 2) || (lx === ox + 2 && ly === 2) || (lx === ox + 1 && ly === 3) || (lx === ox && ly === 1);
      if (v) return h < 0.1 ? C.g4 : C.g3;
    }
    const d = big + ((x + y) & 1 ? 0.12 : -0.12);
    return d > 0.9 ? C.g3 : d < -0.7 ? C.g2 : C.g1;
  }
  function road(x, y, v) {
    if (v < 0.57) return C.rim;
    const row = Math.floor(y / 8), ox = x + (row & 1 ? 6 : 0) + (hash(row, 3) * 4 | 0), col = Math.floor(ox / 12), lx = ox - col * 12, ly = y - row * 8, h = hash(col, row);
    if (ly === 7 || lx === 11) return C.joint;
    if ((lx === 0 || lx === 10) && (ly === 0 || ly === 6)) return C.joint;
    if (ly === 0 || lx === 0) return C.p3;
    return h < 0.3 ? C.p2 : h > 0.86 ? C.p3 : C.p1;
  }
  function water(x, y, v) {
    if (World.water(x, y - 6) <= 0) return World.water(x, y - 2) <= 0 ? C.bank : World.water(x, y - 5) <= 0 ? C.bank2 : C.foam; // 北岸看得到土坡
    if (v < 2) return C.foam;
    if (v < 7 + Math.sin(x * 0.2) * 1.5) return C.w3;
    const h = hash(x >> 4, y >> 2);
    if (h < 0.12 && (y & 3) === 1 && (x & 15) > 3 && (x & 15) < 11) return C.w3;
    return v > 48 ? C.w2 : C.w1;
  }

  OLW.Art.ground = () => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'), img = ctx.createImageData(W, H), d = img.data;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      const px = x + 0.5, py = y + 0.5, wv = World.water(px, py);
      let p;
      if (wv > 0) p = water(x, y, wv);
      else if (wv > -5) p = hash(x, y) < 0.12 ? C.joint : C.sand;
      else {
        const v = World.road(px, py) + (hash(x >> 1, y >> 1) - 0.5) * 0.09;
        p = v > 0.5 ? road(x, y, v) : v > 0.43 ? C.edge : grass(x, y);
      }
      d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = 255;
    }
    // 柔和的落地阴影
    const wide = { tree: 13, tree2: 15, blossom: 13, pine: 11, fountain: 25, lamp: 5, bench: 14, table: 13, bush: 10, well: 15, mailbox: 7, sign: 6, rock: 8 };
    World.objects.forEach(o => {
      const rx = wide[o.tex]; if (!rx) return;
      const ry = Math.max(3, rx * 0.36);
      for (let y = -ry | 0; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
        if ((x * x) / (rx * rx) + (y * y) / (ry * ry) > 1) continue;
        const X = o.x + x + 2, Y = o.y + y - 1; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const i = (Y * W + X) * 4; if (img.shade && img.shade.has(i)) continue;
        (img.shade = img.shade || new Set()).add(i);
        d[i] *= 0.74; d[i + 1] *= 0.8; d[i + 2] *= 0.78;
      }
    });
    ctx.putImageData(img, 0, 0);
    const stamp = (key, x, y) => { ctx.save(); ctx.translate(x, y); OLW.Art.tex[key].draw(ctx, 0); ctx.restore(); };
    for (let x = 528; x < W; x += 16) stamp('rail', x, 84);
    const P = World.PIER;
    ctx.fillStyle = '#3c80b8'; ctx.fillRect(P.x + 14, P.y + P.h, P.w - 14, 5);
    for (let y = P.y; y < P.y + P.h; y += T) for (let x = P.x; x < P.x + P.w; x += T) stamp('pier', x, y);
    ctx.fillStyle = '#5a3420'; ctx.fillRect(P.x, P.y + P.h - 1, P.w, 2); ctx.fillRect(P.x, P.y - 1, P.w, 1);
    for (let x = P.x + 14; x < P.x + P.w; x += 30) { ctx.fillRect(x, P.y + P.h, 4, 5); }
    return c;
  };
})();
