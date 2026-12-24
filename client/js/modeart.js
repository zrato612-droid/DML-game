/* Imagens do jogo: cenas ilustradas (SVG, vetor, leves) para cada modo e para os conteúdos (loja, sorte royale, incubadora, troca),
   e miniaturas reais dos mapas desenhadas a partir da própria geometria do mapa (as mesmas caixas usadas na colisão).
   Nada aqui é foto/arquivo externo: não pesa na memória e funciona offline. */
'use strict';
const MODEART = (() => {
  const W = 320, H = 180;
  const lg = (id, a, b, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const rg = (id, c, o = 1) => `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  const svg = (id, defs, body) => `<svg class="mart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${defs}</defs>${body}</svg>`;
  /* operador de pé (silhueta com capacete, colete e fuzil); pés em y=0, ~58 de altura; dir=-1 espelha */
  const op = (x, y, s, body, rim, dir = 1, vest = '#0d1319') => `<g transform="translate(${x} ${y}) scale(${s * dir} ${s})"><path d="M-6.5 -24 L-9 0 L-2.5 0 L0 -20 L2.5 0 L9 0 L6.5 -24Z" fill="${body}"/><path d="M-9.5 -46 Q0 -50 9.5 -46 L8.5 -21 L-8.5 -21Z" fill="${body}"/><path d="M-8 -43 Q0 -46 8 -43 L7.2 -27 L-7.2 -27Z" fill="${vest}" opacity=".85"/><circle cx="0" cy="-53" r="6.2" fill="${body}"/><path d="M-7 -54 Q0 -63 7 -54 L7 -51 L-7 -51Z" fill="${vest}"/><rect x="-1.2" y="-52" width="7" height="2.2" fill="${rim}" opacity=".9"/><path d="M3 -41 L22 -37 L21.2 -33.6 L2.4 -37Z" fill="${body}"/><rect x="5" y="-39.5" width="27" height="3.6" rx="1.2" fill="${vest}"/><rect x="26" y="-40.6" width="7" height="1.6" fill="${rim}" opacity=".8"/><path d="M9.5 -46 L8.5 -21" stroke="${rim}" stroke-width="1.2" opacity=".75" fill="none"/></g>`;
  /* estrela de n pontas */
  const star = (cx, cy, r, n, ratio = .45, rot = -90) => { const p = []; for (let i = 0; i < n * 2; i++) { const a = (rot + i * 180 / n) * Math.PI / 180, rr = i % 2 ? r * ratio : r; p.push((cx + Math.cos(a) * rr).toFixed(1) + ',' + (cy + Math.sin(a) * rr).toFixed(1)) } return `<polygon points="${p.join(' ')}"/>` };
  const rays = (cx, cy, n, r, col, o) => { let s = ''; for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n, b = a + Math.PI / n * .55; s += `<path d="M${cx} ${cy} L${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)} L${(cx + Math.cos(b) * r).toFixed(1)} ${(cy + Math.sin(b) * r).toFixed(1)}Z"/>` } return `<g fill="${col}" opacity="${o}">${s}</g>` };
  const skyline = (y, col, seed = 1) => { let s = '', x = -4, k = seed; while (x < W + 10) { k = (k * 9301 + 49297) % 233280; const w = 14 + k % 22, h = 20 + (k >> 3) % 46; s += `<rect x="${x}" y="${y - h}" width="${w}" height="${h + 90}" fill="${col}"/>`; if (k % 3 === 0) s += `<rect x="${x + 3}" y="${y - h + 5}" width="3" height="3" fill="#ffd27a" opacity=".6"/><rect x="${x + 9}" y="${y - h + 12}" width="3" height="3" fill="#ffd27a" opacity=".45"/>`; x += w + 2 } return s };
  const crosshair = (x, y, r, col, o = .9) => `<g fill="none" stroke="${col}" stroke-width="1.6" opacity="${o}"><circle cx="${x}" cy="${y}" r="${r}"/><path d="M${x - r - 7} ${y}H${x - r * .35}M${x + r * .35} ${y}H${x + r + 7}M${x} ${y - r - 7}V${y - r * .35}M${x} ${y + r * .35}V${y + r + 7}"/></g>`;
  const floorGrid = (y, col) => { let s = `<rect x="0" y="${y}" width="${W}" height="${H - y}" fill="${col}"/>`; for (let i = -8; i <= 8; i++) s += `<path d="M${W / 2 + i * 8} ${y} L${W / 2 + i * 46} ${H}" stroke="#ffffff" stroke-opacity=".07"/>`; for (let j = 1; j < 6; j++) s += `<path d="M0 ${y + j * j * 2.8} H${W}" stroke="#ffffff" stroke-opacity=".06"/>`; return s };

  const SCENES = {
    /* CS NORMAL: duas equipes frente a frente no fim da tarde, cidade ao fundo */
    cs: () => svg('cs', lg('csg', '#27456a', '#e08a4a') + rg('csu', '#ffcf7a', .9) + lg('csf', '#232a31', '#0e1318'),
      `<rect width="${W}" height="${H}" fill="url(#csg)"/><circle cx="160" cy="92" r="70" fill="url(#csu)"/>${skyline(112, '#1d2c3d', 3)}${skyline(124, '#142030', 7)}<rect y="118" width="${W}" height="62" fill="url(#csf)"/>` +
      `<path d="M0 150 H${W}" stroke="#ffffff" stroke-opacity=".08"/><path d="M40 118 L-20 180M280 118 L340 180" stroke="#ffffff" stroke-opacity=".06"/>` +
      `<g opacity=".95">${op(52, 160, 1.28, '#2a4568', '#7cc0ff', 1)}${op(100, 150, 1.0, '#31506f', '#7cc0ff', 1)}${op(268, 160, 1.28, '#5a3426', '#ffa070', -1)}${op(222, 150, 1.0, '#684030', '#ffa070', -1)}</g>` +
      `<g stroke="#ffd27a" stroke-width="1.4" opacity=".75"><path d="M135 98 L150 96M170 100 L186 98"/></g><circle cx="136" cy="98" r="3" fill="#ffd27a"/><circle cx="170" cy="100" r="3" fill="#ffd27a"/>` +
      `<text x="160" y="40" text-anchor="middle" font-family="Impact,Arial Black,sans-serif" font-size="30" fill="#fff" opacity=".92" letter-spacing="3" stroke="#0a1018" stroke-width="2" paint-order="stroke">4 <tspan fill="#ffb347">VS</tspan> 4</text>`),
    /* CS RANK: emblema com asas/louros e estrelas, raios dourados */
    csrank: () => svg('csr', lg('csrg', '#3a1608', '#150b10') + rg('csrl', '#ffcf60', .75) + lg('csrs', '#ffe08a', '#c47a12') + lg('csrs2', '#8e2a1c', '#4a120d'),
      `<rect width="${W}" height="${H}" fill="url(#csrg)"/>${rays(160, 98, 18, 260, '#ffb43a', .12)}<circle cx="160" cy="96" r="84" fill="url(#csrl)"/>` +
      `<g fill="none" stroke="#e5a52c" stroke-width="3" opacity=".9"><path d="M104 130 Q76 96 96 56"/><path d="M216 130 Q244 96 224 56"/></g>` +
      [0, 1, 2, 3, 4].map(i => `<path d="M${99 - i * 1.5} ${124 - i * 16} q-14 -4 -16 -14 q12 -2 16 14Z" fill="#e5a52c"/><path d="M${221 + i * 1.5} ${124 - i * 16} q14 -4 16 -14 q-12 -2 -16 14Z" fill="#e5a52c"/>`).join('') +
      `<path d="M160 36 L206 52 V100 Q206 134 160 156 Q114 134 114 100 V52Z" fill="url(#csrs)" stroke="#fff1c0" stroke-width="2.5"/><path d="M160 46 L196 58 V100 Q196 126 160 144 Q124 126 124 100 V58Z" fill="url(#csrs2)"/>` +
      `<g fill="#ffe08a"><path d="M160 66 L186 84 L186 94 L160 76 L134 94 L134 84Z"/><path d="M160 88 L186 106 L186 116 L160 98 L134 116 L134 106Z"/></g><g fill="#fff3c8">${star(160, 128, 9, 5)}</g>` +
      `<g fill="#ffd45a">${star(46, 40, 8, 5)}${star(274, 40, 8, 5)}${star(30, 80, 5, 5)}${star(290, 80, 5, 5)}</g>`),
    /* OFFLINE: robôs de treino com visor, grade de chão, sem sinal */
    offline: () => svg('off', lg('ofg', '#16222c', '#0a1117') + rg('ofv', '#38e1ff', .8),
      `<rect width="${W}" height="${H}" fill="url(#ofg)"/>${floorGrid(116, '#0f1a22')}` +
      [[92, 58, 1], [228, 58, 1], [160, 86, .7]].map(([x, y, s], i) => `<g transform="translate(${x} ${y + 40}) scale(${s})"><ellipse cy="38" rx="30" ry="6" fill="#000" opacity=".4"/><rect x="-26" y="-4" width="52" height="42" rx="8" fill="#2a3946"/><rect x="-34" y="0" width="9" height="30" rx="4" fill="#33465a"/><rect x="25" y="0" width="9" height="30" rx="4" fill="#33465a"/><rect x="-6" y="-14" width="12" height="12" fill="#1d2a35"/><rect x="-24" y="-52" width="48" height="40" rx="10" fill="#3a4d5f"/><rect x="-19" y="-42" width="38" height="16" rx="6" fill="#071218"/><circle cx="-8" cy="-34" r="5" fill="#38e1ff"/><circle cx="8" cy="-34" r="5" fill="#38e1ff"/><circle cx="-8" cy="-34" r="11" fill="url(#ofv)" opacity=".6"/><circle cx="8" cy="-34" r="11" fill="url(#ofv)" opacity=".6"/><path d="M0 -52 V-62" stroke="#6b8499" stroke-width="2"/><circle cy="-64" r="3" fill="#ff5a4a"/><rect x="-12" y="8" width="24" height="9" rx="2" fill="#0d1820"/><text y="16" text-anchor="middle" font-family="Arial Black,sans-serif" font-size="8" fill="#38e1ff">BOT</text></g>`).join('') +
      `<g transform="translate(160 30)" fill="none" stroke="#9fb4c4" stroke-width="3.4" stroke-linecap="round" opacity=".85"><path d="M-14 -3 Q0 -14 14 -3M-8 3 Q0 -3 8 3"/><circle cy="9" r="1.6" fill="#9fb4c4"/><path d="M-17 -14 L17 18" stroke="#ff6a5a"/></g>`),
    /* TREINAMENTO: alvos de campo de tiro com marcas de tiros e retículo */
    train: () => svg('trn', lg('trg', '#3b5a3a', '#1c2a1d') + lg('trs', '#8fb6d8', '#d8e6ea'),
      `<rect width="${W}" height="110" fill="url(#trs)"/><path d="M0 100 Q80 82 160 98 T320 92 V120 H0Z" fill="#35523a"/><rect y="108" width="${W}" height="72" fill="url(#trg)"/><path d="M0 130 H320M0 152 H320" stroke="#fff" stroke-opacity=".12"/>` +
      [[70, 100, .62], [160, 94, .84], [250, 100, .62]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-3" y="10" width="6" height="52" fill="#4a3a2a"/><rect x="-26" y="62" width="52" height="5" fill="#2c231a"/><circle r="38" fill="#f4f4f0"/><circle r="30" fill="#d33a2e"/><circle r="22" fill="#f4f4f0"/><circle r="14" fill="#d33a2e"/><circle r="6" fill="#f4f4f0"/><circle cx="-6" cy="4" r="2.2" fill="#111"/><circle cx="9" cy="-9" r="2.2" fill="#111"/><circle cx="2" cy="-2" r="2.2" fill="#111"/><circle cx="-14" cy="-12" r="2.2" fill="#111"/></g>`).join('') +
      `<g fill="#ffe08a" font-family="Arial Black,sans-serif" font-size="9" text-anchor="middle" opacity=".9"><text x="70" y="168">10 m</text><text x="160" y="168">25 m</text><text x="250" y="168">50 m</text></g>${crosshair(160, 94, 18, '#7dff9a')}`),
    /* SALA PERSONALIZADA: amigos reunidos em volta de uma mesa, porta com cartão de acesso */
    room: () => svg('rom', lg('rmg', '#2c3550', '#10151f') + rg('rml', '#ffd9a0', .8),
      `<rect width="${W}" height="${H}" fill="url(#rmg)"/><rect y="124" width="${W}" height="56" fill="#141a26"/><path d="M0 124 H320" stroke="#ffffff" stroke-opacity=".12"/>` +
      `<circle cx="160" cy="26" r="70" fill="url(#rml)" opacity=".55"/><path d="M148 0 H172 L164 20 H156Z" fill="#59647a"/><ellipse cx="160" cy="152" rx="82" ry="17" fill="#1f2838"/><ellipse cx="160" cy="147" rx="82" ry="17" fill="#2c3a52"/><ellipse cx="160" cy="147" rx="64" ry="12" fill="#34456a"/>` +
      [[88, 118, '#ff8f5a'], [132, 106, '#5ac8ff'], [188, 106, '#ffd05a'], [232, 118, '#9d7bff']].map(([x, y, c]) => `<g transform="translate(${x} ${y})"><path d="M-12 40 Q-12 14 0 14 Q12 14 12 40Z" fill="${c}"/><circle cy="2" r="10" fill="${c}"/><circle cy="2" r="10" fill="#000" opacity=".25"/><circle cx="-3.5" cy="1" r="1.6" fill="#fff"/><circle cx="3.5" cy="1" r="1.6" fill="#fff"/></g>`).join('') +
      `<g transform="translate(262 40)"><rect width="36" height="56" rx="3" fill="#1b2332" stroke="#59647a" stroke-width="2"/><rect x="5" y="7" width="26" height="42" fill="#0f1520"/><circle cx="26" cy="30" r="2.6" fill="#ffd05a"/></g><g fill="#ffd05a" font-family="Arial Black,sans-serif" font-size="9" text-anchor="middle"><text x="280" y="108">SALA</text></g>` +
      `<g transform="translate(40 40)" fill="none" stroke="#ffd05a" stroke-width="3" stroke-linecap="round"><circle r="8"/><path d="M8 0 H30 M22 0 V7 M28 0 V5"/></g>`),
    /* BATTLE ROYALE (em breve): ilha vista de cima, zona se fechando, avião e paraquedas, cadeado */
    br: () => svg('br', lg('brg', '#0f2a44', '#09131f') + rg('brz', '#9a4dff', .35) + lg('bri', '#5e8a4a', '#2d4a2c'),
      `<rect width="${W}" height="${H}" fill="url(#brg)"/><g stroke="#ffffff" stroke-opacity=".05">${[...Array(9)].map((_, i) => `<path d="M0 ${i * 22}H320"/>`).join('')}${[...Array(15)].map((_, i) => `<path d="M${i * 22} 0V180"/>`).join('')}</g>` +
      `<path d="M54 98 Q50 56 100 46 Q130 26 168 38 Q226 28 252 68 Q276 104 238 136 Q206 164 150 152 Q96 168 66 134 Q50 118 54 98Z" fill="url(#bri)" stroke="#a9d58a" stroke-width="2"/>` +
      `<path d="M96 78 Q122 66 140 84 Q120 100 98 96Z M182 70 Q214 66 224 92 Q204 108 182 96Z M120 120 Q150 110 176 124 Q160 142 128 138Z" fill="#3b5e35"/><path d="M60 110 Q150 70 250 96" stroke="#6ea0d6" stroke-width="3" fill="none" opacity=".8"/>` +
      `<circle cx="160" cy="96" r="84" fill="none" stroke="#b56bff" stroke-width="3" stroke-dasharray="6 5"/><path d="M0 0 H320 V180 H0Z M160 96 m-84 0 a84 84 0 1 0 168 0 a84 84 0 1 0 -168 0Z" fill="#7a2cd6" opacity=".28" fill-rule="evenodd"/><circle cx="160" cy="96" r="44" fill="none" stroke="#ffffff" stroke-width="1.6" opacity=".8"/>` +
      `<g transform="translate(262 28) rotate(18)" fill="#dfe8ee"><path d="M-22 0 L10 -4 L24 0 L10 4Z"/><path d="M-4 -14 L6 -3 L-2 -3Z M-4 14 L6 3 L-2 3Z"/><path d="M-22 0 L-28 -5 L-24 0 L-28 5Z"/></g>` +
      [[214, 56, '#ff6b5a'], [104, 66, '#ffd45a'], [200, 124, '#5ac8ff']].map(([x, y, c]) => `<g transform="translate(${x} ${y}) scale(.8)"><path d="M-14 0 Q-14 -18 0 -18 Q14 -18 14 0Z" fill="${c}"/><path d="M-14 0 L0 20 L14 0" stroke="#fff" stroke-opacity=".7" fill="none"/><rect x="-3" y="18" width="6" height="8" fill="#223"/></g>`).join('')),

    /* conteúdos */
    shop: () => svg('shp', lg('shg', '#143b3a', '#0a1a1c') + rg('shl', '#6bffd0', .5),
      `<rect width="${W}" height="${H}" fill="url(#shg)"/><circle cx="160" cy="90" r="90" fill="url(#shl)"/>` +
      [[60, 70, '#ffffff', '#cfd8de'], [128, 52, '#7be0a0', '#2f7a50'], [200, 52, '#5aa8ff', '#1f4f9a'], [262, 70, '#ffffff', '#cfd8de']].map(([x, y, a, b], i) => `<g transform="translate(${x} ${y})"><rect x="-30" y="0" width="60" height="78" rx="6" fill="#0e1b1f" stroke="${a}" stroke-width="2.4"/><rect x="-24" y="6" width="48" height="46" rx="4" fill="${b}" opacity=".35"/><path d="M-14 46 Q-14 20 0 20 Q14 20 14 46Z" fill="${a}" opacity=".9"/><circle cy="14" r="8" fill="${a}" opacity=".9"/><rect x="-22" y="58" width="44" height="12" rx="3" fill="${a}" opacity=".9"/><circle cx="-15" cy="64" r="3" fill="#0e1b1f"/></g>`).join('') +
      `<g transform="translate(160 150)"><circle r="16" fill="#e5a52c" stroke="#fff1c0" stroke-width="2.4"/><circle r="10" fill="none" stroke="#9a6a10" stroke-width="2"/><text y="4.5" text-anchor="middle" font-family="Arial Black,sans-serif" font-size="13" fill="#7a4e08">$</text></g>`),
    royale: () => svg('roy', lg('ryg', '#34104f', '#120620') + rg('ryl', '#ff7ae6', .5),
      `<rect width="${W}" height="${H}" fill="url(#ryg)"/>${rays(160, 96, 20, 240, '#ff9af0', .1)}<circle cx="160" cy="96" r="84" fill="url(#ryl)"/>` +
      `<g transform="translate(160 96)"><circle r="68" fill="#1b0b2c" stroke="#ffd45a" stroke-width="4"/>${[...Array(8)].map((_, i) => { const a = i * Math.PI / 4, b = a + Math.PI / 4, c = ['#ffffff', '#7be0a0', '#5aa8ff', '#b56bff', '#ffd45a', '#ff4a4a', '#5aa8ff', '#7be0a0'][i]; return `<path d="M0 0 L${(Math.cos(a) * 64).toFixed(1)} ${(Math.sin(a) * 64).toFixed(1)} A64 64 0 0 1 ${(Math.cos(b) * 64).toFixed(1)} ${(Math.sin(b) * 64).toFixed(1)}Z" fill="${c}" opacity=".78" stroke="#1b0b2c" stroke-width="2"/>` }).join('')}<circle r="16" fill="#ffd45a" stroke="#fff4c8" stroke-width="3"/><g fill="#7a4e08">${star(0, 0, 9, 5)}</g></g><path d="M160 20 L150 40 H170Z" fill="#ff4a4a" stroke="#fff" stroke-width="2"/>` +
      `<g fill="#ffe9a8">${star(40, 40, 6, 4, .3)}${star(280, 50, 7, 4, .3)}${star(52, 150, 5, 4, .3)}${star(270, 144, 6, 4, .3)}</g>`),
    incub: () => svg('inc', lg('icg', '#0f2e4a', '#07121d') + rg('icl', '#6fe3ff', .6),
      `<rect width="${W}" height="${H}" fill="url(#icg)"/><circle cx="160" cy="92" r="86" fill="url(#icl)"/>` +
      `<g transform="translate(160 96)"><ellipse cy="64" rx="56" ry="10" fill="#000" opacity=".4"/><path d="M-44 60 V-8 Q-44 -64 0 -64 Q44 -64 44 -8 V60Z" fill="#9fe8ff" opacity=".22" stroke="#9fe8ff" stroke-width="3"/><path d="M-30 60 V-4 Q-30 -48 0 -50" stroke="#fff" stroke-opacity=".5" stroke-width="3" fill="none"/>` +
      `<ellipse cy="14" rx="23" ry="30" fill="#f6f1de"/><path d="M-20 4 L-8 -2 L0 8 L9 -3 L21 6" stroke="#6b5a3a" stroke-width="2.4" fill="none"/><path d="M-22 16 H22" stroke="#d9cfae" stroke-width="2" opacity=".6"/><ellipse cx="-8" cy="2" rx="5" ry="9" fill="#fff" opacity=".5"/><rect x="-50" y="56" width="100" height="14" rx="4" fill="#1d4a6a" stroke="#6fe3ff" stroke-width="2"/><circle cx="-34" cy="63" r="3" fill="#6fe3ff"/><circle cx="-24" cy="63" r="3" fill="#7be0a0"/></g>` +
      `<g fill="#bff3ff">${star(48, 54, 6, 4, .3)}${star(272, 44, 7, 4, .3)}${star(268, 138, 5, 4, .3)}${star(52, 140, 6, 4, .3)}</g>`),
    exchange: () => svg('exc', lg('exg', '#33220c', '#150d05') + rg('exl', '#ffc24a', .55),
      `<rect width="${W}" height="${H}" fill="url(#exg)"/><circle cx="160" cy="92" r="88" fill="url(#exl)"/>` +
      `<g transform="translate(160 96)"><g fill="none" stroke="#ffd45a" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><path d="M-52 -10 H30 M12 -30 L32 -10 L12 10"/><path d="M52 24 H-30 M-12 4 L-32 24 L-12 44"/></g></g>` +
      [[52, 140], [86, 150], [236, 148], [270, 138]].map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 25 - 30})"><path d="M0 -14 L12 0 L0 14 L-12 0Z" fill="${['#7be0a0', '#5aa8ff', '#b56bff', '#ff6b5a'][i]}" stroke="#fff" stroke-opacity=".7" stroke-width="1.6"/><path d="M0 -14 L0 14M-12 0 H12" stroke="#fff" stroke-opacity=".4"/></g>`).join('') + `<g fill="#ffe9a8">${star(46, 40, 6, 4, .3)}${star(282, 44, 7, 4, .3)}</g>`)
  };
  const cache = {};
  const scene = id => (cache[id] || (cache[id] = SCENES[id] ? SCENES[id]() : ''));

  /* ---------- miniatura real do mapa: vista aérea feita com as mesmas caixas da colisão ---------- */
  const thumbs = {};
  const tint = (hex, k) => { const n = parseInt((hex || '#888888').slice(1), 16), c = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * k))); return `rgb(${c(16)},${c(8)},${c(0)})` };
  function mapThumb(id, w = 320, h = 180) {
    const key = id + w; if (thumbs[key]) return thumbs[key];
    const m = D.MAPS[id]; if (!m) return '';
    const R = 2, cv = document.createElement('canvas'); cv.width = w * R; cv.height = h * R; const g = cv.getContext('2d'); g.scale(R, R);
    const S = m.size || 64, zk = .62;
    const sc = Math.min(w * .86 / S, h * .86 / (S * zk + 6)), cx = w / 2, cy = h * .56;
    const P = (x, z, y = 0) => [cx + x * sc, cy + z * sc * zk - y * sc * .55];
    const ground = m.fl || '#666';
    const bg = g.createRadialGradient(cx, h * .5, 10, cx, h * .5, h * 1.1); bg.addColorStop(0, tint(ground, .55)); bg.addColorStop(1, tint(ground, .18)); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    /* chão (com sombra de "maquete") */
    const q = [[-S / 2, -S / 2], [S / 2, -S / 2], [S / 2, S / 2], [-S / 2, S / 2]].map(([x, z]) => P(x, z));
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 14; g.shadowOffsetY = 6;
    g.beginPath(); q.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = ground; g.fill(); g.restore();
    const fl = g.createLinearGradient(0, q[0][1], 0, q[2][1]); fl.addColorStop(0, 'rgba(255,255,255,.10)'); fl.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = fl; g.beginPath(); q.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill();
    g.lineWidth = 1.2; g.strokeStyle = 'rgba(0,0,0,.5)'; g.stroke();
    /* estradas do mapa grande e das cidades */
    if (m.road) { g.fillStyle = 'rgba(36,36,40,.6)'; const a = P(-S / 2, -S * .035), b = P(S / 2, S * .035); g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); const c1 = P(-S * .035, -S / 2), c2 = P(S * .035, S / 2); g.fillRect(c1[0], c1[1], c2[0] - c1[0], c2[1] - c1[1]) }
    /* bases CS */
    if (m.cs && D.baseOf) { const b = D.baseOf(id); for (const sg of [-1, 1]) { const a = P(-b.w / 2, sg * b.z - b.d / 2), c = P(b.w / 2, sg * b.z + b.d / 2); g.fillStyle = sg < 0 ? 'rgba(77,163,255,.5)' : 'rgba(255,122,69,.5)'; g.fillRect(a[0], a[1], c[0] - a[0], c[1] - a[1]); g.strokeStyle = sg < 0 ? '#4da3ff' : '#ff7a45'; g.lineWidth = 1.2; g.strokeRect(a[0], a[1], c[0] - a[0], c[1] - a[1]) } }
    /* caixas de trás para a frente: face da frente, lateral e topo */
    const boxes = (m.all || []).slice().sort((a, b) => a[1] - b[1]);
    for (const b of boxes) {
      const [x, z, bw, bd, bh, col, type] = b, y0 = b[7] || 0;
      if (type === 'T') { const [tx, ty] = P(x, z, 4.5); g.fillStyle = 'rgba(28,78,34,.95)'; g.beginPath(); g.arc(tx, ty, Math.max(1.6, 3 * sc), 0, 6.3); g.fill(); g.fillStyle = 'rgba(80,140,70,.55)'; g.beginPath(); g.arc(tx - .5, ty - .8, Math.max(1, 1.8 * sc), 0, 6.3); g.fill(); continue }
      const x0 = x - bw / 2, x1 = x + bw / 2, z0 = z - bd / 2, z1 = z + bd / 2, top = y0 + bh;
      const f0 = P(x0, z1, y0), f1 = P(x1, z1, y0), t0 = P(x0, z1, top), t1 = P(x1, z1, top), u0 = P(x0, z0, top), u1 = P(x1, z0, top), s1 = P(x1, z0, y0);
      g.fillStyle = tint(col, .6); g.beginPath(); g.moveTo(f0[0], f0[1]); g.lineTo(f1[0], f1[1]); g.lineTo(t1[0], t1[1]); g.lineTo(t0[0], t0[1]); g.closePath(); g.fill();
      g.fillStyle = tint(col, .42); g.beginPath(); g.moveTo(f1[0], f1[1]); g.lineTo(s1[0], s1[1]); g.lineTo(u1[0], u1[1]); g.lineTo(t1[0], t1[1]); g.closePath(); g.fill();
      g.fillStyle = tint(col, 1.18); g.beginPath(); g.moveTo(t0[0], t0[1]); g.lineTo(t1[0], t1[1]); g.lineTo(u1[0], u1[1]); g.lineTo(u0[0], u0[1]); g.closePath(); g.fill();
      if (sc * Math.min(bw, bd) > 3) { g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = .6; g.stroke() }
    }
    const vg = g.createRadialGradient(cx, h / 2, h * .35, cx, h / 2, h * .95); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
    return thumbs[key] = cv.toDataURL('image/png');
  }
  const mapImg = (id, alt = '') => `<img class="mapimg" alt="${esc(alt)}" src="${mapThumb(id)}" width="320" height="180" draggable="false">`;

  return { scene, mapThumb, mapImg, ids: () => Object.keys(SCENES) };
})();
