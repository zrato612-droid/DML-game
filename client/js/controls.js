/* Controles de toque, teclado e mouse.
   Toque: UMA tabela de dedos (pointerId -> função) no `window`, em vez de um tratador por botão. Cada dedo tem um dono (analógico,
   botão ou câmera) e só ele o move; quem não é dono é ignorado. Tudo que pode ficar "preso" passa por clear(), a função central de
   limpeza, que também marca os dedos ativos como mortos: depois de um menu, pausa, perda de foco ou giro de tela, o mesmo dedo não
   volta a mexer em nada até ser levantado. A câmera acumula o arrasto e aplica uma vez por quadro (tick), com suavização que não perde movimento. */
'use strict';

const Controls = (() => {
  const state = { mx: 0, mz: 0, fire: false, aim: false, jump: false, crouch: false, sprint: false, autoRun: false };
  const DEF = { joy: [.13, .7], fire: [.87, .66], aim: [.75, .82], reload: [.94, .44], jump: [.94, .86], crouch: [.3, .7], sprint: [.29, .47], swap: [.94, .28], bag: [.83, .3], emote: [.73, .24], nade: [.8, .5], get mic() { return innerWidth < innerHeight ? [.62, .062] : [.26, .34] }, get spk() { return innerWidth < innerHeight ? [.76, .062] : [.335, .34] }, get vox() { return innerWidth < innerHeight ? [.9, .062] : [.41, .34] }, get map() { return innerWidth < innerHeight ? [.42, .062] : [.25, .2] } };
  const NAMES = { joy: 'Analógico', fire: 'Atirar', aim: 'Mirar', reload: 'Recarregar', jump: 'Pular', crouch: 'Agachar', sprint: 'Correr', swap: 'Trocar arma', bag: 'Loja / armas', map: 'Mapa', emote: 'Reações', nade: 'Granada', mic: 'Microfone', spk: 'Alto-falante', vox: 'Jogadores na voz' };
  const LKEYS = ['A', 'B', 'C'];
  const JOY_PX = 132, EDIT_TOP = .17;              // tamanho do analógico em px (CSS) e faixa de cima reservada ao painel do editor

  /* ---------- layouts salvos: { cur:'A', A:{botão:{x,y,s,o,h}}, B:{}, C:{} } ---------- */
  function loadHuds() {
    const v = LS('hud', OLD('hud', {}));
    if (v && v.cur && LKEYS.includes(v.cur)) { for (const k of LKEYS) v[k] = v[k] || {}; return v }
    return { cur: 'A', A: v && typeof v === 'object' ? v : {}, B: {}, C: {} };         // formato antigo: vira o Layout 1
  }
  let HUDS = loadHuds(), editing = false, selId = null;
  const LAY = () => HUDS[HUDS.cur];
  const lay = id => Object.assign({ x: DEF[id][0], y: DEF[id][1], s: 1, o: .85, h: false }, LAY()[id]);
  const playing = () => G.active && !G.paused && !HUD.popupOpen();
  const joyMode = () => S.joyMode === 'dynamic' ? 'dynamic' : 'fixed';

  function applyLayout() {
    $$('.hbtn').forEach(b => {
      const id = b.dataset.id, l = lay(id), dyn = id === 'joy' && joyMode() === 'dynamic';
      if (!(id === 'joy' && joyPtr)) { b.style.left = (l.x * 100) + '%'; b.style.top = (l.y * 100) + '%' }
      b.style.setProperty('--s', l.s * UIS.z);
      b.style.opacity = editing && l.h ? .25 : (dyn && !joyPtr && !editing ? l.o * .45 : l.o);
      b.style.display = l.h && !editing ? 'none' : '';
      b.classList.toggle('dyn', dyn);
    });
  }

  /* ---------- tabela de dedos ---------- */
  const P = new Map();                // pointerId -> { role:'joy'|'btn'|'look', id, x, y, lx, ly, ox, oy, rt, sc }
  const DEAD = new Set();             // dedos cancelados por clear(): ignorados até levantarem
  let joyPtr = null, lookX = 0, lookY = 0, lastLand = innerWidth >= innerHeight;
  const KEYS = {};
  const joyEl = () => $('#joy');
  const setBtn = (id, on) => { const b = $(`.hbtn[data-id="${id}"]`); b && b.classList.toggle('down', on) };
  const toggle = id => { state[id] = !state[id]; setBtn(id, state[id]) };

  function joyReset() {
    state.mx = state.mz = 0; state.autoRun = false; joyPtr = null;
    const b = joyEl(); if (b) { b.firstElementChild.style.transform = ''; b.classList.remove('on') }
    applyLayout();
  }

  /* limpeza central: nada pode ficar ativo depois disto */
  function clear(why) {
    for (const id of P.keys()) DEAD.add(id);
    P.clear(); lookX = lookY = 0;
    state.fire = state.aim = state.jump = false;
    for (const k in KEYS) KEYS[k] = 0;
    joyReset();
    $$('.hbtn.down').forEach(b => { if (!['crouch', 'sprint'].includes(b.dataset.id)) b.classList.remove('down') });
    setBtn('aim', false); setBtn('fire', false);
    clear.last = why || '';
  }
  const stand = () => { state.crouch = false; setBtn('crouch', false) };
  function reset() { clear('reset'); stand(); state.sprint = false; setBtn('sprint', false); applyLayout() }

  function press(id) {
    if (G.dead && id === 'fire') return Game.spectate(1);
    if (id === 'fire') state.fire = true;
    else if (id === 'aim' || id === 'crouch' || id === 'sprint') toggle(id);
    else if (id === 'jump') { if (state.crouch) toggle('crouch'); state.jump = true }
    else if (id === 'reload') Game.reload();
    else if (id === 'swap') Game.cycle(1);
    else if (id === 'bag') HUD.bag();
    else if (id === 'map') HUD.bigMap();
    else if (id === 'emote') HUD.wheel();
    else if (id === 'nade') Game.throwNade();
    else if (id === 'mic') VOICE.toggleMic();
    else if (id === 'spk') VOICE.toggleSpeaker();
    else if (id === 'vox') HUD.voicePanel();
  }

  /* analógico: o vetor sai da distância do dedo até a origem (centro da base no analógico fixo; ponto do toque no dinâmico) */
  function joyUpdate(p) {
    let dx = p.x - p.ox, dy = p.y - p.oy; const raw = Math.hypot(dx, dy), rt = p.rt;
    state.autoRun = -dy > rt * 1.35;                         // empurrar além da borda para cima = correr
    const len = Math.min(raw, rt);
    if (raw > 0) { dx *= len / raw; dy *= len / raw }
    const dz = .1, k = len / rt, v = k <= dz ? 0 : (k - dz) / (1 - dz);   // zona morta + reescala: 0..1
    state.mx = raw > 0 ? (dx / len) * v || 0 : 0; state.mz = raw > 0 ? (-dy / len) * v || 0 : 0;
    const j = joyEl(); if (j) j.firstElementChild.style.transform = `translate(${dx / p.sc}px,${dy / p.sc}px)`;
  }
  function joyStart(p, ev) {
    const b = joyEl(), l = lay('joy'), sc = l.s, rad = JOY_PX / 2 * sc * UIS.z, sens = clamp(S.joySens ?? .5, 0, 1);
    p.sc = sc * UIS.z; p.rt = rad * (1.02 - .4 * sens);              // sensibilidade: raio menor = chega ao máximo com menos movimento
    if (joyMode() === 'dynamic') { p.ox = p.x; p.oy = p.y; b.style.left = p.x + 'px'; b.style.top = p.y + 'px' }
    else { const r = b.getBoundingClientRect(); p.ox = r.left + r.width / 2; p.oy = r.top + r.height / 2 }
    joyPtr = p; b.classList.add('on'); b.style.opacity = l.o; joyUpdate(p);
  }

  function zoneRole(x, y) {
    if (joyMode() === 'dynamic' && !joyPtr && x < innerWidth * .42 && y > innerHeight * .22) return 'joy';
    return x >= innerWidth * .3 ? 'look' : null;               // olhar: lado direito da tela; o lado esquerdo só serve ao analógico
  }

  function onDown(ev) {
    if (ev.pointerType === 'mouse' || editing) return;
    if (!playing()) return;
    const t = ev.target, hb = t && t.closest && t.closest('.hbtn');
    let role = null, id = null;
    if (hb) { id = hb.dataset.id; role = id === 'joy' ? 'joy' : 'btn' }
    else if (t === renderer.domElement) role = zoneRole(ev.clientX, ev.clientY);
    if (!role) return;
    if (role === 'joy' && joyPtr) { ev.preventDefault(); return }            // segundo dedo no analógico: ignorado
    if (role === 'look' && [...P.values()].some(q => q.role === 'look')) return;
    ev.preventDefault();
    const p = { role, id, x: ev.clientX, y: ev.clientY, lx: ev.clientX, ly: ev.clientY, ox: 0, oy: 0, rt: 1, sc: 1 };
    P.set(ev.pointerId, p); DEAD.delete(ev.pointerId);
    try { t.setPointerCapture(ev.pointerId) } catch (e) {}
    if (role === 'joy') joyStart(p, ev);
    else if (role === 'btn') { if (!['aim', 'crouch', 'sprint'].includes(id)) setBtn(id, true); press(id) }
  }
  function onMove(ev) {
    const p = P.get(ev.pointerId); if (!p) return;
    if (!playing()) return clear('parou');                      // a pausa/menu abriu sem avisar: solta tudo
    p.x = ev.clientX; p.y = ev.clientY;
    if (p.role === 'joy') joyUpdate(p);
    else if (p.role === 'look' || (p.role === 'btn' && (p.id === 'fire' || p.id === 'aim'))) {
      lookX += clamp(p.x - p.lx, -260, 260); lookY += clamp(p.y - p.ly, -260, 260); p.lx = p.x; p.ly = p.y;
    }
  }
  function end(ev) {
    if (DEAD.delete(ev.pointerId)) return;
    const p = P.get(ev.pointerId); if (!p) return;
    P.delete(ev.pointerId);
    if (p.role === 'joy') joyReset();
    else if (p.role === 'btn') {
      if (p.id === 'fire' && ![...P.values()].some(q => q.id === 'fire')) state.fire = false;
      if (!['aim', 'crouch', 'sprint'].includes(p.id) && ![...P.values()].some(q => q.id === p.id)) setBtn(p.id, false);
    }
  }
  /* rede de segurança: se um pointerup se perder, a lista de toques do navegador diz quem ainda está na tela */
  function reconcile(ev) {
    if (!P.size && !DEAD.size) return;
    const ts = ev.touches ? [...ev.touches] : [];
    if (!ts.length) { for (const id of [...P.keys()]) end({ pointerId: id }); DEAD.clear(); return }
    if (P.size + DEAD.size <= ts.length) return;
    for (const [id, p] of [...P]) if (!ts.some(t => Math.hypot(t.clientX - p.x, t.clientY - p.y) < 90)) end({ pointerId: id });
  }

  /* câmera: aplicada uma vez por quadro; o que sobra do arrasto continua sendo aplicado no quadro seguinte (nada se perde) */
  function tick(dt) {
    if (lookX || lookY) {
      const f = 1 - Math.exp(-Math.max(dt, .001) / .014);
      let ax = lookX * f, ay = lookY * f; lookX -= ax; lookY -= ay;
      if (Math.abs(lookX) < .02) { ax += lookX; lookX = 0 } if (Math.abs(lookY) < .02) { ay += lookY; lookY = 0 }
      Game.look(ax, ay);
    }
    if (!joyPtr && !(KEYS.KeyW || KEYS.KeyS || KEYS.KeyA || KEYS.KeyD || KEYS.ArrowUp || KEYS.ArrowDown) && (state.mx || state.mz || state.autoRun)) { state.mx = state.mz = 0; state.autoRun = false }
  }

  const lock = () => { if (!TOUCH && renderer.domElement.requestPointerLock) { try { const p = renderer.domElement.requestPointerLock(); p && p.catch && p.catch(() => {}) } catch (e) {} } };
  const unlock = () => { document.pointerLockElement && document.exitPointerLock() };

  /* ---------- editor do HUD ---------- */
  function selectBtn(id) {
    selId = id; $$('.hbtn').forEach(b => b.classList.toggle('sel', b.dataset.id === id));
    const l = lay(id); $('#eName').textContent = NAMES[id]; $('#eSize').value = l.s; $('#eOp').value = l.o; $('#eHide').checked = l.h;
  }
  function setLay(k, v) { if (!selId) return; LAY()[selId] = Object.assign({}, LAY()[selId] || {}, { [k]: v }); applyLayout() }
  function drawLayTabs() { $$('#eLay button').forEach(b => b.classList.toggle('on', b.dataset.l === HUDS.cur)) }
  function useLayout(k) { if (!LKEYS.includes(k)) return; HUDS.cur = k; applyLayout(); if (editing) { drawLayTabs(); selectBtn(selId || 'fire') } }
  function openEditor() {
    clear('editor'); editing = true; HUDS = loadHuds();
    $$('.scr').forEach(s => s.classList.add('hide')); $('#hud').classList.remove('hide', 'desk'); $('#hud').classList.add('edit'); $('#editor').classList.remove('hide');
    applyLayout(); drawLayTabs(); selectBtn('fire');
  }
  function closeEditor(save) {
    if (save) persist(); else HUDS = loadHuds();
    editing = false; $('#editor').classList.add('hide'); $('#hud').classList.remove('edit');
    if (G.active) HUD.restore(); else $('#hud').classList.add('hide');                       // com partida em andamento o HUD volta junto (era aqui que ele sumia)
    applyLayout(); UI.afterEditor();
  }
  const persist = () => { SV('hud', HUDS); if (typeof CLOUD !== 'undefined') CLOUD.touch() };
  const SAVE = persist;
  /* tamanho/transparência de um botão a partir das Configurações (mesmos dados do editor do HUD) */
  const getProp = (id, k) => lay(id)[k];
  function setProp(id, k, v) { LAY()[id] = Object.assign({}, LAY()[id] || {}, { [k]: v }); SAVE(); applyLayout() }
  function resetProp(id) { delete LAY()[id]; SAVE(); applyLayout() }

  function init() {
    let drag = null;
    $$('.hbtn').forEach(b => {
      b.addEventListener('pointerdown', ev => { if (!editing) return; ev.preventDefault(); ev.stopPropagation(); selectBtn(b.dataset.id); drag = { id: b.dataset.id, pid: ev.pointerId } });
    });
    addEventListener('pointermove', ev => {
      if (!editing || !drag || ev.pointerId !== drag.pid) return;
      LAY()[drag.id] = Object.assign({}, LAY()[drag.id] || {}, { x: clamp(ev.clientX / innerWidth, .04, .96), y: clamp(ev.clientY / innerHeight, EDIT_TOP, .94) }); applyLayout();
    }, true);
    const upEdit = ev => { if (drag && ev.pointerId === drag.pid) drag = null };
    addEventListener('pointerup', upEdit, true); addEventListener('pointercancel', upEdit, true);
    $('#eSize').oninput = e => setLay('s', +e.target.value); $('#eOp').oninput = e => setLay('o', +e.target.value); $('#eHide').onchange = e => setLay('h', e.target.checked);
    $('#eReset').onclick = () => { if (selId) { delete LAY()[selId]; applyLayout(); selectBtn(selId) } };
    $('#eResetAll').onclick = () => { HUDS[HUDS.cur] = {}; applyLayout(); selectBtn(selId || 'fire') };
    $('#eSave').onclick = () => closeEditor(true); $('#eCancel').onclick = () => closeEditor(false);
    $('#eFold').onclick = () => { const f = $('#editor').classList.toggle('fold'); $('#eFold').textContent = f ? 'Mostrar painel' : 'Esconder painel' };
    $$('#eLay button').forEach(b => b.onclick = () => useLayout(b.dataset.l));

    /* toque */
    addEventListener('pointerdown', onDown, { capture: true, passive: false });
    addEventListener('pointermove', onMove, { capture: true, passive: true });
    addEventListener('pointerup', end, true); addEventListener('pointercancel', end, true);
    ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(t => addEventListener(t, reconcile, { capture: true, passive: true }));
    document.addEventListener('gesturestart', e => e.preventDefault());
    /* tudo que pode deixar um comando preso */
    const off = why => () => clear(why);
    addEventListener('blur', off('blur')); addEventListener('pagehide', off('pagehide')); addEventListener('contextmenu', e => { e.preventDefault(); clear('menu') });
    document.addEventListener('visibilitychange', () => { if (document.hidden) clear('oculto') });
    addEventListener('orientationchange', off('orientação'));
    if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', off('orientação'));
    addEventListener('resize', () => { const land = innerWidth >= innerHeight; if (land !== lastLand) { lastLand = land; clear('giro') } applyLayout() });
    document.addEventListener('fullscreenchange', off('tela cheia'));

    /* teclado e mouse (computador) */
    const move = () => { state.mz = (KEYS.KeyW || KEYS.ArrowUp ? 1 : 0) - (KEYS.KeyS || KEYS.ArrowDown ? 1 : 0); state.mx = (KEYS.KeyD ? 1 : 0) - (KEYS.KeyA ? 1 : 0) };
    addEventListener('keydown', ev => {
      if (!G.active || /INPUT|SELECT|TEXTAREA/.test(ev.target.tagName)) return;
      const k = ev.code; if (ev.repeat) return;
      if (k === 'Escape') return UI.pause(!G.paused);
      if (G.paused) return;
      KEYS[k] = 1; move();
      if (G.dead) { if (k === 'Space' || k === 'ArrowRight') { ev.preventDefault(); Game.spectate(1) } if (k === 'ArrowLeft') Game.spectate(-1) }
      if (k === 'ShiftLeft') state.sprint = true;
      if (k === 'Space') { state.jump = true; ev.preventDefault() }
      if (k === 'KeyC' || k === 'ControlLeft') state.crouch = true;
      if (k === 'KeyR') Game.reload();
      if (k === 'KeyQ') Game.cycle(1);
      if (k === 'KeyF') Game.inspect();
      if (k === 'KeyT') HUD.wheel();
      if (k === 'KeyV') { S.fp = !S.fp; saveSet() }
      if (k === 'KeyG') press('nade')
      if (k === 'KeyB') HUD.bag();
      if (k === 'KeyM') HUD.bigMap();
      if (/^Digit[0-9]$/.test(k)) { const w = Game.slots()[(+k[5] + 9) % 10]; if (w) Game.switchTo(w) }
    });
    addEventListener('keyup', ev => { const k = ev.code; KEYS[k] = 0; if (/^(Key[WASD]|Arrow)/.test(k)) move(); if (k === 'ShiftLeft') state.sprint = false; if (k === 'KeyC' || k === 'ControlLeft') state.crouch = false });
    addEventListener('mousemove', ev => { if (document.pointerLockElement) Game.look(ev.movementX, ev.movementY) });
    addEventListener('mousedown', ev => {
      if (!playing() || TOUCH || ev.target.closest('.hbtn,button,.pop,#mini.big')) return;
      if (!document.pointerLockElement) { lock(); return }
      if (G.dead) return Game.spectate(ev.button === 2 ? -1 : 1);
      if (ev.button === 0) state.fire = true; if (ev.button === 2) state.aim = true;
    });
    addEventListener('mouseup', ev => { if (TOUCH) return; if (ev.button === 0) state.fire = false; if (ev.button === 2) state.aim = false });
    addEventListener('wheel', ev => { if (playing() && !ev.target.closest('.pop')) Game.cycle(ev.deltaY > 0 ? 1 : -1) }, { passive: true });
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && playing() && !TOUCH && !HUD.popupOpen()) UI.pause(true) });
    applyLayout();
  }
  /* diagnóstico para os testes: geometria e dedos ativos */
  const debug = () => ({ fingers: [...P.entries()].map(([id, p]) => ({ id, role: p.role, btn: p.id })), dead: DEAD.size, joy: joyPtr ? { ox: joyPtr.ox, oy: joyPtr.oy, rt: joyPtr.rt } : null, cur: HUDS.cur, last: clear.last || '' });
  const homeOf = id => { const l = lay(id); return [l.x * innerWidth, l.y * innerHeight] };
  return { huds: () => HUDS, reload() { HUDS = loadHuds(); applyLayout() }, state, init, reset, release: clear, clear, stand, tick, applyLayout, getProp, setProp, resetProp, openEditor, useLayout, lock, unlock, debug, homeOf, lay, save: SAVE, names: NAMES, get layout() { return HUDS.cur } };
})();
