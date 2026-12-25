/* 人物控制：主角由玩家操控，另一半沿着走过的路跟在后面 */
(function () {
  const OLW = window.OLW, GAP = 21;
  function actor(scene, who, x, y) {
    const key = 'char' + who, { W, H } = OLW.Art.CHAR;
    const shadow = scene.add.image(x, y, 'shadow').setDepth(5);
    const sprite = scene.add.sprite(x, y, key, 0).setOrigin(0.5, 1);
    return { who, x, y, dir: 'down', step: 0, sprite, shadow, W, H };
  }
  function face(a, dx, dy) {
    if (Math.abs(dx) > Math.abs(dy) + 0.01) a.dir = dx < 0 ? 'left' : 'right';
    else if (Math.abs(dy) > Math.abs(dx) + 0.01) a.dir = dy < 0 ? 'up' : 'down';
  }
  function draw(a, moving, dt) {
    a.step = moving ? a.step + dt / 130 : 0;
    const f = moving ? [1, 0, 3, 2][Math.floor(a.step) % 4] : 0, x = Math.round(a.x), y = Math.round(a.y);
    a.sprite.setFrame(OLW.Art.DIRS.indexOf(a.dir) * 4 + f).setPosition(x, y + 1).setDepth(10 + y);
    a.shadow.setPosition(x, y);
  }
  OLW.Player = class {
    constructor(scene, hero) {
      const { x, y } = OLW.Config.SPAWN;
      this.hero = actor(scene, hero, x - 10, y); this.mate = actor(scene, hero === 'A' ? 'B' : 'A', x + 10, y);
      this.trail = []; for (let i = 0; i <= GAP; i++) this.trail.push([this.mate.x + (this.hero.x - this.mate.x) * i / GAP, y]);
      this.moving = false;
    }
    update(dt) {
      const [vx, vy] = OLW.UI.busy() ? [0, 0] : OLW.Input.vector(), h = this.hero, m = this.mate, s = OLW.Config.SPEED * dt / 1000;
      const ox = h.x, oy = h.y;
      if (vx || vy) { face(h, vx, vy); OLW.Collision.move(h, vx * s, vy * s); }
      const gone = Math.hypot(h.x - ox, h.y - oy); this.moving = gone > 0.05;
      let mateMoved = false;
      if (this.moving) {
        const n = Math.max(1, Math.round(gone)); this.acc = (this.acc || 0) + gone;
        while (this.acc >= 1) { this.acc -= 1; this.trail.push([h.x, h.y]); }
        while (this.trail.length > GAP + 1) {
          const [x, y] = this.trail.shift(), dx = x - m.x, dy = y - m.y;
          if (Math.hypot(dx, dy) > 0.01) { this.lean = [((this.lean || [0, 0])[0] * 3 + dx) / 4, ((this.lean || [0, 0])[1] * 3 + dy) / 4]; face(m, ...this.lean); }
          m.x = x; m.y = y;
        }
        mateMoved = n > 0;
      }
      draw(h, this.moving, dt); draw(m, mateMoved, dt);
    }
  };
})();
