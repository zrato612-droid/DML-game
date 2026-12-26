/* Matchmaking automático do CS Normal e do CS Rank e execução das partidas no servidor. */
'use strict';
const crypto = require('crypto');
const D = globalThis.DML;
const eco = require('./economy');
const { Social } = require('./social');
const { Voice } = require('./voice');

const TICK = 1000 / 30, COLORS_SLOT = [0, 1, 1, 0, 0, 1, 1, 0];
const now = () => Date.now();

class Game {
  constructor(accounts, db, cfg = {}) {
    this.accounts = accounts; this.db = db;
    this.cfg = Object.assign({ waitCs: 12000, waitRank: 20000, loadMax: 60000, rejoinMax: 45000, freeze: 0 }, cfg);
    this.sessions = new Set(); this.queue = []; this.rooms = new Set(); this.byAcc = new Map(); this.live = new Map();
    this.social = new Social(accounts, db, this);
    this.voice = new Voice(this);
    this.timer = setInterval(() => this.matchmake(), 250);
    this.hb = setInterval(() => { for (const s of this.sessions) { if (!s.ws.alive) { s.ws.done(); continue } s.ws.alive = false; s.ws.ping() } }, 15000);
  }
  stop() { this.social.stop(); clearInterval(this.timer); clearInterval(this.hb); for (const r of this.rooms) r.dispose(); for (const s of this.sessions) s.ws.close() }

  connect(ws, ip) {
    const s = { ws, ip, acc: null, n: 0, sec: 0 };
    this.sessions.add(s);
    ws.on('message', t => {
      const sec = now() / 1000 | 0; if (sec !== s.sec) { s.sec = sec; s.n = 0 } if (++s.n > 160) return ws.close();
      let m; try { m = JSON.parse(t) } catch (e) { return }
      if (!m || typeof m !== 'object') return;
      try { this.message(s, m) } catch (e) { console.error('Erro na mensagem', m.type, e) }
    });
    ws.on('close', () => this.disconnect(s));
    return s;
  }
  send(s, obj) { if (s && s.ws.open) s.ws.send(JSON.stringify(obj)) }

  message(s, m) {
    if (m.type === 'ping') return this.send(s, { type: 'pong', t: m.t });
    if (m.type === 'auth') {
      const acc = this.accounts.auth(m.token); if (!acc) return this.send(s, { type: 'err', code: 'auth', msg: 'Sessão inválida. Entre novamente.' });
      for (const o of this.sessions) if (o !== s && o.acc === acc) { this.send(o, { type: 'err', code: 'replaced', msg: 'Sua conta foi aberta em outro aparelho.' }); o.acc = null; this.dequeue(o); const r = this.byAcc.get(acc.id); if (r) r.drop(o); o.ws.close() }
      s.acc = acc; this.live.set(acc.id, s); this.send(s, { type: 'auth', ok: true, profile: eco.view(acc) });
      const room = this.byAcc.get(acc.id); if (room) room.rejoin(s);
      this.social.online(acc);
      return;
    }
    if (!s.acc) return this.send(s, { type: 'err', code: 'auth', msg: 'Faça login primeiro.' });
    const room = this.byAcc.get(s.acc.id);
    switch (m.type) {
      case 'queue': {
        if (m.mode !== 'cs' && m.mode !== 'csrank') return this.send(s, { type: 'err', code: 'mode', msg: m.mode === 'br' ? 'Battle Royale ainda não está disponível. Em breve!' : 'Modo inválido.' });
        if (room) return room.rejoin(s);
        const party = this.social.partyOf(s.acc), grp = party && party.members.length > 1 ? party : null;
        let members = [s];
        if (grp) {
          if (grp.leader !== s.acc.id) return this.send(s, { type: 'err', code: 'party', msg: 'Só o líder do grupo inicia a busca.' });
          members = grp.members.map(id => this.live.get(id));
          if (members.some(x => !x)) return this.send(s, { type: 'err', code: 'party', msg: 'Um jogador do grupo está sem conexão.' });
          if (members.some(x => this.byAcc.has(x.acc.id))) return this.send(s, { type: 'err', code: 'party', msg: 'Alguém do grupo está em uma partida.' });
          if (grp.queued) return;
        }
        if (m.mode === 'csrank') {
          const late = members.find(x => x.acc.cooldown > now());
          if (late) return this.send(s, { type: 'err', code: 'cooldown', msg: late === s ? `Você abandonou uma partida. Aguarde ${Math.ceil((s.acc.cooldown - now()) / 60000)} min para jogar CS Rank.` : `${late.acc.name} abandonou uma partida e ainda não pode jogar CS Rank.` });
          const tiers = members.map(x => D.tierOf(x.acc.rank.pts));
          if (Math.max(...tiers) - Math.min(...tiers) > 2) return this.send(s, { type: 'err', code: 'party', msg: 'As patentes do grupo estão muito distantes para o CS Rank (no máximo 2 patentes de diferença).' });
        }
        for (const x of members) this.dequeue(x);
        if (grp) { grp.queued = true; grp.mode = m.mode; this.social.broadcast(grp) }
        const tier = Math.round(members.reduce((a, x) => a + D.tierOf(x.acc.rank.pts), 0) / members.length);
        const e = { s, members, mode: m.mode, since: now(), said: 0, party: grp, tier };
        this.queue.push(e); this.backfill(e); if (this.queue.includes(e)) this.status(e);
        return;
      }
      case 'cancel': { const gone = this.dequeue(s); if (!gone.length) this.send(s, { type: 'queue', cancelled: true }); return }
      case 'party_invite': return this.social.invite(s, m);
      case 'party_respond': return this.social.respond(s, String(m.id || ''), m.accept === true);
      case 'party_leave': return this.social.leave(s);
      case 'party_kick': return this.social.kick(s, m.dml);
      case 'party_size': return this.social.size(s, m.n);
      case 'party_mode': return this.social.mode(s, m.mode);
      case 'party_emote': return this.social.emote(s, m);
      case 'voice_join': return this.voice.join(s);
      case 'voice_leave': return this.voice.leave(s);
      case 'voice_sig': return this.voice.sig(s, m);
      case 'loading': return room && room.progress(s, m.p);
      case 'loaded': return room && room.loaded(s);
      case 'in': return room && room.input(s, m.m);
      case 'leave': return room && room.leave(s);
    }
  }
  /* tira da fila a entrada em que s está (sozinho ou em grupo); avisa quem estava junto */
  /* conta excluída: sai de grupo, fila e partida */
  async forget(acc) {
    const s = this.live.get(acc.id); const p = this.social.partyOf(acc); if (p) this.social.removeMember(p, acc, 'excluiu a conta');
    if (s) { this.dequeue(s); const r = this.byAcc.get(acc.id); if (r) await r.leave(s); this.live.delete(acc.id); s.acc = null; this.send(s, { type: 'err', code: 'auth', msg: 'Conta excluída.' }); s.ws.close() }
  }
  dequeue(s, why) {
    const gone = this.queue.filter(e => e.members.includes(s)); if (!gone.length) return gone;
    this.queue = this.queue.filter(e => !gone.includes(e));
    for (const e of gone) {
      if (e.party) { e.party.queued = false; this.social.broadcast(e.party) }
      for (const x of e.members) if (x !== s || why === undefined) this.send(x, { type: 'queue', cancelled: true, msg: x === s ? '' : why || '' });
    }
    return gone;
  }
  /* o grupo mudou ou alguém caiu: a busca em grupo acaba */
  cancelParty(p, msg) {
    const e = this.queue.find(q => q.party === p); if (!e) return;
    this.queue = this.queue.filter(q => q !== e); p.queued = false;
    for (const x of e.members) this.send(x, { type: 'queue', cancelled: true, msg });
  }
  disconnect(s) {
    this.voice.leave(s); this.sessions.delete(s); this.dequeue(s, s.acc ? `${s.acc.name} perdeu a conexão.` : '');
    const r = s.acc && this.byAcc.get(s.acc.id); if (r) r.drop(s);
    if (s.acc && this.live.get(s.acc.id) === s) { this.live.delete(s.acc.id); this.social.offline(s.acc) }
  }
  status(e) { e.said = now(); const n = this.queue.filter(q => q.mode === e.mode).reduce((a, q) => a + q.members.length, 0); for (const x of e.members) this.send(x, { type: 'queue', mode: e.mode, elapsed: now() - e.since, searching: n, maxWait: e.mode === 'cs' ? this.cfg.waitCs : this.cfg.waitRank, group: e.members.length }) }

  /* quem chega enquanto uma partida de CS Normal ainda carrega ocupa o lugar de um bot */
  backfill(e) {
    if (e.mode !== 'cs' || e.members.length !== 1) return;
    for (const r of this.rooms) if (r.mode === 'cs' && r.state === 'loading' && r.takeBot(e.s)) return this.dequeue(e.s);
  }

  /* escolhe, a partir da entrada mais antiga, quem cabe em duas equipes de 4 SEM separar nenhum grupo */
  pack(list, head) {
    const team = [[], []], size = [0, 0], chosen = [];
    const place = e => { const n = e.members.length; for (const t of size[0] <= size[1] ? [0, 1] : [1, 0]) if (size[t] + n <= 4) { team[t].push(e); size[t] += n; chosen.push(e); return true } return false };
    place(head); for (const e of list) if (e !== head && size[0] + size[1] < 8) place(e);
    return { chosen, team, humans: size[0] + size[1] };
  }
  matchmake() {
    const t = now();
    for (const mode of ['cs', 'csrank']) {
      let guard = 0;
      while (guard++ < 20) {
        const q = this.queue.filter(e => e.mode === mode).sort((a, b) => a.since - b.since); if (!q.length) break;
        let found = null;
        /* procura 8 pessoas reais primeiro; na ranqueada, patentes próximas, abrindo com a espera */
        for (const head of q) {
          const waited = t - head.since, maxWait = mode === 'cs' ? this.cfg.waitCs : this.cfg.waitRank;
          let list = q;
          if (mode === 'csrank') {
            const win = waited < maxWait * .5 ? 1 : waited < maxWait * .85 ? 2 : 99;
            list = q.filter(e => Math.abs(e.tier - head.tier) <= win);
          }
          const pk = this.pack(list, head);
          if (pk.humans >= 8 || waited >= maxWait) { found = pk; break }
        }
        if (!found) break;
        this.queue = this.queue.filter(e => !found.chosen.includes(e));
        new Room(this, mode, found.chosen, found.chosen.every(e => e.members.length === 1) ? null : found.team);
      }
    }
    for (const e of this.queue) if (t - e.said >= 1000) this.status(e);
  }
}

class Room {
  constructor(game, mode, entries, teams) {
    const sessions = entries.flatMap(e => e.members);
    this.game = game; this.mode = mode; this.id = crypto.randomBytes(6).toString('hex'); this.state = 'loading'; this.created = now(); this.members = new Map(); this.n = 0; this.emptyAt = 0;
    const map = D.CS_MAPS[crypto.randomInt(D.CS_MAPS.length)];
    const tiers = sessions.map(s => D.tierOf(s.acc.rank.pts)), avgTier = Math.round(tiers.reduce((a, b) => a + b, 0) / tiers.length);
    this.skill = mode === 'csrank' ? D.BOTSKILL[avgTier] : .35 + Math.random() * .25;
    this.match = new D.Match({ id: this.id, mode, map, skill: this.skill });
    /* grupos ficam sempre na mesma equipe; quem entrou sozinho é distribuído por força. Bots completam o 4 x 4 */
    const flip = crypto.randomInt(2), count = [0, 0];
    if (teams) teams.forEach((list, t) => list.forEach(e => e.members.forEach(s => { this.addHuman(s, 'p' + this.n++, t ^ flip); count[t ^ flip]++ })));
    else sessions.slice().sort((a, b) => b.acc.rank.pts - a.acc.rank.pts).forEach((s, i) => { const team = COLORS_SLOT[i] ^ flip; this.addHuman(s, 'p' + this.n++, team); count[team]++ });
    const names = D.BOT_NAMES.slice().sort(() => Math.random() - .5);
    for (const team of [0, 1]) while (count[team] < 4) { this.addBot(team, names.pop(), avgTier); count[team]++ }
    game.rooms.add(this);
    for (const e of entries) if (e.party) { e.party.queued = false; game.social.broadcast(e.party) }
    for (const m of this.members.values()) this.sendFound(m, false);
    this.last = process.hrtime.bigint(); this.frame = 0;
    this.timer = setInterval(() => { try { this.tick() } catch (e) { console.error('Erro na partida', this.id, e); this.abort() } }, TICK);
  }
  addHuman(s, pid, team) {
    const a = s.acc, eq = a.eq;
    this.match.add({ id: pid, name: a.name, team, acc: a.id, rankPts: a.rank.pts, skins: eq.skins, look: D.lookOf(eq),
      emotes: Object.keys(D.EMOTES).filter(k => eco.owns(a, 'em:' + k)), emojis: Object.keys(D.EMOJIS).filter(k => eco.owns(a, 'ej:' + k)) });
    this.members.set(a.id, { acc: a, s, pid, team, loaded: false, pct: 0, left: false, ip: s.ip });
    this.game.byAcc.set(a.id, this);
  }
  addBot(team, name, avgTier) {
    const chars = ['soldado', 'ranger', 'recruta', 'veterano'];
    this.match.add({ id: 'p' + this.n++, name: name || 'Recruta', team, bot: true, skill: this.skill, rankPts: this.mode === 'csrank' ? D.RANKS[avgTier].min : 0, look: { char: chars[this.n % 4], uniform: 'padrao', helmet: 'padrao', backpack: 'padrao' } });
  }
  takeBot(s) {
    if (this.members.size >= 8 || ![...this.members.values()].some(m => !m.left && m.s)) return false;
    const humans = [0, 0]; for (const m of this.members.values()) humans[m.team]++;
    const team = humans[0] <= humans[1] ? 0 : 1;
    const bot = [...this.match.players.values()].find(p => p.bot && !p.acc && p.team === team); if (!bot) return false;
    this.match.remove(bot.id); this.addHuman(s, bot.id, team);
    const me = this.members.get(s.acc.id); this.sendFound(me, false);
    this.broadcast({ type: 'roster', players: this.match.info() });
    return true;
  }
  sendFound(m, resume) { this.game.send(m.s, { type: 'found', resume, id: this.id, mode: this.mode, map: this.match.map, you: m.pid, players: this.match.info() }) }
  broadcast(o) { const t = JSON.stringify(o); for (const m of this.members.values()) if (m.s && m.s.ws.open) m.s.ws.send(t) }
  member(s) { const m = this.members.get(s.acc && s.acc.id); return m && m.s === s ? m : null }

  progress(s, p) { const m = this.member(s); if (!m || typeof p !== 'number') return; m.pct = Math.max(0, Math.min(100, p | 0)); if (this.state === 'loading') this.broadcast(this.loadState()) }
  loadState() { return { type: 'loading', p: Object.fromEntries([...this.members.values()].filter(m => !m.left).map(m => [m.pid, m.loaded ? 100 : m.pct])) } }
  loaded(s) {
    const m = this.member(s); if (!m) return;
    m.loaded = true; m.pct = 100;
    const p = this.match.players.get(m.pid);
    if (this.state === 'playing') { this.control(p, m, true); this.game.send(s, { type: 'start', now: this.match.t }) }
    else { this.broadcast(this.loadState()); this.maybeStart() }
  }
  control(p, m, human) {
    if (!p) return;
    p.bot = !human; p.gone = !human; p.tp++; p.budget = 2; if (!human) D.botReset(p);
    this.match.roster++; this.broadcast({ type: 'roster', players: this.match.info() });
  }
  maybeStart() {
    if (this.state !== 'loading') return;
    const live = [...this.members.values()].filter(m => !m.left && m.s);
    if (!live.every(m => m.loaded) && now() - this.created < this.game.cfg.loadMax) return;
    if (!live.length) return;
    this.state = 'playing';
    for (const m of this.members.values()) if (!m.loaded && !m.left) this.control(this.match.players.get(m.pid), m, false);   // quem não carregou: bot assume até chegar
    this.match.start(); this.broadcast({ type: 'start', now: this.match.t });
  }
  input(s, msg) { const m = this.member(s); if (m && this.state === 'playing' && msg) this.match.input(m.pid, msg) }

  drop(s) {
    const m = [...this.members.values()].find(x => x.s === s); if (!m || this.state === 'done') return;
    m.s = null; m.loaded = false; m.pct = 0;
    if (this.state === 'playing') this.control(this.match.players.get(m.pid), m, false);
    this.maybeStart();
  }
  rejoin(s) {
    const m = this.members.get(s.acc.id); if (!m || m.left || this.state === 'done') return;
    m.s = s; m.ip = s.ip; m.loaded = false; m.pct = 0; this.emptyAt = 0;
    this.sendFound(m, true);
  }
  async leave(s) {
    const m = this.member(s); if (!m || this.state === 'done') return;
    m.left = true; m.s = null;
    this.game.byAcc.delete(m.acc.id);
    const p = this.match.players.get(m.pid); if (p) this.control(p, m, false);
    let rank = null;
    if (this.mode === 'csrank') { rank = eco.abandon(m.acc); await this.game.db.save(m.acc) }
    this.game.send(s, { type: 'left', rank, profile: eco.view(m.acc) });
    this.maybeStart();
    if (![...this.members.values()].some(x => !x.left)) this.abort();
  }

  tick() {
    const t = process.hrtime.bigint(), dt = Math.min(.1, Number(t - this.last) / 1e9); this.last = t;
    const nobody = ![...this.members.values()].some(m => !m.left && m.s);
    if (this.state === 'loading') {
      if (nobody) { if (!this.emptyAt) this.emptyAt = now(); if (now() - this.emptyAt > this.game.cfg.rejoinMax) return this.abort() } else this.emptyAt = 0;
      this.maybeStart(); if (this.state === 'loading' && now() - this.created > this.game.cfg.loadMax) this.abort(); return;
    }
    if (nobody) { if (!this.emptyAt) this.emptyAt = now(); if (now() - this.emptyAt > this.game.cfg.rejoinMax) return this.abort() } else this.emptyAt = 0;
    this.match.step(dt);
    if (++this.frame % 2 && this.match.ph !== 'done') return;
    const ev = this.match.drain(), end = ev.find(e => e.t === 'end'), common = ev.filter(e => e.t !== 'end' && !e.to);
    const snap = JSON.stringify(this.match.snapshot()), evs = JSON.stringify(common);
    for (const m of this.members.values()) {
      if (!m.s || !m.s.ws.open || !m.loaded) continue;
      const mine = ev.filter(e => e.to === m.pid);
      m.s.ws.send('{"type":"s","s":' + snap + ',"me":' + JSON.stringify(this.match.priv(m.pid)) + ',"ev":' + (mine.length ? JSON.stringify(common.concat(mine)) : evs) + '}');
    }
    if (end) this.finish(end.results);
  }

  /* encerra e paga: só quem jogou até o fim recebe; quem sumiu de uma ranqueada leva a penalidade */
  finish(res) {
    if (this.state === 'done') return; this.state = 'done'; clearInterval(this.timer);
    const byPid = new Map(res.players.map(p => [p.id, p]));
    const members = [...this.members.values()], pub = Object.assign({}, res, { players: res.players.map(({ acc, ...p }) => Object.assign(p, { human: !!acc })) });
    for (const m of members) {
      if (m.left) continue;
      this.game.byAcc.delete(m.acc.id);
      const me = byPid.get(m.pid); if (!me) continue;
      let reward = null, rank = null;
      if (!m.s || me.gone) { if (this.mode === 'csrank') rank = eco.abandon(m.acc) }
      else {
        const sameNet = members.some(o => o !== m && !o.left && o.team !== m.team && o.ip === m.ip && !/^(::1|::ffff:127\.|127\.)/.test(m.ip || '127.'));
        reward = eco.settle(m.acc, res, me, { sameNet }); rank = reward.rank;
      }
      this.game.db.save(m.acc).then(
        () => this.game.send(m.s, { type: 'result', results: pub, you: m.pid, reward, rank, profile: eco.view(m.acc) }),
        () => this.game.send(m.s, { type: 'err', code: 'save', msg: 'Não foi possível salvar o resultado agora. Ele será reenviado ao armazenamento.' }));
    }
    this.game.rooms.delete(this);
  }
  /* partida interrompida (ninguém voltou ou erro): sem prêmios; abandono da ranqueada é penalizado */
  abort() {
    if (this.state === 'done') return; const started = this.state === 'playing'; this.state = 'done'; clearInterval(this.timer);
    for (const m of this.members.values()) {
      if (m.left) continue;
      this.game.byAcc.delete(m.acc.id);
      if (!m.s && started && this.mode === 'csrank') { eco.abandon(m.acc); this.game.db.save(m.acc).catch(() => {}) }
      this.game.send(m.s, { type: 'aborted', msg: 'A partida foi cancelada.' });
    }
    this.game.rooms.delete(this);
  }
  dispose() { clearInterval(this.timer); this.state = 'done' }
}
module.exports = { Game, Room };
