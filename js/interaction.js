/* 场景交互：找出最近的互动点，打开对应的界面 */
(function () {
  const OLW = window.OLW;
  OLW.PLACES.forEach(p => { p.at = p.at || { x: p.x, y: p.y + 9 }; });
  const Interaction = OLW.Interaction = {
    near: null,
    update(hero) {
      let best = null, bd = 1e9;
      if (!OLW.UI.busy()) OLW.PLACES.forEach(p => {
        const d = Math.hypot(p.at.x - hero.x, p.at.y - hero.y);
        if (d < (p.reach || 24) && d < bd) { best = p; bd = d; }
      });
      Interaction.near = best;
      return best;
    },
    async act() {
      const p = Interaction.near; if (!p || OLW.UI.busy()) return;
      OLW.Input.clear();
      if (p.id === 'lake') {
        if (await OLW.UI.say(p.line, { name: p.name, choices: ['坐下来看风景', '先不了'] }) === 0) OLW.Panels.rest();
        return;
      }
      const c = await OLW.UI.say(p.line, { name: p.name, choices: [p.open, p.add, '离开'] });
      if (c === 0) OLW.Panels.open(p); else if (c === 1) OLW.Panels.open(p, true);
    },
  };
  OLW.Input.onAction = Interaction.act;
})();
