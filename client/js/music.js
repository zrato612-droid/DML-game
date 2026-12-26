/* Trilha sonora "Ticket to the Rome".
   O jogo não baixa nada da internet: toca só o arquivo fornecido pelo dono do jogo, em music/ no servidor
   (music/ticket-to-the-rome.mp3, .m4a, .ogg ou .wav; o build também copia para public/music/ para hospedagem estática)
   ou o que o próprio jogador escolhe em Configurações › Áudio (fica guardado neste aparelho; tem prioridade).
   Toda vez que a música começa, ela começa em 1:40; quando chega ao fim, volta para 1:40 (o salto é feito um instante antes do fim, para não abrir silêncio).
   Sem arquivo, continua a música sintetizada antiga como reserva. */
'use strict';
const MUS = (() => {
  const TITLE = 'Ticket to the Rome', START = 100, EARLY = .3, DB = 'dml_music', KEY = 'ticket', MAXMB = 40;
  let el = null, src = null, level = 0, timer = 0, last = 0, inMatch = false, gesture = false, starting = false, failed = false, began = false, pausedAt = 0, pausedWhy = '', dur = 0, note = '', ready = false;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  /* ---- o arquivo do jogador fica no IndexedDB deste aparelho ---- */
  const idb = (mode, fn) => new Promise((ok, no) => {
    try {
      const rq = indexedDB.open(DB, 1); rq.onupgradeneeded = () => rq.result.createObjectStore('f'); rq.onerror = () => no(rq.error);
      rq.onsuccess = () => { const db = rq.result, tx = db.transaction('f', mode), r = fn(tx.objectStore('f')); tx.oncomplete = () => { db.close(); ok(r && r.result) }; tx.onerror = tx.onabort = () => { db.close(); no(tx.error) } };
    } catch (e) { no(e) }
  });
  const base = () => (S.srv ? S.srv.trim().replace(/\/+$/, '') : /^https?:$/.test(location.protocol) ? location.origin : '');

  /* quanto deve estar tocando agora (0 a 1, antes do volume do jogador) */
  const mv = () => clamp(S.vol * S.mus);                                       // volume do jogador; o mudo entra pelo fade (want = 0)
  function want() {
    if (!src || failed || !gesture || document.hidden || S.mute || mv() <= 0) return 0;
    if (inMatch) return S.musMatch === 'off' ? 0 : S.musMatch === 'low' ? .28 : 1;
    return 1;
  }
  const startPos = () => dur > START + 8 ? START : 0;

  function ensure() {
    if (el) return el;
    el = new Audio(); el.preload = 'auto'; el.loop = false; el.volume = 0; el.setAttribute('playsinline', '');
    el.addEventListener('loadedmetadata', () => { dur = el.duration || 0 });
    el.addEventListener('ended', () => { try { el.currentTime = startPos(); el.play().catch(() => {}) } catch (e) {} });   // ao acabar, volta para 1:40
    el.addEventListener('error', () => { failed = true; note = 'O aparelho não conseguiu tocar este arquivo (tente MP3, M4A, OGG ou WAV).'; wake() });
    return el;
  }
  const cur = s => s.blob || s.url;
  const seekOk = e => { try { const k = e.seekable; return k.length > 0 && k.end(k.length - 1) >= START } catch (x) { return false } };
  /* hospedagem sem suporte a Range (ex.: python -m http.server): o navegador não consegue pular para 1:40, então a faixa é baixada uma vez e tocada da memória */
  async function blobify(s) {
    try { const r = await fetch(s.url); if (!r.ok) return false; const b = await r.blob(); if (src !== s) return false; s.blob = URL.createObjectURL(b); return true } catch (x) { return false }
  }
  function open() {
    if (!src || starting) return; starting = true; failed = false;
    const s = src, e = ensure(), fresh = !began || pausedWhy === 'match' || Date.now() - pausedAt > 20000 || e.getAttribute('src') !== cur(s);
    if (e.getAttribute('src') !== cur(s)) { e.src = cur(s); e.load() }
    const proceed = () => {
      try { if (fresh) e.currentTime = startPos() } catch (x) {}
      e.volume = clamp(level * mv());
      e.play().then(() => { starting = false; began = true }).catch(err => { starting = false; if (err && err.name === 'NotAllowedError') gesture = false; else if (err && err.name !== 'AbortError') { failed = true; note = 'Não consegui tocar o arquivo.' } });
    };
    const go = () => {
      if (src !== s) { starting = false; return }
      if (fresh && startPos() > 0 && s.kind !== 'local' && !s.blob && !seekOk(e)) {
        blobify(s).then(good => {
          if (src !== s) { starting = false; return }
          if (good) { e.src = cur(s); e.load(); e.addEventListener('loadedmetadata', proceed, { once: true }) }
          else { note = 'Este servidor não deixa pular para 1:40: tocando do início.'; proceed() }
        });
      } else proceed();
    };
    if (e.readyState >= 1) go(); else e.addEventListener('loadedmetadata', go, { once: true });
  }
  function tick() {
    const now = performance.now(), dt = Math.min(.25, (now - last) / 1000), t = want(); last = now;
    if (t > 0 && (!el || el.paused) && !starting) open();
    const rate = t > level ? 1 / 1.4 : 1 / .9;                      // sobe em 1,4 s e desce em 0,9 s (sem cortes secos)
    level = t > level ? Math.min(t, level + dt * rate) : Math.max(t, level - dt * rate);
    if (el) {
      el.volume = clamp(level * mv());
      if (!el.paused && !starting && dur > START + 8 && el.currentTime >= dur - EARLY) { try { el.currentTime = START } catch (e) {} }   // volta para 1:40 antes do fim, sem pausa
      if (t === 0 && level <= .001 && !el.paused && !starting) { el.pause(); pausedAt = Date.now(); pausedWhy = inMatch ? 'match' : 'other' }
      if (t === 0 && level <= .001 && el.paused) { clearInterval(timer); timer = 0 }
    } else if (t === 0) { clearInterval(timer); timer = 0 }
  }
  function wake() { if (!timer) { last = performance.now(); timer = setInterval(tick, 60) } }

  function setSource(s) {
    if (src && src.kind === 'local' && src.url !== (s && s.url)) { try { URL.revokeObjectURL(src.url) } catch (e) {} }
    if (src && src.blob) { try { URL.revokeObjectURL(src.blob) } catch (e) {} }
    src = s; failed = false; began = false; dur = 0; note = '';
    if (el) { el.pause(); el.removeAttribute('src'); el.load(); level = 0; starting = false }
    wake(); refresh();
  }
  const refresh = () => { try { SET.refresh() } catch (e) {} };                    // se a tela de configurações estiver aberta, redesenha
  function probe(url) {
    return new Promise(res => {
      const a = new Audio(); let done = false; const end = v => { if (!done) { done = true; a.removeAttribute('src'); a.load(); res(v) } };
      a.preload = 'metadata'; a.onloadedmetadata = () => end(a.duration || 0.001); a.onerror = () => end(0); setTimeout(() => end(0), 9000); a.src = url;
    });
  }
  async function pick(file) {
    if (!file) return;
    if (!/^audio\//.test(file.type) && !/\.(mp3|ogg|opus|m4a|aac|wav|webm|flac)$/i.test(file.name)) return toast('Escolha um arquivo de áudio (MP3, M4A, OGG ou WAV).');
    if (file.size > MAXMB * 1048576) return toast(`Arquivo grande demais (máximo ${MAXMB} MB).`);
    const url = URL.createObjectURL(file), d = await probe(url);
    if (!d) { URL.revokeObjectURL(url); return toast('Este aparelho não consegue tocar esse arquivo. Tente MP3 ou M4A.') }
    let saved = true; try { await idb('readwrite', st => st.put(file, KEY)) } catch (e) { saved = false }
    dur = d; setSource({ kind: 'local', url, label: file.name, size: file.size, dur: d });
    toast(saved ? 'Música carregada. Toca a partir de 1:40.' : 'Música carregada, mas não deu para guardá-la neste aparelho: toca só até fechar o jogo.');
  }
  async function clearLocal() {
    try { await idb('readwrite', st => st.delete(KEY)) } catch (e) {}
    setSource(null); await fromServer(); await fromStatic(); toast('Arquivo de música removido deste aparelho.');
  }
  async function fromServer() {
    try {
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 5000), r = await fetch(base() + '/music/info', { signal: ctl.signal, cache: 'no-store' }); clearTimeout(to);
      const j = r.ok ? await r.json() : null;
      if (j && j.available && !src) setSource({ kind: 'server', url: base() + '/music/track', label: j.name, size: j.size });
    } catch (e) {}
  }
  /* hospedagem só de arquivos (sem o servidor do jogo): o build copia a faixa para music/ ao lado do index.html */
  async function fromStatic() {
    if (src) return;
    for (const ext of ['mp3', 'm4a', 'ogg', 'wav']) {
      let url; try { url = new URL('music/ticket-to-the-rome.' + ext, document.baseURI).href } catch (e) { return }
      if (!/^(https?|file):/.test(url)) return;
      if (await probe(url) && !src) { setSource({ kind: 'static', url, label: 'ticket-to-the-rome.' + ext }); return }
    }
  }
  async function init() {
    if (ready) return; ready = true;
    try { const blob = await idb('readonly', st => st.get(KEY)); if (blob) { const url = URL.createObjectURL(blob); src = { kind: 'local', url, label: blob.name || 'arquivo salvo', size: blob.size } } } catch (e) {}
    if (!src) await fromServer();
    if (!src) await fromStatic();
    wake(); refresh();
  }

  /* gesto do jogador libera o áudio do navegador */
  const kick = () => { if (!gesture) { gesture = true; wake() } };
  for (const ev of ['pointerdown', 'touchend', 'keydown', 'click']) document.addEventListener(ev, kick, { capture: true, passive: true });
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('change', e => { if (e.target && e.target.id === 'musFile') MUS.pick(e.target.files && e.target.files[0]) });
  setTimeout(init, 0);

  const status = () => !src ? 'Nenhum arquivo' : failed ? 'Erro ao tocar' : (el && !el.paused && level > .01) ? 'Tocando' : 'Pronto';
  function rows() {
    const R = [{ t: 'head', label: 'TRILHA SONORA' }];
    const where = !src ? '' : src.kind === 'local' ? 'Arquivo deste aparelho' : src.kind === 'static' ? 'Arquivo do jogo' : 'Arquivo do servidor';
    R.push({ t: 'info', label: TITLE, val: status(), note: !src ? 'Não achei a faixa neste servidor (music/ticket-to-the-rome.mp3). Você pode escolher um arquivo do seu aparelho. Sem arquivo, toca a música sintetizada de reserva.' : `${where}: ${src.label}${dur ? ' · ' + fmt(dur) : ''}. A música sempre começa em 1:40 e, ao acabar, repete de 1:40${dur && dur <= START + 8 ? ' (este arquivo é curto demais: toca do início)' : ''}.${note ? ' ' + note : ''}` });
    R.push({ t: 'btn', label: 'Arquivo de música', note: 'MP3, M4A, OGG ou WAV de até ' + MAXMB + ' MB. Fica guardado só neste aparelho.', text: src && src.kind === 'local' ? 'TROCAR ARQUIVO' : 'ESCOLHER ARQUIVO', cls: 'gold', fn: () => { const i = document.getElementById('musFile'); if (i) { i.value = ''; i.click() } } });
    if (src && src.kind === 'local') R.push({ t: 'btn', label: 'Remover arquivo', text: 'REMOVER', cls: 'danger', fn: clearLocal });
    return R;
  }
  return {
    rows, pick, kick, init, status,
    apply() { wake() },                                              // volume, mudo ou modo de partida mudaram
    match(v) { inMatch = !!v; wake() },
    active: () => !!src && !failed,                                  // com arquivo tocando, a música sintetizada de reserva se cala
    debug: () => ({ src: src && src.kind, label: src && src.label, level, paused: el ? el.paused : true, time: el ? el.currentTime : 0, vol: el ? el.volume : 0, dur, failed, gesture, began }), seek: s => { if (el) el.currentTime = s }
  };
})();
