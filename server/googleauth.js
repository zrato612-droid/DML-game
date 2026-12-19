/* Login com Google: confere, no servidor, o token que o Firebase Authentication entregou ao jogador.
   O servidor nunca confia no que o navegador diz ("sou fulano"): só aceita um token assinado pelo Google
   (RS256), emitido para o projeto certo, recente, e de quem entrou pelo provedor Google.
   Sem dependências: usa só crypto e fetch do Node. */
'use strict';
const crypto = require('crypto');

const JWKS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const b64 = s => Buffer.from(s, 'base64url');

class GoogleError extends Error { constructor(msg, status = 401) { super(msg); this.status = status } }

class GoogleAuth {
  constructor(env = process.env) {
    this.project = env.FIREBASE_AUTH_PROJECT || 'dmlgoog';
    this.url = env.FIREBASE_JWKS_URL || JWKS;
    this.maxAge = +env.GOOGLE_TOKEN_MAX_AGE || 900;           // o token precisa ter sido emitido há no máximo 15 min
    this.retry = env.GOOGLE_KEY_RETRY_MS !== undefined ? +env.GOOGLE_KEY_RETRY_MS : 30000; // intervalo mínimo entre buscas por uma chave desconhecida
    this.keys = new Map(); this.until = 0; this.lastTry = 0; this.loading = null;
  }

  /* chaves públicas do Google, guardadas pelo tempo que o próprio Google informa */
  refresh() {
    if (this.loading) return this.loading;
    return this.loading = (async () => {
      try {
        const r = await fetch(this.url, { signal: AbortSignal.timeout(8000) });
        if (!r.ok) throw new Error('JWKS ' + r.status);
        const j = await r.json(), age = /max-age=(\d+)/.exec(r.headers.get('cache-control') || ''), keys = new Map();
        for (const k of j.keys || []) if (k && k.kid && k.kty === 'RSA') keys.set(k.kid, crypto.createPublicKey({ key: k, format: 'jwk' }));
        if (!keys.size) throw new Error('JWKS vazio');
        this.keys = keys; this.until = Date.now() + Math.min(Math.max(age ? +age[1] : 3600, 60), 86400) * 1000;
      } finally { this.lastTry = Date.now(); this.loading = null }
    })();
  }
  async key(kid) {
    const fresh = Date.now() <= this.until;
    if (fresh && this.keys.has(kid)) return this.keys.get(kid);
    if (fresh && Date.now() - this.lastTry < this.retry) return null;      // chave desconhecida: não busca de novo a cada pedido
    try { await this.refresh() } catch (e) { throw new GoogleError('Não foi possível validar o login do Google agora. Tente de novo.', 503) }
    return this.keys.get(kid) || null;
  }

  /* devolve { uid, name } ou lança GoogleError */
  async verify(token, now = Date.now()) {
    const bad = (m = 'Login do Google inválido.') => new GoogleError(m);
    if (typeof token !== 'string' || token.length > 6000) throw bad();
    const parts = token.split('.'); if (parts.length !== 3) throw bad();
    let head, body;
    try { head = JSON.parse(b64(parts[0]).toString()); body = JSON.parse(b64(parts[1]).toString()) } catch (e) { throw bad() }
    if (!head || head.alg !== 'RS256' || typeof head.kid !== 'string' || !body || typeof body !== 'object') throw bad();
    const key = await this.key(head.kid); if (!key) throw bad();
    let good = false;
    try { good = crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), key, b64(parts[2])) } catch (e) {}
    if (!good) throw bad();
    const sec = now / 1000;
    if (body.aud !== this.project || body.iss !== 'https://securetoken.google.com/' + this.project) throw bad('Esse login é de outro projeto.');
    if (!(body.exp > sec) || !(body.iat <= sec + 300) || (body.auth_time && body.auth_time > sec + 300)) throw bad('O login do Google expirou. Tente de novo.');
    if (sec - body.iat > this.maxAge) throw bad('O login do Google expirou. Tente de novo.');
    if (typeof body.sub !== 'string' || !body.sub || body.sub.length > 128) throw bad();
    if (!body.firebase || body.firebase.sign_in_provider !== 'google.com') throw bad('Entre com uma conta Google.');
    return { uid: body.sub, name: typeof body.name === 'string' ? body.name : '' };
  }
}

module.exports = { GoogleAuth, GoogleError };
