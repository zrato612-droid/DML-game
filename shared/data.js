/* DML: CROSSFIRE — dados do jogo, usados pelo servidor e pelo cliente (fonte única). */
(function (D) {
'use strict';

/* d: dano no tronco · head: multiplicador de cabeça · rate: ms entre tiros · rel: s de recarga
   spr: dispersão (rad) · price: preço na partida CS · unlock: preço no lobby (0 = já liberada)
   rec: [sobe por tiro, lateral, teto, retorno, padrão lateral] · sight: tipo de mira */
const SIGHTS = { dot: 'ponto vermelho', x2: 'mira 2x', x4: 'mira 4x', scope: 'luneta' };
const W = (n, cat, o) => Object.assign({ n, cat, pel: 1, head: 2, sight: 'iron', unlock: 0 }, o);
D.SIGHTS = SIGHTS;
D.WEAPONS = {
  glock:    W('Glock', 'pistol', { d: 24, rate: 130, mag: 17, rel: 1.3, spr: .016, rng: 60, price: 200, len: .30, snd: 320, col: 0x222428, rec: [.012, .003, .045, 11, [.2, -.2, .3, -.3]] }),
  deagle:   W('Desert Eagle', 'pistol', { d: 72, rate: 400, mag: 7, rel: 1.6, spr: .012, rng: 90, price: 700, len: .40, snd: 110, col: 0xa9adb3, rec: [.027, .007, .065, 8, [.4, -.5, .7, -.3]] }),
  mp40:     W('MP40', 'smg', { d: 27, rate: 92, mag: 32, rel: 1.9, spr: .028, rng: 70, price: 1400, len: .72, snd: 240, col: 0x2b2b2d, rec: [.0062, .0036, .05, 11, [0, .5, .7, .3, -.4, -.8, -.5, .2]] }),
  ump:      W('UMP', 'smg', { d: 29, rate: 90, mag: 25, rel: 1.8, spr: .028, rng: 75, price: 1500, len: .70, snd: 260, col: 0x3a3d40, rec: [.0065, .0032, .05, 11, [0, -.4, .4, -.6, .6, -.3, .3, -.8, .8]] }),
  thompson: W('Thompson', 'smg', { d: 31, rate: 88, mag: 30, rel: 2.3, spr: .03, rng: 75, price: 1700, unlock: 900, len: .80, snd: 190, col: 0x3b3b40, rec: [.0085, .0048, .064, 10, [0, -.2, -.5, -.8, -.5, .1, .5, .9, .6]] }),
  vector:   W('Vector', 'smg', { d: 24, rate: 60, mag: 33, rel: 1.8, spr: .027, rng: 65, price: 1900, unlock: 1200, len: .55, snd: 300, col: 0x1f1f22, sight: 'dot', rec: [.005, .0042, .044, 12, [0, .6, -.6, .8, -.8, .4, -.4]] }),
  p90:      W('P90', 'smg', { d: 23, rate: 65, mag: 50, rel: 2.5, spr: .03, rng: 70, price: 2200, unlock: 1400, len: .60, snd: 280, col: 0x33363a, sight: 'dot', rec: [.0046, .0046, .042, 12, [0, -.3, -.7, -.9, -.4, .2, .7, .9, .5, -.1]] }),
  m1887:    W('M1887', 'shotgun', { d: 22, pel: 8, head: 1.5, rate: 900, mag: 5, rel: 2.6, spr: .055, rng: 35, price: 1800, unlock: 1000, len: .95, snd: 70, col: 0x34302c, rec: [.036, .006, .05, 7, [-.5, .5]] }),
  famas:    W('FAMAS', 'rifle', { d: 32, rate: 80, mag: 25, rel: 2.3, spr: .02, rng: 110, price: 2100, unlock: 1100, len: .75, snd: 200, col: 0x46533f, rec: [.0075, .0025, .058, 10, [0, 0, .3, -.3, .4, -.4, .2]] }),
  xm8:      W('XM8', 'rifle', { d: 34, rate: 92, mag: 30, rel: 2.2, spr: .02, rng: 120, price: 2400, unlock: 1300, len: .80, snd: 180, col: 0x6a6f74, sight: 'x2', rec: [.0084, .003, .064, 10, [0, -.2, .3, .6, .4, -.2, -.6, -.4]] }),
  ak47:     W('AK-47', 'rifle', { d: 38, rate: 105, mag: 30, rel: 2.4, spr: .025, rng: 120, price: 2700, len: .95, snd: 150, col: 0x2f3033, rec: [.011, .0045, .085, 9, [0, .1, .2, .5, -.2, -.6, -.9, -.5, .2, .7, 1, .6, 0, -.6]] }),
  m4a1:     W('M4A1', 'rifle', { d: 33, rate: 88, mag: 30, rel: 2.2, spr: .018, rng: 130, price: 2900, len: .90, snd: 200, col: 0x2c2f33, rec: [.0078, .0028, .062, 10, [0, .1, -.2, -.5, -.6, -.2, .3, .6, .7, .3, -.1, -.4]] }),
  scar:     W('SCAR', 'rifle', { d: 37, rate: 108, mag: 30, rel: 2.4, spr: .021, rng: 125, price: 2900, unlock: 1500, len: .92, snd: 170, col: 0x8a7a5a, sight: 'x4', rec: [.0102, .0036, .078, 9, [0, .2, .6, .9, .7, .2, -.3, -.7, -.8, -.4]] }),
  groza:    W('Groza', 'rifle', { d: 41, rate: 112, mag: 30, rel: 2.5, spr: .022, rng: 125, price: 3300, unlock: 1900, len: .85, snd: 150, col: 0x3c352c, rec: [.012, .005, .09, 9, [0, .3, -.2, -.7, -1, -.4, .4, .9, .5, -.3]] }),
  awm:      W('AWM', 'sniper', { d: 175, head: 2, rate: 1500, mag: 5, rel: 3.2, spr: .002, rng: 300, price: 4500, unlock: 2200, len: 1.5, snd: 90, col: 0x3d4a2c, sight: 'scope', pierce: .5, rec: [.042, .004, .048, 6, [.6]] })
};
D.WK = Object.keys(D.WEAPONS);
D.CATS = { pistol: 'Pistolas', smg: 'Submetralhadoras', shotgun: 'Escopetas', rifle: 'Fuzis', sniper: 'Precisão' };
D.SECONDARY = k => D.WEAPONS[k].cat === 'pistol';

D.RULES = {
  hp: 200,
  regenDelay: 6, regenRate: 14,           // s sem dano até começar; HP por segundo
  walk: 4.2, run: 6.6, crouch: 2.1, ads: .6, accel: 45, jump: 8, gravity: 24,
  eye: 1.62, eyeCrouch: 1.12,
  vest: 100, helmet: 100, vestBlock: .35, helmetBlock: .4, legMul: .75
};

/* CS Normal e CS Rank: cada arma tem 350 balas no total (carregador + reserva); nos modos livres a reserva é infinita */
D.CS_AMMO = 350;
D.resFull = k => D.CS_AMMO - D.WEAPONS[k].mag;
D.CS = {
  target: 4, maxRounds: 10,               // melhor de 7: vence quem fizer 4 (rodada empatada é repetida)
  freeze: 12, live: 105, over: 5,
  start: 800, max: 9000, win: 3000, loss: 1400, streak: 500, streakMax: 1500, kill: 300,
  vest: 650, helmet: 350, ammo: 200, nade: 300, nadeMax: 2
};
/* granada de fragmentação: quem manda na partida simula o voo, o quique e a explosão */
D.NADE = { fuse: 1.9, radius: 6, dmg: 105, speed: 14, g: 16, cd: .8, bounce: .42, windup: .24 };

/* ---------- cosméticos ---------- */
D.EMOJIS = { joia: '👍', fogo: '🔥', risada: '😂', oculos: '😎', mira: '🎯', caveira: '💀', aperto: '🤝', triste: '😢', raiva: '😠', coroa: '👑', foguete: '🚀', coracao: '❤️' };
D.CHARACTERS = {
  soldado: { n: 'Soldado', skin: '#c8916a', hair: null, face: 'aberto' },
  ranger: { n: 'Ranger', skin: '#b07a52', hair: '#2b1a10', face: 'barba' },
  veterano: { n: 'Veterano', skin: '#d6a27c', hair: '#9a9a9a', face: 'bigode' },
  sombra: { n: 'Sombra', skin: '#1b1d22', hair: null, face: 'balaclava' },
  recruta: { n: 'Recruta', skin: '#8a5a3e', hair: '#14100c', face: 'aberto' }
};
D.UNIFORMS = { padrao: { n: 'Padrão' }, floresta: { n: 'Floresta' }, digital: { n: 'Digital' }, urbano: { n: 'Urbano' }, tigre: { n: 'Tigre' }, noturno: { n: 'Noturno' } };
D.HELMETS = { padrao: { n: 'Tático' }, balistico: { n: 'Balístico com viseira' }, leve: { n: 'Leve com fones' }, pesado: { n: 'Assalto pesado' } };
D.BACKPACKS = { padrao: { n: 'Patrulha' }, compacta: { n: 'Compacta' }, assalto: { n: 'Assalto' }, radio: { n: 'Rádio operador' } };
D.EMOTES = { acenar: { n: 'Acenar' }, continencia: { n: 'Continência' }, joinha: { n: 'Positivo' }, palmas: { n: 'Palmas' }, danca: { n: 'Dança' }, flexao: { n: 'Flexões' }, comemorar: { n: 'Comemoração' }, rir: { n: 'Gargalhada' } };
D.NAMECOLORS = { branco: { n: 'Branco', c: '#f2eee0' }, verde: { n: 'Verde-oliva', c: '#a4c46a' }, ciano: { n: 'Ciano', c: '#53e0ff' }, ouro: { n: 'Ouro', c: '#ffd45a' }, carmim: { n: 'Carmim', c: '#ff6a8a' } };

/* skins de armas: 3 por arma (camuflagem, temática e exclusiva de gemas). pattern desenha a textura. */
const EXCL = { glock: 'Víbora', deagle: 'Imperador', mp40: 'Ferrugem Rara', ump: 'Circuito', thompson: 'Cassino', vector: 'Pulso', p90: 'Nebulosa', m1887: 'Fênix', famas: 'Tubarão', xm8: 'Glacial', ak47: 'Dragão', m4a1: 'Espectro', scar: 'Faraó', groza: 'Magma', awm: 'Tempestade' };
const EXCL_COL = ['#2fbf6a', '#d8b042', '#b85a2a', '#30d0e0', '#c0243c', '#9a5cff', '#4a6cff', '#ff7a1a', '#3a8ec8', '#bfe8ff', '#e0342a', '#aab4ff', '#e2b84a', '#ff4a12', '#6ad0ff'];
D.SKINS = {};
D.WK.forEach((k, i) => {
  D.SKINS[k + ':camo'] = { w: k, n: ['Deserto', 'Floresta', 'Urbano'][i % 3], pattern: 'camo', colors: [['#b59a6a', '#8a6f45', '#d8c49a'], ['#4a5d3a', '#2c3a22', '#7a8a55'], ['#6c737a', '#3c4248', '#a8b0b8']][i % 3], money: 600 };
  D.SKINS[k + ':carbono'] = { w: k, n: ['Carbono', 'Listras', 'Hexágono'][i % 3], pattern: ['carbon', 'stripes', 'hex'][i % 3], colors: ['#1a1c20', ['#e8542a', '#2aa3ff', '#f0c02b', '#8ae04a', '#e04a9a'][i % 5], '#3a3e46'], money: 1500 };
  D.SKINS[k + ':exclusiva'] = { w: k, n: EXCL[k], pattern: 'flame', colors: ['#14151a', EXCL_COL[i], '#ffffff'], gems: 40 };
});
/* skins liberadas por abates (já existiam no jogo) valem para qualquer arma */
D.KILLSKINS = { ouro: { n: 'Ouro', pattern: 'solid', colors: ['#d4a62a', '#f3d27a', '#8a6a14'], kills: 20 }, militar: { n: 'Camuflado', pattern: 'camo', colors: ['#4a5d3a', '#2f3b25', '#6d7a4c'], kills: 50 }, gelo: { n: 'Gelo', pattern: 'flame', colors: ['#9cc7e0', '#e8f6ff', '#ffffff'], kills: 100 } };

/* catálogo vendido no lobby. id → {cat, ref, money|gems, free} */
D.CATALOG = {};
const item = (id, cat, ref, name, price) => { D.CATALOG[id] = Object.assign({ id, cat, ref, n: name }, price) };
D.WK.forEach(k => { const w = D.WEAPONS[k]; item('w:' + k, 'armas', k, w.n, w.unlock ? { money: w.unlock } : { free: true }) });
for (const [id, s] of Object.entries(D.SKINS)) item('sk:' + id, 'skins', id, D.WEAPONS[s.w].n + ' ' + s.n, s.gems ? { gems: s.gems } : { money: s.money });
const sell = (pre, cat, table, prices) => Object.keys(table).forEach(k => item(pre + k, cat, k, table[k].n, prices[k] || { free: true }));
sell('ch:', 'personagens', D.CHARACTERS, { ranger: { money: 2500 }, veterano: { money: 4000 }, sombra: { gems: 60 }, recruta: { money: 1500 } });
sell('un:', 'uniformes', D.UNIFORMS, { floresta: { money: 900 }, digital: { money: 1400 }, urbano: { money: 1400 }, tigre: { money: 2600 }, noturno: { gems: 30 } });
sell('hm:', 'capacetes', D.HELMETS, { balistico: { money: 1800 }, leve: { money: 1100 }, pesado: { gems: 35 } });
sell('bp:', 'mochilas', D.BACKPACKS, { compacta: { money: 700 }, assalto: { money: 1600 }, radio: { gems: 20 } });
sell('em:', 'emotes', D.EMOTES, { joinha: { money: 500 }, palmas: { money: 700 }, danca: { money: 2200 }, flexao: { money: 1800 }, comemorar: { gems: 25 }, rir: { money: 1200 } });
Object.entries(D.EMOJIS).forEach(([k, e], i) => item('ej:' + k, 'cosmeticos', k, 'Emoji ' + e, i < 4 ? { free: true } : k === 'coroa' ? { gems: 15 } : { money: 300 }));
sell('nc:', 'cosmeticos', D.NAMECOLORS, { verde: { money: 800 }, ciano: { money: 1500 }, ouro: { gems: 45 }, carmim: { money: 2000 } });
/* (loja, ofertas, preços e rotação diária: shared/catalog.js) */

/* ---------- economia permanente ---------- */
/* dinheiro por partida = base (resultado) + abates + assistências + dano + rodadas vividas + bônus de desempenho, escalado pela patente.
   Por isso o valor muda a cada partida (120, 369, 500, 650...). Diamantes são raros: só patentes, missões semanais, eventos e 1 por dia na primeira vitória. */
D.ECON = { startMoney: 800, win: 240, draw: 160, loss: 120, kill: 14, assist: 8, dmgPer: 14, dmgMax: 150, surv: 5, mvp: 45, perf: 60, tier: .02, min: 60, matchMax: 950, dailyMax: 5200, firstWinGems: 1 };
D.MISSIONS = {
  daily: [
    { id: 'jogar3', n: 'Jogue 3 partidas CS', key: 'matches', goal: 3, money: 360 },
    { id: 'abates12', n: 'Elimine 12 inimigos', key: 'kills', goal: 12, money: 420 },
    { id: 'dano2500', n: 'Cause 2.500 de dano', key: 'damage', goal: 2500, money: 420 },
    { id: 'vencer2', n: 'Vença 2 partidas CS', key: 'wins', goal: 2, money: 520 },
    { id: 'assist4', n: 'Faça 4 assistências', key: 'assists', goal: 4, money: 360 },
    { id: 'rodadas8', n: 'Sobreviva a 8 rodadas', key: 'survived', goal: 8, money: 360 }],
  weekly: [
    { id: 'semana_vitorias', n: 'Vença 15 partidas CS na semana', key: 'wins', goal: 15, gems: 8 },
    { id: 'semana_abates', n: 'Elimine 120 inimigos na semana', key: 'kills', goal: 120, gems: 6 }],
  event: { id: 'fds', n: 'Operação Fim de Semana: vença 5 partidas CS entre sexta e domingo', key: 'wins', goal: 5, gems: 5 }
};
D.RANKGEMS = [0, 0, 5, 10, 15, 25, 40, 60, 100];   // uma única vez por patente alcançada

/* ---------- perfil: nível, avatar, banner, apelido ---------- */
D.LEVEL = { max: 100, need: lv => 1000 + 250 * (lv - 1) };                    // XP para sair do nível lv
D.levelOf = xp => { let lv = 1, x = Math.max(0, xp | 0); while (lv < D.LEVEL.max && x >= D.LEVEL.need(lv)) { x -= D.LEVEL.need(lv); lv++ } return { lv, cur: x, need: lv >= D.LEVEL.max ? 0 : D.LEVEL.need(lv) } };
/* lv: nível mínimo · rank: patente mínima (índice em D.RANKS) */
D.AVATARS = { a01: { n: 'Recruta', lv: 1 }, a02: { n: 'Soldado', lv: 1 }, a03: { n: 'Atirador', lv: 1 }, a04: { n: 'Ranger', lv: 3 }, a05: { n: 'Sombra', lv: 5 }, a06: { n: 'Veterano', lv: 8 }, a07: { n: 'Comandante', lv: 12 },
  a08: { n: 'Operações Noturnas', lv: 15 }, a09: { n: 'Diamante', rank: 3 }, a10: { n: 'Ruby', rank: 5 }, a11: { n: 'Lenda', rank: 8 }, a12: { n: 'Fênix', lv: 30 } };
D.BANNERS = { b01: { n: 'Padrão', lv: 1 }, b02: { n: 'Camuflagem verde', lv: 1 }, b03: { n: 'Deserto', lv: 1 }, b04: { n: 'Carbono', lv: 5 }, b05: { n: 'Hangar', lv: 10 }, b06: { n: 'Ouro', rank: 2 }, b07: { n: 'Noturno', lv: 20 }, b08: { n: 'Lenda', rank: 8 } };
D.NAME = { min: 3, max: 14, cooldown: 24 * 3600e3 };
/* devolve o texto do erro, ou '' se o apelido é válido */
D.nameError = raw => {
  const s = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
  if (s.length < D.NAME.min) return `O apelido precisa ter pelo menos ${D.NAME.min} caracteres.`;
  if (s.length > D.NAME.max) return `O apelido pode ter no máximo ${D.NAME.max} caracteres.`;
  if (!/^[\p{L}\p{N} _.\-]+$/u.test(s)) return 'Use só letras, números, espaço, ponto, hífen e sublinhado.';
  if (/^[\d ]+$/.test(s)) return 'O apelido não pode ser só números (isso se confunde com o DML ID).';
  if (/bot\s*$/i.test(s)) return 'Apelidos terminados em BOT são reservados aos bots.';
  return '';
};
D.FRIENDS = { max: 100, pending: 40, expire: 30 * 86400e3 };
D.PARTY = { sizes: [1, 2, 4], invite: 60e3, grace: 25e3 };

/* (Sorte Royale, incubadora e loja de troca: shared/catalog.js) */

/* ---------- CS Rank ---------- */
D.RANKS = [['Bronze', 0, 40, 15, '#c98a52'], ['Prata', 300, 35, 18, '#cfd6dd'], ['Ouro', 700, 32, 20, '#ffd45a'], ['Diamante', 1200, 30, 22, '#8fe3ff'], ['Esmeralda', 1900, 27, 23, '#4ade98'], ['Ruby', 2800, 23, 24, '#ff5570'], ['Mestre', 4000, 21, 25, '#c58bff'], ['Grão-Mestre', 5500, 19, 26, '#ff8a50'], ['Lenda', 7500, 18, 28, '#ffe27a']].map(([n, min, gain, loss, color]) => ({ n, min, gain, loss, color }));
D.tierOf = p => { let i = 0; while (i < D.RANKS.length - 1 && p >= D.RANKS[i + 1].min) i++; return i };
D.rankBar = p => { const i = D.tierOf(p), a = D.RANKS[i], b = D.RANKS[i + 1]; return b ? { i, pct: (p - a.min) / (b.min - a.min) * 100, txt: `${p} PR · faltam ${b.min - p} para ${b.n}` } : { i, pct: 100, txt: `${p} PR · patente máxima` } };
/* habilidade dos bots (0 a 1) conforme a patente */
/* da 1ª à 4ª patente a subida é suave; a partir da 5ª (índice 4) o passo cresce e os comportamentos "elite" (D.botParams.e) começam a valer. A mais alta ainda erra e demora a reagir. */
D.BOTSKILL = [.12, .21, .30, .39, .53, .65, .76, .86, .94];

/* ---------- configurações e HUD que acompanham a conta (valem em qualquer aparelho) ----------
   O servidor só guarda o que está aqui, com limites: nada de texto livre nem de objetos grandes.
   Fora da conta ficam as escolhas do aparelho (endereço do servidor, gráficos, FPS). */
D.CFG = {
  num: { sens: [.05, 3], aim: [0, 1], mus: [0, 1], sfx: [0, 1], vol: [0, 1], joySens: [0, 1], sensAll: [0, 100], sensCam: [0, 100], sensAim: [0, 100], sensRed: [0, 100], sens2x: [0, 100], sens4x: [0, 100], sensSniper: [0, 100], xhStyle: [1, 7], xhSize: [.4, 2.5], xhOp: [.1, 1], uiScale: [.7, 1.4] },
  bool: ['inv', 'fp', 'assist', 'showFps', 'showPing', 'vib', 'notif', 'mute', 'micOn', 'spkOn'],
  enum: { joyMode: ['fixed', 'dynamic'], mini: ['rot', 'fix', 'off'], musMatch: ['off', 'low', 'on'] },
  color: ['xhColor']
};
D.HUD_IDS = ['joy', 'fire', 'aim', 'reload', 'jump', 'crouch', 'sprint', 'swap', 'bag', 'map', 'emote', 'nade', 'mic', 'spk', 'vox'];
const num = (v, a, b) => typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : undefined;
D.cleanCfg = c => {
  const out = { set: {}, hud: { cur: 'A', A: {}, B: {}, C: {} } };
  if (!c || typeof c !== 'object') return out;
  const s = c.set && typeof c.set === 'object' ? c.set : {};
  for (const k in D.CFG.num) { const v = num(s[k], D.CFG.num[k][0], D.CFG.num[k][1]); if (v !== undefined) out.set[k] = v }
  for (const k of D.CFG.bool) if (typeof s[k] === 'boolean') out.set[k] = s[k];
  for (const k in D.CFG.enum) if (D.CFG.enum[k].includes(s[k])) out.set[k] = s[k];
  for (const k of D.CFG.color) if (typeof s[k] === 'string' && /^#[0-9a-fA-F]{6}$/.test(s[k])) out.set[k] = s[k].toLowerCase();
  const h = c.hud && typeof c.hud === 'object' ? c.hud : {};
  if (['A', 'B', 'C'].includes(h.cur)) out.hud.cur = h.cur;
  for (const L of ['A', 'B', 'C']) {
    const src = h[L] && typeof h[L] === 'object' ? h[L] : {};
    for (const id of D.HUD_IDS) {
      const b = src[id]; if (!b || typeof b !== 'object') continue;
      const o = {}, x = num(b.x, 0, 1), y = num(b.y, 0, 1), sz = num(b.s, .4, 2.5), op = num(b.o, .05, 1);
      if (x !== undefined) o.x = x; if (y !== undefined) o.y = y; if (sz !== undefined) o.s = sz; if (op !== undefined) o.o = op; if (typeof b.h === 'boolean') o.h = b.h;
      if (Object.keys(o).length) out.hud[L][id] = o;
    }
  }
  return out;
};
})(globalThis.DML = globalThis.DML || {});
