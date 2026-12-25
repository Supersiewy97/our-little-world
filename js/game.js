/* 游戏初始化：建立画面、放置物件、环境动画、昼夜 */
(function () {
  const OLW = window.OLW, { W, H, VIEW } = OLW.Config, { World, UI, Store, Art } = OLW, hash = World.hash;
  const TINT = { day: [255, 255, 255], dusk: [255, 208, 176], night: [112, 128, 200] };
  const dim = (c, k) => Phaser.Display.Color.GetColor(c[0] * k, c[1] * k, c[2] * k);

  function canvas(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); return c; }

  class Town extends Phaser.Scene {
    constructor() { super('town'); }

    makeTextures() {
      const add = (key, c, fw, fh) => {
        const t = this.textures.addCanvas(key, c); let i = 0;
        if (fw) for (let y = 0; y < c.height; y += fh) for (let x = 0; x < c.width; x += fw) t.add(i++, 0, x, y, fw, fh);
      };
      Object.entries(Art.tex).forEach(([key, a]) => {
        add(key, canvas(a.w * a.frames, a.h, g => { for (let f = 0; f < a.frames; f++) { g.save(); g.translate(f * a.w, 0); a.draw(g, f); g.restore(); } }), a.w, a.h);
        if (a.lit && a.lit.length) add(key + '-lit', canvas(a.w, a.h, g => a.lit.forEach(([x, y, w, h]) => {
          g.fillStyle = '#ffc850'; g.fillRect(x, y, w, h); g.fillStyle = '#ffe898'; g.fillRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 3));
        })));
      });
      add('ground', Art.ground());
      ['A', 'B'].forEach(w => add('char' + w, Art.character(w), Art.CHAR.W, Art.CHAR.H));
      add('shadow', canvas(14, 5, g => { g.fillStyle = 'rgba(40,60,40,.35)'; g.fillRect(2, 0, 10, 5); g.fillRect(0, 1, 14, 3); }));
      add('ripple', canvas(48, 4, g => { g.fillStyle = '#b8e8fc'; g.fillRect(5, 1, 6, 1); g.fillRect(19, 1, 10, 1); g.fillRect(22, 3, 4, 1); g.fillRect(33, 1, 3, 1); g.fillRect(44, 1, 3, 1); }), 16, 4);
      const glow = (key, s, col) => add(key, canvas(s, s, g => { [1, 0.8, 0.6, 0.42, 0.24].forEach(k => { g.fillStyle = col; const r = s / 2 * k; for (let y = 0; y < s; y++) { const d = y + 0.5 - s / 2, w = Math.floor(Math.sqrt(Math.max(0, r * r - d * d))); if (w) g.fillRect(s / 2 - w, y, w * 2, 1); } }); }));
      glow('glow', 72, 'rgba(255,176,80,.075)');
      add('fly', canvas(3, 3, g => { g.fillStyle = 'rgba(230,255,120,.4)'; g.fillRect(0, 0, 3, 3); g.fillStyle = '#fbffb0'; g.fillRect(1, 1, 1, 1); }));
    }

    create() {
      OLW.scene = this; this.makeTextures();
      this.tinted = []; this.lights = []; this.anims2 = []; this.chimneys = []; this.puffs = []; this.look = null; this.clock = 0;
      this.tinted.push(this.add.image(0, 0, 'ground').setOrigin(0));
      World.objects.forEach((o, i) => {
        const a = Art.tex[o.tex], flat = o.tex === 'lily';
        const s = this.add.image(o.x, o.y, o.tex, 0).setOrigin(0.5, 1).setDepth(flat ? 4 : 10 + o.y).setFlipX(!!o.flip);
        // 奇数宽度会落在半个像素上，统一对齐
        s.x = o.x - (a.w % 2 ? 0.5 : 0);
        this.tinted.push(s);
        if (a.frames > 1) this.anims2.push({ s, seq: o.tex === 'fountain' ? [...Array(a.frames).keys()] : a.frames === 3 ? [0, 1, 2, 1] : [0, 1], ms: o.tex === 'fountain' ? 170 : o.swim ? 700 : 420 + hash(i, 5) * 260, off: hash(i, 6) * 4 });
        if (o.swim) this.swans = (this.swans || []).concat({ s, x: o.x, y: o.y });
        const left = o.x - a.w / 2, top = o.y - a.h;
        if (a.lit && a.lit.length) {
          this.lights.push(this.add.image(o.x, o.y, o.tex + '-lit').setOrigin(0.5, 1).setDepth(10.5 + o.y));
          (a.lit.length > 3 ? a.lit.filter((_, k) => k % Math.ceil(a.lit.length / 3) === 0) : a.lit).forEach(([x, y, w, h]) => this.lights.push(this.add.image(Math.round(left + x + w / 2), Math.round(top + y + h / 2), 'glow').setBlendMode('ADD').setDepth(5000)));
        }
        if (a.chimney) this.chimneys.push({ x: left + a.chimney[0], y: top + a.chimney[1], depth: 10.6 + o.y, next: hash(i, 9) * 900 });
      });
      for (let i = 0, n = 0; i < 200 && n < 34; i++) {
        const x = World.LAKE.x + (hash(i, 41) - 0.5) * 290, y = World.LAKE.y + (hash(i, 42) - 0.5) * 180;
        if (World.water(x, y) < 14 || World.onPier(x - 10, y) || World.onPier(x + 10, y)) continue;
        const s = this.add.image(Math.round(x), Math.round(y), 'ripple', 0).setDepth(3); this.tinted.push(s); n++;
        this.anims2.push({ s, seq: [0, 1, 2, -1, -1, -1], ms: 380, off: hash(i, 43) * 6 });
      }
      this.flies = [[150, 280], [208, 520], [260, 560], [350, 250], [480, 240], [600, 400], [330, 470], [720, 440]].map(([x, y], i) => {
        const s = this.add.image(x, y, i % 2 ? 'butterflyA' : 'butterflyB', 0).setDepth(4000); this.tinted.push(s); return { s, x, y, k: i * 1.7 };
      });
      this.sparks = Array.from({ length: 22 }, (_, i) => ({ s: this.add.image(0, 0, 'fly').setDepth(5001), x: 60 + hash(i, 51) * (W - 120), y: 230 + hash(i, 52) * 420, k: i * 2.3 }));

      this.cam = this.cameras.main; this.cam.setBounds(0, 0, W, H);
      this.tone = null; this.applyTone(this.target(), 1);
      this.center = { x: 416, y: 400 };
      this.fit(); addEventListener('resize', () => this.fit());
      const hud = UI.$('hud'), touch = UI.$('touch');
      UI.refreshHud();
      OLW.Panels.title(hero => { this.player = new OLW.Player(this, hero); this.tinted.push(this.player.hero.sprite, this.player.mate.sprite); this.toneKey = ''; hud.hidden = touch.hidden = false; UI.refreshHud(); });
      UI.$('btn-time').onclick = e => { const o = ['auto', 'day', 'night'], s = Store.settings(); Store.setSettings({ time: o[(o.indexOf(s.time) + 1) % 3] }); this.timeMode = null; UI.refreshHud(); e.currentTarget.blur(); };
      UI.$('btn-music').onclick = e => { const on = OLW.Audio.toggle(); e.currentTarget.textContent = on ? '音乐 开' : '音乐 关'; e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.blur(); };
      UI.$('btn-menu').onclick = () => OLW.Panels.menu();
      UI.$('prompt').onclick = () => OLW.Interaction.act();
    }

    /* 画布用小尺寸绘制，再放大整数倍，像素才会清晰 */
    fit() {
      const r = window.devicePixelRatio || 1, pw = innerWidth * r, ph = innerHeight * r;
      let z = Math.max(1, Math.floor(Math.sqrt(pw * ph) / VIEW)); z = Math.max(z, Math.ceil(pw / W), Math.ceil(ph / H));
      const w = Math.ceil(pw / z), h = Math.ceil(ph / z);
      this.scale.resize(w, h); this.cam.setSize(w, h);
      this.css = z / r; const c = this.game.canvas; c.style.width = w * this.css + 'px'; c.style.height = h * this.css + 'px';
    }

    target() {
      if (this.timeMode == null) this.timeMode = Store.settings().time;
      if (this.timeMode !== 'auto') return this.timeMode;
      const h = new Date().getHours(); return h >= 6 && h < 17 ? 'day' : h >= 17 && h < 19 ? 'dusk' : 'night';
    }
    applyTone(name, k) {
      const to = TINT[name], lit = { day: 0, dusk: 0.75, night: 1 }[name];
      this.tone = this.tone ? this.tone.map((v, i) => v + (to[i] - v) * k) : to.slice();
      this.lit = this.lit == null ? lit : this.lit + (lit - this.lit) * k;
      if (Math.abs(this.lit - lit) < 0.01) this.lit = lit;
      const key = this.tone.map(Math.round).join() + this.lit.toFixed(2); if (key === this.toneKey) return; this.toneKey = key;
      const col = dim(this.tone.map(Math.round), 1);
      this.tinted.forEach(s => s.setTint(col)); this.lights.forEach(s => s.setAlpha(this.lit).setVisible(this.lit > 0.01));
      this.color = col;
    }

    update(_, dt) {
      dt = Math.min(dt, 50); this.clock += dt; const t = this.clock;
      this.applyTone(this.target(), Math.min(1, dt / 350));
      this.anims2.forEach(a => { const f = a.seq[Math.floor(t / a.ms + a.off) % a.seq.length]; if (f !== a.f) { a.f = f; a.s.setVisible(f >= 0); if (f >= 0) a.s.setFrame(f); } });
      (this.swans || []).forEach(w => { const d = Math.round(Math.sin(t / 5200) * 16); w.s.setPosition(w.x + d, w.y); });
      this.flies.forEach(b => { const q = t / 1000 + b.k; b.s.setPosition(Math.round(b.x + Math.sin(q * 0.5) * 34 + Math.sin(q * 1.9) * 7), Math.round(b.y + Math.cos(q * 0.7) * 20 + Math.sin(q * 3.1) * 4)).setFrame(Math.floor(t / 130 + b.k) % 2).setVisible(this.lit < 0.9); });
      this.sparks.forEach(b => { const q = t / 1000 + b.k; b.s.setPosition(Math.round(b.x + Math.sin(q * 0.4) * 26), Math.round(b.y + Math.cos(q * 0.6) * 16)).setVisible(this.lit > 0.9 && Math.sin(q * 1.6) > -0.1); });
      this.chimneys.forEach(c => { if ((c.next -= dt) <= 0) { c.next = 900; this.puffs.push({ s: this.add.image(c.x, c.y, 'smoke', 0).setDepth(c.depth).setTint(this.color), x: c.x, y: c.y, age: 0 }); } });
      this.puffs = this.puffs.filter(p => { p.age += dt; if (p.age > 2700) { p.s.destroy(); return false; } p.s.setPosition(Math.round(p.x + Math.sin(p.age / 500) * 2 + p.age / 400), Math.round(p.y - 3 - p.age / 110)).setFrame(Math.min(2, Math.floor(p.age / 800))).setAlpha(p.age > 2200 ? 0.35 : 0.8); return true; });

      if (this.player) {
        this.player.update(dt);
        const a = this.look || { x: this.player.hero.x, y: this.player.hero.y - 8 };
        if (this.look || this.gliding) { // 看风景时镜头慢慢移过去，再慢慢回来
          const k = Math.min(1, dt / 500); this.center.x += (a.x - this.center.x) * k; this.center.y += (a.y - this.center.y) * k;
          this.gliding = !!this.look || Math.hypot(a.x - this.center.x, a.y - this.center.y) > 1;
        } else { this.center.x = a.x; this.center.y = a.y; }
      }
      const cw = this.cam.width, ch = this.cam.height, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      const sx = clamp(Math.round(this.center.x) - (cw >> 1), 0, W - cw), sy = clamp(Math.round(this.center.y) - (ch >> 1), 0, H - ch);
      this.cam.setScroll(sx, sy);
      if (this.player) { const h = this.player.hero, p = OLW.Interaction.update(h); UI.prompt(p, (Math.round(h.x) - sx) * this.css, (Math.round(h.y) - 27 - sy) * this.css); }
    }
  }

  const boot = () => new Phaser.Game({ type: Phaser.AUTO, parent: 'game', width: 320, height: 240, pixelArt: true, roundPixels: true, backgroundColor: '#5a9c40', banner: false,
    scale: { mode: Phaser.Scale.NONE }, audio: { noAudio: true }, input: { keyboard: false, mouse: false, touch: false }, scene: Town });
  boot();
})();
