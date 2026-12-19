/* Arte procedural da conta: avatares, banners e ícones da roleta. Tudo em SVG/CSS, sem imagens externas. */
'use strict';

const Art = (() => {
  /* paleta de cada avatar: fundo, capacete, viseira, detalhe, pele, tipo de cabeça */
  const AV = {
    a01: ['#27343c', '#3c4a3a', '#1c2226', '#8fa86a', '#d9a982', 0], a02: ['#223039', '#2f3a40', '#10161a', '#6ec3ff', '#c99872', 1], a03: ['#2c2a1f', '#5a5240', '#1b1812', '#f3a712', '#d9b08a', 2],
    a04: ['#1f3524', '#2f5a35', '#122416', '#9be28b', '#b98a63', 3], a05: ['#1a1a24', '#23232f', '#0a0a10', '#8a7bff', '#c4977a', 4], a06: ['#3a2a1a', '#6b4a28', '#201408', '#ffd36a', '#d1a07a', 5],
    a07: ['#2a1f33', '#4a2f5e', '#16101c', '#ff8bd6', '#c8967a', 6], a08: ['#0f2a24', '#1d4a3d', '#07140f', '#4ade98', '#b88f6c', 7], a09: ['#12303f', '#2c6a8a', '#081a24', '#8fe3ff', '#d4a784', 1],
    a10: ['#3a1220', '#7a1f38', '#1e0710', '#ff5570', '#c9936f', 5], a11: ['#3a3010', '#8a7020', '#201a06', '#ffe27a', '#d6a97f', 6], a12: ['#3a1a08', '#b0481a', '#1e0c04', '#ffb347', '#d8ad86', 7]
  };
  const BN = {
    b01: ['#1c2630', '#2c3a47', 0], b02: ['#2d3a22', '#52663a', 1], b03: ['#6b5a3a', '#a58d5c', 1], b04: ['#0e1114', '#2a3036', 2], b05: ['#2a3338', '#46545c', 3],
    b06: ['#5a3d08', '#f3a712', 2], b07: ['#080b1c', '#2a2a6a', 4], b08: ['#3a2b06', '#ffe27a', 4]
  };
  const hex = (c, n) => c; // placeholder para clareza
  function head(t, c) {
    const [, helm, vis, acc, skin] = c;
    const face = `<ellipse cx="32" cy="31" rx="11" ry="13" fill="${skin}"/>`;
    const goggles = `<rect x="20" y="27" width="24" height="7" rx="3" fill="${vis}" stroke="${acc}" stroke-width="1"/><rect x="22" y="28.5" width="8" height="3.5" rx="1.5" fill="${acc}" opacity=".55"/><rect x="34" y="28.5" width="8" height="3.5" rx="1.5" fill="${acc}" opacity=".55"/>`;
    const dome = `<path d="M18 30C18 14 46 14 46 30L46 26C46 12 18 12 18 26Z" fill="${helm}"/><path d="M17 29C16 12 48 12 47 29L44 28C44 17 20 17 20 28Z" fill="${helm}" stroke="${acc}" stroke-width=".8"/>`;
    const mouth = `<path d="M27 40q5 2.5 10 0" stroke="#0007" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
    switch (t) {
      case 0: return face + `<path d="M19 26C19 13 45 13 45 26Z" fill="${helm}"/><rect x="17" y="25" width="30" height="3.2" rx="1.5" fill="${helm}"/>` + mouth;                            // boné
      case 1: return face + dome + goggles + mouth;                                                                                                                                // capacete + óculos
      case 2: return face + `<path d="M15 26C17 11 47 11 49 26Z" fill="${helm}"/><circle cx="32" cy="12.5" r="2.5" fill="${acc}"/>` + `<rect x="21" y="28" width="22" height="4" rx="2" fill="${vis}"/>` + mouth;       // boina
      case 3: return `<path d="M17 34C14 12 50 12 47 34L47 46L17 46Z" fill="${helm}"/>` + `<ellipse cx="32" cy="32" rx="9" ry="8" fill="${skin}"/>` + `<rect x="23" y="28" width="18" height="4" rx="2" fill="${vis}"/><path d="M23 38h18v8H23z" fill="${helm}"/>`; // balaclava
      case 4: return face + dome + `<rect x="19" y="27" width="26" height="6" rx="3" fill="${vis}"/><circle cx="27" cy="30" r="2" fill="${acc}"/><circle cx="37" cy="30" r="2" fill="${acc}"/>` + `<path d="M23 38h18v7H23z" fill="${helm}"/>`; // máscara tática
      case 5: return face + dome + `<path d="M44 30q6 0 6 8" stroke="${acc}" stroke-width="1.6" fill="none"/><circle cx="50" cy="39" r="2" fill="${acc}"/>` + goggles + mouth;                              // fone de comando
      case 6: return face + dome + `<rect x="19" y="26" width="26" height="8" rx="2" fill="${vis}"/><rect x="21" y="28" width="9" height="4" fill="${acc}"/><rect x="34" y="28" width="9" height="4" fill="${acc}"/><rect x="29" y="14" width="6" height="5" fill="${acc}"/>` + mouth;  // visão noturna
      default: return face + dome + goggles + `<path d="M21 13l4-7 7 5 7-5 4 7z" fill="${acc}"/>` + mouth;                                                                        // coroa/penacho
    }
  }
  let uidN = 0;
  /* avatar quadrado em SVG */
  function avatar(id, size = 56) {
    const c = AV[id] || AV.a02, u = 'av' + uidN++;
    return `<svg class="avsvg" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="${esc((D.AVATARS[id] || {}).n || 'Avatar')}"><defs><linearGradient id="${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="#0b1015"/></linearGradient></defs><rect width="64" height="64" fill="url(#${u})"/><path d="M0 64L64 0v14L14 64z" fill="${c[3]}" opacity=".08"/><path d="M6 64C8 50 20 46 32 46s24 4 26 18z" fill="${c[1]}" stroke="#0006"/><path d="M24 46l8 10 8-10" fill="none" stroke="${c[3]}" stroke-width="1.4" opacity=".8"/><rect x="28" y="40" width="8" height="8" fill="${c[4]}"/>${head(c[5], c)}</svg>`;
  }
  /* fundo de banner como CSS */
  function banner(id) {
    const [a, b, t] = BN[id] || BN.b01;
    const pat = [
      `linear-gradient(115deg,${a},${b})`,
      `radial-gradient(circle at 20% 30%,${b} 0 14%,transparent 15%),radial-gradient(circle at 70% 60%,${b} 0 18%,transparent 19%),radial-gradient(circle at 45% 85%,${a} 0 16%,transparent 17%),${a}`,
      `linear-gradient(135deg,transparent 40%,${b}55 41% 44%,transparent 45%),linear-gradient(115deg,${a},${b})`,
      `repeating-linear-gradient(45deg,${b}33 0 6px,transparent 6px 12px),linear-gradient(115deg,${a},${b})`,
      `radial-gradient(ellipse at 80% 20%,${b}aa,transparent 55%),radial-gradient(ellipse at 10% 90%,${b}55,transparent 50%),${a}`
    ];
    return pat[t] || pat[0];
  }
  /* quem pode usar cada item (mesma regra do servidor, só para mostrar o cadeado) */
  const need = it => it.lv ? `Nível ${it.lv}` : it.rank != null ? `Patente ${D.RANKS[it.rank].n}` : '';
  const unlocked = (it, lv, tier) => (!it.lv || lv >= it.lv) && (it.rank == null || tier >= it.rank);
  /* cartão pequeno de jogador: avatar + nome (para listas) */
  const chip = (c, size = 44) => `<span class="avwrap" style="width:${size}px;height:${size}px">${avatar((c.pf && c.pf.av) || 'a02', size)}</span>`;
  /* as 7 miras circulares (centralizadas em 64x64) */
  const XH = ['Circular simples', 'Com ponto central', 'Quatro marcas', 'Circular fina', 'Circular grossa', 'Abertura maior', 'Abertura menor'];
  function crosshair(style = 1, color = '#ffffff', op = 1, px = 64) {
    const i = clamp(Math.round(style), 1, 7) - 1, R = [10, 10, 12, 10, 10, 17, 6][i], sw = [2, 2, 2, 1, 4, 2, 2][i];
    let g = `<circle cx="32" cy="32" r="${R}" fill="none" stroke="${color}" stroke-width="${sw}"/>`;
    if (i === 1) g += `<circle cx="32" cy="32" r="1.8" fill="${color}"/>`;
    if (i === 2) for (const a of [0, 90, 180, 270]) g += `<line x1="32" y1="${32 - R - 2}" x2="32" y2="${32 - R - 8}" stroke="${color}" stroke-width="2" transform="rotate(${a} 32 32)"/>`;
    return `<svg class="xhsvg" width="${px}" height="${px}" viewBox="0 0 64 64" style="opacity:${op};filter:drop-shadow(0 0 1px #000c)" aria-hidden="true">${g}</svg>`;
  }
  return { avatar, banner, chip, need, unlocked, crosshair, XH, AV: Object.keys(AV), BN: Object.keys(BN) };
})();
