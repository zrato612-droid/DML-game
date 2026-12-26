/* Contas: criação, acesso por chave secreta do aparelho (convidado), Google e, se o jogador quiser, usuário e senha.
   Cada conta tem um DML ID numérico de 9 dígitos: único, permanente e nunca reutilizado (IDs de contas excluídas ficam aposentados).
   O identificador interno (acc.id) faz parte da chave de acesso e nunca sai do servidor para outros jogadores: o mundo só vê o DML ID. */
'use strict';
const crypto = require('crypto');
const D = globalThis.DML;
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const rand = n => crypto.randomBytes(n).toString('base64url');
const scrypt = (pw, salt) => new Promise((ok, no) => crypto.scrypt(pw, salt, 32, (e, k) => e ? no(e) : ok(k.toString('hex'))));
const flat = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim();
/* nome inicial (convidado/Google): se não passar nas regras do apelido, vira "Soldado" */
const cleanName = s => { const n = flat(s).slice(0, D.NAME.max).trim(); return D.nameError(n) ? 'Soldado' : n };

const blank = (id, name) => ({
  id, name, created: Date.now(), tokens: [], user: null, pw: null,
  money: D.ECON.startMoney, gems: 0, owned: [], purchases: [],
  eq: { char: 'soldado', uniform: 'padrao', helmet: 'padrao', backpack: 'padrao', mask: 'nenhuma', acc: 'nenhum', skins: {}, avatar: 'mira', nameColor: 'branco', weapon: 'ak47', color: 0 },
  rank: { pts: 0, w: 0, l: 0, d: 0, best: 0, paid: [], shield: 0 },
  normal: { w: 0, l: 0, d: 0 },
  stats: { matches: 0, wins: 0, kills: 0, deaths: 0, assists: 0, damage: 0, hs: 0, streak: 0, best: 0 },
  missions: { day: '', week: '', progress: {}, claimed: [] },
  daily: { day: '', money: 0, fw: false }, frag: 0, incub: { n: 0, pe: 0, pl: 0, hist: [], req: [], tx: [] }, history: [], abandons: [], cooldown: 0, recent: [],
  pf: { av: 'a01', bn: 'b01' }, xp: 0, nameAt: 0, seen: Date.now(), vch: {}, cfg: null,
  royale: { luck: {}, hist: [], n: {}, daily: '', req: [] }, fr: { list: [], inn: [], out: [] }
});
/* contas criadas antes desta versão ganham os campos novos sem perder nada */
function upgrade(a) {
  const b = blank(a.id, a.name);
  for (const k of ['pf', 'xp', 'nameAt', 'seen', 'vch', 'royale', 'fr', 'cfg', 'frag', 'incub']) if (a[k] === undefined) a[k] = b[k];
  for (const k of ['mask', 'acc']) if (a.eq[k] === undefined) a.eq[k] = b.eq[k];
  if (a.rank.shield === undefined) a.rank.shield = 0;
  if (a.daily.fw === undefined) a.daily.fw = false;
  for (const k of ['n', 'pe', 'pl', 'hist', 'req', 'tx']) if (a.incub[k] === undefined) a.incub[k] = b.incub[k];
  for (const k of ['streak', 'best']) if (a.stats[k] === undefined) a.stats[k] = 0;
  for (const k of ['luck', 'hist', 'n', 'req']) if (a.royale[k] === undefined) a.royale[k] = b.royale[k];
  return a;
}

class Accounts {
  constructor(db) {
    this.db = db; this.byUser = new Map(); this.byGoogle = new Map(); this.byDml = new Map(); this.locks = new Map(); this.dirty = [];
    if (!db.meta) db.meta = { id: '__meta', retired: [] };
    this.retired = new Set(db.meta.retired);
    for (const a of db.accounts.values()) { upgrade(a); if (a.user) this.byUser.set(a.user, a.id); if (a.google && a.google.uid) this.byGoogle.set(a.google.uid, a.id); if (a.dml) this.byDml.set(a.dml, a.id) }
    for (const a of db.accounts.values()) if (!a.dml) { a.dml = this.allocDml(); this.byDml.set(a.dml, a.id); this.dirty.push(a) }
  }
  /* grava as contas antigas que acabaram de ganhar DML ID */
  async flush() { for (const a of this.dirty.splice(0)) await this.db.save(a) }
  allocDml() { for (;;) { const n = 100000000 + crypto.randomInt(900000000); if (!this.byDml.has(n) && !this.retired.has(n)) return n } }
  /* uma operação por vez para a mesma chave (evita duas contas para o mesmo Google em pedidos simultâneos) */
  serial(key, fn) {
    const run = (this.locks.get(key) || Promise.resolve()).catch(() => {}).then(fn);
    this.locks.set(key, run); run.finally(() => { if (this.locks.get(key) === run) this.locks.delete(key) }).catch(() => {});
    return run;
  }
  get(id) { return this.db.accounts.get(id) || null }
  byDmlId(n) { return this.get(this.byDml.get(+n)) }
  create(name) {
    let id; do id = rand(9); while (this.get(id));
    const acc = blank(id, cleanName(name)); acc.dml = this.allocDml(); this.byDml.set(acc.dml, id);   // reserva já: nenhum outro pedido pega o mesmo número
    return acc;
  }
  async register(name) {
    const acc = this.create(name), secret = rand(24);
    acc.tokens.push(sha(secret));
    try { await this.db.save(acc) } catch (e) { this.byDml.delete(acc.dml); throw e }
    return { acc, token: acc.id + '.' + secret };
  }
  auth(token) {
    if (typeof token !== 'string' || token.length > 100) return null;
    const i = token.indexOf('.'); if (i < 1) return null;
    const acc = this.get(token.slice(0, i)); if (!acc) return null;
    const h = Buffer.from(sha(token.slice(i + 1)));
    return acc.tokens.some(t => crypto.timingSafeEqual(Buffer.from(t), h)) ? acc : null;
  }
  /* entrou com Google: acha a conta ligada a esse Google ou cria uma nova (guarda só o identificador, nunca e-mail) */
  loginGoogle(uid, name) {
    return this.serial('g:' + uid, async () => {
      let acc = this.get(this.byGoogle.get(uid)), created = false;
      if (!acc) { acc = this.create(String(name || '').trim().split(' ')[0]); acc.google = { uid, at: Date.now() }; created = true }
      const secret = rand(24);
      acc.tokens.push(sha(secret)); while (acc.tokens.length > 6) acc.tokens.shift();
      await this.db.save(acc);
      this.byGoogle.set(uid, acc.id);
      return { acc, token: acc.id + '.' + secret, created };
    });
  }
  /* quem já tem conta neste aparelho (convidado) liga o Google a ela: o progresso fica na mesma conta e o DML ID não muda */
  linkGoogle(acc, uid) {
    return this.serial('g:' + uid, async () => {
      const other = this.byGoogle.get(uid);
      if (other && other !== acc.id) return { error: 'Essa conta Google já está ligada a outro jogador. Para usar aquela conta, escolha "Entrar com Google" (no Perfil ou na tela inicial).', status: 409 };
      if (acc.google && acc.google.uid !== uid) return { error: 'Esta conta já está ligada a outro Google.', status: 409 };
      acc.google = { uid, at: (acc.google && acc.google.at) || Date.now() };
      await this.db.save(acc);
      this.byGoogle.set(uid, acc.id);
      return { ok: true };
    });
  }
  async setLogin(acc, user, pass) {
    user = String(user || '').toLowerCase();
    if (!/^[a-z0-9_.]{3,16}$/.test(user)) return { error: 'O usuário deve ter de 3 a 16 letras, números, ponto ou sublinhado.' };
    if (typeof pass !== 'string' || pass.length < 6 || pass.length > 64) return { error: 'A senha deve ter de 6 a 64 caracteres.' };
    if (this.byUser.has(user) && this.byUser.get(user) !== acc.id) return { error: 'Esse usuário já existe.' };
    const salt = rand(12), hash = await scrypt(pass, salt);
    if (this.byUser.has(user) && this.byUser.get(user) !== acc.id) return { error: 'Esse usuário já existe.' };
    if (acc.user) this.byUser.delete(acc.user);
    acc.user = user; acc.pw = { salt, hash }; this.byUser.set(user, acc.id);
    await this.db.save(acc);
    return { ok: true };
  }
  async login(user, pass) {
    const bad = { error: 'Usuário ou senha incorretos.' };
    const acc = this.get(this.byUser.get(String(user || '').toLowerCase()));
    if (!acc || typeof pass !== 'string' || pass.length > 64) return bad;
    const h = await scrypt(pass, acc.pw.salt);
    if (!crypto.timingSafeEqual(Buffer.from(h), Buffer.from(acc.pw.hash))) return bad;
    const secret = rand(24);
    acc.tokens.push(sha(secret)); while (acc.tokens.length > 6) acc.tokens.shift();
    await this.db.save(acc);
    return { acc, token: acc.id + '.' + secret };
  }

  /* ---------- perfil ---------- */
  level(acc) { return D.levelOf(acc.xp) }
  unlocked(acc, def) { if (def.item) return acc.owned.includes(def.item); return def.rank !== undefined ? D.tierOf(acc.rank.best) >= def.rank : this.level(acc).lv >= (def.lv || 1) }
  /* apelido: regras de D.nameError e uma troca a cada 24 h (a primeira é livre) */
  setName(acc, raw, now = Date.now()) {
    const name = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim(), err = D.nameError(name); if (err) return { error: err };      // sem limpar: caracteres proibidos são recusados, não apagados em silêncio
    if (name === acc.name) return { ok: true };
    const wait = acc.nameAt + D.NAME.cooldown - now;
    if (acc.nameAt && wait > 0) return { error: `Você só pode trocar o apelido uma vez a cada 24 horas. Falta${wait > 3600e3 ? 'm' : ''} ${wait > 3600e3 ? Math.ceil(wait / 3600e3) + ' h' : Math.ceil(wait / 60e3) + ' min'}.` };
    acc.name = name; acc.nameAt = now; return { ok: true };
  }
  setProfile(acc, m) {
    const av = m && m.av !== undefined ? String(m.av) : acc.pf.av, bn = m && m.bn !== undefined ? String(m.bn) : acc.pf.bn;
    if (!Object.hasOwn(D.AVATARS, av)) return { error: 'Avatar inexistente.' };
    if (!Object.hasOwn(D.BANNERS, bn)) return { error: 'Banner inexistente.' };
    const need = (def, what) => { if (this.unlocked(acc, def)) return ''; return def.item ? `${what} precisa ser conseguido (Loja, Sorte Royale ou Incubadora).` : def.rank !== undefined ? `${what} liberado na patente ${D.RANKS[def.rank].n}.` : `${what} liberado no nível ${def.lv}.` };
    const e = (av !== acc.pf.av && need(D.AVATARS[av], 'Avatar')) || (bn !== acc.pf.bn && need(D.BANNERS[bn], 'Banner'));
    if (e) return { error: e };
    acc.pf = { av, bn }; return { ok: true };
  }
  /* o que qualquer jogador pode ver de outro: nunca o identificador interno, o Google ou o saldo */
  card(acc) { return { dml: acc.dml, name: acc.name, level: this.level(acc).lv, tier: D.tierOf(acc.rank.pts), pf: acc.pf, nameColor: acc.eq.nameColor } }
  search(q, self, max = 8) {
    q = flat(q).toLowerCase(); if (q.length < 2) return [];
    if (/^\d{6,9}$/.test(q)) { const a = this.byDmlId(q); return a && a !== self ? [this.card(a)] : [] }
    const out = [];
    for (const a of this.db.accounts.values()) { if (a === self) continue; const n = a.name.toLowerCase(); if (n === q) out.unshift(a); else if (n.startsWith(q) || (q.length >= 3 && n.includes(q))) out.push(a); if (out.length >= max * 3) break }
    return out.slice(0, max).map(a => this.card(a));
  }
  /* exclui a conta: o DML ID fica aposentado e nunca mais é dado a outra pessoa */
  async remove(acc) {
    const others = [...acc.fr.list, ...acc.fr.inn.map(r => r.dml), ...acc.fr.out.map(r => r.dml)];
    for (const n of new Set(others)) { const o = this.byDmlId(n); if (!o) continue; o.fr.list = o.fr.list.filter(x => x !== acc.dml); o.fr.inn = o.fr.inn.filter(r => r.dml !== acc.dml); o.fr.out = o.fr.out.filter(r => r.dml !== acc.dml); await this.db.save(o) }
    this.retired.add(acc.dml); this.db.meta.retired = [...this.retired]; await this.db.saveMeta();
    if (acc.user) this.byUser.delete(acc.user); if (acc.google) this.byGoogle.delete(acc.google.uid); this.byDml.delete(acc.dml);
    await this.db.remove(acc.id);
  }
}
module.exports = { Accounts, blank, cleanName, upgrade };
