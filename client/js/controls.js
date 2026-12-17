/* Controles: toque (joystick, botões editáveis, arrastar para olhar), teclado e mouse. */
'use strict';

const Controls = (() => {
  const state = { mx: 0, mz: 0, fire: false, aim: false, jump: false, crouch: false, sprint: false, autoRun: false };
  const DEF = { joy: [.13, .7], fire: [.87, .66], aim: [.75, .82], reload: [.94, .44], jump: [.94, .86], crouch: [.3, .7], sprint: [.29, .47], swap: [.94, .28], bag: [.83, .3], emote: [.73, .24], get map() { return innerWidth < innerHeight ? [.42, .062] : [.25, .2] } };
  let LAY = LS('hud', OLD('hud', {})), editing = false, selId = null, dragId = null;
  const lay = id => Object.assign({ x: DEF[id][0], y: DEF[id][1], s: 1, o: .85, h: false }, LAY[id]);
  const playing = () => G.active && !G.paused;

  function applyLayout() {
    $$('.hbtn').forEach(b => {
      const l = lay(b.dataset.id), w = b.offsetWidth || 64;
      b.style.left = (l.x * innerWidth - w / 2) + 'px'; b.style.top = (l.y * innerHeight - w / 2) + 'px'; b.style.setProperty('--s', l.s); b.style.opacity = editing && l.h ? .25 : l.o; b.style.display = l.h && !editing ? 'none' : '';
    });
  }
  function selectBtn(id) { selId = id; $$('.hbtn').forEach(b => b.classList.toggle('sel', b.dataset.id === id)); const l = lay(id); $('#eSize').value = l.s; $('#eOp').value = l.o; $('#eHide').checked = l.h }
  function setLay(k, v) { if (!selId) return; LAY[selId] = Object.assign(lay(selId), LAY[selId] || {}, { [k]: v }); applyLayout() }
  function openEditor() { editing = true; $('#hud').classList.remove('hide'); $('#hud').classList.add('edit'); $('#hud').classList.remove('desk'); $$('.scr').forEach(s => s.classList.add('hide')); $('#editor').classList.remove('hide'); applyLayout(); selectBtn('fire') }
  function closeEditor(save) { if (save) SV('hud', LAY); else LAY = LS('hud', {}); editing = false; $('#hud').classList.add('hide'); $('#hud').classList.remove('edit'); $('#editor').classList.add('hide'); applyLayout(); UI.afterEditor() }

  function joy(ev, b) {
    const r = b.getBoundingClientRect(), sc = r.width / b.offsetWidth, cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = ev.clientX - cx, dy = ev.clientY - cy; const m = r.width / 2 * .8, l = Math.hypot(dx, dy);
    state.autoRun = -dy > m * 1.35;                       // empurrar além da borda para cima = correr
    if (l > m) { dx *= m / l; dy *= m / l }
    state.mx = dx / m; state.mz = -dy / m; b.firstElementChild.style.transform = `translate(${dx / sc}px,${dy / sc}px)`;
  }
  const stick = () => { state.mx = state.mz = 0; state.autoRun = false; const j = $('#joy i'); if (j) j.style.transform = '' };
  const setBtn = (id, on) => { const b = $(`.hbtn[data-id="${id}"]`); b && b.classList.toggle('down', on) };
  const toggle = id => { state[id] = !state[id]; setBtn(id, state[id]) };
  function press(id) {
    if (!playing()) return;
    if (G.dead && id === 'fire') return Game.spectate(1);
    if (id === 'fire') state.fire = true;
    else if (id === 'aim' || id === 'crouch' || id === 'sprint') toggle(id);
    else if (id === 'jump') { if (state.crouch) toggle('crouch'); state.jump = true }
    else if (id === 'reload') Game.reload();
    else if (id === 'swap') Game.cycle(1);
    else if (id === 'bag') HUD.bag();
    else if (id === 'map') HUD.bigMap();
    else if (id === 'emote') HUD.wheel();
  }
  function release() { state.fire = state.aim = state.jump = false; stick(); ['fire', 'aim'].forEach(i => setBtn(i, false)) }
  function stand() { state.crouch = false; setBtn('crouch', false) }
  function reset() { release(); stand(); state.sprint = false; $$('.hbtn').forEach(b => b.classList.remove('down')); applyLayout() }

  /* olhar: dedo na tela, mouse travado, ou arrastando sobre FOGO/MIRA (para controlar o recuo) */
  let lookPtr = null, lx = 0, ly = 0;
  function bindCanvas(c) {
    c.addEventListener('pointerdown', ev => { if (ev.pointerType !== 'touch' || lookPtr !== null) return; lookPtr = ev.pointerId; lx = ev.clientX; ly = ev.clientY });
    c.addEventListener('pointermove', ev => { if (ev.pointerId !== lookPtr) return; Game.look(ev.clientX - lx, ev.clientY - ly); lx = ev.clientX; ly = ev.clientY });
    const u = ev => { if (ev.pointerId === lookPtr) lookPtr = null }; c.addEventListener('pointerup', u); c.addEventListener('pointercancel', u);
  }
  const lock = () => { if (!TOUCH && renderer.domElement.requestPointerLock) { try { const p = renderer.domElement.requestPointerLock(); p && p.catch && p.catch(() => {}) } catch (e) {} } };
  const unlock = () => { document.pointerLockElement && document.exitPointerLock() };

  function init() {
    $$('.hbtn').forEach(b => {
      const id = b.dataset.id; let px = 0, py = 0, held = null;
      b.addEventListener('pointerdown', ev => {
        ev.preventDefault(); ev.stopPropagation(); try { b.setPointerCapture(ev.pointerId) } catch (e) {}
        if (editing) { selectBtn(id); dragId = id; return }
        held = ev.pointerId; px = ev.clientX; py = ev.clientY;
        if (id === 'joy') return joy(ev, b);
        if (!['aim', 'crouch', 'sprint'].includes(id)) b.classList.add('down');
        press(id);
      });
      b.addEventListener('pointermove', ev => {
        if (editing) { if (dragId === id && ev.buttons) { LAY[id] = Object.assign(lay(id), LAY[id] || {}, { x: clamp(ev.clientX / innerWidth, .04, .96), y: clamp(ev.clientY / innerHeight, .06, .94) }); applyLayout() } return }
        if (held !== ev.pointerId) return;
        if (id === 'joy') joy(ev, b);
        else if (id === 'fire' || id === 'aim') { Game.look(ev.clientX - px, ev.clientY - py); px = ev.clientX; py = ev.clientY }
      });
      const up = ev => {
        dragId = null; if (held !== ev.pointerId) return; held = null;
        if (id === 'fire') state.fire = false;
        if (!['aim', 'crouch', 'sprint'].includes(id)) b.classList.remove('down');
        if (id === 'joy') stick();
      };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    });
    $('#eSize').oninput = e => setLay('s', +e.target.value); $('#eOp').oninput = e => setLay('o', +e.target.value); $('#eHide').onchange = e => setLay('h', e.target.checked);
    $('#eReset').onclick = () => { if (selId) { delete LAY[selId]; applyLayout(); selectBtn(selId) } }; $('#eSave').onclick = () => closeEditor(true);

    const KEYS = {};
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
      if (k === 'KeyB') HUD.bag();
      if (k === 'KeyM') HUD.bigMap();
      if (/^Digit[0-9]$/.test(k)) { const w = Game.slots()[(+k[5] + 9) % 10]; if (w) Game.switchTo(w) }
    });
    addEventListener('keyup', ev => { const k = ev.code; KEYS[k] = 0; if (/^(Key[WASD]|Arrow)/.test(k)) move(); if (k === 'ShiftLeft') state.sprint = false; if (k === 'KeyC' || k === 'ControlLeft') state.crouch = false });
    addEventListener('blur', () => { for (const k in KEYS) KEYS[k] = 0; if (!TOUCH) release() });
    addEventListener('mousemove', ev => { if (document.pointerLockElement) Game.look(ev.movementX, ev.movementY) });
    addEventListener('mousedown', ev => {
      if (!playing() || TOUCH || ev.target.closest('.hbtn,button,.pop,#mini.big')) return;
      if (!document.pointerLockElement) { lock(); return }
      if (G.dead) return Game.spectate(ev.button === 2 ? -1 : 1);
      if (ev.button === 0) state.fire = true; if (ev.button === 2) state.aim = true;
    });
    addEventListener('mouseup', ev => { if (TOUCH) return; if (ev.button === 0) state.fire = false; if (ev.button === 2) state.aim = false });
    addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('wheel', ev => { if (playing() && !ev.target.closest('.pop')) Game.cycle(ev.deltaY > 0 ? 1 : -1) }, { passive: true });
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && playing() && !TOUCH && !HUD.popupOpen()) UI.pause(true) });
    bindCanvas(renderer.domElement);
    addEventListener('resize', applyLayout);
  }
  return { state, init, reset, release, stand, applyLayout, openEditor, lock, unlock };
})();
