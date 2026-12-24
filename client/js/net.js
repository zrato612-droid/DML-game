/* Conta (HTTP), matchmaking (WebSocket) e as quatro formas de rodar uma partida:
   local (offline), servidor (CS Normal/Rank), dono de sala e convidado (salas privadas P2P).
   Todas entregam as mesmas mensagens para o jogo. */
'use strict';

const Net = (() => {
  let token = LS('token', null), profile = LS('profile', null), online = false, serverOffset = 0;
  const base = () => (S.srv ? S.srv.trim().replace(/\/+$/, '') : /^https?:$/.test(location.protocol) ? location.origin : '');
  const profSubs = new Set();
  const setProfile = p => { if (p) { profile = p; SV('profile', p); serverOffset = p.now - Date.now(); for (const f of profSubs) try { f(p) } catch (e) { console.error(e) } } };
  const setToken = t => { token = t; SV('token', t) };

  async function api(method, path, body, ms = 9000) {
    if (!base()) throw Object.assign(new Error('Informe o endereço do servidor nas configurações.'), { offline: true });
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms);
    let res, data;
    try {
      res = await fetch(base() + path, { method, signal: ctl.signal, headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}), body: body ? JSON.stringify(body) : undefined });
      data = await res.json();
    } catch (e) { online = false; throw Object.assign(new Error('Sem conexão com o servidor.'), { offline: true }) }
    finally { clearTimeout(to) }
    online = true;
    if (data.profile) setProfile(data.profile);
    if (!res.ok) throw Object.assign(new Error(data.error || 'Erro no servidor.'), { status: res.status, data });
    return data;
  }

  /* 'ok' conta válida · 'name' precisa criar a conta · 'offline' servidor fora do ar */
  async function boot() {
    if (!base()) return 'offline';
    try {
      if (token) { await api('GET', '/api/me'); return 'ok' }
      const h = await api('GET', '/health'); return h.ok ? 'name' : 'offline';
    } catch (e) {
      if (e.status === 401) { setToken(null); profile = null; SV('profile', null); return 'name' }
      return 'offline';
    }
  }
  const register = async name => { const r = await api('POST', '/api/register', { name }); setToken(r.token); setProfile(r.profile); return r };
  /* Google: o servidor fala com o Google (veja gauth.js); aqui só se adota a sessão que ele entrega */
  const adopt = r => { setToken(r.token); setProfile(r.profile); drop(); return r };
  const login = async (user, pass) => { const r = await api('POST', '/api/login', { user, pass }); setToken(r.token); setProfile(r.profile); drop(); return r };
  const logout = () => { drop(); setToken(null); profile = null; SV('profile', null) };
  /* convidado: conta de verdade no servidor (ID próprio e progresso salvos), só que sem Google. O nome é provisório e pode ser trocado de graça uma vez. */
  const guest = async () => { const r = await api('POST', '/api/register', { name: 'Convidado' + (1000 + Math.random() * 9000 | 0) }); setToken(r.token); setProfile(r.profile); drop(); return r };
  /* compra: o mesmo identificador é reenviado se a resposta se perder (o servidor não cobra duas vezes) */
  async function buy(item) {
    const reqId = uid();
    try { return await api('POST', '/api/buy', { item, reqId }) }
    catch (e) { if (!e.offline) throw e; await sleep(1200); return api('POST', '/api/buy', { item, reqId }) }
  }

  /* ---------- WebSocket do matchmaking ---------- */
  let ws = null, wsReady = null, ping = 0, latency = 0, handler = null, wantOpen = false, retry = 0;
  const subs = new Set();
  const emit = m => { for (const f of [handler, ...subs]) { if (!f) continue; try { f(m) } catch (e) { console.error(e); (window.__errs || []).push('net handler: ' + String(e && e.stack || e).slice(0, 300)) } } };
  function connect() {
    wantOpen = true;
    if (wsReady) return wsReady;
    return wsReady = new Promise((ok, no) => {
      if (!base() || !token) { wsReady = null; return no(new Error('Sem conta no servidor.')) }
      let done = false;
      const sock = ws = new WebSocket(base().replace(/^http/, 'ws') + '/ws');
      const fail = m => { if (!done) { done = true; wsReady = null; no(new Error(m)) } };
      const to = setTimeout(() => { fail('O servidor não respondeu.'); sock.close() }, 9000);
      sock.onopen = () => sock.send(JSON.stringify({ type: 'auth', token }));
      sock.onmessage = e => {
        let m; try { m = JSON.parse(e.data) } catch (x) { return }
        if (m.type === 'pong') { latency = Math.round(performance.now() - m.t); return }
        if (m.profile) setProfile(m.profile);
        if (m.type === 'auth') { done = true; clearTimeout(to); online = true; retry = 0; clearInterval(ping); ping = setInterval(() => sendWs({ type: 'ping', t: performance.now() }), 5000); ok() }
        if (m.type === 'err' && (m.code === 'auth' || m.code === 'replaced')) { wantOpen = false; fail(m.msg) }
        emit(m);
      };
      sock.onclose = () => {
        clearTimeout(to); clearInterval(ping); fail('Conexão fechada.');
        if (ws !== sock) return; ws = null; wsReady = null;
        if (wantOpen) { emit({ type: 'net', state: 'lost' }); reconnect() }
      };
      sock.onerror = () => {};
    });
  }
  async function reconnect() {
    while (wantOpen && !ws && retry < 30) {
      await sleep(Math.min(5000, 900 + retry++ * 400));
      if (!wantOpen || ws) return;
      try { await connect(); emit({ type: 'net', state: 'back' }); return } catch (e) {}
    }
    if (wantOpen && !ws) { wantOpen = false; emit({ type: 'net', state: 'dead' }) }
  }
  const sendWs = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)) };
  function drop() { wantOpen = false; clearInterval(ping); if (ws) { const s = ws; ws = null; s.onclose = null; s.close() } wsReady = null }

  return {
    api, boot, register, guest, login, adopt, logout, buy, base,
    on: f => { subs.add(f); return () => subs.delete(f) },
    onProfile: f => { profSubs.add(f); return () => profSubs.delete(f) },
    /* tempo de ida e volta até o servidor, em ms (-1 se não respondeu) */
    async pingMs() { const t = performance.now(); try { await api('GET', '/health', null, 4000); return Math.round(performance.now() - t) } catch (e) { return -1 } },
    social: () => api('GET', '/api/social'),
    ice: () => api('GET', '/api/ice'),
    friend: (what, dml) => api('POST', '/api/friend/' + what, { dml }),
    search: q => api('POST', '/api/friend/search', { q }),
    setProfile: (av, bn) => api('POST', '/api/profile', { av, bn }),
    deleteAccount: () => api('POST', '/api/delete', { confirm: 'EXCLUIR' }),
    /* o mesmo reqId é reenviado se a resposta se perder: o servidor devolve o mesmo resultado e não cobra de novo */
    async spin(wheel, ten, pay) {
      const body = { wheel, ten, pay, reqId: uid() };
      try { return await api('POST', '/api/royale/spin', body, 12000) }
      catch (e) { if (!e.offline) throw e; await sleep(1500); return api('POST', '/api/royale/spin', body, 12000) }
    },
    async incub(ten, pay) {
      const body = { ten, pay, reqId: uid() };
      try { return await api('POST', '/api/incub/draw', body, 12000) }
      catch (e) { if (!e.offline) throw e; await sleep(1500); return api('POST', '/api/incub/draw', body, 12000) }
    },
    async exchange(item) {
      const body = { item, reqId: uid() };
      try { return await api('POST', '/api/incub/exchange', body, 12000) }
      catch (e) { if (!e.offline) throw e; await sleep(1500); return api('POST', '/api/incub/exchange', body, 12000) }
    },
    incubHistory: () => api('GET', '/api/incub/history'),
    daily: () => api('POST', '/api/royale/daily', {}),
    royaleHistory: () => api('GET', '/api/royale/history'),
    equip: item => api('POST', '/api/equip', { item }),
    claim: key => api('POST', '/api/claim', { key }),
    setName: name => api('POST', '/api/name', { name }),
    setAccount: (user, pass) => api('POST', '/api/account', { user, pass }),
    refresh: () => api('GET', '/api/me'),
    connect, drop, send: sendWs, setHandler: f => handler = f,
    get profile() { return profile }, set profile(p) { setProfile(p) }, get online() { return online }, get token() { return token }, get latency() { return latency },
    serverNow: () => Date.now() + serverOffset
  };
})();

/* ---------- SESSÕES DE PARTIDA ---------- */
/* partida no próprio aparelho (modos offline): a mesma regra do servidor, sem valer moedas nem rank */
class LocalSession {
  constructor(cfg) {
    this.kind = 'local'; this.you = 'me'; this.on = {}; this.done = false;
    const m = this.match = new D.Match({ id: 'local', mode: cfg.mode, map: cfg.map, limit: cfg.limit, timeLimit: cfg.timeLimit, skill: cfg.skill });
    m.add(Object.assign({ id: 'me', team: 0 }, cfg.me));
    for (const b of cfg.bots || []) m.add(Object.assign({ bot: true, skill: cfg.skill }, b));
  }
  get info() { return { mode: this.match.mode, map: this.match.map, you: 'me', players: this.match.info() } }
  send(msg) { this.match.input('me', msg) }
  progress() {}
  ready() { this.rv = -1; this.match.start(); this.on.start && this.on.start(this.match.t); this.flush() }
  update(dt, paused) { if (this.done || paused) return; this.match.step(dt); this.flush() }
  flush() {
    const m = this.match, ev = m.drain(), end = ev.find(e => e.t === 'end');
    if (this.rv !== m.roster) { this.rv = m.roster; this.on.roster && this.on.roster(m.info()) }
    this.on.state && this.on.state(m.snapshot(), m.priv('me'), ev.filter(e => e.t !== 'end' && (!e.to || e.to === 'me')));
    if (end) { this.done = true; this.on.result && this.on.result({ results: end.results, you: 'me', reward: null, rank: null }) }
  }
  leave() { this.done = true }
}

/* CS Normal / CS Rank: quem manda na partida é o servidor */
class ServerSession {
  constructor(found) { this.kind = 'server'; this.isNet = true; this.you = found.you; this.info = found; this.on = {}; this.done = false }
  send(msg) { Net.send({ type: 'in', m: msg }) }
  progress(p) { Net.send({ type: 'loading', p }) }
  ready() { Net.send({ type: 'loaded' }) }
  receive(m) { deliver(this, m) }
  update() {}
  leave() { if (!this.done) Net.send({ type: 'leave' }); this.done = true }
}
function deliver(sess, m) {
  const on = sess.on;
  if (m.type === 's') on.state && on.state(m.s, m.me, m.ev);
  else if (m.type === 'loading') on.loading && on.loading(m.p);
  else if (m.type === 'start') on.start && on.start(m.now);
  else if (m.type === 'roster') on.roster && on.roster(m.players);
  else if (m.type === 'result') { sess.done = true; on.result && on.result(m) }
  else if (m.type === 'aborted') { sess.done = true; on.aborted && on.aborted(m.msg) }
}

/* ---------- SALAS PRIVADAS (PeerJS): o celular de quem cria é quem arbitra ---------- */
const Rooms = (() => {
  const PREFIX = 'dmlcf-', CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let cur = null;
  const MODES = { ffa: 'Cada um por si', tdm: 'Mata-mata em equipe', duel: 'Duelo 1v1', cs: 'CS 4 contra 4' };
  const cid = () => { let c = LS('cid', null); if (!c) SV('cid', c = uid().slice(0, 12)); return c };
  const cleanHello = h => ({
    cid: String(h.cid || '').slice(0, 16), name: String(h.name || 'Soldado').slice(0, 14), look: h.look && typeof h.look === 'object' ? h.look : {}, skins: h.skins && typeof h.skins === 'object' ? h.skins : {},
    weapon: D.WEAPONS[h.weapon] ? h.weapon : 'ak47', owned: Array.isArray(h.owned) ? h.owned.filter(k => D.WEAPONS[k]) : undefined, emotes: Array.isArray(h.emotes) ? h.emotes : undefined, emojis: Array.isArray(h.emojis) ? h.emojis : undefined, rankPts: +h.rankPts || 0
  });
  /* as salas diretas entre jogadores andam pelo PeerJS (WebRTC); o CS Normal/Rank anda pelo servidor do jogo */
  const mkPeer = id => id ? new Peer(id) : new Peer();
  const need = () => { if (typeof Peer === 'undefined') throw new Error('O módulo de salas (PeerJS) não carregou. Verifique a internet.') };
  const why = e => e.message || e.type

  /* ----- dono da sala ----- */
  function create(cfg, me, onRoom) {
    need(); leave();
    return new Promise((ok, no) => {
      const attempt = tries => {
        const code = Array.from({ length: 6 }, () => CODE[Math.random() * 32 | 0]).join(''), peer = mkPeer(PREFIX + code);
        let opened = false;
        const H = { host: true, code, peer, cfg: Object.assign({ mode: 'ffa', map: 'deposito', limit: 20, friendly: false }, cfg), members: new Map(), sess: null, onRoom, iv: 0 };
        peer.on('error', e => { if (opened) return; peer.destroy(); if (e.type === 'unavailable-id' && tries < 4) attempt(tries + 1); else no(new Error('Falha ao criar a sala: ' + why(e))) });
        peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => { try { peer.reconnect() } catch (e) {} }, 1500) });
        peer.on('connection', conn => accept(H, conn));
        peer.on('open', () => {
          if (opened) return; opened = true; cur = H;
          H.members.set('host', { pid: 'p0', cid: 'host', hello: cleanHello(me), team: 0, conn: null, off: false, seen: Date.now() });
          H.watch = setInterval(() => { for (const m of H.members.values()) if (m.conn && !m.off && Date.now() - m.seen > 12000) drop(H, m) }, 3000);
          ok(H); push(H);
        });
      };
      attempt(0);
    });
  }
  const max = H => H.cfg.mode === 'cs' ? 8 : H.cfg.mode === 'duel' ? 2 : 10;
  const view = H => ({ code: H.code, cfg: H.cfg, playing: !!H.sess, players: [...H.members.values()].map(m => ({ pid: m.pid, name: m.hello.name, team: m.team, off: m.off, host: m.cid === 'host' })) });
  const to = (m, msg) => { if (m.conn && m.conn.open) m.conn.send(msg) };
  function push(H) { const v = view(H); for (const m of H.members.values()) to(m, { type: 'room', room: v, you: m.pid }); H.onRoom && H.onRoom(v, 'p0') }
  function accept(H, conn) {
    conn.on('data', msg => {
      if (cur !== H || !msg) return;
      let m = [...H.members.values()].find(x => x.conn === conn);
      if (msg.type === 'hello') {
        const h = cleanHello(msg.d || {}); if (!h.cid || h.cid === 'host') return;
        const old = H.members.get(h.cid), refuse = why => { conn.send({ type: 'refused', why }); setTimeout(() => conn.close(), 300) };
        if (old) {
          if (old.conn && old.conn !== conn) old.conn.close();
          old.conn = conn; old.off = false; old.seen = Date.now();
          conn.send({ type: 'welcome' });
          if (H.sess && H.sess.match.players.has(old.pid)) { const p = H.sess.match.players.get(old.pid); p.bot = false; p.gone = false; p.tp++; H.sess.match.roster++; old.loaded = false; to(old, H.sess.found(old.pid, true)) }
          return push(H);
        }
        if (H.sess && H.cfg.mode === 'cs') return refuse('Essa partida já começou.');
        if (H.members.size >= max(H)) return refuse('Essa sala está cheia.');
        let n = 1; const used = new Set([...H.members.values()].map(x => x.pid)); while (used.has('p' + n)) n++;
        const counts = [0, 0]; for (const x of H.members.values()) counts[x.team]++;
        H.members.set(h.cid, m = { pid: 'p' + n, cid: h.cid, hello: h, team: counts[0] <= counts[1] ? 0 : 1, conn, off: false, seen: Date.now(), loaded: false });
        conn.send({ type: 'welcome' });
        if (H.sess) { H.sess.addPlayer(m); to(m, H.sess.found(m.pid, false)) }
        return push(H);
      }
      if (!m) return; m.seen = Date.now(); if (m.off) { m.off = false; push(H) }
      if (msg.type === 'team') { const t = msg.team ? 1 : 0; if (!H.sess && [...H.members.values()].filter(x => x.team === t).length < 4) { m.team = t; push(H) } }
      else if (msg.type === 'in') H.sess && H.sess.match.input(m.pid, msg.m);
      else if (msg.type === 'loaded') { m.loaded = true; H.sess && H.sess.memberLoaded(m) }
      else if (msg.type === 'bye') { remove(H, m) }
    });
    conn.on('close', () => { const m = [...H.members.values()].find(x => x.conn === conn); if (m && cur === H) drop(H, m) });
  }
  /* caiu durante a partida: um bot (identificado como BOT) joga no lugar até a pessoa voltar */
  function drop(H, m) { if (m.off) return; m.off = true; if (!H.sess) return remove(H, m); const p = H.sess.match.players.get(m.pid); if (p) { p.gone = true; p.bot = true; p.vx = p.vz = p.speed = 0; D.botReset(p); H.sess.match.roster++ } push(H) }
  function remove(H, m) {
    H.members.delete(m.cid); if (m.conn) try { m.conn.close() } catch (e) {}
    if (H.sess) { H.sess.match.remove(m.pid); H.sess.checkTeams() }
    push(H);
  }

  class HostSession {
    constructor(H) {
      this.kind = 'host'; this.H = H; this.you = 'p0'; this.on = {}; this.done = false; this.started = false; this.created = Date.now(); this.frame = 0;
      const cs = H.cfg.mode === 'cs', mode = H.cfg.mode === 'duel' ? 'ffa' : H.cfg.mode;
      const map = H.cfg.map === 'random' ? (cs ? D.CS_MAPS : D.FREE_MAPS)[Math.random() * (cs ? D.CS_MAPS : D.FREE_MAPS).length | 0] : H.cfg.map;
      this.match = new D.Match({ id: H.code + '-' + Date.now().toString(36), mode, map, limit: H.cfg.mode === 'duel' ? 10 : H.cfg.limit, skill: H.cfg.skill ?? .45 });
      for (const m of H.members.values()) { m.loaded = false; this.addPlayer(m) }
      if (H.cfg.bots) this.fillBots();
    }
    addPlayer(m) { this.match.add(Object.assign({ id: m.pid, team: m.team }, m.hello, { name: m.hello.name })) }
    fillBots() {
      const team = this.match.mode === 'tdm' || this.match.mode === 'cs', size = this.match.mode === 'cs' ? 8 : 6, names = D.BOT_NAMES.slice().sort(() => Math.random() - .5);
      let n = 0;
      while (this.match.players.size < size) { const c = [0, 0]; for (const p of this.match.players.values()) c[p.team]++; this.match.add({ id: 'b' + n++, name: names.pop(), team: team ? (c[0] <= c[1] ? 0 : 1) : 0, bot: true, skill: this.match.skill, look: { uniform: 'padrao' } }) }
    }
    get info() { return { mode: this.match.mode, map: this.match.map, you: 'p0', players: this.match.info() } }
    found(pid, resume) { return { type: 'found', resume, id: this.match.id, mode: this.match.mode, map: this.match.map, you: pid, players: this.match.info() } }
    start() { for (const m of this.H.members.values()) to(m, this.found(m.pid, false)) }
    send(msg) { this.match.input('p0', msg) }
    progress() {}
    ready() { this.hostReady = true; this.tryStart(); this.last = performance.now(); this.iv = setInterval(() => this.tick(), 33) }
    memberLoaded(m) { if (this.started) to(m, { type: 'start', now: this.match.t }); else this.tryStart() }
    tryStart() {
      if (this.started || !this.hostReady) return;
      const waiting = [...this.H.members.values()].some(m => m.cid !== 'host' && !m.off && !m.loaded);
      if (waiting && Date.now() - this.created < 40000) return;
      this.started = true; this.match.start(); this.rv = -1;
      for (const m of this.H.members.values()) to(m, { type: 'start', now: this.match.t });
      this.on.start && this.on.start(this.match.t);
    }
    checkTeams() { if (!this.started || this.done || this.match.mode !== 'cs') return; const c = [0, 0]; for (const p of this.match.players.values()) c[p.team]++; if (!c[0] || !c[1]) this.match.finish(c[0] ? 0 : 1) }
    tick() {
      if (this.done) return;
      const now = performance.now(), dt = Math.min(.25, (now - this.last) / 1000); this.last = now;
      if (!this.started) return this.tryStart();
      for (let left = dt; left > 0; left -= .05) this.match.step(Math.min(.05, left));
      const m = this.match, ev = m.drain(), end = ev.find(e => e.t === 'end'), common = ev.filter(e => e.t !== 'end' && !e.to), snap = m.snapshot(), send = ++this.frame % 2 === 0 || common.length || ev.length;
      if (this.rv !== m.roster) { this.rv = m.roster; const players = m.info(); for (const x of this.H.members.values()) to(x, { type: 'roster', players }); this.on.roster && this.on.roster(players) }
      if (send) for (const x of this.H.members.values()) if (x.conn && x.loaded) to(x, { type: 's', s: snap, me: m.priv(x.pid), ev: common.concat(ev.filter(e => e.to === x.pid)) });
      this.on.state && this.on.state(snap, m.priv('p0'), common.concat(ev.filter(e => e.to === 'p0')));
      if (end) {
        this.finish(); const results = end.results;
        for (const x of this.H.members.values()) to(x, { type: 'result', results, you: x.pid });
        this.on.result && this.on.result({ results, you: 'p0', reward: null, rank: null });
        for (const x of [...this.H.members.values()]) if (x.off) remove(this.H, x);
        push(this.H);
      }
    }
    update() {}
    finish() { this.done = true; clearInterval(this.iv); if (this.H.sess === this) this.H.sess = null }
    leave() { this.finish(); leave() }
  }

  function start() {
    const H = cur; if (!H || !H.host || H.sess) return null;
    const live = [...H.members.values()].filter(m => !m.off);
    if (H.cfg.mode === 'cs') { const c = [0, 0]; live.forEach(m => c[m.team]++); if (!H.cfg.bots && !(H.cfg.friendly ? c[0] && c[1] : c[0] === 4 && c[1] === 4)) return null }
    else if (live.length < 2 && !H.cfg.bots) return null;
    const sess = H.sess = new HostSession(H); push(H);
    return sess;
  }

  /* ----- convidado ----- */
  class GuestSession {
    constructor(G, found) { this.kind = 'guest'; this.G = G; this.you = found.you; this.info = found; this.on = {}; this.done = false }
    send(msg) { this.G.send({ type: 'in', m: msg }) }
    progress() {}
    ready() { this.G.send({ type: 'loaded' }) }
    receive(m) { deliver(this, m) }
    update() {}
    leave() { this.done = true; leave() }
  }
  function join(code, me, onRoom, onMatch, onClosed) {
    need(); leave();
    code = code.trim().toUpperCase();
    if (code.length !== 6) return Promise.reject(new Error('Digite o código de 6 caracteres.'));
    const G = { host: false, code, me: Object.assign({ cid: cid() }, me), peer: null, conn: null, sess: null, leaving: false, last: Date.now() };
    G.send = msg => { if (G.conn && G.conn.open) G.conn.send(msg) };
    const connect = () => new Promise((ok, no) => {
      const peer = G.peer = mkPeer(); let done = false;
      const fail = m => { if (!done) { done = true; try { peer.destroy() } catch (e) {} no(new Error(m)) } };
      peer.on('error', e => fail(e.type === 'peer-unavailable' ? 'Sala não encontrada. Confira o código.' : 'Erro de conexão: ' + why(e)));
      peer.on('open', () => {
        const conn = G.conn = peer.connect(PREFIX + code, { reliable: true });
        setTimeout(() => fail('Tempo esgotado ao conectar.'), 12000);
        conn.on('open', () => conn.send({ type: 'hello', d: G.me }));
        conn.on('data', m => {
          if (cur !== G) return; G.last = Date.now();
          if (m.type === 'welcome') { if (!done) { done = true; ok(G) } }
          else if (m.type === 'refused') fail(m.why);
          else if (m.type === 'room') onRoom(m.room, m.you);
          else if (m.type === 'found') { if (G.sess) G.sess.done = true; G.sess = new GuestSession(G, m); onMatch(G.sess) }     // reconexão: a sessão antiga é trocada sem avisar o dono que saímos
          else if (m.type === 'closed') { leave(); onClosed('O dono encerrou a sala.') }
          else if (G.sess) G.sess.receive(m);
        });
        conn.on('close', () => { if (done && cur === G && G.conn === conn && !G.leaving) retry() });
      });
    });
    let retrying = false;
    async function retry() {
      if (retrying) return; retrying = true; toast('Conexão perdida. Reconectando…');
      try { G.peer.destroy() } catch (e) {}
      for (let i = 0; i < 6 && cur === G && !G.leaving; i++) { await sleep(2500); try { await connect(); retrying = false; toast('Reconectado!'); return } catch (e) {} }
      if (cur === G) { leave(); onClosed('Não foi possível reconectar. O dono da sala pode ter saído.') }
    }
    cur = G;
    G.watch = setInterval(() => { if (cur === G && G.sess && !G.sess.done && Date.now() - G.last > 10000 && !retrying) retry() }, 2500);
    G.beat = setInterval(() => G.send({ type: 'ping' }), 3000);
    return connect().catch(e => { if (cur === G) leave(); throw e });
  }
  function leave() {
    const r = cur; if (!r) return; cur = null; r.leaving = true;
    clearInterval(r.watch); clearInterval(r.beat);
    if (r.host) { if (r.sess) r.sess.finish(); for (const m of r.members.values()) to(m, { type: 'closed' }) }
    else r.send({ type: 'bye' });
    setTimeout(() => { try { r.peer.destroy() } catch (e) {} }, 300);
  }
  return {
    MODES, create, join, leave, start, push: () => cur && cur.host && push(cur),
    team: t => { if (!cur) return; if (cur.host) { const m = cur.members.get('host'); if ([...cur.members.values()].filter(x => x.team === t).length < 4) { m.team = t; push(cur) } } else cur.send({ type: 'team', team: t }) },
    get current() { return cur }, get view() { return cur && cur.host ? view(cur) : null }
  };
})();
