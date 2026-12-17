/* Bots: percepção, cobertura, rotas, mira com erro e compras. Rodam dentro da partida (no servidor nas partidas online).
   Usam exatamente as mesmas funções de movimento, tiro, recarga e compra dos jogadores. */
(function (D) {
'use strict';
const lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a);
const angDiff = (a, b) => ((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
D.BOT_NAMES = ['Falcão', 'Corvo', 'Lince', 'Víbora', 'Lobo', 'Puma', 'Hiena', 'Tigre', 'Águia', 'Onça', 'Cobra', 'Raposa', 'Javali', 'Gavião', 'Pantera', 'Chacal'];

/* habilidade 0 (recruta) a 1 (lenda) → parâmetros contínuos */
D.botParams = s => ({
  s, react: lerp(.85, .16, s), turn: lerp(2.6, 10.5, s), err: lerp(.1, .012, s), fov: lerp(100, 168, s), hear: lerp(14, 55, s),
  burst: Math.round(lerp(3, 7, s)), pause: lerp(.7, .18, s), cover: lerp(.2, .95, s), lead: s, head: lerp(.02, .34, s), dmg: lerp(.6, 1, s), run: s > .35
});

const newAI = () => ({ tg: null, vis: false, seen: 0, last: null, think: Math.random() * .12, ex: 0, ey: 0, wx: 0, wy: 0, errT: 0, burst: 0, rest: 0, path: null, pi: 0, repath: 0, px: 0, pz: 0,
  goal: null, goalT: 0, cover: null, noCover: 0, stay: 0, strafe: 1, strafeT: 0, hitT: -99, from: null, wantCover: false, stuck: 0, side: 0, sx: 0, sz: 0, headAim: false, lane: [-20, 0, 20][Math.random() * 3 | 0], step: 0, search: 0 });

D.botReset = b => { b.ai = newAI() };
D.botHurt = (m, v, by) => {
  if (!v.bot || !by || by === v) return; const a = v.ai || (v.ai = newAI());
  a.hitT = m.t; a.from = by.id; a.wantCover = Math.random() < D.botParams(v.skill).cover;
  if (!a.vis) a.last = { x: by.x, z: by.z, t: m.t };
};

const canSee = (w, b, v) => w.los(b.x, D.eyeY(b), b.z, v.x, v.y + (v.crouch ? 1.17 : 1.67), v.z) || w.los(b.x, D.eyeY(b), b.z, v.x, v.y + (v.crouch ? .7 : 1.15), v.z);

function perceive(m, b, a, df) {
  let best = null, bs = 1e9;
  for (const v of m.players.values()) {
    if (v.dead || v.dummy || !m.foe(b, v)) continue;
    const dx = v.x - b.x, dz = v.z - b.z, d = Math.hypot(dx, dz); if (d > 75) continue;
    const ang = Math.abs(angDiff(Math.atan2(-dx, -dz), b.yaw));
    if (ang > df.fov * Math.PI / 360 && d > 3.5 && !(a.tg === v.id && a.vis && ang < 2.4)) continue;
    if (!canSee(m.world, b, v)) continue;
    const s = d - (v.id === a.tg ? 6 : 0) - (a.from === v.id && m.t - a.hitT < 3 ? 14 : 0); if (s < bs) { bs = s; best = v }
  }
  if (best) {
    if (a.tg !== best.id) { a.seen = 0; a.headAim = Math.random() < df.head }
    a.tg = best.id; a.vis = true; a.last = { x: best.x, z: best.z, t: m.t };
    for (const o of m.players.values()) if (o !== b && o.bot && !o.dead && !m.foe(o, b) && o.ai && !o.ai.vis && Math.hypot(o.x - b.x, o.z - b.z) < 28 && (!o.ai.last || m.t - o.ai.last.t > 2)) o.ai.last = { x: best.x + rnd(-3, 3), z: best.z + rnd(-3, 3), t: m.t };
  } else {
    a.vis = false; a.seen = Math.min(a.seen, df.react * .6);
    const tg = a.tg && m.players.get(a.tg); if (a.tg && (!tg || tg.dead)) { a.tg = null; a.last = null }
    if (!a.last || m.t - a.last.t > 1.5) for (const n of m.noise) {
      if (m.t - n.t > .5) continue; const src = m.players.get(n.id); if (!src || src.dead || !m.foe(b, src)) continue;
      if (Math.hypot(n.x - b.x, n.z - b.z) < df.hear) { a.last = { x: n.x + rnd(-2, 2), z: n.z + rnd(-2, 2), t: m.t }; break }
    }
  }
}

function findCover(m, b, tx, tz) {
  let best = null, bd = 1e9; const w = m.world;
  for (const bx of w.boxes) {
    if (bx.kind === 'edge' || bx.y1 < 1.1 || bx.y0 > .5) continue;
    const cx = (bx.x0 + bx.x1) / 2, cz = (bx.z0 + bx.z1) / 2, hw = (bx.x1 - bx.x0) / 2, hd = (bx.z1 - bx.z0) / 2;
    if (hw > 14 || hd > 14 || Math.hypot(cx - b.x, cz - b.z) > 16) continue;
    const dx = cx - tx, dz = cz - tz, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l,
      r = Math.min((hw + .75) / (Math.abs(ux) || 1e-3), (hd + .75) / (Math.abs(uz) || 1e-3)), x = cx + ux * r, z = cz + uz * r, d = Math.hypot(x - b.x, z - b.z);
    if (d < bd && !w.blocked(x, z, 0) && !w.los(tx, 1.6, tz, x, bx.y1 < 1.7 ? 1.1 : 1.55, z)) { bd = d; best = { x, z, low: bx.y1 < 1.7 } }
  }
  return best;
}

function pickGoal(m, b, a) {
  const foes = []; for (const v of m.players.values()) if (!v.dead && !v.dummy && m.foe(b, v)) foes.push(v);
  const f = foes[Math.random() * foes.length | 0];
  if (m.mode === 'survival') return f ? { x: f.x, z: f.z, t: 1 } : null;
  if (m.cs) {
    const side = b.team === 0 ? 1 : -1;
    if (m.left < 50 && f) return { x: f.x + rnd(-4, 4), z: f.z + rnd(-4, 4), t: 4 };
    a.step++;
    return a.step === 1 ? { x: a.lane + rnd(-3, 3), z: -side * rnd(2, 8), t: 12 } : a.step === 2 ? { x: a.lane * .4 + rnd(-6, 6), z: side * rnd(14, 22), t: 14 }
      : f ? { x: f.x + rnd(-6, 6), z: f.z + rnd(-6, 6), t: 8 } : { x: rnd(-24, 24), z: rnd(-24, 24), t: 8 };
  }
  return f && Math.random() < .6 ? { x: f.x + rnd(-6, 6), z: f.z + rnd(-6, 6), t: 6 } : { x: rnd(-27, 27), z: rnd(-27, 27), t: 10 };
}

/* direção até o destino desviando de obstáculos */
function steer(m, b, a, x, z, dt) {
  a.repath -= dt;
  if (!a.path || a.repath <= 0 || Math.hypot(a.px - x, a.pz - z) > 3) { a.path = m.world.path(b.x, b.z, x, z); a.pi = 0; a.px = x; a.pz = z; a.repath = 1.2 + Math.random() * .6 }
  let p = a.path[a.pi]; while (p && Math.hypot(p.x - b.x, p.z - b.z) < .55) p = a.path[++a.pi];
  if (!p) return null; const l = Math.hypot(p.x - b.x, p.z - b.z); return [(p.x - b.x) / l, (p.z - b.z) / l];
}

D.botStep = (m, b, dt) => {
  if (b.dead || b.dummy) return;
  const df = D.botParams(b.skill), a = b.ai || (b.ai = newAI()), W = D.WEAPONS[b.w];
  if (m.cs && m.ph !== 'live') { a.last = null; a.tg = null; a.vis = false; a.step = 0; a.path = null; a.cover = null; a.goal = null; b.vx = b.vz = 0; b.speed = 0; b.aim = false; b.crouch = false; D.stepMove(m.world, b, {}, dt); return }
  a.think -= dt; if (a.think <= 0) { a.think = .1 + Math.random() * .05; perceive(m, b, a, df) }
  const tgP = a.tg && m.players.get(a.tg), t = a.vis && tgP && !tgP.dead ? tgP : null, hitR = m.t - a.hitT < 2.5; if (t) a.seen += dt;
  const threat = t ? t : a.last && m.t - a.last.t < 7 ? a.last : null, d = threat ? Math.hypot(threat.x - b.x, threat.z - b.z) : 1e9;
  const ammo = b.ammo[b.w] || 0;
  if (ammo <= 0) { const other = b.w === b.prim ? b.sec : b.prim; if (t && d < 25 && df.s > .55 && other && (b.ammo[other] || 0) > 0) m.switchTo(b, other); else m.startReload(b) }
  else if (!threat && ammo < W.mag * .45) m.startReload(b);
  if (!t && b.prim && b.w !== b.prim && ((b.ammo[b.prim] || 0) > 0 || b.res[b.prim] !== 0)) m.switchTo(b, b.prim);

  let mx = 0, mz = 0, crouch = false, sprint = false;
  if (threat && !a.cover && m.t > a.noCover && ((b.reloadEnd && d < 30) || (b.hp < 70 && t) || (hitR && a.wantCover))) {
    a.cover = findCover(m, b, threat.x, threat.z); a.stay = 0; a.dur = rnd(1, 2.2); a.path = null; if (!a.cover) a.noCover = m.t + 2;
  }
  if (a.cover) {
    const c = a.cover;
    if (Math.hypot(c.x - b.x, c.z - b.z) > .7) { const v = steer(m, b, a, c.x, c.z, dt); if (v) { [mx, mz] = v; sprint = true } else { a.cover = null; a.noCover = m.t + 2 } }
    else { crouch = true; a.stay += dt; if (a.stay > a.dur && !b.reloadEnd && b.hp > 90) { a.cover = null; a.wantCover = false; a.noCover = m.t + 2 + Math.random() * 3 } else if (a.stay > a.dur + 5) { a.cover = null; a.noCover = m.t + 4 } }
  } else if (t) {
    const near = W.rng < 50 ? 5 : W.rng < 90 ? 7 : b.w === 'awm' ? 22 : 10, far = W.rng < 50 ? 11 : W.rng < 90 ? 17 : b.w === 'awm' ? 55 : 28;
    if (d > far) { const v = steer(m, b, a, t.x, t.z, dt); if (v) [mx, mz] = v }
    else {
      a.strafeT -= dt; if (a.strafeT <= 0) { a.strafe = Math.random() < .18 ? 0 : Math.random() < .5 ? 1 : -1; a.strafeT = rnd(.45, 1.3); a.duck = df.s >= .6 && d > 12 && Math.random() < .25 }
      const ux = (t.x - b.x) / (d || 1), uz = (t.z - b.z) / (d || 1); mx = -uz * a.strafe; mz = ux * a.strafe; if (d < near) { mx -= ux; mz -= uz } crouch = a.duck;
    }
  } else if (a.last && m.t - a.last.t < 9) {
    const v = Math.hypot(a.last.x - b.x, a.last.z - b.z) > 1.6 ? steer(m, b, a, a.last.x, a.last.z, dt) : null;
    if (v) [mx, mz] = v; else { a.last = null; a.tg = null; a.search = 1.6 }
  } else if (a.search > 0) a.search -= dt;
  else {
    a.goalT -= dt; if (!a.goal || a.goalT <= 0 || Math.hypot(a.goal.x - b.x, a.goal.z - b.z) < 2) { a.goal = pickGoal(m, b, a); a.goalT = a.goal ? a.goal.t : 1; a.path = null }
    if (a.goal) { const v = steer(m, b, a, a.goal.x, a.goal.z, dt); if (v) { [mx, mz] = v; sprint = df.run } else a.goal = null }
  }
  /* não se amontoar nos colegas */
  for (const o of m.players.values()) if (o !== b && o.bot && !o.dead) { const ox = b.x - o.x, oz = b.z - o.z, l = Math.hypot(ox, oz); if (l < 1 && l > .01) { mx += ox / l * .6; mz += oz / l * .6 } }
  if (a.side > 0) { a.side -= dt; mx = a.sx; mz = a.sz }

  /* mira: acompanha o alvo com erro que diminui enquanto o vê */
  const ml = Math.hypot(mx, mz);
  let wy = b.yaw, wp = 0, px = null, py = 0, pz = 0;
  if (t) { const lead = df.lead * .09; px = t.x + (t.vx || 0) * lead; pz = t.z + (t.vz || 0) * lead; py = t.y + (a.headAim ? (t.crouch ? 1.17 : 1.67) : (t.crouch ? .75 : 1.2)) }
  else if ((a.cover && threat) || (hitR && a.from)) { const s = hitR && a.from && m.players.get(a.from) || threat; if (s) { px = s.x; pz = s.z; py = 1.4 } }
  else if (a.last && d < 14) { px = a.last.x; pz = a.last.z; py = 1.4 }
  else if (ml > .05) { px = b.x + mx * 6; pz = b.z + mz * 6; py = b.y + 1.5 }
  else if (a.search > 0) wy = b.yaw + dt * 3;
  if (px !== null) { const dx = px - b.x, dz = pz - b.z, hl = Math.hypot(dx, dz); wy = Math.atan2(-dx, -dz); wp = Math.atan2(py - D.eyeY(b), hl || 1) }
  a.errT -= dt; if (a.errT <= 0) { a.errT = rnd(.25, .45); const moving = t && Math.hypot(t.vx || 0, t.vz || 0) > 1 ? 1.4 : 1, e = df.err * (1 + 1.8 * Math.exp(-a.seen * 2.2)) * moving * (hitR ? 1.25 : 1); a.wx = rnd(-e, e); a.wy = rnd(-e, e) * .6 }
  a.ex += (a.wx - a.ex) * Math.min(1, dt * 7); a.ey += (a.wy - a.ey) * Math.min(1, dt * 7);
  const max = df.turn * dt, turn = v => Math.max(-max, Math.min(max, v * Math.min(1, dt * 14)));
  b.yaw += turn(angDiff(wy + (t ? a.ex : 0), b.yaw)); b.pitch += turn(wp + (t ? a.ey : 0) - b.pitch);

  /* movimento com a mesma física dos jogadores */
  b.aim = !!t && d > 9; b.crouch = crouch; b.sprint = sprint && !t;
  let cx = 0, cz = 0;
  if (ml > .05) { const nx = mx / Math.max(1, ml), nz = mz / Math.max(1, ml), fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw), rx = Math.cos(b.yaw), rz = -Math.sin(b.yaw); cz = nx * fx + nz * fz; cx = nx * rx + nz * rz }
  const ox = b.x, oz = b.z;
  D.stepMove(m.world, b, { mx: cx, mz: cz }, dt);
  const moved = Math.hypot(b.x - ox, b.z - oz); b.moved += moved; if (moved > .02) b.movedAt = m.t;
  if (ml > .3) { if (moved < D.speedOf(b) * dt * .2) a.stuck += dt; else a.stuck = Math.max(0, a.stuck - dt);
    if (a.stuck > .5) { a.stuck = 0; a.path = null; const r = Math.random() * 6.283; a.sx = Math.cos(r); a.sz = Math.sin(r); a.side = .4; a.strafe *= -1; if (!t && Math.random() < .4) a.goal = null } }

  /* tiro: só com o inimigo visível, ao alcance e depois do tempo de reação */
  a.rest -= dt; if (!t || b.reloadEnd || a.rest > 0 || a.seen < df.react || d > W.rng * .9) return;
  if (Math.abs(angDiff(wy, b.yaw)) > .07 + Math.atan(.5 / (d || 1)) || Math.abs(wp - b.pitch) > .2) return;
  if (b.nextShot > m.t || !canSee(m.world, b, t)) return;
  if (a.burst <= 0) a.burst = W.rate > 300 ? 1 : df.burst + (Math.random() * 3 | 0);
  const cp = Math.cos(b.pitch);
  if (m.fire(b, [-Math.sin(b.yaw) * cp, Math.sin(b.pitch), -Math.cos(b.yaw) * cp])) { a.burst--; if (a.burst <= 0) a.rest = df.pause * (1 + d / 40) * rnd(.7, 1.4) * (W.rate > 300 ? 1.6 : 1) }
};

/* compras no CS: bots fracos gastam sem pensar, bots fortes economizam e combinam equipamento */
D.botBuy = (m, b) => {
  const df = D.botParams(b.skill), R = D.CS, pick = l => l[Math.random() * l.length | 0];
  if (!b.prim) {
    const rifles = ['ak47', 'm4a1', 'scar', 'xm8', 'groza', 'famas'].filter(k => D.WEAPONS[k].price + R.vest <= b.money), smgs = ['ump', 'mp40', 'thompson', 'vector', 'p90', 'm1887'].filter(k => D.WEAPONS[k].price <= b.money);
    if (df.s > .6 && b.money >= D.WEAPONS.awm.price + R.vest && Math.random() < .12) m.buy(b, 'awm');
    else if (rifles.length) m.buy(b, pick(df.s > .5 ? rifles.filter(k => k !== 'famas') : rifles) || rifles[0]);
    else if (smgs.length && !(df.s > .5 && m.round > 1 && b.money < 2400 && Math.random() < .7)) m.buy(b, pick(smgs));
    else if (b.sec === 'glock' && b.money >= D.WEAPONS.deagle.price + 200 && Math.random() < .5) m.buy(b, 'deagle');
  }
  if (b.prim && b.vest < 50) m.buy(b, 'vest');
  if (b.prim && b.helmet < 50 && df.s > .25) m.buy(b, 'helmet');
  if (b.prim && b.res[b.prim] < D.WEAPONS[b.prim].mag) m.buy(b, 'ammo');
};
})(globalThis.DML = globalThis.DML || {});
