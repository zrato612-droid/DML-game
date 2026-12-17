/* Armazenamento das contas.
   Padrão: arquivo JSON em DATA_DIR, gravado de forma atômica (escreve em um temporário e renomeia).
   Opcional: Redis pela API REST do Upstash (UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN),
   para hospedagens cujo disco é apagado a cada reinício. */
'use strict';
const fs = require('fs');
const path = require('path');

class FileStore {
  constructor(dir) { this.dir = dir; this.file = path.join(dir, 'accounts.json'); this.accounts = new Map(); this.timer = null }
  async load() {
    fs.mkdirSync(this.dir, { recursive: true });
    for (const f of [this.file, this.file + '.bak']) {
      if (!fs.existsSync(f)) continue;
      try { for (const a of JSON.parse(fs.readFileSync(f, 'utf8'))) this.accounts.set(a.id, a); return }
      catch (e) { console.error('Arquivo de contas ilegível:', f, e.message); fs.copyFileSync(f, f + '.corrompido-' + Date.now()) }
    }
    if (fs.existsSync(this.file)) throw new Error('Não foi possível ler as contas; o servidor não vai iniciar para não apagar progresso.');
  }
  write() {
    clearTimeout(this.timer); this.timer = null;
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify([...this.accounts.values()]));
    if (fs.existsSync(this.file)) fs.copyFileSync(this.file, this.file + '.bak');
    fs.renameSync(tmp, this.file);
  }
  /* now=true: grava antes de responder (compras, recompensas, rank) */
  async save(acc, now = true) { this.accounts.set(acc.id, acc); if (now) this.write(); else if (!this.timer) this.timer = setTimeout(() => this.write(), 2000) }
  async close() { if (this.accounts.size) this.write() }
}

class RedisStore {
  constructor(url, token) { this.url = url.replace(/\/$/, ''); this.token = token; this.accounts = new Map(); this.queue = new Map(); this.busy = null }
  async cmd(...args) {
    const r = await fetch(this.url, { method: 'POST', headers: { Authorization: 'Bearer ' + this.token, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    const j = await r.json(); if (!r.ok || j.error) throw new Error('Redis: ' + (j.error || r.status)); return j.result;
  }
  async load() {
    const ids = await this.cmd('SMEMBERS', 'dml:ids');
    for (let i = 0; i < ids.length; i += 100) for (const s of await this.cmd('MGET', ...ids.slice(i, i + 100).map(id => 'dml:acc:' + id))) if (s) { const a = JSON.parse(s); this.accounts.set(a.id, a) }
  }
  async put(acc) { await this.cmd('SET', 'dml:acc:' + acc.id, JSON.stringify(acc)); await this.cmd('SADD', 'dml:ids', acc.id) }
  async save(acc) {
    this.accounts.set(acc.id, acc);
    const prev = this.queue.get(acc.id) || Promise.resolve();
    const next = prev.catch(() => {}).then(() => this.put(acc));
    this.queue.set(acc.id, next);
    try { await next } catch (e) { console.error('Falha ao salvar conta', acc.id, e.message); setTimeout(() => this.put(acc).catch(() => {}), 5000); throw e }
  }
  async close() { await Promise.allSettled([...this.queue.values()]) }
}

exports.open = async env => {
  const s = env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
    ? new RedisStore(env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN)
    : new FileStore(env.DATA_DIR || path.join(__dirname, '..', 'data'));
  await s.load();
  s.kind = s instanceof RedisStore ? 'redis' : 'arquivo';
  return s;
};
