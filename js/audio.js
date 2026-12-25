/* 音频管理：原创八音盒华尔兹，用 Web Audio 即时合成，没有音频文件。默认关闭。 */
(function () {
  const OLW = window.OLW;
  const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const hz = s => 440 * Math.pow(2, (N[s[0]] + (+s[1] + 1) * 12 - 69) / 12);
  const BEAT = 0.46;
  const BASS = [['C3','E4','G4'],['G3','D4','G4'],['A3','E4','A4'],['E3','G4','B4'],['F3','A4','C5'],['C3','E4','G4'],['D3','F4','A4'],['G3','D4','F4'],
                ['C3','E4','G4'],['G3','D4','G4'],['A3','E4','A4'],['E3','G4','B4'],['F3','A4','C5'],['G3','D4','F4'],['C3','E4','G4'],['C3','E4','G4']];
  // [音, 拍数]，每小节三拍；'-' 为休止
  const TUNE = [['E5',2],['G5',1],['D5',2],['B4',1],['C5',1],['D5',1],['E5',1],['B4',3],['A4',1],['C5',1],['F5',1],['E5',2],['C5',1],['D5',1],['E5',1],['F5',1],['D5',3],
                ['E5',2],['G5',1],['B5',2],['G5',1],['A5',1],['G5',1],['E5',1],['G5',3],['F5',1],['E5',1],['D5',1],['B4',2],['D5',1],['C5',3],['-',3]];
  const events = [];
  BASS.forEach((bar, i) => bar.forEach((n, j) => events.push({ t: i * 3 + j, n, d: 1, v: j ? 0.035 : 0.09, w: 'triangle' })));
  let at = 0; TUNE.forEach(([n, d]) => { if (n !== '-') events.push({ t: at, n, d, v: 0.085, w: 'sine' }); at += d; });
  events.sort((a, b) => a.t - b.t);
  const LOOP = BASS.length * 3;

  let ctx, master, timer, start = 0, idx = 0, loop = 0;
  function note(e, when) {
    [[1, e.v], [4, e.v * 0.16]].forEach(([mult, vol]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = e.w; o.frequency.value = hz(e.n) * mult;
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(vol, when + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, when + BEAT * e.d + 0.5);
      o.connect(g); g.connect(master); o.start(when); o.stop(when + BEAT * e.d + 0.55);
    });
  }
  function pump() {
    for (;;) {
      const e = events[idx], when = start + (loop * LOOP + e.t) * BEAT;
      if (when > ctx.currentTime + 0.4) return;
      if (when >= ctx.currentTime - 0.05) note(e, Math.max(when, ctx.currentTime));
      if (++idx === events.length) { idx = 0; loop++; }
    }
  }
  const Audio = OLW.Audio = {
    on: false,
    toggle() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      if (Audio.on) { clearInterval(timer); master.disconnect(); ctx.suspend(); return (Audio.on = false); }
      ctx = ctx || new AC(); ctx.resume();
      master = ctx.createGain(); master.connect(ctx.destination);
      idx = loop = 0; start = ctx.currentTime + 0.1; timer = setInterval(pump, 120); pump();
      return (Audio.on = true);
    },
  };
  document.addEventListener('visibilitychange', () => { if (ctx && Audio.on) document.hidden ? ctx.suspend() : ctx.resume(); });
})();
