/* Cliente da partida: carrega, prevê o próprio movimento, envia comandos, desenha o que a autoridade manda.
   Não decide dano, munição, dinheiro nem placar. */
'use strict';

const G = {
  sess: null, active: false, paused: false, loading: false, mode: '', map: '', you: null, world: null,
  ents: new Map(), snap: null, buf: [], priv: null, offset: null, rt: 0, t: 0, noise: {},
  cool: 0, rl: 0, rlAt: -9, swT: 0, swAt: -9, ammo: 0, shotAt: -9, shotN: 0, recP: 0, recY: 0, recTP: 0, recTY: 0,
  tp: -1, co: 0, dead: false, killer: null, spec: null, eye: 1.62, shake: 0, netAcc: 0, stepAcc: 0, podium: null
};

const Game = (() => {
  const cs = () => D.isCS(G.mode);
  const me = () => G.ents.get(G.you);
  const clock = () => performance.now() / 1000;
  const teamLook = p => p.dummy ? 9 : G.mode === 'ffa' || G.mode === 'train' ? null : p.team;
  const fwd = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];

  /* ---------- soldados ---------- */
  function ensureEnt(p) {
    let e = G.ents.get(p.id);
    if (!e) { e = { id: p.id, x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, yaw: 0, pitch: 0, speed: 0, crouch: false, sprint: false, aim: false, airborne: false, dead: false, reload: 0, w: p.weapon || 'glock', hp: D.RULES.hp, k: 0, d: 0, a: 0, emote: null, mesh: null }; G.ents.set(p.id, e) }
    Object.assign(e, { name: p.name, team: p.team, bot: p.bot, dummy: p.dummy, look: p.look || {}, skins: p.skins || {}, rankPts: p.rankPts, gone: p.gone });
    const key = JSON.stringify([e.look, teamLook(p), qIndex()]);
    if (e.key !== key) {
      if (e.mesh) scene.remove(e.mesh);
      e.key = key; e.mesh = createChar(e.look, teamLook(p)); e.gun = null; e.gunKey = ''; e.mark = null; scene.add(e.mesh);
      setCharGun(e, e.w);
    }
    return e;
  }
  function removeEnt(id) { const e = G.ents.get(id); if (!e) return; scene.remove(e.mesh); G.ents.delete(id) }
  function roster(players) {
    const ids = new Set(players.map(p => p.id));
    for (const id of [...G.ents.keys()]) if (!ids.has(id)) removeEnt(id);
    players.forEach(ensureEnt);
  }
  function clearEnts() { for (const id of [...G.ents.keys()]) removeEnt(id) }

  /* armas que este jogador pode sacar fora do CS (as compradas no lobby; no treino, todas) */
  function ownedWeapons() {
    if (G.mode === 'train') return D.WK.slice();
    const owned = (Net.profile && Net.profile.owned) || [];
    return D.WK.filter(k => !D.WEAPONS[k].unlock || owned.includes('w:' + k));
  }
  const slots = () => cs() ? [G.priv && G.priv.prim, G.priv && G.priv.sec].filter(Boolean) : ownedWeapons();

  /* ---------- entrada na partida ---------- */
  async function join(sess) {
    leave(true);
    G.sess = sess; const info = sess.info; G.mode = info.mode; G.map = info.map; G.you = info.you;
    G.snap = null; G.buf = []; G.priv = null; G.offset = null; G.tp = -1; G.co = 0; G.dead = false; G.spec = null; G.noise = {}; G.loading = true; G.resume = !!info.resume;
    let started = false, players = info.players;
    sess.on = {
      loading: p => UI.loading.players(p, G.ents),
      roster: list => { players = list; if (!G.loading) roster(list) },
      start: now => { started = true; if (!G.loading) begin() },
      state: (s, m, ev) => onState(s, m, ev),
      result: r => finish(r),
      aborted: msg => { leave(); UI.home(); toast(msg) }
    };
    SFX.inMatch = true;
    UI.loading.show(info);
    const step = async (p, label) => { if (G.sess !== sess) throw 'cancel'; UI.loading.progress(p, label); sess.progress(p); await nextFrame(); if (G.sess !== sess) throw 'cancel' };
    try {
      await step(5, 'Preparando o campo de batalha');
      FX.clear(); VM.reset();
      await step(12, 'Construindo o mapa');
      G.world = loadMap3D(G.map, false, cs()); camera.near = G.world.size > 100 ? .14 : .05; camera.far = Q().far + 40; camera.updateProjectionMatrix(); scene.fog && (scene.fog.far = Math.min(scene.fog.far, Q().far));
      await step(46, 'Fotografando o terreno');
      UI.loading.preview(info);
      await step(52, 'Equipando os soldados');
      let n = 0;
      for (const p of players) { ensureEnt(p); await step(52 + Math.round(26 * ++n / players.length), 'Equipando os soldados') }
      await step(80, 'Preparando as armas');
      const mine = me();
      VM.set(mine.w, mine.skins[mine.w], mine.look, teamLook(mine), true);
      await step(88, 'Compilando efeitos');
      renderer.compile(scene, camera); renderer.compile(VM.scene, VM.camera); renderer.shadowMap.needsUpdate = true;
      await step(100, sess.kind === 'local' ? 'Pronto' : 'Aguardando os outros jogadores');
    } catch (e) {
      if (e !== 'cancel') { console.error(e); leave(); UI.home(); toast('Não foi possível carregar a partida. Tente uma qualidade gráfica menor.') }
      return;
    }
    G.loading = false; roster(players);
    sess.ready();
    if (started && !G.active) begin();
  }

  function begin() {
    if (G.active || !G.sess) return;
    G.active = true; G.paused = false; G.t = 0; G.cool = 0; G.rl = 0; G.swT = 0; G.shotN = 0; G.recP = G.recY = G.recTP = G.recTY = 0; G.netAcc = 0;
    Controls.reset(); HUD.show(G.mode); UI.enterMatch();
    if (G.priv) applyPriv(G.priv, true);
    if (G.snap && cs()) HUD.phase({ ph: G.snap.ph, round: G.snap.round, s: G.snap.s, resume: true });
    if (G.sess && G.sess.kind !== 'local') VOICE.scheduleJoin(300);            // voz da equipe (só em partida online)
  }

  /* ---------- mensagens da autoridade ---------- */
  function onState(s, mine, ev) {
    if (!G.sess) return;
    const t = clock(), off = s.now - t;
    G.offset = G.offset === null || Math.abs(off - G.offset) > .4 ? off : G.offset + (off - G.offset) * .08;
    G.snap = s; G.buf.push(s); if (G.buf.length > 24) G.buf.shift();
    if (mine) { G.priv = mine; if (G.active) applyPriv(mine) }
    if (G.active) for (const e of ev) event(e);
  }

  function applyPriv(p, first) {
    const e = me(); if (!e) return;
    const t = clock(), lat = G.sess.kind === 'local' ? 0 : (Net.latency || 100) / 1000;
    if (p.tp !== G.tp) {
      G.tp = p.tp; G.co = p.co; e.x = p.x; e.y = p.y; e.z = p.z; e.vx = e.vz = e.vy = 0; e.airborne = false; e.yaw = p.yaw; e.pitch = 0; G.recP = G.recY = G.recTP = G.recTY = 0; setWeapon(p.w, true); G.ammo = p.ammo[p.w] ?? 0; G.rl = 0; Controls.stand();
    } else if (p.co > G.co) { G.co = p.co; e.x = p.x; e.y = p.y; e.z = p.z; e.vx = e.vz = e.vy = 0 }
    if (p.dead && !G.dead) { G.dead = true; G.spec = null; G.rl = 0; Controls.release(); HUD.death(G.killer) }
    else if (!p.dead && G.dead) { G.dead = false; G.killer = null; G.spec = null; HUD.revive(); setWeapon(p.w, true); G.ammo = p.ammo[p.w] }
    e.dead = p.dead; e.hp = p.hp; e.k = p.k; e.d = p.d; e.a = p.a;
    if (p.w !== e.w && t - G.swAt > .5 + lat) setWeapon(p.w);
    if (p.w === e.w) {
      const sv = p.ammo[p.w] ?? 0;
      G.ammo = t - G.shotAt > .3 + lat ? sv : Math.min(G.ammo, sv);
      if (p.rl > 0) { if (!G.rl && t - G.rlAt > .25 + lat) { G.rl = p.rl; SFX.run('switch') } else if (G.rl && Math.abs(p.rl - G.rl) > .35 + lat) G.rl = p.rl }
      else if (G.rl && t - G.rlAt > .4 + lat * 2) G.rl = 0;
    }
  }

  function setWeapon(k, quiet) {
    const e = me(); if (!e || !D.WEAPONS[k]) return;
    if (e.w !== k || e.gunKey !== k) { e.w = k; setCharGun(e, k) }
    VM.set(k, e.skins[k], e.look, teamLook(e), quiet && VM.key === k);
  }

  function event(ev) {
    const you = G.you, mine = me();
    switch (ev.t) {
      case 'shot': {
        const e = G.ents.get(ev.id);
        if (ev.id === you) return FX.shot(myMuzzle(), ev.e, true);
        let from = ev.o;
        if (e && e.gun) { e.shotK = 1; e.mesh.updateMatrixWorld(true); const v = e.gun.localToWorld(new THREE.Vector3().fromArray(e.gun.userData.muzzle)); from = [v.x, v.y, v.z] }
        FX.shot(from, ev.e, false);
        if (mine) SFX.shot(ev.w, Math.max(1, Math.hypot(ev.o[0] - mine.x, ev.o[2] - mine.z)));
        G.noise[ev.id] = G.t; return;
      }
      case 'dmg': {
        const v = G.ents.get(ev.v); if (v) v.flinch = 1;
        if (ev.by === you && ev.v !== you) { FX.damage(ev.x, ev.y, ev.z, ev.n, ev.hs); HUD.hit(ev.hs); SFX.run(ev.hs ? 'head' : 'hit') }
        if (ev.v === you) { HUD.hurt(ev.n, ev.fx, ev.fz, ev.armor); SFX.run('hurt'); G.shake = Math.min(1, G.shake + ev.n / 90) }
        return;
      }
      case 'kill': {
        const by = G.ents.get(ev.by), v = G.ents.get(ev.v);
        HUD.feed(by, v, ev.w, ev.hs);
        if (ev.v === you) { G.killer = by && by !== v ? { name: by.name, w: ev.w, id: by.id } : null; HUD.death(G.killer); SFX.run('die') }
        else if (ev.by === you) { SFX.run('kill'); HUD.killPop(v ? v.name : '', ev.hs) }
        else if (ev.as === you) HUD.killPop(v ? v.name : '', false, true);
        return;
      }
      case 'reload': if (ev.id === you && ev.w === (mine && mine.w)) { if (!G.rl) { G.rl = ev.dur; SFX.reload(ev.w) } } return;
      case 'switch': if (ev.id === you) { G.swAt = -9; setWeapon(ev.w); G.ammo = (G.priv && G.priv.ammo[ev.w]) ?? D.WEAPONS[ev.w].mag; G.rl = 0 } return;
      case 'buy': if (ev.to === you) { SFX.run('buy'); HUD.bought(ev.item) } return;
      case 'windup': { const t = G.ents.get(ev.id); if (t) t.thrK = 1; if (ev.id === you) VM.nade(); return }
      case 'throw': if (ev.id !== you) SFX.run('jump'); return;
      case 'boom': {
        FX.boom(ev.x, ev.y, ev.z); const d = mine ? Math.hypot(mine.x - ev.x, mine.z - ev.z) : 99;
        SFX.run('boom', d); if (d < 9) HUD.buzz(d < 4 ? [40, 30, 90] : 40);
        return;
      }
      case 'deny': if (ev.to === you) { SFX.run('deny'); toast({ locked: 'Arma bloqueada: compre na loja do lobby', closed: 'A loja só abre na preparação', owned: 'Você já tem isso', money: 'Dinheiro insuficiente' }[ev.why] || 'Ação não permitida') } return;
      case 'pay': if (ev.to === you) HUD.pay(ev.n); return;
      case 'phase': {
        if (ev.ph === 'live') SFX.run('round');
        if (ev.ph === 'over') { const win = ev.win === (mine && mine.team); SFX.run(ev.win < 0 ? 'round' : win ? 'win' : 'lose') }
        if (ev.ph === 'freeze') { FX.clear(); G.noise = {} }
        return HUD.phase(ev);
      }
      case 'wave': return HUD.banner('ONDA ' + ev.n, 'Elimine todos os inimigos', 2200);
      case 'emoji': {
        const e = G.ents.get(ev.id); if (!e || !D.EMOJIS[ev.e]) return;
        const ally = ev.id === you || (G.mode !== 'ffa' && mine && e.team === mine.team);
        if (ally) FX.bubble(ev.id, D.EMOJIS[ev.e]); else HUD.chat(e.name, D.EMOJIS[ev.e]);
        return;
      }
    }
  }

  /* ---------- ações do jogador ---------- */
  const alive = () => G.active && !G.dead && !G.paused && me();
  const canShoot = () => alive() && G.snap && G.snap.ph === 'live';
  function reload() {
    const e = me(); if (!alive() || G.rl || G.swT > .1) return;
    const W = D.WEAPONS[e.w], res = G.priv ? G.priv.res[e.w] : -1;
    if (G.ammo >= W.mag || res === 0) return;
    G.sess.send({ t: 'reload' }); G.rl = W.rel; G.rlAt = clock(); SFX.reload(e.w);
  }
  function switchTo(k) {
    const e = me(); if (!alive() || !e || k === e.w || !slots().includes(k)) return;
    G.sess.send({ t: 'switch', w: k }); G.swAt = clock(); G.swT = .45; G.rl = 0;
    setWeapon(k); G.ammo = (G.priv && G.priv.ammo[k]) ?? D.WEAPONS[k].mag; SFX.run('switch');
  }
  function cycle(dir) { const e = me(), list = slots(); if (!e || list.length < 2) return; switchTo(list[(list.indexOf(e.w) + dir + list.length) % list.length]) }
  function buy(item) { if (G.active && G.sess) G.sess.send({ t: 'buy', item }) }
  /* granada: a direção da mira vai para quem manda na partida, que simula o voo e a explosão */
  function throwNade() {
    const e = me(); if (!alive() || !e || !D.isCS(G.mode)) return;
    if (!G.snap || G.snap.ph !== 'live') return toast('Granadas só na rodada em andamento');
    if (!G.priv || !G.priv.ng) return toast('Sem granadas: compre na fase de preparação');
    const cp = Math.cos(e.pitch); G.sess.send({ t: 'nade', d: [-Math.sin(e.yaw) * cp, Math.sin(e.pitch), -Math.cos(e.yaw) * cp] });
  }
  function emote(id) { const e = me(); if (!alive()) return; if (e.speed > 1) return toast('Pare para usar um emote'); Controls.release(); G.sess.send({ t: 'emote', e: id }); G.emoteCam = G.t + D.emoteDur(id) }
  function emoji(id) { if (G.active && G.sess) G.sess.send({ t: 'emoji', e: id }) }
  function inspect() { if (alive() && !G.rl) VM.inspect() }
  /* assistência de mira fraca: só FREIA a rotação (até ~35%) quando a mira passa perto de um inimigo que você está vendo.
     Não puxa, não trava, não funciona atrás de parede nem fora de um cone pequeno em volta do corpo do alvo. */
  const ASSIST = { pistol: 1, smg: 1, rifle: 1, shotgun: .8, sniper: .55 };
  function assistK(e) {
    if (!S.assist || G.dead || !e) return 1;
    const ex = e.x, ey = D.eyeY(e), ez = e.z, cp = Math.cos(e.pitch), fx = -Math.sin(e.yaw) * cp, fy = Math.sin(e.pitch), fz = -Math.cos(e.yaw) * cp, w = ASSIST[D.WEAPONS[e.w] && D.WEAPONS[e.w].cat] || 1;
    let best = 1;
    for (const o of G.ents.values()) {
      if (o.id === G.you || o.dead || (G.mode !== 'ffa' && o.team === e.team && !o.dummy)) continue;
      const dx = o.x - ex, dy = o.y + 1.15 - ey, dz = o.z - ez, d = Math.hypot(dx, dy, dz); if (d < .5 || d > 110) continue;
      const c = (dx * fx + dy * fy + dz * fz) / d; if (c < .96) continue;                       // fora de ~16°: nada
      const ang = Math.acos(Math.min(1, c)), R = clamp(Math.atan(.6 / d) * 2.4, .02, .1);
      if (ang >= R || !G.world.los(ex, ey, ez, o.x, o.y + 1.15, o.z)) continue;              // atrás de parede: nada
      const t = 1 - ang / R, f = 1 - .35 * w * t * t * (3 - 2 * t);
      if (f < best) best = f;
    }
    return best;
  }
  function look(dx, dy) {
    const e = me(); if (!e || !G.active || G.paused) return;
    const af = assistK(e); dx *= af; dy *= af;
    /* sensibilidade (0–100): Geral × a da situação — câmera livre, ou a da mira em uso quando está mirando */
    const spec = VM.aim <= .5 ? S.sensCam : ({ scope: S.sensSniper, x4: S.sens4x, x2: S.sens2x, dot: S.sensRed })[D.WEAPONS[e.w].sight] ?? S.sensAim;
    const k = .0028 * sensMul(S.sensAll) * sensMul(spec);
    let yaw = -dx * k, pitch = -dy * k * (S.inv ? -1 : 1);
    /* puxar contra o recuo gasta primeiro o próprio recuo: ao soltar o gatilho a mira fica onde você a deixou */
    if (pitch < 0 && G.recTP > 0) { const c = Math.min(G.recTP, -pitch); G.recTP -= c; G.recP = Math.max(0, G.recP - c); pitch += c }
    if (G.recTY && yaw * G.recTY < 0) { const c = Math.sign(yaw) * Math.min(Math.abs(yaw), Math.abs(G.recTY)); G.recTY += c; G.recY += c; yaw -= c }
    e.yaw += yaw; e.pitch = clamp(e.pitch + pitch, -1.45, 1.45);
    VM.lookDelta = [dx, dy]; G.lookDx += dx; G.lookDy += dy;
  }

  function myMuzzle() {
    const e = me();
    if (!e) return [0, 0, 0];
    if (camera.position.distanceToSquared(new THREE.Vector3(e.x, D.eyeY(e), e.z)) > .5 && e.gun) { e.mesh.updateMatrixWorld(true); const v = e.gun.localToWorld(new THREE.Vector3().fromArray(e.gun.userData.muzzle)); return [v.x, v.y, v.z] }
    const a = VM.aim, v = new THREE.Vector3((1 - a) * .13, -.09 + a * .05, -.85).applyQuaternion(camera.quaternion).add(camera.position);
    return [v.x, v.y, v.z];
  }
  /* de onde e para onde sai o tiro: o que está no centro da tela, visto a partir dos olhos */
  function aimDir(e) {
    const yaw = e.yaw + G.recY, pitch = clamp(e.pitch + G.recP, -1.5, 1.5), f = fwd(yaw, pitch);
    const c = camera.position, E = [e.x, D.eyeY(e), e.z];
    if (Math.hypot(c.x - E[0], c.y - E[1], c.z - E[2]) < .25) return f;
    const s0 = Math.max(0, (E[0] - c.x) * f[0] + (E[1] - c.y) * f[1] + (E[2] - c.z) * f[2]), o = [c.x + f[0] * s0, c.y + f[1] * s0, c.z + f[2] * s0];
    let dist = G.world.wallDist(o[0], o[1], o[2], f[0], f[1], f[2], 120);
    for (const v of G.ents.values()) { if (v === e || v.dead || (G.mode !== 'ffa' && v.team === e.team)) continue; const h = D.hitPlayer(v, o[0], o[1], o[2], f[0], f[1], f[2]); if (h && h.t < dist) dist = h.t }
    const d = [o[0] + f[0] * dist - E[0], o[1] + f[1] * dist - E[1], o[2] + f[2] * dist - E[2]], l = Math.hypot(...d) || 1;
    return d.map(x => x / l);
  }
  function shoot(e) {
    const W = D.WEAPONS[e.w], t = clock();
    if (G.rl) return;
    if (G.ammo <= 0) { SFX.run('empty'); reload(); G.cool = .25; return }
    sendState(e, true);
    const d = aimDir(e);
    G.sess.send({ t: 'fire', d: d.map(x => Math.round(x * 1e5) / 1e5), vt: Math.round(G.rt * 1000) / 1000 });
    G.ammo--; G.cool = Math.max(G.cool, -.03) + W.rate / 1000;
    G.shotN = t - G.shotAt < Math.max(.32, W.rate / 1000 + .12) ? G.shotN + 1 : 0; G.shotAt = t; G.emoteCam = 0;
    const [up, side, cap, , pat] = W.rec, mod = (e.aim ? .75 : 1) * (e.crouch ? .8 : 1) * (e.airborne ? 1.5 : 1);
    G.recTP = Math.min(cap, G.recTP + up * mod); G.recTY = clamp(G.recTY + side * pat[G.shotN % pat.length] * mod * 1.6, -cap, cap);
    VM.fire(); SFX.shot(e.w, 0);
    const c = myMuzzle(); if (VM.aim > .5 || S.fp) { const r = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion); FX.casing(c[0], c[1] - .03, c[2], r.x * 1.8, r.z * 1.8) }
    if (G.ammo <= 0) setTimeout(() => reload(), 120);
  }

  let sent = '';
  function sendState(e, force) {
    const m = { t: 'st', x: Math.round(e.x * 1000) / 1000, y: Math.round(e.y * 1000) / 1000, z: Math.round(e.z * 1000) / 1000, yaw: Math.round((e.yaw + G.recY) * 1000) / 1000, pitch: Math.round((e.pitch + G.recP) * 1000) / 1000, vx: Math.round(e.vx * 100) / 100, vz: Math.round(e.vz * 100) / 100, c: e.crouch ? 1 : 0, a: e.aim ? 1 : 0, s: e.sprint ? 1 : 0, tp: G.tp };
    G.sess.send(m);
  }

  /* ---------- quadro a quadro ---------- */
  function updateMe(e, dt) {
    const I = Controls.state, ph = G.snap ? G.snap.ph : 'load';
    if (G.swT > 0) G.swT -= dt;
    if (G.rl > 0) { G.rl = Math.max(0, G.rl - dt); if (!G.rl) { const W = D.WEAPONS[e.w], res = G.priv ? G.priv.res[e.w] : -1; G.ammo = res < 0 ? W.mag : Math.min(W.mag, G.ammo + res) } }
    /* recuo: sobe rápido e volta quando o gatilho para */
    const W = D.WEAPONS[e.w];
    if (clock() - G.shotAt > W.rate / 1000 + .05) { const k = Math.min(1, W.rec[3] * dt); G.recTP -= G.recTP * k; G.recTY -= G.recTY * k }
    G.recP += (G.recTP - G.recP) * Math.min(1, dt * 28); G.recY += (G.recTY - G.recY) * Math.min(1, dt * 28);
    G.cool -= dt;
    if (G.dead) return;
    const frozen = cs() && ph === 'freeze';
    e.crouch = I.crouch; e.aim = I.aim && !G.rl; e.sprint = (I.sprint || I.autoRun) && I.mz > .35 && !e.crouch && !e.aim;
    let jump = I.jump; I.jump = false;
    if (I.fire) e.sprint = false;
    const was = e.airborne;
    D.stepMove(G.world, e, frozen ? { mx: 0, mz: 0, jump: false } : { mx: I.mx, mz: I.mz, jump }, dt);
    if (jump && !was && e.airborne) SFX.run('jump');
    if (!e.airborne && e.speed > 2.6) { G.stepAcc += e.speed * dt; if (G.stepAcc > 2.2) { G.stepAcc = 0; SFX.run('step') } }
    if (e.speed > 1) G.emoteCam = 0;
    G.netAcc += dt;
    if (G.netAcc >= (G.sess.kind === 'local' ? 0 : 1 / 30)) { G.netAcc = 0; sendState(e) }
    if (I.fire && canShoot() && G.swT <= .06 && G.cool <= 0) shoot(e);
  }

  function interpolate(dt) {
    const s = G.snap; if (!s) return;
    const delay = G.sess.kind === 'local' ? 0 : G.sess.kind === 'host' ? .05 : G.sess.kind === 'guest' ? .1 : .11;
    let a = s, b = s, k = 1;
    G.rt = delay ? Math.min(s.now, clock() + G.offset - delay) : s.now;
    if (delay) for (let i = G.buf.length - 1; i > 0; i--) if (G.buf[i - 1].now <= G.rt) { a = G.buf[i - 1]; b = G.buf[i]; k = clamp((G.rt - a.now) / (b.now - a.now || 1), 0, 1); break }
    const prev = new Map(a.p.map(x => [x[0], x]));
    for (const q of b.p) {
      const e = G.ents.get(q[0]); if (!e) continue;
      const p = prev.get(q[0]) || q, bits = q[6], emote = q[13] || null;
      if (e.id === G.you) { e.emote = emote; e.reload = G.rl; continue }
      const far = Math.hypot(q[1] - p[1], q[3] - p[3]) > 4;                    // renasceu: não desliza pelo mapa
      e.x = far ? q[1] : mix(p[1], q[1], k); e.y = far ? q[2] : mix(p[2], q[2], k); e.z = far ? q[3] : mix(p[3], q[3], k);
      e.yaw = angLerp(p[4], q[4], k); e.pitch = mix(p[5], q[5], k);
      e.dead = !!(bits & 1); e.crouch = !!(bits & 2); e.aim = !!(bits & 4); e.airborne = !!(bits & 8);
      if (q[7] !== e.gunKey && D.WEAPONS[q[7]]) { e.w = q[7]; setCharGun(e, q[7]) }
      e.hp = q[8]; e.reload = q[9]; e.k = q[10]; e.d = q[11]; e.a = q[12]; e.emote = emote; e.speed = q[14];
    }
  }

  function spectateList() {
    const m = me(), all = [...G.ents.values()].filter(e => !e.dead && !e.dummy && e.id !== G.you);
    const team = all.filter(e => G.mode !== 'ffa' && e.team === m.team);
    return team.length ? team : cs() ? all : [];
  }
  function spectate(dir) {
    const list = spectateList(); if (!list.length) return;
    const i = list.findIndex(e => e.id === G.spec);
    G.spec = list[(i + dir + list.length) % list.length].id;
  }

  function updateCamera(e, dt) {
    let fov = 70;
    if (G.dead) {
      if (cs()) {
        let t = G.ents.get(G.spec);
        if (!t || t.dead) { const l = spectateList(); t = l[0]; G.spec = t && t.id }
        HUD.spectate(t ? t.name + (t.bot ? ' (BOT)' : '') : null);
        if (t) { thirdPerson(t.x, t.y + (t.crouch ? 1.12 : 1.62), t.z, t.yaw, t.pitch * .6, 3.1, .5, 1); setFov(70, dt); return }
      }
      const k = G.ents.get(G.killer && G.killer.id), a = k ? Math.atan2(-(k.x - e.x), -(k.z - e.z)) : e.yaw;
      thirdPerson(e.x, e.y + 1.2, e.z, a, -.35, 3.4, 0, 1); setFov(70, dt); return;
    }
    const aimA = VM.aim, a = aimA * aimA * (3 - 2 * aimA);
    G.eye += ((e.crouch ? D.RULES.eyeCrouch : D.RULES.eye) - G.eye) * Math.min(1, dt * 14);
    const yaw = e.yaw + G.recY, pitch = clamp(e.pitch + G.recP, -1.5, 1.5), showEmote = G.t < (G.emoteCam || 0);
    const blend = showEmote ? 0 : S.fp ? 1 : a;
    if (showEmote) thirdPerson(e.x, e.y + 1.25, e.z, yaw + Math.PI, -.08, 3.2, 0, 1);
    else thirdPerson(e.x, e.y + G.eye, e.z, yaw, pitch, 2.5, .62, 1 - blend);
    camera.rotation.set(showEmote ? -.08 : pitch, showEmote ? yaw + Math.PI : yaw, 0, 'YXZ');
    if (G.shake > .01) { camera.position.x += rnd(-1, 1) * G.shake * .025; camera.position.y += rnd(-1, 1) * G.shake * .025; G.shake *= Math.max(0, 1 - dt * 8) }
    const W = D.WEAPONS[e.w];
    fov = mix(70, W.sight === 'scope' ? 20 : W.sight === 'x4' ? 24 : W.sight === 'x2' ? 34 : W.sight === 'dot' ? 48 : W.cat === 'pistol' ? 58 : 52, a) + (e.sprint && e.speed > 5 ? 5 : 0);
    setFov(fov, dt);
    e.mesh.visible = blend < .45;
  }
  function setFov(f, dt) { if (Math.abs(camera.fov - f) > .05) { camera.fov += (f - camera.fov) * Math.min(1, dt * 16); camera.updateProjectionMatrix() } }
  /* câmera atrás do ombro, puxada para a frente quando há parede (k: 0 = nos olhos, 1 = atrás) */
  function thirdPerson(x, y, z, yaw, pitch, back, side, k) {
    const f = fwd(yaw, pitch), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let ox = (-f[0] * back + rx * side) * k, oy = (-f[1] * back + .18) * k, oz = (-f[2] * back + rz * side) * k;
    const l = Math.hypot(ox, oy, oz);
    if (l > .01) { const d = G.world.wallDist(x, y, z, ox / l, oy / l, oz / l, l + .3), s = Math.max(0, Math.min(l, d - .25)) / l; ox *= s; oy *= s; oz *= s }
    camera.position.set(x + ox, y + oy, z + oz); camera.rotation.set(pitch, yaw, 0, 'YXZ');
  }

  /* identificação dos jogadores na partida: aliados (nome, avatar, vida, voz) a até 70 m e inimigos (compacto) a até 38 m quando
     estão na mira. Nada atravessa parede: toda etiqueta e marcador exige linha de visão e some no quadro em que a condição falha. */
  const tagDir = new THREE.Vector3();
  function tagPass(e, dt) {
    const ffa = G.mode === 'ffa', cp = camera.position; camera.getWorldDirection(tagDir);
    for (const v of G.ents.values()) {
      if (v.id === G.you) continue;
      if (v.dummy || v.dead) { if (v.mark) v.mark.visible = false; continue }
      const ally = !ffa && v.team === e.team, hy = v.y + (v.crouch ? 1.45 : 1.8);
      const dx = v.x - cp.x, dy = hy - cp.y, dz = v.z - cp.z, d = Math.hypot(dx, dy, dz);
      let show = d < (ally ? 70 : 38);
      if (show) {                                                       // linha de visão do jogador observado até a cabeça (reavaliada ~8x por segundo)
        v.losT = (v.losT || 0) - dt;
        if (v.losT <= 0) { v.losT = .1 + Math.random() * .04; v.los = G.world.los(e.x, e.y + 1.6, e.z, v.x, hy, v.z) }
        show = !!v.los;
      }
      if (show && !ally) show = !G.dead && (dx * tagDir.x + dy * tagDir.y + dz * tagDir.z) / d > .995;       // inimigo: só quando está sob a mira
      if (ally && !v.mark) { v.mark = teamMark(v.team === 0 ? 0x2aa3ff : 0xff453a); v.mesh.add(v.mark) }
      if (v.mark) v.mark.visible = ally && show;
      if (show) FX.tag(v.id, { name: v.name, bot: v.bot, av: v.look && v.look.avatar, kind: ally ? 'ally' : ffa ? 'rival' : 'enemy', team: v.team, hp: ally ? +clamp(v.hp / D.RULES.hp * 100, 0, 100).toFixed(0) : null, voice: !v.bot && typeof VOICE !== 'undefined' && VOICE.speaking(v.id) });
    }
  }

  function frame(dt) {
    if (!G.sess || !G.active) return;
    G.t += dt; Controls.tick(dt);
    G.sess.update(dt, G.paused);
    if (!G.sess || !G.active) return;
    const e = me(); if (!e) return;
    if (!G.paused) updateMe(e, dt);
    interpolate(dt);
    const cx = camera.position.x, cz = camera.position.z, lod = (Q().detail ? 38 : 26) * (Q().lod || 1);
    for (const v of G.ents.values()) {
      animChar(v, dt, Math.hypot(v.x - cx, v.z - cz) > lod);
      if (v.id !== G.you) v.mesh.visible = true;
    }
    const I = Controls.state, W = D.WEAPONS[e.w];
    VM.update(dt, { aim: !G.dead && I.aim, speed: G.dead ? 0 : e.speed, sprint: e.sprint, airborne: e.airborne, crouch: e.crouch, reload: G.rl, rel: W.rel, shells: W.mag - G.ammo, dx: G.lookDx || 0, dy: G.lookDy || 0 });
    G.lookDx = G.lookDy = 0;
    updateCamera(e, dt);
    tagPass(e, dt);
    FX.nades(G.snap && G.snap.n, G.snap ? Math.max(0, clock() + (G.offset || 0) - G.snap.now) : 0);
    FX.update(dt, camera, G.ents, { me: G.you, team: G.mode === 'ffa' ? null : e.team, showTags: true, first: VM.aim > .5 || S.fp });
    HUD.frame(dt);
  }

  const vmVisible = () => {
    const e = me(); if (!G.active || !e || G.dead || G.t < (G.emoteCam || 0)) return false;
    if (e.w === 'awm' && VM.aim > .82) return false;
    return S.fp || VM.aim > .12;
  };
  const scoped = () => { const e = me(); return !!(G.active && e && !G.dead && e.w === 'awm' && VM.aim > .82) };

  function render() {
    renderer.render(scene, camera);
    if (vmVisible()) VM.render(renderer, scene.environment);
  }

  /* ---------- fim e saída ---------- */
  function finish(data) {
    const info = { mode: G.mode, map: G.map, you: data.you || G.you };
    const winners = podiumList(data.results, info.you);
    G.active = false; G.sess = null; Controls.release(); HUD.hide(); FX.clear(); SFX.inMatch = false; G.trim = true; VOICE.matchEnded();
    podium(winners, data.results, info.you);
    UI.results(data, info);
  }
  function podiumList(res, you) {
    const list = res.players.slice().sort((a, b) => b.k - a.k || b.dmg - a.dmg);
    if (res.mode === 'ffa') return list.slice(0, 3);
    const team = res.winner === 0 || res.winner === 1 ? res.winner : list[0] && list[0].team;
    return list.filter(p => p.team === team).slice(0, 4);
  }
  /* os vencedores comemoram na própria base (quem perdeu vê o próprio time cabisbaixo) */
  function podium(list, res, you) {
    clearEnts(); G.podium = [];
    const cz = D.isCS(res.mode) ? -27 : 24, mine = res.players.find(p => p.id === you);
    list.forEach((p, i) => {
      const e = { id: 'pod' + i, x: [0, -1.25, 1.25, -2.5][i], y: 0, z: cz + [0, .5, .5, 1][i], yaw: 0, pitch: 0, speed: 0, w: p.w || 'ak47', look: p.look || {}, skins: {}, dead: false, reload: 0, emote: i === 0 ? 'comemorar' : i === 1 ? 'palmas' : i === 2 ? 'continencia' : 'joinha', name: p.name };
      e.y = G.world.groundAt(e.x, e.z, 0); e.mesh = createChar(e.look, res.mode === 'ffa' ? null : p.team); scene.add(e.mesh); setCharGun(e, e.w); e.yaw = Math.PI; G.podium.push(e);
    });
    G.podiumAt = { z: cz };
  }
  function clearPodium() { if (G.podium) for (const e of G.podium) scene.remove(e.mesh); G.podium = null }
  function renderPodium(dt) {
    const z = G.podiumAt.z, a = innerWidth / innerHeight;
    for (const e of G.podium) animChar(e, dt);
    camera.fov = 52; camera.updateProjectionMatrix();
    const d = a > 1.2 ? 4.4 : 7;
    camera.position.set(0, 1.45, z + d); camera.rotation.set(-.07, 0, 0);
    if (a > 1.2) camera.position.x = Math.tan(26 * Math.PI / 180) * a * d * .46;
    syncSky(camera); renderer.render(scene, camera);
  }

  function leave(silent) {
    const s = G.sess; G.sess = null; G.active = false; G.loading = false; G.paused = false;
    if (s) { s.on = {}; if (!silent || !s.done) s.leave() }
    clearPodium(); clearEnts(); FX.clear(); SFX.inMatch = false; HUD.hide(); G.trim = true; VOICE.matchEnded();
  }

  return { join, frame, render, leave, reload, switchTo, cycle, buy, throwNade, emote, emoji, inspect, look, assistK, spectate, slots, ownedWeapons, me, scoped, renderPodium, clearPodium, get cs() { return cs() } };
})();
