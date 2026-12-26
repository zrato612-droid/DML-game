/* Geometria do jogo sem nada de 3D: colisão, movimento, linha de visão, disparo e rotas.
   Usado igualmente pelo servidor (autoridade) e pelo celular (previsão). */
(function (D) {
'use strict';
const R = .4, TALL = 1.7, STEP = .6, GCELL = 12;

D.World = class World {
  constructor(mapId) {
    this.id = mapId; this.boxes = D.colliders(mapId); this.nav = null;
    const m = D.MAPS[mapId]; this.size = m.size || 64; this.half = this.size / 2; this.lim = this.half - 1.4;   // 30,6 m nos mapas de 64 m
    /* grade de rotas: células de 1 m na arena pequena e de 2 m nos mapas grandes */
    this.cs = this.size > 100 ? 2 : 1; this.N = Math.floor((this.size - 4) / this.cs); this.no = this.N * this.cs / 2;
    this.grid = null; if (this.size > 100) this.index();
  }
  /* índice espacial (caixas por região de 12 m): mapas grandes têm centenas de caixas e a colisão roda a cada passo */
  index() {
    const gn = this.gn = Math.ceil(this.size / GCELL), cells = this.grid = Array.from({ length: gn * gn }, () => []), c = v => Math.max(0, Math.min(gn - 1, Math.floor((v + this.half) / GCELL)));
    for (const b of this.boxes) { const i0 = c(b.x0 - 1), i1 = c(b.x1 + 1), j0 = c(b.z0 - 1), j1 = c(b.z1 + 1); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) cells[j * gn + i].push(b) }
  }
  near(x, z) {
    if (!this.grid) return this.boxes;
    const gn = this.gn, i = Math.max(0, Math.min(gn - 1, Math.floor((x + this.half) / GCELL))), j = Math.max(0, Math.min(gn - 1, Math.floor((z + this.half) / GCELL)));
    return this.grid[j * gn + i] || this.boxes;       // posição ainda inválida (NaN): lista completa
  }

  groundAt(x, z, y) {
    let h = 0;
    for (const b of this.near(x, z)) if (x > b.x0 - .3 && x < b.x1 + .3 && z > b.z0 - .3 && z < b.z1 + .3 && b.y1 <= y + STEP && b.y1 > h) h = b.y1;
    return h;
  }
  blocked(x, z, y) {
    if (Math.abs(x) > this.lim || Math.abs(z) > this.lim) return true;
    for (const b of this.near(x, z)) {
      if (b.y1 <= y + STEP || y + TALL <= b.y0) continue;
      if (x > b.x0 - R && x < b.x1 + R && z > b.z0 - R && z < b.z1 + R) return true;
    }
    return false;
  }
  /* desliza nas paredes: cada eixo é testado separado, em passos curtos (não atravessa parede fina) */
  move(e, dx, dz) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / .25)); let ok = false;
    for (let i = 0; i < n; i++) {
      if (dx && !this.blocked(e.x + dx / n, e.z, e.y)) { e.x += dx / n; ok = true }
      if (dz && !this.blocked(e.x, e.z + dz / n, e.y)) { e.z += dz / n; ok = true }
    }
    return ok;
  }
  physics(e, dt) {
    e.vy -= D.RULES.gravity * dt; e.y += e.vy * dt;
    const g = this.groundAt(e.x, e.z, e.y - Math.min(0, e.vy * dt));
    if (e.y <= g) { e.y = g; e.vy = 0; e.airborne = false } else e.airborne = true;
  }

  /* interseção raio × caixa: distância de entrada ou null */
  static slab(ox, oy, oz, dx, dy, dz, x0, y0, z0, x1, y1, z1, max) {
    let t0 = 0, t1 = max;
    if (Math.abs(dx) < 1e-9) { if (ox < x0 || ox > x1) return null } else { let a = (x0 - ox) / dx, b = (x1 - ox) / dx; if (a > b) { const s = a; a = b; b = s } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return null }
    if (Math.abs(dy) < 1e-9) { if (oy < y0 || oy > y1) return null } else { let a = (y0 - oy) / dy, b = (y1 - oy) / dy; if (a > b) { const s = a; a = b; b = s } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return null }
    if (Math.abs(dz) < 1e-9) { if (oz < z0 || oz > z1) return null } else { let a = (z0 - oz) / dz, b = (z1 - oz) / dz; if (a > b) { const s = a; a = b; b = s } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return null }
    return t0;
  }
  /* primeira parede (ou o chão) no caminho do raio (direção normalizada) */
  wallDist(ox, oy, oz, dx, dy, dz, max) {
    let m = max;
    if (dy < -1e-6) m = Math.min(m, -oy / dy);
    for (const b of this.boxes) { const t = D.World.slab(ox, oy, oz, dx, dy, dz, b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, m); if (t !== null && t < m) m = t }
    return Math.max(0, m);
  }
  los(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    for (const b of this.boxes) if (D.World.slab(ax, ay, az, dx, dy, dz, b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, 1) !== null) return false;
    return true;
  }

  /* ---------- rotas (A* numa grade de 1 m; 2 m nos mapas grandes) ---------- */
  navBuild() { if (this.nav) return this.nav; const N = this.N, cs = this.cs, o = this.no, w = new Uint8Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) w[j * N + i] = this.blocked((i + .5) * cs - o, (j + .5) * cs - o, 0) ? 0 : 1; return this.nav = w }
  cell(x, z) {
    const N = this.N, cs = this.cs, o = this.no, w = this.navBuild(), ci = Math.max(0, Math.min(N - 1, Math.floor((x + o) / cs))), cj = Math.max(0, Math.min(N - 1, Math.floor((z + o) / cs)));
    for (let r = 0; r < 6; r++) {
      let best = -1, bd = 1e9;
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) { if (i < 0 || j < 0 || i >= N || j >= N || !w[j * N + i]) continue; const d = Math.hypot((i + .5) * cs - o - x, (j + .5) * cs - o - z); if (d < bd) { bd = d; best = j * N + i } }
      if (best >= 0) return best;
    }
    return -1;
  }
  walkLine(x0, z0, x1, z1) { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(l / .3); for (let i = 1; i <= n; i++) { const k = i / n; if (this.blocked(x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, 0)) return false } return true }
  path(sx, sz, tx, tz) {
    if (this.cs > 1 && this.walkLine(sx, sz, tx, tz)) return [{ x: tx, z: tz }];          // campo aberto: linha reta, sem busca
    const N = this.N, cs = this.cs, o = this.no, w = this.navBuild(), s = this.cell(sx, sz), t = this.cell(tx, tz); if (s < 0 || t < 0) return [];
    const g = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), done = new Uint8Array(N * N), heap = [];
    const push = (f, i) => { heap.push([f, i]); let c = heap.length - 1; while (c) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; const q = heap[p]; heap[p] = heap[c]; heap[c] = q; c = p } };
    const pop = () => { const top = heap[0], end = heap.pop(); if (heap.length) { heap[0] = end; let c = 0; for (;;) { const l = c * 2 + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1; if (m === c) break; const q = heap[m]; heap[m] = heap[c]; heap[c] = q; c = m } } return top[1] };
    const wt = cs > 1 ? 1.4 : 1, h = i => Math.hypot(i % N - t % N, (i / N | 0) - (t / N | 0)) * wt;
    g[s] = 0; push(h(s), s);
    while (heap.length) {
      const c = pop(); if (c === t) break; if (done[c]) continue; done[c] = 1; const ci = c % N, cj = c / N | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue; const n = j * N + i; if (!w[n] || done[n]) continue;
        if (di && dj && (!w[cj * N + i] || !w[j * N + ci])) continue;
        const v = g[c] + (di && dj ? 1.414 : 1); if (v < g[n]) { g[n] = v; from[n] = c; push(v + h(n), n) }
      }
    }
    if (t !== s && from[t] < 0) return [];
    const raw = []; for (let c = t; c !== s && c >= 0; c = from[c]) raw.push({ x: (c % N + .5) * cs - o, z: ((c / N | 0) + .5) * cs - o }); raw.reverse();
    const out = []; let x = sx, z = sz, i = 0;
    while (i < raw.length) { let j = Math.min(raw.length - 1, i + (cs > 1 ? 18 : 14)); while (j > i && !this.walkLine(x, z, raw[j].x, raw[j].z)) j--; out.push(raw[j]); x = raw[j].x; z = raw[j].z; i = j + 1 }
    return out;
  }
};

/* velocidade de deslocamento (m/s) conforme a postura */
D.speedOf = p => (p.crouch ? D.RULES.crouch : p.sprint && !p.aim ? D.RULES.run : D.RULES.walk) * (p.aim ? D.RULES.ads : 1);

/* movimento de um jogador a partir de comandos (mx: direita, mz: frente), com aceleração suave */
D.stepMove = (world, p, c, dt) => {
  let mx = c.mx || 0, mz = c.mz || 0; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l }
  const sp = D.speedOf(p), fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
  const tx = (fx * mz + rx * mx) * sp, tz = (fz * mz + rz * mx) * sp, a = (p.airborne ? D.RULES.accel * .25 : D.RULES.accel) * dt;
  const dx = tx - (p.vx || 0), dz = tz - (p.vz || 0), d = Math.hypot(dx, dz);
  if (d <= a) { p.vx = tx; p.vz = tz } else { p.vx = (p.vx || 0) + dx / d * a; p.vz = (p.vz || 0) + dz / d * a }
  const ox = p.x, oz = p.z; world.move(p, p.vx * dt, p.vz * dt);
  if (dt > 0) { p.speed = Math.hypot(p.x - ox, p.z - oz) / dt; }
  if (c.jump && !p.airborne && !p.crouch) { p.vy = D.RULES.jump; p.airborne = true }
  world.physics(p, dt);
};

/* ---------- acerto em jogadores ----------
   cabeça: esfera · tronco: cilindro · pernas: cilindro mais fino */
D.eyeY = p => p.y + (p.crouch ? D.RULES.eyeCrouch : D.RULES.eye);
const sphere = (ox, oy, oz, dx, dy, dz, cx, cy, cz, r) => { const x = ox - cx, y = oy - cy, z = oz - cz, b = x * dx + y * dy + z * dz, c = x * x + y * y + z * z - r * r, q = b * b - c; if (q < 0) return null; const t = -b - Math.sqrt(q); return t >= 0 ? t : c <= 0 ? 0 : null };
const cylinder = (ox, oy, oz, dx, dy, dz, cx, cz, r, y0, y1) => {
  const x = ox - cx, z = oz - cz, a = dx * dx + dz * dz, b = x * dx + z * dz, c = x * x + z * z - r * r;
  if (a > 1e-9) { const q = b * b - a * c; if (q >= 0) { const t = (-b - Math.sqrt(q)) / a, y = oy + dy * t; if (t >= 0 && y >= y0 && y <= y1) return t } }
  if (Math.abs(dy) > 1e-9) for (const yc of [y1, y0]) { const t = (yc - oy) / dy; if (t >= 0 && Math.hypot(x + dx * t, z + dz * t) <= r) return t }
  return null;
};
D.hitPlayer = (p, ox, oy, oz, dx, dy, dz) => {
  const c = p.crouch, y = p.y; let best = null;
  const test = (t, part) => { if (t !== null && (!best || t < best.t)) best = { t, part } };
  test(sphere(ox, oy, oz, dx, dy, dz, p.x, y + (c ? 1.17 : 1.67), p.z, .2), 'head');
  test(cylinder(ox, oy, oz, dx, dy, dz, p.x, p.z, .36, y + (c ? .45 : .85), y + (c ? 1.02 : 1.50)), 'body');
  test(cylinder(ox, oy, oz, dx, dy, dz, p.x, p.z, .26, y, y + (c ? .45 : .85)), 'leg');
  return best;
};
})(globalThis.DML = globalThis.DML || {});
