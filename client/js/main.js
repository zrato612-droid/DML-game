/* Montagem: renderizador, cena, laço principal, limite de FPS e qualidade automática. */
'use strict';

let scene, renderer, camera;

const MAIN = (() => {
  let last = 0, ema = 16.7, lowT = 0, okT = 0, dyn = 1, dead = false, errAt = 0, errN = 0, pending = false;
  const errs = window.__errs = [];

  function fail(msg) {
    dead = true;
    document.body.insertAdjacentHTML('beforeend', `<div style="position:fixed;inset:0;z-index:99;background:#080b0e;color:#eaeef0;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;font:16px sans-serif"><div><h2 style="color:#f3a712">DML: CROSSFIRE</h2><p>${msg}</p><button onclick="location.reload()" style="font:inherit;padding:10px 20px">Tentar de novo</button></div></div>`);
  }

  /* qualidade → renderizador. A resolução dinâmica (dyn) só baixa em modo automático. */
  function pixelRatio() {
    const q = Q(), dpr = window.devicePixelRatio || 1;
    return clamp(Math.min(q.pr, Math.max(dpr, q.pr > 1.5 ? 1.5 : 1)) * dyn, .5, 2);
  }
  function resize() {
    renderer.setPixelRatio(pixelRatio()); renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); VM.resize(innerWidth, innerHeight);
  }
  function applyQuality() {
    const q = Q();
    renderer.shadowMap.enabled = q.shadow > 0; renderer.shadowMap.type = q.shadow >= 2048 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    renderer.toneMapping = q.tone ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping; renderer.toneMappingExposure = 1.05;
    dyn = 1; resize();
    if (!G.active && !G.loading) { clearGfxCache(); clearCharCache(); clearGunCache(); VM.reset() }
  }

  /* durante a partida: desliga sombras e tone mapping imediatamente (sem esperar o fim). Devolve true se cortou algo. */
  function cutHeavyFx() {
    const hadShadow = renderer.shadowMap.enabled, hadTone = renderer.toneMapping !== THREE.NoToneMapping;
    if (!hadShadow && !hadTone) return false;
    renderer.shadowMap.enabled = false; renderer.toneMapping = THREE.NoToneMapping;
    scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true }); /* recompila os shaders sem essas opções */
    return true;
  }

  /* mede o tempo médio dos quadros e baixa a resolução (e, entre partidas, o nível) quando o aparelho não acompanha */
  function watch(ms) {
    if (S.q !== 'auto' || document.hidden) return;
    ema += (ms - ema) * .06;
    const target = 1000 / (S.fps || 60), slow = ema > target * 1.6;
    if (slow) { okT = 0; lowT += ms }
    else { lowT = Math.max(0, lowT - ms * .5); okT += ms }
    if (lowT > 1200) {
      lowT = 0;
      if (G.active && cutHeavyFx()) { /* em partida: corta sombras e tone mapping na hora */ pending = autoLevel > 0 }
      else if (dyn > .56) { dyn = Math.max(.55, dyn - .1); resize() }
      else if (autoLevel > 0 && !G.active) { autoLevel--; SV('autoq', autoLevel); toast('Qualidade reduzida automaticamente: ' + QUALITY[autoLevel].n); applyQuality() }
      else if (autoLevel > 0) pending = true
    }
    if (okT > 12000 && dyn < 1) { okT = 0; dyn = Math.min(1, dyn + .05); resize() }
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (dead) return;
    const cap = S.fps ? 1000 / S.fps - 2.5 : 0, ms = now - last;
    if (ms < cap) return;
    last = now; const dt = Math.min(.05, ms / 1000);
    if (ms < 250) watch(ms);
    if (pending && !G.active && !G.loading) { pending = false; if (autoLevel > 0 && S.q === 'auto') { autoLevel--; SV('autoq', autoLevel); toast('Qualidade reduzida automaticamente: ' + QUALITY[autoLevel].n); applyQuality(); if (UI.view === 'menu') UI.home() } }
    try {
      if (G.active) { Game.frame(dt); syncSky(camera); Game.render() } else UI.frame(dt, now);
    } catch (e) {
      errs.push(String(e && e.stack || e).slice(0, 400));
      if (now - errAt > 3000) { errN = 0 } errAt = now;
      if (++errN === 5) console.error('Erros repetidos no laço principal', e);
      if (errs.length > 50) errs.shift();
    }
  }

  function init() {
    if (!window.THREE) return fail('Não foi possível carregar o motor 3D (three.js). Verifique a internet e tente de novo.');
    if (!window.DML || !D.Match) return fail('Arquivos do jogo incompletos.');
    try {
      renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: !TOUCH, powerPreference: 'high-performance', alpha: false, stencil: false });
    } catch (e) { return fail('Este aparelho ou navegador não liberou gráficos 3D (WebGL).') }
    renderer.outputEncoding = THREE.sRGBEncoding;
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, .05, 400);
    ikInit(); initGunBasics();
    VM.init(); FX.init(scene);
    G.lookDx = G.lookDy = 0;
    Controls.init(); HUD.init(); UI.init();
    applyQuality();
    loadMap3D('deposito');
    addEventListener('resize', resize);
    addEventListener('orientationchange', () => setTimeout(resize, 250));
    document.addEventListener('visibilitychange', () => { if (document.hidden && G.active && !G.paused && G.sess && G.sess.kind === 'local') UI.pause(true) });
    renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); toast('Gráficos interrompidos pelo aparelho. Recarregue se a tela ficar parada.') });
    renderer.domElement.addEventListener('webglcontextrestored', () => location.reload());
    requestAnimationFrame(t => { last = t; loop(t) });
    UI.start();
  }

  return { init, applyQuality, resize, fail, get dyn() { return dyn } };
})();

window.addEventListener('error', e => { (window.__errs || []).push(String(e.message) + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno) });
window.addEventListener('unhandledrejection', e => { (window.__errs || []).push('promise: ' + String(e.reason && e.reason.stack || e.reason).slice(0, 300)) });
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', MAIN.init); else MAIN.init();
