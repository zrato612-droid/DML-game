/* Efeitos: rastros, impactos, clarão dos tiros, números de dano, nomes das equipes e balões de emoji. */
'use strict';

let FLASH_TEX = null;
function flashTexture() {
  if (FLASH_TEX) return FLASH_TEX;
  const c = canvas(64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,214,120,.95)'); g.addColorStop(.6, 'rgba(255,140,40,.35)'); g.addColorStop(1, 'rgba(255,120,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  x.globalCompositeOperation = 'lighter'; x.fillStyle = 'rgba(255,200,90,.55)';
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; x.beginPath(); x.moveTo(32, 32); x.lineTo(32 + Math.cos(a - .12) * 14, 32 + Math.sin(a - .12) * 14); x.lineTo(32 + Math.cos(a) * 31, 32 + Math.sin(a) * 31); x.lineTo(32 + Math.cos(a + .12) * 14, 32 + Math.sin(a + .12) * 14); x.fill() }
  return FLASH_TEX = new THREE.CanvasTexture(c);
}

const FX = (() => {
  let group = null, proj = null;
  const tracers = [], flashes = [], parts = [], nums = [], tags = new Map(), bubbles = new Map();
  const pool = (list, n, make) => { list.i = 0; for (let k = 0; k < n; k++) { const o = make(); o.visible = false; group.add(o); list.push({ o, t: 0 }) } };
  const next = list => list[list.i = (list.i + 1) % list.length];

  function init(scene) {
    group = new THREE.Group(); group.name = 'fx'; scene.add(group); proj = new THREE.Vector3();
    const line = new THREE.BoxGeometry(1, 1, 1); line.translate(0, 0, .5);
    const lm = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: .75, depthWrite: false, blending: THREE.AdditiveBlending });
    pool(tracers, 30, () => new THREE.Mesh(line, lm));
    const fm = new THREE.SpriteMaterial({ map: flashTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    pool(flashes, 14, () => new THREE.Sprite(fm));
    const pg = new THREE.TetrahedronGeometry(1, 0);
    const mats = [0xb8a98e, 0xd8402a, 0xffd27a, 0xc99a3a].map(c => new THREE.MeshBasicMaterial({ color: c, transparent: true }));
    pool(parts, 90, () => new THREE.Mesh(pg, mats[0]));
    parts.mats = mats;
  }
  /* granadas em voo (posição e velocidade vêm do estado da partida) e explosão */
  const nadeMeshes = []; let nadeGeo = null, nadeMat = null, booms = [];
  function nades(list, age) {
    if (!group) return;
    if (!nadeGeo) { nadeGeo = new THREE.SphereGeometry(.075, 8, 6); nadeMat = new THREE.MeshLambertMaterial({ color: 0x3f4d2c }) }
    list = list || [];
    while (nadeMeshes.length < list.length) { const m = new THREE.Mesh(nadeGeo, nadeMat); m.visible = false; group.add(m); nadeMeshes.push(m) }
    nadeMeshes.forEach((m, i) => { const g = list[i]; if (!g) { m.visible = false; return } const a = Math.min(age, .12); m.position.set(g[1] + g[4] * a, g[2] + g[5] * a, g[3] + g[6] * a); m.rotation.x += .4; m.visible = true });
  }
  function boom(x, y, z) {
    const q = Q(); flash(x, y + .3, z, 5.5, .28); flash(x, y + .6, z, 3, .16);
    spawn(x, y + .2, z, 2, Math.round(18 * q.fx) + 4, 6, .12, .5, 4); spawn(x, y + .2, z, 0, Math.round(22 * q.fx) + 4, 5, .16, .9, 6); spawn(x, y + .2, z, 1, Math.round(8 * q.fx), 4, .1, .6, 8);
  }
  function spawn(x, y, z, kind, n, spread, size, life, grav) {
    for (let i = 0; i < n; i++) {
      const p = next(parts); p.o.material = parts.mats[kind]; p.o.position.set(x, y, z); p.o.scale.setScalar(size * rnd(.6, 1.4)); p.o.visible = true;
      p.v = [rnd(-spread, spread), rnd(-spread * .3, spread), rnd(-spread, spread)]; p.t = p.life = life * rnd(.7, 1.2); p.g = grav;
    }
  }
  /* rastro do tiro e o que aconteceu na ponta (0 nada, 1 parede, 2 jogador) */
  function shot(from, ends, mine) {
    const q = Q();
    for (let i = 0; i < ends.length; i++) {
      const e = ends[i];
      if (i < (q.fx < .6 ? 2 : 6)) {
        const dx = e[0] - from[0], dy = e[1] - from[1], dz = e[2] - from[2], len = Math.hypot(dx, dy, dz);
        if (len > 2.5) { const t = next(tracers); t.o.position.set(from[0], from[1], from[2]); t.o.lookAt(e[0], e[1], e[2]); const l = Math.min(len - 1, 14), s = len - l; t.o.translateZ(rnd(.5, Math.max(.6, s))); t.o.scale.set(.012, .012, l); t.o.visible = true; t.t = .06 }
      }
      if (e[3] === 1) { spawn(e[0], e[1], e[2], 0, Math.round(5 * q.fx), 1.3, .035, .35, 4); spawn(e[0], e[1], e[2], 2, Math.max(1, Math.round(2 * q.fx)), 2.2, .014, .16, 6) }
      else if (e[3] === 2) spawn(e[0], e[1], e[2], 1, Math.round(5 * q.fx) + 1, 1.5, .026, .28, 8);
    }
    if (!mine) flash(from[0], from[1], from[2], .42);
  }
  function flash(x, y, z, s, dur = .045) { const f = next(flashes); f.o.position.set(x, y, z); f.o.scale.set(s, s, s); f.o.visible = true; f.t = dur; f.o.material.rotation = Math.random() * 6 }
  function casing(x, y, z, vx, vz) { if (Q().fx < .8) return; const p = next(parts); p.o.material = parts.mats[3]; p.o.position.set(x, y, z); p.o.scale.setScalar(.014); p.o.visible = true; p.v = [vx + rnd(-.3, .3), rnd(1.2, 2), vz + rnd(-.3, .3)]; p.t = p.life = .55; p.g = 9 }

  /* ---------- números de dano (valor calculado por quem manda na partida) ---------- */
  function damage(x, y, z, n, hs) {
    const host = $('#dmgLayer'); if (!host) return;
    /* tiros seguidos no mesmo lugar em menos de 0,1 s (balins) somam no mesmo número */
    const same = nums.find(d => d.hs === hs && d.age < .09 && Math.hypot(d.x - x, d.y - y, d.z - z) < .9);
    if (same) { same.n += n; same.el.textContent = same.n; return }
    while (nums.length >= 9) nums.shift().el.remove();
    const el = document.createElement('b'); el.className = 'dmg' + (hs ? ' head' : ''); el.textContent = n; host.appendChild(el);
    /* afasta dos números que ainda estão no ar */
    let slot = 0; const used = new Set(nums.filter(d => d.age < .5).map(d => d.slot)); while (used.has(slot)) slot++;
    nums.push({ el, x, y, z, n, hs, age: 0, slot });
  }
  const SLOTS = [[0, 0], [30, -16], [-30, -12], [14, -36], [-18, -40], [44, 8], [-44, 10], [34, -46], [-36, -52]];
  function place(el, x, y, z, camera, dx = 0, dy = 0, sc = 1) {
    proj.set(x, y, z).project(camera);
    if (proj.z > 1 || proj.z < -1 || Math.abs(proj.x) > 1.15 || Math.abs(proj.y) > 1.15) { el.style.display = 'none'; return false }
    el.style.display = ''; el.style.transform = `translate(-50%,-50%) translate(${((proj.x + 1) / 2 * innerWidth + dx) | 0}px,${((1 - proj.y) / 2 * innerHeight + dy) | 0}px)${sc !== 1 ? ` scale(${sc})` : ''}`; return true;
  }
  /* nomes acima dos aliados (bots sempre identificados) e emojis */
  /* etiqueta de identificação: o = { name, bot, av (avatar), kind: 'ally'|'enemy'|'rival', team, hp (0-100, só aliados), voice }.
     Só aparece no quadro em que o jogo a pede (condições de visibilidade checadas em game.js); no quadro seguinte, se não for pedida de novo, some. */
  let tf = 1; const avCache = {};
  function tag(id, o) {
    let t = tags.get(id);
    if (!t) { const el = document.createElement('div'); el.className = 'ntag'; $('#tagLayer').appendChild(el); tags.set(id, t = { el, html: '', f: 0, talk: false }) }
    const col = o.kind === 'ally' ? (o.team === 0 ? '#7cc8ff' : '#ffa58c') : '#ff6b5a';
    const av = o.bot ? icon('bot', 'mini') : o.av ? (avCache[o.av] || (avCache[o.av] = Art.avatar(o.av, 16))) : icon('users', 'mini');       // em cache: o SVG do avatar tem id novo a cada chamada
    const chip = o.kind === 'ally' ? '' : `<i class="foe">${o.kind === 'rival' ? 'RIVAL' : 'INIMIGO'}</i>`;
    const html = `<span class="nrow"><span class="nav">${av}</span><b style="color:${col}">${esc(o.name)}</b>${o.bot ? '<i>BOT</i>' : ''}${chip}<span class="nvx">${icon('voice', 'mini')}</span></span>${o.hp == null ? '' : `<u><s style="width:${o.hp}%"></s></u>`}`;
    const cls = 'ntag ' + (o.kind === 'ally' ? 'ally' : 'enemy');
    if (html !== t.html) { t.el.innerHTML = t.html = html; t.el.className = cls; t.el.style.setProperty('--tc', col); t.talk = null }
    if (t.talk !== !!o.voice) { t.talk = !!o.voice; t.el.classList.toggle('talk', t.talk) }
    t.f = tf; return t.el;
  }
  function bubble(id, emoji) {
    let b = bubbles.get(id);
    if (!b) { const el = document.createElement('div'); el.className = 'ebubble'; $('#tagLayer').appendChild(el); bubbles.set(id, b = { el, t: 0 }) }
    b.el.textContent = emoji; b.t = 2.4; b.el.classList.remove('pop'); void b.el.offsetWidth; b.el.classList.add('pop');
  }

  /* ents: mapa id → entidade exibida; view: {me, team, showTags} */
  function update(dt, camera, ents, view) {
    for (const t of tracers) if (t.o.visible && (t.t -= dt) <= 0) t.o.visible = false;
    for (const f of flashes) if (f.o.visible && (f.t -= dt) <= 0) f.o.visible = false;
    for (const p of parts) if (p.o.visible) {
      if ((p.t -= dt) <= 0) { p.o.visible = false; continue }
      p.v[1] -= p.g * dt; p.o.position.x += p.v[0] * dt; p.o.position.y = Math.max(.02, p.o.position.y + p.v[1] * dt); p.o.position.z += p.v[2] * dt; p.o.rotation.x += dt * 9; p.o.rotation.y += dt * 7;
    }
    camera.updateMatrixWorld();
    for (let i = nums.length - 1; i >= 0; i--) {
      const d = nums[i]; d.age += dt; if (d.age > .95) { d.el.remove(); nums.splice(i, 1); continue }
      const s = SLOTS[d.slot % SLOTS.length], pop = d.age < .12 ? 1 + (.12 - d.age) * 4 : 1;
      if (place(d.el, d.x, d.y + .2, d.z, camera, s[0], s[1] - d.age * 46)) d.el.style.transform += ` scale(${pop.toFixed(2)})`;
      d.el.style.opacity = d.age > .65 ? (1 - (d.age - .65) / .3).toFixed(2) : 1;
    }
    const us = (typeof UIS !== 'undefined' && UIS.z) || 1;
    for (const [id, t] of tags) {
      const e = ents.get(id);
      if (!e || e.dead || !view.showTags || id === view.me || t.f !== tf) { t.el.style.display = 'none'; continue }      // só quem foi pedido neste quadro
      place(t.el, e.x, e.y + (e.crouch ? 1.75 : 2.22), e.z, camera, 0, 0, us);
    }
    tf++;
    for (const [id, b] of bubbles) {
      const e = ents.get(id); b.t -= dt;
      if (!e || b.t <= 0) { b.el.remove(); bubbles.delete(id); continue }
      if (id === view.me && view.first) { b.el.style.display = ''; b.el.style.transform = `translate(-50%,-50%) translate(${innerWidth / 2}px,${innerHeight * .72}px)` }
      else place(b.el, e.x, e.y + (e.crouch ? 2.05 : 2.55), e.z, camera);
    }
  }
  function clear() {
    nadeMeshes.forEach(m => { m.visible = false });
    for (const list of [tracers, flashes, parts]) for (const it of list) it.o.visible = false;
    nums.splice(0).forEach(d => d.el.remove());
    for (const t of tags.values()) t.el.remove(); tags.clear();
    for (const b of bubbles.values()) b.el.remove(); bubbles.clear();
  }
  return { init, shot, flash, casing, damage, nades, boom, tag, bubble, update, clear, get group() { return group }, numbers: nums };
})();
