/* Voz em tempo real (WebRTC) entre os jogadores da equipe (partida) ou do grupo (lobby).
   O servidor só encaminha a sinalização; o áudio vai direto entre os aparelhos (STUN/TURN entregue pelo servidor).
   Nada é simulado: se o aparelho/WebView não tiver microfone, WebRTC ou permissão, o estado diz exatamente por quê. */
'use strict';
const VOICE = (() => {
  const st = { gen: 0, me: null, kind: null, joined: false, spk: true, mic: false, reason: '', ice: null, askingMic: false };
  const peers = new Map();              // id → { id, pc, audio, an, buf, speaking, muted, vol, state, sender, since }
  const muted = new Set(), vols = {};   // escolhas do jogador nesta partida
  const subs = new Set();
  let stream = null, track = null, ctx = null, localAn = null, localBuf = null, localSpeak = false, timer = 0, joinTimer = 0, retry = 0, hold = {};
  const persist = () => { if (typeof saveSet === 'function') saveSet() };
  const emit = what => { for (const f of subs) try { f(what) } catch (e) { console.error(e) } };

  /* ---------- suporte do aparelho ---------- */
  const hasRTC = () => !!(window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  const secure = () => window.isSecureContext !== false || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  function support() {
    if (!hasRTC()) return { ok: false, why: 'Este navegador/aplicativo não oferece voz em tempo real (WebRTC).' };
    if (!secure()) return { ok: false, why: 'A voz só funciona em conexão segura (HTTPS).' };
    return { ok: true, why: '' };
  }
  const online = () => !!(Net.online && Net.token);

  /* ---------- áudio ---------- */
  function audioCtx() { if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) try { ctx = new C() } catch (e) {} } if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); return ctx }
  function analyser(s) {
    const c = audioCtx(); if (!c) return null;
    try { const src = c.createMediaStreamSource(s), an = c.createAnalyser(); an.fftSize = 8192; an.smoothingTimeConstant = .5; src.connect(an); return an } catch (e) { return null }
  }
  const level = (an, buf) => { an.getByteTimeDomainData(buf); let m = 0; for (let i = 0; i < buf.length; i++) m = Math.max(m, Math.abs(buf[i] - 128)); return m / 128 };
  function setSpeaking(id, on) {
    const p = id === st.me ? null : peers.get(id);
    if (id === st.me) { if (localSpeak === on) return; localSpeak = on } else { if (!p || p.speaking === on) return; p.speaking = on }
    emit('speak');
    if (typeof LOB !== 'undefined' && /^d\d+$/.test(id) && LOB.speaking) try { LOB.speaking(+id.slice(1), on) } catch (e) {}
  }
  function poll() {
    const t = performance.now();
    const check = (id, an, buf, gate) => {
      if (!an) return;
      const lv = level(an, buf), h = hold[id] || (hold[id] = { on: 0, off: 0 });
      if (lv > .05 && gate) { h.on++; h.off = 0 } else { h.off++; h.on = 0 }                      // a janela do analisador (~170 ms) cobre o intervalo entre leituras, mesmo com quadros lentos
      if (h.on >= 1) { h.last = t; setSpeaking(id, true) } else if (h.off >= 3) setSpeaking(id, false);
    };
    check(st.me, localAn, localBuf, st.mic);
    for (const p of peers.values()) check(p.id, p.an, p.buf, !p.audio.muted);
  }

  /* ---------- ligações ---------- */
  async function loadIce() {
    if (st.ice) return st.ice;
    try { const r = await Net.api('GET', '/api/ice'); st.ice = r.iceServers } catch (e) { st.ice = [{ urls: 'stun:stun.l.google.com:19302' }] }
    return st.ice;
  }
  function applyAudio(p) {
    p.audio.muted = !st.spk || muted.has(p.id);
    p.audio.volume = Math.max(0, Math.min(1, vols[p.id] == null ? 1 : vols[p.id]));
  }
  function mkPeer(id) {
    let p = peers.get(id); if (p) return p;
    const pc = new RTCPeerConnection({ iceServers: st.ice || [{ urls: 'stun:stun.l.google.com:19302' }] });
    const audio = new Audio(); audio.autoplay = true; audio.playsInline = true; audio.setAttribute('playsinline', ''); audio.style.display = 'none';
    p = { id, pc, audio, an: null, buf: new Uint8Array(8192), speaking: false, state: 'conectando', sender: null, since: Date.now(), pending: [] };
    peers.set(id, p); applyAudio(p);
    pc.onicecandidate = e => { if (e.candidate) Net.send({ type: 'voice_sig', to: id, d: { ice: e.candidate } }) };
    pc.ontrack = e => {
      const ms = e.streams && e.streams[0] || new MediaStream([e.track]);
      audio.srcObject = ms; const go = () => audio.play().catch(() => { st.blocked = true; emit('state') }); go();
      if (!p.an) p.an = analyser(ms);
      emit('state');
    };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState; p.state = s === 'connected' ? 'ao vivo' : s === 'failed' ? 'sem conexão' : s === 'disconnected' ? 'instável' : 'conectando';
      if (s === 'failed') { try { pc.restartIce && pc.restartIce() } catch (e) {} }
      emit('state');
    };
    return p;
  }
  function closePeer(id) {
    const p = peers.get(id); if (!p) return; peers.delete(id);
    try { p.pc.onicecandidate = p.pc.ontrack = p.pc.onconnectionstatechange = null; p.pc.close() } catch (e) {}
    p.audio.pause(); p.audio.srcObject = null; delete hold[id]; emit('state');
  }
  async function attachTrack(p) { if (p.sender) try { await p.sender.replaceTrack(st.mic ? track : null) } catch (e) {} }
  async function offer(id) {
    if (peers.has(id)) return;                                                         // já existe ligação com esse colega: não cria outra oferta por cima
    const p = mkPeer(id), tr = p.pc.addTransceiver('audio', { direction: 'sendrecv' }); p.sender = tr.sender; await attachTrack(p);
    if (peers.get(id) !== p || p.pc.signalingState === 'closed') return;            // a ligação foi fechada enquanto isso (trocou de canal/saiu)
    const o = await p.pc.createOffer(); if (peers.get(id) !== p || p.pc.signalingState === 'closed') return;
    await p.pc.setLocalDescription(o); if (peers.get(id) !== p) return;
    Net.send({ type: 'voice_sig', to: id, d: { sdp: p.pc.localDescription } });
  }
  async function onSig(from, d) {
    if (!st.joined || !d) return;
    try {
      if (d.sdp && d.sdp.type === 'offer') {
        const p = mkPeer(from);
        if (p.pc.signalingState === 'have-local-offer') {                                 // os dois ofereceram ao mesmo tempo: o de id maior cede, o outro ignora
          if (!(st.me > from)) return;
          await Promise.all([p.pc.setLocalDescription({ type: 'rollback' }), p.pc.setRemoteDescription(d.sdp)]);
        } else if (p.pc.signalingState !== 'stable') return;
        else await p.pc.setRemoteDescription(d.sdp);
        const tr = p.pc.getTransceivers().find(t => t.receiver && t.receiver.track && t.receiver.track.kind === 'audio'); if (tr) { tr.direction = 'sendrecv'; p.sender = tr.sender; await attachTrack(p) }
        for (const c of p.pending.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
        const a = await p.pc.createAnswer(); await p.pc.setLocalDescription(a);
        Net.send({ type: 'voice_sig', to: from, d: { sdp: p.pc.localDescription } });
      } else if (d.sdp && d.sdp.type === 'answer') {
        const p = peers.get(from); if (!p) return; await p.pc.setRemoteDescription(d.sdp);
        for (const c of p.pending.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
      } else if (d.ice) {
        const p = peers.get(from); if (!p) return;
        if (p.pc.remoteDescription) await p.pc.addIceCandidate(d.ice).catch(() => {}); else p.pending.push(d.ice);
      }
    } catch (e) { const p = peers.get(from); if (!p || p.pc.signalingState === 'closed') return; console.warn('voz: sinalização', e); p.state = 'sem conexão'; emit('state') }     // ligação já fechada (saiu/trocou de canal): não é erro
  }

  function onMsg(m) {
    switch (m.type) {
      case 'voice_peers':
        for (const id of [...peers.keys()]) closePeer(id);
        st.me = m.me; st.kind = m.kind || null; st.joined = !!m.me; retry = 0;
        if (!st.joined) { emit('state'); return }
        const gen = ++st.gen;
        loadIce().then(async () => { if (!st.joined || st.me !== m.me || st.gen !== gen) return; for (const id of m.peers) { if (st.gen !== gen) return; try { await offer(id) } catch (e) { if (st.gen === gen && peers.has(id)) console.warn('voz: oferta', e) } } emit('state') });
        if (S.micOn && !st.mic) setMic(true, true);
        emit('state'); return;
      case 'voice_peer': emit('state'); return;                         // alguém entrou: ele nos envia a oferta
      case 'voice_gone': closePeer(m.id); return;
      case 'voice_sig': onSig(m.from, m.d); return;
      case 'net': if (m.state === 'lost') { for (const id of [...peers.keys()]) closePeer(id); st.joined = false; emit('state') } else if (m.state === 'back') scheduleJoin(400); return;
    }
  }

  /* ---------- entrar / sair do canal ---------- */
  function join() {
    clearTimeout(joinTimer);
    if (!support().ok || !online()) return;
    Net.send({ type: 'voice_join' });
  }
  function scheduleJoin(ms = 250) { clearTimeout(joinTimer); joinTimer = setTimeout(join, ms) }
  function leave() {
    clearTimeout(joinTimer); st.gen++;
    for (const id of [...peers.keys()]) closePeer(id);
    if (st.joined || st.me) Net.send({ type: 'voice_leave' });
    st.joined = false; st.me = null; st.kind = null; muted.clear(); for (const k in vols) delete vols[k]; hold = {};
    if (localSpeak) { localSpeak = false }
    emit('state');
  }

  /* ---------- microfone e alto-falante ---------- */
  async function setMic(on, quiet) {
    if (!on) {
      st.mic = false; S.micOn = false; persist();
      if (track) { track.stop(); track = null } if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null } localAn = null;
      for (const p of peers.values()) attachTrack(p);
      if (localSpeak) setSpeaking(st.me, false);
      emit('state'); return { ok: true };
    }
    const sp = support(); if (!sp.ok) { st.reason = sp.why; emit('state'); if (!quiet) toast(sp.why); return { ok: false, why: sp.why } }
    if (st.askingMic) return { ok: false };
    st.askingMic = true;
    try {
      audioCtx();
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
      track = stream.getAudioTracks()[0]; st.mic = true; S.micOn = true; st.reason = ''; persist();
      localBuf = new Uint8Array(8192); localAn = analyser(stream);
      track.onended = () => { if (st.mic) { setMic(false); toast('O microfone foi desligado pelo aparelho.') } };
      for (const p of peers.values()) attachTrack(p);
      emit('state'); return { ok: true };
    } catch (e) {
      const why = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'Permissão do microfone negada. Libere o microfone nas configurações do aparelho/aplicativo.' : e && e.name === 'NotFoundError' ? 'Nenhum microfone encontrado neste aparelho.' : 'Não foi possível abrir o microfone' + (e && e.message ? ': ' + e.message : '.');
      st.mic = false; S.micOn = false; st.reason = why; emit('state'); if (!quiet) toast(why); return { ok: false, why };
    } finally { st.askingMic = false }
  }
  const toggleMic = () => setMic(!st.mic);
  function setSpeaker(on) { st.spk = !!on; S.spkOn = st.spk; persist(); for (const p of peers.values()) applyAudio(p); if (on) { st.blocked = false; for (const p of peers.values()) p.audio.play().catch(() => {}) } emit('state') }
  const toggleSpeaker = () => setSpeaker(!st.spk);
  function mutePeer(id, on) { on ? muted.add(id) : muted.delete(id); const p = peers.get(id); if (p) applyAudio(p); emit('state') }
  function volume(id, v) { vols[id] = Math.max(0, Math.min(1, v)); const p = peers.get(id); if (p) applyAudio(p); emit('state') }

  /* ---------- consulta para as telas ---------- */
  const speaking = id => id === st.me ? localSpeak && st.mic : !!(peers.get(id) || {}).speaking;
  function info() {
    const sp = support();
    return {
      supported: sp.ok, why: sp.why || st.reason, joined: st.joined, kind: st.kind, me: st.me, mic: st.mic, spk: st.spk, blocked: !!st.blocked, reason: st.reason,
      peers: [...peers.values()].map(p => ({ id: p.id, state: p.state, speaking: p.speaking, muted: muted.has(p.id), vol: vols[p.id] == null ? 1 : vols[p.id] }))
    };
  }
  /* estatísticas reais da conexão: pacotes de áudio recebidos/enviados por colega (prova de que o som está chegando) */
  async function stats() {
    const o = {};
    for (const p of peers.values()) { const e = o[p.id] = { inBytes: 0, inPackets: 0, outBytes: 0, outPackets: 0 }; try { (await p.pc.getStats()).forEach(r => { if (r.kind !== 'audio') return; if (r.type === 'inbound-rtp') { e.inBytes += r.bytesReceived || 0; e.inPackets += r.packetsReceived || 0 } else if (r.type === 'outbound-rtp') { e.outBytes += r.bytesSent || 0; e.outPackets += r.packetsSent || 0 } }) } catch (err) {} }
    return o;
  }
  const active = () => st.joined;
  /* fim da partida: sai do canal da equipe e, se o jogador ainda estiver num grupo, volta para a voz do grupo */
  function matchEnded() { leave(); if (typeof Soc !== 'undefined' && Soc.inParty) scheduleJoin(900) }

  function init() {
    st.spk = S.spkOn !== false;
    Net.on(onMsg);
    Soc.on(w => { if (w !== 'party' || (typeof G !== 'undefined' && G.active)) return; if (Soc.inParty) scheduleJoin(300); else if (st.joined && st.kind === 'party') leave() });
    clearInterval(timer); timer = setInterval(poll, 110);
    /* navegadores só liberam o som depois de um toque: o primeiro toque na tela tenta de novo */
    addEventListener('pointerdown', () => { if (st.blocked) { st.blocked = false; for (const p of peers.values()) p.audio.play().catch(() => { st.blocked = true }); emit('state') } audioCtx() }, { passive: true });
  }
  return { init, join, scheduleJoin, leave, matchEnded, setMic, toggleMic, setSpeaker, toggleSpeaker, mutePeer, volume, speaking, info, stats, active, support, on: f => { subs.add(f); return () => subs.delete(f) } };
})();
