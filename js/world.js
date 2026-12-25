/* 地图管理：道路、湖泊、摆设清单。坐标都是像素，物件的 y 是它碰到地面的那条线。 */
(function () {
  const OLW = window.OLW, { T, COLS, ROWS, W, H } = OLW.Config;
  const hash = (x, y) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

  // 石板路 [x, y, 宽, 高]，单位是格
  const ROADS = [
    [22, 20, 8, 6],                    // 中央广场
    [25, 12, 2, 8], [25, 26, 2, 12],   // 南北大街
    [9, 22, 13, 2], [30, 22, 12, 2],   // 东西大街
    [9, 12, 2, 10], [11, 14, 14, 2],   // 小屋
    [40, 12, 2, 10], [27, 14, 13, 2],  // 车站
    [14, 21, 2, 1], [35, 21, 2, 1],    // 邮局、咖啡馆门口
    [12, 24, 2, 7],                    // 花园
    [27, 33, 2, 2],                    // 湖畔
  ];
  const mask = new Uint8Array(COLS * ROWS);
  ROADS.forEach(([x, y, w, h]) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) mask[j * COLS + i] = 1; });
  const cell = (i, j) => (i < 0 || j < 0 || i >= COLS || j >= ROWS ? 0 : mask[j * COLS + i]);

  const LAKE = { x: 620, y: 544, rx: 146, ry: 94 };
  const PIER = { x: 464, y: 528, w: 80, h: 32 };
  const GARDEN = { x: 96, y: 448, w: 224, h: 176 };

  const World = OLW.World = { hash, LAKE, PIER, GARDEN, objects: [], solids: [] };
  /* >0.5 是道路；格子之间平滑过渡，所以转角是圆的 */
  World.road = (x, y) => {
    const fx = x / T - 0.5, fy = y / T - 0.5, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j;
    return (cell(i, j) * (1 - a) + cell(i + 1, j) * a) * (1 - b) + (cell(i, j + 1) * (1 - a) + cell(i + 1, j + 1) * a) * b;
  };
  /* >0 是水，数值越大离岸越远（约等于像素） */
  World.water = (x, y) => {
    const dx = (x - LAKE.x) / LAKE.rx, dy = (y - LAKE.y) / LAKE.ry, r = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx);
    return (1 + 0.05 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 5) - r) * LAKE.ry;
  };
  World.onPier = (x, y) => x >= PIER.x && x < PIER.x + PIER.w && y >= PIER.y && y < PIER.y + PIER.h;

  const solid = (x, y, w, h) => World.solids.push({ x, y, w, h });
  const FOOT = { tree: [12, 7], tree2: [12, 7], blossom: [12, 7], pine: [10, 6], bush: [16, 8], lamp: [6, 4], bench: [26, 8], fountain: [46, 28], table: [24, 10], well: [26, 14], sign: [6, 4], mailbox: [10, 6], barrel: [12, 8], crate: [12, 8], rock: [14, 7], fencePost: [6, 4], fence: [16, 4], swan: 0, boat: 0 };
  function put(tex, x, y, opt) {
    World.objects.push(Object.assign({ tex, x: Math.round(x), y: Math.round(y) }, opt));
    const f = FOOT[tex]; if (f) solid(x - f[0] / 2, y - f[1], f[0], f[1]);
  }

  // 建筑物：上方 30px 的屋顶可以走到后面
  OLW.PLACES.forEach(p => {
    if (!p.tex) return;
    const t = OLW.Art.tex[p.tex];
    put(p.tex, p.x, p.y, { place: p.id });
    const depth = p.solid || t.h - 30;
    solid(p.x - t.w / 2 + 3, p.y - depth, t.w - 6, depth);
  });

  // 广场
  put('fountain', 416, 384);
  [[344, 330], [488, 330], [344, 426], [488, 426], [390, 262], [442, 262], [136, 262], [630, 268], [390, 520], [442, 600], [184, 396], [516, 334 + 58]].forEach(([x, y]) => put('lamp', x, y));
  put('bench', 376, 318); put('bench', 456, 318);
  put('sign', 446, 446);
  // 小屋的院子
  for (let x = 56; x < 120; x += 16) put('fence', x + 8, 232);
  put('fencePost', 122, 232); put('barrel', 220, 188); put('crate', 100, 190); put('well', 74, 180);
  // 邮局、咖啡馆、车站
  put('mailbox', 294, 336); put('table', 504, 326); put('table', 698, 344); put('table', 706, 312);
  put('barrel', 636, 330); put('crate', 574, 190); put('crate', 588, 186); put('bench', 744, 200);
  put('train', 636, 92); solid(560, 74, 152, 16);
  // 花园
  for (let i = 0; i < 14; i++) {
    const x = GARDEN.x + i * 16 + 8;
    if (i !== 6 && i !== 7) put(i % 3 === 1 ? 'hedgeRose' : 'hedge', x, GARDEN.y + 16);
    put(i % 4 === 2 ? 'hedgeRose' : 'hedge', x, GARDEN.y + GARDEN.h);
  }
  for (let j = 1; j < 10; j++) [0, 13].forEach(i => put((j + i) % 3 === 0 ? 'hedgeRose' : 'hedge', GARDEN.x + i * 16 + 8, GARDEN.y + 16 + j * 16));
  solid(GARDEN.x, GARDEN.y + 2, 96, 14); solid(GARDEN.x + 128, GARDEN.y + 2, 96, 14); solid(GARDEN.x, GARDEN.y + GARDEN.h - 14, GARDEN.w, 14);
  solid(GARDEN.x, GARDEN.y, 16, GARDEN.h); solid(GARDEN.x + GARDEN.w - 16, GARDEN.y, 16, GARDEN.h);
  put('arch', 208, 466); solid(188, 458, 10, 8); solid(218, 458, 10, 8);
  put('blossom', 132, 606); put('blossom', 284, 606); put('bench', 138, 500); put('bench', 278, 500);
  for (let i = 0; i < 44; i++) { // 爱心花圃，正上方留一个入口
    const a = (i + 0.5) / 44 * Math.PI * 2, x = 16 * Math.sin(a) ** 3, y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
    if (Math.abs(x) * 3.7 < 13 && y < 0) continue;
    put(i % 2 ? 'flowerP' : 'flowerR', 208 + x * 3.7, 538 + y * 3.5);
  }
  [[122, 480], [294, 480], [122, 560], [294, 560], [170, 604], [246, 604]].forEach(([x, y]) => { put('flowerY', x, y); put('flowerW', x + 9, y + 5); put('tuft', x - 8, y + 6); });
  // 湖畔
  put('bench', 442, 516); put('boat', 524, 586); put('swan', 640, 520, { swim: 1 }); put('swan', 662, 532, { swim: 1, flip: 1 });
  [[560, 482], [700, 580], [676, 604], [586, 610], [716, 500], [728, 512]].forEach(([x, y]) => put('lily', x, y));
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * Math.PI * 2 + 0.1, x = LAKE.x + Math.cos(a) * LAKE.rx * 1.01, y = LAKE.y + Math.sin(a) * LAKE.ry * 1.03;
    if (hash(i, 7) < 0.5 && !(x < 560 && y > 505 && y < 580)) put('reeds', x, y + 4);
  }

  const inBox = (x, y, b, r) => x > b.x - r && x < b.x + b.w + r && y > b.y - r && y < b.y + b.h + r;
  function free(x, y, r) {
    if (x < 24 || y < 40 || x > W - 24 || y > H - 12) return false;
    for (let k = 0; k < 9; k++) {
      const px = x + (k ? Math.cos(k * Math.PI / 4) * r : 0), py = y + (k ? Math.sin(k * Math.PI / 4) * r : 0);
      if (World.road(px, py) > 0.35 || World.water(px, py) > -6) return false;
    }
    if (inBox(x, y, GARDEN, r + 4) || inBox(x, y, { x: 520, y: 60, w: 312, h: 40 }, r)) return false;
    return !World.solids.some(s => inBox(x, y, s, r));
  }
  const tree = (tex, x, y) => { if (free(x, y, 9)) put(tex, x, y); };
  [[336, 146], [348, 206], [498, 146], [486, 206], [312, 196]].forEach(p => tree('blossom', ...p));
  [[62, 290], [84, 330], [160 - 28, 420], [60, 400], [300, 440], [350, 520], [340, 590], [464, 640], [480, 460], [560, 420], [700, 420], [770, 400], [780, 300], [560, 270], [520, 200], [770, 180]].forEach((p, i) => tree(i % 3 ? 'tree' : 'tree2', ...p));
  // 外围树林
  const kinds = ['tree', 'pine', 'tree2', 'pine', 'tree'];
  for (let x = 14; x < W; x += 25) {
    [[x, 38], [x + 12, 56], [x + 6, H - 6], [x - 5, H - 26]].forEach(([a, b], k) => {
      if (b > 45 && b < 100 && a > 500) return;
      if (k === 3 && World.water(a, b) > -20) return;
      put(kinds[Math.floor(hash(a, b) * 5)], a, b);
    });
  }
  for (let y = 84; y < H - 30; y += 24) [[12, y], [32, y + 12], [W - 12, y], [W - 32, y + 12]].forEach(([a, b]) => {
    if (a > 500 && b < 124) return;
    put(kinds[Math.floor(hash(a, b) * 5)], a, b);
  });
  solid(0, 0, W, 46); solid(0, 0, 18, H); solid(W - 18, 0, 18, H); solid(0, H - 10, W, 10);
  // 随机点缀（固定种子，每次打开都一样）
  for (let i = 0, n = 0; i < 500 && n < 26; i++) {
    const x = 40 + hash(i, 1) * (W - 80), y = 70 + hash(i, 2) * (H - 110), k = hash(i, 3);
    if (free(x, y, 17)) { put(k < 0.35 ? 'bush' : k < 0.6 ? 'tree' : k < 0.75 ? 'blossom' : k < 0.9 ? 'pine' : 'rock', x, y); n++; }
  }
  const FLOWERS = ['flowerR', 'flowerY', 'flowerB', 'flowerP', 'flowerW'];
  for (let i = 0; i < 46; i++) {
    const cx = 40 + hash(i, 11) * (W - 80), cy = 70 + hash(i, 12) * (H - 100), kind = FLOWERS[Math.floor(hash(i, 13) * 5)];
    for (let j = 0; j < 5; j++) {
      const x = cx + (hash(i, 20 + j) - 0.5) * 38, y = cy + (hash(i, 30 + j) - 0.5) * 26;
      if (free(x, y, 5)) put(j === 4 ? 'tuft' : kind, x, y);
    }
  }
  World.free = free;
})();
