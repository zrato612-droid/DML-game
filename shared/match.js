/* A partida: única autoridade sobre vida, dano, munição, recarga, compras, dinheiro da partida, rodadas e placar.
   Roda no servidor (CS Normal / CS Rank), no celular do dono da sala (salas privadas) e localmente (modos offline).
   O cliente só envia comandos (input) e desenha o que recebe (snapshot, priv, eventos). */
(function (D) {
'use strict';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, num = v => typeof v === 'number' && isFinite(v), r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
D.isCS = mode => mode === 'cs' || mode === 'csrank' || mode === 'cstrain';
const SWITCH_TIME = .45;

D.Match = class Match {
  constructor(o) {
    this.id = o.id || 'local'; this.mode = o.mode; this.map = o.map; this.cs = D.isCS(o.mode);
    this.world = new D.World(o.map); this.liveT = (D.MAPS[o.map] && D.MAPS[o.map].live) || D.CS.live; this.t = 0; this.ph = 'load'; this.left = 0; this.round = 0; this.s = [0, 0]; this.win = -1; this.why = '';
    this.limit = o.limit || 20; this.timeLimit = o.timeLimit || 0; this.skill = o.skill ?? .4; this.players = new Map(); this.events = []; this.noise = [];
    this.nades = []; this.winds = []; this.nadeId = 0; this.streak = [0, 0]; this.wave = 0; this.waveAt = 0; this.winner = -1; this.roster = 0; this.acc = 0;
    for (const p of o.players || []) this.add(p);
  }

  /* ---------- jogadores ---------- */
  add(o) {
    const p = {
      id: o.id, name: o.name || 'Soldado', team: o.team || 0, bot: !!o.bot, dummy: !!o.dummy, skill: o.skill ?? this.skill, acc: o.acc || null,
      look: o.look || {}, skins: o.skins || {}, owned: o.owned || D.WK.filter(k => !D.WEAPONS[k].unlock), emotes: o.emotes || Object.keys(D.EMOTES), emojis: o.emojis || Object.keys(D.EMOJIS),
      weapon: D.WEAPONS[o.weapon] ? o.weapon : 'ak47', rankPts: o.rankPts || 0,
      x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, yaw: 0, pitch: 0, crouch: false, sprint: false, aim: false, airborne: false, speed: 0,
      hp: D.RULES.hp, vest: 0, helmet: 0, nades: 0, nadeAt: 0, dead: false, prim: null, sec: 'glock', w: 'glock', ammo: {}, res: {}, money: D.CS.start,
      k: 0, d: 0, a: 0, dmg: 0, hsk: 0, surv: 0, shots: 0, hits: 0, moved: 0, rounds: 0, gone: false, goneRounds: 0,
      hurtAt: -99, lastShot: -99, shotN: 0, nextShot: 0, reloadEnd: 0, drawEnd: 0, tp: 0, co: 0, budget: 2, hist: [], dmgBy: {}, lostGear: false, respawnAt: 0, emoteAt: 0, emote: null, movedAt: -99, ai: null
    };
    this.players.set(p.id, p); this.roster++;
    if (this.cs) { this.give(p, 'glock'); p.w = 'glock' }
    else { const w = p.weapon; if (D.SECONDARY(w)) { p.sec = w; p.prim = null } else p.prim = w; this.give(p, p.sec); if (p.prim) this.give(p, p.prim); p.w = p.prim || p.sec }
    if (this.ph !== 'load') this.place(p);
    return p;
  }
  remove(id) { if (this.players.delete(id)) this.roster++ }
  foe(a, b) { return a !== b && (this.mode === 'ffa' || a.team !== b.team) }
  slotOf(team, p) { let i = 0; for (const o of this.players.values()) { if (o === p) return i; if (o.team === team) i++ } return 0 }

  give(p, k) { p.ammo[k] = D.WEAPONS[k].mag; p.res[k] = this.cs ? D.resFull(k) : -1 }

  place(p) {
    let s;
    if (p.dummy) s = [p.homeX, p.homeZ];
    else if (this.cs) s = D.csSpawns(this.map)[p.team][this.slotOf(p.team, p) % 4];
    else if (this.mode === 'train') s = [0, 24];
    else {
      const sp = D.ffaSpawns(this.map), far = this.world.size > 100 ? 150 : 80; let best = sp[0], bd = -1;
      for (const c of sp) { if (this.world.blocked(c[0], c[1], 0)) continue; let md = 1e9; for (const o of this.players.values()) if (o !== p && !o.dead && this.foe(p, o)) md = Math.min(md, Math.hypot(o.x - c[0], o.z - c[1])); md = Math.min(md, far) + Math.random() * 6; if (md > bd) { bd = md; best = c } }
      s = best;
    }
    p.x = s[0]; p.z = s[1]; p.y = this.world.groundAt(p.x, p.z, 0); p.vx = p.vz = p.vy = 0; p.speed = 0; p.airborne = false; p.crouch = false; p.aim = false;
    p.yaw = this.cs ? (p.team ? 0 : Math.PI) : Math.atan2(p.x, p.z); p.pitch = 0; p.hist = []; p.tp++; p.budget = 2;
    if (p.bot) D.botReset(p);
  }

  start() {
    if (this.ph !== 'load') return;
    if (this.cs) this.nextRound();
    else {
      this.ph = 'live'; this.left = this.timeLimit;
      if (this.mode === 'train') for (let i = 0; i < 6; i++) { const d = this.add({ id: 'dummy' + i, name: 'Alvo ' + (i + 1), team: 9, dummy: true, weapon: 'glock' }); d.homeX = -15 + i * 6; d.homeZ = -6 }
      for (const p of this.players.values()) this.place(p);
      if (this.mode === 'survival') this.nextWave();
      this.emit({ t: 'phase', ph: 'live', round: 0 });
    }
  }

  nextRound() {
    this.round++; this.nades = []; this.winds = []; this.ph = 'freeze'; this.left = D.CS.freeze; this.win = -1; this.why = ''; this.noise = [];
    for (const p of this.players.values()) {
      if (p.lostGear) { p.prim = null; p.sec = 'glock'; p.vest = 0; p.helmet = 0; p.nades = 0; this.give(p, 'glock'); p.lostGear = false }
      if (p.sec === 'glock') this.give(p, 'glock');
      for (const k of [p.prim, p.sec]) if (k) this.refill(p, k);
      p.hp = D.RULES.hp; p.dead = false; p.reloadEnd = 0; p.shotN = 0; p.nextShot = 0; p.hurtAt = -99; p.dmgBy = {}; p.emote = null;
      p.w = p.prim || p.sec; this.place(p);
    }
    this.emit({ t: 'phase', ph: 'freeze', round: this.round });
    for (const p of this.players.values()) if (p.bot) D.botBuy(this, p);
  }
  refill(p, k) { const mag = D.WEAPONS[k].mag, need = mag - p.ammo[k]; if (need <= 0 || p.res[k] === 0) return; const n = p.res[k] < 0 ? need : Math.min(need, p.res[k]); p.ammo[k] += n; if (p.res[k] > 0) p.res[k] -= n }

  nextWave() {
    this.wave++; const n = 2 + this.wave * 2, kit = ['glock', 'mp40', 'ump', 'thompson', 'famas', 'ak47', 'm4a1', 'xm8', 'groza'];
    for (const p of [...this.players.values()]) if (p.bot && p.dead) this.remove(p.id);
    for (let i = 0; i < Math.min(n, 14); i++) {
      const w = kit[Math.min(kit.length - 1, (Math.random() * Math.min(kit.length, 2 + this.wave)) | 0)];
      const b = this.add({ id: 'w' + this.wave + '_' + i, name: D.BOT_NAMES[i % D.BOT_NAMES.length], team: 1, bot: true, weapon: w, skill: clamp(this.skill - .1 + this.wave * .04, 0, 1), look: { uniform: 'noturno', team: 1 } });
      this.place(b);
    }
    this.emit({ t: 'wave', n: this.wave });
  }

  emit(e) { this.events.push(e) }
  drain() { const e = this.events; this.events = []; return e }
  deny(p, why) { if (!p.bot) this.emit({ t: 'deny', to: p.id, why }); return false }

  /* ---------- comandos vindos do jogador ---------- */
  input(id, msg) {
    const p = this.players.get(id); if (!p || !msg || p.bot || this.ph === 'done' || this.ph === 'load') return;
    switch (msg.t) {
      case 'st': return this.move(p, msg);
      case 'fire': {
        const d = msg.d; if (!Array.isArray(d) || !d.every(num)) return; const l = Math.hypot(d[0], d[1], d[2]); if (l < .5 || l > 2) return;
        return this.fire(p, [d[0] / l, d[1] / l, d[2] / l], msg.vt);
      }
      case 'reload': return this.startReload(p);
      case 'switch': return this.switchTo(p, msg.w);
      case 'buy': return this.buy(p, msg.item);
      case 'nade': return this.throwNade(p, msg.d);
      case 'emote': return this.doEmote(p, msg.e);
      case 'emoji': {
        if (!D.EMOJIS[msg.e] || !p.emojis.includes(msg.e) || this.t < p.emoteAt) return; p.emoteAt = this.t + 1.5; return this.emit({ t: 'emoji', id: p.id, e: msg.e, team: p.team });
      }
    }
  }
  doEmote(p, e) { if (!D.EMOTES[e] || !p.emotes.includes(e) || p.dead || p.speed > 1 || this.t < p.emoteAt) return; p.emoteAt = this.t + 2.5; p.emote = { e, until: this.t + D.emoteDur(e) }; this.emit({ t: 'emote', id: p.id, e }) }

  /* o celular prevê o próprio movimento; aqui se confere velocidade, paredes e altura */
  move(p, m) {
    if (p.dead || m.tp !== p.tp || !num(m.x) || !num(m.y) || !num(m.z) || !num(m.yaw) || !num(m.pitch)) return;
    p.yaw = m.yaw; p.pitch = clamp(m.pitch, -1.45, 1.45); p.crouch = !!m.c; p.aim = !!m.a; p.sprint = !!m.s;
    const dist = Math.hypot(m.x - p.x, m.z - p.z);
    if (this.cs && this.ph === 'freeze') { if (dist > .3) p.co++; p.speed = 0; return }
    const w = this.world, ground = w.groundAt(m.x, m.z, m.y + .05);
    if (dist > p.budget || m.y < -.05 || m.y - ground > 1.9 || m.y > 9 || (w.blocked(m.x, m.z, m.y) && !w.blocked(p.x, p.z, p.y))) { p.co++; return }
    p.budget -= dist; p.moved += dist;
    if (dist > .015) p.movedAt = this.t;
    p.vx = num(m.vx) ? clamp(m.vx, -8, 8) : 0; p.vz = num(m.vz) ? clamp(m.vz, -8, 8) : 0; p.speed = this.t - p.movedAt < .15 ? Math.hypot(p.vx, p.vz) : 0;
    p.x = m.x; p.y = m.y; p.z = m.z; p.airborne = m.y - ground > .08;
    if (p.emote && p.speed > 1) p.emote = null;
  }

  spreadOf(p) {
    const W = D.WEAPONS[p.w], moving = this.t - p.movedAt < .15;
    return W.spr * (p.aim ? (p.w === 'awm' ? .15 : .35) : p.w === 'awm' ? 9 : 1) * (moving ? (p.sprint ? 2.4 : 1.6) : 1) * (p.airborne ? 2.4 : 1) * (p.crouch ? .75 : 1) * (1 + Math.min(.7, (this.t - p.lastShot < .35 ? p.shotN : 0) * .07));
  }

  canAct(p) { return !p.dead && this.ph === 'live' }

  fire(p, dir, vt) {
    if (!this.canAct(p)) return false;
    const k = p.w, W = D.WEAPONS[k];
    if (p.nextShot > this.t + .12 || this.t < p.drawEnd - .12) return false;
    if (p.reloadEnd) { if (p.reloadEnd - this.t > .15) return false; this.finishReload(p) }
    if (!(p.ammo[k] > 0)) { this.startReload(p); return false }
    p.ammo[k]--; p.shots++; p.emote = null;
    p.nextShot = Math.max(p.nextShot, this.t - .12) + W.rate / 1000;
    const spread = this.spreadOf(p);
    p.shotN = this.t - p.lastShot < Math.max(.32, W.rate / 1000 + .12) ? p.shotN + 1 : 1; p.lastShot = this.t;
    const ox = p.x, oy = D.eyeY(p), oz = p.z;
    /* compensação de atraso: os alvos voltam para onde o atirador os via (no máximo 0,45 s) */
    const back = !p.bot && num(vt) ? clamp(this.t - vt, 0, .45) : 0;
    const targets = [];
    for (const v of this.players.values()) if (!v.dead && this.foe(p, v)) targets.push([v, back ? this.rewind(v, this.t - back) : v]);
    const ends = [], hits = new Map();
    for (let i = 0; i < W.pel; i++) {
      const s = W.pel > 1 ? spread : spread, j = () => (Math.random() - .5) * 2 * s;
      let dx = dir[0] + j(), dy = dir[1] + j(), dz = dir[2] + j(); const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
      const wall = this.world.wallDist(ox, oy, oz, dx, dy, dz, W.rng);
      let best = null;
      for (const [v, pos] of targets) { const h = D.hitPlayer(pos, ox, oy, oz, dx, dy, dz); if (h && h.t < wall && (!best || h.t < best.t)) best = { v, t: h.t, part: h.part } }
      const dist = best ? best.t : wall, end = [r2(ox + dx * dist), r2(oy + dy * dist), r2(oz + dz * dist), best ? 2 : wall < W.rng ? 1 : 0];
      ends.push(end);
      if (best) {
        const fall = best.t > W.rng * .5 ? 1 - .3 * clamp((best.t - W.rng * .5) / (W.rng * .5), 0, 1) : 1;
        const mul = best.part === 'head' ? W.head : best.part === 'leg' ? D.RULES.legMul : 1;
        const key = best.v.id + '|' + best.part; let h = hits.get(key); if (!h) hits.set(key, h = { v: best.v, part: best.part, raw: 0, end }); h.raw += W.d * mul * fall;
      }
    }
    this.emit({ t: 'shot', id: p.id, w: k, o: [r2(ox), r2(oy), r2(oz)], e: ends });
    this.noise.push({ x: p.x, z: p.z, t: this.t, id: p.id }); if (this.noise.length > 24) this.noise.shift();
    if (hits.size) { p.hits++; for (const h of hits.values()) this.damage(h.v, h.raw * (p.bot && !h.v.bot ? D.botParams(p.skill).dmg : 1), p, h.part, k, h.end) }
    if (p.ammo[k] <= 0) this.startReload(p);
    return true;
  }

  rewind(v, at) {
    const h = v.hist; if (!h.length) return v;
    for (const s of h) if (s[0] >= at) return { x: s[1], y: s[2], z: s[3], crouch: s[4] };
    return v;
  }

  damage(v, raw, by, part, weapon, point) {
    if (v.dead || this.ph === 'done') return;
    const W = D.WEAPONS[weapon], R = D.RULES;
    let dmg = raw, armored = false;
    const protect = (val, block) => { const cut = dmg * block * (W && W.pierce ? W.pierce : 1); dmg -= cut; armored = true; return Math.max(0, val - cut) };
    if (part === 'head' && v.helmet > 0) v.helmet = protect(v.helmet, R.helmetBlock);
    else if (part === 'body' && v.vest > 0) v.vest = protect(v.vest, R.vestBlock);
    const n = Math.min(Math.max(1, Math.round(dmg)), Math.ceil(v.hp));
    v.hp -= n; v.hurtAt = this.t; if (v.hp < .5) v.hp = 0;
    if (by && by !== v) { by.dmg += n; const rec = v.dmgBy[by.id] || (v.dmgBy[by.id] = { n: 0, t: 0 }); rec.n += n; rec.t = this.t; D.botHurt(this, v, by) }
    this.emit({ t: 'dmg', by: by ? by.id : null, v: v.id, n, hs: part === 'head', armor: armored, x: point[0], y: point[1], z: point[2], fx: by ? r2(by.x) : 0, fz: by ? r2(by.z) : 0 });
    if (v.hp <= 0) this.die(v, by, part === 'head', weapon);
  }

  die(v, by, hs, weapon) {
    v.dead = true; v.hp = 0; v.d++; v.lostGear = true; v.reloadEnd = 0; v.emote = null; v.speed = 0; v.vx = v.vz = 0;
    let assist = null;
    if (by && by !== v) {
      by.k++; if (hs) by.hsk++;
      if (this.cs) by.money = Math.min(D.CS.max, by.money + D.CS.kill);
      let best = 29;
      for (const [id, rec] of Object.entries(v.dmgBy)) { if (id === by.id || this.t - rec.t > 10 || rec.n <= best) continue; const h = this.players.get(id); if (h && this.foe(h, v)) { best = rec.n; assist = h } }
      if (assist) assist.a++;
    }
    v.dmgBy = {};
    this.emit({ t: 'kill', by: by ? by.id : null, v: v.id, w: weapon, hs, as: assist ? assist.id : null });
    if (!this.cs) { v.respawnAt = this.t + (v.dummy ? 2 : v.bot ? 4 : 3); this.checkFree() }
  }

  checkFree() {
    if (this.cs || this.ph !== 'live') return;
    const all = [...this.players.values()].filter(p => !p.dummy);
    if (this.mode === 'survival') { if (all.some(p => !p.bot && p.dead)) this.finish(1); return }
    if (this.mode === 'train') return;
    if (this.mode === 'ffa') { const w = all.find(p => p.k >= this.limit); if (w) this.finish(w.id); return }
    const sum = [0, 0]; for (const p of all) sum[p.team] += p.k; this.s = sum;
    if (sum[0] >= this.limit || sum[1] >= this.limit) this.finish(sum[0] >= sum[1] ? 0 : 1);
  }

  startReload(p) {
    const k = p.w, W = D.WEAPONS[k];
    if (p.dead || p.reloadEnd || p.ammo[k] >= W.mag || p.res[k] === 0 || this.t < p.drawEnd - .15) return false;
    if (this.cs && this.ph === 'done') return false;
    p.reloadEnd = this.t + W.rel; p.emote = null;
    this.emit({ t: 'reload', id: p.id, w: k, dur: W.rel });
    return true;
  }
  finishReload(p) { p.reloadEnd = 0; this.refill(p, p.w) }

  /* troca cancela a recarga (sem ganhar munição) e a munição de cada arma é preservada */
  switchTo(p, k) {
    if (p.dead || !D.WEAPONS[k] || p.w === k) return false;
    if (this.cs) { if (k !== p.prim && k !== p.sec) return false }
    else {
      if (!p.owned.includes(k) && k !== p.prim && k !== p.sec) return this.deny(p, 'locked');
      if (p.ammo[k] === undefined) this.give(p, k);
      if (D.SECONDARY(k)) p.sec = k; else p.prim = k;
    }
    p.w = k; p.reloadEnd = 0; p.drawEnd = this.t + SWITCH_TIME; p.shotN = 0;
    this.emit({ t: 'switch', id: p.id, w: k });
    return true;
  }

  /* loja da partida: só na fase de preparação, com o dinheiro da própria partida */
  buy(p, item) {
    if (!this.cs || this.ph !== 'freeze') return this.deny(p, 'closed');
    if (p.dead) return this.deny(p, 'closed');
    const C = D.CS;
    let price = 0, apply;
    if (D.WEAPONS[item]) {
      const slot = D.SECONDARY(item) ? 'sec' : 'prim';
      if (p[slot] === item) return this.deny(p, 'owned');
      price = D.WEAPONS[item].price; apply = () => { p[slot] = item; this.give(p, item); p.w = item; p.reloadEnd = 0; this.emit({ t: 'switch', id: p.id, w: item }) };
    } else if (item === 'vest') { if (p.vest >= D.RULES.vest) return this.deny(p, 'owned'); price = C.vest; apply = () => p.vest = D.RULES.vest }
    else if (item === 'helmet') { if (p.helmet >= D.RULES.helmet) return this.deny(p, 'owned'); price = C.helmet; apply = () => p.helmet = D.RULES.helmet }
    else if (item === 'nade') { if (p.nades >= C.nadeMax) return this.deny(p, 'owned'); price = C.nade; apply = () => p.nades++ }
    else if (item === 'ammo') {
      const list = [p.prim, p.sec].filter(Boolean), full = k => p.res[k] >= D.resFull(k) && p.ammo[k] >= D.WEAPONS[k].mag;
      if (list.every(full)) return this.deny(p, 'owned'); price = C.ammo; apply = () => list.forEach(k => this.give(p, k));
    } else return false;
    if (p.money < price) return this.deny(p, 'money');
    p.money -= price; apply();
    this.emit({ t: 'buy', to: p.id, item, price });
    return true;
  }

  /* ---------- granadas ---------- */
  throwNade(p, d) {
    const N = D.NADE;
    if (!this.cs || this.ph !== 'live' || p.dead || p.nades < 1 || this.t < p.nadeAt) return;
    if (!Array.isArray(d) || !d.every(num)) return; const l = Math.hypot(d[0], d[1], d[2]); if (l < .5 || l > 2) return;
    const dir = [d[0] / l, d[1] / l, d[2] / l], ey = p.y + (p.crouch ? 1.1 : 1.55);
    p.nades--; p.nadeAt = this.t + N.cd; p.emote = null;
    /* o braço leva um instante: a granada só sai da mão no momento da liberação (todos veem a mesma animação) */
    this.winds.push({ id: p.id, at: this.t + N.windup, dir });
    this.emit({ t: 'windup', id: p.id });
  }
  releaseNades() {
    const N = D.NADE;
    for (let i = this.winds.length - 1; i >= 0; i--) {
      const wd = this.winds[i]; if (this.t < wd.at) continue; this.winds.splice(i, 1);
      const p = this.players.get(wd.id); if (!p || p.dead || this.ph !== 'live') continue;
      const dir = wd.dir, ey = p.y + (p.crouch ? 1.1 : 1.55);
      let ox = p.x + dir[0] * .45, oy = ey + dir[1] * .45, oz = p.z + dir[2] * .45;
      if (!this.world.los(p.x, ey, p.z, ox, oy, oz)) { ox = p.x; oy = ey; oz = p.z }             // de frente para uma parede: nasce junto do corpo
      const n = { id: ++this.nadeId, by: p.id, x: ox, y: oy, z: oz, vx: dir[0] * N.speed + p.vx * .4, vy: dir[1] * N.speed + 2.2, vz: dir[2] * N.speed + p.vz * .4, at: this.t + N.fuse };
      this.nades.push(n); this.emit({ t: 'throw', id: p.id, nid: n.id });
    }
  }
  stepNades(dt) {
    const N = D.NADE, boxes = this.world.boxes, LIM = this.world.lim - .2;
    const hit = (x, y, z) => { for (const b of boxes) if (x > b.x0 - .06 && x < b.x1 + .06 && z > b.z0 - .06 && z < b.z1 + .06 && y > b.y0 - .06 && y < b.y1 + .06) return b; return null };
    for (let i = this.nades.length - 1; i >= 0; i--) {
      const n = this.nades[i];
      n.vy -= N.g * dt;
      let nx = n.x + n.vx * dt, ny = n.y + n.vy * dt, nz = n.z + n.vz * dt;
      if (Math.abs(nx) > LIM || hit(nx, n.y, n.z)) { n.vx *= -N.bounce; n.vz *= .8; nx = n.x }
      if (Math.abs(nz) > LIM || hit(nx, n.y, nz)) { n.vz *= -N.bounce; n.vx *= .8; nz = n.z }
      if (hit(nx, ny, nz)) { n.vy *= -N.bounce; n.vx *= .8; n.vz *= .8; ny = n.y }
      if (ny < .07) { ny = .07; n.vy = Math.abs(n.vy) * N.bounce; n.vx *= .82; n.vz *= .82; if (n.vy < 1) n.vy = 0 }
      n.x = nx; n.y = ny; n.z = nz;
      if (this.t >= n.at) { this.explode(n); this.nades.splice(i, 1) }
    }
  }
  explode(n) {
    const N = D.NADE, by = this.players.get(n.by);
    this.emit({ t: 'boom', x: r2(n.x), y: r2(n.y), z: r2(n.z) });
    for (const v of [...this.players.values()]) {
      if (v.dead || this.ph === 'done') continue;
      if (by && v !== by && !this.foe(by, v)) continue;                                    // sem fogo amigo; quem joga se machuca
      const cy = v.y + (v.crouch ? .6 : .95), d = Math.hypot(v.x - n.x, cy - n.y, v.z - n.z);
      if (d > N.radius || !this.world.los(n.x, n.y + .1, n.z, v.x, cy, v.z)) continue;
      this.damage(v, Math.max(6, N.dmg * Math.pow(1 - d / N.radius, 1.2)), by || null, 'body', 'nade', [n.x, cy, n.z]);
    }
  }

  /* ---------- passagem do tempo ---------- */
  step(dt) {
    if (this.ph === 'load' || this.ph === 'done') return;
    this.t += dt;
    for (const p of this.players.values()) {
      p.budget = Math.min(D.RULES.run * .7 + .6, p.budget + D.RULES.run * 1.15 * dt);
      if (p.reloadEnd && this.t >= p.reloadEnd) this.finishReload(p);
      if (!p.dead && p.hp < D.RULES.hp && this.t - p.hurtAt >= D.RULES.regenDelay) p.hp = Math.min(D.RULES.hp, p.hp + D.RULES.regenRate * dt);
      if (p.emote && this.t > p.emote.until) p.emote = null;
      if (p.dead && !this.cs && p.respawnAt && this.t >= p.respawnAt && this.mode !== 'survival') {
        p.respawnAt = 0; p.dead = false; p.hp = D.RULES.hp; p.hurtAt = -99; p.reloadEnd = 0;
        for (const k in p.ammo) this.give(p, k);
        this.place(p); this.emit({ t: 'spawn', id: p.id });
      }
    }
    if (this.mode === 'train') for (const p of this.players.values()) if (p.dummy && !p.dead) p.yaw = Math.PI;
    for (const p of this.players.values()) if (p.bot) D.botStep(this, p, dt);
    for (const p of this.players.values()) { p.hist.push([this.t, p.x, p.y, p.z, p.crouch]); while (p.hist.length && this.t - p.hist[0][0] > .6) p.hist.shift() }

    if (this.cs && this.winds.length) this.releaseNades();
    if (this.cs && this.nades.length) this.stepNades(dt);
    if (this.cs) this.stepRound(dt);
    else {
      if (this.mode === 'survival' && this.ph === 'live' && ![...this.players.values()].some(p => p.bot && !p.dead)) { if (!this.waveAt) this.waveAt = this.t + 3; else if (this.t >= this.waveAt) { this.waveAt = 0; this.nextWave() } }
      if (this.timeLimit && this.ph === 'live') { this.left -= dt; if (this.left <= 0) { const list = [...this.players.values()].filter(p => !p.dummy); if (this.mode === 'ffa') { list.sort((a, b) => b.k - a.k); this.finish(list[0] && list[0].id) } else { const s = [0, 0]; list.forEach(p => s[p.team] += p.k); this.finish(s[0] > s[1] ? 0 : s[1] > s[0] ? 1 : -1) } } }
    }
  }

  stepRound(dt) {
    this.left -= dt;
    if (this.ph === 'freeze') { if (this.left <= 0) { this.ph = 'live'; this.left = this.liveT; this.emit({ t: 'phase', ph: 'live', round: this.round }) } }
    else if (this.ph === 'live') {
      const al = [0, 0], hp = [0, 0];
      for (const p of this.players.values()) if (!p.dead) { al[p.team]++; hp[p.team] += p.hp }
      if (!al[0] || !al[1]) this.endRound(al[0] ? 0 : al[1] ? 1 : -1, 'elim');
      else if (this.left <= 0) this.endRound(al[0] !== al[1] ? (al[0] > al[1] ? 0 : 1) : Math.round(hp[0]) !== Math.round(hp[1]) ? (hp[0] > hp[1] ? 0 : 1) : -1, 'time');
    } else if (this.ph === 'over' && this.left <= 0) {
      if (this.s[0] >= D.CS.target || this.s[1] >= D.CS.target || this.round >= D.CS.maxRounds) this.finish(this.s[0] > this.s[1] ? 0 : this.s[1] > this.s[0] ? 1 : -1);
      else this.nextRound();
    }
  }

  endRound(w, why) {
    this.nades = []; this.winds = [];
    const C = D.CS;
    this.ph = 'over'; this.left = C.over; this.win = w; this.why = why; if (w >= 0) this.s[w]++;
    for (const t of [0, 1]) this.streak[t] = w === t ? 0 : w < 0 ? this.streak[t] : this.streak[t] + 1;
    for (const p of this.players.values()) {
      const pay = w === p.team ? C.win : C.loss + (w < 0 ? 0 : Math.min(C.streakMax, C.streak * Math.max(0, this.streak[p.team] - 1)));
      p.money = Math.min(C.max, p.money + pay); p.rounds++; if (!p.dead) p.surv++; if (p.gone) p.goneRounds++;
      if (!p.bot) this.emit({ t: 'pay', to: p.id, n: pay });
      p.reloadEnd = 0;
    }
    this.emit({ t: 'phase', ph: 'over', round: this.round, win: w, why, s: this.s.slice() });
    for (const p of this.players.values()) if (p.bot && !p.dead && p.team === w && Math.random() < .25) this.doEmote(p, Math.random() < .5 ? 'comemorar' : 'joinha');
  }

  finish(winner) {
    if (this.ph === 'done') return;
    this.ph = 'done'; this.winner = winner;
    this.emit({ t: 'end', results: this.results() });
  }

  results() {
    return {
      id: this.id, mode: this.mode, map: this.map, s: this.s.slice(), winner: this.winner, rounds: this.round, wave: this.wave, duration: Math.round(this.t),
      players: [...this.players.values()].filter(p => !p.dummy).map(p => ({ id: p.id, name: p.name, team: p.team, bot: p.bot, acc: p.acc, gone: p.gone, k: p.k, d: p.d, a: p.a, dmg: p.dmg, hsk: p.hsk, surv: p.surv, shots: p.shots, hits: p.hits, moved: Math.round(p.moved), rounds: p.rounds, goneRounds: p.goneRounds, look: p.look, w: p.prim || p.sec, rankPts: p.rankPts }))
    };
  }

  /* ---------- o que é enviado aos celulares ---------- */
  info() { return [...this.players.values()].map(p => ({ id: p.id, name: p.name, team: p.team, bot: p.bot, dummy: p.dummy, look: p.look, skins: p.skins, rankPts: p.rankPts, gone: p.gone })) }
  snapshot() {
    return {
      now: r3(this.t), n: this.nades.length ? this.nades.map(g => [g.id, r2(g.x), r2(g.y), r2(g.z), r2(g.vx), r2(g.vy), r2(g.vz)]) : undefined, ph: this.ph, left: r2(this.left), round: this.round, s: this.s.slice(), win: this.win, why: this.why, wave: this.wave, rv: this.roster,
      p: [...this.players.values()].map(p => [p.id, r2(p.x), r2(p.y), r2(p.z), r2(p.yaw), r2(p.pitch), (p.dead ? 1 : 0) | (p.crouch ? 2 : 0) | (p.aim ? 4 : 0) | (p.airborne ? 8 : 0), p.w, Math.ceil(p.hp), p.reloadEnd ? r2(p.reloadEnd - this.t) : 0, p.k, p.d, p.a, p.emote ? p.emote.e : 0, r2(p.speed)])
    };
  }
  priv(id) {
    const p = this.players.get(id); if (!p) return null;
    return {
      id, hp: Math.ceil(p.hp), vest: Math.ceil(p.vest), helmet: Math.ceil(p.helmet), rg: !p.dead && p.hp < D.RULES.hp && this.t - p.hurtAt >= D.RULES.regenDelay, dead: p.dead,
      w: p.w, prim: p.prim, sec: p.sec, ng: p.nades, ammo: p.ammo, res: p.res, money: p.money, rl: p.reloadEnd ? r3(p.reloadEnd - this.t) : 0,
      tp: p.tp, co: p.co, x: r3(p.x), y: r3(p.y), z: r3(p.z), yaw: r3(p.yaw), k: p.k, d: p.d, a: p.a, dmg: p.dmg
    };
  }
};
})(globalThis.DML = globalThis.DML || {});
