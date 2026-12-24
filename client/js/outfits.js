/* Modelagem dos personagens com roupa própria (ninja, oni, samurai, futurista, urbano, oriental, fantasia, guerreiro),
   corpo feminino, penteados, máscaras, acessórios e os capacetes/mochilas novos. Cada roupa é uma peça 3D diferente
   (capuz, chifres, armadura de lâminas, viseira, capuz de moletom, mangas largas, elmo com asas...), não uma troca de cor.
   Tudo é montado uma vez por osso e guardado (BONES); em celular fraco (Q().detail falso) saem os detalhes pequenos.
   Células do atlas: 0 roupa · 1 calça · 2 armadura · 3 detalhe · 4 pele · 5 escuro · 6 luva · 7 bota · 8 sola · 9 capacete/capuz ·
   10 brilho/viseira · 11 cor da equipe · 12 tecido 2 · 13 faixa/cinto · 14 cabelo · 15 máscara (metade esquerda) + acessório (metade direita) */
'use strict';
const OUT = (() => {
  const { rbox, lathe, ball, xf, cell, build } = GB, PI = Math.PI;
    /* a célula 15 é dividida: h = 0 máscara, h = 1 acessório */
  const half = (g, c, h) => { const col = c % 4, row = c >> 2; for (let i = 0; i < g.u.length; i += 2) { const u = g.u[i], v = g.u[i + 1]; g.u[i] = (col * 128 + 4 + (h * .5 + u * .5) * 120) / 512; g.u[i + 1] = 1 - (row * 128 + 124 - v * 120) / 512 } return g };
  const MASKPAL = { caveira: ['#ece6d2', '#101010'], bandana: ['#2f4a6a', '#e8e3d3'], gas: ['#3a3f44', '#7fa8b0'], hoquei: ['#f2f2ea', '#b02a2a'], kitsune: ['#f4efe6', '#d3202f'], menpo: ['#8a1f24', '#d4af37'], ciber: ['#1a2430', '#22d3ee'], dragao: ['#1f7a46', '#e5c24a'] };
  const ACCPAL = { oculos: ['#c9a24a', '#1b1b22'], fone: ['#1c1f24', '#ff7a1a'], tapaolho: ['#101012', '#3a3a3a'], cachecol: ['#c93b2e', '#f2f2f2'], capa: ['#7a1f2a', '#d4af37'], chifres: ['#e9e0c8', '#6a5a3a'], ombreira: ['#d4af37', '#fff2b0'], halo: ['#ffe27a', '#ffffff'] };

  /* ---------- corpo base das roupas próprias (cada roupa acrescenta as suas peças) ---------- */
  const BASE = {
    hips(k) { k.part(rbox(.31, .17, .22, k.low ? 0 : .06), 1); k.part(rbox(.33, .055, .235, .012), 13, [0, .075, 0]) },
    spine(k) { k.part(lathe([[-.05, .15, .105], [.05, .137, .098], [.17, .158, .11]], k.low ? 8 : 12), 0) },
    chest(k) {
      k.part(lathe([[-.03, .158, .108], [.08, .19, .122], [.2, .208, .122], [.28, .19, .108], [.33, .095, .08]], k.low ? 8 : 12), 0);
      k.part(lathe([[.27, .105, .092], [.325, .076, .072]], k.S8), 0);
    },
    head(k) {
      const mask = k.ch.face === 'balaclava', seg = k.seg, F = k.F;
      k.part(lathe([[-.03, .058, .058], [.09, .052, .052]], k.S8), 4); k.part(ball(.098 * (F ? .95 : 1), .115, .106, seg, k.low ? 7 : 10), 4, [0, .155, 0]);
      k.part(rbox(.024, .042, .03, .01), 4, [0, .153, -.108]);
      for (const s of [-1, 1]) { k.part(rbox(.022, F ? .014 : .012, .008, .003), 5, [s * .034, .178, -.104]); k.part(rbox(.04, F ? .012 : .009, .01, .003), 14, [s * .035, F ? .196 : .194, -.103]); if (!k.low) k.part(rbox(.016, .028, .02, .008), 4, [s * .1, .15, .0]) }
      k.part(rbox(F ? .036 : .044, .007, .01, .002), 5, [0, .112, -.1]);
    },
    ua(k) { k.part(ball(.082, .075, .08, k.S8, 7), 0, [0, -.012, 0]); k.part(lathe([[-.285, .047, .049], [-.15, .06, .061], [0, .068, .07]], k.S8), 0); k.part(lathe([[-.18, .0575, .0585], [-.12, .063, .064]], k.S8, false), 11) },
    la(k) {
      k.part(ball(.05, .05, .051, 8, 6), 0); k.part(lathe([[-.23, .036, .038], [-.1, .051, .051], [0, .049, .05]], k.S8), 0);
      k.part(lathe([[-.252, .042, .044], [-.212, .042, .044]], k.S8), 6); k.part(rbox(.08, .02, .058, .006), 5, [0, -.25, 0]);
      if (!k.nh) { k.part(rbox(.072, .082, .05, .022), 6, [0, -.29, 0]); k.part(rbox(.068, .044, .042, .016), 6, [0, -.332, -.014], [.55, 0, 0]); k.part(rbox(.026, .056, .028, .011), 6, [-k.side * .043, -.288, -.018], [0, 0, -k.side * .35]) }
    },
    hn(k) { k.part(rbox(.072, .082, .05, .022), 6, [0, -.04, 0]); k.part(rbox(.068, .044, .042, .016), 6, [0, -.082, -.014], [.55, 0, 0]); k.part(rbox(.026, .056, .028, .011), 6, [-k.side * .043, -.038, -.018], [0, 0, -k.side * .35]) },
    th(k) { k.part(lathe([[-.44, .062, .065], [-.25, .077, .082], [0, .09, .097]], k.S8), 1) },
    sh(k) {
      k.part(ball(.066, .066, .068, k.S8, 7), 1); k.part(lathe([[-.43, .054, .058], [-.28, .06, .064], [-.1, .066, .073], [0, .064, .067]], k.S8), 1);
      k.part(lathe([[-.45, .064, .072], [-.3, .067, .072]], k.S8, false), 7);
    },
    ft(k) { k.part(rbox(.118, .09, .22, k.low ? 0 : .038), 7, [0, -.022, -.04]); k.part(rbox(.116, .062, .085, .028), 7, [0, -.036, -.128]); k.part(rbox(.13, .028, .26, .01), 8, [0, -.067, -.047]) }
  };

  /* ---------- penteados ---------- */
  function hair(k, hidden) {
    const st = k.ch.hs; if (!st) return; const seg = k.seg;
    if (!hidden) k.part(ball(.106, .092, .114, seg, 6, 0, PI * .56), 14, [0, .2, .006]);
    if (st === 'rabo') { k.part(lathe([[-.26, .012, .012], [-.12, .034, .034], [0, .03, .03]], 6), 14, [0, .2, .125], [.55, 0, 0]); k.part(rbox(.045, .02, .045, .008), 11, [0, .21, .118]) }
    else if (st === 'coque') k.part(ball(.055, .055, .055, 8, 6), 14, [0, .31, .05]);
    else if (st === 'longo') { k.part(rbox(.21, .2, .05, .02), 14, [0, .12, .105]); k.part(rbox(.16, .2, .046, .018), 14, [0, -.06, .108]); k.part(rbox(.09, .12, .04, .016), 14, [0, -.2, .108]); for (const s of [-1, 1]) k.part(rbox(.03, .24, .07, .012), 14, [s * .104, .08, .03]) }
    else if (st === 'trancas') for (const s of [-1, 1]) k.part(lathe([[-.3, .014, .014], [-.15, .026, .026], [0, .024, .024]], 6), 14, [s * .095, .13, .07], [.12, 0, s * .12]);
    else if (st === 'moicano') k.part(rbox(.034, .09, .22, .012), 14, [0, .275, 0]);
  }

  /* ---------- máscaras e acessórios (valem para qualquer personagem) ---------- */
  const MASKS = {
    caveira(k, p) { p(rbox(.17, .07, .03, .01), [0, .098, -.108]); p(rbox(.14, .028, .026, .006), [0, .06, -.098]) },
    bandana(k, p) { p(lathe([[.065, .104, .108], [.146, .1, .104]], k.seg, false), [0, 0, 0]); p(rbox(.05, .05, .03, .01), [0, .1, .118], [0, 0, .5]) },
    gas(k, p) { p(ball(.075, .062, .07, 9, 6), [0, .105, -.108]); for (const s of [-1, 1]) { p(lathe([[-.03, .03, .03], [.03, .03, .03]], 8), [s * .06, .09, -.15], [PI / 2, 0, 0]); p(ball(.036, .036, .02, 7, 5), [s * .04, .178, -.112]) } p(lathe([[.17, .115, .12], [.19, .115, .12]], k.seg, false), [0, 0, 0]) },
    hoquei(k, p) { p(rbox(.2, .19, .03, .05), [0, .135, -.122]); for (let i = 0; i < 3; i++) p(rbox(.012, .02, .034, .004), [(i - 1) * .03, .09, -.134]) },
    kitsune(k, p) { p(rbox(.19, .17, .03, .055), [0, .145, -.122]); p(rbox(.07, .07, .06, .03), [0, .108, -.152]); for (const s of [-1, 1]) { p(lathe([[0, .035, .03], [.1, .004, .004]], 5), [s * .075, .235, -.1], [-.15, 0, s * .2]) } },
    menpo(k, p) { p(rbox(.18, .09, .045, .022), [0, .088, -.108]); for (const s of [-1, 1]) p(rbox(.04, .05, .04, .014), [s * .085, .105, -.07]); p(rbox(.12, .016, .02, .005), [0, .125, -.13]) },
    ciber(k, p) { p(rbox(.15, .075, .055, .024), [0, .09, -.115]); for (const s of [-1, 1]) p(ball(.03, .03, .03, 7, 5), [s * .06, .088, -.14]); p(rbox(.19, .018, .02, .005), [0, .13, -.1]) },
    dragao(k, p) { p(rbox(.11, .1, .09, .035), [0, .1, -.135]); for (const s of [-1, 1]) { p(lathe([[0, .03, .03], [.14, .005, .005]], 5), [s * .08, .28, -.02], [-.35, 0, s * .45]); p(rbox(.03, .03, .03, .008), [s * .035, .125, -.18]) } }
  };
  const ACCS = {
    oculos(k, p) { for (const s of [-1, 1]) { p(rbox(.07, .048, .01, .022), [s * .04, .178, -.113]); p(rbox(.008, .008, .1, .003), [s * .097, .178, -.055]) } p(rbox(.02, .008, .01, .003), [0, .185, -.113]) },
    fone(k, p) { p(rbox(.27, .014, .022, .005), [0, .284, 0]); for (const s of [-1, 1]) { p(rbox(.014, .13, .022, .005), [s * .128, .22, 0]); p(lathe([[-.02, .046, .046], [.02, .046, .046]], 10), [s * .13, .155, .012], [0, 0, PI / 2]) } },
    tapaolho(k, p) { p(rbox(.06, .05, .01, .012), [.04, .178, -.113]); p(rbox(.22, .012, .012, .004), [0, .2, -.103], [0, 0, .42]) },
    chifres(k, p) { for (const s of [-1, 1]) p(lathe([[0, .032, .032], [.1, .022, .022], [.19, .004, .004]], 6), [s * .07, .27, -.015], [-.1, 0, -s * .5]) },
    halo(k, p) { p(lathe([[.4, .13, .13], [.412, .15, .15], [.424, .13, .13]], 16, false), [0, 0, 0]) },
    cachecol(k, p) { p(lathe([[.235, .128, .112], [.325, .118, .1]], k.S8), [0, 0, 0]); p(rbox(.06, .27, .02, .008), [-.07, .1, -.152], [0, 0, .06]) },
    capa(k, p) { p(rbox(.36, .56, .02, .01), [0, -.06, .15], [-.1, 0, 0]); p(lathe([[.24, .15, .12], [.31, .13, .105]], k.S8), [0, 0, 0]) },
    ombreira(k, p) { p(ball(.1, .06, .1, 8, 5), [k.side * .02, .04, 0]); p(rbox(.04, .04, .04, .01), [k.side * .02, .09, 0]) }
  };
  /* aplica máscara/acessório; "kind" diz em que osso a peça vive */
  const MASKK = 'head', ACCK = { fone: 'head', oculos: 'head', tapaolho: 'head', chifres: 'head', halo: 'head', cachecol: 'chest', capa: 'chest', ombreira: 'ua' };
  function gear(k) {
    const look = k.look;
    if (k.kind === MASKK && look.mask && MASKS[look.mask]) MASKS[look.mask](k, (g, t, r) => k.part(half(g, 15, 0), 15, t, r, true));
    if (look.acc && ACCS[look.acc] && ACCK[look.acc] === k.kind) ACCS[look.acc](k, (g, t, r) => k.part(half(g, 15, 1), 15, t, r, true));
  }

  /* ---------- capacetes e mochilas novos (personagens militares) ---------- */
  const HELM = {
    boina(k) { k.part(ball(.132, .075, .14, k.seg, 5, 0, PI * .5), 9, [.012, .212, .006]); k.part(rbox(.03, .03, .03, .01), 5, [0, .292, 0]); k.part(rbox(.05, .03, .014, .006), 11, [-.07, .225, -.125]) },
    bone(k) { k.part(ball(.118, .085, .124, k.seg, 5, 0, PI * .5), 9, [0, .212, .004]); k.part(rbox(.17, .014, .1, .006), 9, [0, .212, -.14], [.12, 0, 0]); k.part(rbox(.07, .03, .012, .004), 11, [0, .24, -.12]) },
    alto(k) { k.part(ball(.126, .11, .136, k.seg + 2, 6, 0, PI * .48), 9, [0, .2, .005]); for (const s of [-1, 1]) { k.part(rbox(.03, .06, .1, .012), 9, [s * .125, .19, 0]); k.part(rbox(.02, .14, .02, .006), 5, [s * .126, .12, -.05]) } k.part(rbox(.16, .02, .02, .006), 11, [0, .272, -.1]) },
    moto(k) { k.part(ball(.138, .132, .15, k.seg + 2, 8, 0, PI * .82), 9, [0, .17, .006]); k.part(rbox(.2, .085, .04, .02), 10, [0, .168, -.128], [.06, 0, 0]); k.part(rbox(.15, .07, .06, .03), 9, [0, .085, -.115]); k.part(rbox(.14, .02, .02, .006), 11, [0, .3, -.06]) },
    espartano(k) { k.part(ball(.134, .128, .144, k.seg + 2, 8, 0, PI * .62), 9, [0, .185, .004]); k.part(rbox(.03, .13, .03, .008), 9, [0, .13, -.14]); k.part(rbox(.032, .12, .26, .01), 11, [0, .32, 0]); k.part(rbox(.03, .09, .22, .01), 11, [0, .39, .0], [.1, 0, 0]); for (const s of [-1, 1]) k.part(rbox(.03, .09, .09, .012), 9, [s * .125, .13, -.04]) },
    cyber(k) { k.part(ball(.13, .12, .14, k.seg + 2, 8, 0, PI * .7), 9, [0, .178, .006]); k.part(rbox(.21, .06, .05, .026), 10, [0, .17, -.12]); for (const s of [-1, 1]) { k.part(lathe([[-.02, .04, .04], [.02, .04, .04]], 10), 11, [s * .13, .15, .01], [0, 0, PI / 2]); k.part(rbox(.012, .1, .03, .004), 10, [s * .127, .22, .06]) } k.part(rbox(.014, .1, .22, .004), 10, [0, .3, 0]) }
  };
  const PACKS = {
    escudo(k) { k.part(lathe([[0, .17, .17], [.02, .17, .17], [.04, .14, .14]], 14), 3, [0, .07, .24], [PI / 2, 0, 0]); k.part(ball(.045, .045, .03, 8, 5), 13, [0, .07, .295]); k.part(lathe([[0, .175, .175], [.012, .175, .175]], 14, false), 13, [0, .07, .222], [PI / 2, 0, 0]) },
    katana(k) { k.part(lathe([[-.38, .018, .018], [.3, .02, .02]], 6), 5, [.04, .1, .145], [0, 0, .75]); k.part(rbox(.034, .16, .034, .01), 13, [.19, .28, .145], [0, 0, .75]); k.part(rbox(.075, .012, .075, .004), 3, [.145, .23, .145], [0, 0, .75]); k.part(rbox(.12, .1, .04, .014), 12, [0, .08, .15]) },
    asas(k) { k.part(rbox(.24, .26, .1, .04), 2, [0, .08, .19]); for (const s of [-1, 1]) { k.part(rbox(.02, .36, .16, .006), 3, [s * .2, .2, .24], [0, 0, s * .5]); k.part(rbox(.02, .26, .12, .006), 10, [s * .31, .12, .24], [0, 0, s * .7]); k.part(lathe([[-.03, .03, .03], [.03, .035, .035]], 8), 10, [s * .08, -.09, .26]) } }
  };

  /* ---------- peças de cada roupa (somam-se ao corpo base) ---------- */
  const X = {
    ninja: {
      head(k) {
        const seg = k.seg; k.part(ball(.12, .125, .126, seg + 2, 7, 0, PI * .44), 9, [0, .17, .004]); k.part(lathe([[.07, .102, .108], [.148, .1, .104]], seg, false), 9);
        k.part(rbox(.2, .11, .07, .03), 9, [0, .1, .08]); k.part(lathe([[.2, .119, .123], [.228, .12, .124]], seg + 2, false), 13);
        for (const s of [-1, 1]) k.part(rbox(.03, .2, .012, .004), 13, [s * .035, .1, .145], [.3, 0, s * .14]);
      },
      chest(k) {
        k.part(rbox(.07, .42, .03, .01), 13, [0, .1, -.116], [0, 0, .85]); k.part(rbox(.07, .42, .03, .01), 13, [0, .1, .116], [0, 0, -.85]);
        for (const s of [-1, 1]) k.part(rbox(.09, .07, .05, .014), 3, [s * .08, .02, -.14]);
        k.part(lathe([[-.35, .02, .02], [.3, .022, .022]], 6), 5, [-.03, .12, .15], [0, 0, -.7]); k.part(rbox(.034, .15, .034, .01), 13, [-.2, .3, .15], [0, 0, -.7]); k.part(rbox(.075, .012, .075, .004), 3, [-.15, .25, .15], [0, 0, -.7]);
        k.part(lathe([[.26, .122, .104], [.325, .11, .092]], k.S8), 13); k.part(rbox(.1, .3, .02, .008), 13, [0, .04, .14]);
      },
      hips(k) { k.part(rbox(.345, .075, .245, .015), 13, [0, .065, 0]); k.part(rbox(.05, .07, .02, .006), 13, [.1, .02, -.134]); k.part(rbox(.04, .22, .012, .004), 13, [.1, -.08, -.14], [.1, 0, 0]); k.part(rbox(.05, .26, .012, .004), 13, [-.06, -.1, .13], [-.12, 0, 0]) },
      ua(k) { k.part(lathe([[-.07, .07, .074], [-.03, .07, .074]], k.S8, false), 3) },
      la(k) { k.part(lathe([[-.25, .046, .048], [-.12, .054, .056]], k.S8, false), 2); k.part(lathe([[-.2, .054, .056], [-.17, .054, .056]], k.S8, false), 3) },
      th(k) { k.part(lathe([[-.34, .074, .08], [-.31, .075, .081]], k.S8, false), 3); k.part(rbox(.03, .12, .08, .01), 5, [k.side * .09, -.2, 0]) },
      sh(k) { k.part(rbox(.075, .22, .045, .014), 2, [0, -.2, -.052]); k.part(lathe([[-.32, .06, .066], [-.26, .06, .066]], k.S8, false), 13) }
    },
    oni: {
      head(k) {
        const F = k.F; for (const s of [-1, 1]) { k.part(lathe([[0, .036, .036], [.1, .026, .026], [.2, .005, .005]], 6), 9, [s * .062, .26, -.03], [-.28, 0, -s * .38]); k.part(lathe([[0, .012, .012], [.045, .002, .002]], 5), 9, [s * .032, .094, -.109], [0, 0, 0]) }
        k.part(rbox(.17, .02, .03, .008), 5, [0, .205, -.104]); for (const s of [-1, 1]) k.part(rbox(.032, .014, .008, .003), 10, [s * .034, .178, -.108]);
        k.part(lathe([[.26, .105, .088], [.31, .115, .098]], k.seg, false), 2);
      },
      chest(k) {
        k.part(rbox(.32, .3, .07, .02), 2, [0, .1, -.112]); k.part(rbox(.33, .032, .076, .01), 3, [0, .245, -.112]); for (const y of [.0, .075, .15]) k.part(rbox(.31, .012, .078, .004), 3, [0, y, -.112]);
        k.part(lathe([[0, .052, .052], [.012, .052, .052]], 10), 3, [0, .14, -.152], [PI / 2, 0, 0]); k.part(rbox(.32, .3, .06, .02), 2, [0, .1, .112]);
        k.part(lathe([[.275, .14, .12], [.33, .1, .092]], k.S8), 2);
        for (const s of [-1, 1]) k.part(rbox(.05, .05, .1, .01), 3, [s * .09, .22, -.13], [0, 0, 0]);
      },
      hips(k) { for (const x of [-.12, -.04, .04, .12]) { k.part(rbox(.085, .22, .02, .008), 2, [x, -.16, -.125]); k.part(rbox(.087, .025, .024, .006), 3, [x, -.255, -.125]); k.part(rbox(.085, .22, .02, .008), 2, [x, -.16, .125]) } for (const s of [-1, 1]) k.part(rbox(.02, .2, .12, .008), 2, [s * .175, -.15, 0]) },
      ua(k) { k.part(rbox(.15, .05, .17, .02), 2, [k.side * .03, .025, 0], [0, 0, k.side * .3]); k.part(rbox(.15, .018, .17, .006), 3, [k.side * .035, .05, 0], [0, 0, k.side * .3]); for (const i of [0, 1]) k.part(lathe([[0, .022, .022], [.075, .003, .003]], 5), 3, [k.side * (.09 + i * .03), .06 - i * .025, 0], [0, 0, -k.side * (1.15 + i * .2)]) },
      la(k) { k.part(lathe([[-.26, .048, .05], [-.1, .058, .06]], k.S8), 2); k.part(lathe([[-.2, .06, .062], [-.17, .06, .062]], k.S8, false), 3); for (let i = 0; i < 3; i++) k.part(lathe([[0, .01, .01], [.05, .001, .001]], 4), 9, [(i - 1) * .02, -.38, -.03], [-.5, 0, 0]) },
      th(k) { k.part(lathe([[-.4, .068, .072], [-.3, .078, .084]], k.S8, false), 2) },
      sh(k) { k.part(rbox(.105, .1, .06, .022), 2, [0, 0, -.07]); k.part(rbox(.09, .28, .05, .016), 2, [0, -.22, -.05]); k.part(rbox(.092, .02, .054, .006), 3, [0, -.36, -.05]) },
      ft(k) { k.part(rbox(.12, .04, .25, .01), 8, [0, -.1, -.05]); for (const z of [-.02, -.12]) k.part(rbox(.11, .04, .025, .006), 5, [0, -.135, z]) }
    },
    samurai: {
      head(k) {
        const seg = k.seg;
        if (!k.F) {
          k.part(ball(.14, .13, .15, seg + 2, 7, 0, PI * .52), 9, [0, .2, .008]); for (let i = 0; i < 3; i++) k.part(lathe([[.17 - i * .03, .15 + i * .014, .16 + i * .014], [.14 - i * .03, .17 + i * .02, .18 + i * .02]], seg + 2, false), i === 1 ? 3 : 2);
          k.part(rbox(.22, .03, .02, .008), 3, [0, .3, -.14], [0, 0, 0]); for (const s of [-1, 1]) k.part(rbox(.02, .11, .02, .006), 3, [s * .08, .36, -.14], [0, 0, s * .55]);
          k.part(rbox(.15, .03, .03, .01), 5, [0, .215, -.135]);
        } else {
          k.part(rbox(.22, .042, .02, .008), 9, [0, .26, -.112]); k.part(ball(.055, .055, .055, 8, 6), 14, [0, .33, .05]); k.part(rbox(.012, .14, .012, .004), 3, [.065, .345, .05], [0, 0, .5]);
          for (const s of [-1, 1]) k.part(ball(.022, .022, .014, 6, 4), 11, [s * .08, .255, -.1]);
        }
      },
      chest(k) {
        const F = k.F; k.part(rbox(F ? .27 : .3, .26, .045, .015), 2, [0, .08, -.12]); for (const y of [-.02, .05, .12, .19]) k.part(rbox(F ? .275 : .305, .012, .05, .004), 3, [0, y, -.12]);
        k.part(rbox(F ? .27 : .3, .26, .045, .015), 2, [0, .08, .12]); for (const s of [-1, 1]) { k.part(rbox(.05, .22, .02, .008), 12, [s * .045, .14, -.152], [0, 0, -s * .35]); k.part(rbox(.15, .1, .2, .02), 2, [s * .24, .25, 0], [0, 0, s * .2]); k.part(rbox(.152, .014, .2, .006), 3, [s * .244, .205, 0], [0, 0, s * .2]) }
        k.part(lathe([[0, .05, .05], [.012, .05, .05]], 12), 3, [0, .1, .152], [PI / 2, 0, 0]);
      },
      hips(k) {
        k.part(rbox(.38, .13, .27, .04), 1, [0, -.075, 0]); for (const x of [-.11, 0, .11]) k.part(rbox(.1, .15, .02, .008), 2, [x, -.18, -.135]);
        k.part(lathe([[-.38, .02, .02], [.34, .022, .022]], 6), 5, [-.2, .04, 0], [PI / 2 + .1, 0, 0.05]); k.part(rbox(.032, .032, .16, .01), 13, [-.2, .05, -.37]); k.part(rbox(.062, .062, .012, .004), 3, [-.2, .05, -.29]);
        k.part(rbox(.35, .07, .245, .015), 13, [0, .07, 0]);
      },
      ua(k) { k.part(lathe([[-.3, .072, .076], [-.15, .092, .1], [0, .078, .078]], k.S8), 12) },
      la(k) { k.part(lathe([[-.26, .046, .048], [-.1, .056, .058]], k.S8), 2); k.part(lathe([[-.2, .058, .06], [-.17, .058, .06]], k.S8, false), 3) },
      th(k) { k.part(lathe([[-.44, .082, .09], [-.2, .1, .11], [0, .1, .105]], k.S8), 1) },
      sh(k) { k.part(lathe([[-.4, .08, .084], [-.12, .092, .1]], k.S8), 1); k.part(rbox(.075, .22, .04, .014), 2, [0, -.2, -.056]) },
      ft(k) { k.part(rbox(.125, .022, .26, .008), 8, [0, -.075, -.05]); k.part(rbox(.012, .03, .1, .004), 13, [.03, -.05, -.07]); k.part(rbox(.012, .03, .1, .004), 13, [-.03, -.05, -.07]) }
    },
    neon: {
      head(k) {
        const seg = k.seg; k.part(ball(.13, .125, .14, seg + 2, 8, 0, PI * .75), 9, [0, .17, .006]); k.part(rbox(.2, .07, .03, .015), 10, [0, .165, -.124], [.05, 0, 0]);
        for (const s of [-1, 1]) k.part(lathe([[-.02, .045, .045], [.02, .045, .045]], 10), 11, [s * .13, .155, .01], [0, 0, PI / 2]);
        k.part(rbox(.016, .07, .2, .006), 3, [0, .3, 0]); k.part(rbox(.2, .014, .02, .004), 11, [0, .236, -.125]);
      },
      chest(k) {
        k.part(rbox(.32, .22, .07, .03), 2, [0, .12, -.115]); k.part(rbox(.012, .2, .076, .003), 11, [0, .12, -.118]); k.part(rbox(.3, .012, .076, .003), 11, [0, .17, -.118]);
        k.part(lathe([[0, .04, .04], [.02, .04, .04]], 10), 10, [0, .14, -.158], [PI / 2, 0, 0]);
        k.part(rbox(.26, .3, .1, .04), 2, [0, .08, .18]); for (const s of [-1, 1]) { k.part(rbox(.02, .2, .08, .006), 3, [s * .1, .1, .24]); k.part(lathe([[-.03, .028, .028], [.03, .034, .034]], 8), 10, [s * .07, -.07, .25]) }
      },
      ua(k) { k.part(rbox(.14, .06, .17, .02), 2, [k.side * .03, .02, 0], [0, 0, k.side * .3]); k.part(rbox(.14, .012, .17, .004), 11, [k.side * .035, .05, 0], [0, 0, k.side * .3]) },
      la(k) { k.part(lathe([[-.26, .048, .05], [-.09, .058, .06]], k.S8), 2); k.part(lathe([[-.2, .06, .062], [-.18, .06, .062]], k.S8, false), 11) },
      th(k) { k.part(rbox(.105, .28, .04, .015), 2, [k.side * .02, -.22, -.085]); k.part(rbox(.012, .24, .044, .003), 11, [k.side * .02, -.22, -.088]) },
      sh(k) { k.part(rbox(.095, .3, .05, .016), 2, [0, -.21, -.055]); k.part(rbox(.012, .26, .054, .003), 11, [0, -.21, -.058]); k.part(lathe([[-.42, .066, .072], [-.4, .068, .074]], k.S8, false), 11) },
      ft(k) { k.part(rbox(.12, .02, .23, .004), 11, [0, -.066, -.045]) }
    },
    urbano: {
      head(k) {
        const seg = k.seg;
        if (k.ch.jacket) { k.part(ball(.138, .132, .15, seg + 2, 8, 0, PI * .82), 9, [0, .17, .006]); k.part(rbox(.2, .085, .04, .02), 10, [0, .168, -.128], [.06, 0, 0]); k.part(rbox(.15, .07, .06, .03), 9, [0, .085, -.115]) }
        else { k.part(ball(.12, .09, .126, seg, 5, 0, PI * .5), 9, [0, .212, .004]); k.part(rbox(.17, .014, .1, .006), 9, [0, .212, -.14], [.12, 0, 0]); k.part(rbox(.2, .12, .05, .03), 0, [0, .07, .08]); k.part(rbox(.27, .014, .022, .005), 5, [0, .282, 0]); for (const s of [-1, 1]) k.part(lathe([[-.02, .046, .046], [.02, .046, .046]], 10), 5, [s * .128, .155, .012], [0, 0, PI / 2]) }
      },
      chest(k) {
        k.part(lathe([[.0, .2, .128], [.14, .218, .13], [.26, .2, .118]], k.low ? 8 : 12), 0);
        if (k.ch.jacket) { k.part(rbox(.012, .3, .07, .004), 3, [0, .1, -.13]); for (const s of [-1, 1]) { k.part(rbox(.06, .04, .1, .01), 3, [s * .095, .27, -.02]); k.part(rbox(.03, .28, .02, .006), 3, [s * .17, .1, -.1]) } k.part(lathe([[.26, .13, .11], [.33, .11, .09]], k.S8, false), 5) }
        else { k.part(rbox(.22, .09, .05, .02), 3, [0, .02, -.14]); for (const s of [-1, 1]) k.part(rbox(.012, .1, .012, .004), 3, [s * .03, .22, -.14]) }
      },
      hips(k) { k.part(rbox(.34, .05, .24, .02), 0, [0, .1, 0]) },
      la(k) { k.part(lathe([[-.07, .054, .055], [-.03, .055, .056]], k.S8, false), 3) },
      sh(k) { k.part(lathe([[-.43, .062, .066], [-.36, .066, .07]], k.S8, false), 3) },
      ft(k) { k.part(rbox(.12, .08, .22, .036), 3, [0, -.025, -.04]); k.part(rbox(.13, .035, .27, .012), 3, [0, -.075, -.045]) }
    },
    oriental: {
      head(k) {
        if (k.ch.hs === 'longo') { k.part(rbox(.05, .02, .05, .008), 13, [0, .17, .127]); k.part(rbox(.012, .13, .012, .004), 3, [.06, .33, .05], [0, 0, .5]) }
        else k.part(lathe([[.255, .1, .088], [.262, .102, .09]], k.seg, false), 5);
      },
      chest(k) {
        const w = k.ch.sex === 'f'; for (const s of [-1, 1]) k.part(rbox(.05, .27, .03, .01), 12, [s * .05, .12, -.13], [0, 0, -s * .38]);
        k.part(rbox(.31, .05, .25, .02), 13, [0, -.02, 0]); k.part(rbox(.3, .035, .04, .01), w ? 13 : 12, [0, .1, -.13], [0, 0, .75]);
        if (!w) for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; k.part(ball(.016, .016, .016, 5, 4), 5, [Math.cos(a) * .115, .27 + Math.sin(a) * .005, Math.sin(a) * .1 - .01]) }
      },
      hips(k) { const w = k.ch.sex === 'f'; k.part(lathe([[-.4, w ? .19 : .2, .15], [-.1, .18, .14], [0, .165, .125]], k.low ? 8 : 12), w ? 1 : 0, [0, 0, 0]) },
      ua(k) { k.part(lathe([[-.3, .08, .085], [-.12, .112, .124], [0, .076, .076]], k.S8), 0); k.part(lathe([[-.3, .082, .087], [-.27, .084, .089]], k.S8, false), k.ch.sex === 'f' ? 13 : 12) },
      la(k) { k.part(lathe([[-.24, .05, .052], [-.15, .054, .056]], k.S8, false), 12) },
      th(k) { k.part(lathe([[-.44, .085, .09], [-.2, .095, .105], [0, .092, .1]], k.S8), 1) },
      ft(k) { k.part(rbox(.125, .022, .26, .008), 8, [0, -.075, -.05]); k.part(rbox(.012, .03, .1, .004), 13, [.03, -.05, -.07]); k.part(rbox(.012, .03, .1, .004), 13, [-.03, -.05, -.07]) }
    },
    fantasia: {
      head(k) {
        const seg = k.seg;
        if (k.ch.elf) { for (const s of [-1, 1]) k.part(lathe([[0, .02, .02], [.12, .002, .002]], 5), 4, [s * .1, .17, .02], [0, 0, -s * 1.15]); k.part(lathe([[.222, .11, .115], [.232, .111, .116]], seg, false), 3); k.part(ball(.014, .014, .014, 5, 4), 10, [0, .226, -.115]) }
        else { k.part(ball(.125, .1, .135, seg, 6, 0, PI * .55), 9, [0, .2, .004]); k.part(rbox(.022, .11, .022, .006), 9, [0, .155, -.125]); k.part(lathe([[.03, .118, .118], [.115, .124, .124]], seg, false), 2) }
      },
      chest(k) {
        if (k.ch.elf) {
          k.part(rbox(.3, .2, .06, .03), 2, [0, .11, -.11]); for (const s of [-1, 1]) k.part(rbox(.02, .34, .02, .006), 3, [s * .07, .1, -.14], [0, 0, s * .4]);
          k.part(lathe([[-.2, .048, .048], [.24, .05, .05]], 8), 2, [.07, .15, .2], [0, 0, .3]); for (let i = 0; i < 3; i++) k.part(rbox(.02, .08, .014, .004), 3, [.15 + i * .01, .36, .22 + (i - 1) * .02], [0, 0, .3]);
        } else {
          k.part(rbox(.31, .28, .07, .03), 2, [0, .1, -.112]); k.part(rbox(.17, .36, .014, .004), 12, [0, -.03, -.152]); k.part(rbox(.04, .12, .016, .004), 3, [0, .04, -.156]); k.part(rbox(.3, .3, .06, .02), 2, [0, .1, .112]); k.part(rbox(.17, .36, .014, .004), 12, [0, -.03, .15]);
        }
      },
      hips(k) { if (k.ch.elf) k.part(lathe([[-.2, .19, .15], [0, .165, .125]], k.low ? 8 : 12), 0); else { k.part(rbox(.034, .52, .034, .01), 5, [-.225, -.26, .03], [.1, 0, 0]); k.part(rbox(.04, .06, .04, .01), 3, [-.225, -.55, .08], [.1, 0, 0]); k.part(rbox(.034, .13, .034, .01), 13, [-.225, .11, .0]); k.part(rbox(.13, .022, .05, .006), 3, [-.225, .04, .0]); k.part(ball(.026, .026, .026, 6, 4), 3, [-.225, .185, 0]) } },
      ua(k) { if (!k.ch.elf) k.part(ball(.105, .075, .105, k.S8, 6), 2, [0, .0, 0]); else k.part(lathe([[-.28, .05, .052], [-.1, .06, .062]], k.S8, false), 2) },
      la(k) { k.part(lathe([[-.26, .048, .05], [-.1, .056, .058]], k.S8), 2); if (!k.ch.elf) k.part(lathe([[-.2, .06, .062], [-.17, .06, .062]], k.S8, false), 3) },
      sh(k) { if (k.ch.elf) { k.part(lathe([[-.45, .064, .072], [-.3, .07, .076], [-.15, .074, .08]], k.S8, false), 7); k.part(lathe([[-.2, .08, .086], [-.17, .08, .086]], k.S8, false), 3) } else { k.part(rbox(.095, .28, .05, .016), 2, [0, -.22, -.052]); k.part(rbox(.1, .1, .06, .02), 2, [0, 0, -.07]) } }
    },
    guerreiro: {
      head(k) {
        const seg = k.seg, v = !k.ch.wings;
        k.part(ball(.132, .105, .14, seg, 6, 0, PI * .54), 9, [0, .206, .004]); k.part(rbox(.02, .1, .02, .006), 9, [0, .155, -.128]); k.part(lathe([[.2, .13, .135], [.226, .134, .14]], seg, false), 3);
        if (v) for (const s of [-1, 1]) k.part(lathe([[0, .036, .036], [.12, .028, .028], [.22, .008, .008]], 6), 3, [s * .128, .245, 0], [0, 0, -s * .95]);
        else for (const s of [-1, 1]) { k.part(rbox(.15, .012, .07, .004), 9, [s * .19, .28, 0], [0, 0, s * .45]); k.part(rbox(.12, .012, .06, .004), 9, [s * .2, .25, 0], [0, 0, s * .2]) }
        if (v && k.ch.face === 'barba') k.part(lathe([[-.02, .05, .06], [.06, .08, .09], [.1, .09, .1]], seg, false), 14, [0, -.01, -.01]);
      },
      chest(k) {
        if (k.ch.wings) {
          k.part(rbox(.3, .2, .07, .03), 2, [0, .13, -.115]); k.part(rbox(.31, .02, .076, .006), 3, [0, .22, -.115]);
          for (const s of [-1, 1]) { k.part(rbox(.02, .34, .17, .006), 9, [s * .11, .18, .2], [0, 0, s * .45]); k.part(rbox(.02, .26, .15, .006), 9, [s * .2, .12, .21], [0, 0, s * .75]) }
        } else {
          k.part(lathe([[.2, .2, .16], [.28, .19, .14], [.34, .11, .1]], k.S8), 12); k.part(rbox(.31, .28, .06, .03), 2, [0, .08, -.11]);
          k.part(lathe([[0, .2, .2], [.03, .2, .2], [.05, .17, .17]], 14), 12, [0, .08, .25], [PI / 2, 0, 0]); k.part(ball(.05, .05, .03, 8, 5), 3, [0, .08, .31]);
        }
      },
      hips(k) { if (k.ch.wings) for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; k.part(rbox(.07, .18, .02, .006), 2, [Math.cos(a) * .175, -.11, Math.sin(a) * .13], [0, -a + PI / 2, 0]) } else { k.part(rbox(.05, .1, .12, .012), 12, [-.185, -.01, .0]); k.part(rbox(.05, .1, .12, .012), 12, [.185, -.01, .0]); k.part(rbox(.056, .02, .13, .004), 3, [-.185, .04, .0]) } },
      ua(k) { if (k.ch.wings) for (let i = 0; i < 3; i++) k.part(rbox(.1, .012, .16 - i * .02, .004), 9, [k.side * (.04 + i * .01), .045 - i * .03, 0], [0, 0, k.side * (.3 + i * .12)]); else k.part(lathe([[-.02, .085, .09], [.03, .09, .095]], k.S8, false), 12) },
      la(k) { k.part(lathe([[-.24, .05, .052], [-.14, .057, .06]], k.S8, false), k.ch.wings ? 3 : 12) },
      sh(k) { if (k.ch.wings) { k.part(rbox(.095, .28, .05, .016), 3, [0, -.22, -.052]); k.part(lathe([[-.2, .08, .086], [-.17, .08, .086]], k.S8, false), 13) } else k.part(lathe([[-.45, .07, .078], [-.3, .08, .086]], k.S8, false), 12) }
    }
  };

  /* roupas cuja cabeça já tem capuz/elmo: o penteado só aparece nas pontas (rabo, tranças, coque) */
  const COVERED = ch => ch.outfit === 'ninja' || ch.outfit === 'neon' || ch.outfit === 'guerreiro' || ch.outfit === 'urbano' || ch.outfit === 'samurai' && ch.sex !== 'f' || ch.outfit === 'fantasia' && !ch.elf || ch.outfit === 'oni' && false;
  /* ---------- montagem do osso ---------- */
  function bone(name, look, ch, low, nh) {
    const list = [], kind = name === 'hips' || name === 'spine' || name === 'chest' || name === 'head' ? name : name.slice(0, 2), side = name.slice(-1) === 'R' ? 1 : -1;
    const k = { name, kind, side, low, nh, F: ch.sex === 'f', ch, look, seg: low ? 9 : 14, S8: low ? 7 : 10 };
    k.part = (g, c, t, r, raw) => list.push(raw ? xf(g, t, r) : xf(cell(g, c), t, r));
    BASE[kind](k); const o = X[ch.outfit]; if (o && o[kind]) o[kind](k);
    if (kind === 'head') hair(k, COVERED(ch));
    gear(k);
    return build(list);
  }
  /* para personagens militares: só os extras (cabelo/penteado, máscara, acessório) */
  function extras(kind, side, look, ch, part, low) {
    const k = { kind, side, low, F: ch.sex === 'f', ch, look, seg: low ? 9 : 14, S8: low ? 7 : 10, part };
    if (kind === 'head') hair(k, true); gear(k);
  }

  /* ---------- texturas: cada roupa pinta o atlas do seu jeito (tecido, laca, escamas, painéis de luz...) ---------- */
  /* P = paleta ({main, pants, armor, trim, metal, accent, glow, cloth2, belt, boot, glove, skin, hair, mask, acc}),
     c = { at(i, fn), fill(cor, ruído), x (contexto), R (aleatório), size } */
  const HEAD9 = { ninja: 'main', oni: 'metal', samurai: 'metal', neon: 'armor', urbano: 'main', oriental: 'main', fantasia: 'armor', guerreiro: 'armor' };
  function atlas(P, outfit, c) {
    const { at, fill, x, R } = c, TAU = Math.PI * 2;
    const lines = (col, step, w, vert) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); for (let i = 0; i < 128; i += step) { if (vert) { x.moveTo(i, 0); x.lineTo(i, 128) } else { x.moveTo(0, i); x.lineTo(128, i) } } x.stroke() };
    const weave = (col, a = .16) => { x.strokeStyle = `rgba(0,0,0,${a})`; x.lineWidth = 1; x.beginPath(); for (let i = -128; i < 256; i += 4) { x.moveTo(i, 0); x.lineTo(i + 128, 128) } x.stroke(); x.strokeStyle = `rgba(255,255,255,${a * .5})`; x.beginPath(); for (let i = -128; i < 256; i += 4) { x.moveTo(i + 2, 0); x.lineTo(i + 130, 128) } x.stroke() };
    const seigaiha = (col, bg, r = 14) => { x.fillStyle = bg; x.fillRect(0, 0, 128, 128); x.strokeStyle = col; x.lineWidth = 1.2; for (let row = 0; row < 12; row++) for (let i = -1; i < 10; i++) { const cx = i * r * 2 + (row % 2 ? r : 0), cy = row * r * .55; for (let k = 3; k >= 1; k--) { x.beginPath(); x.arc(cx, cy, r * k / 3, Math.PI, 0); x.stroke() } } };
    const scales = (col, bg, w, h, edge) => { x.fillStyle = bg; x.fillRect(0, 0, 128, 128); for (let row = 0; row * h < 140; row++) for (let i = -1; i * w < 140; i++) { const px = i * w + (row % 2 ? w / 2 : 0), py = row * h; x.fillStyle = col; x.beginPath(); x.moveTo(px, py); x.lineTo(px + w, py); x.lineTo(px + w, py + h * .6); x.quadraticCurveTo(px + w / 2, py + h * 1.5, px, py + h * .6); x.closePath(); x.fill(); x.strokeStyle = edge; x.lineWidth = 1; x.stroke() } };
    const rivets = (col, n, y) => { x.fillStyle = col; for (let i = 0; i < n; i++) { x.beginPath(); x.arc(10 + i * (108 / (n - 1)), y, 2.4, 0, TAU); x.fill() } };
    const panel = (bg, line, glow) => { fill(bg, .1); x.strokeStyle = line; x.lineWidth = 2; x.strokeRect(6, 6, 116, 116); x.beginPath(); x.moveTo(6, 40); x.lineTo(50, 40); x.lineTo(64, 56); x.lineTo(122, 56); x.moveTo(6, 90); x.lineTo(40, 90); x.lineTo(54, 104); x.lineTo(122, 104); x.stroke(); if (glow) { x.strokeStyle = glow; x.lineWidth = 3; x.beginPath(); x.moveTo(64, 10); x.lineTo(64, 118); x.stroke() } };
    const leather = (col) => { fill(col, .22); x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = 1; for (let i = 0; i < 90; i++) { const a = R() * 128, b = R() * 128; x.beginPath(); x.moveTo(a, b); x.lineTo(a + R() * 14 - 7, b + R() * 14 - 7); x.stroke() } };
    const stitch = (col, y) => { x.strokeStyle = col; x.lineWidth = 1.4; x.setLineDash([4, 3]); x.beginPath(); x.moveTo(0, y); x.lineTo(128, y); x.stroke(); x.setLineDash([]) };
    const gold = (col) => { const g = x.createLinearGradient(0, 0, 128, 128); g.addColorStop(0, col); g.addColorStop(.5, '#fff6c4'); g.addColorStop(1, col); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 128; i += 16) x.fillRect(i, 0, 2, 128) };
    /* 0 · roupa principal */
    at(0, () => {
      if (outfit === 'ninja') { fill(P.main, .14); weave(P.main, .22); x.fillStyle = P.trim; x.globalAlpha = .35; x.fillRect(0, 62, 128, 2); x.globalAlpha = 1 }
      else if (outfit === 'oni') { seigaiha(P.accent, P.main, 15); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 0, 128, 128); seigaiha('rgba(255,70,50,.35)', 'rgba(0,0,0,0)', 15) }
      else if (outfit === 'samurai') { fill(P.main, .12); seigaiha('rgba(255,255,255,.13)', P.main, 16); lines('rgba(0,0,0,.25)', 32, 3, true); x.fillStyle = P.trim; x.beginPath(); x.arc(64, 64, 12, 0, TAU); x.fill(); x.fillStyle = P.main; x.beginPath(); x.arc(64, 64, 7, 0, TAU); x.fill() }
      else if (outfit === 'neon') { fill(P.main, .1); x.strokeStyle = P.accent; x.lineWidth = 2; x.globalAlpha = .8; x.beginPath(); x.moveTo(0, 30); x.lineTo(40, 30); x.lineTo(54, 44); x.lineTo(128, 44); x.moveTo(0, 84); x.lineTo(60, 84); x.lineTo(76, 100); x.lineTo(128, 100); x.moveTo(90, 44); x.lineTo(90, 84); x.stroke(); x.globalAlpha = 1; x.fillStyle = P.accent; for (const [px, py] of [[40, 30], [90, 44], [60, 84]]) { x.beginPath(); x.arc(px, py, 3, 0, TAU); x.fill() } }
      else if (outfit === 'urbano') { if (P.jacket) { leather(P.main); stitch('rgba(255,255,255,.35)', 22); stitch('rgba(255,255,255,.35)', 106); x.fillStyle = P.trim; x.fillRect(0, 58, 128, 7) } else { fill(P.main, .16); for (let i = 0; i < 128; i += 3) { x.fillStyle = 'rgba(0,0,0,.09)'; x.fillRect(i, 0, 1, 128) } x.fillStyle = P.trim; x.fillRect(0, 54, 128, 10); x.fillStyle = P.main; x.font = 'bold 30px sans-serif'; x.textAlign = 'center'; x.fillText('DML', 64, 100) } }
      else if (outfit === 'oriental') { fill(P.main, .16); weave(P.main, .13); lines('rgba(0,0,0,.14)', 24, 2, true); if (P.sex === 'f') { x.fillStyle = P.trim; for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(20 + i * 22, 100, 5, 0, TAU); x.fill() } } }
      else if (outfit === 'fantasia') { if (P.elf) { fill(P.main, .16); x.fillStyle = P.accent; x.globalAlpha = .3; for (let i = 0; i < 18; i++) { x.save(); x.translate(R() * 128, R() * 128); x.rotate(R() * 6); x.beginPath(); x.ellipse(0, 0, 9, 3.4, 0, 0, TAU); x.fill(); x.restore() } x.globalAlpha = 1 } else { fill(P.main, .14); x.fillStyle = P.trim; x.fillRect(54, 0, 20, 128); x.fillRect(0, 54, 128, 20); x.fillStyle = 'rgba(255,255,255,.1)'; x.fillRect(0, 0, 128, 10) } }
      else { fill(P.main, .2); leather(P.main); x.strokeStyle = P.trim; x.globalAlpha = .6; x.lineWidth = 2; for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(8, 20 + k * 28); for (let i = 0; i < 6; i++) x.lineTo(8 + i * 22, 20 + k * 28 + (i % 2 ? 8 : -2)); x.stroke() } x.globalAlpha = 1 }
    });
    /* 1 · calça */
    at(1, () => {
      if (outfit === 'samurai') { fill(P.pants, .1); lines('rgba(0,0,0,.28)', 14, 2, true) }
      else if (outfit === 'neon') { fill(P.pants, .1); x.fillStyle = P.accent; x.fillRect(60, 0, 8, 128); x.fillStyle = 'rgba(255,255,255,.1)'; x.fillRect(0, 0, 128, 6) }
      else if (outfit === 'oni') { leather(P.pants); x.fillStyle = P.trim; x.globalAlpha = .55; x.fillRect(0, 100, 128, 6); x.globalAlpha = 1 }
      else if (outfit === 'ninja') { fill(P.pants, .12); weave(P.pants, .2) }
      else if (outfit === 'urbano') { fill(P.pants, .16); x.strokeStyle = 'rgba(255,255,255,.22)'; x.setLineDash([4, 3]); x.strokeRect(6, 6, 116, 116); x.setLineDash([]) }
      else { fill(P.pants, .16); weave(P.pants, .12) }
    });
    /* 2 · armadura / colete */
    at(2, () => {
      if (outfit === 'oni') { fill(P.armor, .14); x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(0, 0, 128, 14); x.strokeStyle = P.trim; x.lineWidth = 4; x.strokeRect(4, 4, 120, 120); for (let y = 30; y < 128; y += 32) { x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(0, y, 128, 4) } rivets(P.trim, 5, 16) }
      else if (outfit === 'samurai') { fill(P.armor, .1); for (let r = 0; r < 6; r++) for (let i = 0; i < 8; i++) { x.fillStyle = r % 2 ? P.armor : 'rgba(255,255,255,.06)'; x.fillRect(i * 16 + 1, r * 21 + 1, 14, 19); x.strokeStyle = P.cloth2; x.lineWidth = 2; x.strokeRect(i * 16 + 1, r * 21 + 1, 14, 19) } x.strokeStyle = P.trim; x.lineWidth = 2; x.beginPath(); for (let r = 0; r < 6; r++) { x.moveTo(0, r * 21 + 10); x.lineTo(128, r * 21 + 10) } x.stroke() }
      else if (outfit === 'neon') panel(P.armor, 'rgba(60,70,90,.55)', P.accent);
      else if (outfit === 'ninja') { fill(P.armor, .18); for (let y = 6; y < 128; y += 14) { x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(0, y, 128, 6); x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(0, y + 8, 128, 2) } rivets(P.trim, 4, 118) }
      else if (outfit === 'urbano') { fill(P.armor, .16); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 2; for (let i = -128; i < 256; i += 22) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 128, 128); x.stroke(); x.beginPath(); x.moveTo(i + 128, 0); x.lineTo(i, 128); x.stroke() } }
      else if (outfit === 'fantasia' || outfit === 'guerreiro') { if (outfit === 'fantasia' && P.elf) leather(P.armor); else { scales(P.armor, P.cloth2, 16, 14, 'rgba(0,0,0,.45)'); x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(0, 0, 128, 40) } stitch(P.trim, 64) }
      else { fill(P.armor, .16); stitch(P.trim, 20); stitch(P.trim, 108) }
    });
    /* 3 · detalhes metálicos / ouro */
    at(3, () => { if (outfit === 'neon') { fill(P.metal, .08); x.fillStyle = P.accent; x.fillRect(0, 56, 128, 6) } else if (/^(oni|samurai|oriental|fantasia|guerreiro)$/.test(outfit)) gold(P.trim); else { fill(P.trim, .12); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 60, 128, 5) } });
    at(4, () => fill(P.skin, .08));
    at(5, () => { const g = x.createLinearGradient(0, 0, 128, 128); g.addColorStop(0, P.metal); g.addColorStop(.5, 'rgba(255,255,255,.2)'); g.addColorStop(1, P.metal); fill(P.metal, .14); x.fillStyle = g; x.globalAlpha = .45; x.fillRect(0, 0, 128, 128); x.globalAlpha = 1 });
    at(6, () => { leather(P.glove); x.fillStyle = 'rgba(255,255,255,.1)'; for (let i = 12; i < 128; i += 28) x.fillRect(i, 20, 12, 40) });
    at(7, () => { leather(P.boot); if (outfit === 'ninja' || outfit === 'samurai') { x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 2; x.beginPath(); x.moveTo(64, 0); x.lineTo(64, 128); x.stroke() } else { x.strokeStyle = 'rgba(0,0,0,.4)'; x.lineWidth = 4; for (let y = 20; y < 80; y += 16) { x.beginPath(); x.moveTo(34, y); x.lineTo(94, y + 12); x.moveTo(94, y); x.lineTo(34, y + 12); x.stroke() } } });
    at(8, () => { fill('#101010', .2); x.fillStyle = '#000'; for (let i = 0; i < 128; i += 18) x.fillRect(i, 0, 8, 128) });
    at(9, () => {
      const col = P[HEAD9[outfit]] || P.main;
      if (outfit === 'oni') { fill(col, .12); lines('rgba(0,0,0,.28)', 10, 2, false); x.fillStyle = P.accent; x.globalAlpha = .6; x.fillRect(0, 0, 128, 12); x.globalAlpha = 1 }
      else if (outfit === 'samurai') { fill(col, .2); rivets(P.trim, 6, 20); rivets(P.trim, 6, 108); x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(0, 0, 128, 10) }
      else if (outfit === 'neon') { const g = x.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, col); g.addColorStop(.5, '#ffffff'); g.addColorStop(1, col); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.fillStyle = P.accent; x.fillRect(0, 56, 128, 6) }
      else if (outfit === 'ninja') { fill(col, .14); weave(col, .24) }
      else { fill(col, .2); x.strokeStyle = 'rgba(255,255,255,.2)'; for (let i = 0; i < 20; i++) { const a = R() * 128, b = R() * 128; x.beginPath(); x.moveTo(a, b); x.lineTo(a + R() * 16 - 8, b + R() * 8 - 4); x.stroke() } }
    });
    at(10, () => {
      const glow = outfit === 'neon' || outfit === 'oni';
      const g = x.createLinearGradient(0, 0, 128, 128);
      if (glow) { g.addColorStop(0, P.accent); g.addColorStop(.5, P.glow); g.addColorStop(1, P.accent) } else { g.addColorStop(0, '#2b3b46'); g.addColorStop(.45, '#0c1216'); g.addColorStop(.55, '#9fd8ee'); g.addColorStop(.65, '#0c1216'); g.addColorStop(1, '#1a2228') }
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    });
    at(11, () => { fill(P.accent, .08); x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 7; x.beginPath(); x.moveTo(30, 52); x.lineTo(64, 76); x.lineTo(98, 52); x.stroke() });
    at(12, () => { fill(P.cloth2, .16); weave(P.cloth2, .14); if (outfit === 'samurai' || outfit === 'oriental') seigaiha('rgba(255,255,255,.1)', 'rgba(0,0,0,0)', 14) });
    at(13, () => { fill(P.belt, .2); x.fillStyle = 'rgba(255,255,255,.14)'; for (let i = 0; i < 128; i += 8) x.fillRect(i, 0, 3, 128); if (outfit === 'neon') { x.fillStyle = P.accent; x.fillRect(0, 58, 128, 10) } });
    at(14, () => { fill(P.hair, .2); x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 1; for (let i = 0; i < 90; i++) { const a = R() * 128, b = R() * 128; x.beginPath(); x.moveTo(a, b); x.lineTo(a + R() * 4 - 2, b + 10); x.stroke() }; if (outfit === 'neon') { x.strokeStyle = P.glow; x.globalAlpha = .5; for (let i = 0; i < 12; i++) { const a = R() * 128; x.beginPath(); x.moveTo(a, 0); x.lineTo(a + 4, 128); x.stroke() } x.globalAlpha = 1 } });
    gear15(c, P);
  }
  /* célula 15: metade esquerda = máscara, metade direita = acessório (valem para qualquer personagem) */
  function gear15(c, P) {
    const { at, x, R } = c, m = MASKPAL[P.mask] || ['#8a8a8a', '#222'], a = ACCPAL[P.acc] || ['#8a8a8a', '#222'];
    at(15, () => {
      x.fillStyle = m[0]; x.fillRect(0, 0, 64, 128); x.fillStyle = a[0]; x.fillRect(64, 0, 64, 128);
      for (let i = 0; i < 700; i++) { x.fillStyle = R() < .5 ? `rgba(0,0,0,${R() * .12})` : `rgba(255,255,255,${R() * .08})`; x.fillRect(R() * 128, R() * 128, 1.6, 1.6) }
      x.save(); x.beginPath(); x.rect(0, 0, 64, 128); x.clip();
      x.strokeStyle = m[1]; x.fillStyle = m[1]; x.lineWidth = 4;
      switch (P.mask) {
        case 'caveira': for (let i = 8; i < 60; i += 9) x.fillRect(i, 78, 4, 40); x.fillRect(0, 62, 64, 4); break;
        case 'hoquei': x.fillRect(0, 22, 64, 6); x.fillRect(0, 100, 64, 6); for (let i = 6; i < 64; i += 14) x.fillRect(i, 60, 5, 5); break;
        case 'kitsune': for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(6, 30 + k * 6); x.quadraticCurveTo(24, 40 + k * 10, 4, 80 + k * 6); x.stroke() } x.fillRect(0, 108, 64, 8); break;
        case 'menpo': for (let i = -64; i < 128; i += 12) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 64, 128); x.stroke() } break;
        case 'ciber': x.strokeStyle = m[1]; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 40); x.lineTo(30, 40); x.lineTo(40, 60); x.lineTo(64, 60); x.moveTo(0, 90); x.lineTo(22, 90); x.lineTo(34, 104); x.lineTo(64, 104); x.stroke(); break;
        case 'dragao': for (let row = 0; row < 9; row++) for (let i = -1; i < 5; i++) { x.beginPath(); x.arc(i * 16 + (row % 2 ? 8 : 0), row * 14, 9, 0, Math.PI); x.stroke() } break;
        case 'gas': x.fillRect(0, 30, 64, 12); x.fillStyle = 'rgba(255,255,255,.2)'; for (let i = 10; i < 64; i += 8) x.fillRect(i, 70, 3, 40); break;
        case 'bandana': x.fillStyle = m[1]; for (let i = 0; i < 20; i++) { x.beginPath(); x.arc(R() * 64, R() * 128, 3, 0, 7); x.fill() } break;
      }
      x.restore(); x.save(); x.beginPath(); x.rect(64, 0, 64, 128); x.clip(); x.fillStyle = a[1]; x.strokeStyle = a[1]; x.lineWidth = 5;
      switch (P.acc) {
        case 'cachecol': for (let i = 0; i < 128; i += 22) x.fillRect(64, i, 64, 9); break;
        case 'capa': x.fillRect(64, 0, 64, 12); x.fillRect(64, 112, 64, 16); break;
        case 'halo': case 'ombreira': x.fillRect(64, 56, 64, 14); break;
        case 'fone': x.fillRect(64, 90, 64, 14); break;
        case 'chifres': for (let i = 0; i < 128; i += 18) x.fillRect(64, i, 64, 4); break;
        default: x.fillRect(64, 54, 64, 20);
      }
      x.restore();
    });
  }
  return { bone, extras, atlas, gear15, HELM, PACKS, MASKPAL, ACCPAL };
})();
