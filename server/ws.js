/* WebSocket mínimo (RFC 6455) sem dependências: só o necessário para o jogo. */
'use strict';
const crypto = require('crypto');
const { EventEmitter } = require('events');
const MAX = 16 * 1024;           // nenhuma mensagem do jogo chega perto disso

class Socket extends EventEmitter {
  constructor(sock) {
    super(); this.sock = sock; this.buf = Buffer.alloc(0); this.frag = []; this.fragLen = 0; this.open = true; this.alive = true;
    sock.setNoDelay(true); sock.setTimeout(0);
    sock.on('data', d => this.data(d));
    sock.on('close', () => this.done()); sock.on('error', () => this.done()); sock.on('end', () => this.done());
  }
  done() { if (!this.open) return; this.open = false; this.sock.destroy(); this.emit('close') }
  data(d) {
    this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d;
    if (this.buf.length > MAX * 8) return this.done();
    while (this.open && this.buf.length >= 2) {
      const b0 = this.buf[0], b1 = this.buf[1], fin = b0 & 128, op = b0 & 15, masked = b1 & 128;
      let len = b1 & 127, off = 2;
      if (len === 126) { if (this.buf.length < 4) return; len = this.buf.readUInt16BE(2); off = 4 }
      else if (len === 127) return this.done();
      if (!masked || len > MAX) return this.done();
      if (this.buf.length < off + 4 + len) return;
      const mask = this.buf.subarray(off, off + 4), body = Buffer.from(this.buf.subarray(off + 4, off + 4 + len));
      for (let i = 0; i < body.length; i++) body[i] ^= mask[i & 3];
      this.buf = this.buf.subarray(off + 4 + len);
      if (op === 8) { this.frame(8, Buffer.alloc(0)); return this.done() }
      if (op === 9) { this.frame(10, body); continue }
      if (op === 10) { this.alive = true; continue }
      if (op === 1 || op === 0) {
        this.fragLen += body.length; if (this.fragLen > MAX) return this.done();
        this.frag.push(body);
        if (fin) { const all = Buffer.concat(this.frag); this.frag = []; this.fragLen = 0; this.alive = true; this.emit('message', all.toString('utf8')) }
      } else return this.done();
    }
  }
  frame(op, body) {
    if (!this.open && op !== 8) return;
    const n = body.length; let h;
    if (n < 126) h = Buffer.from([128 | op, n]);
    else if (n < 65536) { h = Buffer.alloc(4); h[0] = 128 | op; h[1] = 126; h.writeUInt16BE(n, 2) }
    else { h = Buffer.alloc(10); h[0] = 128 | op; h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2) }
    try { this.sock.write(Buffer.concat([h, body])) } catch (e) { this.done() }
  }
  send(text) { if (this.sock.writableLength > 1 << 20) return this.done(); this.frame(1, Buffer.from(text)) }
  ping() { this.frame(9, Buffer.alloc(0)) }
  close() { if (!this.open) return; this.frame(8, Buffer.alloc(0)); this.done() }
}

exports.accept = (req, sock, head) => {
  const key = req.headers['sec-websocket-key'];
  if (!key || String(req.headers.upgrade).toLowerCase() !== 'websocket') { sock.destroy(); return null }
  const acc = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\n\r\n');
  const ws = new Socket(sock); if (head && head.length) ws.data(head);
  return ws;
};
