/* DML: CROSSFIRE — servidor. Entrega o jogo (public/), guarda as contas e roda CS Normal e CS Rank.
   Sem dependências: basta "node server/index.js" (Node 18 ou mais novo). */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
for (const f of ['data', 'catalog', 'maps', 'world', 'bots', 'match']) require('../shared/' + f);
const D = globalThis.DML;
const db = require('./db');
const ws = require('./ws');
const eco = require('./economy');
const { Accounts } = require('./accounts');
const { Game } = require('./game');
const royale = require('./royale');
const incubator = require('./incubator');
const { GoogleAuth } = require('./googleauth');

const PUBLIC = path.join(__dirname, '..', 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };

async function start(env = process.env) {
  const store = await db.open(env);
  const accounts = new Accounts(store), google = new GoogleAuth(env);
  await accounts.flush();
  const game = new Game(accounts, store, {
    waitCs: +env.MM_WAIT_CS || 12000, waitRank: +env.MM_WAIT_RANK || 20000, loadMax: +env.LOAD_MAX || 60000, rejoinMax: +env.REJOIN_MAX || 45000
  });
  game.voice.env = env;
  const hits = new Map();
  const limited = (key, max, ms) => { const t = Date.now(); let h = hits.get(key); if (!h || t > h.until) hits.set(key, h = { n: 0, until: t + ms }); return ++h.n > max };
  const sweep = setInterval(() => { const t = Date.now(); for (const [k, h] of hits) if (t > h.until) hits.delete(k) }, 60000);
  const ipOf = req => { const sock = req.socket.remoteAddress || '', xf = req.headers['x-forwarded-for']; return xf && /^(::1|::ffff:(127|10)\.|127\.|10\.|::ffff:172\.|::ffff:192\.168\.|fd)/.test(sock) ? String(xf).split(',')[0].trim() : sock };
  const cache = new Map();

  const reply = (res, code, obj) => { const b = Buffer.from(JSON.stringify(obj)); res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }); res.end(b) };
  const body = req => new Promise((ok, no) => { let n = 0; const parts = []; req.on('data', d => { n += d.length; if (n > 8192) { no(new Error('grande demais')); req.destroy() } else parts.push(d) }); req.on('end', () => { try { const j = JSON.parse(Buffer.concat(parts).toString() || '{}'); ok(j && typeof j === 'object' ? j : {}) } catch (e) { no(e) } }); req.on('error', no) });

  async function api(req, res, url) {
    const ip = ipOf(req), route = req.method + ' ' + url;
    let m = {};
    if (req.method === 'POST') { try { m = await body(req) } catch (e) { return reply(res, 400, { error: 'Pedido inválido.' }) } }
    if (route === 'POST /api/register') {
      if (limited('reg:' + ip, +env.REG_LIMIT || 20, 3600e3)) return reply(res, 429, { error: 'Muitas contas criadas daqui. Tente mais tarde.' });
      const { acc, token } = await accounts.register(m.name);
      return reply(res, 200, { token, profile: eco.view(acc) });
    }
    if (route === 'POST /api/login') {
      if (limited('login:' + ip, 15, 300e3) || limited('loginu:' + String(m.user).toLowerCase(), 15, 300e3)) return reply(res, 429, { error: 'Muitas tentativas. Aguarde alguns minutos.' });
      const r = await accounts.login(m.user, m.pass);
      return r.error ? reply(res, 401, r) : reply(res, 200, { token: r.token, profile: eco.view(r.acc) });
    }
    if (route === 'GET /api/config') return reply(res, 200, { google: google.enabled, storage: store.kind, voice: true, turn: game.voice.ice().turn });
    if (route === 'POST /api/google/start') {
      if (limited('gs:' + ip, +env.GOOGLE_LIMIT || 20, 300e3)) return reply(res, 429, { error: 'Muitas tentativas. Aguarde alguns minutos.' });
      let link = null;
      if (m.link) { const who = accounts.auth(String(req.headers.authorization || '').replace(/^Bearer /, '')); if (!who) return reply(res, 401, { error: 'Sessão inválida.' }); link = who.id }
      try { const r = google.start({ link }); return reply(res, 200, Object.assign(r, { url: google.origin(req) + '/auth/google/begin?p=' + r.pairId })) }
      catch (e) { return reply(res, e.status || 500, { error: e.message }) }
    }
    if (route === 'POST /api/google/poll') {
      if (limited('gp:' + ip, 400, 300e3)) return reply(res, 429, { error: 'Muitas consultas.' });
      return reply(res, 200, google.poll(m.pairId, m.secret));
    }
    if (route === 'POST /api/google/cancel') { google.cancel(m.pairId, m.secret); return reply(res, 200, { ok: true }) }
    const acc = accounts.auth(String(req.headers.authorization || '').replace(/^Bearer /, ''));
    if (!acc) return reply(res, 401, { error: 'Sessão inválida.' });
    if (limited('api:' + acc.id, 120, 60e3)) return reply(res, 429, { error: 'Calma! Muitos pedidos.' });
    const save = async result => {
      if (result.error) return reply(res, 400, result);
      try { await store.save(acc) } catch (e) { return reply(res, 503, { error: 'Não foi possível salvar. Tente de novo.' }) }
      return reply(res, 200, Object.assign(result, { profile: eco.view(acc) }));
    };
    switch (route) {
      case 'GET /api/me': return reply(res, 200, { profile: eco.view(acc) });
      case 'GET /api/ice': return reply(res, 200, game.voice.ice());
      case 'POST /api/cfg': {                                   // configurações e HUD da conta (validados e limitados pelo servidor)
        if (limited('cfg:' + acc.id, 40, 60e3)) return reply(res, 429, { error: 'Calma! Muitos salvamentos.' });
        const c = D.cleanCfg(m); c.at = Date.now(); acc.cfg = c; return save({ ok: true, at: c.at });
      }
      case 'POST /api/account': { const r = await accounts.setLogin(acc, m.user, m.pass); return r.error ? reply(res, 400, r) : reply(res, 200, Object.assign(r, { profile: eco.view(acc) })) }
      case 'POST /api/name': { const r = accounts.setName(acc, m.name); await save(r); return game.social.refresh(acc) }
      case 'POST /api/profile': { await save(accounts.setProfile(acc, m)); return game.social.refresh(acc) }
      case 'POST /api/delete': {
        if (m.confirm !== 'EXCLUIR') return reply(res, 400, { error: 'Digite EXCLUIR para confirmar.' });
        if (limited('del:' + ip, 5, 3600e3)) return reply(res, 429, { error: 'Muitas tentativas.' });
        await game.forget(acc); await accounts.remove(acc); return reply(res, 200, { ok: true });
      }
      case 'GET /api/social': return reply(res, 200, game.social.list(acc));
      case 'POST /api/friend/search': { if (limited('srch:' + acc.id, 30, 60e3)) return reply(res, 429, { error: 'Calma! Muitas buscas.' }); const found = accounts.search(m.q, acc).map(c => Object.assign(c, { friend: acc.fr.list.includes(c.dml), sent: acc.fr.out.some(r => r.dml === c.dml), got: acc.fr.inn.some(r => r.dml === c.dml) })); return reply(res, 200, { results: found }) }
      case 'POST /api/friend/add': case 'POST /api/friend/accept': case 'POST /api/friend/decline': case 'POST /api/friend/cancel': case 'POST /api/friend/remove': {
        const r = await game.social[route.slice(17)](acc, m.dml);
        return r.error ? reply(res, 400, r) : reply(res, 200, Object.assign(r, { social: game.social.list(acc) }));
      }
      case 'POST /api/royale/spin': return save(royale.spin(acc, m));
      case 'POST /api/royale/daily': return save(royale.daily(acc));
      case 'GET /api/royale/history': return reply(res, 200, { history: royale.history(acc) });
      case 'POST /api/incub/draw': return save(incubator.draw(acc, m));
      case 'POST /api/incub/exchange': return save(incubator.exchange(acc, m));
      case 'GET /api/incub/history': return reply(res, 200, { history: incubator.history(acc) });
      case 'POST /api/buy': return save(eco.buy(acc, m.item, m.reqId));
      case 'POST /api/equip': { await save(eco.equip(acc, m.item)); return game.social.refresh(acc) }
      case 'POST /api/claim': return save(eco.claim(acc, m.key));
    }
    return reply(res, 404, { error: 'Não encontrado.' });
  }

  function file(req, res, url) {
    const rel = url === '/' ? 'index.html' : url.slice(1);
    const full = path.join(PUBLIC, rel);
    if (!full.startsWith(PUBLIC + path.sep) || !TYPES[path.extname(full)]) { res.writeHead(404); return res.end('404') }
    fs.stat(full, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); return res.end('404') }
      const gz = /gzip/.test(req.headers['accept-encoding'] || ''), key = full + st.mtimeMs + gz, etag = `"${st.size}-${Math.round(st.mtimeMs)}"`;
      if (req.headers['if-none-match'] === etag) { res.writeHead(304); return res.end() }
      let data = cache.get(key);
      if (!data) { data = fs.readFileSync(full); if (gz) data = zlib.gzipSync(data); if (cache.size > 40) cache.clear(); cache.set(key, data) }
      res.writeHead(200, Object.assign({ 'Content-Type': TYPES[path.extname(full)], 'Cache-Control': 'no-cache', ETag: etag, 'X-Content-Type-Options': 'nosniff' }, gz ? { 'Content-Encoding': 'gzip' } : {}));
      res.end(data);
    });
  }

  /* música: só serve o arquivo "ticket-to-the-rome.*" que o dono colocou na pasta music/ (com suporte a Range, para o navegador pular direto para 1:40) */
  const MUSIC_DIR = env.MUSIC_DIR || path.join(__dirname, '..', 'music');
  const AUDIO = { '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.wav': 'audio/wav', '.webm': 'audio/webm', '.flac': 'audio/flac' };
  const musicFile = () => { try { for (const f of fs.readdirSync(MUSIC_DIR)) { const ext = path.extname(f).toLowerCase(); if (AUDIO[ext] && /^ticket[-_ ]to[-_ ]the[-_ ]rome$/i.test(path.basename(f, ext))) return { full: path.join(MUSIC_DIR, f), type: AUDIO[ext], name: f } } } catch (e) {} return null };
  function music(req, res, url) {
    const f = musicFile(), CORS = { 'Access-Control-Allow-Origin': '*' };
    if (url === '/music/info') return reply(res, 200, f ? { available: true, name: f.name, size: fs.statSync(f.full).size } : { available: false });
    if (!f) { res.writeHead(404, CORS); return res.end() }
    const size = fs.statSync(f.full).size; let start = 0, end = size - 1, code = 200;
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (m && (m[1] || m[2])) {
      if (m[1]) { start = +m[1]; if (m[2]) end = Math.min(end, +m[2]) } else start = Math.max(0, size - +m[2]);
      if (start > end || start >= size) { res.writeHead(416, Object.assign({ 'Content-Range': `bytes */${size}` }, CORS)); return res.end() }
      code = 206;
    }
    const h = Object.assign({ 'Content-Type': f.type, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1, 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' }, CORS);
    if (code === 206) h['Content-Range'] = `bytes ${start}-${end}/${size}`;
    res.writeHead(code, h); if (req.method === 'HEAD') return res.end();
    fs.createReadStream(f.full, { start, end }).on('error', () => res.destroy()).pipe(res);
  }

  /* páginas do login com Google, abertas no navegador do jogador (não no jogo) */
  const html = (res, code, h) => { res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'self'" }); res.end(h) };
  const finishGoogle = async (uid, name, link) => {
    if (link) { const acc = accounts.get(link); if (!acc) return { error: 'A conta do jogo não foi encontrada.' }; const r = await accounts.linkGoogle(acc, uid); if (r.error) return { error: r.error }; return { linked: true, profile: eco.view(acc) } }
    const r = await accounts.loginGoogle(uid, name); return { token: r.token, profile: eco.view(r.acc), created: r.created };
  };
  async function authPage(req, res, url) {
    const q = Object.fromEntries(new URL(req.url, 'http://x').searchParams), ip = ipOf(req);
    if (req.method !== 'GET') { res.writeHead(405); return res.end() }
    if (limited('ga:' + ip, 120, 300e3)) { res.writeHead(429); return res.end('Muitas tentativas.') }
    if (url === '/auth/google/begin') { const r = google.beginPage(String(q.p || '')); return html(res, r.code, r.html) }
    if (url === '/auth/google/go') {
      const to = google.goUrl(String(q.p || ''), req);
      if (!to) { const r = google.beginPage(''); return html(res, r.code, r.html) }
      res.writeHead(302, { Location: to, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }); return res.end();
    }
    if (url === '/auth/google/callback') { const r = await google.callback(q, finishGoogle); return html(res, r.code, r.html) }
    res.writeHead(404); res.end('404');
  }

  const server = http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '86400' }); return res.end() }
    if (url.startsWith('/auth/google/')) return authPage(req, res, url).catch(e => { console.error(e); res.writeHead(500); res.end('Erro no servidor.') });
    if (url === '/health') return reply(res, 200, { ok: true, game: 'DML: CROSSFIRE', matches: game.rooms.size, queue: game.queue.length, online: game.sessions.size, storage: store.kind });
    if (url.startsWith('/api/')) return api(req, res, url).catch(e => { console.error(e); try { reply(res, 500, { error: 'Erro no servidor.' }) } catch (x) {} });
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end() }
    if (url === '/music/info' || url === '/music/track') return music(req, res, url);
    file(req, res, url);
  });
  server.on('upgrade', (req, sock, head) => {
    if (req.url.split('?')[0] !== '/ws' || game.sessions.size > 500) return sock.destroy();
    const c = ws.accept(req, sock, head); if (c) game.connect(c, ipOf(req));
  });

  const port = env.PORT === undefined ? 8080 : +env.PORT;
  await new Promise(ok => server.listen(port, ok));
  const close = async () => { clearInterval(sweep); game.stop(); server.close(); server.closeAllConnections && server.closeAllConnections(); await store.close() };
  return { server, game, accounts, store, close, port: server.address().port };
}
module.exports = { start };

if (require.main === module) start().then(s => {
  console.log(`DML: CROSSFIRE no ar em http://localhost:${s.port}  (contas em ${s.store.kind}: ${s.store.accounts.size})`);
  const bye = () => s.close().finally(() => process.exit(0));
  process.on('SIGINT', bye); process.on('SIGTERM', bye);
}).catch(e => { console.error(e); process.exit(1) });
