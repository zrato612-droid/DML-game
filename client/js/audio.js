/* Sons sintetizados no próprio aparelho (nada para baixar) e música de fundo. */
'use strict';
const SFX = (() => {
  let ac = null, noise = null, musicTimer = 0, step = 0, inMatch = false;
  function init() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { ac = new AC() } catch (e) { return }
      noise = ac.createBuffer(1, ac.sampleRate * .6, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      music();
    }
    if (ac.state === 'suspended') ac.resume();
  }
  const env = (vol, dur, at = 0) => { const g = ac.createGain(), t = ac.currentTime + at; g.gain.setValueAtTime(Math.max(.0001, vol * S.sfx * S.vol * .5), t); g.gain.exponentialRampToValueAtTime(.0005, t + dur); g.connect(ac.destination); return g };
  function hiss(vol, dur, freq, type = 'lowpass', at = 0, q = .8) {
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(); src.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    src.connect(f); f.connect(env(vol, dur, at)); src.start(ac.currentTime + at, Math.random() * .2); src.stop(ac.currentTime + at + dur);
  }
  function tone(vol, dur, f0, f1, type = 'square', at = 0) {
    const o = ac.createOscillator(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    o.connect(env(vol, dur, at)); o.start(t); o.stop(t + dur);
  }
  const ok = () => ac && S.sfx > 0 && S.vol > 0 && !S.mute;
  /* cada arma tem timbre próprio (frequência base em D.WEAPONS.snd); dist em metros atenua os tiros alheios */
  function shot(weapon, dist = 0) {
    if (!ok()) return;
    const W = D.WEAPONS[weapon], v = Math.max(.04, 1 - dist / 70) * (dist ? .7 : 1), big = W.cat === 'sniper' || W.cat === 'shotgun', dur = big ? .34 : W.cat === 'pistol' ? .13 : .11;
    hiss(v * (big ? 1.2 : .85), dur, dist > 25 ? 900 : 2600 + W.snd * 6);
    tone(v * (big ? .9 : .55), dur * .9, W.snd, 40, 'triangle');
    if (!dist) hiss(v * .35, .03, 5200, 'highpass');
  }
  const click = (vol, freq, at = 0) => { hiss(vol, .045, freq, 'bandpass', at, 6); tone(vol * .25, .03, freq / 3, freq / 5, 'square', at) };
  /* os estalos da recarga acompanham os mesmos tempos da animação */
  function reload(weapon) {
    if (!ok()) return;
    const W = D.WEAPONS[weapon], d = W.rel;
    if (W.cat === 'shotgun') { for (let i = 0; i < 5; i++) click(.5, 1900, d * (.14 + i * .135)); click(.8, 1100, d * .87); click(.8, 1500, d * .93) }
    else if (W.cat === 'sniper') { click(.7, 1500, d * .1); click(.6, 1100, d * .17); click(.6, 900, d * .3); click(.8, 1200, d * .63); click(.7, 1500, d * .8); click(.8, 1900, d * .88) }
    else if (W.cat === 'pistol') { click(.55, 1400, d * .15); click(.7, 1100, d * .63); click(.6, 2100, d * .76); click(.8, 1700, d * .85) }
    else { click(.55, 1200, d * .2); click(.75, 950, d * .66); click(.65, 1800, d * .8); click(.8, 1500, d * .89) }
  }
  const play = {
    hit: () => tone(.35, .05, 1500, 1100, 'square'),
    head: () => { tone(.5, .09, 2400, 2000, 'square'); tone(.4, .16, 3200, 2800, 'sine', .03) },
    kill: () => { tone(.4, .09, 700, 0, 'triangle'); tone(.4, .14, 1050, 0, 'triangle', .08) },
    hurt: () => { hiss(.5, .12, 500); tone(.3, .12, 130, 70, 'sine') },
    die: () => tone(.6, .6, 220, 50, 'sawtooth'),
    empty: () => click(.5, 2600),
    switch: () => { click(.35, 900); click(.45, 1600, .18) },
    jump: () => hiss(.12, .1, 700),
    step: () => hiss(.11, .06, 420),
    buy: () => { tone(.35, .08, 900, 0, 'triangle'); tone(.35, .12, 1350, 0, 'triangle', .07) },
    deny: () => tone(.35, .18, 180, 140, 'square'),
    ui: () => tone(.18, .04, 900, 700, 'triangle'),
    round: () => { tone(.5, .16, 392, 0, 'sawtooth'); tone(.5, .32, 523, 0, 'sawtooth', .17) },
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(.45, .25, f, 0, 'triangle', i * .14)),
    lose: () => [392, 330, 262, 196].forEach((f, i) => tone(.45, .3, f, 0, 'triangle', i * .17)),
    tick: () => tone(.3, .04, 1200, 0, 'square'),
    boom: d => { const v = Math.max(.12, 1 - d / 45); hiss(v * 1.4, .7, d > 20 ? 500 : 1400); tone(v * 1.1, .5, 90, 28, 'sawtooth') }
  };
  const run = (n, a) => { if (ok()) play[n](a) };
  function music() {
    clearInterval(musicTimer);
    musicTimer = setInterval(() => {
      if (!ac || S.mus <= 0 || S.vol <= 0 || S.mute || document.hidden || inMatch || MUS.active()) return;
      const notes = [55, 55, 65.4, 49, 55, 73.4, 65.4, 49], o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(), t = ac.currentTime;
      o.type = 'sawtooth'; o.frequency.value = notes[step++ % 8] * 2; f.frequency.value = 520; g.gain.setValueAtTime(S.mus * S.vol * .12, t); g.gain.exponentialRampToValueAtTime(.001, t + .46);
      o.connect(f); f.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .5);
    }, 480);
  }
  return { init, shot, reload, run, set inMatch(v) { inMatch = v; MUS.match(v) } };
})();
