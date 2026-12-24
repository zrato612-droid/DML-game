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

  /* avatares temáticos (loja, incubadora e troca): cada um com desenho próprio — não são a farda militar recolorida */
  const TH = {
    v_ninja: ['#101a2c', '#06080f', (() => `<path d="M10 64C12 50 22 46 32 46s20 4 22 18z" fill="#121826"/><path d="M26 44h12l2 6H24z" fill="#b01c2a"/><path d="M16 30C16 12 48 12 48 30v8c0 8-7 12-16 12S16 46 16 38z" fill="#171e30"/><path d="M19 27h26v9H19z" fill="#d9a982"/><path d="M19 27h26v3H19z" fill="#0004"/><circle cx="26.5" cy="32" r="2.1" fill="#fff"/><circle cx="37.5" cy="32" r="2.1" fill="#fff"/><circle cx="27" cy="32.2" r="1.1" fill="#111"/><circle cx="37" cy="32.2" r="1.1" fill="#111"/><path d="M16 23h32v4H16z" fill="#c0202e"/><path d="M48 25l9 -3-3 7z" fill="#c0202e"/><path d="M48 26l8 4-9 0z" fill="#8f1420"/><path d="M22 40q10 5 20 0" stroke="#0005" stroke-width="1.2" fill="none"/>`)()],
    v_viking: ['#2b3238', '#0d1013', `<path d="M8 64C10 50 20 46 32 46s22 4 24 18z" fill="#5a4630"/><path d="M20 40c0 14 4 20 12 22 8-2 12-8 12-22z" fill="#c98a3c"/><path d="M26 44l-2 12M32 46v14M38 44l2 12" stroke="#8a5a1c" stroke-width="1.6"/><ellipse cx="32" cy="32" rx="11" ry="12" fill="#e0b08a"/><path d="M21 28c2 -3 20 -3 22 0v5c-6 -2 -16 -2 -22 0z" fill="#c98a3c"/><path d="M17 28C17 12 47 12 47 28L47 24C47 10 17 10 17 24z" fill="#7a8794"/><path d="M16 26C16 14 48 14 48 26z" fill="#9aa8b4"/><rect x="29" y="24" width="6" height="14" fill="#7a8794"/><path d="M16 24C8 22 6 14 10 8 12 14 16 18 19 20zM48 24c8-2 10-10 6-16-2 6-6 10-9 12z" fill="#f1e6c8"/><circle cx="27" cy="32" r="1.6" fill="#1b1b1b"/><circle cx="37" cy="32" r="1.6" fill="#1b1b1b"/>`],
    v_cavaleiro: ['#22304a', '#0a0f1a', `<path d="M8 64C10 50 20 46 32 46s22 4 24 18z" fill="#6d7d8e"/><path d="M12 56c6-6 12-8 20-8s14 2 20 8" stroke="#a9b8c6" stroke-width="2" fill="none"/><path d="M18 30C18 12 46 12 46 30v14c0 6-6 8-14 8s-14-2-14-8z" fill="#aeb9c4"/><path d="M18 30C18 12 46 12 46 30" fill="#cfd8e0"/><rect x="20" y="29" width="24" height="4" fill="#10161c"/><rect x="30" y="29" width="4" height="18" fill="#10161c"/><path d="M24 38h4v6h-4zM36 38h4v6h-4z" fill="#10161c" opacity=".7"/><path d="M32 12C30 4 38 -1 46 4 40 4 38 8 36 13z" fill="#d23a3a"/><path d="M32 12C36 2 28 -2 24 3c4 0 6 4 6 9z" fill="#b02a2a"/><path d="M26 18h12" stroke="#f3a712" stroke-width="1.4"/>`],
    v_samurai: ['#4a1018', '#14060a', `<path d="M8 64C10 50 20 46 32 46s22 4 24 18z" fill="#7a1824"/><path d="M12 54l10 10M52 54L42 64M16 50l8 14M48 50l-8 14" stroke="#f3a712" stroke-width="1.2" opacity=".8"/><ellipse cx="32" cy="33" rx="11" ry="12.5" fill="#d9a982"/><path d="M14 30C14 12 50 12 50 30L50 25 14 25z" fill="#232a33"/><path d="M12 28c6 4 14 6 20 6s14-2 20-6l-2 -4c-6 4-12 5-18 5s-12-1-18-5z" fill="#2c3540"/><path d="M32 12V2M32 4c-8-4-12 -2-14 4 5-3 9-2 14 2zM32 4c8-4 12-2 14 4-5-3-9-2-14 2z" stroke="#f3a712" stroke-width="1.3" fill="#f3a712"/><path d="M19 38h26v9H19z" fill="#1a1f26"/><path d="M19 38h26" stroke="#f3a712" stroke-width="1.2"/><path d="M22 43h20M22 46h20" stroke="#3a4450" stroke-width="1"/><path d="M23 31l7 2M41 31l-7 2" stroke="#111" stroke-width="2" stroke-linecap="round"/>`],
    v_kitsune: ['#32184a', '#0d0615', `<path d="M8 64C10 50 20 46 32 46s22 4 24 18z" fill="#f2f2f2"/><path d="M8 56c8-4 14 -2 24 -2s16-2 24 2" stroke="#c4232f" stroke-width="2" fill="none"/><path d="M16 26L12 6l14 10zM48 26L52 6 38 16z" fill="#f4f1ea" stroke="#c4232f" stroke-width="1.2"/><path d="M16 22L15 11l7 5zM48 22L49 11l-7 5z" fill="#c4232f" opacity=".7"/><path d="M14 28C14 14 50 14 50 28c0 12-8 22-18 24C22 50 14 40 14 28z" fill="#f4f1ea"/><path d="M20 30c3 -3 8 -1 10 3-4 1-8 0-10-3zM44 30c-3 -3-8 -1-10 3 4 1 8 0 10-3z" fill="#1a1a1a"/><path d="M32 36l-3 5h6z" fill="#1a1a1a"/><path d="M18 26l6 4M46 26l-6 4M16 38c3 1 5 3 6 6M48 38c-3 1-5 3-6 6" stroke="#c4232f" stroke-width="2" stroke-linecap="round"/><path d="M26 46q6 3 12 0" stroke="#c4232f" stroke-width="1.6" fill="none"/>`],
    v_oni: ['#2a0c10', '#0b0405', `<path d="M8 64C10 50 20 46 32 46s22 4 24 18z" fill="#2a2f3a"/><path d="M14 56l8-6 10 6 10-6 8 6" stroke="#c4232f" stroke-width="2" fill="none"/><path d="M17 20C12 14 12 6 16 2c2 6 6 10 10 12zM47 20c5-6 5-14 1-18-2 6-6 10-10 12z" fill="#f3e3b0" stroke="#7a5a1a" stroke-width="1"/><path d="M14 30C14 14 50 14 50 30c0 12-8 22-18 22S14 42 14 30z" fill="#c8242a"/><path d="M18 28l10 4M46 28l-10 4" stroke="#1a0608" stroke-width="3.2" stroke-linecap="round"/><circle cx="25" cy="34" r="2.8" fill="#ffd32a"/><circle cx="39" cy="34" r="2.8" fill="#ffd32a"/><circle cx="25" cy="34" r="1.1" fill="#111"/><circle cx="39" cy="34" r="1.1" fill="#111"/><path d="M22 44q10 -5 20 0l-2 4H24z" fill="#2a0508"/><path d="M25 44l2 6 2-6M35 44l2 6 2-6" fill="#fff"/><path d="M28 38h8l-2 4h-4z" fill="#a31a20"/>`],
    v_neon: ['#05142a', '#12031f', `<path d="M8 64C10 50 20 46 32 46s22 4 24 18z" fill="#141a3a"/><path d="M12 58h16l4-6 4 6h16" stroke="#00e5ff" stroke-width="1.6" fill="none"/><path d="M18 32C18 14 46 14 46 32v10c0 6-6 10-14 10s-14-4-14-10z" fill="#1d2150"/><path d="M18 32C18 14 46 14 46 32" fill="#2b2f78"/><path d="M14 26h6v16h-6zM44 26h6v16h-6z" fill="#00e5ff" opacity=".85"/><path d="M20 28h24v9H20z" fill="#04101c"/><path d="M21 32.5h22" stroke="#00e5ff" stroke-width="3" stroke-linecap="round"/><path d="M21 32.5h22" stroke="#bdfcff" stroke-width="1" stroke-linecap="round"/><path d="M28 14l4-6 4 6" fill="#ff2bd6"/><path d="M24 42h16l-2 6H26z" fill="#0e1030" stroke="#ff2bd6" stroke-width="1"/><path d="M28 45h8" stroke="#ff2bd6" stroke-width="1.2"/>`],
    v_dragao: ['#3a0e04', '#110301', `<path d="M8 64C10 50 20 46 32 46s22 4 24 18z" fill="#6a1608"/><path d="M12 60c6-4 12-4 20-4s14 0 20 4" stroke="#ffd36a" stroke-width="1.4" fill="none"/><path d="M14 24C8 18 6 8 12 2c1 7 6 12 10 14zM50 24c6-6 8-16 2-22-1 7-6 12-10 14z" fill="#ffd36a" stroke="#8a5a0a" stroke-width="1"/><path d="M16 28C16 14 48 14 48 28c0 8-3 12-6 14l-4 8H26l-4-8c-3-2-6-6-6-14z" fill="#d6491c"/><path d="M20 20l6 4M44 20l-6 4M32 14v8" stroke="#ffd36a" stroke-width="1.6"/><path d="M19 29l10 4-8 2zM45 29l-10 4 8 2z" fill="#ffd32a"/><path d="M24 31l2 3M40 31l-2 3" stroke="#111" stroke-width="2"/><path d="M28 40h3v3h-3zM33 40h3v3h-3z" fill="#7a1a08"/><path d="M26 46h12M28 48l-1 4M36 48l1 4" stroke="#fff3c0" stroke-width="1.4"/><path d="M20 38c-2 1-4 3-4 6M44 38c2 1 4 3 4 6" stroke="#ffd36a" stroke-width="1.3" fill="none"/>`]
  };
  const BNT = {
    n_sakura: () => `radial-gradient(circle at 18% 30%,#ffd1e6 0 4%,transparent 5%),radial-gradient(circle at 42% 70%,#ffc2dc 0 3%,transparent 4%),radial-gradient(circle at 68% 28%,#ffe0ee 0 4.5%,transparent 5.5%),radial-gradient(circle at 86% 64%,#ffc2dc 0 3.5%,transparent 4.5%),radial-gradient(circle at 56% 90%,#ffd1e6 0 3%,transparent 4%),linear-gradient(115deg,#3b1a2e,#a8486f 55%,#e58fb0)`,
    n_chamas: () => `radial-gradient(ellipse 30% 70% at 12% 100%,#ffd32a 0 40%,transparent 41%),radial-gradient(ellipse 26% 90% at 36% 100%,#ff8a1c 0 45%,transparent 46%),radial-gradient(ellipse 30% 80% at 62% 100%,#ffd32a 0 40%,transparent 41%),radial-gradient(ellipse 26% 95% at 88% 100%,#ff8a1c 0 45%,transparent 46%),linear-gradient(180deg,#1c0804,#6a1a06 70%,#c43c0a)`,
    n_gelo: () => `linear-gradient(160deg,transparent 40%,#ffffff22 41% 46%,transparent 47%),linear-gradient(20deg,transparent 55%,#ffffff1e 56% 60%,transparent 61%),radial-gradient(ellipse at 20% 0%,#6bffd8aa,transparent 55%),radial-gradient(ellipse at 80% 10%,#7b8cffaa,transparent 55%),linear-gradient(180deg,#071a2e,#0e3a5a 60%,#1b6b8c)`,
    n_neon: () => `repeating-linear-gradient(90deg,#00e5ff55 0 2px,transparent 2px 22px),repeating-linear-gradient(0deg,#ff2bd655 0 2px,transparent 2px 18px),linear-gradient(135deg,#0b0624,#240a4a 55%,#06283a)`,
    n_galaxia: () => `radial-gradient(circle at 20% 30%,#fff 0 .8%,transparent 1.2%),radial-gradient(circle at 70% 20%,#fff 0 .7%,transparent 1.1%),radial-gradient(circle at 85% 70%,#fff 0 .9%,transparent 1.3%),radial-gradient(circle at 40% 80%,#cfe 0 .6%,transparent 1%),radial-gradient(ellipse at 60% 50%,#b25cffaa,transparent 55%),radial-gradient(ellipse at 20% 80%,#2b6bff88,transparent 55%),linear-gradient(120deg,#050314,#1a0a3a)`,
    n_dragao: () => `repeating-linear-gradient(60deg,#ffd36a22 0 6px,transparent 6px 14px),repeating-linear-gradient(-60deg,#ffd36a22 0 6px,transparent 6px 14px),radial-gradient(ellipse at 85% 50%,#ffd36acc,transparent 45%),linear-gradient(110deg,#240804,#7a1a06 60%,#c8661a)`
  };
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
    const t = TH[id];
    if (t) return `<svg class="avsvg" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="${esc((D.AVATARS[id] || {}).n || 'Avatar')}"><defs><radialGradient id="av${uidN}" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="${t[0]}"/><stop offset="1" stop-color="${t[1]}"/></radialGradient></defs><rect width="64" height="64" fill="url(#av${uidN++})"/>${t[2]}</svg>`;
    const c = AV[id] || AV.a02, u = 'av' + uidN++;
    return `<svg class="avsvg" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="${esc((D.AVATARS[id] || {}).n || 'Avatar')}"><defs><linearGradient id="${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="#0b1015"/></linearGradient></defs><rect width="64" height="64" fill="url(#${u})"/><path d="M0 64L64 0v14L14 64z" fill="${c[3]}" opacity=".08"/><path d="M6 64C8 50 20 46 32 46s24 4 26 18z" fill="${c[1]}" stroke="#0006"/><path d="M24 46l8 10 8-10" fill="none" stroke="${c[3]}" stroke-width="1.4" opacity=".8"/><rect x="28" y="40" width="8" height="8" fill="${c[4]}"/>${head(c[5], c)}</svg>`;
  }
  /* fundo de banner como CSS */
  function banner(id) {
    if (BNT[id]) return BNT[id]();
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
