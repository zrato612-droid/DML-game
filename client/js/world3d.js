/* Desenho dos mapas a partir dos mesmos dados de colisão do servidor. Só o mapa em uso fica na memória. */
'use strict';
let mapGroup = null, mapId = '', mapWorld = null, mapSun = null;

const SKY = {};
function skyDome(color) {
  const g = new THREE.SphereGeometry(190, 24, 12), pos = g.attributes.position, cols = [], top = new THREE.Color(color).multiplyScalar(.62), mid = new THREE.Color(color), low = new THREE.Color(color).lerp(new THREE.Color(0xffffff), .35), c = new THREE.Color();
  top.b = Math.min(1, top.b * 1.25);
  for (let i = 0; i < pos.count; i++) { const h = pos.getY(i) / 190; h > .25 ? c.copy(mid).lerp(top, Math.min(1, (h - .25) / .6)) : c.copy(low).lerp(mid, Math.max(0, h) / .25); cols.push(c.r, c.g, c.b) }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); m.renderOrder = -10; m.userData.keep = true; m.userData.isSky = true; m.frustumCulled = false; return m;
}
function seeded(str) { let s = 9; for (const c of str) s = (s * 31 + c.charCodeAt(0)) % 2147483646 + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647 }

/* peças auxiliares: sempre dentro da caixa de colisão (o que se vê é o que bloqueia) */
function buildMap(id, csMode) {
  const m = D.MAPS[id], S = m.size || 64, H = S / 2, big = S > 100, q = Q(), root = new THREE.Group(), statics = new THREE.Group(), R = seeded(id);
  const rr = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0];
  const add = (geo, mat, x, y, z, o) => { const e = new THREE.Mesh(geo, mat); e.position.set(x, y, z); if (o) { if (o.ry) e.rotation.y = o.ry; if (o.rx) e.rotation.x = o.rx; if (o.rz) e.rotation.z = o.rz; if (o.own) e.userData.ownUV = true } statics.add(e); return e };
  const box = (w, h, d, mat, x, y, z, o) => add(geoBox(w, h, d), mat, x, y, z, o);
  const cyl = (a, b, h, mat, x, y, z, o, seg) => add(geoCyl(a, b, h, seg), mat, x, y, z, o);
  /* caixa com textura própria repetida na proporção da peça */
  const tbox = (w, h, d, mat, x, y, z, unit = 3) => {
    const g = geoBox(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * Math.max(1, Math.round(dims[f][0] / unit)), uv.getY(k) * Math.max(1, Math.round(dims[f][1] / unit))) }
    const e = add(g, mat, x, y, z); e.userData.ownUV = true; return e;
  };
  const metal = (c, r = .45, mt = .7) => material('metal', c, { r, m: mt, cap: 256 }), flat = (c, r = .8, mt = 0) => material(null, c, { r, m: mt });
  const dark = metal('#2a2f33'), glass = material(null, '#16222c', { r: .12, m: .85 }), rubber = flat('#141414', .95), lamp = new THREE.MeshBasicMaterial({ color: 0xffefc0 });
  const trim = flat('#3b3f42', .7, .3), foliage = material('foliage', '#3f6b2c', { r: .95, cap: 256 }), bark = material('bark', '#5a4330', { cap: 256 });

  /* ----- céu, luz ----- */
  setColorQuant(big && q.far <= 100 ? 48 : 0);
  scene.background = new THREE.Color(m.sky);
  scene.fog = new THREE.Fog(new THREE.Color(m.sky).lerp(new THREE.Color(0xffffff), .2), q.far * .28, q.far);
  root.add(skyDome(m.sky));
  const snow = m.ground === 'snow';
  root.add(new THREE.HemisphereLight(0xf4f8ff, snow ? 0x8a96a8 : 0x5a4a38, q.tone ? .62 : .78));
  const sun = new THREE.DirectionalLight(m.ground === 'sand' ? 0xffe7c0 : snow ? 0xf0f6ff : 0xfff0d8, q.tone ? 1.55 : 1.05);
  sun.position.set(26, 48, 14); sun.castShadow = q.shadow > 0;
  if (sun.castShadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 130 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03 }
  root.add(sun); root.add(sun.target); mapSun = sun; sun.userData.follow = big; sun.userData.sx = sun.userData.sz = 1e9;

  /* ----- chão ----- */
  const ground = surface(m.ground === 'concrete' ? 'concrete' : m.ground, m.fl), tile = m.ground === 'concrete' ? 4 : 6;
  const flat2 = (w, d, mat, x, y, z, rep) => { const g = new THREE.PlaneGeometry(w, d); if (rep) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / rep, uv.getY(i) * d / rep) } const e = add(g, mat, x, y, z, { rx: -Math.PI / 2, own: true }); return e };
  const floorMat = material(m.ground, m.fl, { r: snow ? .7 : .96 });
  flat2(S, S, floorMat, 0, 0, 0, tile);
  flat2(S + 316, S + 316, material(m.ground, '#' + new THREE.Color(m.fl).multiplyScalar(.72).getHexString(), { r: 1, cap: 256 }), 0, -.06, 0, 8);
  if (m.road === 'big') {
    /* estrada principal norte-sul e travessia leste-oeste do mapa grande */
    const asphalt = material('asphalt', '#3a3c40', { r: .95 }), paint = flat('#d8c040', .8), white = flat('#d8d8d0', .8);
    for (const [mt, f] of [[asphalt, -2], [paint, -4], [white, -4]]) Object.assign(mt, { polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f });   // sem cintilar de longe (profundidade em 400 m)
    flat2(10, S - 2, asphalt, 0, .008, 0, 6); flat2(S - 2, 10, asphalt, 0, .012, 0, 6);
    for (let i = -H + 6; i <= H - 6; i += 6) if (Math.abs(i) > 8) { flat2(.22, 2.6, paint, 0, .022, i); flat2(2.6, .22, paint, i, .026, 0) }
    for (const s of [-1, 1]) for (let i = -3.5; i <= 3.5; i += 1.2) { flat2(.55, 2.4, white, i, .03, s * 7.5); flat2(2.4, .55, white, s * 7.5, .03, i) }
  }
  if (m.road === true) {
    const asphalt = material('asphalt', '#33353a', { r: .95 });
    flat2(8, 64, asphalt, 0, .008, 0, 6); flat2(64, 8, asphalt, 0, .012, 0, 6);
    const paint = flat('#d8c040', .8), white = flat('#d8d8d0', .8);
    for (let i = -28; i <= 28; i += 4) if (Math.abs(i) > 5) { flat2(.22, 2, paint, 0, .022, i); flat2(2, .22, paint, i, .026, 0) }
    for (const s of [-1, 1]) for (let i = -3; i <= 3; i += 1.2) { flat2(.55, 2.2, white, i, .03, s * 6); flat2(2.2, .55, white, s * 6, .03, i) }
  }
  if (m.ln && !m.road) { const ln = flat(m.ln, .7); for (const s of [-1, 1]) { flat2(.14, 56, ln, s * 24.5, .015, 0); flat2(49, .14, ln, 0, .016, s * 15) } }

  /* ----- muros da arena ----- */
  const wh = m.wh + (m.cs ? 1 : 2);
  const wallKind = m.indoor ? 'corrugated' : m.ground === 'sand' ? 'plaster' : m.cs && m.deco === 'urban' ? 'brick' : 'concrete';
  const wallMat = material(wallKind, m.wl, { r: .92 });
  for (const [x, z, w, d] of [[0,-H,S + 2,2],[0,H,S + 2,2],[-H,0,2,S - 2],[H,0,2,S - 2]]) {
    tbox(w, wh, d, wallMat, x, wh / 2, z, 4);
    box(w + .2, .25, d + .2, trim, x, wh + .12, z);
    const long = w > d;
    for (let i = -(H - 4); i <= H - 4; i += big ? 24 : 8) { const px = long ? i : x - Math.sign(x) * 1.05, pz = long ? z - Math.sign(z) * 1.05 : i; box(long ? .6 : .18, wh, long ? .18 : .6, trim, px, wh / 2, pz) }
  }

  /* ----- obstáculos ----- */
  const facadeKind = m.deco === 'ruins' ? 'ruin' : 'facade';
  const bush = (x, y, z, s) => { for (let i = 0; i < 3; i++) add(new THREE.IcosahedronGeometry(s * rr(.6, 1), q.detail ? 1 : 0), foliage, x + rr(-s, s) * .5, y + rr(0, s * .4), z + rr(-s, s) * .5, { ry: rr(0, 3) }) };
  const tree = (x, z, s = 1) => { const h = rr(2.6, 3.8) * s; cyl(.12 * s, .22 * s, h, bark, x, h / 2, z); if (m.deco === 'desert') { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; box(1.8 * s, .06, .4 * s, foliage, x + Math.cos(a) * .8 * s, h - .1, z + Math.sin(a) * .8 * s, { ry: -a, rz: -.35 }) } } else if (snow || m.deco === 'forest') { for (let i = 0; i < 3; i++) add(new THREE.ConeGeometry((1.5 - i * .35) * s, 1.5 * s, q.detail ? 9 : 6), foliage, x, h - .5 * s + i * .85 * s, z); if (snow) add(new THREE.ConeGeometry(.45 * s, .5 * s, 6), flat('#eef4fa'), x, h + 1.85 * s, z) } else { for (let i = 0; i < 4; i++) add(new THREE.IcosahedronGeometry(rr(.8, 1.2) * s, q.detail ? 1 : 0), foliage, x + rr(-.7, .7) * s, h + rr(-.1, .7) * s, z + rr(-.7, .7) * s) } };

  for (const [x, z, w, d, h, color, t, y0 = 0] of m.all) {
    const y = y0 + h / 2, long = w >= d;
    if (t === 'b') {
      const fm = material(facadeKind, color, { r: .85 });
      tbox(w, h, d, fm, x, y, z, 3.4);
      /* telhado, platibanda, porta e aparelhos */
      box(w + .24, .22, d + .24, trim, x, y0 + h - .05, z);
      if (m.deco === 'ruins') for (let i = 0; i < 6; i++) box(rr(.4, 1.2), rr(.2, .9), rr(.3, .8), fm, x + rr(-w / 2 + .6, w / 2 - .6), y0 + h + .2, z + rr(-d / 2 + .5, d / 2 - .5), { ry: rr(0, 3) });
      else { for (const [a, b, lw, ld] of [[0, -d / 2, w, .18], [0, d / 2, w, .18], [-w / 2, 0, .18, d], [w / 2, 0, .18, d]]) box(lw, .45, ld, trim, x + a, y0 + h + .25, z + b);
        if (q.detail) { box(1, .5, .8, metal('#9aa0a4'), x + rr(-w / 4, w / 4), y0 + h + .28, z + rr(-d / 4, d / 4)); cyl(.12, .12, 1.1, dark, x + w * .3, y0 + h + .55, z - d * .3) } }
      const face = z < 0 ? 1 : -1;
      box(1.15, 2.1, .08, material('wood', '#4a3424', { r: .7, cap: 256 }), x, y0 + 1.05, z + face * (d / 2 + .03));
      box(1.4, .14, .5, flat(m.ground === 'sand' ? '#8a5a34' : '#5a3a3a'), x, y0 + 2.32, z + face * (d / 2 + .2), { rx: face * .22 });
      if (q.detail > 1) { box(.7, .45, .35, metal('#c8ccd0'), x + w * .28, y0 + 2.7, z + face * (d / 2 + .16)); cyl(.05, .05, h - .4, dark, x - w / 2 - .07, y0 + h / 2, z + face * d * .35) }
    } else if (t === 'c') {
      const cm = material('corrugated', color, { r: .55, m: .35 });
      tbox(w, h, d, cm, x, y, z, h);
      const e = metal('#31363a', .5, .6);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(.13, h + .02, .13, e, x + sx * (w / 2 - .05), y, z + sz * (d / 2 - .05));
      for (const sz of [-1, 1]) { box(w, .1, .1, e, x, y0 + h - .04, z + sz * (d / 2 - .04)); box(w, .1, .1, e, x, y0 + .06, z + sz * (d / 2 - .04)) }
      for (const sx of [-1, 1]) { box(.1, .1, d, e, x + sx * (w / 2 - .04), y0 + h - .04, z); box(.1, .1, d, e, x + sx * (w / 2 - .04), y0 + .06, z) }
      if (q.detail) for (const off of [-.3, .3]) { const lx = long ? x + w / 2 + .03 : x + off * w * .5, lz = long ? z + off * d * .5 : z + d / 2 + .03; cyl(.03, .03, h * .85, e, lx, y, lz) }
    } else if (t === 'k') {
      const km = material('crate', color, { r: .8 });
      tbox(w, h, d, km, x, y, z, Math.max(w, h));
      if (q.detail > 1) for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(.09, h + .03, .09, dark, x + sx * (w / 2 - .02), y, z + sz * (d / 2 - .02));
    } else if (t === 't') {
      const r = Math.min(w, d) / 2 * .94, tm = material('metal', color, { r: .42, m: .55 });
      if (h < 1.6) { if (w > 3) { cyl(r, r * 1.04, h * .75, material('concrete', color, { cap: 512 }), x, y0 + h * .375, z, 0, 24); cyl(r * .82, r * .82, .04, material(null, '#3a7a9a', { r: .1, m: .3 }), x, y0 + h * .76, z, 0, 24) } else { cyl(r, r, h, tm, x, y, z); for (const k of [.18, .5, .82]) cyl(r + .025, r + .025, .06, dark, x, y0 + h * k, z) } }
      else { cyl(r, r, h, tm, x, y, z, 0, 22); for (const k of [.08, .36, .66, .94]) cyl(r + .06, r + .06, .12, dark, x, y0 + h * k, z, 0, 22); cyl(r * .25, r * .95, .55, tm, x, y0 + h + .27, z, 0, 22);
        if (q.detail) { for (const s of [-.24, .24]) box(.05, h, .05, dark, x + s, y, z + (z > 0 ? -r - .09 : r + .09)); for (let k = .4; k < h; k += .34) box(.52, .03, .03, dark, x, y0 + k, z + (z > 0 ? -r - .09 : r + .09)) } }
    } else if (t === 'w') {
      const kind = m.deco === 'desert' || m.deco === 'ruins' ? 'brick' : m.deco === 'snow' ? 'concrete' : 'concrete';
      tbox(w, h, d, material(kind, color, { r: .93 }), x, y, z, 2.4);
      box(w + .08, .12, d + .08, trim, x, y0 + h + .02, z);
      if (m.deco === 'ruins') for (let i = 0; i < 4; i++) box(rr(.3, .6), rr(.15, .45), Math.min(w, d), material(kind, color, {}), x + (long ? rr(-w / 2 + .3, w / 2 - .3) : 0), y0 + h + .1, z + (long ? 0 : rr(-d / 2 + .3, d / 2 - .3)));
    } else if (t === 'T') {
      /* árvore: só o tronco bloqueia (copa acima da cabeça) */
      const sc = h / 4.6, th = h + 1.4;
      cyl(.3 * sc + .08, .44 * sc + .08, th, bark, x, th / 2, z, 0, q.detail ? 7 : 5);
      for (let i = 0, n = q.detail > 1 ? 4 : 3; i < n; i++) add(new THREE.IcosahedronGeometry(rr(1.5, 2.3) * sc, 0), foliage, x + rr(-1, 1) * sc, h + rr(.4, 2.2) * sc, z + rr(-1, 1) * sc, { ry: rr(0, 3) });
    } else if (t === 'v') {
      const paint = material('metal', color, { r: .35, m: .55, cap: 256 }), bus = h > 2.7, L = long ? w : d, W = long ? d : w;
      const part = (lw, lh, lv, mat, along, up, side = 0, o) => long ? box(lv, lh, lw, mat, x + along, y0 + up, z + side, o) : box(lw, lh, lv, mat, x + side, y0 + up, z + along, o);
      part(W, h * .42, L, paint, 0, h * .38);
      part(W * .94, h * .41, L * (bus ? .96 : .56), paint, bus ? 0 : L * .08, h * .795);
      part(W * .96, h * .22, L * (bus ? .9 : .48), glass, bus ? 0 : L * .08, h * .8);
      part(W * .88, .05, L * (bus ? .92 : .5), paint, bus ? 0 : L * .08, h * .99);
      part(W * 1.0, h * .12, .12, dark, -L / 2 + .06, h * .25); part(W * 1.0, h * .12, .12, dark, L / 2 - .06, h * .25);
      for (const s of [-1, 1]) { part(.3, .14, .04, lamp, -L / 2 + .02, h * .44, s * W * .34); part(.26, .14, .04, flat('#a01c14'), L / 2 - .02, h * .44, s * W * .34) }
      const wr = Math.min(.48, h * .24);
      for (const a of bus ? [-.36, .18, .36] : [-.33, .33]) for (const s of [-1, 1]) { const px = long ? x + a * L : x + s * (W / 2 - .14), pz = long ? z + s * (W / 2 - .14) : z + a * L, o = long ? { rx: Math.PI / 2 } : { rz: Math.PI / 2 }; cyl(wr, wr, .3, rubber, px, y0 + wr, pz, o); cyl(wr * .5, wr * .5, .33, metal('#8a9096'), px, y0 + wr, pz, o) }
    } else if (t === 's') {
      const sm = material('sandbag', color, { r: 1 }), bl = big ? 1.25 : .85, bh = big ? .42 : .32, rows = Math.ceil(h / bh), nx = Math.max(1, Math.round(w / bl)), nz = Math.max(1, Math.round(d / bl));
      for (let j = 0; j < rows; j++) for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
        if (j < rows - 1 && i > 0 && i < nx - 1 && k > 0 && k < nz - 1) continue;
        const e = add(new THREE.SphereGeometry(.5, q.detail && !big ? 9 : 6, q.detail && !big ? 6 : 4), sm, x - w / 2 + (i + .5) * w / nx + (j % 2 && long ? .12 : 0), y0 + (j + .5) * h / rows, z - d / 2 + (k + .5) * d / nz + (j % 2 && !long ? .12 : 0));
        e.scale.set(w / nx * 1.08, h / rows * 1.25, d / nz * 1.04); e.rotation.y = rr(-.08, .08);
      }
    } else if (t === 'm') {
      const mm = material('hazard', color, { r: .5, m: .45 });
      tbox(w, h * .86, d, mm, x, y0 + h * .43, z, Math.max(1.6, h));
      box(w * .7, h * .14, d * .7, metal('#4a5056'), x, y0 + h * .93, z);
      for (let i = 0; i < 2; i++) cyl(.12, .12, long ? w * .8 : d * .8, metal('#9aa0a4'), x + (long ? 0 : (i - .5) * w * .5), y0 + h * .95, z + (long ? (i - .5) * d * .5 : 0), long ? { rz: Math.PI / 2 } : { rx: Math.PI / 2 });
      box(.12, .12, .04, new THREE.MeshBasicMaterial({ color: 0x3cff6a }), x - w * .3, y0 + h * .6, z + (z <= 0 ? d / 2 + .02 : -d / 2 - .02));
    } else if (t === 'x') {
      const xm = material(m.deco === 'ruins' || m.deco === 'desert' ? 'brick' : 'concrete', color, {});
      if (h >= 6 && w >= 2.5) { const s = material('wood', '#6a5538', { cap: 512 }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(.28, h * .66, .28, s, x + sx * (w / 2 - .14), y0 + h * .33, z + sz * (d / 2 - .14));
        box(w, .2, d, s, x, y0 + h * .66, z); tbox(w * .96, h * .16, d * .96, material('corrugated', color, { r: .7 }), x, y0 + h * .75, z, 1.5); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(.14, h * .14, .14, s, x + sx * w * .44, y0 + h * .89, z + sz * d * .44); add(new THREE.ConeGeometry(w * .82, h * .12, 4), metal('#4a5048'), x, y0 + h * 1.02, z, { ry: Math.PI / 4 });
        for (let i = 0; i < 6; i++) { const f = i / 6; box(w * .9, .08, .08, s, x, y0 + f * h * .6 + .4, z + (i % 2 ? 1 : -1) * (d / 2 - .14)) }
        tbox(w, h * .66, d, material('canvasCloth', '#4f5a40', {}), x, y0 + h * .33, z, 2).scale.set(.82, 1, .82) }
      else { tbox(w, h, d, xm, x, y, z, 1.6); box(w + .2, .2, d + .2, trim, x, y0 + h, z); box(w + .3, .35, d + .3, trim, x, y0 + .17, z) }
    } else if (t === 'r') {
      const rm = material('rock', color, {});
      tbox(w * .8, h * .55, d * .8, rm, x, y0 + h * .27, z, 1.4);
      for (let i = 0; i < 9; i++) add(new THREE.DodecahedronGeometry(rr(.3, .62), 0), rm, x + rr(-w / 2 + .45, w / 2 - .45), y0 + rr(h * .25, h - .35), z + rr(-d / 2 + .45, d / 2 - .45), { ry: rr(0, 3), rx: rr(0, 3) });
      if (q.detail) for (let i = 0; i < 3; i++) box(rr(1, 2), .09, .09, metal('#6a4a34'), x + rr(-.5, .5), y0 + h * .8, z + rr(-.5, .5), { ry: rr(0, 3), rz: rr(-.6, .6) });
    } else if (t === 'h') {
      const hm = material('canvasCloth', color, { r: 1 }), wallH = h * .62;
      tbox(w, wallH, d, hm, x, y0 + wallH / 2, z, 2);
      const g = new THREE.CylinderGeometry(1, 1, 1, 3, 1); g.rotateZ(Math.PI / 2); g.rotateX(-Math.PI / 2);
      const roof = add(g, hm, x, y0 + wallH + (h - wallH) / 3, z, long ? {} : { ry: Math.PI / 2 }); roof.scale.set(long ? w : d, (h - wallH) / 1.5, (long ? d : w) / 1.732);
      const face = z < 0 ? 1 : -1; box(1.2, wallH * .9, .06, flat('#2a2218', 1), x, y0 + wallH * .45, z + face * (d / 2 + .02));
    } else if (t === 'g') {
      tbox(w, h * .85, d, material('concrete', color, { cap: 512 }), x, y0 + h * .425, z, 2);
      box(w - .2, .08, d - .2, material('dirt', '#4a3a28', { cap: 256 }), x, y0 + h * .86, z);
      if (m.deco === 'urban' && w <= 3.2) { for (let i = -1; i <= 1; i++) bush(x + i * w * .28, y0 + h * .9, z, .32) }
      else { bush(x - w * .25, y0 + h * .9, z, .45); bush(x + w * .25, y0 + h * .9, z, .4); if (w >= 4) tree(x + 1.4, z + 1.4, .9) }
    } else if (t === 'p') {
      tbox(w, h, d, material('concrete', color, { cap: 512 }), x, y, z, 2);
      for (const [a, b, lw, ld] of [[0, -d / 2 + .08, w, .16], [0, d / 2 - .08, w, .16], [-w / 2 + .08, 0, .16, d - .32], [w / 2 - .08, 0, .16, d - .32]]) box(lw, .02, ld, flat('#e8b020', .7), x + a, y0 + h + .011, z + b);
    }
  }

  /* ----- bases das equipes ----- */
  if (m.cs && (!m.big || csMode)) D.csSpawns(id).forEach((_, i) => {
    const s = i ? 1 : -1, col = i ? 0xff453a : 0x2f9bff, bs = D.baseOf(id);
    const paint = (w, d, z, op) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); p.rotation.x = -Math.PI / 2; p.position.set(0, .04 + op * .01, s * z); p.userData.keep = true; root.add(p) };
    paint(bs.w, bs.d, bs.z, .2); paint(bs.w, .35, bs.z - bs.d / 2 - .15, .85);
    const flag = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
    for (const fx of [-bs.w / 2 - .5, bs.w / 2 + .5]) { cyl(.07, .09, 5, metal('#50565c'), fx, 2.5, s * (bs.z + bs.d * .42)); box(1.7, .95, .04, flag, fx + .92, 4.4, s * (bs.z + bs.d * .42)) }
  });

  /* ----- galpão coberto ----- */
  if (m.indoor) { for (let i = -24; i <= 24; i += 12) { box(64, .4, .6, metal('#39414a'), 0, 8.6, i); for (const lx of [-16, 0, 16]) { box(1.8, .14, .5, lamp, lx, 8.3, i + 6); box(2, .1, .7, dark, lx, 8.42, i + 6) } } box(64, .4, 64, flat('#262b31', .9, .2), 0, 9.1, 0).userData.noShadow = true }

  /* ----- vegetação, pedras, entulho e cenário além dos muros ----- */
  const world = new D.World(id);
  const freeSpot = (margin = 1) => { for (let k = 0; k < 30; k++) { const x = rr(-(H - 2), H - 2), z = rr(-(H - 2), H - 2); if (!world.blocked(x, z, 0) && !world.blocked(x + margin, z, 0) && !world.blocked(x - margin, z, 0) && !world.blocked(x, z + margin, 0) && !world.blocked(x, z - margin, 0) && !(Math.abs(z) > (big ? 134 : 23) && Math.abs(x) < (big ? 18 : 9))) return [x, z] } return null };
  if (q.deco > 0) {
    const dk = m.deco;
    const tuftCount = Math.round((big ? 2600 : ({ forest: 260, ruins: 240, snow: 40, desert: 90, urban: 50, port: 20, industrial: 40, training: 30 }[dk] || 40)) * q.deco);
    if (tuftCount) {
      const blade = new THREE.ConeGeometry(.05, .34, 3); blade.translate(0, .15, 0);
      const parts = []; for (let i = 0; i < 5; i++) { const g = blade.clone(); g.rotateZ((i - 2) * .28); g.rotateY(i * 1.9); g.translate(Math.cos(i * 2.4) * .08, 0, Math.sin(i * 2.4) * .08); parts.push(g.toNonIndexed()) }
      const merged = new THREE.BufferGeometry(); for (const a of ['position', 'normal']) { const arr = []; parts.forEach(g => arr.push(...g.attributes[a].array)); merged.setAttribute(a, new THREE.Float32BufferAttribute(arr, 3)) }
      /* o three r128 usa a esfera da geometria (1 tufo) para decidir o que desenhar: damos a ela o tamanho do bloco de mapa, senão tudo some quando a origem sai da tela */
      const chunk = big ? 100 : S; merged.boundingSphere = new THREE.Sphere(new THREE.Vector3(), chunk * .72);
      const col = { desert: '#b39a55', snow: '#8d9a8a', ruins: '#617a38' }[dk] || '#4f7436', mat = new THREE.MeshLambertMaterial({ color: col }), lim = H - 1.4, groups = new Map();
      for (let i = 0; i < tuftCount; i++) {
        let x = rr(-lim, lim), z = rr(-lim, lim);
        if (!big && R() < .5) { const side = R() * 4 | 0, off = rr(29.8, 30.7); if (side === 0) x = -off; else if (side === 1) x = off; else if (side === 2) z = -off; else z = off }
        if (world.blocked(x, z, 0) && (big || (Math.abs(x) < 30 && Math.abs(z) < 30))) continue;
        const key = big ? Math.floor((x + H) / chunk) + ',' + Math.floor((z + H) / chunk) : '0'; let l = groups.get(key); if (!l) groups.set(key, l = []); l.push([x, z, rr(0, 6.3), rr(.7, 1.5)]);
      }
      const o = new THREE.Object3D();
      for (const [key, list] of groups) {
        const [ci, cj] = key.split(',').map(Number), cx = big ? -H + (ci + .5) * chunk : 0, cz = big ? -H + (cj + .5) * chunk : 0, inst = new THREE.InstancedMesh(merged, mat, list.length);
        list.forEach(([x, z, ry, sc], n) => { o.position.set(x - cx, 0, z - cz); o.rotation.y = ry; o.scale.setScalar(sc); o.updateMatrix(); inst.setMatrixAt(n, o.matrix) });
        inst.position.set(cx, 0, cz); inst.receiveShadow = true; root.add(inst);
      }
    }
    const debris = Math.round((big ? 300 : ({ ruins: 110, industrial: 40, port: 30, desert: 45, forest: 30, urban: 30, snow: 24, training: 16 }[dk] || 30)) * q.deco);
    const dm = snow ? flat('#dfe8f0', .8) : material('rock', dk === 'desert' ? '#a08a64' : '#77726a', { cap: 256 });
    for (let i = 0; i < debris; i++) { const p = freeSpot(.3); if (p) add(new THREE.DodecahedronGeometry(rr(.05, .16), 0), dm, p[0], .05, p[1], { ry: rr(0, 3), rx: rr(0, 3) }) }
    if (dk === 'industrial' || dk === 'port' || dk === 'training') for (let i = 0; i < 10 * q.deco; i++) { const p = freeSpot(1.2); if (p) add(new THREE.CircleGeometry(rr(.35, 1.1), 14), new THREE.MeshBasicMaterial({ color: 0x0c0c0c, transparent: true, opacity: .22, depthWrite: false }), p[0], .02 + R() * .004, p[1], { rx: -Math.PI / 2 }) }
    /* postes e fios nas bordas */
    if (!big && (dk === 'urban' || dk === 'ruins' || dk === 'industrial' || dk === 'port')) for (const sx of [-1, 1]) for (let z = -20; z <= 20; z += 20) { cyl(.09, .13, 7, dark, sx * 30.6, 3.5, z); box(1.2, .08, .08, dark, sx * 30, 6.9, z); box(.4, .18, .25, lamp, sx * 29.5, 6.82, z) }
  }
  /* horizonte */
  if (big) {
    const rk = material('rock', '#6f7766', { cap: 256 });
    for (let i = 0; i < (q.deco > 0 ? 40 : 18); i++) { const a = i / 40 * 6.283 + rr(-.05, .05), r = H * 1.5 + rr(0, 60), e = add(new THREE.ConeGeometry(rr(30, 64), rr(26, 62), 7), rk, Math.cos(a) * r, rr(5, 14), Math.sin(a) * r); e.userData.noShadow = true }
  } else if (!m.indoor) {
    const count = q.deco > 0 ? Math.round(34 * Math.min(1.3, q.deco)) : 12;
    for (let i = 0; i < count; i++) {
      const a = i / count * 6.283 + rr(-.08, .08), r = rr(48, 74), x = Math.cos(a) * r, z = Math.sin(a) * r, dk = m.deco;
      if (dk === 'desert') { if (i % 3) { const e = add(new THREE.SphereGeometry(rr(8, 15), 10, 6, 0, 6.3, 0, 1.57), material('sand', m.fl, { cap: 256 }), x * 1.15, -1, z * 1.15); e.scale.y = rr(.2, .45) } else if (q.deco) tree(x * .8, z * .8, 1.4) }
      else if (dk === 'snow') { if (i % 2) add(new THREE.ConeGeometry(rr(8, 14), rr(10, 22), 6), material('snow', '#c2d0dc', { cap: 256 }), x * 1.2, 4, z * 1.2); else tree(x * .85, z * .85, 1.5) }
      else if (dk === 'forest') { tree(x * .8, z * .8, rr(1.3, 2)); if (i % 4 === 0) add(new THREE.ConeGeometry(rr(12, 18), rr(12, 20), 7), flat('#54684a', 1), x * 1.5, 3, z * 1.5) }
      else { const hh = rr(8, 22); const b = tbox(rr(7, 12), hh, rr(7, 12), material(dk === 'industrial' || dk === 'port' ? 'corrugated' : dk === 'ruins' ? 'ruin' : 'facade', pick(['#7a7068', '#66707a', '#8a7a66', '#5d6266']), { cap: 256 }), x * 1.1, hh / 2 - 1, z * 1.1, 4); b.userData.noShadow = true; if (dk === 'industrial' && i % 5 === 0) cyl(1, 1.4, 26, material('brick', '#8a4a38', { cap: 256 }), x * .92, 13, z * .92); else if (i % 3 === 0 && q.deco) tree(x * .72, z * .72, 1.3) }
    }
  }
  if (m.deco === 'port' && q.deco) for (const s of [-1, 1]) { const y = metal('#d8a020', .5, .5); for (const zz of [-8, 8]) box(1, 17, 1, y, s * 36, 8.5, zz); box(1, 1, 18, y, s * 36, 17, 0); box(16, .8, .8, y, s * 29, 16.6, s * 6); cyl(.03, .03, 6, dark, s * 23, 13.4, s * 6) }
  if (m.deco === 'industrial' && m.cs && q.deco) for (const s of [-1, 1]) { cyl(.34, .34, 62, metal('#9aa0a4'), 0, m.wh + 2.2, s * 30.4, { rz: Math.PI / 2 }); cyl(.2, .2, 62, metal('#8a5a3a'), 0, m.wh + 1.4, s * 30.6, { rz: Math.PI / 2 }) }

  setColorQuant(0);
  mergeMeshes(statics, 0, q.shadow > 0, big ? (q.far <= 100 ? 210 : 100) : 0);   // aparelhos fracos: menos blocos (menos chamadas de desenho), ainda com descarte por distância
  root.add(statics);
  return { root, world };
}

/* troca o mapa exibido, liberando o anterior */
function loadMap3D(id, force, csMode) {
  const key = id + (D.MAPS[id].big && csMode ? ':cs' : '');
  if (mapId === key && !force) return mapWorld;
  if (mapGroup) { mapGroup.traverse(o => { if (o.isLight && o.shadow) o.shadow.dispose() }); scene.remove(mapGroup); disposeTree(mapGroup); clearGfxCache() }   // inclui o mapa de sombras (4 MB a 1024²)   // só um mapa na memória: texturas do anterior saem da GPU
  const r = buildMap(id, csMode); mapGroup = r.root; mapWorld = r.world; mapId = key; scene.add(mapGroup);
  if (Q().env) makeEnvironment(D.MAPS[id].sky); else scene.environment = null;
  renderer.shadowMap.autoUpdate = Q().dyn; renderer.shadowMap.needsUpdate = true;
  return mapWorld;
}
let envRT = null, envKey = '';
function makeEnvironment(sky) {
  const key = 'e' + sky;
  if (envKey !== key) {
    if (envRT) envRT.dispose();
    const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(); s.add(skyDome(sky));
    const sunBall = new THREE.Mesh(new THREE.SphereGeometry(9, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff2d0 })); sunBall.position.set(80, 140, 40); s.add(sunBall);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: 0x4a4238 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -2; s.add(floor);
    envRT = pm.fromScene(s, .02, 1, 400); pm.dispose(); envKey = key;
  }
  scene.environment = envRT.texture;
}

/* o céu acompanha a câmera e cresce com o alcance de visão (senão o plano distante corta uma bola no meio) */
function syncSky(cam, noSun) {
  if (!mapGroup) return;
  let sky = mapGroup.userData.sky; if (!sky) sky = mapGroup.userData.sky = mapGroup.children.find(c => c.userData.isSky);
  if (sky) { sky.position.copy(cam.position); sky.scale.setScalar(Math.max(40, cam.far * .92) / 190) }
  /* mapa grande: o sol (e o mapa de sombras de 88 m) acompanham o jogador em passos de 8 m */
  const sun = mapSun;
  if (sun && sun.userData.follow && !noSun) {
    const sx = Math.round(cam.position.x / 8) * 8, sz = Math.round(cam.position.z / 8) * 8;
    if (sx !== sun.userData.sx || sz !== sun.userData.sz) { sun.userData.sx = sx; sun.userData.sz = sz; sun.position.set(sx + 26, 48, sz + 14); sun.target.position.set(sx, 0, sz); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true }
  }
}

/* imagem aérea do mapa (tela de carregamento) */
function mapPreview(cv, team = 0) {
  const big = mapWorld && mapWorld.size > 100, cam = new THREE.PerspectiveCamera(48, cv.width / cv.height, 1, big ? 1400 : 400), s = team === 0 ? -1 : 1, fog = scene.fog, hidden = [];
  if (big) { cam.position.set(0, 330, s * 255); cam.lookAt(0, 0, s * 20) } else { cam.position.set(0, 62, s * 44); cam.lookAt(0, 0, s * 3) }
  scene.fog = null; syncSky(cam, true);
  for (const o of scene.children) if (o !== mapGroup && o.isGroup && o.visible) { o.visible = false; hidden.push(o) }
  const pr = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(cv.width, cv.height, false); renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam);
  cv.getContext('2d').drawImage(renderer.domElement, 0, 0, cv.width, cv.height);
  renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); scene.fog = fog; hidden.forEach(o => o.visible = true);
}
