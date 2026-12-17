/* Contas: criação, acesso por chave secreta do aparelho e, se o jogador quiser, usuário e senha. */
'use strict';
const crypto = require('crypto');
const D = globalThis.DML;
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const rand = n => crypto.randomBytes(n).toString('base64url');
const scrypt = (pw, salt) => new Promise((ok, no) => crypto.scrypt(pw, salt, 32, (e, k) => e ? no(e) : ok(k.toString('hex'))));
const cleanName = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Soldado';

const blank = (id, name) => ({
  id, name, created: Date.now(), tokens: [], user: null, pw: null,
  money: D.ECON.startMoney, gems: 0, owned: [], purchases: [],
  eq: { char: 'soldado', uniform: 'padrao', helmet: 'padrao', backpack: 'padrao', skins: {}, avatar: 'mira', nameColor: 'branco', weapon: 'ak47', color: 0 },
  rank: { pts: 0, w: 0, l: 0, d: 0, best: 0, paid: [] },
  normal: { w: 0, l: 0, d: 0 },
  stats: { matches: 0, wins: 0, kills: 0, deaths: 0, assists: 0, damage: 0, hs: 0 },
  missions: { day: '', week: '', progress: {}, claimed: [] },
  daily: { day: '', money: 0 }, history: [], abandons: [], cooldown: 0, recent: []
});

class Accounts {
  constructor(db) { this.db = db; this.byUser = new Map(); for (const a of db.accounts.values()) if (a.user) this.byUser.set(a.user, a.id) }
  get(id) { return this.db.accounts.get(id) || null }
  async register(name) {
    let id; do id = rand(9); while (this.get(id));
    const acc = blank(id, cleanName(name)), secret = rand(24);
    acc.tokens.push(sha(secret));
    await this.db.save(acc);
    return { acc, token: id + '.' + secret };
  }
  auth(token) {
    if (typeof token !== 'string' || token.length > 100) return null;
    const i = token.indexOf('.'); if (i < 1) return null;
    const acc = this.get(token.slice(0, i)); if (!acc) return null;
    const h = Buffer.from(sha(token.slice(i + 1)));
    return acc.tokens.some(t => crypto.timingSafeEqual(Buffer.from(t), h)) ? acc : null;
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
}
module.exports = { Accounts, blank, cleanName };
