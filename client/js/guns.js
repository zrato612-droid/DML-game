/* Armas: cada uma com silhueta, peças móveis (carregador, ferrolho, alavanca) e mira física própria.
   Eixos: o cano aponta para -Z; "sightY" é a altura da linha de mira, usada para alinhar a câmera ao mirar. */
'use strict';
const SKINTEX = new Map();
function skinPaint(def, size) {
  const cv = canvas(size), x = cv.getContext('2d'), [a, b, c] = def.colors;
  seed = 77; for (const ch of def.pattern + a + b + (def.w || '')) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483646 + 1;
  const s = size;
  x.fillStyle = a; x.fillRect(0, 0, s, s);
  if (SKINART[def.pattern]) SKINART[def.pattern](x, s, a, b, c);
  else if (def.pattern === 'camo') { for (let i = 0; i < 70; i++) { x.fillStyle = i % 2 ? b : c; const cx = rr(0, s), cy = rr(0, s); x.beginPath(); x.moveTo(cx, cy); for (let k = 0; k < 7; k++) { const an = k / 7 * 6.283, r = rr(s / 26, s / 9); x.lineTo(cx + Math.cos(an) * r * 1.5, cy + Math.sin(an) * r * .8) } x.fill() } }
  else if (def.pattern === 'carbon') { const n = 24, w = s / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const g = (i + j) % 2 ? x.createLinearGradient(i * w, j * w, i * w + w, j * w) : x.createLinearGradient(i * w, j * w, i * w, j * w + w); g.addColorStop(0, a); g.addColorStop(.5, c); g.addColorStop(1, a); x.fillStyle = g; x.fillRect(i * w, j * w, w, w) } x.fillStyle = b; x.fillRect(0, s * .46, s, s * .035) }
  else if (def.pattern === 'stripes') { x.save(); x.translate(s / 2, s / 2); x.rotate(-.7); for (let i = -9; i < 9; i++) { x.fillStyle = i % 3 === 0 ? b : i % 3 === 1 ? c : a; x.fillRect(i * s / 9, -s, s / (i % 3 === 0 ? 16 : 24), s * 2) } x.restore() }
  else if (def.pattern === 'hex') { const r = s / 16; x.lineWidth = s / 180; for (let j = 0; j < 12; j++) for (let i = 0; i < 11; i++) { const cx = i * r * 1.75 + (j % 2) * r * .87, cy = j * r * 1.5; x.beginPath(); for (let k = 0; k < 6; k++) { const an = k / 6 * 6.283 + .52; x.lineTo(cx + Math.cos(an) * r, cy + Math.sin(an) * r) } x.closePath(); x.strokeStyle = c; x.stroke(); if (R() < .16) { x.fillStyle = b; x.fill() } } }
  else if (def.pattern === 'flame') { for (let k = 0; k < 3; k++) { x.fillStyle = [b, c, b][k]; x.globalAlpha = [.95, .35, .65][k]; for (let i = 0; i < 9; i++) { const px = rr(-s * .1, s), py = rr(0, s), l = rr(s * .25, s * .6), h = rr(s / 30, s / 11) / (k + 1); x.beginPath(); x.moveTo(px, py); x.bezierCurveTo(px + l * .3, py - h * 2.4, px + l * .7, py + h, px + l, py - h * .6); x.bezierCurveTo(px + l * .6, py + h * 2.2, px + l * .3, py - h * .2, px, py); x.fill() } } x.globalAlpha = 1 }
  else { const g = x.createLinearGradient(0, 0, s, s); g.addColorStop(0, c); g.addColorStop(.35, a); g.addColorStop(.6, b); g.addColorStop(1, a); x.fillStyle = g; x.fillRect(0, 0, s, s) }
  grain(x, s, .12);
  return cv;
}
function skinDef(id) { if (!id) return null; if (id.startsWith('kill:')) return D.KILLSKINS[id.slice(5)] || null; return D.SKINS[id] || null }
function skinMaterial(id) {
  const def = skinDef(id); if (!def) return null;
  const size = Math.min(Q().tex, 512), key = id + size + (Q().lambert ? 'l' : '');
  let m = SKINTEX.get(key); if (m) return m;
  const map = mkTex(skinPaint(def, size), true), gold = def.pattern === 'solid', fin = def.fin;
  m = Q().lambert ? new THREE.MeshLambertMaterial({ map }) : new THREE.MeshStandardMaterial({ map, roughness: fin ? fin.r : gold ? .28 : .38, metalness: fin ? Math.min(fin.m, .5) : gold ? .85 : def.gems ? .55 : .3 });
  if (!Q().lambert && fin && fin.g) { m.emissiveMap = map; m.emissive = new THREE.Color(def.colors[1]); m.emissiveIntensity = fin.g * .9 }
  else if (def.gems && !Q().lambert) { m.emissiveMap = map; m.emissive = new THREE.Color(0x333333) }
  SKINTEX.set(key, m); return m;
}

/* ---------- peças ---------- */
function gunKit(skinId) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const sk = skinMaterial(skinId);
  const M = {
    steel: material('metal', '#34383e', { r: .36, m: .82, cap: 512 }), dark: material('metal', '#1d2024', { r: .42, m: .75, cap: 512 }), chrome: material('metal', '#a9afb6', { r: .24, m: .95, cap: 512 }),
    poly: material('polymer', '#232629', { r: .66, m: .08, cap: 512 }), tan: material('polymer', '#8d7a55', { r: .62, m: .08, cap: 512 }), olive: material('polymer', '#46533c', { r: .62, m: .08, cap: 512 }), gray: material('polymer', '#666e76', { r: .55, m: .15, cap: 512 }), brown: material('polymer', '#4a2f20', { r: .5, m: .1, cap: 512 }),
    wood: material('wood', '#8a5228', { r: .5, m: .05, cap: 512 }), rubber: material('rubber', '#17181a', { r: .96, cap: 256 }), brass: material(null, '#c9a24a', { r: .32, m: .92 }), lens: material(null, '#1b3550', { r: .08, m: .9 }),
    dot: GUNBASIC.dot, red: GUNBASIC.red,
    hollow: Q().lambert ? new THREE.MeshLambertMaterial({ color: 0x16181b, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ color: 0x16181b, roughness: .5, metalness: .7, side: THREE.DoubleSide }),
    coat: new THREE.MeshBasicMaterial({ color: 0x3d7fb8 })
  };
  if (sk) { M.skin = sk; M.wood = M.tan = M.olive = M.brown = M.gray = sk }       // com skin, coronha, guarda-mão e empunhadura também ganham o desenho
  /* "pintável": recebe a skin quando há uma equipada */
  const P = m => sk || m;
  let target = body;
  const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); target.add(o); return o };
  const box = (w, h, d, mat, x, y, z, r = .004, rx = 0) => { const o = mesh(GB.build([GB.rbox(w, h, d, Q().detail ? r : 0)]), mat, x, y, z); o.rotation.x = rx; return o };
  const tube = (r0, r1, len, mat, x, y, z, seg) => { const o = mesh(new THREE.CylinderGeometry(r0, r1, len, seg || (Q().detail ? 16 : 8)), mat, x, y, z); o.rotation.x = -Math.PI / 2; return o };   // r0 = ponta da frente
  const rod = (r, len, mat, x, y, z, axis) => { const o = mesh(new THREE.CylinderGeometry(r, r, len, 10), mat, x, y, z); if (axis === 'x') o.rotation.z = Math.PI / 2; if (axis === 'z') o.rotation.x = Math.PI / 2; return o };
  /* silhueta: pontos [z, y] extrudados na largura w */
  const shape = (pts, w, mat, x = 0, bevel = .004) => {
    const s = new THREE.Shape(); pts.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y));
    const depth = Math.max(.002, w - bevel * 2), g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: Q().detail > 0, bevelThickness: bevel, bevelSize: bevel * .7, bevelSegments: 1, curveSegments: 6 });
    g.rotateY(-Math.PI / 2); g.translate(depth / 2, 0, 0); return mesh(g, mat, x, 0, 0);
  };
  const part = (name, fn, pivot) => { const g = new THREE.Group(); g.name = name; if (pivot) g.position.set(...pivot); root.add(g); const prev = target; target = g; fn(); if (pivot) for (const c of g.children) { c.position.x -= pivot[0]; c.position.y -= pivot[1]; c.position.z -= pivot[2] } target = prev; return g };
  const trigger = (z, mat = M.dark) => { box(.008, .006, .075, mat, 0, -.072, z); box(.008, .042, .008, mat, 0, -.053, z - .036); box(.006, .032, .008, M.steel, 0, -.045, z - .004, .002, -.3) };
  const rail = (z0, z1, y, mat = M.dark, w = .026) => { box(w, .008, z1 - z0, mat, 0, y, (z0 + z1) / 2, .001); if (Q().detail) for (let z = z0 + .008; z < z1; z += .018) box(w + .004, .006, .008, mat, 0, y + .006, z, .001) };
  const serrations = (z0, n, y, w, h) => { if (Q().detail) for (let i = 0; i < n; i++) box(w, h, .004, M.dark, 0, y, z0 + i * .009, .001) };
  const screws = list => { if (Q().detail > 1) for (const [y, z, w] of list) { rod(.006, (w || .05), M.chrome, 0, y, z, 'x') } };
  /* ----- miras ----- */
  const front = (z, y, base, hood) => { const h = y - base; box(.02, .01, .022, M.dark, 0, base + .005, z); box(.0042, h, .006, M.dark, 0, base + h / 2, z, .001); box(.0046, .0045, .0046, M.dot, 0, y - .0022, z + .002, .001);
    if (hood) for (const s of [-1, 1]) { box(.0045, h + .012, .012, M.dark, s * .0135, base + (h + .012) / 2, z, .001) } };
  const rear = (z, y, base, gap = .006) => { const h = y - base; box(.036, Math.max(.006, h - .012), .016, M.dark, 0, base + Math.max(.006, h - .012) / 2, z, .002); for (const s of [-1, 1]) { box(.01, .016, .01, M.dark, s * (gap + .005), y - .008, z, .001); box(.0035, .0035, .003, M.dot, s * (gap + .004), y - .004, z + .0055, 0) } };
  const peep = (z, y, base) => { const o = mesh(new THREE.TorusGeometry(.0095, .0028, 6, 18), M.dark, 0, y, z); o.userData.keepShape = true; box(.012, y - .012 - base, .012, M.dark, 0, base + (y - .012 - base) / 2, z, .001); box(.034, .008, .018, M.dark, 0, base + .004, z, .001) };
  /* mira de ponto vermelho: moldura aberta, o ponto fica exatamente na linha de mira */
  const holo = (z, y, base) => {
    const hw = .024, hh = .021, mat = M.dark;
    box(.05, y - hh - base, .075, mat, 0, base + (y - hh - base) / 2, z, .003);
    for (const s of [-1, 1]) box(.006, hh * 2, .016, mat, s * hw, y, z - .02, .002);
    box(hw * 2 + .006, .007, .02, mat, 0, y + hh, z - .02, .002);
    box(.012, .012, .03, M.poly, hw + .004, y - hh, z + .012, .002);
    const d = mesh(new THREE.SphereGeometry(.0019, 8, 6), M.red, 0, y, z - .02); d.userData.keepShape = true;
  };
  /* lunetas 2x e 4x: tubo OCO (o jogador olha por dentro dele, o centro fica livre) + anéis de montagem, lente azulada e torres.
     z = centro, y = altura do eixo óptico, base = topo do trilho. O zoom em si vem do campo de visão ao mirar (game.js). */
  const htube = (r0, r1, len, z, y) => { const o = mesh(new THREE.CylinderGeometry(r0, r1, len, Q().detail ? 20 : 10, 1, true), M.hollow, 0, y, z); o.rotation.x = -Math.PI / 2; return o };
  const ring = (r, z, y, mat) => { const o = mesh(new THREE.TorusGeometry(r, .0016, 5, Q().detail ? 20 : 10), mat || M.coat, 0, y, z); o.userData.keepShape = true; return o };
  const optic = (kind, z, y, base) => {
    const x4 = kind === 'x4', r = x4 ? .0215 : .0185, len = x4 ? .15 : .085, bell = x4 ? .029 : .0235, bl = x4 ? .045 : .028, eye = x4 ? .0195 : .0165;
    htube(r, r, len, z, y);                                   // corpo
    htube(bell, r, bl, z - len / 2 - bl / 2 + .004, y);       // objetiva (boca larga)
    htube(r, eye, .03, z + len / 2 + .012, y);                // ocular
    ring(bell - .0008, z - len / 2 - bl + .004, y); ring(eye, z + len / 2 + .027, y, M.dark);
    for (const dz of x4 ? [-.045, .045] : [-.02, .026]) { const h = y - r - base + .004; box(dz > 0 ? .016 : .026, h, .016, M.dark, 0, base + h / 2 - .002, z + dz, .003); box(.018, .006, .02, M.steel, 0, y + r + .002, z + dz, .001) }
    rod(.0075, .014, M.steel, 0, y + r + .007, z - .004);       // torre de elevação
    rod(.0075, .014, M.steel, r + .007, y, z - .004, 'x');      // torre lateral
    box(.004, .004, .012, M.red, 0, y + r + .0155, z - len / 2 + .006, .001);   // ponto de fibra óptica (mira rápida)
  };
  return { root, body, M, P, mesh, box, tube, rod, shape, part, trigger, rail, serrations, screws, front, rear, peep, holo, optic };
}
const GUNBASIC = { dot: null, red: null };
function initGunBasics() { GUNBASIC.dot = new THREE.MeshBasicMaterial({ color: 0xe8ffe0 }); GUNBASIC.red = new THREE.MeshBasicMaterial({ color: 0xff2a1a }) }

const GUN = {
  glock(k) { const { M, P, box, tube, shape, part, trigger, serrations, front, rear } = k;
    shape([[-.165,.012],[.07,.012],[.082,-.004],[.058,-.014],[.082,-.132],[.026,-.14],[.002,-.03],[-.082,-.028],[-.092,-.004],[-.165,-.004]], .03, M.poly);
    shape([[.022,-.04],[.052,-.04],[.07,-.125],[.036,-.128]], .033, M.rubber);
    box(.02, .008, .05, M.dark, 0, -.011, -.125);
    part('slide', () => { shape([[-.188,.013],[-.188,.05],[-.17,.059],[.072,.059],[.076,.013]], .033, P(M.dark)); serrations(.02, 5, .036, .036, .036); front(-.172, .076, .058); rear(.056, .076, .058, .0055); box(.012, .016, .045, M.steel, .013, .048, -.03, .001) });
    tube(.0085, .0085, .03, M.steel, 0, .035, -.186);
    part('mag', () => { shape([[.026,-.04],[.052,-.04],[.07,-.138],[.036,-.14]], .022, M.dark); box(.034, .014, .062, M.poly, 0, -.146, .056, .003, -.18) });
    trigger(-.036, M.poly);
    return { sightY: .074, rearZ: .056, muzzle: [0, .035, -.21], grip: [0, -.075, .045], fore: [-.028, -.092, .035], eye: .36 } },
  deagle(k) { const { M, P, box, tube, shape, part, trigger, serrations, front, rear, screws } = k, body = P(M.chrome);
    shape([[-.255,.006],[-.255,.048],[-.235,.07],[-.035,.07],[-.035,.006]], .042, body);
    box(.014, .008, .2, M.dark, 0, .071, -.145);
    tube(.01, .01, .012, M.dark, 0, .038, -.258);
    part('slide', () => { shape([[-.034,.006],[-.034,.069],[.075,.069],[.092,.05],[.09,.006]], .042, body); serrations(.028, 6, .038, .046, .05); rear(.066, .09, .069) });
    front(-.232, .09, .07);
    shape([[-.15,.006],[.09,.006],[.1,-.022],[.072,-.022],[.108,-.152],[.036,-.16],[.01,-.032],[-.078,-.032],[-.088,-.006],[-.15,-.006]], .036, M.dark);
    shape([[.024,-.035],[.068,-.035],[.096,-.145],[.046,-.15]], .046, M.rubber);
    box(.012, .028, .02, M.chrome, 0, .066, .096, .003, -.4);
    part('mag', () => { shape([[.03,-.04],[.064,-.04],[.094,-.158],[.052,-.16]], .026, M.steel); box(.04, .016, .068, M.dark, 0, -.166, .075, .003, -.22) });
    trigger(-.036); screws([[-.04, .045, .048], [-.12, .072, .048]]);
    return { sightY: .09, rearZ: .066, muzzle: [0, .038, -.27], grip: [0, -.085, .055], fore: [-.03, -.105, .045], eye: .36 } },
  mp40(k) { const { M, P, box, tube, rod, shape, part, trigger, front, rear, screws } = k, body = P(M.dark);
    tube(.03, .03, .34, body, 0, .022, -.04); tube(.033, .033, .03, M.steel, 0, .022, -.205);
    tube(.0125, .0125, .2, M.steel, 0, .022, -.31); tube(.018, .018, .035, M.dark, 0, .022, -.4);
    box(.012, .03, .03, M.dark, 0, -.006, -.34);
    shape([[-.17,-.004],[.13,-.004],[.13,-.05],[.01,-.052],[-.04,-.02],[-.17,-.02]], .042, P(M.steel));
    box(.05, .055, .12, M.brown, 0, -.022, -.13, .012);
    shape([[.035,-.045],[.075,-.045],[.115,-.155],[.068,-.165]], .036, M.brown);
    part('mag', () => { box(.028, .25, .05, M.steel, 0, -.155, -.075, .003); box(.032, .012, .058, M.dark, 0, -.284, -.075, .002) });
    box(.042, .065, .065, M.dark, 0, -.035, -.075, .006);
    part('bolt', () => { rod(.008, .045, M.chrome, -.047, .024, -.03, 'x'); rod(.012, .012, M.dark, -.07, .024, -.03, 'x') });
    for (const s of [-1, 1]) rod(.0065, .28, M.steel, s * .022, -.028, .26, 'z'); box(.06, .09, .016, M.dark, 0, -.045, .4, .006);
    front(-.385, .088, .036, true); rear(.07, .088, .05);
    trigger(.012); screws([[-.03, .1, .048], [.02, .13, .066]]);
    return { sightY: .088, rearZ: .07, muzzle: [0, .022, -.43], grip: [0, -.1, .08], fore: [-.015, -.055, -.13] } },
  ump(k) { const { M, P, box, tube, shape, part, trigger, rail, serrations, front, rear, screws } = k, body = P(M.poly);
    shape([[-.245,-.012],[-.245,.038],[-.22,.056],[.13,.056],[.15,.02],[.15,-.026],[.05,-.03],[-.13,-.03],[-.15,-.014]], .056, body);
    rail(-.22, .12, .061); tube(.0125, .0125, .09, M.steel, 0, .014, -.285); tube(.02, .02, .045, M.dark, 0, .014, -.34);
    box(.05, .022, .1, M.poly, 0, -.038, -.175, .008);
    shape([[.045,-.028],[.09,-.028],[.125,-.155],[.075,-.165]], .038, M.rubber);
    box(.046, .04, .09, M.poly, 0, -.042, -.07, .006);
    part('mag', () => { shape([[-.108,-.05],[-.042,-.05],[-.062,-.245],[-.128,-.24]], .032, M.dark); box(.036, .012, .072, M.poly, 0, -.249, -.097, .002, .1) });
    part('bolt', () => { box(.03, .014, .018, M.dark, -.036, .044, -.14, .003) });
    box(.014, .02, .18, M.poly, 0, .022, .24, .005); box(.014, .014, .16, M.poly, 0, -.07, .25, .004, .26); box(.035, .13, .026, M.rubber, 0, -.028, .34, .008);
    front(-.215, .098, .064, true); rear(.095, .098, .064);
    trigger(.02); serrations(-.04, 8, .018, .06, .03); screws([[-.012, -.19, .062], [-.012, .1, .062]]);
    return { sightY: .098, rearZ: .095, muzzle: [0, .014, -.37], grip: [0, -.1, .09], fore: [-.015, -.05, -.17] } },
  thompson(k) { const { M, P, box, tube, rod, shape, part, trigger, front, peep, screws } = k, body = P(M.steel);
    shape([[-.15,-.02],[-.15,.042],[-.13,.05],[.12,.05],[.13,.03],[.13,-.02]], .05, body);
    shape([[-.15,-.02],[.13,-.02],[.125,-.048],[.02,-.048],[-.02,-.03],[-.15,-.03]], .046, M.dark);
    tube(.014, .014, .22, M.steel, 0, .022, -.26); for (let i = 0; i < (Q().detail ? 11 : 4); i++) tube(.027, .027, .006, M.dark, 0, .022, -.165 - i * (Q().detail ? .0125 : .03));
    tube(.02, .02, .055, M.dark, 0, .022, -.385); box(.008, .006, .035, M.steel, 0, .043, -.385, .001);
    shape([[-.34,-.012],[-.31,.0],[-.16,-.002],[-.16,-.035],[-.2,-.05],[-.3,-.048]], .052, M.wood);
    shape([[.03,-.045],[.075,-.045],[.11,-.155],[.062,-.165]], .038, M.wood);
    shape([[.13,.02],[.17,.012],[.4,-.028],[.41,-.135],[.37,-.14],[.19,-.05],[.13,-.028]], .044, M.wood); box(.048, .11, .012, M.dark, 0, -.083, .415, .002, -.05);
    part('mag', () => { box(.03, .175, .055, M.dark, 0, -.135, -.09, .004); box(.034, .012, .062, M.steel, 0, -.227, -.09, .002) });
    part('bolt', () => { rod(.009, .024, M.chrome, 0, .064, -.03); rod(.014, .009, M.dark, 0, .078, -.03) });
    front(-.36, .098, .036); peep(.1, .098, .048);
    trigger(.012); screws([[-.035, .09, .055], [.02, -.11, .056], [.02, .1, .056]]);
    return { sightY: .098, rearZ: .1, muzzle: [0, .022, -.42], grip: [0, -.1, .075], fore: [-.015, -.045, -.24] } },
  vector(k) { const { M, P, box, tube, shape, part, trigger, rail, holo, screws } = k, body = P(M.poly);
    shape([[-.2,-.012],[-.19,.044],[-.16,.056],[.13,.056],[.16,.02],[.15,-.02],[.07,-.03],[.02,-.03],[-.035,-.1],[-.11,-.095],[-.15,-.03]], .05, body);
    shape([[-.19,-.012],[-.15,-.03],[-.1,-.09],[-.14,-.096],[-.2,-.05]], .044, M.dark);
    rail(-.16, .12, .061); tube(.02, .02, .075, M.dark, 0, .012, -.235); tube(.0105, .0105, .05, M.steel, 0, .012, -.29);
    shape([[.052,-.028],[.095,-.028],[.128,-.15],[.085,-.158]], .036, M.rubber);
    part('mag', () => { box(.03, .2, .046, M.dark, 0, -.175, -.072, .004, .06); box(.034, .014, .052, M.poly, 0, -.278, -.079, .002) });
    part('bolt', () => { box(.022, .012, .045, M.chrome, -.03, .03, -.07, .002) });
    box(.016, .02, .14, M.dark, 0, .034, .215, .004); box(.016, .016, .13, M.dark, 0, -.045, .22, .004, .34); box(.036, .12, .022, M.rubber, 0, -.012, .3, .006);
    holo(-.02, .112, .064); trigger(.03, M.poly); screws([[.0, -.1, .056], [.02, .09, .056]]);
    if (Q().detail) for (let i = 0; i < 4; i++) box(.054, .006, .07, M.dark, 0, -.0 + i * .013, -.1, .001);
    return { sightY: .112, rearZ: -.02, muzzle: [0, .012, -.32], grip: [0, -.095, .095], fore: [-.02, -.09, -.1] } },
  p90(k) { const { M, P, box, tube, shape, part, trigger, holo, rod, mesh } = k, body = P(M.poly);
    shape([[-.2,.052],[.22,.052],[.255,.01],[.255,-.09],[.2,-.102],[.13,-.045],[.08,-.042],[.045,-.052],[.015,-.118],[-.04,-.128],[-.065,-.09],[-.05,-.04],[-.12,-.028],[-.17,-.06],[-.2,-.02]], .058, body, 0, .01);
    box(.064, .06, .016, M.rubber, 0, -.028, .258, .006);
    tube(.013, .013, .07, M.steel, 0, .01, -.232); tube(.019, .019, .03, M.dark, 0, .01, -.27);
    part('mag', () => { const clear = new THREE.MeshStandardMaterial({ color: 0x9a8a66, transparent: true, opacity: .55, roughness: .2, metalness: .1 }); box(.05, .026, .25, clear, 0, .067, .075, .006); if (Q().detail) for (let i = 0; i < 16; i++) rod(.0058, .04, M.brass, 0, .067, -.035 + i * .0145, 'x'); box(.054, .03, .035, M.dark, 0, .067, .2, .004) });
    part('bolt', () => { for (const s of [-1, 1]) box(.008, .014, .025, M.dark, s * .034, .032, -.09, .002) });
    box(.03, .05, .05, M.poly, 0, .065, -.115, .008);
    holo(-.11, .132, .086); trigger(-.005, M.poly);
    return { sightY: .132, rearZ: -.11, muzzle: [0, .01, -.3], grip: [0, -.085, -.01], fore: [-.025, -.085, -.11] } },
  m1887(k) { const { M, P, box, tube, rod, shape, part, trigger, front, rear, screws, mesh } = k, body = P(M.steel);
    tube(.017, .017, .52, M.dark, 0, .028, -.34); tube(.0135, .0135, .42, M.steel, 0, -.002, -.29); tube(.016, .016, .02, M.dark, 0, -.002, -.51);
    for (const z of [-.47, -.14]) box(.038, .068, .016, M.dark, 0, .012, z, .008);
    shape([[-.36,.018],[-.14,.018],[-.14,-.034],[-.19,-.042],[-.34,-.026]], .048, M.wood);
    shape([[-.11,-.04],[-.11,.04],[-.07,.052],[.04,.05],[.1,.016],[.095,-.046],[-.04,-.05]], .05, body);
    shape([[.09,.012],[.15,-.004],[.4,-.035],[.41,-.15],[.37,-.158],[.19,-.075],[.1,-.072],[.085,-.045]], .044, M.wood); box(.048, .125, .014, M.dark, 0, -.095, .415, .003, -.06);
    part('lever', () => { box(.014, .012, .14, M.dark, 0, -.108, .06, .004); box(.014, .06, .012, M.dark, 0, -.08, -.008, .004); box(.014, .045, .012, M.dark, 0, -.088, .128, .004, -.4); box(.014, .014, .05, M.dark, 0, -.052, -.02, .003) }, [0, -.045, -.02]);
    part('bolt', () => { box(.028, .018, .05, M.chrome, 0, .046, .028, .004); box(.012, .022, .014, M.dark, 0, .05, .08, .003, -.5) });
    part('shell', () => { tube(.0115, .0115, .048, P(material(null, '#b8261c', { r: .5 })), 0, -.06, -.04); tube(.012, .012, .014, M.brass, 0, -.06, -.012) });
    front(-.575, .074, .044); rear(-.085, .074, .046, .0065);
    box(.006, .034, .008, M.steel, 0, -.052, .03, .002, -.35); screws([[0, -.05, .056], [-.02, .04, .056], [.02, .07, .056]]);
    return { sightY: .074, rearZ: -.085, muzzle: [0, .028, -.62], grip: [0, -.075, .1], fore: [-.015, -.03, -.27], port: [0, -.05, -.03], eye: .27 } },
  famas(k) { const { M, P, box, tube, shape, part, trigger, front, rear, screws } = k, body = P(M.olive);
    shape([[-.22,-.035],[-.23,.036],[-.18,.052],[.25,.052],[.31,.03],[.315,-.09],[.25,-.095],[.19,-.045],[.07,-.04],[-.04,-.04],[-.1,-.035]], .056, body);
    box(.062, .12, .022, M.rubber, 0, -.022, .324, .006);
    tube(.012, .012, .2, M.steel, 0, .006, -.32); tube(.019, .019, .05, M.dark, 0, .006, -.42);
    box(.014, .03, .025, M.dark, 0, .066, -.17, .003); box(.014, .03, .025, M.dark, 0, .066, .12, .003); box(.026, .02, .33, M.dark, 0, .09, -.025, .008);
    for (const s of [-1, 1]) box(.006, .008, .19, M.steel, s * .024, .045, -.14, .001);
    shape([[-.02,-.04],[.024,-.04],[.05,-.15],[.0,-.158]], .036, M.poly);
    part('mag', () => { shape([[.1,-.05],[.163,-.05],[.175,-.2],[.115,-.205]], .03, M.dark) });
    part('bolt', () => { box(.014, .02, .05, M.chrome, 0, .07, -.06, .002) });
    box(.01, .008, .14, M.poly, 0, -.12, -.06, .002); box(.01, .07, .01, M.poly, 0, -.085, -.125, .002);
    front(-.165, .132, .1, true); rear(.08, .132, .1);
    box(.008, .032, .008, M.steel, 0, -.052, -.05, .002, -.3); screws([[0, -.16, .062], [0, .24, .062], [-.05, .2, .062]]);
    return { sightY: .132, rearZ: .08, muzzle: [0, .006, -.46], grip: [0, -.1, .015], fore: [-.015, -.05, -.15] } },
  xm8(k) { const { M, P, box, tube, shape, part, trigger, optic, serrations, screws } = k, body = P(M.gray);
    shape([[-.29,-.018],[-.285,.022],[-.24,.048],[.02,.06],[.11,.048],[.18,.022],[.3,.028],[.36,.03],[.375,-.09],[.31,-.098],[.23,-.045],[.14,-.028],[.06,-.035],[-.14,-.036],[-.24,-.042]], .056, body, 0, .012);
    box(.062, .11, .02, M.rubber, 0, -.03, .378, .008);
    tube(.0115, .0115, .13, M.dark, 0, .004, -.35); tube(.018, .018, .03, M.steel, 0, .004, -.425);
    shape([[.052,-.032],[.094,-.032],[.12,-.155],[.072,-.165]], .038, M.poly);
    part('mag', () => { const clear = new THREE.MeshStandardMaterial({ color: 0x40464c, transparent: true, opacity: .75, roughness: .25, metalness: .2 }); shape([[-.088,-.035],[-.022,-.035],[-.05,-.2],[-.12,-.185]], .032, clear); shape([[-.12,-.185],[-.05,-.2],[-.058,-.222],[-.128,-.208]], .036, M.poly) });
    part('bolt', () => { box(.034, .012, .04, M.dark, 0, .07, -.13, .004) });
    if (Q().detail) for (let i = 0; i < 5; i++) box(.06, .011, .012, M.dark, 0, -.004, -.22 + i * .03, .004);
    optic('x2', -.03, .1, .06); trigger(.025); serrations(.14, 6, -.002, .06, .032); screws([[0, -.02, .062], [0, .2, .062]]);
    return { sightY: .1, rearZ: .03, muzzle: [0, .004, -.45], grip: [0, -.1, .09], fore: [-.015, -.05, -.18] } },
  ak47(k) { const { M, P, box, tube, rod, shape, part, trigger, front, rear, serrations, screws } = k, body = P(M.steel);
    shape([[-.14,-.042],[-.14,.03],[.13,.03],[.135,-.042]], .048, body);
    shape([[-.11,.03],[-.11,.05],[-.09,.06],[.11,.06],[.135,.03]], .044, P(M.dark));
    serrations(-.07, 4, .06, .046, .006);
    tube(.0115, .0115, .34, M.steel, 0, .014, -.31); tube(.013, .013, .17, M.dark, 0, .05, -.22); tube(.017, .016, .045, M.dark, 0, .014, -.5); box(.02, .012, .03, M.steel, 0, .03, -.515, .002, .5);
    shape([[-.3,-.026],[-.29,.012],[-.14,.012],[-.14,-.032]], .056, M.wood); shape([[-.29,.036],[-.29,.066],[-.16,.066],[-.16,.036]], .042, M.wood);
    box(.042, .06, .022, M.dark, 0, .026, -.305, .008);
    part('mag', () => { shape([[-.102,-.04],[-.034,-.04],[-.052,-.11],[-.085,-.17],[-.135,-.218],[-.185,-.178],[-.145,-.13],[-.118,-.09]], .032, P(M.dark)); if (Q().detail) for (const y of [-.08, -.12]) box(.036, .006, .05, M.steel, 0, y, -.09 - (-.06 - y) * .55, .001, -.45) });
    shape([[.052,-.042],[.092,-.042],[.135,-.15],[.085,-.163]], .034, M.wood);
    shape([[.135,.022],[.2,.012],[.38,-.012],[.39,-.125],[.35,-.13],[.18,-.05],[.135,-.04]], .04, M.wood); box(.044, .125, .012, M.dark, 0, -.068, .392, .002, -.04);
    part('bolt', () => { rod(.007, .03, M.chrome, .037, .036, -.02, 'x'); rod(.01, .012, M.dark, .056, .036, -.02, 'x') });
    front(-.47, .098, .026, true); rear(-.115, .098, .062);
    trigger(.02); screws([[-.02, -.08, .052], [-.02, .1, .052], [.0, .05, .052]]);
    return { sightY: .098, rearZ: -.115, muzzle: [0, .014, -.54], grip: [0, -.1, .09], fore: [-.015, -.035, -.23] } },
  m4a1(k) { const { M, P, box, tube, shape, part, trigger, rail, front, peep, serrations, screws, rod } = k, body = P(M.dark);
    shape([[-.13,-.01],[-.13,.048],[.12,.048],[.13,.02],[.13,-.01]], .046, body);
    shape([[-.12,-.01],[.13,-.01],[.125,-.042],[.05,-.048],[-.02,-.072],[-.1,-.072],[-.108,-.035]], .042, P(M.steel));
    rail(-.12, .115, .053);
    box(.056, .056, .22, P(M.poly), 0, .016, -.245, .014); rail(-.35, -.14, .05); for (const s of [-1, 1]) box(.008, .02, .2, M.dark, s * .03, .016, -.245, .001); box(.022, .008, .2, M.dark, 0, -.016, -.245, .001);
    tube(.0105, .0105, .19, M.steel, 0, .016, -.45); tube(.0155, .0155, .05, M.dark, 0, .016, -.565); if (Q().detail) for (const s of [-1, 1]) box(.032, .004, .012, M.steel, 0, .016 + s * .008, -.56, .001);
    part('mag', () => { shape([[-.092,-.05],[-.032,-.05],[-.048,-.14],[-.072,-.205],[-.132,-.188],[-.11,-.13]], .03, M.steel); if (Q().detail) box(.034, .1, .008, M.dark, 0, -.12, -.084, .001, .2) });
    shape([[.055,-.04],[.092,-.04],[.128,-.148],[.08,-.158]], .034, M.rubber);
    tube(.018, .018, .16, M.dark, 0, .02, .21);
    shape([[.2,.042],[.36,.042],[.37,-.1],[.34,-.105],[.3,-.045],[.21,-.005]], .042, P(M.poly)); box(.046, .135, .014, M.rubber, 0, -.032, .376, .004);
    part('bolt', () => { box(.046, .014, .016, M.steel, 0, .042, .137, .003); box(.014, .01, .03, M.dark, 0, .046, .123, .002) });
    box(.004, .022, .06, M.steel, .025, .02, -.02, .001);
    front(-.34, .112, .058, true); peep(.085, .112, .058);
    trigger(.018); serrations(-.33, 3, -.016, .03, .006); screws([[-.02, -.05, .05], [-.02, .09, .05]]);
    return { sightY: .112, rearZ: .085, muzzle: [0, .016, -.6], grip: [0, -.1, .09], fore: [-.015, -.025, -.24] } },
  scar(k) { const { M, P, box, tube, shape, part, trigger, rail, optic, screws, rod } = k, body = P(M.tan);
    shape([[-.33,-.008],[-.33,.042],[-.31,.052],[.13,.052],[.14,.03],[.14,-.012],[.02,-.02],[-.14,-.02]], .056, body);
    rail(-.31, .12, .057);
    shape([[-.13,-.018],[.135,-.012],[.125,-.045],[.05,-.048],[-.01,-.072],[-.1,-.072],[-.115,-.04]], .046, P(M.poly));
    box(.05, .022, .17, M.tan, 0, -.022, -.225, .006);
    tube(.0115, .0115, .14, M.steel, 0, .014, -.39); tube(.02, .018, .065, M.dark, 0, .014, -.49); if (Q().detail) for (let i = 0; i < 3; i++) box(.044, .005, .006, M.steel, 0, .03, -.47 - i * .016, .001);
    part('mag', () => { shape([[-.098,-.05],[-.028,-.05],[-.042,-.19],[-.112,-.182]], .032, M.tan); box(.036, .012, .076, M.dark, 0, -.195, -.078, .002, .1) });
    shape([[.055,-.04],[.095,-.04],[.13,-.148],[.082,-.158]], .036, M.poly);
    shape([[.14,.045],[.2,.04],[.22,.052],[.37,.052],[.385,-.11],[.34,-.115],[.3,-.05],[.18,-.015],[.14,-.01]], .044, body); box(.05, .15, .016, M.rubber, 0, -.035, .392, .005); box(.05, .016, .09, M.rubber, 0, .058, .3, .004);
    part('bolt', () => { rod(.007, .035, M.dark, -.044, .028, -.14, 'x') });
    optic('x4', -.03, .106, .061); trigger(.02); screws([[0, -.26, .062], [0, -.12, .062], [-.03, .09, .05], [.02, .15, .05]]);
    if (Q().detail) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) box(.004, .012, .022, M.dark, s * .029, .018, -.28 + i * .035, .001);
    return { sightY: .106, rearZ: .06, muzzle: [0, .014, -.54], grip: [0, -.1, .09], fore: [-.015, -.04, -.23] } },
  groza(k) { const { M, P, box, tube, shape, part, trigger, front, rear, screws, rod } = k, body = P(M.poly);
    shape([[-.17,-.02],[-.18,.042],[-.14,.056],[.27,.056],[.3,.025],[.3,-.09],[.23,-.095],[.17,-.045],[.08,-.035],[-.06,-.035],[-.12,-.02]], .056, body);
    box(.062, .12, .02, M.rubber, 0, -.022, .31, .006);
    shape([[-.17,.02],[-.17,.056],[-.06,.056],[-.05,.02]], .06, P(M.steel));
    tube(.012, .012, .14, M.steel, 0, .018, -.25); tube(.018, .018, .045, M.dark, 0, .018, -.33);
    tube(.029, .029, .17, P(M.dark), 0, -.05, -.21); tube(.034, .034, .025, M.steel, 0, -.05, -.295); box(.02, .02, .05, M.dark, 0, -.02, -.19);
    box(.014, .045, .024, M.dark, 0, .075, -.15, .003); box(.014, .045, .024, M.dark, 0, .075, .11, .003); box(.024, .016, .29, P(M.steel), 0, .096, -.02, .006);
    shape([[-.02,-.035],[.024,-.035],[.05,-.145],[.0,-.152]], .036, M.wood);
    part('mag', () => { shape([[.095,-.045],[.16,-.045],[.15,-.13],[.11,-.2],[.052,-.17],[.085,-.11]], .032, M.dark) });
    part('bolt', () => { rod(.007, .03, M.chrome, -.04, .032, .02, 'x') });
    front(-.135, .136, .104, true); rear(.085, .136, .104);
    box(.008, .032, .008, M.steel, 0, -.052, -.045, .002, -.3); screws([[0, -.1, .062], [0, .2, .062], [-.04, .24, .062]]);
    return { sightY: .136, rearZ: .085, muzzle: [0, .018, -.36], grip: [0, -.095, .015], fore: [-.02, -.085, -.2] } },
  awm(k) { const { M, P, box, tube, rod, shape, part, trigger, screws, mesh } = k, body = P(M.olive);
    shape([[-.27,-.008],[-.26,.03],[.14,.03],[.16,.012],[.42,.014],[.43,-.13],[.39,-.138],[.27,-.085],[.2,-.14],[.13,-.145],[.1,-.05],[-.04,-.048],[-.25,-.04]], .058, body, 0, .008);
    box(.064, .15, .024, M.rubber, 0, -.06, .436, .008); box(.05, .02, .12, M.poly, 0, .024, .3, .006);
    tube(.014, .017, .52, M.dark, 0, .018, -.52); tube(.022, .022, .07, M.steel, 0, .018, -.815); if (Q().detail) for (let i = 0; i < 3; i++) box(.05, .01, .01, M.dark, 0, .018, -.79 - i * .02, .001);
    tube(.022, .022, .2, M.steel, 0, .028, -.04);
    for (const s of [-1, 1]) { box(.012, .012, .22, M.dark, s * .03, -.035, -.37, .002); box(.018, .018, .02, M.rubber, s * .03, -.035, -.49, .004) }
    part('mag', () => { box(.038, .07, .095, M.dark, 0, -.072, -.03, .006) });
    part('bolt', () => { rod(.008, .06, M.chrome, -.05, .028, .06, 'x'); const b = mesh(new THREE.SphereGeometry(.014, 10, 8), M.dark, -.085, .028, .06); b.userData.keepShape = true; tube(.016, .016, .06, M.chrome, 0, .028, .085) }, [0, .028, .06]);
    /* luneta */
    const y = .118; tube(.021, .021, .22, M.dark, 0, y, -.03); tube(.034, .023, .075, M.dark, 0, y, -.175); tube(.025, .029, .06, M.dark, 0, y, .105);
    tube(.031, .031, .004, M.lens, 0, y, -.214); tube(.022, .022, .004, M.lens, 0, y, .136);
    rod(.012, .03, M.steel, 0, y + .028, -.02); rod(.012, .03, M.steel, -.028, y, -.02, 'x');
    for (const z of [-.11, .045]) box(.026, .06, .022, M.steel, 0, .066, z, .004);
    shape([[.07,-.048],[.11,-.048],[.14,-.125],[.11,-.13]], .04, M.rubber);
    trigger(.055); screws([[-.01, -.2, .064], [-.01, .14, .064], [-.06, .38, .064]]);
    return { sightY: y, rearZ: .136, muzzle: [0, .018, -.86], grip: [0, -.085, .12], fore: [-.015, -.04, -.22] } }
};

const GUNS = new Map();
/* modelo pronto (em cache); as cópias compartilham geometria e material */
function makeGun(key, skinId) {
  const id = key + '|' + (skinId || '') + '|' + qIndex();
  let proto = GUNS.get(id);
  if (!proto) {
    const k = gunKit(skinId), info = (GUN[key] || GUN.m4a1)(k);
    for (const g of k.root.children) { const keep = []; g.traverse(o => { if (o.isMesh && o.userData.keepShape) keep.push(o) }); keep.forEach(o => o.userData.keep = true); mergeMeshes(g, 6, false) }
    k.root.traverse(o => { if (o.isMesh) { o.userData.shared = true; o.castShadow = true } });
    info.len = D.WEAPONS[key].len; info.key = key; info.sight = D.WEAPONS[key].sight;
    k.root.userData = info; proto = k.root; GUNS.set(id, proto);
  }
  const c = proto.clone(true); c.userData = proto.userData;
  const sh = c.getObjectByName('shell'); if (sh) sh.visible = false;
  c.traverse(o => { if (o.name) o.userData = { home: o.position.clone(), rot: o.rotation.clone() } });
  return c;
}
function clearGunCache() { for (const p of GUNS.values()) p.traverse(o => o.isMesh && o.geometry.dispose()); GUNS.clear(); for (const m of SKINTEX.values()) { bury(m.map); m.dispose() } SKINTEX.clear() }
