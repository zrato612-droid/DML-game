/* DML: CROSSFIRE — catálogo completo: raridades, personagens, cosméticos, skins de armas, emotes, loja com rotação diária,
   incubadora, loja de troca e Sorte Royale. Fonte única: o servidor valida tudo por aqui e o jogo só desenha. */
(function (D) {
'use strict';

/* ---------- as seis raridades oficiais (cores fixas em todo o jogo) ---------- */
D.RAR = [
  { id: 'comum', n: 'COMUM', c: '#f2f2f2', bg: '#2b3036' },
  { id: 'incomum', n: 'INCOMUM', c: '#7dff7a', bg: '#1b3a22' },
  { id: 'raro', n: 'RARO', c: '#3d9bff', bg: '#16304f' },
  { id: 'epico', n: 'ÉPICO', c: '#b25cff', bg: '#34195a' },
  { id: 'lendario', n: 'LENDÁRIO', c: '#ffd32a', bg: '#4d3a08' },
  { id: 'mitico', n: 'MÍTICO', c: '#ff3b3b', bg: '#541212' }
];
D.SRC = { loja: 'Loja diária', royale: 'Sorte Royale', incubadora: 'Incubadora', troca: 'Loja de troca', evento: 'Eventos', rank: 'Patente', nivel: 'Nível' };
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return h >>> 0 };
D.hash = hash;
const hueShift = (hex, deg) => {
  let r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0;
  if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60 }
  h = (h + deg + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2; let o = [0, 0, 0];
  if (h < 60) o = [c, x, 0]; else if (h < 120) o = [x, c, 0]; else if (h < 180) o = [0, c, x]; else if (h < 240) o = [0, x, c]; else if (h < 300) o = [x, 0, c]; else o = [c, 0, x];
  return '#' + o.map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
};

/* ---------- ajuda para registrar itens ---------- */
const CAT = D.CATALOG;
const reg = (id, cat, ref, n, rar, price, src, extra) => { CAT[id] = Object.assign({ id, cat, ref, n, rar }, src ? {} : price || { free: true }, src ? { src } : {}, extra || {}); const it = CAT[id]; it.shop = !it.free && !it.src && rar <= 2; return it };
const $m = n => ({ money: n }), $g = n => ({ gems: n });
/* reclassifica um item que já existia (preço novo, raridade nova) */
const retag = (id, rar, price, src) => { const it = CAT[id]; if (!it) throw new Error('item ' + id); delete it.money; delete it.gems; delete it.free; delete it.src; Object.assign(it, src ? {} : price || { free: true }, src ? { src } : {}, { rar }); it.shop = !it.free && !it.src && rar <= 2 };

/* ---------- armas (sempre à venda: são a base do jogo) ---------- */
const WPRICE = { thompson: [1, 1800], m1887: [1, 2000], famas: [1, 2200], vector: [1, 2800], p90: [2, 3200], xm8: [2, 3600], scar: [2, 4200], groza: [2, 5200], awm: [2, 6500] };
D.WK.forEach(k => { const p = WPRICE[k]; retag('w:' + k, p ? p[0] : 0, p ? $m(p[1]) : null); CAT['w:' + k].always = true });

/* ---------- personagens: corpo, roupa própria e identidade ---------- */
Object.values(D.CHARACTERS).forEach(c => Object.assign(c, { sex: 'm', outfit: 'militar', hs: null }));
D.CHARACTERS.recruta.hs = 'curto'; D.CHARACTERS.ranger.hs = 'curto';
const CH = (id, n, o) => { D.CHARACTERS[id] = Object.assign({ n, skin: '#c8916a', hair: '#2b1a10', face: 'aberto', sex: 'm', outfit: 'militar', hs: 'curto' }, o) };
CH('soldada', 'Soldada', { sex: 'f', skin: '#d49a78', hair: '#3a2214', hs: 'rabo' });
CH('patrulheira', 'Patrulheira', { sex: 'f', skin: '#a8704c', hair: '#150e0a', hs: 'coque' });
CH('capita', 'Capitã', { sex: 'f', skin: '#e0b08c', hair: '#a8482a', hs: 'longo' });
CH('street_m', 'Moletom Urbano', { outfit: 'urbano', skin: '#9a6a48', hair: '#110c08', hs: 'curto', pal: { main: '#3c5a7a', pants: '#232830', armor: '#2b4560', trim: '#e8e3d3', metal: '#1c2026', accent: '#ffb02e', glow: '#ffd37a', cloth2: '#2a3a4e', belt: '#e8e3d3', boot: '#e8e3d3', glove: '#3c5a7a' } });
CH('street_f', 'Moletom Urbana', { outfit: 'urbano', sex: 'f', skin: '#b98862', hair: '#d86aa0', hs: 'rabo', pal: { main: '#7a3a5e', pants: '#2a2a34', armor: '#5e2b48', trim: '#ffe3f0', metal: '#1c2026', accent: '#ff7ac8', glow: '#ffc0e6', cloth2: '#4a2038', belt: '#ffe3f0', boot: '#ffe3f0', glove: '#7a3a5e' } });
CH('moto_m', 'Motoqueiro', { outfit: 'urbano', jacket: true, skin: '#c8916a', hair: '#1a1008', hs: 'curto', pal: { main: '#16171a', pants: '#1c2026', armor: '#22252a', trim: '#e23b2e', metal: '#d8d8dc', accent: '#e23b2e', glow: '#ff9a8a', cloth2: '#0e0f11', belt: '#e23b2e', boot: '#0d0d0f', glove: '#16171a' } });
CH('moto_f', 'Motoqueira', { outfit: 'urbano', jacket: true, sex: 'f', skin: '#d6a27c', hair: '#2a1a10', hs: 'rabo', pal: { main: '#2a1018', pants: '#1c1c22', armor: '#3a1420', trim: '#ff5a7a', metal: '#f0e8ea', accent: '#ff5a7a', glow: '#ffc0cc', cloth2: '#1a0a10', belt: '#ff5a7a', boot: '#0d0d0f', glove: '#2a1018' } });
CH('monge', 'Monge', { outfit: 'oriental', skin: '#c8916a', hair: null, hs: null, pal: { main: '#c9772b', pants: '#8a4a1a', armor: '#a9611f', trim: '#f2d49a', metal: '#7a3b12', accent: '#f2d49a', glow: '#ffe9b8', cloth2: '#6a3a14', belt: '#6a1f14', boot: '#3a2414', glove: '#c9772b' } });
CH('sacerdotisa', 'Sacerdotisa', { outfit: 'oriental', sex: 'f', skin: '#e0b08c', hair: '#14100c', hs: 'longo', pal: { main: '#f2efe6', pants: '#b3202b', armor: '#e2ddd0', trim: '#d4af37', metal: '#b3202b', accent: '#b3202b', glow: '#ffd0d0', cloth2: '#d8d2c2', belt: '#b3202b', boot: '#f2efe6', glove: '#f2efe6' } });
CH('cavaleiro', 'Cavaleiro', { outfit: 'fantasia', skin: '#d6a27c', hair: '#6a4a2a', hs: 'curto', pal: { main: '#1f4ea0', pants: '#2a2f38', armor: '#a9b2bd', trim: '#d4af37', metal: '#c4ccd6', accent: '#d4af37', glow: '#ffe9a0', cloth2: '#17397a', belt: '#5a3a1a', boot: '#4a3220', glove: '#6a7480' } });
CH('arqueira', 'Arqueira Élfica', { outfit: 'fantasia', elf: true, sex: 'f', skin: '#e6c4a4', hair: '#d8d0a8', hs: 'longo', pal: { main: '#2f5a3a', pants: '#4a3a24', armor: '#6b4a2a', trim: '#c9a44a', metal: '#8a6a3a', accent: '#8be28b', glow: '#c8ffc0', cloth2: '#244a30', belt: '#4a3220', boot: '#3a2a18', glove: '#5a4026' } });
CH('viking', 'Viking', { outfit: 'guerreiro', face: 'barba', skin: '#d6a27c', hair: '#a8622a', hs: 'trancas', pal: { main: '#5a3a22', pants: '#3a3026', armor: '#6a7078', trim: '#b8b0a0', metal: '#8a8f96', accent: '#d8c8a0', glow: '#fff0c0', cloth2: '#7a5a3a', belt: '#2a1e14', boot: '#2a1e14', glove: '#3a2a1a' } });
CH('valquiria', 'Valquíria', { outfit: 'guerreiro', wings: true, sex: 'f', skin: '#e0b08c', hair: '#e8d28a', hs: 'trancas', pal: { main: '#2a3f66', pants: '#d9dde3', armor: '#c9ced6', trim: '#d4af37', metal: '#d9dde3', accent: '#d4af37', glow: '#fff0b0', cloth2: '#1d2f50', belt: '#d4af37', boot: '#8a6a3a', glove: '#d9dde3' } });
/* os oito personagens da incubadora: quatro pares, cada um com roupa, rosto e detalhes próprios */
CH('ninja_m', 'Ninja Sombrio', { outfit: 'ninja', face: 'balaclava', skin: '#c8916a', hair: null, hs: null, pal: { main: '#15161d', pants: '#101118', armor: '#262836', trim: '#6a3fa0', metal: '#1d1f2a', accent: '#8a4bff', glow: '#c8a8ff', cloth2: '#2a1c3c', belt: '#7a1d2a', boot: '#0c0c10', glove: '#1a1a20' } });
CH('ninja_f', 'Kunoichi Noturna', { outfit: 'ninja', face: 'balaclava', sex: 'f', skin: '#e0b08c', hair: '#14100c', hs: 'rabo', pal: { main: '#1a0f1c', pants: '#120a14', armor: '#2c1a30', trim: '#ff4b8a', metal: '#221424', accent: '#ff4b8a', glow: '#ffb0cc', cloth2: '#3a1a30', belt: '#d3202f', boot: '#0c0810', glove: '#1a0f1c' } });
CH('oni_m', 'Oni Carmesim', { outfit: 'oni', skin: '#b8342c', hair: '#f2ead8', hs: 'longo', pal: { main: '#2a0b0e', pants: '#1a090b', armor: '#7d1119', trim: '#d4af37', metal: '#e8e2cf', accent: '#ff3a2e', glow: '#ffd37a', cloth2: '#3a0f12', belt: '#d4af37', boot: '#140607', glove: '#2a0d10' } });
CH('oni_f', 'Oni Hime', { outfit: 'oni', sex: 'f', skin: '#4a5ab0', hair: '#f6f0ff', hs: 'longo', pal: { main: '#1c0a24', pants: '#140818', armor: '#a3173a', trim: '#f0c46a', metal: '#efe8d8', accent: '#ff4f9a', glow: '#ffd0e6', cloth2: '#2a0e36', belt: '#f0c46a', boot: '#120616', glove: '#1c0a24' } });
CH('samurai_m', 'Samurai Ronin', { outfit: 'samurai', skin: '#c8916a', hair: '#14100c', hs: 'coque', pal: { main: '#1c2a4a', pants: '#2b3d66', armor: '#8a1f24', trim: '#d4af37', metal: '#3a3a42', accent: '#d4af37', glow: '#ffe9a0', cloth2: '#8a1f24', belt: '#d4af37', boot: '#2a1c14', glove: '#2a1c14' } });
CH('samurai_f', 'Samurai Tomoe', { outfit: 'samurai', sex: 'f', skin: '#e6c4a4', hair: '#14100c', hs: 'coque', pal: { main: '#5a1530', pants: '#f0e6d2', armor: '#2c2f42', trim: '#f2b8d0', metal: '#33364a', accent: '#f2b8d0', glow: '#ffe0ee', cloth2: '#7a1d40', belt: '#f2b8d0', boot: '#2a1c14', glove: '#2a1c14' } });
CH('neon_m', 'Guerreiro Neon', { outfit: 'neon', skin: '#9a6a48', hair: '#22d3ee', hs: 'moicano', pal: { main: '#10141c', pants: '#161c28', armor: '#e8edf2', trim: '#22d3ee', metal: '#d8dde3', accent: '#22d3ee', glow: '#7ffbff', cloth2: '#0b1018', belt: '#22d3ee', boot: '#10141c', glove: '#e8edf2' } });
CH('neon_f', 'Guerreira Neon', { outfit: 'neon', sex: 'f', skin: '#d6a27c', hair: '#ff3df0', hs: 'rabo', pal: { main: '#140c20', pants: '#1c1230', armor: '#f0e8f8', trim: '#ff3df0', metal: '#e8dcf2', accent: '#ff3df0', glow: '#ffa8f8', cloth2: '#0e0818', belt: '#ff3df0', boot: '#140c20', glove: '#f0e8f8' } });

/* preços e raridade dos personagens que já existiam */
retag('ch:soldado', 0); retag('ch:recruta', 0, $m(700)); retag('ch:ranger', 1, $m(2200)); retag('ch:veterano', 2, $m(5200)); retag('ch:sombra', 3, null, 'royale');
reg('ch:soldada', 'personagens', 'soldada', 'Soldada', 0);
reg('ch:patrulheira', 'personagens', 'patrulheira', 'Patrulheira', 1, $m(2200));
reg('ch:capita', 'personagens', 'capita', 'Capitã', 2, $m(5400));
reg('ch:street_m', 'personagens', 'street_m', 'Moletom Urbano', 1, $m(2000)); reg('ch:street_f', 'personagens', 'street_f', 'Moletom Urbana', 1, $m(2000));
reg('ch:moto_m', 'personagens', 'moto_m', 'Motoqueiro', 2, $m(4800)); reg('ch:moto_f', 'personagens', 'moto_f', 'Motoqueira', 2, $m(4800));
reg('ch:monge', 'personagens', 'monge', 'Monge', 2, $m(5000)); reg('ch:sacerdotisa', 'personagens', 'sacerdotisa', 'Sacerdotisa', 2, $m(5000));
reg('ch:cavaleiro', 'personagens', 'cavaleiro', 'Cavaleiro', 2, $m(5200)); reg('ch:arqueira', 'personagens', 'arqueira', 'Arqueira Élfica', 2, $m(5200));
reg('ch:viking', 'personagens', 'viking', 'Viking', 1, $m(2600)); reg('ch:valquiria', 'personagens', 'valquiria', 'Valquíria', 2, $m(5000));
const PAIRS = [['ninja', 3], ['oni', 4], ['samurai', 4], ['neon', 5]];
PAIRS.forEach(([k, r]) => ['m', 'f'].forEach(s => { const id = k + '_' + s; reg('ch:' + id, 'personagens', id, D.CHARACTERS[id].n, r, null, 'incubadora', { inc: true, pair: k }) }));

/* ---------- uniformes, capacetes, mochilas ---------- */
Object.assign(D.UNIFORMS, { deserto: { n: 'Deserto' }, pantano: { n: 'Pântano' }, neve: { n: 'Ártico' }, marinha: { n: 'Marinha' }, cyber: { n: 'Neon Urbano' }, carmesim: { n: 'Carmesim' }, galaxia: { n: 'Galáxia' }, dourado: { n: 'Dourado' } });
Object.assign(D.HELMETS, { boina: { n: 'Boina' }, bone: { n: 'Boné Tático' }, alto: { n: 'Corte Alto' }, moto: { n: 'Integral' }, espartano: { n: 'Crista Espartana' }, cyber: { n: 'Visor Cyber' } });
Object.assign(D.BACKPACKS, { escudo: { n: 'Escudo Redondo' }, katana: { n: 'Katana nas Costas' }, asas: { n: 'Asas Jet' } });
D.MASKS = { nenhuma: { n: 'Sem máscara' }, caveira: { n: 'Caveira' }, bandana: { n: 'Bandana' }, gas: { n: 'Máscara de Gás' }, hoquei: { n: 'Hóquei' }, kitsune: { n: 'Raposa Kitsune' }, menpo: { n: 'Menpō Samurai' }, ciber: { n: 'Respirador Ciber' }, dragao: { n: 'Dragão' } };
D.ACCS = { nenhum: { n: 'Nenhum' }, oculos: { n: 'Óculos Aviador' }, fone: { n: 'Fones de Ouvido' }, tapaolho: { n: 'Tapa-olho' }, cachecol: { n: 'Cachecol' }, capa: { n: 'Capa Curta' }, chifres: { n: 'Chifres' }, ombreira: { n: 'Ombreira Dourada' }, halo: { n: 'Halo' } };
retag('un:padrao', 0); retag('un:floresta', 0, $m(600)); retag('un:digital', 1, $m(1500)); retag('un:urbano', 1, $m(1500)); retag('un:tigre', 2, $m(4200)); retag('un:noturno', 3, null, 'royale');
reg('un:deserto', 'uniformes', 'deserto', 'Deserto', 0, $m(650)); reg('un:pantano', 'uniformes', 'pantano', 'Pântano', 0, $m(650));
reg('un:neve', 'uniformes', 'neve', 'Ártico', 1, $m(1700)); reg('un:marinha', 'uniformes', 'marinha', 'Marinha', 1, $m(1700));
reg('un:cyber', 'uniformes', 'cyber', 'Neon Urbano', 2, $m(4400)); reg('un:carmesim', 'uniformes', 'carmesim', 'Carmesim', 2, $m(4400));
reg('un:galaxia', 'uniformes', 'galaxia', 'Galáxia', 3, null, 'incubadora', { inc: true }); reg('un:dourado', 'uniformes', 'dourado', 'Dourado', 4, null, 'troca', { inc: true });
retag('hm:padrao', 0); retag('hm:leve', 1, $m(1400)); retag('hm:balistico', 2, $m(3400)); retag('hm:pesado', 3, null, 'royale');
reg('hm:boina', 'capacetes', 'boina', 'Boina', 0, $m(600)); reg('hm:bone', 'capacetes', 'bone', 'Boné Tático', 0, $m(600)); reg('hm:alto', 'capacetes', 'alto', 'Corte Alto', 1, $m(1500));
reg('hm:moto', 'capacetes', 'moto', 'Integral', 2, $m(3900)); reg('hm:espartano', 'capacetes', 'espartano', 'Crista Espartana', 3, null, 'incubadora', { inc: true }); reg('hm:cyber', 'capacetes', 'cyber', 'Visor Cyber', 4, null, 'troca', { inc: true });
retag('bp:padrao', 0); retag('bp:compacta', 0, $m(600)); retag('bp:assalto', 1, $m(1700)); retag('bp:radio', 2, $m(4000));
reg('bp:escudo', 'mochilas', 'escudo', 'Escudo Redondo', 1, $m(1800)); reg('bp:katana', 'mochilas', 'katana', 'Katana nas Costas', 2, $m(4300)); reg('bp:asas', 'mochilas', 'asas', 'Asas Jet', 3, null, 'incubadora', { inc: true });
reg('mk:nenhuma', 'mascaras', 'nenhuma', 'Sem máscara', 0);
reg('mk:caveira', 'mascaras', 'caveira', 'Caveira', 0, $m(700)); reg('mk:bandana', 'mascaras', 'bandana', 'Bandana', 0, $m(600));
reg('mk:gas', 'mascaras', 'gas', 'Máscara de Gás', 1, $m(1800)); reg('mk:hoquei', 'mascaras', 'hoquei', 'Hóquei', 1, $m(1900));
reg('mk:kitsune', 'mascaras', 'kitsune', 'Raposa Kitsune', 2, $m(4200)); reg('mk:menpo', 'mascaras', 'menpo', 'Menpō Samurai', 3, null, 'incubadora', { inc: true });
reg('mk:ciber', 'mascaras', 'ciber', 'Respirador Ciber', 4, null, 'troca', { inc: true }); reg('mk:dragao', 'mascaras', 'dragao', 'Dragão', 5, null, 'troca', { inc: true });
reg('ac:nenhum', 'acessorios', 'nenhum', 'Nenhum', 0);
reg('ac:oculos', 'acessorios', 'oculos', 'Óculos Aviador', 0, $m(600)); reg('ac:fone', 'acessorios', 'fone', 'Fones de Ouvido', 0, $m(800));
reg('ac:tapaolho', 'acessorios', 'tapaolho', 'Tapa-olho', 1, $m(1500)); reg('ac:cachecol', 'acessorios', 'cachecol', 'Cachecol', 1, $m(1700));
reg('ac:capa', 'acessorios', 'capa', 'Capa Curta', 2, $m(4500)); reg('ac:chifres', 'acessorios', 'chifres', 'Chifres', 3, null, 'incubadora', { inc: true });
reg('ac:ombreira', 'acessorios', 'ombreira', 'Ombreira Dourada', 3, null, 'incubadora', { inc: true }); reg('ac:halo', 'acessorios', 'halo', 'Halo', 4, null, 'troca', { inc: true });

/* ---------- emojis, cores de nome, emotes ---------- */
retag('ej:mira', 0, $m(400)); retag('ej:caveira', 0, $m(400)); retag('ej:aperto', 0, $m(400)); retag('ej:triste', 0, $m(400)); retag('ej:raiva', 0, $m(400)); retag('ej:foguete', 1, $m(900)); retag('ej:coracao', 1, $m(900)); retag('ej:coroa', 4, null, 'troca');
['joia', 'fogo', 'risada', 'oculos'].forEach(k => retag('ej:' + k, 0));
retag('nc:branco', 0); retag('nc:verde', 0, $m(900)); retag('nc:ciano', 1, $m(1600)); retag('nc:carmim', 1, $m(2200)); retag('nc:ouro', 4, null, 'troca');
const EM = (id, n, kind, rar, price, src) => { D.EMOTES[id] = { n, kind, rar }; reg('em:' + id, 'emotes', id, n, rar, price, src, src === 'incubadora' || src === 'troca' ? { inc: true } : {}) };
['acenar', 'continencia'].forEach(k => { D.EMOTES[k].kind = 'saudação'; D.EMOTES[k].rar = 0 });
Object.assign(D.EMOTES.joinha, { kind: 'gesto', rar: 0 }); Object.assign(D.EMOTES.palmas, { kind: 'comemoração', rar: 0 }); Object.assign(D.EMOTES.danca, { kind: 'dança', rar: 1 });
Object.assign(D.EMOTES.flexao, { kind: 'especial', rar: 1 }); Object.assign(D.EMOTES.comemorar, { kind: 'comemoração', rar: 3 }); Object.assign(D.EMOTES.rir, { kind: 'engraçado', rar: 1 });
retag('em:acenar', 0); retag('em:continencia', 0); retag('em:joinha', 0, $m(500)); retag('em:palmas', 0, $m(700)); retag('em:danca', 1, $m(2400)); retag('em:flexao', 1, $m(1800)); retag('em:rir', 1, $m(1300)); retag('em:comemorar', 3, null, 'royale');
EM('balanco', 'Balanço', 'dança', 0, $m(800)); EM('twist', 'Twist', 'dança', 0, $m(800));
EM('moonwalk', 'Deslizar para Trás', 'dança', 1, $m(2300)); EM('robo', 'Robô', 'dança', 1, $m(2400)); EM('giro', 'Giro no Chão', 'dança', 2, $m(5200));
EM('soco_ar', 'Soco no Ar', 'comemoração', 0, $m(700)); EM('bracos_alto', 'Braços ao Alto', 'comemoração', 0, $m(700)); EM('salto_vit', 'Salto da Vitória', 'comemoração', 1, $m(2000));
EM('flex', 'Mostrar Músculos', 'provocação', 1, $m(1900)); EM('aplauso_lento', 'Aplauso Lento', 'provocação', 0, $m(900)); EM('chute_ar', 'Chute Karatê', 'provocação', 2, $m(4600));
EM('tchau', 'Tchauzinho', 'saudação', 0, $m(500)); EM('reverencia', 'Reverência', 'saudação', 1, $m(1700));
EM('cambalhota', 'Cambalhota', 'especial', 2, $m(5000)); EM('heroi', 'Pose de Herói', 'vitória', 2, $m(4400)); EM('rei', 'Pose de Rei', 'vitória', 3, null, 'incubadora');
EM('cair_duro', 'Cair Duro', 'engraçado', 1, $m(1800)); EM('galinha', 'Galinha', 'engraçado', 2, $m(4300)); EM('pensar', 'Pensativo', 'gesto', 0, $m(600)); EM('kungfu', 'Kung Fu', 'especial', 3, null, 'incubadora');

/* duração (s) de cada emote: os que têm levantar/cair/giro precisam de mais tempo */
Object.assign(D.EMOTES.cair_duro, { dur: 3.4 }); Object.assign(D.EMOTES.kungfu, { dur: 3.4 }); Object.assign(D.EMOTES.robo, { dur: 3.2 }); Object.assign(D.EMOTES.moonwalk, { dur: 3.2 });
Object.assign(D.EMOTES.giro, { dur: 2.2 }); Object.assign(D.EMOTES.cambalhota, { dur: 2.2 }); Object.assign(D.EMOTES.reverencia, { dur: 2.6 });
D.emoteDur = e => (D.EMOTES[e] && D.EMOTES[e].dur) || (e === 'danca' || e === 'flexao' ? 5 : 2.6);

/* ---------- avatares e banners como itens (os antigos continuam liberados por nível/patente) ---------- */
const AVI = (id, n, rar, price, src) => { D.AVATARS[id] = { n, item: 'av:' + id, rar }; reg('av:' + id, 'avatares', id, n, rar, price, src, src ? { inc: true } : {}) };
AVI('v_ninja', 'Ninja', 1, $m(1400)); AVI('v_viking', 'Viking', 1, $m(1500)); AVI('v_cavaleiro', 'Cavaleiro', 1, $m(1500)); AVI('v_samurai', 'Samurai', 2, $m(3800)); AVI('v_kitsune', 'Kitsune', 2, $m(3600));
AVI('v_oni', 'Oni', 3, null, 'incubadora'); AVI('v_neon', 'Neon', 4, null, 'troca'); AVI('v_dragao', 'Dragão', 5, null, 'troca');
const BNI = (id, n, rar, price, src) => { D.BANNERS[id] = { n, item: 'bn:' + id, rar }; reg('bn:' + id, 'banners', id, n, rar, price, src, src ? { inc: true } : {}) };
BNI('n_sakura', 'Sakura', 0, $m(700)); BNI('n_chamas', 'Chamas', 1, $m(1700)); BNI('n_gelo', 'Aurora Gelada', 1, $m(1700)); BNI('n_neon', 'Cidade Neon', 2, $m(3600)); BNI('n_galaxia', 'Galáxia', 3, null, 'incubadora'); BNI('n_dragao', 'Dragão Dourado', 4, null, 'troca');
/* avatares e banners antigos: raridade só para exibir (continuam por nível/patente) */
Object.entries(D.AVATARS).forEach(([k, v]) => { if (v.rar === undefined) v.rar = v.rank !== undefined ? (v.rank >= 8 ? 4 : v.rank >= 5 ? 3 : 2) : (v.lv || 1) >= 30 ? 3 : (v.lv || 1) >= 12 ? 2 : (v.lv || 1) >= 5 ? 1 : 0 });
Object.entries(D.BANNERS).forEach(([k, v]) => { if (v.rar === undefined) v.rar = v.rank !== undefined ? (v.rank >= 8 ? 4 : 2) : (v.lv || 1) >= 20 ? 2 : (v.lv || 1) >= 5 ? 1 : 0 });

/* ---------- skins de armas: 3 antigas + 15 temáticas, todas próprias de cada arma ---------- */
D.NICK = { glock: 'Víbora', deagle: 'Garra', mp40: 'Rajada', ump: 'Lâmina', thompson: 'Trovão', vector: 'Relâmpago', p90: 'Enxame', m1887: 'Martelo', famas: 'Predador', xm8: 'Sentinela', ak47: 'Fúria', m4a1: 'Eclipse', scar: 'Soberano', groza: 'Titã', awm: 'Juízo' };
/* [id, nome, raridade, textura, cores, preço, acabamento (r = aspereza, m = metal, g = brilho próprio), cores variam por arma] */
const THEMES = [
  ['camufl', 'Camuflagem', 0, 'camufl', null, 650, { r: .6, m: .15, g: 0 }],
  ['industrial', 'Industrial', 0, 'industrial', ['#2a2d31', '#f2b705', '#9aa0a6'], 800, { r: .5, m: .55, g: 0 }],
  ['ninja', 'Ninja', 1, 'ninja', ['#101018', '#6b3fa0', '#c7c9d6'], 1800, { r: .45, m: .5, g: 0 }],
  ['fogo', 'Fogo', 1, 'fogo', ['#2a0d05', '#ff5a14', '#ffd23a'], 2000, { r: .4, m: .4, g: .25 }],
  ['gelo', 'Gelo', 1, 'gelo', ['#a9d6ee', '#e8f8ff', '#5aa7d6'], 2100, { r: .2, m: .35, g: 0 }, 30],
  ['samurai', 'Samurai', 2, 'samurai', ['#7a1018', '#b3202b', '#d4af37'], 4400, { r: .3, m: .65, g: 0 }],
  ['energia', 'Energia', 2, 'energia', ['#06121f', '#19d3ff', '#ffffff'], 4800, { r: .3, m: .6, g: .45 }, 40],
  ['sombras', 'Sombras', 2, 'sombras', ['#0c0a12', '#7b3fe4', '#3a2a5c'], 5000, { r: .5, m: .4, g: .3 }],
  ['oni', 'Oni', 3, 'oni', ['#1a0608', '#d3202f', '#e8e2cf'], 0, { r: .35, m: .6, g: .3 }],
  ['dragao', 'Dragão', 3, 'dragao', ['#0e2a1a', '#2fbf6a', '#e5c24a'], 0, { r: .3, m: .7, g: .2 }, 25],
  ['cyber', 'Cyberpunk', 3, 'cyber', ['#0b0716', '#ff2bd6', '#25e6ff'], 0, { r: .3, m: .6, g: .55 }, 20],
  ['cristal', 'Cristal', 4, 'cristal', ['#1a2748', '#8be8ff', '#e6fbff'], 0, { r: .1, m: .5, g: .35 }, 30],
  ['futurista', 'Futurista', 4, 'futurista', ['#e9eef2', '#2e7bff', '#7fe9ff'], 0, { r: .25, m: .7, g: .3 }, 28],
  ['ouro', 'Ouro Real', 4, 'ouroreal', ['#b9871a', '#f6d36a', '#fff6c4'], 0, { r: .28, m: .5, g: .3 }],
  ['mitico', 'Mítico', 5, 'mitico', ['#120304', '#ff1d25', '#ffb02e'], 0, { r: .3, m: .75, g: .7 }]
];
D.SKTHEMES = THEMES.map(t => ({ id: t[0], n: t[1], rar: t[2] }));
const CAMOVAR = [['#b59a6a', '#8a6f45', '#d8c49a'], ['#4a5d3a', '#2c3a22', '#7a8a55'], ['#6c737a', '#3c4248', '#a8b0b8'], ['#d8dde0', '#aab4bb', '#f4f7f8'], ['#2c3a4e', '#1a2332', '#4a6080']];
const FLAG = { ak47: 1, m4a1: 1, awm: 1 };
D.WK.forEach((w, i) => {
  /* as 3 antigas ganham raridade; a exclusiva passa a vir só da Sorte Royale */
  retag('sk:' + w + ':camo', 0, $m(700)); retag('sk:' + w + ':carbono', 1, $m(1900)); retag('sk:' + w + ':exclusiva', 3, null, 'royale');
  D.SKINS[w + ':exclusiva'].rar = 3; D.SKINS[w + ':camo'].rar = 0; D.SKINS[w + ':carbono'].rar = 1;
  for (const [id, n, rar, pattern, cols, price, fin, hue] of THEMES) {
    let colors = cols ? cols.slice() : CAMOVAR[i % 5].slice();
    if (hue) { const d = ((i * 47) % (hue * 2 + 1)) - hue; colors = [colors[0], hueShift(colors[1], d), hueShift(colors[2], d)] }
    const key = w + ':' + id, name = n + ' ' + D.NICK[w];
    D.SKINS[key] = { w, n: name, pattern, colors, rar, theme: id, fin };
    const src = rar <= 2 ? null : FLAG[w] ? 'troca' : 'incubadora';
    reg('sk:' + key, 'skins', key, D.WEAPONS[w].n + ' ' + name, rar, rar <= 2 ? $m(price + (D.WEAPONS[w].price > 2500 ? Math.round(price * .15) : 0)) : null, src, src ? { inc: true, flag: !!FLAG[w] } : {});
  }
});
/* os sorteios têm um "prêmio principal" por roleta: skins míticas de armas-símbolo */
D.SKINS['ak47:mitico'].main = D.SKINS['m4a1:mitico'].main = D.SKINS['awm:mitico'].main = true;

/* ---------- loja principal: só comum, incomum e raro, com rotação a cada 24 h (relógio do servidor) ---------- */
D.FREE = Object.values(CAT).filter(i => i.free).map(i => i.id);
D.SHOPCATS = { ofertas: 'Ofertas', armas: 'Armas', skins: 'Skins de armas', personagens: 'Personagens', uniformes: 'Uniformes', capacetes: 'Capacetes', mascaras: 'Máscaras', mochilas: 'Mochilas', acessorios: 'Acessórios', emotes: 'Emotes', avatares: 'Avatares', banners: 'Banners', cosmeticos: 'Cosméticos' };
const STOCK = [.55, .42, .3];                         // chance de cada item de raridade 0, 1, 2 aparecer no dia
const SKSTOCK = [.34, .22, .14];
const stockCache = new Map();
D.dayKey = now => new Date(now - 3 * 3600e3).toISOString().slice(0, 10);   // virada do dia no horário de Brasília
D.nextRotation = now => (Math.floor((now - 3 * 3600e3) / 86400e3) + 1) * 86400e3 + 3 * 3600e3;
D.stock = day => {
  let s = stockCache.get(day); if (s) return s;
  s = new Set();
  for (const it of Object.values(CAT)) {
    if (!it.shop) continue;
    if (it.always) { s.add(it.id); continue }
    if (hash(day + '|' + it.id) / 4294967296 < (it.cat === 'skins' ? SKSTOCK : STOCK)[it.rar]) s.add(it.id);
  }
  /* garante ao menos 2 skins para cada arma e uma opção em cada categoria */
  for (const w of D.WK) {
    const mine = Object.values(CAT).filter(i => i.shop && i.cat === 'skins' && D.SKINS[i.ref].w === w).sort((a, b) => hash(day + a.id) - hash(day + b.id));
    let have = mine.filter(i => s.has(i.id)).length; for (const i of mine) { if (have >= 2) break; if (!s.has(i.id)) { s.add(i.id); have++ } }
  }
  for (const c of Object.keys(D.SHOPCATS)) {
    if (c === 'ofertas') continue;
    const all = Object.values(CAT).filter(i => i.shop && i.cat === c); if (all.length && !all.some(i => s.has(i.id))) s.add(all.sort((a, b) => hash(day + a.id) - hash(day + b.id))[0].id);
  }
  stockCache.set(day, s); if (stockCache.size > 6) stockCache.delete(stockCache.keys().next().value);
  return s;
};
D.offers = day => {
  const pool = [...D.stock(day)].map(id => CAT[id]).filter(i => i.cat !== 'armas').sort((a, b) => hash(day + '#' + a.id) - hash(day + '#' + b.id)), pct = [20, 25, 30];
  return pool.slice(0, 3).map((it, i) => ({ id: it.id, off: pct[i] }));
};
D.inStock = (id, now) => { const it = CAT[id]; return !!it && it.shop && D.stock(D.dayKey(now)).has(id) };
D.priceOf = (id, now) => {
  const it = CAT[id]; if (!it || it.free || !it.shop && !it.price) return null;
  const o = D.offers(D.dayKey(now)).find(x => x.id === id), cur = it.gems ? 'gems' : 'money', base = it[cur];
  return { cur, base, price: o ? Math.round(base * (100 - o.off) / 100) : base, off: o ? o.off : 0 };
};
/* quanto vale (em ouro) um item repetido: preço de tabela ou, se não é vendido, valor por raridade */
D.worth = id => { const it = CAT[id]; if (!it) return 0; return it.money || (it.gems ? it.gems * 100 : [0, 0, 0, 3500, 9000, 24000][it.rar] || 0) };

/* ---------- visual do personagem: tudo o que o jogo precisa para desenhar alguém ---------- */
D.lookOf = eq => ({ char: eq.char, uniform: eq.uniform, helmet: eq.helmet, backpack: eq.backpack, mask: eq.mask || 'nenhuma', acc: eq.acc || 'nenhum', avatar: eq.avatar, nameColor: eq.nameColor });
D.cleanLook = l => {
  const o = l && typeof l === 'object' ? l : {}, pick = (t, v, d) => typeof v === 'string' && Object.hasOwn(t, v) ? v : d;
  return { char: pick(D.CHARACTERS, o.char, 'soldado'), uniform: pick(D.UNIFORMS, o.uniform, 'padrao'), helmet: pick(D.HELMETS, o.helmet, 'padrao'), backpack: pick(D.BACKPACKS, o.backpack, 'padrao'), mask: pick(D.MASKS, o.mask, 'nenhuma'), acc: pick(D.ACCS, o.acc, 'nenhum'), avatar: pick(D.EMOJIS, o.avatar, 'mira'), nameColor: pick(D.NAMECOLORS, o.nameColor, 'branco') };
};

/* ---------- incubadora: chance por raridade, fragmentos e garantia ---------- */
D.INCUB = {
  cost: 600, ten: 5400, voucher: 'incubadora',
  odds: [46, 28, 14, 8, 3.5, .5],                  // % por raridade (soma 100): o que a tela mostra é exatamente isto
  bonus: [2, 3, 5, 10, 25, 60],                    // fragmentos que cada incubação dá junto com o item
  dupe: [4, 10, 25, 70, 180, 450],                 // item repetido vira fragmentos
  pity: { epic: 20, legend: 80 },                  // sem ÉPICO+ em 20 incubações: a próxima é ÉPICO ou melhor; LENDÁRIO+ em 80
  history: 40
};
D.INCUB.pool = [[], [], [], [], [], []];
Object.values(CAT).forEach(i => { if (i.inc || (i.rar <= 2 && !i.free && ['skins', 'uniformes', 'capacetes', 'mascaras', 'acessorios', 'mochilas', 'emotes', 'avatares', 'banners'].includes(i.cat))) D.INCUB.pool[i.rar].push(i.id) });
/* loja de troca: fragmentos → itens ÉPICO ou melhores */
D.EXCH_COST = [0, 0, 0, 600, 1500, 4000];
D.EXCH = Object.values(CAT).filter(i => i.inc && i.rar >= 3 && (i.cat !== 'skins' || i.flag)).map(i => ({ id: i.id, cost: D.EXCH_COST[i.rar] }));
D.EXCHMAP = Object.fromEntries(D.EXCH.map(x => [x.id, x.cost]));

/* ---------- Sorte Royale: roletas de 8 casas, chances = peso / soma ---------- */
const RS = { g: (n, w) => ({ k: 'gems', n, w }), m: (n, w) => ({ k: 'money', n, w }), v: (wheel, w) => ({ k: 'voucher', wheel, n: 1, w }), i: (id, w) => ({ k: 'item', id, w }), b: (name, items, w) => ({ k: 'bundle', name, items, w }) };
D.ROYALE = {
  order: ['diamante', 'arma', 'ouro'],
  diamante: { n: 'Diamante Royale', cur: 'gems', cost: 60, ten: 600, voucher: 'diamante', luckStep: 2, slots: [RS.b('Pacote Mercenário Cyber', ['ch:sombra', 'un:noturno', 'hm:pesado'], 1.5), RS.g(100, 1.5), RS.i('em:comemorar', 4), RS.g(30, 14), RS.v('arma', 14), RS.m(2000, 16), RS.g(15, 27), RS.m(600, 22)] },
  arma: { n: 'Arma Royale', cur: 'gems', cost: 80, ten: 800, voucher: 'arma', luckStep: 2, slots: [RS.i('sk:ak47:mitico', 1), RS.i('sk:m4a1:exclusiva', 3), RS.i('sk:ak47:exclusiva', 4), RS.i('sk:awm:exclusiva', 3), RS.i('sk:scar:oni', 5), RS.m(1500, 28), RS.g(20, 28), RS.v('ouro', 28)] },
  ouro: { n: 'Ouro Royale', cur: 'money', cost: 300, ten: 3000, voucher: 'ouro', luckStep: 3, slots: [RS.i('ch:ranger', 2), RS.m(1000, 8), RS.m(500, 20), RS.m(200, 30), RS.i('hm:leve', 8), RS.i('bp:compacta', 10), RS.i('em:palmas', 10), RS.g(5, 12)] },
  bonus: 1, history: 50, dailyVouchers: ['ouro', 'incubadora']
};
D.slotRar = s => {
  if (s.k === 'item') return CAT[s.id] ? CAT[s.id].rar : 0;
  if (s.k === 'bundle') return Math.max(...s.items.map(id => CAT[id] ? CAT[id].rar : 0));
  if (s.k === 'gems') return s.n >= 100 ? 4 : s.n >= 30 ? 3 : s.n >= 15 ? 2 : 1;
  if (s.k === 'money') return s.n >= 2000 ? 2 : s.n >= 700 ? 1 : 0;
  return 1;
};
/* chances reais por raridade de uma roleta (mesma conta que o servidor usa no sorteio) */
D.wheelOdds = id => { const w = D.ROYALE[id], tot = w.slots.reduce((a, s) => a + s.w, 0), out = [0, 0, 0, 0, 0, 0]; w.slots.forEach(s => { out[D.slotRar(s)] += s.w / tot * 100 }); return out };

/* ---------- retrato do jogador ---------- */
D.rank5 = 4;                                         // a dificuldade dos bots começa a subir na 5ª patente (índice 4)
})(globalThis.DML = globalThis.DML || {});
