/* 碰撞检测：人物只用脚下一小块来判断 */
(function () {
  const OLW = window.OLW, World = OLW.World;
  const HALF = 5, TALL = 5;
  const wet = (x, y) => World.water(x, y) > -1 && !World.onPier(x, y);
  const Collision = OLW.Collision = {
    blocked(x, y) {
      const l = x - HALF, r = x + HALF, t = y - TALL;
      if (World.solids.some(s => l < s.x + s.w && r > s.x && t < s.y + s.h && y > s.y)) return true;
      return wet(l, t) || wet(r - 1, t) || wet(l, y - 1) || wet(r - 1, y - 1);
    },
    /* 横直分开移动，碰到墙会顺着滑；每步最多 2px，不会穿墙 */
    move(pos, dx, dy) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 2));
      for (let i = 0; i < n; i++) {
        if (dx && !Collision.blocked(pos.x + dx / n, pos.y)) pos.x += dx / n;
        if (dy && !Collision.blocked(pos.x, pos.y + dy / n)) pos.y += dy / n;
      }
    },
  };
})();
