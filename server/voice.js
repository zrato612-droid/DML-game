/* Voz em tempo real (WebRTC). O áudio vai direto de aparelho para aparelho; o servidor só encaminha a sinalização
   (oferta, resposta e candidatos ICE) entre quem pode se ouvir:
     · partida CS Normal / CS Rank: só a própria equipe (inimigo nunca ouve nem recebe sinal);
     · lobby: integrantes do mesmo grupo.
   O servidor decide o canal de cada jogador; o que o cliente pede é ignorado se não bater com o canal real. */
const crypto = require('crypto');
const MAXSIG = 9000;

class Voice {
  constructor(game, env = process.env) { this.game = game; this.env = env; this.chans = new Map(); this.rate = new WeakMap() }

  /* canal em que a sessão está agora (ou null) */
  channel(s) {
    const acc = s.acc; if (!acc) return null;
    const room = this.game.byAcc.get(acc.id);
    if (room && room.state !== 'done') {
      const m = room.member(s);
      if (m && !m.left) return { key: `m:${room.id}:${m.team}`, kind: 'team', id: m.pid };
    }
    const p = this.game.social.partyOf(acc);
    if (p && p.members.length > 1) return { key: 'p:' + p.id, kind: 'party', id: 'd' + acc.dml };
    return null;
  }

  join(s) {
    this.leave(s);
    const ch = this.channel(s);
    if (!ch) return this.game.send(s, { type: 'voice_peers', me: null, peers: [] });
    let set = this.chans.get(ch.key); if (!set) this.chans.set(ch.key, set = new Set());
    const peers = [...set].filter(x => x.ws.open && x.vid !== ch.id).map(x => x.vid);
    s.vch = ch.key; s.vid = ch.id; set.add(s);
    this.game.send(s, { type: 'voice_peers', me: ch.id, kind: ch.kind, peers });
    for (const x of set) if (x !== s) this.game.send(x, { type: 'voice_peer', id: ch.id });
  }

  leave(s) {
    if (!s.vch) return;
    const key = s.vch, id = s.vid; s.vch = null; s.vid = null;
    const set = this.chans.get(key); if (!set) return;
    set.delete(s);
    if (!set.size) this.chans.delete(key); else for (const x of set) this.game.send(x, { type: 'voice_gone', id });
  }

  sig(s, m) {
    if (!s.vch) return;
    const now = Date.now(); let r = this.rate.get(s); if (!r || now > r.until) this.rate.set(s, r = { n: 0, until: now + 10000 });
    if (++r.n > 200) return;
    const ch = this.channel(s);
    if (!ch || ch.key !== s.vch) return this.leave(s);                       // saiu da equipe/grupo: não encaminha nada
    const to = String(m.to || ''), d = m.d; if (!d || typeof d !== 'object') return;
    const raw = JSON.stringify(d); if (raw.length > MAXSIG) return;
    const t = [...(this.chans.get(s.vch) || [])].find(x => x.vid === to && x.ws.open); if (!t) return;
    this.game.send(t, { type: 'voice_sig', from: s.vid, d });
  }

  /* servidores STUN/TURN entregues só a quem está logado (a credencial TURN nunca fica no JavaScript público) */
  ice() {
    const e = this.env, list = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
    const urls = String(e.TURN_URL || '').split(',').map(x => x.trim()).filter(Boolean);
    if (urls.length) {
      if (e.TURN_SECRET) { const user = String(Math.floor(Date.now() / 1000) + 6 * 3600) + ':dml', cred = crypto.createHmac('sha1', e.TURN_SECRET).update(user).digest('base64'); list.push({ urls, username: user, credential: cred }) }
      else if (e.TURN_USER && e.TURN_PASS) list.push({ urls, username: e.TURN_USER, credential: e.TURN_PASS });
    }
    return { iceServers: list, turn: urls.length > 0 && !!(e.TURN_SECRET || (e.TURN_USER && e.TURN_PASS)) };
  }
}
module.exports = { Voice };
