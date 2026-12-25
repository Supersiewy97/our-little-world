/* UI 管理：对话框、窗口、按键与焦点。文字一律用 textContent，日记内容不会被当成代码执行。 */
(function () {
  const OLW = window.OLW, $ = id => document.getElementById(id);
  const h = (tag, props, ...kids) => {
    const el = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (k === 'class') el.className = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k in el && k !== 'list') el[k] = v; else el.setAttribute(k, v);
    });
    kids.flat().forEach(c => c != null && el.append(c));
    return el;
  };
  let top = null; // 当前打开的界面 { el, key }
  function mount(el, key) {
    if (top) top.el.remove();
    top = { el, key }; $('overlay').append(el);
    ['hud', 'touch', 'prompt'].forEach(i => { $(i).inert = true; });
    OLW.Input.clear();
  }
  function unmount() {
    if (top) top.el.remove(); top = null;
    ['hud', 'touch', 'prompt'].forEach(i => { $(i).inert = false; });
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  }
  const UI = OLW.UI = {
    h, $, busy: () => !!top, close: unmount, mount,
    key(e) { if (!e.isComposing && e.keyCode !== 229 && top.key) top.key(e); },

    /* RPG 对话框，逐字出现；返回选择的编号，Esc 返回 -1 */
    say(text, { name = '', choices = null } = {}) {
      return new Promise(done => {
        const p = h('p'), box = h('div', { class: 'choices' }), next = h('span', { class: 'next' }, '▼');
        const talk = h('section', { class: 'frame talk', role: 'dialog', 'aria-label': name }, name && h('div', { class: 'who' }, name), p, box);
        const full = [...text]; let i = 0, timer, ready = false;
        const end = v => { clearInterval(timer); unmount(); done(v); };
        const finish = () => {
          if (ready) return; ready = true; clearInterval(timer); p.textContent = text;
          if (choices) { choices.forEach((c, n) => box.append(h('button', { class: 'choice', type: 'button', onclick: ev => { ev.stopPropagation(); end(n); } }, c))); box.firstChild.focus(); }
          else talk.append(next);
        };
        const advance = () => { if (!ready) finish(); else if (!choices) end(0); };
        const shade = h('div', { class: 'shade low', onclick: advance }, talk);
        mount(shade, e => {
          if (e.code === 'Escape') { e.preventDefault(); end(-1); return; }
          const items = [...box.children], at = items.indexOf(document.activeElement);
          const step = { ArrowDown: 1, KeyS: 1, ArrowRight: 1, KeyD: 1, ArrowUp: -1, KeyW: -1, ArrowLeft: -1, KeyA: -1 }[e.code];
          if (step && ready && choices) { e.preventDefault(); items[(at + step + items.length) % items.length].focus(); }
          else if (['KeyE', 'Enter', 'Space'].includes(e.code)) { e.preventDefault(); if (e.repeat) return; if (ready && choices) (items[at] || items[0]).click(); else advance(); }
        });
        timer = setInterval(() => { p.textContent = full.slice(0, ++i).join(''); if (i >= full.length) finish(); }, 32);
      });
    },

    /* 像素窗口。back 是 Esc 和 × 的行为，默认关闭 */
    window(title, main, foot, { back, auto } = {}) {
      back = back || unmount;
      const body = h('main', { tabIndex: -1 }, main);
      const win = h('section', { class: 'frame win' + (auto ? ' auto' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
        h('header', {}, h('h1', {}, title), h('button', { class: 'btn x', type: 'button', 'aria-label': '关闭', onclick: back }, '×')), body,
        foot && h('footer', {}, foot));
      mount(h('div', { class: 'shade' }, win), e => {
        if (e.code === 'Escape') { e.preventDefault(); back(); }
        if (e.code === 'Tab') { // 焦点留在窗口里
          const f = [...win.querySelectorAll('button, input, select, textarea')].filter(x => x.offsetParent), a = document.activeElement;
          if (e.shiftKey && (a === f[0] || !f.includes(a))) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
        }
      });
      body.focus({ preventScroll: true });
      return win;
    },

    refreshHud() {
      const s = OLW.Store.settings(), n = OLW.Store.daysBetween(s.start, OLW.Store.today());
      $('days').textContent = n >= 0 ? `在一起的第 ${n + 1} 天` : `还有 ${-n} 天`;
      $('btn-time').textContent = { auto: '时间 自动', day: '时间 白天', night: '时间 夜晚' }[s.time];
    },
    prompt(place, x, y) {
      const el = $('prompt'), act = $('act');
      act.classList.toggle('ready', !!place);
      if (!place) { el.hidden = true; return; }
      if (el.dataset.id !== place.id) {
        el.dataset.id = place.id;
        el.replaceChildren(...(document.body.classList.contains('touch') ? [] : [h('kbd', {}, 'E')]), place.name);
      }
      el.hidden = false;
      const w = el.offsetWidth, m = 10;
      x = Math.max(m, Math.min(innerWidth - w - m, x - w / 2)); y = Math.max(m, y - el.offsetHeight);
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    },
    /* 12px 像素字放大整数倍才清晰 */
    fit() {
      const r = window.devicePixelRatio || 1, want = innerWidth < 560 || innerHeight < 480 ? 17 : 23;
      const k = Math.max(1, Math.round(want * r / 12)); let fs = 12 * k / r; if (fs < 16) fs = 12 * (k + 1) / r;
      document.documentElement.style.setProperty('--fs', fs + 'px');
    },
  };
  UI.fit(); addEventListener('resize', UI.fit);
})();
