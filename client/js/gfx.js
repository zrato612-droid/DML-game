/* Base: utilidades, configurações, níveis de qualidade, texturas procedurais, materiais e geometria. */
'use strict';
const D = window.DML;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const LS = (k, d) => { try { const v = localStorage.getItem('dml_' + k); return v ? JSON.parse(v) : d } catch (e) { return d } };
const SV = (k, v) => { try { localStorage.setItem('dml_' + k, JSON.stringify(v)) } catch (e) {} };
const OLD = (k, d) => { try { const v = localStorage.getItem('pex_' + k); return v ? JSON.parse(v) : d } catch (e) { return d } };
const TOUCH = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
/* preferências deste aparelho (as do PEX ARENA são aproveitadas) */
const S = Object.assign({ sens: 1, aim: .6, mus: .35, sfx: .7, q: 'auto', fps: 60, inv: false, fp: false, srv: '', joyMode: 'fixed', joySens: .5, assist: true, mini: 'rot', showFps: false, showPing: false, vib: true, notif: true, spkOn: true, micOn: false, sensAll: 50, sensCam: 50, sensAim: 29, sensRed: 29, sens2x: 25, sens4x: 20, sensSniper: 8, xhStyle: 1, xhSize: 1, xhColor: '#ffffff', xhOp: 1, gx: {}, vol: 1, mute: false, musMatch: 'low', uiScale: 1 }, (o => { delete o.q; delete o.fps; return o })(OLD('set', {})), LS('set', {}));
/* quem já tinha ajustado a sensibilidade antiga (S.sens / S.aim) mantém o mesmo jeito de jogar */
(() => {
  const saved = LS('set', {}), val = m => clamp(Math.round(100 * Math.log(Math.max(.05, m) / .3) / Math.log(1 / .09)), 0, 100);
  if (saved.sensAll === undefined && saved.sens !== undefined) S.sensAll = val(saved.sens);
  if (saved.sensAim === undefined && saved.aim !== undefined) { const v = val(saved.aim); S.sensAim = S.sensRed = v; S.sens2x = Math.max(0, v - 4); S.sens4x = Math.max(0, v - 9); S.sensSniper = Math.max(0, v - 21) }
  if (!S.gx || typeof S.gx !== 'object') S.gx = {};
})();
/* 0–100 (50 = como era antes) → multiplicador de sensibilidade */
const sensMul = v => .3 * Math.pow(1 / .09, clamp(+v, 0, 100) / 100);
const saveSet = () => { SV('set', S); if (typeof CLOUD !== 'undefined') CLOUD.touch() };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
const angLerp = (a, b, t) => a + ((((b - a) % 6.283185) + 9.424778) % 6.283185 - 3.141593) * t;
const fmt = n => Math.round(n).toLocaleString('pt-BR');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const nextFrame = () => new Promise(r => { let done = false; const f = () => { if (!done) { done = true; r() } }; requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 80) });
const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600) };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).slice(0, 36);

/* ---------- ESCALA DA INTERFACE ----------
   Um fator só, calculado pela tela, vale para menus, placar e HUD: o mesmo desenho ocupa a mesma fração da tela em qualquer celular.
   Referência (fator 1): 760×360 deitado, 360×700 em pé — "médio puxado para pequeno". O jogador pode pedir Pequeno/Grande (S.uiScale). */
const UIS = (() => {
  let z = 1;
  const calc = () => {
    const w = innerWidth || 760, h = innerHeight || 360, land = w >= h;
    const base = land ? Math.min(w / 760, h / 360) : Math.min(w / 360, h / 700);
    z = Math.round(clamp(base, land ? .76 : .78, land ? 1.4 : 1.35) * clamp(+S.uiScale || 1, .7, 1.4) * 100) / 100;
    document.documentElement.style.setProperty('--uis', z); return z;
  };
  return { get z() { return z }, calc, apply() { const o = z; calc(); if (o !== z) window.dispatchEvent(new Event('uiscale')) } };
})();
UIS.calc();

/* ---------- QUALIDADE ---------- */
/* 0 Mínima: aparelhos de 1 GB · 1 Suave: 2 GB · 2 Padrão · 3 Alto · 4 Ultra. lod = multiplicador das distâncias de detalhe dos personagens; mip = mipmaps (gastam 1/3 a mais de memória) */
const QUALITY = [
  { n: 'Mínima', pr: .6, shadow: 0, tex: 64, maps: false, lambert: true, deco: 0, far: 70, fx: .25, aniso: 1, detail: 0, tone: false, env: false, dyn: true, lod: .55, mip: false, fpsMax: 30 },
  { n: 'Suave', pr: .75, shadow: 0, tex: 128, maps: false, lambert: true, deco: 0, far: 95, fx: .4, aniso: 1, detail: 0, tone: false, env: false, dyn: true, lod: .8, mip: true, fpsMax: 0 },
  { n: 'Padrão', pr: 1, shadow: 1024, tex: 256, maps: false, lambert: false, deco: .5, far: 130, fx: .8, aniso: 2, detail: 1, tone: false, env: false, dyn: false, lod: 1, mip: true, fpsMax: 0 },
  { n: 'Alto', pr: 1.5, shadow: 2048, tex: 512, maps: true, lambert: false, deco: 1, far: 170, fx: 1, aniso: 4, detail: 2, tone: false, env: false, dyn: true, lod: 1.2, mip: true, fpsMax: 0 },
  { n: 'Ultra', pr: 2, shadow: 4096, tex: 1024, maps: true, lambert: false, deco: 1.8, far: 230, fx: 1.5, aniso: 8, detail: 2, tone: true, env: true, dyn: true, lod: 1.5, mip: true, fpsMax: 0 }
];
/* quem já tinha escolhido o nível pelos números antigos (0 Suave … 3 Ultra) continua com o mesmo nível depois de entrar o "Mínima" */
if (LS('qv', 1) < 2) {
  if (typeof S.q === 'number' || /^\d$/.test(String(S.q))) S.q = Math.min(4, +S.q + 1);
  const aq = LS('autoq', null); if (aq !== null) SV('autoq', Math.min(3, +aq + 1));
  SV('set', S); SV('qv', 2);
}
/* o que o aparelho diz sobre si: memória, núcleos, GPU, textura máxima e (no Chrome) limite de memória do JavaScript */
function deviceProfile(env) {
  const d = Object.assign({ mem: 0, cpu: 0, gpu: '', maxTex: 0, heapMB: 0, soft: false, score: 0, level: 1, why: [] }, env), g = d.gpu;
  d.why = [];
  d.soft = /swiftshader|llvmpipe|software|microsoft basic/i.test(g);
  let sc = 50;
  const m = d.mem || 4;                                   // sem a informação (Safari, alguns WebViews) assume 4 GB
  sc += m <= 1 ? -50 : m <= 2 ? -34 : m <= 3 ? -18 : m <= 4 ? 0 : m <= 6 ? 14 : 28; if (m <= 2) d.why.push(`${m} GB de RAM`);
  if (d.cpu) sc += d.cpu <= 2 ? -16 : d.cpu <= 4 ? -7 : d.cpu >= 8 ? 8 : 0;
  let weak = false;
  if (d.soft) { sc -= 30; d.why.push('GPU por software') }
  else if (/Mali-(4\d\d|T\d+|G3\d|G5[12]\b)|Adreno.{0,12}\b(2\d\d|3\d\d|4\d\d|50\d|51\d|52\d)\b|PowerVR.{0,10}(SGX|GE8|Rogue G6|Rogue GE)|Vivante|Intel.{0,12}(HD Graphics [1-4]\d\d\d|GMA)/i.test(g)) { sc -= 22; weak = true; d.why.push('GPU de entrada') }
  else if (/Adreno.{0,12}\b(6[5-9]\d|7\d\d)\b|Mali-G(7[7-9]|9\d)|Apple|RTX|GTX|Radeon (RX|Pro)|Immortalis|Xclipse/i.test(g)) sc += 14;
  if (d.maxTex && d.maxTex <= 4096) { sc -= 8; d.why.push('textura máx. ' + d.maxTex) }
  if (d.heapMB && d.heapMB <= 320) { sc -= 12; d.why.push('pouca memória para o jogo (' + d.heapMB + ' MB)') }
  d.score = Math.round(sc);
  let lv = sc < 20 ? 0 : sc < 45 ? 1 : sc < 65 ? 2 : 3;   // o automático chega no máximo a "Alto"; "Ultra" só manual
  if (m <= 1) lv = 0;                                      // 1 GB: Mínima
  else if (m <= 2) lv = d.soft || weak || (d.cpu && d.cpu <= 2) || (d.maxTex && d.maxTex <= 4096) ? 0 : 1;   // 2 GB: Suave (Mínima se mais alguma coisa for fraca)
  if (d.soft) lv = Math.min(lv, 1);                        // GPU por software nunca passa de Suave
  d.level = lv; return d;
}
const DEV = (() => {
  const env = { mem: navigator.deviceMemory || 0, cpu: navigator.hardwareConcurrency || 0 };
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (gl) {
      const x = gl.getExtension('WEBGL_debug_renderer_info'); env.gpu = String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
      env.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) | 0; const l = gl.getExtension('WEBGL_lose_context'); if (l) l.loseContext();
    }
  } catch (e) {}
  try { if (performance.memory) env.heapMB = Math.round(performance.memory.jsHeapSizeLimit / 1048576) } catch (e) {}
  return deviceProfile(env);
})();
const deviceLevel = () => DEV.level;
let autoLevel = clamp(LS('autoq', deviceLevel()), 0, 3);
const qTier = () => clamp(S.q === 'auto' ? autoLevel : +S.q, 0, 4);
/* ajustes individuais (sombras, texturas, efeitos, distância, modelos) valem sobre o nível escolhido; 'auto' = o do nível */
const GX = {
  shadow: { off: 0, low: 1024, mid: 2048, high: 4096 }, tex: { low: 128, mid: 256, high: 512, ultra: 1024 },
  fx: { low: .4, mid: .8, high: 1.2 }, far: { short: 90, mid: 140, long: 210 }, detail: { low: 0, mid: 1, high: 2 }
};
let qCache = null, qKey = '';
const Q = () => {
  const t = qTier(), g = S.gx || {}, key = t + '|' + ['shadow', 'tex', 'fx', 'far', 'detail'].map(k => g[k] || '').join(',');
  if (key === qKey && qCache) return qCache;
  qKey = key; qCache = Object.assign({}, QUALITY[t]);
  for (const k of Object.keys(GX)) if (g[k] && GX[k][g[k]] !== undefined) qCache[k] = GX[k][g[k]];
  if (g.tex && qCache.tex >= 512) qCache.maps = true;
  qCache.shadowOn = qCache.shadow > 0; qCache.tier = t;
  return qCache;
};
const qIndex = () => { Q(); return qKey };

/* ---------- TEXTURAS ---------- */
const TEX = new Map(), MATS = new Map();
function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
/* ruído em camadas: pequenas imagens aleatórias ampliadas (rápido mesmo em 1024) */
const NOISE = {};
function noiseLayer(n) { if (NOISE[n]) return NOISE[n]; const c = canvas(n), x = c.getContext('2d'), d = x.createImageData(n, n); let s = n * 7919; for (let i = 0; i < n * n; i++) { s = (s * 16807) % 2147483647; const v = s % 256; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255 } x.putImageData(d, 0, 0); return NOISE[n] = c }
function grain(x, size, amt, scales = [8, 32, 128, 512]) {
  x.save(); x.globalCompositeOperation = 'overlay';
  for (const n of scales) { if (n > size) break; x.globalAlpha = amt; x.drawImage(noiseLayer(n), 0, 0, size, size) }
  x.restore();
}
let seed = 1;
const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + R() * (b - a);
function speckle(x, size, n, cols, r0, r1) { for (let i = 0; i < n; i++) { x.fillStyle = cols[i % cols.length]; const r = rr(r0, r1); x.beginPath(); x.ellipse(rr(0, size), rr(0, size), r, r * rr(.5, 1), rr(0, 3), 0, 7); x.fill() } }
function cracks(x, size, n, col) { x.strokeStyle = col; x.lineWidth = Math.max(1, size / 420); for (let i = 0; i < n; i++) { let px = rr(0, size), py = rr(0, size), a = rr(0, 6.3); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 9; k++) { a += rr(-.8, .8); px += Math.cos(a) * size / 40; py += Math.sin(a) * size / 40; x.lineTo(px, py) } x.stroke() } }

/* cada pintor desenha em um quadrado de lado s */
const PAINT = {
  concrete(x, s, c) { x.fillStyle = c; x.fillRect(0, 0, s, s); grain(x, s, .28); speckle(x, s, 160, ['#0002', '#fff1'], s / 500, s / 130); cracks(x, s, 5, '#0004'); x.strokeStyle = '#0005'; x.lineWidth = s / 160; x.strokeRect(0, 0, s, s) },
  asphalt(x, s, c) { x.fillStyle = c; x.fillRect(0, 0, s, s); grain(x, s, .34); speckle(x, s, 900, ['#0004', '#fff2', '#9a958822'], s / 700, s / 260); cracks(x, s, 4, '#0007') },
  sand(x, s, c) { x.fillStyle = c; x.fillRect(0, 0, s, s); grain(x, s, .22); x.strokeStyle = '#fff2'; x.lineWidth = s / 140; for (let j = 0; j < 14; j++) { x.beginPath(); const y = rr(0, s); x.moveTo(0, y); x.bezierCurveTo(s * .3, y + rr(-s / 16, s / 16), s * .7, y + rr(-s / 16, s / 16), s, y); x.stroke() } speckle(x, s, 250, ['#0002', '#7a5c3055'], s / 600, s / 200) },
  dirt(x, s, c) { x.fillStyle = c; x.fillRect(0, 0, s, s); grain(x, s, .36); speckle(x, s, 70, ['#3d4a2a66', '#57622f55'], s / 60, s / 18); speckle(x, s, 300, ['#0003', '#c9b68a44'], s / 500, s / 140) },
  snow(x, s, c) { x.fillStyle = c; x.fillRect(0, 0, s, s); grain(x, s, .12); speckle(x, s, 90, ['#ffffff55', '#8fa8c833'], s / 80, s / 20); speckle(x, s, 200, ['#fff'], s / 900, s / 400) },
  plaster(x, s, c) { x.fillStyle = c; x.fillRect(0, 0, s, s); grain(x, s, .2); speckle(x, s, 40, ['#0001', '#fff1'], s / 30, s / 9); cracks(x, s, 3, '#0004'); const g = x.createLinearGradient(0, s, 0, s * .7); g.addColorStop(0, '#2b1d1088'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(0, s * .7, s, s * .3) },
  brick(x, s, c) { x.fillStyle = '#9a938a'; x.fillRect(0, 0, s, s); const h = s / 10, w = s / 4; for (let j = 0; j < 10; j++) for (let i = -1; i < 5; i++) { x.fillStyle = c; x.fillRect(i * w + (j % 2) * w / 2 + s / 200, j * h + s / 200, w - s / 100, h - s / 100); x.fillStyle = R() < .5 ? `rgba(0,0,0,${rr(0, .25)})` : `rgba(255,235,210,${rr(0, .14)})`; x.fillRect(i * w + (j % 2) * w / 2 + s / 200, j * h + s / 200, w - s / 100, h - s / 100) } grain(x, s, .25) },
  corrugated(x, s, c) { x.fillStyle = c; x.fillRect(0, 0, s, s); const n = 16, w = s / n; for (let i = 0; i < n; i++) { const g = x.createLinearGradient(i * w, 0, (i + 1) * w, 0); g.addColorStop(0, '#0007'); g.addColorStop(.3, '#0000'); g.addColorStop(.62, '#fff3'); g.addColorStop(1, '#0005'); x.fillStyle = g; x.fillRect(i * w, 0, w, s) } x.fillStyle = '#0006'; x.fillRect(0, 0, s, s / 22); x.fillRect(0, s - s / 22, s, s / 22); for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(120,62,20,${rr(.15, .45)})`; x.fillRect(rr(0, s), rr(s * .5, s), rr(s / 200, s / 60), rr(s / 30, s / 6)) } grain(x, s, .2) },
  wood(x, s, c) { x.fillStyle = c; x.fillRect(0, 0, s, s); for (let i = 0; i < 110; i++) { x.strokeStyle = R() < .6 ? `rgba(30,12,0,${rr(.08, .35)})` : `rgba(255,205,140,${rr(.05, .2)})`; x.lineWidth = rr(s / 500, s / 130); const y = rr(0, s); x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(s * .33, y + rr(-s / 30, s / 30), s * .66, y + rr(-s / 30, s / 30), s, y + rr(-s / 40, s / 40)); x.stroke() } speckle(x, s, 6, ['#2a1404aa'], s / 110, s / 40); grain(x, s, .14) },
  crate(x, s, c) { PAINT.wood(x, s, c); x.strokeStyle = '#3a240c'; x.lineWidth = s / 11; x.strokeRect(s / 22, s / 22, s - s / 11, s - s / 11); x.lineWidth = s / 15; x.beginPath(); x.moveTo(s / 12, s / 12); x.lineTo(s - s / 12, s - s / 12); x.stroke(); x.strokeStyle = '#fff2'; x.lineWidth = s / 200; x.strokeRect(s / 10, s / 10, s * .8, s * .8); x.fillStyle = '#2a2a2a'; for (const [a, b] of [[.06, .06], [.94, .06], [.06, .94], [.94, .94], [.5, .06], [.5, .94]]) { x.beginPath(); x.arc(a * s, b * s, s / 70, 0, 7); x.fill() } },
  facade(x, s, c) { x.fillStyle = c; x.fillRect(0, 0, s, s); grain(x, s, .18); const w = s / 3; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const px = i * w + w * .2, py = j * s / 2 + s * .1, ww = w * .6, wh = s * .27; x.fillStyle = '#d8d2c4'; x.fillRect(px - s / 80, py - s / 80, ww + s / 40, wh + s / 40); const g = x.createLinearGradient(px, py, px + ww, py + wh); g.addColorStop(0, '#1b2a38'); g.addColorStop(.5, '#3d5870'); g.addColorStop(1, '#141c24'); x.fillStyle = g; x.fillRect(px, py, ww, wh); x.fillStyle = '#c9c3b5'; x.fillRect(px + ww / 2 - s / 200, py, s / 100, wh); x.fillRect(px, py + wh * .45, ww, s / 130); x.fillStyle = '#0005'; x.fillRect(px - s / 60, py + wh + s / 80, ww + s / 30, s / 45) } x.fillStyle = '#0004'; x.fillRect(0, s / 2 - s / 90, s, s / 45); x.fillRect(0, s - s / 45, s, s / 45) },
  ruin(x, s, c) { PAINT.facade(x, s, c); speckle(x, s, 16, ['#0008', '#15100c99'], s / 30, s / 9); cracks(x, s, 16, '#000a'); speckle(x, s, 20, ['#3f552888'], s / 60, s / 16) },
  panel(x, s, c) { x.fillStyle = c; x.fillRect(0, 0, s, s); grain(x, s, .14); x.strokeStyle = '#0006'; x.lineWidth = s / 90; for (let i = 0; i <= 2; i++) { x.beginPath(); x.moveTo(i * s / 2, 0); x.lineTo(i * s / 2, s); x.moveTo(0, i * s / 2); x.lineTo(s, i * s / 2); x.stroke() } x.fillStyle = '#d0d0d0'; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { x.beginPath(); x.arc(i * s * .45 + s * .05, j * s * .45 + s * .05, s / 90, 0, 7); x.fill() } x.fillStyle = '#0003'; for (let i = 0; i < 6; i++) x.fillRect(s * .62, s * (.62 + i * .045), s * .26, s / 60) },
  hazard(x, s, c) { PAINT.panel(x, s, c); x.save(); x.beginPath(); x.rect(0, s * .82, s, s * .18); x.clip(); x.fillStyle = '#16140f'; x.fillRect(0, s * .82, s, s * .18); x.strokeStyle = '#e8b020'; x.lineWidth = s / 14; for (let i = -2; i < 14; i++) { x.beginPath(); x.moveTo(i * s / 7, s); x.lineTo(i * s / 7 + s / 5, s * .8); x.stroke() } x.restore() },
  sandbag(x, s, c) { x.fillStyle = c; x.fillRect(0, 0, s, s); x.strokeStyle = '#0003'; x.lineWidth = Math.max(1, s / 300); for (let i = 0; i < s; i += s / 48) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, s); x.moveTo(0, i); x.lineTo(s, i); x.stroke() } grain(x, s, .3) },
  canvasCloth(x, s, c) { PAINT.sandbag(x, s, c); for (let i = 0; i < 6; i++) { const g = x.createLinearGradient(i * s / 6, 0, (i + 1) * s / 6, 0); g.addColorStop(0, '#0004'); g.addColorStop(.5, '#fff1'); g.addColorStop(1, '#0004'); x.fillStyle = g; x.fillRect(i * s / 6, 0, s / 6, s) } },
  rock(x, s, c) { x.fillStyle = c; x.fillRect(0, 0, s, s); grain(x, s, .42); cracks(x, s, 12, '#0006'); speckle(x, s, 60, ['#0002', '#fff1'], s / 60, s / 20) },
  metal(x, s, c) { x.fillStyle = c; x.fillRect(0, 0, s, s); x.save(); for (let i = 0; i < s / 1.5; i++) { x.fillStyle = R() < .5 ? `rgba(255,255,255,${rr(.01, .09)})` : `rgba(0,0,0,${rr(.02, .14)})`; x.fillRect(rr(-s * .2, s), rr(0, s), rr(s / 10, s / 2), Math.max(1, s / 500)) } x.restore(); grain(x, s, .12); speckle(x, s, 30, ['#fff3'], s / 900, s / 300) },
  polymer(x, s, c) { x.fillStyle = c; x.fillRect(0, 0, s, s); grain(x, s, .22, [64, 128, 256, 512]); speckle(x, s, 700, ['#fff1', '#0003'], s / 600, s / 280) },
  rubber(x, s, c) { x.fillStyle = c; x.fillRect(0, 0, s, s); const n = 22, w = s / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { x.fillStyle = '#0006'; x.beginPath(); x.arc(i * w + (j % 2) * w / 2, j * w, w * .34, 0, 7); x.fill(); x.fillStyle = '#ffffff14'; x.beginPath(); x.arc(i * w + (j % 2) * w / 2 - w * .08, j * w - w * .08, w * .2, 0, 7); x.fill() } grain(x, s, .15) },
  foliage(x, s, c) { x.fillStyle = c; x.fillRect(0, 0, s, s); speckle(x, s, 420, ['#1f3d18cc', '#5d8a3acc', '#86a84acc', '#0005'], s / 90, s / 30) },
  bark(x, s, c) { x.fillStyle = c; x.fillRect(0, 0, s, s); for (let i = 0; i < 60; i++) { x.strokeStyle = R() < .5 ? '#0006' : '#fff2'; x.lineWidth = rr(s / 200, s / 60); const px = rr(0, s); x.beginPath(); x.moveTo(px, 0); x.bezierCurveTo(px + rr(-s / 20, s / 20), s * .3, px + rr(-s / 20, s / 20), s * .7, px, s); x.stroke() } grain(x, s, .25) }
};
/* normal map a partir do próprio desenho (claro = alto) */
function normalFrom(src, strength) {
  const s = src.width, a = src.getContext('2d').getImageData(0, 0, s, s).data, out = canvas(s), ox = out.getContext('2d'), d = ox.createImageData(s, s), h = new Float32Array(s * s);
  for (let i = 0; i < s * s; i++) h[i] = (a[i * 4] * .3 + a[i * 4 + 1] * .59 + a[i * 4 + 2] * .11) / 255;
  for (let y = 0; y < s; y++) { const up = ((y - 1 + s) % s) * s, dn = ((y + 1) % s) * s, row = y * s;
    for (let x = 0; x < s; x++) { const nx = (h[row + (x - 1 + s) % s] - h[row + (x + 1) % s]) * strength, ny = (h[dn + x] - h[up + x]) * strength, l = Math.hypot(nx, ny, 1), i = (row + x) * 4; d.data[i] = (nx / l * .5 + .5) * 255; d.data[i + 1] = (ny / l * .5 + .5) * 255; d.data[i + 2] = (1 / l * .5 + .5) * 255; d.data[i + 3] = 255 } }
  ox.putImageData(d, 0, 0); return out;
}
function mkTex(cv, srgb) { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Q().aniso; if (!Q().mip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter } if (srgb) t.encoding = THREE.sRGBEncoding; return t }
/* textura pronta (com relevo nos níveis Alto e Ultra) */
function surface(kind, color, cap = 1024) {
  const size = Math.min(Q().tex, cap), key = kind + color + size + (Q().maps ? 'n' : '');
  let t = TEX.get(key); if (t) return t;
  const cv = canvas(size), x = cv.getContext('2d');
  seed = 1; for (const ch of kind + color) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483646 + 1;
  PAINT[kind](x, size, color);
  t = { map: mkTex(cv, true) };
  if (Q().maps && kind !== 'foliage') t.normalMap = mkTex(normalFrom(cv, { metal: 1.2, polymer: 1.6, snow: 1.5 }[kind] || 3), false);
  TEX.set(key, t); return t;
}
/* material em cache; no nível Baixo usa um modelo de luz mais barato */
/* mapas grandes em aparelhos fracos: cores parecidas viram a mesma cor (menos materiais = menos chamadas de desenho) */
let colorQ = 0;
function setColorQuant(n) { colorQ = n }
function quantColor(c, q) { const v = parseInt(c.slice(1), 16), f = x => Math.min(255, Math.round(x / q) * q); return '#' + ((1 << 24) | (f(v >> 16 & 255) << 16) | (f(v >> 8 & 255) << 8) | f(v & 255)).toString(16).slice(1) }
function material(kind, color, o = {}) {
  if (colorQ && typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) color = quantColor(color, colorQ);
  const key = [kind, color, o.r, o.m, o.cap, o.plain, o.emissive].join('|');
  let m = MATS.get(key); if (m) return m;
  const tex = kind && !o.plain ? surface(kind, color, o.cap) : null, base = { color: tex ? 0xffffff : color };
  if (tex) base.map = tex.map;
  if (o.emissive) base.emissive = new THREE.Color(o.emissive);
  if (Q().lambert) m = new THREE.MeshLambertMaterial(base);
  else { m = new THREE.MeshStandardMaterial(Object.assign(base, { roughness: o.r ?? .85, metalness: o.m ?? .04 })); if (tex && tex.normalMap) { m.normalMap = tex.normalMap; m.normalScale.set(.8, .8) } }
  MATS.set(key, m); return m;
}
/* texturas descartadas: se algum objeto ainda em cena as desenhar depois do dispose, o three.js as envia de novo à GPU e ninguém mais as libera.
   Por isso cada textura descartada volta a ser descartada ~2,5 s depois (quem ainda a usa apenas a reenvia uma vez). */
const GRAVE = new Set(); let graveT = 0;
function bury(t) { if (!t) return; t.dispose(); GRAVE.add(t); clearTimeout(graveT); graveT = setTimeout(() => { for (const x of GRAVE) x.dispose(); GRAVE.clear() }, 2500) }
function clearGfxCache() { for (const t of TEX.values()) { bury(t.map); bury(t.normalMap) } TEX.clear(); for (const m of MATS.values()) m.dispose(); MATS.clear() }

/* ---------- GEOMETRIA ---------- */
const UNIT = {};
const geoBox = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const geoCyl = (a, b, h, seg) => new THREE.CylinderGeometry(a, b, h, seg || (Q().detail ? 14 : 8));
/* junta todas as malhas de um grupo em uma por material (poucas chamadas de desenho).
   uvScale: textura projetada no espaço (mesma escala em peças de tamanhos diferentes) */
function mergeMeshes(group, uvScale = 0, shadows = true, chunk = 0) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(), buckets = new Map(), keep = [], meshes = [];
  group.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.userData.keep) meshes.push(o) });
  const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const o of meshes) {
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), mat4 = inv.clone().multiply(o.matrixWorld); nm.getNormalMatrix(mat4);
    /* chunk: mapas grandes são juntados por região (material × bloco de mapa) para o frustum culling descartar o que está longe */
    const bk = chunk ? Math.floor(o.position.x / chunk) + ',' + Math.floor(o.position.z / chunk) : '', kk = chunk ? o.material.id + '|' + bk : o.material;
    let b = buckets.get(kk); if (!b) buckets.set(kk, b = { p: [], n: [], u: [], mat: o.material });
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, own = o.userData.ownUV;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(mat4); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      b.p.push(v.x, v.y, v.z); b.n.push(n.x, n.y, n.z);
      if (uvScale && !own) { const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z); b.u.push((ax > ay && ax > az ? v.z : v.x) * uvScale, (ay >= ax && ay >= az ? v.z : v.y) * uvScale) } else b.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
    }
    g.dispose(); o.geometry.dispose(); o.parent.remove(o);
  }
  for (const b of buckets.values()) {
    const mat = b.mat, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = shadows; m.receiveShadow = shadows; group.add(m);
  }
  return group;
}
function disposeTree(o) { o.traverse(c => { if (c.geometry && !c.userData.shared) c.geometry.dispose() }) }

/* construtor de peças arredondadas, anéis e esferas (usado em soldados e armas) */
const GB = (() => {
  const empty = () => ({ p: [], n: [], u: [] });
  const push = (g, v) => { g.p.push(v[0], v[1], v[2]); g.n.push(v[3], v[4], v[5]); g.u.push(v[6], v[7]) };
  const quad = (g, a, b, c, d) => { [a, b, c, a, c, d].forEach(v => push(g, v)) };
  const cl = (v, a) => v < -a ? -a : v > a ? a : v;
  function rbox(w, h, d, r = 0) {
    const g = empty(), H = [w / 2, h / 2, d / 2]; r = Math.min(r, H[0] * .98, H[1] * .98, H[2] * .98);
    const FACES = [[[1,0,0],[0,0,-1],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[1,0,0],[0,0,-1]],[[0,-1,0],[1,0,0],[0,0,1]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]]];
    for (const [N, U, V] of FACES) {
      const ax = a => a[0] ? 0 : a[1] ? 1 : 2, hu = H[ax(U)], hv = H[ax(V)], hn = H[ax(N)];
      const cu = r ? [-hu, -hu + r, hu - r, hu] : [-hu, hu], cv = r ? [-hv, -hv + r, hv - r, hv] : [-hv, hv];
      const vert = (su, sv) => { const p = [0, 1, 2].map(i => N[i] * hn + U[i] * su + V[i] * sv); let n = N;
        if (r) { const q = p.map((v, i) => cl(v, H[i] - r)), dd = p.map((v, i) => v - q[i]), l = Math.hypot(...dd) || 1; n = dd.map(v => v / l); for (let i = 0; i < 3; i++) p[i] = q[i] + n[i] * r }
        return [...p, ...n, (su + hu) / (2 * hu), (sv + hv) / (2 * hv)] };
      for (let i = 0; i < cu.length - 1; i++) for (let j = 0; j < cv.length - 1; j++) quad(g, vert(cu[i], cv[j]), vert(cu[i + 1], cv[j]), vert(cu[i + 1], cv[j + 1]), vert(cu[i], cv[j + 1]));
    }
    return g;
  }
  /* anéis elípticos [y, raioX, raioZ, deslocZ] de baixo para cima */
  function lathe(rings, seg = 12, caps = true) {
    const g = empty(), N = rings.length;
    const vert = (i, k) => { const [y, rx, rz, oz = 0] = rings[i], a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), p = rings[Math.max(0, i - 1)], q = rings[Math.min(N - 1, i + 1)];
      const slope = ((q[1] + q[2]) - (p[1] + p[2])) / 2 / ((q[0] - p[0]) || 1); let nx = c / rx, nz = s / rz; const l = Math.hypot(nx, nz); nx /= l; nz /= l; const m = Math.hypot(1, slope);
      return [c * rx, y, s * rz + oz, nx / m, -slope / m, nz / m, k / seg, i / (N - 1)] };
    for (let i = 0; i < N - 1; i++) for (let k = 0; k < seg; k++) quad(g, vert(i, k), vert(i + 1, k), vert(i + 1, k + 1), vert(i, k + 1));
    if (caps) for (const [i, ny] of [[N - 1, 1], [0, -1]]) { const [y, , , oz = 0] = rings[i]; for (let k = 0; k < seg; k++) { const c = [0, y, oz, 0, ny, 0, .5, .5], a = vert(i, k), b = vert(i, k + 1); for (const v of [a, b]) { v[3] = 0; v[4] = ny; v[5] = 0 } (ny > 0 ? [c, b, a] : [c, a, b]).forEach(v => push(g, v)) } }
    return g;
  }
  function ball(rx, ry, rz, seg = 12, rows = 8, t0 = 0, t1 = Math.PI) {
    const g = empty();
    const vert = (j, k) => { const t = t0 + (t1 - t0) * j / rows, a = k / seg * Math.PI * 2, x = Math.sin(t) * Math.cos(a), y = Math.cos(t), z = Math.sin(t) * Math.sin(a), nx = x / rx, ny = y / ry, nz = z / rz, l = Math.hypot(nx, ny, nz) || 1; return [x * rx, y * ry, z * rz, nx / l, ny / l, nz / l, k / seg, 1 - j / rows] };
    for (let j = 0; j < rows; j++) for (let k = 0; k < seg; k++) quad(g, vert(j + 1, k), vert(j, k), vert(j, k + 1), vert(j + 1, k + 1));
    return g;
  }
  function xf(g, t = [0, 0, 0], r) {
    const rot = (a, i) => { if (!r) return; let x = a[i], y = a[i + 1], z = a[i + 2], c, s, v;
      c = Math.cos(r[2] || 0); s = Math.sin(r[2] || 0); v = x * c - y * s; y = x * s + y * c; x = v;
      c = Math.cos(r[1] || 0); s = Math.sin(r[1] || 0); v = x * c + z * s; z = -x * s + z * c; x = v;
      c = Math.cos(r[0] || 0); s = Math.sin(r[0] || 0); v = y * c - z * s; z = y * s + z * c; y = v; a[i] = x; a[i + 1] = y; a[i + 2] = z };
    for (let i = 0; i < g.p.length; i += 3) { rot(g.p, i); rot(g.n, i); g.p[i] += t[0]; g.p[i + 1] += t[1]; g.p[i + 2] += t[2] }
    return g;
  }
  /* leva as coordenadas UV para a célula do atlas 4x4 */
  function cell(g, c) { const col = c % 4, row = c >> 2; for (let i = 0; i < g.u.length; i += 2) { const u = g.u[i], v = g.u[i + 1]; g.u[i] = (col * 128 + 4 + u * 120) / 512; g.u[i + 1] = 1 - (row * 128 + 124 - v * 120) / 512 } return g }
  function build(list) { const p = [], n = [], u = []; for (const g of list) { for (const v of g.p) p.push(v); for (const v of g.n) n.push(v); for (const v of g.u) u.push(v) }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); b.computeBoundingSphere(); return b }
  return { rbox, lathe, ball, xf, cell, build };
})();
