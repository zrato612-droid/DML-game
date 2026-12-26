/* Login com Google (OAuth 2.0 / OpenID Connect), feito no SERVIDOR. Sem Firebase e sem dependências (só crypto e fetch do Node).

   Como funciona (fluxo "código de autorização" com PKCE, o recomendado para quem tem backend):
     1. O jogo pede ao servidor para começar (POST /api/google/start) e recebe um pareamento:
        um id público, um SEGREDO que só o aparelho conhece e um código curto para conferir na tela.
     2. O jogador abre o link no navegador (o Chrome, no caso do app/WebView: o Google não deixa o login dentro de WebView)
        e vê o código curto. Se bater com o do jogo, continua para o Google.
     3. O Google devolve um "code" ao servidor (GET /auth/google/callback). O servidor troca o code por tokens usando o
        client secret (que só existe aqui, nas variáveis de ambiente do Render), confere a assinatura do id_token
        (RS256, chaves públicas do Google), o emissor, o público (client id), a validade e o nonce.
     4. O jogo (que ficou consultando POST /api/google/poll com o segredo do pareamento) recebe a sessão do jogador.
   Nada sensível chega ao JavaScript do jogo: nem client secret, nem tokens do Google, nem e-mail.

   Variáveis de ambiente: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, PUBLIC_URL (endereço público do servidor, ex.:
   https://dml-crossfire.onrender.com — o redirecionamento cadastrado no Google é PUBLIC_URL + /auth/google/callback). */
'use strict';
const crypto = require('crypto');

const b64 = s => Buffer.from(s, 'base64url');
const rnd = n => crypto.randomBytes(n).toString('base64url');
const sha = s => crypto.createHash('sha256').update(s).digest();
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

class GoogleError extends Error { constructor(msg, status = 401) { super(msg); this.status = status } }

class GoogleAuth {
  constructor(env = process.env) {
    this.clientId = env.GOOGLE_CLIENT_ID || '';
    this.secret = env.GOOGLE_CLIENT_SECRET || '';
    this.publicUrl = (env.PUBLIC_URL || env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, '');
    this.authUrl = env.GOOGLE_AUTH_URL || 'https://accounts.google.com/o/oauth2/v2/auth';
    this.tokenUrl = env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token';
    this.jwksUrl = env.GOOGLE_JWKS_URL || 'https://www.googleapis.com/oauth2/v3/certs';
    this.issuers = (env.GOOGLE_ISSUERS || 'https://accounts.google.com,accounts.google.com').split(',');
    this.ttl = +env.GOOGLE_PAIR_TTL || 10 * 60e3;               // quanto tempo o jogador tem para concluir no navegador
    this.maxAge = +env.GOOGLE_TOKEN_MAX_AGE || 900;             // o id_token precisa ter sido emitido há no máximo 15 min
    this.retry = env.GOOGLE_KEY_RETRY_MS !== undefined ? +env.GOOGLE_KEY_RETRY_MS : 30000;
    this.keys = new Map(); this.until = 0; this.lastTry = 0; this.loading = null;
    this.pairs = new Map();                                     // id → pareamento (só na memória: dura minutos)
    this.byState = new Map();
  }
  get enabled() { return !!(this.clientId && this.secret) }

  /* endereço de volta que o Google usa: PUBLIC_URL, ou (sem ela) o endereço pelo qual o pedido chegou */
  redirectUri(req) {
    let base = this.publicUrl;
    if (!base && req) { const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim(), host = req.headers['x-forwarded-host'] || req.headers.host; base = `${proto}://${host}` }
    return base + '/auth/google/callback';
  }
  origin(req) { return this.redirectUri(req).replace(/\/auth\/google\/callback$/, '') }

  /* ---------- chaves públicas do Google ---------- */
  refresh() {
    if (this.loading) return this.loading;
    return this.loading = (async () => {
      try {
        const r = await fetch(this.jwksUrl, { signal: AbortSignal.timeout(8000) });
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
    if (fresh && Date.now() - this.lastTry < this.retry) return null;
    try { await this.refresh() } catch (e) { throw new GoogleError('Não foi possível validar o login do Google agora. Tente de novo.', 503) }
    return this.keys.get(kid) || null;
  }

  /* confere um id_token do Google; devolve { uid, name } ou lança GoogleError */
  async verify(token, { nonce, now = Date.now() } = {}) {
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
    if (!this.issuers.includes(body.iss)) throw bad('Esse login não veio do Google.');
    const aud = Array.isArray(body.aud) ? body.aud : [body.aud];
    if (!this.clientId || !aud.includes(this.clientId)) throw bad('Esse login é de outro aplicativo.');
    if (!(body.exp > sec) || !(body.iat <= sec + 300)) throw bad('O login do Google expirou. Tente de novo.');
    if (sec - body.iat > this.maxAge) throw bad('O login do Google expirou. Tente de novo.');
    if (nonce !== undefined && body.nonce !== nonce) throw bad('O login do Google não confere com o pedido.');
    if (typeof body.sub !== 'string' || !body.sub || body.sub.length > 64) throw bad();
    return { uid: body.sub, name: typeof body.name === 'string' ? body.name : '' };
  }

  /* ---------- pareamento ---------- */
  sweep() { const t = Date.now(); for (const [id, p] of this.pairs) if (t > p.until) { this.pairs.delete(id); this.byState.delete(p.state) } }
  /* o aparelho começa: devolve o que precisa mostrar e guardar (o segredo nunca sai daqui para mais ninguém) */
  start({ link = null } = {}) {
    if (!this.enabled) throw new GoogleError('O login com Google ainda não foi configurado neste servidor (faltam GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET).', 503);
    this.sweep(); if (this.pairs.size > 3000) throw new GoogleError('Muitos logins em andamento. Tente de novo em instantes.', 503);
    const id = rnd(16), secret = rnd(32), verifier = rnd(48), state = rnd(24), nonce = rnd(16);
    const code = Array.from({ length: 6 }, () => CODE_ABC[crypto.randomInt(CODE_ABC.length)]).join('');
    this.pairs.set(id, { id, secretHash: sha(secret), verifier, state, nonce, code, link, status: 'wait', until: Date.now() + this.ttl, result: null, error: '' });
    this.byState.set(state, id);
    return { pairId: id, secret, code, expiresIn: Math.round(this.ttl / 1000) };
  }
  pair(id) { const p = this.pairs.get(id); if (!p) return null; if (Date.now() > p.until) { this.pairs.delete(id); this.byState.delete(p.state); return null } return p }

  /* página de conferência, aberta no navegador: mostra o código curto do jogo antes de ir ao Google (evita que alguém
     mande a um jogador um link de login que entregaria a conta dele a outro aparelho) */
  beginPage(id) {
    const p = this.pair(id), shell = (t, b) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t}</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0d1117;color:#e6edf3;font:16px/1.5 system-ui,sans-serif}main{max-width:380px;padding:28px;text-align:center}h1{font-size:20px;margin:0 0 8px}b.code{display:block;font:700 34px ui-monospace,monospace;letter-spacing:.2em;margin:14px 0;color:#f5c542}a.btn{display:inline-block;margin-top:14px;padding:12px 22px;border-radius:8px;background:#f5c542;color:#111;font-weight:700;text-decoration:none}small{color:#8b949e}</style></head><body><main>${b}</main></body></html>`;
    if (!p || p.status !== 'wait') return { code: 410, html: shell('DML', '<h1>Este link expirou</h1><p>Volte ao jogo e toque em “Entrar com Google” de novo.</p>') };
    return { code: 200, html: shell('Entrar no DML: CROSSFIRE', `<h1>Entrar no DML: CROSSFIRE</h1><p>O jogo está mostrando este código?</p><b class="code">${esc(p.code)}</b><a class="btn" href="/auth/google/go?p=${encodeURIComponent(p.id)}">Sim, continuar com o Google</a><p><small>Se o código for diferente ou você não pediu este login, feche esta página.</small></p>`) };
  }
  /* vai para o Google */
  goUrl(id, req) {
    const p = this.pair(id); if (!p || p.status !== 'wait') return null;
    const q = new URLSearchParams({ client_id: this.clientId, redirect_uri: this.redirectUri(req), response_type: 'code', scope: 'openid profile', state: p.state, nonce: p.nonce, code_challenge: sha(p.verifier).toString('base64url'), code_challenge_method: 'S256', prompt: 'select_account' });
    p.status = 'go'; p._redirect = this.redirectUri(req);
    return this.authUrl + (this.authUrl.includes('?') ? '&' : '?') + q;
  }
  /* o Google voltou: troca o code, confere o token e guarda o resultado para o aparelho buscar. `finish(uid, name, link)` cria/acha a conta. */
  async callback(query, finish) {
    const page = (title, msg, ok) => ({ code: ok ? 200 : 400, html: `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0d1117;color:#e6edf3;font:16px/1.5 system-ui,sans-serif}main{max-width:380px;padding:28px;text-align:center}h1{font-size:22px;margin:0 0 8px;color:${ok ? '#3fb950' : '#f85149'}}</style></head><body><main><h1>${esc(title)}</h1><p>${esc(msg)}</p></main></body></html>` });
    const id = this.byState.get(String(query.state || '')), p = id && this.pair(id);
    if (!p || p.status !== 'go') return page('Link expirado', 'Volte ao jogo e toque em “Entrar com Google” de novo.', false);
    this.byState.delete(p.state);
    const fail = (m, st) => { p.status = 'error'; p.error = m; p.until = Date.now() + 120e3; return page('Não deu certo', m, false) };
    if (query.error) return fail(query.error === 'access_denied' ? 'Você cancelou o login com o Google.' : 'O Google recusou o login (' + String(query.error).slice(0, 40) + ').');
    if (typeof query.code !== 'string' || !query.code || query.code.length > 2000) return fail('Resposta do Google inválida.');
    let tok;
    try {
      const r = await fetch(this.tokenUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(10000),
        body: new URLSearchParams({ code: query.code, client_id: this.clientId, client_secret: this.secret, redirect_uri: p._redirect, grant_type: 'authorization_code', code_verifier: p.verifier }) });
      tok = await r.json(); if (!r.ok || !tok.id_token) return fail('O Google não aceitou o login (' + String(tok.error || r.status).slice(0, 40) + '). Confira o client id, o client secret e o endereço de retorno.');
    } catch (e) { return fail('Não consegui falar com o Google agora. Tente de novo.') }
    let g; try { g = await this.verify(tok.id_token, { nonce: p.nonce }) } catch (e) { return fail(e.message) }
    try {
      const r = await finish(g.uid, g.name, p.link);
      if (r.error) return fail(r.error);
      p.result = r; p.status = 'done'; p.until = Date.now() + 120e3;
    } catch (e) { return fail('Não foi possível concluir a conta. Tente de novo.') }
    return page('Login concluído!', p.link ? 'Conta Google vinculada. Pode voltar ao jogo.' : 'Pode voltar ao jogo: ele já vai abrir sua conta.', true);
  }
  /* o aparelho pergunta se já deu; só quem tem o segredo recebe o resultado, e uma vez só */
  poll(id, secret) {
    const p = this.pair(String(id || ''));
    if (!p || typeof secret !== 'string' || secret.length > 100) return { status: 'expired' };
    const a = sha(secret), b = p.secretHash; if (!crypto.timingSafeEqual(a, b)) return { status: 'expired' };
    if (p.status === 'done') { this.pairs.delete(p.id); return { status: 'done', result: p.result } }
    if (p.status === 'error') { this.pairs.delete(p.id); return { status: 'error', error: p.error } }
    return { status: p.status === 'go' ? 'google' : 'wait' };
  }
  cancel(id, secret) { const p = this.pair(String(id || '')); if (p && typeof secret === 'string' && crypto.timingSafeEqual(sha(secret), p.secretHash)) { this.pairs.delete(p.id); this.byState.delete(p.state) } }
}

module.exports = { GoogleAuth, GoogleError };
