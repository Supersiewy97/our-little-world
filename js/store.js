/* 日记数据管理：全部存在这个浏览器的 LocalStorage。每次操作都重新读取，避免两个分页互相覆盖。 */
(function () {
  const OLW = window.OLW;
  const KEY = OLW.Config.STORE_KEY;
  const DATE = /^\d{4}-\d{2}-\d{2}$/;
  const Store = OLW.Store = { warning: '' };

  /* 以下全部是虚构的示例资料 */
  function seed() {
    const e = (id, type, date, title, body, extra) => Object.assign({ id, type, date, title, body, created: 0, updated: 0 }, extra);
    return {
      version: 1,
      settings: { nameA: '阿麦', nameB: '小禾', hero: 'A', start: '2024-05-20', time: 'auto' },
      entries: [
        e('s1', 'diary', '2025-03-08', '【示例】下雨天的面包', '外面下了一整天的雨，我们在家烤面包。\n第一盘烤焦了，第二盘刚刚好。', { mood: '开心' }),
        e('s2', 'diary', '2025-04-12', '【示例】一起种番茄', '阳台多了三棵番茄苗。小禾给它们都取了名字。', { mood: '平静' }),
        e('s3', 'marriage', '2025-09-14', '【示例】风车下的求婚', '戒指藏在野餐篮的最下面，差点被当成饼干。', { kind: '求婚', place: '风车山丘' }),
        e('s4', 'letter', '2025-02-14', '【示例】给你的第一封信', '谢谢你总是把最后一颗草莓留给我。', { to: '小禾', from: '阿麦' }),
        e('s5', 'travel', '2025-06-21', '【示例】海边的小镇', '坐了很久的火车，终于看到海。捡了七个贝壳。', { place: '贝壳湾' }),
        e('s6', 'cafe', '2025-07-02', '【示例】靠窗的位子', '点了两杯一样的拿铁，拉花却不一样。', { mood: '开心' }),
        e('s7', 'anniv', '2024-05-20', '【示例】在一起的日子', '', {}),
      ],
    };
  }

  function clean(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.entries)) throw new Error('格式不对');
    const text = (v, n) => String(v == null ? '' : v).slice(0, n);
    const base = seed().settings, s = raw.settings || {};
    const entries = raw.entries.filter(x => x && OLW.TYPES[x.type] && DATE.test(x.date) && x.id).map(x => {
      const out = { id: text(x.id, 60), type: x.type, date: x.date, title: text(x.title, 60), body: text(x.body, 20000), created: +x.created || 0, updated: +x.updated || 0 };
      OLW.TYPES[x.type].fields.forEach(f => { out[f.k] = text(x[f.k], 40); });
      return out;
    });
    return {
      version: 1, entries,
      settings: {
        nameA: text(s.nameA, 12) || base.nameA, nameB: text(s.nameB, 12) || base.nameB,
        hero: s.hero === 'B' ? 'B' : 'A', start: DATE.test(s.start) ? s.start : base.start,
        time: ['auto', 'day', 'night'].includes(s.time) ? s.time : 'auto',
      },
    };
  }

  let memory = null; // 浏览器不允许储存时的后备
  function read() {
    if (memory) return memory;
    let text;
    try { text = localStorage.getItem(KEY); } catch (e) { return fallback(); }
    if (text == null) { const d = seed(); write(d); return d; }
    try { return clean(JSON.parse(text)); } catch (e) {
      // 资料损坏：先留一份原文，不直接丢掉
      try { localStorage.setItem(KEY + '/broken-' + Date.now(), text); } catch (_) { return fallback(); }
      Store.warning = '旧资料读不出来，原文已另外保留。';
      const d = seed(); write(d); return d;
    }
  }
  function fallback() {
    Store.warning = '这个浏览器不允许储存，关闭网页后内容会消失。';
    return (memory = memory || seed());
  }
  function write(d) {
    if (memory) { memory = d; return false; }
    try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { return false; }
  }

  Store.settings = () => read().settings;
  Store.setSettings = patch => { const d = read(); Object.assign(d.settings, patch); return write(d); };
  Store.list = type => read().entries.filter(e => e.type === type).sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
  Store.get = id => read().entries.find(e => e.id === id);
  Store.save = entry => {
    const d = read(), now = Date.now(), i = d.entries.findIndex(e => e.id === entry.id);
    const e = Object.assign({}, entry, { updated: now });
    if (i >= 0) d.entries[i] = e;
    else { e.id = 'e' + now.toString(36) + Math.random().toString(36).slice(2, 7); e.created = now; d.entries.push(e); }
    return { ok: write(d), entry: e };
  };
  Store.remove = id => { const d = read(); d.entries = d.entries.filter(e => e.id !== id); return write(d); };
  Store.exportText = () => JSON.stringify(read(), null, 2);
  /* 导入是合并：同一篇以较新的为准，不会删除现有内容 */
  Store.importText = text => {
    const inc = clean(JSON.parse(text)), d = read(); let n = 0;
    inc.entries.forEach(e => {
      const i = d.entries.findIndex(x => x.id === e.id);
      if (i < 0) { d.entries.push(e); n++; } else if (e.updated > d.entries[i].updated) { d.entries[i] = e; n++; }
    });
    d.settings = Object.assign(d.settings, inc.settings);
    if (!write(d)) throw new Error('储存空间不足');
    return n;
  };

  /* 日期工具 */
  const utc = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  Store.today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  Store.daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
  Store.nextYearly = (date, today) => {
    const [y, m, d] = date.split('-').map(Number), ty = +today.slice(0, 4);
    for (let i = Math.max(ty, y); ; i++) {
      const at = Date.UTC(i, m - 1, d);
      if (at >= utc(today)) return { days: Math.round((at - utc(today)) / 864e5), years: i - y };
    }
  };
})();
