/* Salas e partida rápida pelo Firebase Realtime Database.
   FBPeer/FBConn têm a mesma interface do PeerJS que o código das salas (Rooms) usa, então o jogo em si não muda:
   o celular de quem cria a sala continua arbitrando a partida; o Firebase só leva as mensagens entre os aparelhos
   (funciona também em dados móveis, onde conexões diretas costumam falhar).

   Estrutura no banco (regras em database.rules.json):
     rooms/{código}/host                     quem criou a sala (some sozinho se ele cair)
     rooms/{código}/conns/{conexão}          um convidado conectado; o dono confirma com ack:true
     rooms/{código}/msg/{conexão}/up|dn      mensagens convidado→dono (up) e dono→convidado (dn), em lotes
     mm/{modo}/{uid}                         quem está procurando partida rápida */
'use strict';
class FBEmitter {
  constructor() { this.h = {} }
  on(e, f) { (this.h[e] || (this.h[e] = [])).push(f); return this }
  emit(e, ...a) { for (const f of (this.h[e] || []).slice()) { try { f(...a) } catch (x) { console.error(x) } } }
}
const FB_FLUSH = 66, FB_KEEP = 5000;          // no máximo ~15 lotes por segundo; lotes velhos são apagados por quem os enviou

class FBConn extends FBEmitter {
  constructor(peer, code, cid, host) {
    super(); this.peer = peer; this.code = code; this.cid = cid; this.host = host;
    this.open = false; this.dead = false; this.q = []; this.n = 0; this.last = 0; this.sent = []; this.timer = 0; this.lastFlush = 0; this.unsubs = []; this.gcT = 0;
  }
  get R() { return this.peer.R }
  room() { return this.R.ref('rooms/' + this.code) }
  dir(out) { return this.R.ref(`rooms/${this.code}/msg/${this.cid}/${out === this.host ? 'dn' : 'up'}`) }

  /* convidado: confere a sala, registra a conexão e espera o dono confirmar */
  async start() {
    const { d, ref, uid } = this.R, base = `rooms/${this.code}`;
    const host = await FB.timeout(d.get(ref(base + '/host')), 10000, 'O Firebase não respondeu.');
    if (this.dead) return;
    if (!host.exists()) { this.finish(true); return this.peer.fail({ type: 'peer-unavailable' }) }
    await FB.timeout(d.set(ref(`${base}/conns/${this.cid}`), { uid, t: d.serverTimestamp() }), 10000, 'O Firebase não respondeu.');
    d.onDisconnect(ref(base)).update({ ['conns/' + this.cid]: null, ['msg/' + this.cid]: null });
    let seen = false;
    this.unsubs.push(d.onValue(ref(`${base}/conns/${this.cid}`), s => {
      const v = s.val();
      if (!v) { if (seen) this.finish(false); return }          // o dono encerrou a conexão ou a sala sumiu
      seen = true;
      if (v.ack && !this.open && !this.dead) this.opened();
    }));
  }
  opened() { this.open = true; this.gcT = setInterval(() => this.gc(), 2000); this.listen(); this.emit('open') }

  listen() {
    const { d } = this.R;
    this.unsubs.push(d.onChildAdded(this.dir(false), s => {
      const v = s.val();
      if (this.dead || !v || typeof v.d !== 'string' || v.d.length > 30000 || !(v.n > this.last)) return;
      this.last = v.n;
      let arr; try { arr = JSON.parse(v.d) } catch (e) { return }
      if (Array.isArray(arr)) for (const m of arr) if (m && typeof m === 'object' && !this.dead) this.emit('data', m);
    }));
  }

  /* as mensagens saem em lotes; 's' (estado) e 'st' (posição) seguidos se fundem, para não encher o banco */
  send(msg) {
    if (!this.open || this.dead || !msg) return;
    const last = this.q[this.q.length - 1];
    if (last && msg.type === 's' && last.type === 's') this.q[this.q.length - 1] = { type: 's', s: msg.s, me: msg.me, ev: (last.ev || []).concat(msg.ev || []) };
    else if (last && msg.type === 'in' && last.type === 'in' && msg.m && last.m && msg.m.t === 'st' && last.m.t === 'st') this.q[this.q.length - 1] = msg;
    else this.q.push(msg);
    if (!this.timer) this.timer = setTimeout(() => this.flush(), Math.max(0, this.lastFlush + FB_FLUSH - Date.now()));
  }
  flush() {
    this.timer = 0; if (this.dead || !this.q.length) return;
    const batch = this.q, { d } = this.R, r = d.push(this.dir(true)); this.q = []; this.lastFlush = Date.now();
    this.sent.push({ key: r.key, t: this.lastFlush });
    d.set(r, { n: ++this.n, d: JSON.stringify(batch) }).catch(e => { if (e && /PERMISSION/i.test(e.code || e.message || '')) this.finish(true) });
  }
  gc() {
    const now = Date.now(), old = this.sent.filter(x => now - x.t > FB_KEEP); if (!old.length) return;
    this.sent = this.sent.filter(x => now - x.t <= FB_KEEP);
    const o = {}; for (const x of old) o[x.key] = null;
    this.R.d.update(this.dir(true), o).catch(() => {});
  }
  close() { this.finish(true) }
  finish(cleanup) {
    if (this.dead) return; this.dead = true; this.open = false;
    clearTimeout(this.timer); clearInterval(this.gcT);
    for (const u of this.unsubs) { try { u() } catch (e) {} } this.unsubs = [];
    this.peer.conns.delete(this.cid);
    if (cleanup && this.R) this.R.d.update(this.room(), { ['conns/' + this.cid]: null, ['msg/' + this.cid]: null }).catch(() => {});
    this.emit('close');
  }
}

class FBPeer extends FBEmitter {
  constructor(id) {
    super(); this.host = !!id; this.code = id ? String(id).replace(/^dmlcf-/, '') : null; this.id = id || null;
    this.destroyed = false; this.disconnected = false; this.conns = new Map(); this.unsubs = []; this.R = null;
    this.ready = this.setup().catch(e => this.fail(e));
  }
  fail(e) { if (!this.destroyed) this.emit('error', e && e.type ? e : { type: 'firebase', message: FB.denied(e) ? FB.rulesMsg : (e && e.message) || 'Falha no Firebase.' }) }

  async setup() {
    const R = this.R = await FB.db();
    if (this.destroyed) return;
    if (!this.host) { this.id = 'g' + R.uid.slice(0, 8); return this.emit('open', this.id) }
    const { d, ref } = R, room = ref('rooms/' + this.code);
    try { await FB.timeout(d.set(ref(`rooms/${this.code}/host`), { uid: R.uid, t: d.serverTimestamp() }), 10000, 'O Firebase não respondeu.') }
    catch (e) { return this.fail(FB.denied(e) ? { type: 'unavailable-id', message: FB.rulesMsg } : e) }     // recusado: código já em uso ou regras do banco
    if (this.destroyed) { d.remove(room).catch(() => {}); return }
    this.claimed = true;
    d.onDisconnect(room).remove();
    this.unsubs.push(d.onChildAdded(ref(`rooms/${this.code}/conns`), s => this.arrive(s.key, s.val())));
    this.unsubs.push(d.onChildRemoved(ref(`rooms/${this.code}/conns`), s => { const c = this.conns.get(s.key); if (c) c.finish(true) }));
    let was = true;
    this.unsubs.push(d.onValue(ref('.info/connected'), s => {
      if (s.val() !== true) { if (was) { was = false; this.disconnected = true; this.emit('disconnected') } }
      else if (!was) { was = true; this.disconnected = false; this.restore() }
    }));
    this.emit('open', this.id);
  }
  arrive(cid, v) {
    if (this.destroyed || this.conns.has(cid) || !v || typeof v.uid !== 'string') return;
    const { d, ref } = this.R, c = new FBConn(this, this.code, cid, true);
    this.conns.set(cid, c); c.open = true;
    d.update(ref(`rooms/${this.code}/conns/${cid}`), { ack: true }).catch(() => {});
    this.emit('connection', c);                                   // quem recebe já liga o 'data' aqui
    c.gcT = setInterval(() => c.gc(), 2000); c.listen();
  }
  /* a conexão do aparelho caiu e voltou: o banco já pode ter apagado a sala */
  async restore() {
    if (this.destroyed || !this.claimed) return;
    const { d, ref } = this.R, room = ref('rooms/' + this.code);
    try {
      const h = await FB.timeout(d.get(ref(`rooms/${this.code}/host`)), 8000, '');
      if (!h.exists()) await FB.timeout(d.set(ref(`rooms/${this.code}/host`), { uid: this.R.uid, t: d.serverTimestamp() }), 8000, '');
      d.onDisconnect(room).remove();
    } catch (e) { setTimeout(() => this.restore(), 3000) }
  }
  reconnect() { this.restore() }

  connect(id) {
    const code = String(id).replace(/^dmlcf-/, ''), c = new FBConn(this, code, Math.random().toString(36).slice(2, 10) + Date.now().toString(36), false);
    this.conns.set(c.cid, c);
    this.ready.then(() => { if (!c.dead && this.R) return c.start() }).catch(e => { c.finish(true); this.fail(e) });
    return c;
  }
  destroy() {
    if (this.destroyed) return; this.destroyed = true;
    for (const c of [...this.conns.values()]) c.finish(true);
    for (const u of this.unsubs) { try { u() } catch (e) {} } this.unsubs = [];
    if (this.host && this.claimed && this.R) this.R.d.remove(this.R.ref('rooms/' + this.code)).catch(() => {});
    this.emit('close');
  }
}

/* ---------- partida rápida (CS Normal sem o servidor do jogo) ----------
   Não há servidor decidindo quem manda: todos que procuram se anotam em mm/{modo}; o mais antigo vira o dono da sala
   (que roda a partida, como numa sala privada), os outros entram nela. Quem sobrar é completado por bots marcados como BOT.
   Como a partida roda nos aparelhos, ela não vale dinheiro, gemas nem pontos de patente. */
const QuickMatch = (() => {
  const MAXN = 8, WAIT_LEAD = 2500, HOST_WAIT = 12000, JOIN_MAX = 45000, STALE = 35000;
  let run = null;
  const cmp = (a, b) => a.t - b.t || (a.id < b.id ? -1 : 1);

  async function start(mode, me, ui) {
    cancel();
    const my = run = { mode, me, ui, dead: false, timers: [], unsubs: [], bad: new Map(), hosting: false, joining: false, room: null, count: 1, t0: Date.now(), list: null };
    try {
      const R = my.R = await FB.db(); if (my.dead) return;
      my.mine = R.ref(`mm/${mode}/${R.uid}`);
      await FB.timeout(R.d.set(my.mine, { t: R.d.serverTimestamp(), hb: R.d.serverTimestamp(), name: String(me.name || 'Soldado').slice(0, 14) }), 12000, 'Sem conexão com o Firebase.');
      if (my.dead) return;
      R.d.onDisconnect(my.mine).remove();
      my.unsubs.push(R.d.onValue(R.ref('mm/' + mode), s => { my.list = s.val() || {}; tick(my) }));
      my.timers.push(setInterval(() => R.d.update(my.mine, { hb: R.d.serverTimestamp() }).catch(() => {}), 10000));
      my.timers.push(setInterval(() => tick(my), 700));
    } catch (e) { if (!my.dead) { stop(my); ui.failed(FB.denied(e) ? FB.rulesMsg : e.message) } }
  }
  function stop(my) {
    my.dead = true; my.timers.forEach(clearInterval); my.timers = [];
    for (const u of my.unsubs) { try { u() } catch (e) {} } my.unsubs = [];
    if (my.R && my.mine) { my.R.d.onDisconnect(my.mine).cancel().catch(() => {}); my.R.d.remove(my.mine).catch(() => {}) }
    if (run === my) run = null;
  }
  function cancel() { const my = run; if (!my) return; const was = my.hosting || my.joining; stop(my); if (was) Rooms.leave() }
  const publish = (my, open = true) => my.R.d.update(my.mine, { room: my.room, open, n: my.count }).catch(() => {});

  function tick(my) {
    if (my.dead || !my.list) return;
    const now = FB.now(), id = my.R.uid;
    const all = Object.entries(my.list).filter(([k, e]) => e && typeof e.t === 'number' && now - (e.hb || e.t) < STALE).map(([k, e]) => Object.assign({ id: k }, e));
    const mine = all.find(e => e.id === id); if (!mine) return;
    for (const [c, until] of my.bad) if (until < Date.now()) my.bad.delete(c);
    const open = all.filter(e => e.id !== id && e.room && e.open && (e.n || 1) < MAXN && !my.bad.has(e.room)).sort(cmp);
    my.ui.status({ searching: all.length, elapsed: Date.now() - my.t0, phase: my.hosting ? 'host' : my.joining ? 'join' : 'search', players: my.count });
    if (my.joining) return;
    if (my.hosting) { if (my.count <= 1 && open.length && open[0].t < mine.t) giveUp(my); return }
    if (open.length) return join(my, open[0]);
    const lead = all.filter(e => !e.room).sort(cmp)[0];
    if (lead && lead.id === id && now - mine.t >= WAIT_LEAD) host(my);
  }

  async function host(my) {
    my.hosting = true; my.count = 1;
    try {
      const H = await Rooms.create({ mode: 'cs', map: 'random', bots: true, friendly: false }, my.me, v => { my.count = v.players.filter(p => !p.off).length; if (my.room) publish(my) });
      if (my.dead) { Rooms.leave(); return }
      H.quick = true; my.room = H.code; my.startAt = Date.now() + HOST_WAIT; publish(my);
      my.timers.push(setInterval(() => { if (!my.dead && my.hosting && (my.count >= MAXN || Date.now() >= my.startAt)) go(my) }, 400));
    } catch (e) { my.hosting = false; if (!my.dead) { stop(my); my.ui.failed(e.message) } }
  }
  function go(my) {
    const sess = Rooms.start(); if (!sess) return;
    my.room && publish(my, false); stop(my);
    sess.start(); my.ui.match(sess);
  }
  function giveUp(my) { Rooms.leave(); my.hosting = false; my.room = null; my.R.d.update(my.mine, { room: null, open: false, n: null }).catch(() => {}) }

  async function join(my, e) {
    my.joining = true; const code = e.room, since = Date.now();
    const back = () => { if (my.dead || !my.joining) return; my.joining = false; my.bad.set(code, Date.now() + 30000) };
    try {
      await Rooms.join(code, my.me, v => { my.count = v.players.length }, sess => { stop(my); my.ui.match(sess) }, why => { if (my.dead) { my.ui.closed(why) } else { back() } });
      if (Rooms.current) Rooms.current.quick = true;
      if (my.dead) return;
      my.timers.push(setInterval(() => { if (!my.dead && my.joining && Date.now() - since > JOIN_MAX) { Rooms.leave(); back() } }, 1000));
    } catch (err) { back() }
  }
  return { start, cancel, get active() { return !!run } };
})();
