/* Amigos, presença e grupo (squad). Tudo é decidido aqui: o celular só pede e mostra.
   Amigos ficam na conta (persistem); presença e grupos vivem enquanto o jogador está conectado ao WebSocket. */
'use strict';
const crypto = require('crypto');
const D = globalThis.DML;
const eco = require('./economy');
const now = () => Date.now();
const rid = () => crypto.randomBytes(6).toString('hex');

class Social {
  constructor(accounts, db, game) {
    this.accounts = accounts; this.db = db; this.game = game;
    this.emoteAt = new Map();
    this.parties = new Map(); this.of = new Map();            // id → grupo · accId → grupo
    this.invites = new Map();                                 // id → { id, party, to (accId), from (accId), exp }
    this.seen = new Map();                                    // accId → último status enviado aos amigos
    this.grace = new Map();                                   // accId → timer de queda de conexão
    this.timer = setInterval(() => this.tick(), 1000); if (this.timer.unref) this.timer.unref();
  }
  stop() { clearInterval(this.timer); for (const t of this.grace.values()) clearTimeout(t) }

  /* ---------- presença ---------- */
  session(acc) { return this.game.live.get(acc.id) || null }
  status(acc) { const s = this.session(acc); return !s ? 'offline' : this.game.byAcc.has(acc.id) ? 'match' : 'lobby' }
  push(acc, obj) { const s = this.session(acc); if (s) this.game.send(s, obj); return !!s }

  tick() {
    const t = now();
    for (const inv of [...this.invites.values()]) if (inv.exp <= t) this.dropInvite(inv, 'expirou');
    for (const s of this.game.sessions) {
      const acc = s.acc; if (!acc) continue;
      const st = this.status(acc);
      if (this.seen.get(acc.id) !== st) {
        this.seen.set(acc.id, st);
        for (const n of acc.fr.list) { const f = this.accounts.byDmlId(n); if (f) this.push(f, { type: 'social', what: 'presence', dml: acc.dml, status: st }) }
        const p = this.of.get(acc.id); if (p) this.broadcast(p);
      }
    }
  }
  /* chamado pelo jogo quando alguém conecta ou desconecta */
  online(acc) {
    const g = this.grace.get(acc.id); if (g) { clearTimeout(g); this.grace.delete(acc.id) }
    this.seen.delete(acc.id); acc.seen = now();
    const p = this.of.get(acc.id); this.push(acc, { type: 'party', party: p ? this.view(p) : null });
    if (p) this.broadcast(p);
    this.push(acc, { type: 'social', what: 'hello', req: acc.fr.inn.length });
    for (const n of acc.fr.list) { const f = this.accounts.byDmlId(n); if (f) this.push(f, { type: 'social', what: 'presence', dml: acc.dml, status: 'lobby' }) }
  }
  offline(acc) {
    acc.seen = now(); this.db.save(acc, false).catch(() => {});
    this.seen.delete(acc.id);
    for (const n of acc.fr.list) { const f = this.accounts.byDmlId(n); if (f) this.push(f, { type: 'social', what: 'presence', dml: acc.dml, status: 'offline', seen: acc.seen }) }
    const p = this.of.get(acc.id);
    if (p) { this.game.cancelParty(p, `${acc.name} perdeu a conexão.`); this.broadcast(p); this.grace.set(acc.id, setTimeout(() => { this.grace.delete(acc.id); if (!this.session(acc)) this.removeMember(p, acc, 'saiu do grupo (sem conexão)') }, D.PARTY.grace)) }
  }

  /* ---------- amigos ---------- */
  friendCard(a) { return Object.assign(this.accounts.card(a), { status: this.status(a), seen: a.seen }) }
  prune(acc, t = now()) {
    const dead = r => t - r.at > D.FRIENDS.expire;
    for (const key of ['inn', 'out']) for (const r of acc.fr[key].filter(dead)) { const o = this.accounts.byDmlId(r.dml); if (o) o.fr[key === 'inn' ? 'out' : 'inn'] = o.fr[key === 'inn' ? 'out' : 'inn'].filter(x => x.dml !== acc.dml) }
    acc.fr.inn = acc.fr.inn.filter(r => !dead(r)); acc.fr.out = acc.fr.out.filter(r => !dead(r));
  }
  list(acc) {
    this.prune(acc);
    const card = r => { const a = this.accounts.byDmlId(r.dml); return a ? Object.assign(this.accounts.card(a), { at: r.at }) : null };
    return {
      max: D.FRIENDS.max,
      friends: acc.fr.list.map(n => this.accounts.byDmlId(n)).filter(Boolean).map(a => this.friendCard(a)),
      inc: acc.fr.inn.map(card).filter(Boolean), out: acc.fr.out.map(card).filter(Boolean)
    };
  }
  link(a, b) { a.fr.list.push(b.dml); b.fr.list.push(a.dml); for (const [x, y] of [[a, b], [b, a]]) { x.fr.inn = x.fr.inn.filter(r => r.dml !== y.dml); x.fr.out = x.fr.out.filter(r => r.dml !== y.dml) } }
  async two(a, b, fn) {       // altera as duas contas de uma vez, na mesma ordem para todos (sem travar um ao outro)
    const [x, y] = a.dml < b.dml ? [a, b] : [b, a];
    return this.accounts.serial('fr:' + x.dml, () => this.accounts.serial('fr:' + y.dml, async () => { const r = fn(); if (r && r.error) return r; await this.db.save(a); await this.db.save(b); return r }));
  }
  target(acc, dml) { const t = this.accounts.byDmlId(dml); return !t ? { error: 'Jogador não encontrado.' } : t === acc ? { error: 'Você não pode adicionar a si mesmo.' } : { t } }

  async add(acc, dml) {
    const { t, error } = this.target(acc, dml); if (error) return { error };
    return this.two(acc, t, () => {
      this.prune(acc); this.prune(t);
      if (acc.fr.list.includes(t.dml)) return { error: 'Vocês já são amigos.' };
      if (acc.fr.out.some(r => r.dml === t.dml)) return { error: 'Você já enviou uma solicitação para esse jogador.' };
      const mutual = acc.fr.inn.some(r => r.dml === t.dml);
      if (acc.fr.list.length >= D.FRIENDS.max) return { error: `Sua lista de amigos está cheia (${D.FRIENDS.max}).` };
      if (t.fr.list.length >= D.FRIENDS.max) return { error: 'A lista de amigos desse jogador está cheia.' };
      if (mutual) { this.link(acc, t); this.push(t, { type: 'social', what: 'friend', dml: acc.dml }); return { ok: true, accepted: true, card: this.friendCard(t) } }
      if (acc.fr.out.length >= D.FRIENDS.pending) return { error: `Você já tem ${D.FRIENDS.pending} solicitações pendentes. Cancele alguma primeiro.` };
      if (t.fr.inn.length >= D.FRIENDS.pending) return { error: 'Esse jogador tem solicitações demais pendentes agora.' };
      const at = now(); acc.fr.out.push({ dml: t.dml, at }); t.fr.inn.push({ dml: acc.dml, at });
      this.push(t, { type: 'social', what: 'request', from: this.accounts.card(acc) });
      return { ok: true, sent: true };
    });
  }
  async accept(acc, dml) {
    const { t, error } = this.target(acc, dml); if (error) return { error };
    return this.two(acc, t, () => {
      if (!acc.fr.inn.some(r => r.dml === t.dml)) return { error: 'Essa solicitação não existe mais.' };
      if (acc.fr.list.length >= D.FRIENDS.max) return { error: `Sua lista de amigos está cheia (${D.FRIENDS.max}).` };
      if (t.fr.list.length >= D.FRIENDS.max) return { error: 'A lista de amigos desse jogador está cheia.' };
      this.link(acc, t); this.push(t, { type: 'social', what: 'friend', dml: acc.dml }); return { ok: true };
    });
  }
  async decline(acc, dml) {
    const { t, error } = this.target(acc, dml); if (error) return { error };
    return this.two(acc, t, () => { acc.fr.inn = acc.fr.inn.filter(r => r.dml !== t.dml); t.fr.out = t.fr.out.filter(r => r.dml !== acc.dml); return { ok: true } });
  }
  async cancel(acc, dml) {
    const { t, error } = this.target(acc, dml); if (error) return { error };
    return this.two(acc, t, () => { acc.fr.out = acc.fr.out.filter(r => r.dml !== t.dml); t.fr.inn = t.fr.inn.filter(r => r.dml !== acc.dml); this.push(t, { type: 'social', what: 'refresh' }); return { ok: true } });
  }
  async remove(acc, dml) {
    const { t, error } = this.target(acc, dml); if (error) return { error };
    return this.two(acc, t, () => {
      if (!acc.fr.list.includes(t.dml)) return { error: 'Esse jogador não está na sua lista.' };
      acc.fr.list = acc.fr.list.filter(x => x !== t.dml); t.fr.list = t.fr.list.filter(x => x !== acc.dml);
      this.push(t, { type: 'social', what: 'refresh' }); return { ok: true };
    });
  }

  /* ---------- grupo ---------- */
  view(p) {
    const cards = p.members.map(id => this.accounts.get(id)).filter(Boolean);
    return {
      id: p.id, size: p.size, mode: p.mode, leader: this.accounts.get(p.leader).dml, queued: !!p.queued,
      members: cards.map(a => Object.assign(this.accounts.card(a), { leader: a.id === p.leader, status: this.status(a), look: Object.assign(D.lookOf(a.eq), { weapon: a.eq.weapon }), skins: a.eq.skins })),
      invites: [...this.invites.values()].filter(i => i.party === p).map(i => { const a = this.accounts.get(i.to); return { dml: a.dml, name: a.name, left: Math.max(0, i.exp - now()) } })
    };
  }
  /* aparência, avatar ou nome mudaram: o grupo recebe o cartão novo (o lobby redesenha o personagem do amigo) */
  refresh(acc) { const p = this.of.get(acc.id); if (p) this.broadcast(p) }
  /* emote no lobby: só de emote que a conta possui, no máximo um a cada 1,2 s, só para quem está no mesmo grupo */
  emote(s, m) {
    const acc = s.acc, p = acc && this.of.get(acc.id); if (!p || p.members.length < 2) return;
    const e = typeof m.e === 'string' ? m.e : ''; if (!Object.hasOwn(D.EMOTES, e) || !eco.owns(acc, 'em:' + e)) return;
    const t = now(); if (t - (this.emoteAt.get(acc.id) || 0) < 1200) return; this.emoteAt.set(acc.id, t);
    for (const id of p.members) { const a = this.accounts.get(id); if (a) this.push(a, { type: 'party_emote', dml: acc.dml, e }) }
  }
  broadcast(p) { const v = this.view(p); for (const id of p.members) { const a = this.accounts.get(id); if (a) this.push(a, { type: 'party', party: v }) } }
  err(s, msg, code = 'party') { this.game.send(s, { type: 'err', code, msg }) }
  partyOf(acc) { return this.of.get(acc.id) || null }

  invite(s, m) {
    const acc = s.acc, t = this.accounts.byDmlId(m.dml);
    if (!t || t === acc) return this.err(s, 'Jogador não encontrado.');
    if (!acc.fr.list.includes(t.dml)) return this.err(s, 'Só amigos podem ser convidados.');
    if (this.game.byAcc.has(acc.id)) return this.err(s, 'Você está em uma partida.');
    const st = this.status(t); if (st === 'offline') return this.err(s, `${t.name} está offline.`); if (st === 'match') return this.err(s, `${t.name} está em partida.`);
    let p = this.of.get(acc.id);
    if (!p) { p = { id: rid(), leader: acc.id, size: [2, 4].includes(m.size) ? m.size : 2, mode: m.mode === 'csrank' ? 'csrank' : 'cs', members: [acc.id], queued: false }; this.parties.set(p.id, p); this.of.set(acc.id, p) }
    else if (m.size && [2, 4].includes(m.size) && p.leader === acc.id && m.size > p.size) p.size = m.size;     // o líder abre vagas ao convidar
    if (p.members.includes(t.id)) return this.err(s, `${t.name} já está no grupo.`);
    if (p.queued) return this.err(s, 'Cancele a busca de partida antes de convidar.');
    if (p.members.length + [...this.invites.values()].filter(i => i.party === p).length >= p.size) return this.err(s, p.size < 4 ? 'O grupo está cheio. O líder pode trocar para Squad (4) para abrir vagas.' : 'O grupo está cheio.');
    for (const i of this.invites.values()) if (i.party === p && i.to === t.id) { i.exp = now() + D.PARTY.invite; this.broadcast(p); return }     // reenviar só renova a validade
    const inv = { id: rid(), party: p, to: t.id, from: acc.id, exp: now() + D.PARTY.invite }; this.invites.set(inv.id, inv);
    this.push(t, { type: 'invite', id: inv.id, from: this.accounts.card(acc), mode: p.mode, size: p.size, ms: D.PARTY.invite });
    this.broadcast(p);
  }
  dropInvite(inv, why) {
    this.invites.delete(inv.id);
    const to = this.accounts.get(inv.to), from = this.accounts.get(inv.from);
    if (to) this.push(to, { type: 'invite_end', id: inv.id, why });
    if (from && this.parties.has(inv.party.id)) { if (why !== 'aceito') this.push(from, { type: 'party_note', msg: `${to ? to.name : 'O jogador'} ${why === 'recusado' ? 'recusou o convite' : why === 'expirou' ? 'não respondeu ao convite (expirou)' : 'não entrou'}.` }); this.broadcast(inv.party) }
    this.cleanup(inv.party);
  }
  respond(s, id, accept) {
    const inv = this.invites.get(id), acc = s.acc;
    if (!inv || inv.to !== acc.id) return this.err(s, 'Esse convite expirou ou não existe mais.', 'invite');
    if (inv.exp <= now()) { this.dropInvite(inv, 'expirou'); return this.err(s, 'Esse convite expirou.', 'invite') }
    if (!accept) return this.dropInvite(inv, 'recusado');
    const p = inv.party;
    if (this.game.byAcc.has(acc.id)) return this.err(s, 'Você está em uma partida.', 'invite');
    if (!this.parties.has(p.id) || p.members.length >= p.size) { this.dropInvite(inv, 'cheio'); return this.err(s, 'O grupo já está cheio.', 'invite') }
    if (p.queued) { this.dropInvite(inv, 'busca'); return this.err(s, 'O grupo já começou a procurar partida.', 'invite') }
    const old = this.of.get(acc.id); if (old) this.removeMember(old, acc, 'saiu do grupo');
    this.invites.delete(inv.id); p.members.push(acc.id); this.of.set(acc.id, p);
    this.push(this.accounts.get(inv.from), { type: 'party_note', msg: `${acc.name} entrou no grupo.` });
    this.broadcast(p);
  }
  removeMember(p, acc, why) {
    if (!p.members.includes(acc.id)) return;
    p.members = p.members.filter(x => x !== acc.id); this.of.delete(acc.id);
    this.game.cancelParty(p, why ? `${acc.name} ${why}.` : '');
    this.push(acc, { type: 'party', party: null });
    if (!p.members.length) { for (const i of [...this.invites.values()]) if (i.party === p) this.dropInvite(i, 'cancelado'); this.parties.delete(p.id); return }
    if (p.leader === acc.id) p.leader = p.members[0];
    for (const id of p.members) { const a = this.accounts.get(id); if (a) this.push(a, { type: 'party_note', msg: `${acc.name} ${why || 'saiu do grupo'}.` }) }
    if (!this.cleanup(p)) this.broadcast(p);
  }
  /* grupo de uma pessoa só (sem convites pendentes) deixa de existir */
  cleanup(p) {
    if (!this.parties.has(p.id)) return true;
    if (p.members.length > 1 || [...this.invites.values()].some(i => i.party === p)) return false;
    this.parties.delete(p.id); for (const id of p.members) { this.of.delete(id); const a = this.accounts.get(id); if (a) this.push(a, { type: 'party', party: null }) }
    return true;
  }
  leave(s) { const p = this.of.get(s.acc.id); if (p) this.removeMember(p, s.acc, 'saiu do grupo') }
  kick(s, dml) {
    const p = this.of.get(s.acc.id); if (!p || p.leader !== s.acc.id) return this.err(s, 'Só o líder pode remover jogadores.');
    const t = this.accounts.byDmlId(dml); if (!t || t === s.acc || !p.members.includes(t.id)) return this.err(s, 'Esse jogador não está no grupo.');
    this.removeMember(p, t, 'foi removido do grupo'); this.push(t, { type: 'party_note', msg: 'Você foi removido do grupo.' });
  }
  size(s, n) {
    n = +n; if (!D.PARTY.sizes.includes(n)) return;
    const p = this.of.get(s.acc.id);
    if (!p) return;                                           // sem grupo, o tamanho é só uma escolha da tela (o convite cria o grupo)
    if (p.leader !== s.acc.id) return this.err(s, 'Só o líder muda o tamanho do grupo.');
    if (p.queued) return this.err(s, 'Cancele a busca antes.');
    if (n < p.members.length) return this.err(s, 'Há mais jogadores no grupo do que vagas. Remova alguém primeiro.');
    if (n === 1) { for (const i of [...this.invites.values()]) if (i.party === p) this.dropInvite(i, 'cancelado'); this.cleanup(p); return }
    p.size = n; this.broadcast(p);
  }
  mode(s, mode) {
    const p = this.of.get(s.acc.id); if (!p || p.leader !== s.acc.id || p.queued || (mode !== 'cs' && mode !== 'csrank')) return;
    p.mode = mode; this.broadcast(p);
  }
}
module.exports = { Social };
