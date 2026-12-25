/* 输入：键盘、虚拟方向键、互动键。界面打开时，按键交给 UI。 */
(function () {
  const OLW = window.OLW;
  const KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  const held = new Set(); let pad = [0, 0];
  const Input = OLW.Input = {
    onAction: () => {},
    clear() { held.clear(); pad = [0, 0]; const k = document.getElementById('pad-knob'); if (k) k.style.transform = ''; },
    vector() {
      let x = pad[0], y = pad[1];
      held.forEach(k => { x += KEYS[k][0]; y += KEYS[k][1]; });
      const l = Math.hypot(x, y); return l > 0.01 ? [x / l, y / l] : [0, 0];
    },
  };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (OLW.UI.busy()) { OLW.UI.key(e); return; }
    if (KEYS[e.code]) { held.add(e.code); e.preventDefault(); }
    else if ((e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') && !e.repeat) {
      if (e.code !== 'KeyE' && e.target.closest && e.target.closest('button')) return;
      e.preventDefault(); Input.onAction();
    }
  });
  addEventListener('keyup', e => held.delete(e.code));
  addEventListener('blur', () => Input.clear());

  const showTouch = () => document.body.classList.add('touch');
  if (matchMedia('(pointer: coarse)').matches) showTouch();
  addEventListener('touchstart', showTouch, { once: true, passive: true });

  addEventListener('DOMContentLoaded', () => {
    const el = document.getElementById('pad'), knob = document.getElementById('pad-knob'); let id = null;
    const aim = e => {
      const r = el.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, l = Math.hypot(x, y);
      if (l < r.width * 0.1) { pad = [0, 0]; knob.style.transform = ''; return; }
      const a = Math.round(Math.atan2(y, x) / (Math.PI / 4)) * Math.PI / 4;
      pad = [Math.cos(a), Math.sin(a)].map(v => Math.abs(v) < 0.01 ? 0 : v);
      knob.style.transform = `translate(${pad[0] * 14}px, ${pad[1] * 14}px)`;
    };
    const end = e => { if (e.pointerId === id) { id = null; pad = [0, 0]; knob.style.transform = ''; } };
    el.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; try { el.setPointerCapture(id); } catch (_) {} aim(e); });
    el.addEventListener('pointermove', e => { if (e.pointerId === id) aim(e); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => el.addEventListener(t, end));
    document.getElementById('act').addEventListener('pointerdown', e => { e.preventDefault(); Input.onAction(); });
    document.addEventListener('contextmenu', e => { if (e.target.closest('#touch, canvas')) e.preventDefault(); });
  });
})();
