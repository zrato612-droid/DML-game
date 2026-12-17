/* DML: CROSSFIRE — servidor. Entrega o jogo (public/), guarda as contas e roda CS Normal e CS Rank.
   Sem dependências: basta "node server/index.js" (Node 18 ou mais novo). */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
for (const f of ['data', 'maps', 'world', 'bots', 'match']) require('../shared/' + f);
const D = globalThis.DML;
const db = require('./db');
const ws = require('./ws');
const eco = require('./economy');
const { Accounts, cleanName } = require('./accounts');
const { Game } = require('./game');

const PUBLIC = path.join(__dirname, '..', 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };

async function start(env = process.env) {
  const store = await db.open(env);
  const accounts = new Accounts(store);
  const game = new Game(accounts, store, {
    waitCs: +env.MM_WAIT_CS || 12000, waitRank: +env.MM_WAIT_RANK || 20000, loadMax: +env.LOAD_MAX || 60000, rejoinMax: +env.REJOIN_MAX || 45000
  });
  const hits = new Map();
  const limited = (key, max, ms) => { const t = Date.now(); let h = hits.get(key); if (!h || t > h.until) hits.set(key, h = { n: 0, until: t + ms }); return ++h.n > max };
  const sweep = setInterval(() => { const t = Date.now(); for (const [k, h] of hits) if (t > h.until) hits.delete(k) }, 60000);
  const ipOf = req => { const sock = req.socket.remoteAddress || '', xf = req.headers['x-forwarded-for']; return xf && /^(::1|::ffff:(127|10)\.|127\.|10\.|::ffff:172\.|::ffff:192\.168\.|fd)/.test(sock) ? String(xf).split(',')[0].trim() : sock };
  const cache = new Map();

  const reply = (res, code, obj) => { const b = Buffer.from(JSON.stringify(obj)); res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }); res.end(b) };
  const body = req => new Promise((ok, no) => { let n = 0; const parts = []; req.on('data', d => { n += d.length; if (n > 4096) { no(new Error('grande demais')); req.destroy() } else parts.push(d) }); req.on('end', () => { try { const j = JSON.parse(Buffer.concat(parts).toString() || '{}'); ok(j && typeof j === 'object' ? j : {}) } catch (e) { no(e) } }); req.on('error', no) });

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
      case 'POST /api/account': { const r = await accounts.setLogin(acc, m.user, m.pass); return r.error ? reply(res, 400, r) : reply(res, 200, Object.assign(r, { profile: eco.view(acc) })) }
      case 'POST /api/name': acc.name = cleanName(m.name); return save({ ok: true });
      case 'POST /api/buy': return save(eco.buy(acc, m.item, m.reqId));
      case 'POST /api/equip': return save(eco.equip(acc, m.item));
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

  const server = http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '86400' }); return res.end() }
    if (url === '/health') return reply(res, 200, { ok: true, game: 'DML: CROSSFIRE', matches: game.rooms.size, queue: game.queue.length, online: game.sessions.size, storage: store.kind });
    if (url.startsWith('/api/')) return api(req, res, url).catch(e => { console.error(e); try { reply(res, 500, { error: 'Erro no servidor.' }) } catch (x) {} });
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end() }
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
