/* 各建筑物的功能窗口：列表、阅读、编辑、相爱天数、菜单、标题画面 */
(function () {
  const OLW = window.OLW, { UI, Store, TYPES } = OLW, h = UI.h;
  const btn = (text, fn, cls) => h('button', { class: 'btn ' + (cls || ''), type: 'button', onclick: fn }, text);
  const nice = d => d.replace(/^(\d+)-(\d+)-(\d+)$/, '$1.$2.$3');
  const gap = () => h('span', { class: 'gap' });

  function heart() {
    const c = h('canvas', { class: 'heart', width: 13, height: 12 }), g = c.getContext('2d');
    ['..ooo...ooo..', '.oRRRo.oRRRo.', 'oRwwRRoRRRRRo', 'oRwRRRRRRRRDo', 'oRRRRRRRRRRDo', 'oRRRRRRRRRRDo', '.oRRRRRRRRDo.', '..oRRRRRRDo..', '...oRRRRDo...', '....oRRDo....', '.....oDo.....', '......o......'].forEach((r, y) => [...r].forEach((p, x) => {
      if (p !== '.') { g.fillStyle = { o: '#6b2430', R: '#f0607c', D: '#c83c5c', w: '#ffe0e4' }[p]; g.fillRect(x, y, 1, 1); }
    }));
    c.style.width = '65px'; c.style.height = '60px'; return c;
  }

  function list(place) {
    const t = TYPES[place.type], items = Store.list(place.type);
    const rows = items.length ? h('ul', { class: 'rows' }, items.map(e => h('li', {}, h('button', { class: 'row', type: 'button', onclick: () => read(place, e.id) },
      h('span', {}, e.title), h('small', {}, [nice(e.date)].concat(t.fields.map(f => f.k === 'to' && e.to ? '给 ' + e.to : f.k === 'from' ? '' : e[f.k])).filter(Boolean).join(' · ')))))) : h('p', { class: 'empty' }, t.empty);
    UI.window(t.title, rows, [h('span', { class: 'meta' }, `${items.length} ${t.unit}`), gap(), btn('新增', () => edit(place), 'main')]);
  }

  function read(place, id) {
    const e = Store.get(id), t = TYPES[place.type]; if (!e) return list(place);
    const home = () => (place.type === 'anniv' ? days(place) : list(place));
    const letter = place.type === 'letter';
    const page = h('article', { class: 'page' }, h('h2', {}, e.title),
      h('div', { class: 'meta' }, [nice(e.date)].concat(letter ? [] : t.fields.map(f => e[f.k])).filter(Boolean).join(' · ')),
      h('div', { class: 'body' }, (letter && e.to ? e.to + '：\n' : '') + e.body), letter && e.from ? h('div', { class: 'sign' }, '—— ' + e.from) : null);
    const say = h('div', { class: 'say', role: 'status' }), foot = [];
    const normal = () => bar.replaceChildren(say, btn('返回', home), gap(), btn('删除', ask), btn('编辑', () => edit(place, id), 'main'));
    const ask = () => { say.textContent = '删除后找不回来，确定吗？'; bar.replaceChildren(say, btn('留着', () => { say.textContent = ''; normal(); }), gap(), btn('确定删除', () => { if (Store.remove(id)) home(); else say.textContent = '没有删除成功，浏览器拒绝储存。'; }, 'bad')); };
    const win = UI.window(t.title, page, [''], { back: home }), bar = win.querySelector('footer'); normal();
  }

  function edit(place, id) {
    const t = TYPES[place.type], old = id && Store.get(id), s = Store.settings();
    const me = s.hero === 'A' ? s.nameA : s.nameB, other = s.hero === 'A' ? s.nameB : s.nameA;
    const v = old || { type: place.type, date: Store.today(), title: '', body: '', to: other, from: me };
    const title = h('input', { value: v.title, maxLength: 60, required: true }), date = h('input', { type: 'date', value: v.date, required: true, min: '1900-01-01', max: '2999-12-31' });
    const extra = t.fields.map(f => {
      if (!f.options) return h('input', { value: v[f.k] || '', maxLength: 40 });
      const sel = h('select', {}, f.options.map(o => h('option', { value: o }, o))); sel.value = v[f.k] || f.options[0]; return sel;
    });
    const body = h('textarea', { value: v.body, placeholder: t.body, maxLength: 20000 });
    const grab = () => JSON.stringify([title, date, ...extra, body].map(x => x.value));
    const say = h('div', { class: 'say', role: 'alert' });
    const leave = () => { UI.close(); id ? read(place, id) : place.type === 'anniv' ? days(place) : list(place); };
    const back = () => {
      if (grab() === start) return leave();
      say.textContent = '还没保存，要放弃这次修改吗？'; bar.replaceChildren(say, btn('继续写', () => { say.textContent = ''; normal(); }), gap(), btn('放弃', leave, 'bad'));
    };
    const save = () => {
      if (!title.value.trim()) { say.textContent = '先写一个标题吧。'; title.focus(); return; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date.value)) { say.textContent = '日期还没填好。'; date.focus(); return; }
      const e = Object.assign({}, old, { type: place.type, title: title.value.trim(), date: date.value, body: body.value });
      t.fields.forEach((f, i) => { e[f.k] = extra[i].value.trim(); });
      const r = Store.save(e);
      if (!r.ok) { say.textContent = '没有保存成功：浏览器空间不足或不允许储存。请先复制内容。'; return; }
      UI.refreshHud(); read(place, r.entry.id);
    };
    const form = h('form', { class: 'form', onsubmit: ev => { ev.preventDefault(); save(); } },
      h('label', {}, '标题', title), h('div', { class: 'two' }, h('label', {}, '日期', date), t.fields.map((f, i) => h('label', {}, f.label, extra[i]))), h('label', {}, '内容', body), h('button', { hidden: true }));
    const win = UI.window((id ? '编辑 · ' : '新增 · ') + t.title, form, [''], { back }), bar = win.querySelector('footer');
    const normal = () => bar.replaceChildren(say, btn('取消', back), gap(), btn('保存', save, 'main'));
    const start = grab(); normal(); if (!document.body.classList.contains('touch')) title.focus();
  }

  function days(place) {
    const s = Store.settings(), today = Store.today(), n = Store.daysBetween(s.start, today);
    const items = Store.list('anniv').map(e => Object.assign({ e }, Store.nextYearly(e.date, today))).sort((a, b) => a.days - b.days);
    UI.window('秘密花园', [
      h('div', { class: 'count' }, heart(), h('div', {}, `${s.nameA} 与 ${s.nameB}`), h('b', {}, n >= 0 ? `第 ${n + 1} 天` : `还有 ${-n} 天`), h('span', { class: 'meta' }, `从 ${nice(s.start)} 开始`)),
      h('div', { class: 'sect' }, '纪念日'),
      items.length ? h('ul', { class: 'rows' }, items.map(({ e, days: d, years }) => h('li', {}, h('button', { class: 'row', type: 'button', onclick: () => read(place, e.id) }, h('span', {}, e.title),
        h('small', {}, `${nice(e.date)} · ${d === 0 ? '就是今天！' : `还有 ${d} 天`}${years ? ` · ${years} 周年` : ''}`))))) : h('p', { class: 'empty' }, TYPES.anniv.empty),
    ], [btn('改开始日期', () => menu(() => days(place))), gap(), btn('新增纪念日', () => edit(place), 'main')]);
  }

  function menu(back) {
    const s = Store.settings(), leave = typeof back === 'function' ? back : UI.close;
    const a = h('input', { value: s.nameA, maxLength: 12 }), b = h('input', { value: s.nameB, maxLength: 12 }), d = h('input', { type: 'date', value: s.start });
    const say = h('div', { class: 'say', role: 'status' });
    const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => {
      const f = file.files[0]; file.value = ''; if (!f) return;
      try { const n = Store.importText(await f.text()); UI.refreshHud(); const x = Store.settings(); a.value = x.nameA; b.value = x.nameB; d.value = x.start; say.textContent = `已导入，更新了 ${n} 篇。`; } catch (e) { say.textContent = '导入失败：这不是小镇的备份文件，或空间不足。'; }
    } });
    const backup = () => {
      const url = URL.createObjectURL(new Blob([Store.exportText()], { type: 'application/json' })), l = h('a', { href: url, download: `our-little-world-${Store.today()}.json` });
      document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); say.textContent = '备份文件已交给浏览器下载。';
    };
    const save = () => {
      if (!d.value) { say.textContent = '开始日期还没填好。'; return; }
      if (!Store.setSettings({ nameA: a.value.trim() || s.nameA, nameB: b.value.trim() || s.nameB, start: d.value })) { say.textContent = '没有保存成功，浏览器拒绝储存。'; return; }
      UI.refreshHud(); leave();
    };
    UI.window('小镇菜单', [
      h('div', { class: 'sect' }, '我们'), h('div', { class: 'form' }, h('div', { class: 'two' }, h('label', {}, '他的名字', a), h('label', {}, '她的名字', b)), h('label', {}, '在一起的开始日期', d)),
      h('div', { class: 'sect' }, '备份'), h('p', { style: 'margin:0 0 12px' }, '日记只存在这个浏览器里。清除浏览器资料会一起消失，记得偶尔导出备份。'),
      h('div', { style: 'display:flex;gap:14px;flex-wrap:wrap' }, btn('导出备份', backup), btn('导入备份', () => file.click()), file),
      h('div', { class: 'sect' }, '操作'), h('ul', { class: 'keys' }, h('li', {}, '走路：WASD、方向键，或手机方向键'), h('li', {}, '互动：E，或点“互动”'), h('li', {}, '关闭：Esc，或点 ×')),
    ], [say, btn('取消', leave), gap(), btn('保存', save, 'main')], { back: leave });
  }

  function rest() {
    const lines = ['风吹过芦苇，沙沙地响。', '两只天鹅靠在一起，慢慢地游。', '什么都不用做，也很好。'], cap = h('div', { class: 'caption' }); let i = 0;
    const show = () => { cap.textContent = lines[i++ % lines.length]; }; show();
    const timer = setInterval(show, 5000), stop = () => { clearInterval(timer); OLW.scene.look = null; document.body.classList.remove('resting'); UI.$('hud').hidden = UI.$('touch').hidden = false; UI.close(); };
    UI.$('hud').hidden = UI.$('touch').hidden = true;
    OLW.scene.look = { x: OLW.World.LAKE.x, y: OLW.World.LAKE.y };
    UI.mount(h('button', { class: 'tap', type: 'button', 'aria-label': '站起来', onclick: stop }, cap), e => { if (!e.repeat) { e.preventDefault(); stop(); } });
  }

  function title(onStart) {
    const s = Store.settings(); let hero = s.hero;
    const pick = who => { hero = who; cards.forEach(c => c.setAttribute('aria-pressed', c.dataset.who === who)); };
    const cards = ['A', 'B'].map(who => {
      const c = h('canvas', { width: 16, height: 20 }); c.getContext('2d').drawImage(OLW.Art.character(who), 0, 0, 16, 20, 0, 0, 16, 20);
      const b = h('button', { class: 'hero', type: 'button', onclick: () => pick(who) }, c, who === 'A' ? s.nameA : s.nameB); b.dataset.who = who; return b;
    });
    pick(hero);
    const go = () => { Store.setSettings({ hero }); UI.close(); onStart(hero); };
    const start = btn('走进小镇', go, 'main');
    UI.mount(h('div', { class: 'shade' }, h('section', { class: 'frame title', role: 'dialog', 'aria-label': 'Our Little World' }, h('h1', {}, 'Our Little World'), h('p', {}, '今天想扮演谁？'), h('div', { class: 'heroes' }, cards), start,
      Store.warning ? h('p', { style: 'margin:14px 0 0;color:var(--red)' }, Store.warning) : null)), e => {
      const d = { ArrowLeft: 'A', KeyA: 'A', ArrowRight: 'B', KeyD: 'B' }[e.code];
      if (d) { e.preventDefault(); pick(d); start.focus(); } else if (['KeyE', 'Enter', 'Space'].includes(e.code) && !e.repeat && !(document.activeElement.classList.contains('hero') && e.code !== 'KeyE')) { e.preventDefault(); go(); }
    });
    start.focus();
  }

  OLW.Panels = { open: (place, add) => (add ? edit(place) : place.type === 'anniv' ? days(place) : list(place)), menu, rest, title };
})();
