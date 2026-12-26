/* Soldados 3D: peças por osso (com variações de rosto, capacete e mochila), textura por uniforme/equipe,
   esqueleto com IK e animações (andar, correr, agachar, pular, atirar, recarregar, mirar, dano, morte, emotes). */
'use strict';

const UNIPAL = {
  padrao: { camo: ['#6b6444', '#4a4530', '#8b8460', '#2f2c1f'], vest: '#3a3d2c', pouch: '#474a36', helmet: '#575c3c', pack: '#4b4c34' },
  floresta: { camo: ['#46603a', '#2b3d24', '#718551', '#18240f'], vest: '#2a3322', pouch: '#35402a', helmet: '#3d5030', pack: '#33422a' },
  digital: { camo: ['#77825f', '#4a533c', '#a5b08a', '#30372a'], vest: '#3b402f', pouch: '#4a503a', helmet: '#636c4c', pack: '#454b36', pattern: 'digital' },
  urbano: { camo: ['#767c83', '#4c5158', '#a4aab1', '#2d3036'], vest: '#2b2e34', pouch: '#393d45', helmet: '#5a6068', pack: '#383c43', pattern: 'digital' },
  tigre: { camo: ['#a8894f', '#3a2c14', '#c9ad72', '#1c1408'], vest: '#4a3a20', pouch: '#5a4828', helmet: '#8a7040', pack: '#54421f', pattern: 'tigre' },
  noturno: { camo: ['#262b32', '#15181d', '#3a414b', '#0a0c0e'], vest: '#14171c', pouch: '#1d2128', helmet: '#1c2026', pack: '#171a20' },
  deserto: { camo: ['#b79b68', '#8a7248', '#d8c394', '#5a4a2c'], vest: '#6a5a38', pouch: '#7a6840', helmet: '#a08a58', pack: '#6e5c36', pattern: 'digital' },
  pantano: { camo: ['#4e5a34', '#2c3320', '#7a7a46', '#1a1f12'], vest: '#2e3322', pouch: '#3a4028', helmet: '#444c2c', pack: '#363c24' },
  neve: { camo: ['#dfe6ec', '#aab6c2', '#f5f8fa', '#7f8c99'], vest: '#8b97a3', pouch: '#a2aeb9', helmet: '#c9d2da', pack: '#97a3af' },
  marinha: { camo: ['#2a3f66', '#1a2a47', '#4a6392', '#0e1830'], vest: '#162038', pouch: '#1f2c4a', helmet: '#27385c', pack: '#1b2740', pattern: 'digital' },
  cyber: { camo: ['#14161f', '#0a0c12', '#1e2230', '#05060a'], vest: '#0c0e16', pouch: '#141824', helmet: '#171b28', pack: '#0f121c', pattern: 'cyber', glow: '#22e6ff' },
  carmesim: { camo: ['#6e1218', '#430a0e', '#8e2a2e', '#240508'], vest: '#2c0b0e', pouch: '#3c1014', helmet: '#5a1016', pack: '#34090d' },
  galaxia: { camo: ['#1b1040', '#0d0828', '#3a2a7a', '#06041a'], vest: '#120a30', pouch: '#1a1042', helmet: '#241658', pack: '#160c38', pattern: 'galaxia', glow: '#c9a8ff' },
  dourado: { camo: ['#b88a1e', '#7d5a0c', '#f0cf6a', '#4a3406'], vest: '#6a4c0e', pouch: '#7e5c14', helmet: '#c9a02e', pack: '#7a5810', pattern: 'dourado', glow: '#fff1a8' }
};
const TEAMPAL = [
  { camo: ['#2f5288', '#1f3763', '#5679ad', '#142443'], vest: '#1d2a42', pouch: '#27395a', helmet: '#2f5590', pack: '#24395c', accent: '#2aa3ff' },
  { camo: ['#96372a', '#6b241c', '#b9654a', '#3f1510'], vest: '#38201b', pouch: '#4c2a22', helmet: '#8e2c22', pack: '#5a2a1f', accent: '#ff3525' }
];
const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255] };
const mixHex = (a, b, t) => { const x = hexRgb(a), y = hexRgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('') };

/* personagens de roupa própria usam a paleta do personagem (+ um toque da cor do time) */
const themedOf = ch => !!(ch && ch.outfit && ch.outfit !== 'militar');
function themedPalette(look, team, ch) {
  const t = TEAMPAL[team], out = Object.assign({}, ch.pal);
  out.themed = ch.outfit; out.sex = ch.sex; out.elf = ch.elf; out.jacket = ch.jacket;
  out.skin = ch.skin; out.hair = ch.hair || mixHex(ch.skin, '#000000', .45);
  if (t) { for (const k of ['main', 'armor', 'cloth2']) out[k] = mixHex(out[k], t.camo[0], .2); out.accent = t.accent }
  else if (team === 9) out.accent = '#ffd23f';
  out.mask = look.mask; out.acc = look.acc; return out;
}
function palette(look, team) {
  const ch0 = D.CHARACTERS[look.char] || D.CHARACTERS.soldado;
  if (themedOf(ch0)) return themedPalette(look, team, ch0);
  const u = UNIPAL[look.uniform] || UNIPAL.padrao, t = TEAMPAL[team];
  const out = { pattern: u.pattern, accent: t ? t.accent : team === 9 ? '#ffd23f' : '#ffb547' };
  for (const k of ['vest', 'pouch', 'helmet', 'pack']) out[k] = t ? mixHex(u[k], t[k], .62) : u[k];
  out.camo = u.camo.map((c, i) => t ? mixHex(c, t.camo[i], .62) : c);
  const ch = D.CHARACTERS[look.char] || D.CHARACTERS.soldado;
  out.skin = ch.skin === '#1b1d22' ? '#b98862' : ch.skin; out.hair = ch.hair || mixHex(out.skin, '#000000', .45);
  out.glow = u.glow; out.mask = look.mask; out.acc = look.acc;
  return out;
}

const SKIN_MATS = new Map();
function soldierAtlas(P_) {
  const size = Q().tex >= 512 ? 1024 : Q().tex >= 256 ? 512 : Q().tex >= 128 ? 256 : 128, cv = canvas(size), x = cv.getContext('2d');
  x.scale(size / 512, size / 512);
  seed = 7;
  const at = (i, draw) => { x.save(); x.translate((i % 4) * 128, (i >> 2) * 128); x.beginPath(); x.rect(0, 0, 128, 128); x.clip(); draw(); x.restore() };
  const fill = (c, n = .14) => { x.fillStyle = c; x.fillRect(0, 0, 128, 128); for (let i = 0; i < (size > 512 ? 2600 : 1300); i++) { x.fillStyle = R() < .5 ? `rgba(0,0,0,${R() * n})` : `rgba(255,255,255,${R() * n * .6})`; const s = size > 512 ? 1.2 : 2; x.fillRect(R() * 128, R() * 128, s, s) } };
  const camo = (cols, dim) => {
    fill(cols[0]);
    if (P_.pattern === 'digital') for (let i = 0; i < 520; i++) { x.fillStyle = cols[1 + (i % 3)]; const s = 4 + (R() * 2 | 0) * 4; x.fillRect((R() * 32 | 0) * 4, (R() * 32 | 0) * 4, s, 4) }
    else if (P_.pattern === 'galaxia') { for (let i = 0; i < 6; i++) { const g = x.createRadialGradient(R() * 128, R() * 128, 2, R() * 128, R() * 128, 50); g.addColorStop(0, cols[2] + 'aa'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128) } for (let i = 0; i < 70; i++) { x.fillStyle = R() < .2 ? P_.glow : 'rgba(255,255,255,.8)'; x.fillRect(R() * 128, R() * 128, 1 + R() * 1.5, 1 + R() * 1.5) } }
    else if (P_.pattern === 'cyber') { x.strokeStyle = P_.glow; x.lineWidth = 1.6; x.globalAlpha = .75; for (let i = 0; i < 9; i++) { let px = (R() * 16 | 0) * 8, py = (R() * 16 | 0) * 8; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (R() < .5 ? 1 : -1) * (1 + R() * 3 | 0) * 8; py += (R() < .5 ? 1 : -1) * (1 + R() * 3 | 0) * 8; x.lineTo(px, py) } x.stroke() } x.globalAlpha = 1 }
    else if (P_.pattern === 'dourado') { x.strokeStyle = cols[2]; x.lineWidth = 2; for (let i = -128; i < 256; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 128, 128); x.stroke(); x.beginPath(); x.moveTo(i + 128, 0); x.lineTo(i, 128); x.stroke() } x.fillStyle = cols[3]; for (let i = 0; i < 128; i += 32) for (let j = 0; j < 128; j += 32) { x.beginPath(); x.arc(i + 16, j + 16, 3, 0, 7); x.fill() } }
    else if (P_.pattern === 'tigre') for (let i = 0; i < 34; i++) { x.strokeStyle = cols[i % 3 === 0 ? 2 : i % 3 === 1 ? 1 : 3]; x.lineWidth = 3 + R() * 6; x.beginPath(); let px = R() * 128 - 20, py = R() * 128; x.moveTo(px, py); x.bezierCurveTo(px + 20, py - 10, px + 35, py + 10, px + 55 + R() * 20, py + R() * 8 - 4); x.stroke() }
    else for (let i = 0; i < 70; i++) { x.fillStyle = cols[1 + (i % 3)]; const cx = R() * 128, cy = R() * 128; x.beginPath(); x.moveTo(cx, cy); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283, r = 5 + R() * 13; x.lineTo(cx + Math.cos(a) * r * 1.4, cy + Math.sin(a) * r * .8) } x.fill() }
    if (dim) { x.fillStyle = `rgba(0,0,0,${dim})`; x.fillRect(0, 0, 128, 128) }
    x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1; x.setLineDash([4, 3]); x.beginPath(); x.moveTo(64, 0); x.lineTo(64, 128); x.moveTo(0, 100); x.lineTo(128, 100); x.stroke(); x.setLineDash([]);
  };
  const webbing = c => {
    fill(c, .2);
    for (let y = 10; y < 128; y += 24) { x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(0, y, 128, 9); x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(0, y, 128, 1.5); x.fillStyle = c; for (let i = 6; i < 128; i += 30) x.fillRect(i, y, 5, 9) }
    x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 1; x.setLineDash([5, 4]); x.strokeRect(4, 4, 120, 120); x.setLineDash([]);
  };
  if (P_.themed) { OUT.atlas(P_, P_.themed, { at, fill, x, R, size }); const t0 = new THREE.CanvasTexture(cv); t0.encoding = THREE.sRGBEncoding; t0.anisotropy = Q().aniso; return t0 }
  at(0, () => camo(P_.camo, 0)); at(1, () => camo(P_.camo, .3)); at(2, () => webbing(P_.vest));
  at(3, () => { fill(P_.pouch, .2); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 34, 128, 5); x.strokeStyle = 'rgba(255,255,255,.22)'; x.setLineDash([5, 4]); x.strokeRect(6, 6, 116, 116); x.setLineDash([]); x.fillStyle = '#111'; x.beginPath(); x.arc(64, 30, 9, 0, 7); x.fill() });
  at(4, () => fill(P_.skin, .08)); at(5, () => fill('#15171b', .2));
  at(6, () => { fill('#26282c', .2); x.fillStyle = 'rgba(255,255,255,.1)'; for (let i = 12; i < 128; i += 28) x.fillRect(i, 20, 12, 40) });
  at(7, () => { fill('#3a2c20', .22); x.strokeStyle = '#15100b'; x.lineWidth = 5; for (let y = 20; y < 80; y += 16) { x.beginPath(); x.moveTo(34, y); x.lineTo(94, y + 12); x.moveTo(94, y); x.lineTo(34, y + 12); x.stroke() } });
  at(8, () => { fill('#121212', .2); x.fillStyle = '#000'; for (let i = 0; i < 128; i += 18) x.fillRect(i, 0, 8, 128) });
  at(9, () => { fill(P_.helmet, .16); x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 1; for (let i = 0; i < 26; i++) { const a = R() * 128, b = R() * 128; x.beginPath(); x.moveTo(a, b); x.lineTo(a + R() * 16 - 8, b + R() * 8 - 4); x.stroke() } x.fillStyle = P_.accent; x.fillRect(0, 4, 128, 12) });
  at(10, () => { const g = x.createLinearGradient(0, 0, 128, 128); g.addColorStop(0, '#2b3b46'); g.addColorStop(.45, '#0c1216'); g.addColorStop(.55, '#9fd8ee'); g.addColorStop(.65, '#0c1216'); g.addColorStop(1, '#1a2228'); x.fillStyle = g; x.fillRect(0, 0, 128, 128) });
  at(11, () => { fill(P_.accent, .08); x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 7; x.beginPath(); x.moveTo(30, 52); x.lineTo(64, 76); x.lineTo(98, 52); x.stroke() });
  at(12, () => webbing(P_.pack)); at(13, () => { fill('#2a2b26', .25); x.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 128; i += 8) x.fillRect(i, 0, 3, 128) });
  at(14, () => { fill(P_.hair, .2); x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 1; for (let i = 0; i < 90; i++) { const a = R() * 128, b = R() * 128; x.beginPath(); x.moveTo(a, b); x.lineTo(a + R() * 4 - 2, b + 8); x.stroke() } });
  OUT.gear15({ at, x, R }, P_);
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = Q().aniso; return t;
}
function charMaterial(look, team) {
  const ch = D.CHARACTERS[look.char] || D.CHARACTERS.soldado, themed = themedOf(ch);
  const key = [themed ? '~' : look.uniform || 'padrao', team, look.char || 'soldado', look.mask || '', look.acc || '', Q().tex].join('|');
  let m = SKIN_MATS.get(key);
  if (!m) {
    const map = soldierAtlas(palette(look, team)), glow = themed && ch.outfit === 'neon' || !themed && (UNIPAL[look.uniform] || {}).glow;
    m = Q().lambert ? new THREE.MeshLambertMaterial({ map }) : new THREE.MeshStandardMaterial({ color: 0xffffff, map, roughness: .78, metalness: .06 });
    if (glow) { m.emissive = new THREE.Color(.3, .3, .3); m.emissiveMap = map }
    SKIN_MATS.set(key, m);
  }
  return m;
}

/* células: 0 farda, 1 calça, 2 colete, 3 bolso, 4 pele, 5 preto, 6 luva, 7 bota, 8 sola, 9 capacete, 10 óculos, 11 equipe, 12 mochila, 13 cinto, 14 cabelo, 15 máscara|acessório */
const BONES = new Map();
/* corpo feminino: ombros mais estreitos, quadril mais largo, membros e cabeça um pouco mais finos */
const FEM = { hn: [.84, 1, .84], hips: [1.1, 1, 1.04], spine: [.9, 1, .94], chest: [.88, 1, .92], head: [.95, .97, .95], ua: [.84, 1, .84], la: [.85, 1, .85], th: [.94, 1, .94], sh: [.88, 1, .88], ft: [.9, 1, .92] };
function boneGeo(bone, look, nh) {
  const ch = D.CHARACTERS[look.char] || D.CHARACTERS.soldado, face = ch.face, helmet = look.helmet || 'padrao', pack = look.backpack || 'padrao', low = !Q().detail, themed = themedOf(ch);
  const side = bone.slice(-1) === 'R' ? 1 : -1, kind = bone === 'hips' || bone === 'spine' || bone === 'chest' || bone === 'head' ? bone : bone.slice(0, 2);
  const gearK = kind === 'head' ? (look.mask || '') + (look.acc || '') : kind === 'chest' || kind === 'ua' ? look.acc || '' : '';
  const key = bone + (themed ? '~' + look.char + (kind === 'head' ? look.mask + look.acc : kind === 'chest' || kind === 'ua' ? look.acc : '')
    : (kind === 'head' ? face + helmet + (ch.hs || '') + gearK : kind === 'chest' ? pack + (look.acc || '') + ch.sex : kind === 'ua' ? (look.acc || '') + ch.sex : ch.sex)) + (low ? 'l' : '') + (nh ? 'n' : '');
  let geo = BONES.get(key); if (geo) return geo;
  if (themed) { geo = OUT.bone(bone, look, ch, low, nh); if (ch.sex === 'f') geo.scale(...FEM[kind]); BONES.set(key, geo); return geo }
  const { rbox, lathe, ball, xf, cell, build } = GB, list = [];
  const part = (g, c, t, r) => list.push(xf(cell(g, c), t, r));
  const S8 = low ? 7 : 10, K = { part, seg: low ? 9 : 14, S8, low, kind, side, F: ch.sex === 'f', ch, look };
  if (kind === 'hips') {
    part(rbox(.31, .17, .22, low ? 0 : .06), 1); part(rbox(.33, .055, .235, .012), 13, [0, .075, 0]); part(rbox(.065, .045, .02, .005), 5, [0, .075, -.122]);
    for (const s of [-1, 1]) part(rbox(.07, .1, .055, .015), 3, [s * .135, .02, -.11]); part(rbox(.17, .095, .065, .02), 3, [0, .035, .135]);
  } else if (kind === 'spine') { part(lathe([[-.05, .15, .105], [.05, .137, .098], [.17, .158, .11]], low ? 8 : 12), 0); part(rbox(.3, .11, .235, low ? 0 : .035), 2, [0, .11, 0]) }
  else if (kind === 'chest') {
    part(lathe([[-.03, .158, .108], [.08, .19, .122], [.2, .208, .122], [.28, .19, .108], [.33, .095, .08]], low ? 8 : 12), 0);
    part(rbox(.3, .26, .065, low ? 0 : .028), 2, [0, .095, -.108]); part(rbox(.31, .27, .055, low ? 0 : .025), 2, [0, .1, .11]);
    for (const s of [-1, 1]) { part(rbox(.035, .12, .2, .012), 2, [s * .172, .02, 0]); part(rbox(.07, .04, .25, .016), 13, [s * .108, .262, 0]) }
    for (const i of [-1, 0, 1]) { part(rbox(.078, .12, .052, .014), 3, [i * .088, .015, -.158]); part(rbox(.08, .034, .058, .012), 13, [i * .088, .077, -.158]) }
    part(rbox(.14, .07, .035, .012), 3, [.02, .165, -.148]); part(rbox(.07, .045, .012, .004), 11, [.09, .215, -.143]);
    part(rbox(.055, .11, .045, .012), 5, [-.12, .175, -.145]); part(lathe([[0, .006, .006], [.13, .004, .004]], 6), 5, [-.135, .23, -.14]);
    part(lathe([[.27, .105, .092], [.325, .076, .072]], S8), 0);
    if (OUT.PACKS[pack]) OUT.PACKS[pack](K);
    else if (pack === 'compacta') { part(rbox(.24, .24, .1, .04), 12, [0, .08, .19]); part(rbox(.17, .1, .04, .018), 3, [0, .03, .25]); part(rbox(.12, .03, .012, .004), 11, [0, .15, .245]) }
    else if (pack === 'assalto') {
      part(rbox(.31, .4, .18, .07), 12, [0, .05, .235]); part(rbox(.22, .18, .06, .025), 12, [0, -.02, .34]);
      for (const s of [-1, 1]) part(rbox(.07, .17, .11, .025), 3, [s * .185, -.02, .22]);
      part(lathe([[-.17, .055, .055], [.17, .055, .055]], S8), 13, [0, .29, .22], [0, 0, Math.PI / 2]); part(rbox(.15, .036, .012, .004), 11, [0, .1, .332]);
    } else if (pack === 'radio') {
      part(rbox(.26, .3, .13, .05), 12, [0, .06, .205]); part(rbox(.17, .22, .075, .012), 5, [.015, .1, .3]);
      for (const i of [-1, 0, 1]) part(rbox(.03, .03, .02, .006), 13, [.015 + i * .045, .17, .345]);
      part(lathe([[0, .008, .008], [.5, .004, .004]], 6), 5, [.085, .2, .3], [.12, 0, -.08]); part(rbox(.12, .03, .012, .004), 11, [.015, .01, .342]);
    } else {
      part(rbox(.27, .34, .15, low ? 0 : .06), 12, [0, .06, .215]); part(rbox(.2, .15, .055, .025), 12, [0, .005, .3]); part(rbox(.25, .075, .165, .03), 12, [0, .225, .215]);
      part(rbox(.15, .036, .012, .004), 11, [0, .135, .296]); part(lathe([[-.15, .046, .046], [.15, .046, .046]], S8), 13, [0, -.14, .225], [0, 0, Math.PI / 2]);
    }
  } else if (kind === 'head') {
    const mask = face === 'balaclava', seg = low ? 9 : 14;
    part(lathe([[-.03, .058, .058], [.09, .052, .052]], S8), mask ? 5 : 4);
    part(ball(.098, .115, .106, seg, low ? 7 : 10), mask ? 5 : 4, [0, .155, 0]);
    part(rbox(.024, .042, .03, .01), mask ? 5 : 4, [0, .153, -.108]);
    if (mask) part(rbox(.13, .034, .02, .008), 4, [0, .178, -.093]);
    for (const s of [-1, 1]) {
      part(rbox(.022, .012, .008, .003), 5, [s * .034, .178, -.104]); part(rbox(.04, .009, .01, .003), 14, [s * .035, .194, -.103]);
      if (!low) { part(rbox(.01, .09, .012, .003), 5, [s * .094, .11, -.03]); part(rbox(.016, .028, .12, .005), 5, [s * .129, .222, .005]) }
    }
    if (!mask) part(rbox(.044, .007, .01, .002), 14, [0, .112, -.1]);
    if (face === 'barba') { part(lathe([[.028, .05, .056], [.055, .082, .09], [.1, .095, .101], [.118, .09, .096]], seg, false), 14, [0, .002, -.004]); part(rbox(.06, .016, .016, .006), 14, [0, .128, -.106]) }
    else if (face === 'bigode') { part(rbox(.072, .019, .018, .007), 14, [0, .127, -.107]); part(lathe([[.0, .075, .075], [.05, .07, .07]], seg, false), 2) }
    else part(lathe([[.012, .068, .072], [.05, .08, .087], [.082, .085, .092]], seg, false), mask ? 5 : 2);
    if (helmet === 'leve') {
      part(ball(.115, .09, .122, seg + 2, 6, 0, Math.PI * .5), 12, [0, .212, .004]);
      part(rbox(.12, .014, .08, .006), 12, [0, .218, -.135], [.12, 0, 0]); part(lathe([[.206, .118, .126, .004], [.222, .116, .124, .004]], seg, false), 11);
      part(rbox(.24, .014, .022, .006), 5, [0, .298, .01]);
      for (const s of [-1, 1]) { part(rbox(.05, .1, .08, .022), 5, [s * .114, .165, .01]); part(rbox(.012, .13, .014, .004), 5, [s * .122, .235, .01]) }
      part(rbox(.008, .008, .07, .003), 5, [-.118, .12, -.04], [.35, 0, 0]);
    } else if (helmet === 'pesado') {
      part(ball(.142, .132, .154, seg + 2, 8, 0, Math.PI * .55), 9, [0, .2, .008]);
      part(lathe([[.176, .146, .16, .008], [.206, .143, .156, .008]], seg + 2, false), 9); part(lathe([[.21, .145, .157, .008], [.24, .137, .15, .008]], seg + 2, false), 11);
      for (const s of [-1, 1]) { part(rbox(.032, .11, .1, .016), 9, [s * .122, .145, .012]); part(rbox(.02, .03, .14, .006), 5, [s * .142, .235, 0]) }
      part(rbox(.21, .085, .034, .016), 9, [0, .14, .128]); part(rbox(.16, .052, .036, .016), 9, [0, .088, -.104]);
      part(rbox(.21, .048, .022, .01), 10, [0, .183, -.132]); part(rbox(.06, .04, .024, .006), 5, [0, .292, -.13]);
    } else if (OUT.HELM[helmet]) OUT.HELM[helmet](K);
    else {
      part(ball(.129, .118, .139, seg + 2, 7, 0, Math.PI * .5), 9, [0, .2, .006]);
      part(lathe([[.19, .134, .144, .006], [.213, .13, .14, .006]], seg + 2, false), 9); part(lathe([[.216, .131, .141, .006], [.246, .124, .134, .006]], seg + 2, false), 11);
      part(rbox(.2, .065, .055, .02), 9, [0, .178, .112]); part(rbox(.05, .042, .022, .006), 5, [0, .268, -.128]);
      for (const s of [-1, 1]) part(rbox(.034, .082, .062, .015), 5, [s * .11, .158, .01]);
      if (helmet === 'balistico') {
        part(rbox(.2, .085, .01, .004), 10, [0, .178, -.146], [.08, 0, 0]); part(rbox(.21, .014, .02, .004), 5, [0, .224, -.14]);
        for (const s of [-1, 1]) { part(rbox(.012, .075, .07, .004), 10, [s * .104, .178, -.11], [0, -s * .5, 0]); part(rbox(.02, .022, .1, .006), 5, [s * .13, .26, -.01]) }
      } else { part(rbox(.19, .046, .028, .012), 10, [0, .232, -.135], [.2, 0, 0]); part(rbox(.205, .016, .02, .004), 5, [0, .206, -.132]) }
    }
  } else if (kind === 'ua') {
    part(ball(.082, .075, .08, S8, 7), 0, [0, -.012, 0]); part(rbox(.105, .11, .122, low ? 0 : .042), 2, [side * .022, -.04, 0]);
    part(lathe([[-.285, .047, .049], [-.15, .06, .061], [0, .068, .07]], S8), 0); part(lathe([[-.2, .062, .064], [-.138, .066, .067]], S8, false), 11);
    part(rbox(.012, .062, .056, .004), 11, [side * .066, -.09, 0]);
  } else if (kind === 'la') {
    part(ball(.05, .05, .051, 8, 6), 0); part(rbox(.074, .08, .052, .022), 2, [0, -.012, .036]);
    part(lathe([[-.23, .036, .038], [-.1, .051, .051], [0, .049, .05]], S8), 0); part(lathe([[-.252, .042, .044], [-.212, .042, .044]], S8), 6);
    part(rbox(.08, .02, .058, .006), 5, [0, -.25, 0]);
    if (!nh) { part(rbox(.072, .082, .05, .022), 6, [0, -.29, 0]); part(rbox(.068, .044, .042, .016), 6, [0, -.332, -.014], [.55, 0, 0]); part(rbox(.026, .056, .028, .011), 6, [-side * .043, -.288, -.018], [0, 0, -side * .35]) }
  } else if (kind === 'hn') {
    /* mão separada do antebraço (punho articulado): origem no pulso */
    part(rbox(.072, .082, .05, .022), 6, [0, -.04, 0]); part(rbox(.068, .044, .042, .016), 6, [0, -.082, -.014], [.55, 0, 0]); part(rbox(.026, .056, .028, .011), 6, [-side * .043, -.038, -.018], [0, 0, -side * .35]);
  } else if (kind === 'th') {
    part(lathe([[-.44, .062, .065], [-.25, .077, .082], [0, .09, .097]], S8), 1); part(rbox(.042, .135, .112, .016), 3, [side * .08, -.25, 0]);
    if (side > 0) { part(rbox(.05, .175, .085, .016), 5, [.095, -.135, -.008]); part(rbox(.03, .062, .045, .008), 5, [.1, -.035, .012], [-.3, 0, 0]); part(lathe([[-.19, .087, .092], [-.163, .088, .093]], S8, false), 13) }
  } else if (kind === 'sh') {
    part(ball(.066, .066, .068, S8, 7), 1); part(rbox(.105, .122, .052, .025), 2, [0, -.018, -.062]); part(lathe([[-.072, .069, .073], [-.048, .069, .073]], S8, false), 5);
    part(lathe([[-.43, .054, .058], [-.28, .06, .064, .006], [-.1, .066, .073, .008], [0, .064, .067]], S8), 1);
    part(lathe([[-.45, .064, .072], [-.3, .067, .072]], S8, false), 7); part(lathe([[-.315, .072, .076], [-.275, .066, .07]], S8, false), 1);
  } else {
    part(rbox(.118, .09, .22, low ? 0 : .038), 7, [0, -.022, -.04]); part(rbox(.116, .062, .085, .028), 7, [0, -.036, -.128]);
    part(rbox(.13, .028, .26, .01), 8, [0, -.067, -.047]); part(rbox(.052, .014, .085, .005), 5, [0, .024, -.07]);
  }
  if (kind === 'head' || kind === 'chest' || kind === 'ua') { const ex = []; OUT.extras(kind, side, look, ch, (g, c, t, r, raw) => ex.push(raw ? xf(g, t, r) : xf(cell(g, c), t, r)), low); list.push(...ex) }
  geo = build(list); if (ch.sex === 'f') geo.scale(...FEM[kind]); BONES.set(key, geo); return geo;
}

const NADEG = { g: null, m: null };
let BLOB = null;
function blobShadow() {
  if (!BLOB) {
    const c = canvas(64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    BLOB = { g: new THREE.PlaneGeometry(1.1, 1.1), m: new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }) };
    BLOB.g.rotateX(-Math.PI / 2);
  }
  const o = new THREE.Mesh(BLOB.g, BLOB.m); o.userData.shared = true; o.position.y = .025; return o;
}

/* monta o esqueleto: ombro, cotovelo, quadril, joelho e tornozelo */
function createChar(look, team, bare) {
  if (!NADEG.g) { NADEG.g = new THREE.SphereGeometry(.045, 8, 6); NADEG.m = new THREE.MeshLambertMaterial({ color: 0x3d4a2c }) }
  const g = new THREE.Group(), m = bare ? null : charMaterial(look, team), b = {}; g.rotation.order = 'YXZ';
  const fem = (D.CHARACTERS[look.char] || {}).sex === 'f', SW = fem ? .19 : .222, HW = fem ? .108 : .1;
  const body = new THREE.Group(); body.rotation.order = 'YXZ'; g.add(body);
  const hands = Q().detail, bone = (n, parent, x, y, z, nh) => {
    const o = new THREE.Group(); o.position.set(x, y, z); parent.add(o); b[n] = o;
    if (!bare) { const s = new THREE.Mesh(boneGeo(n, look, nh), m); s.castShadow = true; s.userData.shared = true; o.add(s) } return o;
  };
  const hips = bone('hips', body, 0, .96, 0), spine = bone('spine', hips, 0, .06, 0), chest = bone('chest', spine, 0, .16, 0);
  const neck = new THREE.Group(); neck.position.set(0, .28, 0); chest.add(neck); b.neck = neck;      // pescoço: só um pivô, a cabeça gira junto
  bone('head', neck, 0, .04, 0);
  for (const [n, s] of [['R', 1], ['L', -1]]) {
    const ua = bone('ua' + n, chest, s * SW, .24, 0), la = bone('la' + n, ua, 0, -.28, 0, hands); if (hands) bone('hn' + n, la, 0, -.25, 0);
    const th = bone('th' + n, hips, s * HW, -.03, 0), sh = bone('sh' + n, th, 0, -.43, 0); bone('ft' + n, sh, 0, -.43, 0);
  }
  const holder = new THREE.Group(); holder.position.set(.09, .09, -.21); chest.add(holder);
  const blob = bare || Q().dyn ? null : blobShadow(); if (blob) g.add(blob);
  let nd = null; if (!bare) { nd = new THREE.Mesh(NADEG.g, NADEG.m); nd.position.set(0, hands ? -.08 : -.33, -.02); nd.visible = false; nd.userData.shared = true; (b.hnR || b.laR).add(nd) }
  g.userData = { b, body, slot: holder, blob, nade: nd };
  return g;
}

/* troca a arma que o soldado carrega */
function setCharGun(e, key) {
  const slot = e.mesh.userData.slot; if (e.gun) { slot.remove(e.gun); if (e.gunKey !== key) e.swapK = 1 }
  e.gun = makeGun(key, e.skins && e.skins[key]); e.gunKey = key;
  e.gun.traverse(o => { if (o.isMesh) o.castShadow = Q().dyn }); slot.add(e.gun);
}

/* ---------- ANIMAÇÕES ---------- */
const IK = {};
function ikInit() { Object.assign(IK, { DOWN: new THREE.Vector3(0, -1, 0), Y: new THREE.Vector3(0, 1, 0), t: new THREE.Vector3(), p: new THREE.Vector3(), e: new THREE.Vector3(), n: new THREE.Vector3(), f: new THREE.Vector3(), q: new THREE.Quaternion(), gr: new THREE.Vector3(), gl: new THREE.Vector3(), a: new THREE.Vector3() }) }
function solveIK(up, low, a, b, tx, ty, tz, px, py, pz) {
  const dir = IK.t.set(tx, ty, tz).sub(up.position); let d = dir.length() || 1e-4; dir.multiplyScalar(1 / d); d = Math.min(a + b - .002, Math.max(Math.abs(a - b) + .002, d));
  const pole = IK.p.set(px, py, pz); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  const ca = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))), sa = Math.sqrt(1 - ca * ca);
  const elbow = IK.e.copy(dir).multiplyScalar(a * ca).addScaledVector(pole, a * sa);
  up.quaternion.setFromUnitVectors(IK.DOWN, IK.n.copy(elbow).normalize());
  const fore = IK.f.copy(dir).multiplyScalar(d).sub(elbow).normalize().applyQuaternion(IK.q.copy(up.quaternion).invert());
  low.quaternion.setFromUnitVectors(IK.DOWN, fore);
}
const seg01 = (p, a, b) => clamp((p - a) / (b - a), 0, 1);

/* ---------- EMOTES: cada um é uma função do tempo (s desde o início) que devolve a pose desejada ----------
   convenção: rotação x positiva = arquear para trás / olhar para cima; gr/gl = alvo da mão no espaço do tórax;
   fr/fl = deslocamento do pé [x, y, z] (z negativo = à frente); spin/flip/fall/by = movimento do corpo todo */
const EMO = (() => {
  const S = Math.sin, C = Math.cos, PI = Math.PI, TAU = PI * 2, ab = Math.abs, fr = x => x - Math.floor(x);
  const st = (t, a, b) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) };
  const robo = [
    { gr: [.3, .1, -.3], gl: [-.28, -.28, -.02], hd: .5, sp: .3 }, { gr: [.27, .5, -.05], gl: [-.3, .1, -.32], hd: -.5, sp: -.3 },
    { gr: [.5, .12, -.05], gl: [-.5, .12, -.05], hd: 0, sp: 0 }, { gr: [.28, -.28, -.02], gl: [-.3, .5, -.06], hd: .5, sp: .3 }
  ];
  const foot = u => u < .5 ? [0, .02, -.15 + u * .6] : [0, S((u - .5) * 2 * PI) * .08, .15 - (u - .5) * .6];
  return {
    balanco: T => { const s = S(T * 3.4), c = C(T * 3.4); return { hx: s * .09, hy: -.03, sp: [0, s * .3, s * .07], ch: [0, -s * .35, 0], hd: [0, s * .1, s * .14], gr: [.2 + s * .22, -.06, -.14 + c * .1], gl: [-.2 + s * .22, -.06, -.14 - c * .1] } },
    twist: T => { const s = S(T * 7); return { hx: S(T * 3.5) * .04, hy: -.07 + ab(S(T * 3.5)) * .02, sp: [0, s * .55, 0], ch: [0, -s * .25, 0], hd: [0, -s * .3, 0], gr: [.24 + s * .06, -.1, -.22], gl: [-.24 + s * .06, -.1, -.22], fr: [s * .05, 0, 0], fl: [s * .05, 0, 0] } },
    moonwalk: T => { const u = fr(T * 1.3); return { hy: -.02, sp: [.08, 0, 0], hd: [.1, 0, 0], gr: [.3, .52, -.1], gl: [-.26, -.06, -.12], fr: foot(u), fl: foot(fr(u + .5)) } },
    robo: T => { const q = T * 3.2, i = Math.floor(q), f = st(fr(q), 0, .25), A = robo[i % 4], B = robo[(i + 1) % 4], m3 = k => A[k].map((v, j) => mix(v, B[k][j], f));
      return { hy: -.03, sp: [0, mix(A.sp, B.sp, f), 0], hd: [0, mix(A.hd, B.hd, f), 0], gr: m3('gr'), gl: m3('gl'), fr: [.03, 0, 0], fl: [-.03, 0, 0] } },
    giro: T => { const u = clamp(T / 1.5, 0, 1), e = 1 - (1 - u) * (1 - u), j = Math.max(0, S(clamp(T / 1.1, 0, 1) * PI)); return { spin: e * TAU * 2, by: j * .28, hy: -.04, gr: [.5, .12, -.05], gl: [-.5, .12, -.05], fr: [0, j * .3, 0], fl: [0, j * .3, 0] } },
    soco_ar: T => { const pr = Math.max(0, S(T * 9)), pl = Math.max(0, S(T * 9 + PI)); return { hy: -.1, sp: [-.1, (pr - pl) * .25, 0], ch: [0, (pl - pr) * .3, 0], hd: [-.05, 0, 0], gr: [.1 + pr * .1, .2, -.2 - pr * .42], gl: [-.1 - pl * .1, .2, -.2 - pl * .42], fr: [.02, 0, .18], fl: [-.02, 0, -.12] } },
    bracos_alto: T => { const h = ab(S(T * 5.5)); return { hy: h * .06, hd: [.25, 0, 0], ch: [.06, 0, 0], gr: [.28 + S(T * 11) * .04, .66, 0], gl: [-.28 - S(T * 11) * .04, .66, 0], fr: [0, h * .08, 0], fl: [0, h * .08, 0] } },
    salto_vit: T => { const u = fr(T / 1.3), j = clamp(u / .7, 0, 1), air = Math.max(0, S(j * PI)), pre = u < .15 ? S(u / .15 * PI / 2) : 0, land = u > .7 && u < .85 ? S((u - .7) / .15 * PI) : 0;
      return { by: air * .5, hy: -.1 * pre - .12 * land, ch: [.15 * air, 0, 0], hd: [.2 * air, 0, 0], gr: [.3, .2 + air * .45, -.05 - .1 * air], gl: [-.28, -.2 + air * .2, -.05], fr: [0, air * .2, .05 * air], fl: [0, air * .3, -.1 * air] } },
    flex: T => { const s = S(T * 2.2), p = ab(S(T * 4.4)) * .05; return { hy: -.03, ch: [.12, s * .4, 0], sp: [0, -s * .15, 0], hd: [0, -s * .35, s * .08], gr: [.5, .32 + p, 0], gl: [-.5, .32 + p, 0], fr: [.06, 0, 0], fl: [-.06, 0, 0] } },
    aplauso_lento: T => { const k = ab(S(T * 3.1)), g = .02 + k * .11; return { hd: [-.05 + (1 - k) * .08, 0, 0], ch: [.05, 0, 0], gr: [g, .14, -.34], gl: [-g, .14, -.34] } },
    chute_ar: T => { const q = T * 2.6, k = Math.max(0, S(clamp(fr(q) * 1.4, 0, 1) * PI)), R = Math.floor(q) % 2 === 0; const kick = [0, k * .55, -k * .7];
      return { hy: -.02, ch: [.18 * k, 0, 0], sp: [.1 * k, 0, 0], gr: [.45, .1, -.05], gl: [-.45, .1, -.05], fr: R ? kick : [0, 0, 0], fl: R ? [0, 0, 0] : kick } },
    tchau: T => ({ hx: S(T * 3) * .03, hy: -.01 + ab(S(T * 3)) * .02, hd: [0, 0, .12], sp: [0, 0, .05], gr: [.36 + S(T * 10) * .12, .64, -.02], gl: [-.3, -.05, -.02] }),
    reverencia: T => { const b = st(T, 0, .7) * (1 - st(T, 1.8, 2.5)); return { hy: -.08 * b, sp: [-.95 * b, 0, 0], ch: [-.2 * b, 0, 0], hd: [-.1 * b, 0, 0], gr: [.22, -.34 + .1 * b, -.18 * b], gl: [-.22, -.34 + .1 * b, -.18 * b], fr: [0, 0, .05 * b], fl: [0, 0, -.05 * b] } },
    cambalhota: T => { const u = clamp((T - .25) / .8, 0, 1), e = u * u * (3 - 2 * u), air = S(u * PI), pre = st(T, 0, .2) * (1 - st(T, .2, .3)), post = st(T, 1.05, 1.2) * (1 - st(T, 1.2, 1.6));
      return { flip: e * TAU, by: air * .75, hy: -.2 * pre - .14 * post, gr: [.12, -.12, -.28 * air - .02], gl: [-.12, -.12, -.28 * air - .02], fr: [0, air * .55, -air * .3], fl: [0, air * .55, -air * .3] } },
    heroi: T => { const b = S(T * 1.6); return { ch: [.14 + b * .02, 0, 0], sp: [.06, 0, 0], hd: [.15, S(T * .9) * .15, 0], gr: [.3, .62, -.02], gl: [-.3, -.2, -.05], fr: [.1, 0, 0], fl: [-.1, 0, 0] } },
    rei: T => ({ hy: -.01, sp: [.07, 0, 0], ch: [.1, S(T * .9) * .1, 0], hd: [.18, S(T * 1.1) * .45, 0], gr: [-.12, .06, -.3], gl: [.12, .02, -.32], fr: [0, 0, -.08], fl: [0, 0, .08] }),
    cair_duro: T => { const lie = st(T, .35, .85) * (1 - st(T, 2.4, 3.1)), stag = st(T, 0, .35) * (1 - st(T, .35, .5)), o = Math.max(stag, lie), rise = st(T, 2.4, 2.8) * (1 - st(T, 2.8, 3.1));
      return { fall: lie * PI / 2, lieUp: lie * .17, hy: -.05 * stag - .15 * rise, ch: [.25 * stag, 0, 0], hd: [.2 * o, 0, 0], gr: [.3 + .25 * o, mix(-.28, .1, o), -.02], gl: [-.3 - .25 * o, mix(-.28, .1, o), -.02], fr: [0, 0, 0], fl: [0, 0, 0] } },
    galinha: T => { const f = S(T * 15), b = S(T * 7); return { hy: -.2, sp: [-.15, 0, 0], hd: [-.12 + b * .18, 0, 0], gr: [.36, f * .12, -.04], gl: [-.36, -f * .12, -.04], fr: [.04, 0, 0], fl: [-.04, 0, 0] } },
    pensar: T => { const s = S(T * .9); return { hx: s * .03, sp: [-.04, 0, 0], hd: [-.12, s * .4, .18], gr: [.03, .42, -.14], gl: [-.06, .1, -.28], fr: [0, Math.max(0, S(T * 6)) * .03, 0] } },
    kungfu: T => { const q = T * 1.7, i = Math.floor(q) % 3, f = fr(q), crane = st(T, 2.0, 2.35) * (1 - st(T, 3.0, 3.3)), lo = 1 - crane, k = S(f * PI), pr = i === 0 ? k : 0, pl = i === 1 ? k : 0, op = i === 2 ? k : 0;
      return { hy: -.22 * lo, sp: [0, (pr - pl) * .2, 0], ch: [0, (pl - pr) * .25, 0], hd: [0, (pl - pr) * .2, 0],
        gr: [mix(.2, .55, op) + (crane ? mix(0, .1, crane) : 0), mix(.18, .5, crane) + op * .02, -.12 - .45 * pr], gl: [-mix(.2, .55, op) - crane * .1, mix(.18, .5, crane), -.12 - .45 * pl],
        fr: [.2 * lo, crane * .55, -crane * .1], fl: [-.2 * lo, 0, 0] } }
  };
})();
/* instante (s) do emote que melhor o representa, para os ícones */
const EMO_ICON_T = { moonwalk: .5, robo: .3, giro: .35, soco_ar: .14, salto_vit: .45, chute_ar: .3, reverencia: 1.2, cambalhota: .55, cair_duro: 1.4, kungfu: 2.6, balanco: .4, twist: .5, galinha: .08, flex: .7, bracos_alto: .28 };

function animChar(e, dt, far) {
  const u = e.mesh.userData, B = u.b, a = u.a || (u.a = { t: Math.random() * 9, ph: 0, amp: 0, run: 0, cr: 0, air: 0, aim: 0, dead: 0, em: 0, df: 1, dr: 0, pitch: 0, px: e.x, pz: e.z, skip: 0, acc: 0, emk: null, emp: null, emt: 0, yaw: e.yaw, yv: 0, spp: 0, ac: 0, py: e.y, vy: 0, ld: 0, sw: 0, thS: -9, wr: 0 });
  e.mesh.position.set(e.x, e.y, e.z); e.mesh.rotation.y = e.yaw;
  if (u.blob) u.blob.visible = !e.dead;
  /* longe da câmera: o esqueleto é atualizado só a cada 3 quadros */
  a.acc += dt; if (far && (a.skip = (a.skip + 1) % 3)) return; dt = a.acc; a.acc = 0;
  a.t += dt; const k = r => Math.min(1, dt * r), sm = (n, v, r) => a[n] += (v - a[n]) * k(r), idt = 1 / Math.max(dt, .001);
  const dx = e.x - a.px, dz = e.z - a.pz; a.px = e.x; a.pz = e.z; const dl = Math.hypot(dx, dz), sp = e.dead ? 0 : e.speed || 0;
  if (dl > .002 && dl < 1) { const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw); sm('df', (dx * fx + dz * fz) / dl, 10); sm('dr', (dx * -fz + dz * fx) / dl, 10) }
  /* giro do corpo (inclina nas curvas), aceleração (inclina ao acelerar/frear) e velocidade vertical (subida, queda, aterrissagem) */
  let dyaw = e.yaw - a.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw)); a.yaw = e.yaw; sm('yv', clamp(dyaw * idt, -7, 7), 9);
  sm('ac', clamp((sp - a.spp) * idt / 22, -1, 1), 7); a.spp = sp;
  const vy0 = a.vy; sm('vy', clamp((e.y - a.py) * idt, -14, 14), 14); a.py = e.y;
  sm('amp', sp > .4 && !e.airborne ? 1 : 0, 10); sm('run', sp > 5.3 ? 1 : 0, 8); sm('cr', e.crouch ? 1 : 0, 12);
  const air0 = a.air; sm('air', e.airborne ? 1 : 0, 14);
  if (air0 > .5 && a.air < .5 && vy0 < -2.5) a.ld = Math.min(1, -vy0 / 9);
  a.ld *= Math.max(0, 1 - dt * 7);
  sm('aim', e.aim && !e.dead ? 1 : 0, 14); sm('pitch', clamp(e.pitch || 0, -1, 1), 16);
  const emote = !e.dead && e.emote || null; if (emote) { if (emote !== a.emp) { a.emp = emote; a.emt = a.t } a.emk = emote } else a.emp = null; sm('em', emote ? 1 : 0, 6);
  if (e.swapK) { a.sw = 1; e.swapK = 0 } a.sw = Math.max(0, a.sw - dt * 3.4);
  if (e.thrK) { a.thS = a.t; e.thrK = 0 }
  a.dead = clamp(a.dead + (e.dead ? dt * 1.7 : -dt * 8), 0, 1);
  e.shotK = (e.shotK || 0) * Math.max(0, 1 - dt * 16); e.flinch = (e.flinch || 0) * Math.max(0, 1 - dt * 7);
  const { amp, run, cr, air, aim, pitch } = a, die = a.dead * a.dead * (3 - 2 * a.dead), kk = e.shotK, fl = e.flinch;
  const em = a.em, E = em > .01 ? a.emk : null, w = n => E === n ? em : 0;
  const X = E && EMO[E] ? EMO[E](a.t - a.emt) : null, xe = X ? em : 0, xv = n => X && X[n] ? X[n] * xe : 0, xadd = (o, v) => { if (v) { o.rotation.x += v[0] * xe; o.rotation.y += v[1] * xe; o.rotation.z += v[2] * xe } };
  const win = Math.max(w('win'), w('comemorar')), lose = w('lose'), dance = w('danca'), push = w('flexao'), laugh = w('rir'), wave = w('acenar'), salute = w('continencia'), thumb = w('joinha'), clap = w('palmas');
  /* arremesso de granada: preparação (0–.22 s), liberação (.24 s) e conclusão */
  const tt = a.t - a.thS, thr = tt >= 0 && tt < .7 && !e.dead;
  const tA = thr ? st01(tt, 0, .2) * (1 - st01(tt, .2, .32)) : 0, tB = thr ? st01(tt, .2, .32) * (1 - st01(tt, .5, .68)) : 0, tH = thr ? st01(tt, 0, .15) * (1 - st01(tt, .55, .7)) : 0, tS = thr ? st01(tt, .2, .3) : 0, tF = thr ? st01(tt, .3, .6) : 0;
  if (u.nade) u.nade.visible = thr && tt < .25;
  const rise = air * clamp(a.vy / 4, 0, 1), fall = air * clamp(-a.vy / 6, 0, 1), ld = a.ld, turn = clamp(a.yv, -6, 6);
  const stride = mix(.25, .4, run) * mix(1, .7, cr); a.ph += dt * Math.min(15, Math.max(5, sp * Math.PI / (2 * stride))) * (amp > .05 ? 1 : 0);
  const breath = Math.sin(a.t * 1.9), ph = a.ph, hop = win * Math.max(0, Math.sin(a.t * 6)) * .05;
  /* quadril e pernas */
  const hy = .96 - cr * .36 - Math.abs(Math.sin(ph)) * (.022 + .025 * run) * amp + breath * .003 * (1 - amp) - lose * .07 + hop - Math.sin(die * Math.PI) * .22 - dance * Math.abs(Math.sin(a.t * 6)) * .07 - ld * .14 + xv('hy');
  B.hips.position.set(Math.sin(ph) * .016 * amp + dance * Math.sin(a.t * 3) * .1 + xv('hx'), hy, cr * .05 + xv('hz'));
  for (const [n, s] of [['R', 1], ['L', -1]]) {
    const p = ph + (s > 0 ? 0 : Math.PI), sw = Math.sin(p) * stride * amp, lift = Math.max(0, Math.cos(p)) * (.08 + .14 * run) * amp;
    let fx = s * (.115 + cr * .03 + lose * .02 + die * .07 + ld * .03) + a.dr * sw, fy = .082 + lift + hop, fz = -a.df * sw + cr * (s > 0 ? .2 : -.17) + (1 - amp) * (s > 0 ? .04 : -.05) * (1 - push);
    if (air > .01) { fy += air * (s > 0 ? .3 : .17) + rise * .1 - fall * .07; fz += air * (s > 0 ? -.2 : .14) }
    if (X) { const f = s > 0 ? X.fr : X.fl; if (f) { fx += f[0] * xe; fy += f[1] * xe; fz += f[2] * xe } }
    const th = B['th' + n], sh = B['sh' + n];
    solveIK(th, sh, .43, .43, fx - B.hips.position.x, fy - B.hips.position.y, fz - B.hips.position.z, s * .12, 0, -1);
    B['ft' + n].quaternion.copy(th.quaternion).multiply(sh.quaternion).invert();
    B['ft' + n].rotation.x += fall * .14 - air * (s > 0 ? .16 : .1) - lift * .7;        // tornozelo: ponta do pé acompanha o passo/pulo
  }
  /* tronco, pescoço e cabeça acompanham a direção do olhar e das curvas */
  const lean = .04 * amp + .2 * run + .26 * cr + a.ac * .16 * (1 - cr) + ld * .2 + tB * .22 - tA * .06, twist = -.34 * (1 - Math.max(em, die)) + (tA * .7 - tB * .5) * (1 - die), shake = laugh * Math.sin(a.t * 19) * .06;
  const lagY = -turn * .035 * (1 - Math.max(em, die)), headLead = clamp(turn * .045, -.3, .3) * (1 - Math.max(em, die));
  B.spine.rotation.set(pitch * .2 - lean - lose * .26 + fl * .08 + laugh * .16 + shake, Math.sin(ph) * .05 * amp + dance * Math.sin(a.t * 3) * .25 + lagY * .5, Math.sin(ph) * .025 * amp + dance * Math.sin(a.t * 6) * .07 - turn * .012 * amp);
  B.chest.rotation.set(pitch * .35 + breath * .012 + kk * .035 + fl * .2 - lose * .15 + win * .08 + laugh * .12, twist + dance * Math.sin(a.t * 3) * .3 + lagY, fl * .09);
  const hxr = pitch * .4 + lean * .85 - aim * .09 - lose * .3 + win * .2 + fl * .22 - die * .3 + laugh * .3 + shake + rise * .12 - fall * .1 - ld * .15, hyr = -twist * .95 + headLead + lose * Math.sin(a.t * 1.7) * .22 + Math.sin(a.t * .6) * .12 * (1 - amp) * (1 - aim) * (1 - kk) * (1 - em), hzr = -aim * .13 + die * .25 + dance * Math.sin(a.t * 6) * .1;
  B.neck.rotation.set(hxr * .4, hyr * .45, hzr * .4); B.head.rotation.set(hxr * .6, hyr * .55, hzr * .6);
  if (X) { xadd(B.spine, X.sp); xadd(B.chest, X.ch); const nk = X.hd; if (nk) { B.neck.rotation.x += nk[0] * xe * .4; B.neck.rotation.y += nk[1] * xe * .45; B.neck.rotation.z += nk[2] * xe * .4; B.head.rotation.x += nk[0] * xe * .6; B.head.rotation.y += nk[1] * xe * .55; B.head.rotation.z += nk[2] * xe * .6 } }
  /* arma */
  const h = u.slot, gun = e.gun, info = gun && gun.userData, pistol = info && info.len < .5;
  let hx = pistol ? .02 : .09, hyy = pistol ? .2 : .09, hz = pistol ? -.36 : -.21;
  hx = mix(hx, pistol ? .02 : .06, aim); hyy = mix(hyy, pistol ? .38 : .36, aim); hz = mix(hz, pistol ? -.38 : -.24, aim);
  const carry = run * (1 - aim) * (kk > .05 ? 0 : 1);
  let rx = pitch * .45 + lean * (1 - carry) * .95, ry = -twist * (1 - carry * .3), rz = 0;
  hyy -= carry * .04; hz += carry * .02 + kk * .05; rx += kk * .09 - carry * .3; ry += carry * .55; hyy += Math.sin(ph * 2) * .008 * amp + breath * .004;
  const swq = Math.sin(a.sw * Math.PI); hyy -= swq * .22; rx += swq * .55; rz += swq * .2;                                           // troca de arma: abaixa e levanta
  hyy -= tH * .2; hx = mix(hx, .02, tH);
  let rl = 0, p = 0;
  if (e.reload > 0 && gun) { p = clamp(1 - e.reload / D.WEAPONS[e.gunKey].rel, 0, 1); rl = Math.max(0, Math.min(1, p / .15, (1 - p) / .12)); rz += rl * .6; rx += rl * .3; ry += rl * .22; hyy += rl * .04 }
  if (win > 0) { hx = mix(hx, .28, win); hyy = mix(hyy, .5 + Math.sin(a.t * 6) * .05, win); hz = mix(hz, -.14, win); rx = mix(rx, 1.45, win); ry = mix(ry, 0, win) }
  if (lose > 0) { hx = mix(hx, .3, lose); hyy = mix(hyy, -.2, lose); hz = mix(hz, -.08, lose); rx = mix(rx, -1.3, lose); ry = mix(ry, .1, lose) }
  h.position.set(hx, hyy, hz).applyAxisAngle(IK.Y, -twist); h.rotation.set(rx, ry, rz, 'YXZ');
  if (gun) gun.visible = !(E && E !== 'win' && E !== 'lose' && E !== 'comemorar' && em > .35);
  const q = h.quaternion, gr = IK.gr, gl = IK.gl;
  if (info) { gr.fromArray(info.grip).applyQuaternion(q).add(h.position); gl.fromArray(info.fore).applyQuaternion(q).add(h.position) }
  else { gr.set(.27, -.28, -.02); gl.set(-.27, -.28, -.02) }
  if (rl > 0) {
    const mz = IK.n.set(info.grip[0], info.grip[1] - .09, info.grip[2] - .11).applyQuaternion(q).add(h.position), belt = IK.a.set(-.2, -.2, -.14);
    if (e.gunKey === 'm1887') { if (p < .85) { const c = (p * 5) % 1; gl.copy(belt).lerp(mz, clamp(Math.sin(c * Math.PI) * 1.3, 0, 1)) } }
    else if (p < .18) gl.lerp(mz, seg01(p, .03, .18)); else if (p < .45) gl.copy(mz).lerp(belt, seg01(p, .2, .42)); else if (p < .78) gl.copy(belt).lerp(mz, seg01(p, .52, .74)); else gl.lerp(mz, 1 - seg01(p, .82, .95));
  }
  if (gun) {
    const mg = gun.getObjectByName('mag');
    if (mg) { const drop = rl > 0 ? Math.max(0, Math.min(1, (p - .18) / .1, (.76 - p) / .1)) : 0; mg.position.y = mg.userData.home.y - drop * .14; mg.visible = !(rl > 0 && p > .32 && p < .62) }
  }
  const to = (v, t, x, y, z) => { if (t > 0) v.set(mix(v.x, x, t), mix(v.y, y, t), mix(v.z, z, t)) }, T = a.t;
  if (win > 0) to(gl, win, -.3, .42 + Math.max(0, Math.sin(T * 6)) * .16, -.1);
  if (lose > 0) to(gl, lose, -.09, .46, -.15);
  if (wave > 0) { to(gr, wave, .4 + Math.sin(T * 9) * .1, .55, -.1); to(gl, wave, -.27, -.28, -.02) }
  if (salute > 0) { to(gr, salute, .13, .5, -.13); to(gl, salute, -.25, -.3, 0) }
  if (thumb > 0) { to(gr, thumb, .2, .24, -.5); to(gl, thumb, -.27, -.28, -.02) }
  if (clap > 0) { const g = .025 + Math.abs(Math.sin(T * 10)) * .09; to(gr, clap, g, .14, -.36); to(gl, clap, -g, .14, -.36) }
  if (dance > 0) { to(gr, dance, .36, .34 + Math.sin(T * 6) * .24, -.18); to(gl, dance, -.36, .34 - Math.sin(T * 6) * .24, -.18) }
  if (laugh > 0) { to(gr, laugh, .09, -.1, -.2); to(gl, laugh, -.09, -.08, -.2) }
  const up = .5 + .5 * Math.sin(T * 4.2);
  if (push > 0) { const d = -.24 - up * .22; to(gr, push, .28, .2, d); to(gl, push, -.28, .2, d) }
  if (X) { if (X.gr) to(gr, xe, X.gr[0], X.gr[1], X.gr[2]); if (X.gl) to(gl, xe, X.gl[0], X.gl[1], X.gl[2]) }
  if (tH > 0) to(gr, tH, mix(.34, mix(.22, -.05, tF), tS), mix(.5, mix(.34, -.12, tF), tS), mix(.3, mix(-.62, -.4, tF), tS));      // arremesso: mão atrás da cabeça → solta à frente → desce cruzando o corpo
  if (e.dummy) { gr.set(.27, -.28, -.02); gl.set(-.27, -.28, -.02) }
  if (die > 0) {
    gr.set(mix(gr.x, .52, die), mix(gr.y, .3, die), mix(gr.z, .02, die)); gl.set(mix(gl.x, -.5, die), mix(gl.y, .02, die), mix(gl.z, .03, die));
    h.position.set(mix(h.position.x, gr.x, die), mix(h.position.y, gr.y, die), mix(h.position.z, gr.z, die)); h.rotation.z = mix(rz, 1.4, die);
  }
  const elbowOut = 1 - salute * .2;
  solveIK(B.uaR, B.laR, .28, .29, gr.x, gr.y, gr.z, .8 * elbowOut, -1 + salute * .9, .35 - salute * .3); solveIK(B.uaL, B.laL, .28, .29, gl.x, gl.y, gl.z, -.8, -1, .25);
  /* punhos: acompanham o recuo, a recarga, o aceno e o arremesso */
  if (B.hnR) {
    const flick = kk * .6 + rl * .35, wv = Math.sin(T * 11) * (wave * .6 + (E === 'tchau' ? xe * .6 : 0)), idle = Math.sin(T * 1.3) * .04;
    B.hnR.rotation.set(-.18 + flick - aim * .08 + tA * -.5 + tB * .6 + xv('wx'), 0, wv + idle + salute * .3 + thumb * -.4);
    B.hnL.rotation.set(-.16 + rl * .45 + aim * .1, 0, -idle - clap * Math.sin(T * 10) * .15);
  }
  /* queda ao morrer (para trás ou para a frente), flexões e movimentos do corpo todo dos emotes */
  const dir = (e.id && e.id.charCodeAt(e.id.length - 1) & 1) ? 1 : -1, flip = xv('flip'), roll = -turn * .028 * amp * (1 + run * .6) * (1 - Math.max(em, die));
  u.body.rotation.set(dir * die * Math.PI / 2 - push * Math.PI / 2 + xv('fall') + flip, xv('spin'), roll);
  u.body.position.set(0, die * .17 + push * (.24 + up * .2) + xv('by') + xv('lieUp') + (flip ? .96 * (1 - Math.cos(flip)) : 0), push * .75 + (flip ? -.96 * Math.sin(flip) : 0));
}
const st01 = (t, a, b) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) };

/* ícone de um emote: a própria animação rodada num esqueleto sem malha e desenhada como bonequinho (SVG) */
const EICON = new Map();
function emoteIcon(k) {
  let svg = EICON.get(k); if (svg) return svg;
  const g = createChar({ char: 'soldado' }, null, true), e = { id: 'ico', x: 0, y: 0, z: 0, yaw: 0, pitch: 0, speed: 0, dead: false, reload: 0, emote: k, mesh: g, gun: null, w: 'ak47', dummy: false };
  const T = EMO_ICON_T[k] ?? .9, n = Math.max(2, Math.round(T / .05)); animChar(e, .05); g.userData.a.em = 1; for (let i = 1; i < n; i++) animChar(e, .05);
  g.updateMatrixWorld(true);
  const B = g.userData.b, V = new THREE.Vector3(), P = (o, x = 0, y = 0, z = 0) => { V.set(x, y, z); o.localToWorld(V); return [-V.x, -V.y] };
  const hd = P(B.head, 0, .155, 0), nk = P(B.neck), ch = P(B.chest, 0, .2, 0), hp = P(B.hips), pts = [];
  const line = (...p) => pts.push(p.map(q => q.map(v => v.toFixed(3)).join(',')).join(' '));
  line(hp, P(B.spine), ch, nk); line(P(B.uaL), P(B.uaR));
  for (const n_ of ['R', 'L']) { line(P(B['ua' + n_]), P(B['la' + n_]), P(B['la' + n_], 0, -.29, 0)); line(P(B['th' + n_]), P(B['sh' + n_]), P(B['ft' + n_]), P(B['ft' + n_], 0, -.07, -.17)) }
  const all = [hd, nk, ch, hp]; pts.forEach(p => p.split(' ').forEach(q => all.push(q.split(',').map(Number))));
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const [x, y] of all) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  const sz = Math.max(x1 - x0, y1 - y0) + .5, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  svg = `<svg class="eico" viewBox="${(cx - sz / 2).toFixed(3)} ${(cy - sz / 2).toFixed(3)} ${sz.toFixed(3)} ${sz.toFixed(3)}" fill="none" stroke="currentColor" stroke-width="${(sz * .07).toFixed(3)}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pts.map(p => `<polyline points="${p}"/>`).join('')}<circle cx="${hd[0].toFixed(3)}" cy="${hd[1].toFixed(3)}" r="${(sz * .075).toFixed(3)}" fill="currentColor" stroke="none"/></svg>`;
  EICON.set(k, svg); return svg;
}
/* marcador acima da cabeça dos aliados */
const MARK = {};
function teamMark(col) {
  if (!MARK.g) MARK.g = GB.build([GB.lathe([[-.09, .001, .001], [0, .075, .075]], 4)]);
  const m = MARK[col] || (MARK[col] = new THREE.MeshBasicMaterial({ color: col, depthTest: false, transparent: true, opacity: .95 }));
  const o = new THREE.Mesh(MARK.g, m); o.position.y = 2.12; o.renderOrder = 9; o.userData.shared = true; return o;
}
function clearCharCache() { for (const m of SKIN_MATS.values()) { bury(m.map); m.dispose() } SKIN_MATS.clear(); for (const g of BONES.values()) g.dispose(); BONES.clear() }
