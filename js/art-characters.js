/* 原创像素人物：用字符画定义，A 是短发男生，B 是编辫子女生。每方向 4 格走路动画。 */
(function () {
  const OLW = window.OLW = window.OLW || {};
  OLW.Art = OLW.Art || { tex: {} };
  const HEAD_A = {
    down: ['.....oooooo.....','...oohhhhhhoo...','..ohhHHHhhhhho..','.ohhHHhhhhhhhho.','.ohhhhhhhhhhhho.','.ohhhshhshhshho.','.ohhssssssssSho.','.ohssessssessho.','.osssessssessso.','..osbssssssbso..','...osssssssso...','....oossssoo....'],
    up:   ['.....oooooo.....','...oohhhhhhoo...','..ohhHHHhhhhho..','.ohhHHhhhhhhhho.','.ohhhhhhhhhhhho.','.ohhhhhhhhhhhho.','.ohhhhhhhhhhhho.','.ohhhhhhhhhhhho.','.oshhhhhhhhhhso.','..ohhhhhhhhhho..','...ohhhhhhhho...','....oohhhhoo....'],
    left: ['.....oooooo.....','...oohhhhhhoo...','..ohhHHHhhhhho..','.ohhHHhhhhhhhho.','.ohhhhhhhhhhhho.','.ohshhshhhhhhho.','.ossssssshhhhho.','.osesssssShhhho.','.osesssssSshhho.','..osbsssssshho..','...ossssssoo....','....ooosso......'],
  };
  const BODY_A = {
    down: ['...occcwwccco...','..ocCccccccCco..','..osCccccccCso..','..ooCccccccCoo..','....oppppppo....'],
    up:   ['...occcccccco...','..ocCccccccCco..','..osCccccccCso..','..ooCccccccCoo..','....oppppppo....'],
    left: ['....occccco.....','....occCCcco....','....occCCcco....','....occssco.....','....opppppo.....'],
  };
  const HEAD_B = {
    down: ['.....oooooo.....','...oohhhhhhoo...','..ohhHHHhhhhho..','.ohhHHhhhhhhhho.','.ohhhhhhhhhhhho.','.ohhhhhhhhhhhho.','.ohhshhsshhshho.','.ohssessssessho.','.ohssessssessho.','.ohsbssssssbsho.','.ohossssssssoho.','.ohooossssoooho.'],
    up:   ['.....oooooo.....','...oohhhhhhoo...','..ohhHHHhhhhho..','.ohhHHhhhhhhhho.','.ohhhhhhhhhhhho.','.ohhhhhhhhhhhho.','.ohhhhhhhhhhhho.','.ohhhhhhhhhhhho.','.ohhhhhhhhhhhho.','.ohhhhhhhhhhhho.','.ohhhhhhhhhhhho.','.ohhhhhhhhhhhho.'],
    left: ['.....oooooo.....','...oohhhhhhoo...','..ohhHHHhhhhho..','.ohhHHhhhhhhhho.','.ohhhhhhhhhhhho.','.ohhshhhhhhhhho.','.ossssssshhhhho.','.osesssssShhhho.','.osesssssShhhho.','..osbssssshhho..','...ossssssohho..','....ooossoohho..'],
  };
  const BODY_B = {
    down: ['.ohoccccccccoho.','.orocCccccCcoro.','..osCccccccCso..','...occcccccco...','..occcccccccco..','..oCcCccccCcCo..'],
    up:   ['.ohhhhhhhhhhhho.','..ohhhhhhhhhho..','..osohhhhhhoso..','...occrrrrcco...','..occcccccccco..','..oCcCccccCcCo..'],
    left: ['....occcccohho..','....occCCccoro..','....occCCccoo...','....occssccco...','...occcccccco...','...oCccccccCo...'],
  };
  const LEGS = {
    front: [['....oppooppo....','....okkookko....','.....oo..oo.....'], ['....oppookko....','....okkoooo.....','.....oo.........']],
    side:  [['.....opppo......','....okkkko......','.....oooo.......'], ['....oppopppo....','...okko.okko....','....oo...oo.....']],
  };
  const INK = { o: '#4a2c2c', s: '#fcd8b0', S: '#e8b488', e: '#3a2430', b: '#f49c90', w: '#fffaf0', k: '#7a4a34' };
  const LOOK = {
    A: { h: '#5c3a2c', H: '#8a5c40', c: '#4c8cd0', C: '#3468a8', p: '#c8a064', P: '#a07c48', r: '#fff' },
    B: { h: '#7c4428', H: '#b0703c', c: '#f08098', C: '#d05878', p: '#fcd8b0', P: '#e8b488', r: '#fff4a0' },
  };
  const mirror = rows => rows.map(r => [...r].reverse().join(''));
  const W = 16, H = 20;

  function paint(ctx, rows, y0, ink) {
    rows.forEach((row, y) => {
      if (row.length !== W) throw new Error('人物素材宽度错误：' + row);
      for (let x = 0; x < W; x++) if (row[x] !== '.') { ctx.fillStyle = ink[row[x]]; ctx.fillRect(x, y0 + y, 1, 1); }
    });
  }
  OLW.Art.DIRS = ['down', 'up', 'left', 'right'];
  /* 一张 4 列（动作）× 4 行（方向）的人物表 */
  OLW.Art.character = who => {
    const c = document.createElement('canvas'); c.width = W * 4; c.height = H * 4;
    const ctx = c.getContext('2d'), ink = Object.assign({}, INK, LOOK[who]);
    const head = who === 'A' ? HEAD_A : HEAD_B, body = who === 'A' ? BODY_A : BODY_B;
    OLW.Art.DIRS.forEach((dir, r) => {
      for (let f = 0; f < 4; f++) {
        const side = dir === 'left' || dir === 'right', src = side ? 'left' : dir;
        let top = head[src].concat(body[src]), legs = LEGS[side ? 'side' : 'front'][f % 2];
        if (f === 3 && !side) legs = mirror(legs);
        if (dir === 'right') { top = mirror(top); legs = mirror(legs); }
        ctx.save(); ctx.translate(f * W, r * H);
        paint(ctx, legs, 17, ink);
        // 裙子会盖住腿的第一排；迈步时身体下沉 1px
        const dip = f % 2;
        paint(ctx, dip ? top.slice(0, 17) : top, dip, ink);
        ctx.restore();
      }
    });
    return c;
  };
  OLW.Art.CHAR = { W, H };
})();
