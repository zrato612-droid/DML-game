/* Primeira pessoa: arma e mãos numa cena própria (nunca atravessam paredes), mira física alinhada à câmera,
   levantar/baixar, balanço, recuo, recargas diferentes por categoria, ciclo de ferrolho e inspeção. */
'use strict';

const VM = (() => {
  let scene2, cam, root, armR, armL, flash, gun = null, key = '', look = null, team = null, pending = null;
  let nadeT = 0, nadeMesh = null, aimT = 0, kick = 0, drawT = 0, lowerT = 0, bob = 0, swayX = 0, swayY = 0, cycle = 0, inspectT = 0, flashT = 0, moveAmp = 0, sprintT = 0, airT = 0;
  let reloadTotal = 0, reloadShells = 0, lastReload = 0;
  const v = {}, smooth = t => t * t * (3 - 2 * t);
  /* valor interpolado entre quadros-chave [[t,valor],...] */
  const kf = (p, frames) => {
    if (p <= frames[0][0]) return frames[0][1];
    for (let i = 1; i < frames.length; i++) if (p <= frames[i][0]) { const [a, x] = frames[i - 1], [b, y] = frames[i]; return mix(x, y, smooth((p - a) / (b - a || 1))) }
    return frames[frames.length - 1][1];
  };

  function init() {
    scene2 = new THREE.Scene(); cam = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, .01, 8);
    scene2.add(new THREE.HemisphereLight(0xdfeaff, 0x4a3f33, .95));
    const sun = new THREE.DirectionalLight(0xfff0d6, 1.15); sun.position.set(1.5, 2.5, 1); scene2.add(sun);
    const rim = new THREE.DirectionalLight(0x9ab8ff, .45); rim.position.set(-2, .5, -1.5); scene2.add(rim);
    root = new THREE.Group(); scene2.add(root);
    for (const n of ['DOWN', 'a', 'b', 'd', 'g', 'f', 'm', 't']) v[n] = new THREE.Vector3();
    v.DOWN.set(0, -1, 0);
  }
  function resize() { if (!cam) return; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix() }

  function arms() {
    if (armR) scene2.remove(armR, armL);
    const m = charMaterial(look, team);
    armR = new THREE.Mesh(boneGeo('laR', look), m); armL = new THREE.Mesh(boneGeo('laL', look), m); scene2.add(armR, armL);
  }
  function build(k, skin) {
    if (gun) root.remove(gun);
    gun = makeGun(k, skin); key = k; root.add(gun); cycle = inspectT = 0;
    if (!flash) { flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTexture(), color: 0xffd9a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); root.add(flash) }
    flash.position.fromArray(gun.userData.muzzle); flash.visible = false;
  }
  /* troca de arma: baixa a atual, levanta a nova */
  function set(k, skin, lk, tm, instant) {
    const newArms = !look || look !== lk || team !== tm;
    look = lk || {}; team = tm ?? null; if (newArms) arms();
    if (instant || !gun) { pending = null; build(k, skin); drawT = 1; lowerT = 0 }
    else if (k !== key || pending) { pending = { k, skin } }
  }
  function fire() {
    if (!gun) return;
    kick = Math.min(1.4, kick + (key === 'awm' || key === 'm1887' ? 1.3 : key === 'deagle' ? 1.1 : .8));
    flashT = .05; inspectT = 0; flash.material.rotation = Math.random() * 6.3;
    const s = key === 'awm' || key === 'm1887' ? .26 : D.WEAPONS[key].cat === 'pistol' ? .12 : .17; flash.scale.set(s, s, s);
    if (key === 'awm') cycle = 1.15; else if (key === 'm1887') cycle = .72;
  }
  /* arremesso em primeira pessoa: a arma desce, a mão direita leva a granada atrás da cabeça e solta à frente */
  function nade() { nadeT = .001; inspectT = 0 }
  function inspect() { if (gun && !lastReload && drawT < .1) inspectT = 2.8 }

  const part = n => gun.getObjectByName(n);
  function resetParts() { for (const n of ['slide', 'mag', 'bolt', 'lever', 'shell']) { const o = part(n); if (!o) continue; o.position.copy(o.userData.home); o.rotation.copy(o.userData.rot); o.visible = n !== 'shell' } }
  const move = (n, x, y, z) => { const o = part(n); if (o) { o.position.x += x; o.position.y += y; o.position.z += z } };
  const turn = (n, x, y = 0, z = 0) => { const o = part(n); if (o) { o.rotation.x += x; o.rotation.y += y; o.rotation.z += z } };
  const hide = n => { const o = part(n); if (o) o.visible = false };

  /* cada categoria recarrega do seu jeito. Devolve a pose da arma e o ponto da mão de apoio (coordenadas da arma). */
  function reloadPose(p, pose, hand) {
    const info = gun.userData, cat = D.WEAPONS[key].cat, g = info.grip, f = info.fore;
    const at = (t, pts) => { for (let i = 0; i < 3; i++) hand[i] = kf(t, pts.map(q => [q[0], q[1][i]])) };
    const belt = [-.12, -.42, .12];
    if (cat === 'shotgun') {
      pose.rz = kf(p, [[0, 0], [.1, -.75], [.8, -.75], [.9, 0], [1, 0]]); pose.rx = kf(p, [[0, 0], [.1, .2], [.8, .2], [.9, .02], [1, 0]]); pose.y = kf(p, [[0, 0], [.1, .05], [.8, .05], [1, 0]]);
      const port = info.port || [0, -.06, -.04], n = Math.max(1, reloadShells);
      if (p < .08) at(p, [[0, f], [.08, belt]]);
      else if (p < .8) {
        const c = ((p - .08) / .72 * n) % 1;
        for (let i = 0; i < 3; i++) hand[i] = kf(c, [[0, belt[i]], [.45, [port[0], port[1] - .07, port[2] + .03][i]], [.72, [port[0], port[1] - .015, port[2] - .01][i]], [1, belt[i]]]);
        const s = part('shell'); if (s && c > .2 && c < .72) { s.visible = true; const k = seg01(c, .45, .72); s.position.set(s.userData.home.x, s.userData.home.y - .06 * (1 - k), s.userData.home.z + .03 * (1 - k) - .03 * k) }
      } else at(p, [[.8, belt], [.86, [g[0], g[1] - .03, g[2] - .03]], [.94, [g[0], g[1] - .06, g[2]]], [1, f]]);
      turn('lever', kf(p, [[.84, 0], [.89, .65], [.95, 0]])); move('bolt', 0, 0, kf(p, [[.84, 0], [.89, .05], [.95, 0]]));
      return;
    }
    if (cat === 'sniper') {
      pose.rz = kf(p, [[0, 0], [.1, .35], [.2, .35], [.3, .5], [.68, .45], [.76, -.1], [.9, -.1], [1, 0]]); pose.rx = kf(p, [[0, 0], [.3, .16], [.68, .16], [.8, .05], [1, 0]]); pose.y = kf(p, [[0, 0], [.3, .05], [.7, .05], [1, 0]]);
      turn('bolt', 0, 0, kf(p, [[.04, 0], [.1, -.9], [.84, -.9], [.9, 0]])); move('bolt', 0, 0, kf(p, [[.1, 0], [.17, .11], [.76, .11], [.83, 0]]));
      const dy = kf(p, [[.24, 0], [.34, -.3], [.52, -.3], [.64, 0]]); move('mag', 0, dy, 0); if (p > .34 && p < .52) hide('mag');
      const bolt = [-.09, .03, .08], mag = [0, -.1 + dy, -.03];
      at(p, [[0, f], [.08, bolt], [.17, [bolt[0], bolt[1], bolt[2] + .11]], [.24, mag], [.34, mag], [.43, belt], [.52, mag], [.64, mag], [.67, [0, -.14, -.03]], [.74, [bolt[0], bolt[1], bolt[2] + .11]], [.84, bolt], [.9, [bolt[0], bolt[1] - .06, bolt[2]]], [1, f]]);
      return;
    }
    if (cat === 'pistol') {
      pose.rz = kf(p, [[0, 0], [.14, .55], [.66, .55], [.76, -.12], [.9, -.1], [1, 0]]); pose.rx = kf(p, [[0, 0], [.14, .3], [.66, .3], [.8, .06], [1, 0]]); pose.y = kf(p, [[0, 0], [.14, .045], [.75, .04], [1, 0]]);
      const dy = kf(p, [[.12, 0], [.28, -.3], [.4, -.3], [.6, -.05], [.66, 0]]); move('mag', 0, dy, 0); if (p > .28 && p < .42) hide('mag');
      const slide = kf(p, [[.68, 0], [.76, .055], [.82, .055], [.86, 0]]); move('slide', 0, 0, slide);
      const mag = [g[0] - .005, g[1] - .07 + dy, g[2] + .015];
      at(p, [[0, f], [.1, mag], [.28, mag], [.38, belt], [.46, mag], [.6, mag], [.65, [mag[0], g[1] - .09, mag[2]]], [.7, [-.03, info.sightY - .03, .05]], [.82, [-.03, info.sightY - .03, .105]], [.88, [-.09, info.sightY - .06, .08]], [1, f]]);
      return;
    }
    const smg = cat === 'smg', p90 = key === 'p90', bull = key === 'famas' || key === 'groza';
    pose.rz = kf(p, [[0, 0], [.13, smg ? -.42 : .42], [.66, smg ? -.38 : .4], [.74, smg ? .25 : -.2], [.9, smg ? .2 : -.16], [1, 0]]);
    pose.rx = kf(p, [[0, 0], [.13, smg ? .1 : .2], [.62, smg ? .1 : .2], [.72, .03], [1, 0]]); pose.ry = kf(p, [[0, 0], [.13, smg ? -.2 : .12], [.66, smg ? -.2 : .12], [.76, 0]]); pose.y = kf(p, [[0, 0], [.13, .03], [.66, .03], [1, 0]]);
    const magAt = p90 ? [0, .09, .07] : bull ? [0, -.13, .12] : smg ? [0, g[1] - .03, key === 'vector' ? -.08 : -.05] : [0, -.13, -.07];
    const travel = smg ? -.36 : -.3;
    const out = kf(p, [[.2, 0], [.34, p90 ? .14 : travel], [.5, p90 ? .14 : travel], [.64, p90 ? .012 : -.012], [.68, 0]]);
    move('mag', 0, out, p90 ? kf(p, [[.2, 0], [.34, .08], [.5, .08], [.68, 0]]) : 0); if (p > .36 && p < .5) hide('mag');
    if (!p90 && !smg) turn('mag', kf(p, [[.14, 0], [.2, -.28], [.34, -.4], [.54, -.3], [.66, 0]]));
    const mh = [magAt[0] - .01, magAt[1] + out, magAt[2]];
    const boltHand = key === 'ak47' ? [.06, .036, -.02] : key === 'm4a1' ? [-.02, .05, .13] : key === 'scar' ? [-.06, .03, -.14] : key === 'p90' ? [-.045, .032, -.09] : [-.035, info.sightY - .05, -.04];
    const pull = kf(p, [[.76, 0], [.83, smg ? .07 : .09], [.87, smg ? .07 : .09], [.91, 0]]); move('bolt', 0, 0, pull);
    at(p, [[0, f], [.13, mh], [.34, mh], [.43, belt], [.52, mh], [.66, mh], [.695, [mh[0], mh[1] - .03, mh[2]]], [.76, boltHand], [.83, [boltHand[0], boltHand[1], boltHand[2] + .09]], [.89, [boltHand[0] - .03, boltHand[1], boltHand[2] + .05]], [1, f]]);
  }

  /* st: {aim, speed, sprint, airborne, crouch, reload, rel, shells, dx, dy} */
  function update(dt, st) {
    if (!gun) return;
    if (pending) { lowerT += dt / .16; if (lowerT >= 1) { build(pending.k, pending.skin); pending = null; lowerT = 0; drawT = 1 } }
    else drawT = Math.max(0, drawT - dt / .29);
    const reloading = st.reload > 0 && !pending;
    if (reloading && !lastReload) { reloadTotal = st.rel; reloadShells = st.shells || 1; inspectT = 0 }
    lastReload = reloading ? st.reload : 0;
    const wantAim = st.aim && !reloading && drawT < .5 && !pending ? 1 : 0;
    aimT = clamp(aimT + (wantAim ? dt / .17 : -dt / .14), 0, 1);
    const k = r => Math.min(1, dt * r);
    moveAmp += ((st.airborne ? 0 : Math.min(1, st.speed / 6)) - moveAmp) * k(8); sprintT += ((st.sprint && st.speed > 5 && !st.aim && !reloading ? 1 : 0) - sprintT) * k(9); airT += ((st.airborne ? 1 : 0) - airT) * k(7);
    bob += dt * (st.speed > .3 ? 5 + st.speed * 1.1 : 0);
    swayX += (clamp(-st.dx * .0016, -.05, .05) - swayX) * k(10); swayY += (clamp(st.dy * .0016, -.05, .05) - swayY) * k(10);
    if (nadeT > 0) { nadeT += dt; if (nadeT > .7) nadeT = 0 }
    kick *= Math.max(0, 1 - dt * 11); cycle = Math.max(0, cycle - dt); inspectT = Math.max(0, inspectT - dt); flashT -= dt;
    resetParts();

    const info = gun.userData, a = smooth(aimT), eye = info.eye || .21, pistol = D.WEAPONS[key].cat === 'pistol';
    const hip = pistol ? [.11, -.15, -.46] : key === 'awm' ? [.16, -.19, -.4] : [.145, -.175, -.4];
    const pose = { x: mix(hip[0], 0, a), y: mix(hip[1], -info.sightY, a), z: mix(hip[2], -eye - info.rearZ, a), rx: 0, ry: mix(.045, 0, a), rz: 0 };
    const free = 1 - a * .9, hand = info.fore.slice();
    pose.x += Math.cos(bob * .5) * .012 * moveAmp * free; pose.y += -Math.abs(Math.sin(bob * .5)) * .012 * moveAmp * free + Math.sin(performance.now() / 620) * .0022 * free;
    pose.x += swayX * free; pose.y += swayY * free; pose.ry += swayX * 1.2 * free; pose.rx += swayY * free; pose.y += airT * .02 * free;
    pose.z += kick * .045; pose.rx += kick * .085 * (1 - a * .75); pose.y += kick * .006 * (1 - a);
    if (sprintT > .001) { pose.x -= .06 * sprintT; pose.y -= .03 * sprintT; pose.ry += .75 * sprintT; pose.rx -= .12 * sprintT; pose.rz += .28 * sprintT }

    if (reloading && reloadTotal) {
      const p = clamp(1 - st.reload / reloadTotal, 0, 1), r = { rx: 0, ry: 0, rz: 0, y: 0 };
      reloadPose(p, r, hand); pose.rx += r.rx; pose.ry += r.ry; pose.rz += r.rz; pose.y += r.y;
    } else {
      /* depois do tiro: ferrolho do AWM, alavanca da M1887, ferrolho/corrediça das demais */
      if (key === 'awm' && cycle > 0 && cycle < .95) { const p = 1 - cycle / .95; turn('bolt', 0, 0, kf(p, [[0, 0], [.2, -.9], [.8, -.9], [1, 0]])); move('bolt', 0, 0, kf(p, [[.2, 0], [.45, .11], [.55, .11], [.8, 0]])); pose.rz += kf(p, [[0, 0], [.2, .18], [.8, .18], [1, 0]]); hand[0] = info.fore[0] }
      else if (key === 'm1887' && cycle > 0 && cycle < .55) { const p = 1 - cycle / .55, c = kf(p, [[0, 0], [.35, 1], [.55, 1], [1, 0]]); turn('lever', c * .65); move('bolt', 0, 0, c * .05); pose.rx += c * .16; pose.y -= c * .02 }
      else if (pistol) move('slide', 0, 0, Math.min(.045, kick * .05));
      else move('bolt', 0, 0, Math.min(.05, kick * .055));
      if (inspectT > 0) {
        const p = 1 - inspectT / 2.8, w = kf(p, [[0, 0], [.14, 1], [.86, 1], [1, 0]]);
        pose.ry += kf(p, [[0, 0], [.16, 1.15], [.44, 1.25], [.58, -.55], [.84, -.6], [1, 0]]); pose.rz += kf(p, [[0, 0], [.16, .35], [.44, -.25], [.58, -.85], [.84, -.5], [1, 0]]); pose.rx += kf(p, [[0, 0], [.16, .12], [.58, .35], [1, 0]]);
        pose.x -= .07 * w; pose.y += .045 * w; pose.z += .02 * w;
        if (p > .1 && p < .9) { hand[0] = -.14; hand[1] = -.3; hand[2] = .1 }
      }
    }
    const nw = nadeT > 0 ? kf(nadeT, [[0, 0], [.14, 1], [.5, 1], [.68, 0]]) : 0; pose.y -= nw * .16; pose.rx -= nw * .4; pose.x -= nw * .06;
    const lower = Math.max(smooth(lowerT), smooth(drawT)); pose.y -= lower * .3; pose.rx -= lower * .75; pose.rz += lower * .25;

    root.position.set(pose.x, pose.y, pose.z); root.rotation.set(pose.rx, pose.ry, pose.rz, 'YXZ'); root.updateMatrix();
    flash.visible = flashT > 0;
    /* mãos: o braço parte de um cotovelo fixo fora da tela e termina na arma */
    v.a.fromArray(info.grip).applyMatrix4(root.matrix);
    if (nadeT > 0) {                                                       // mão direita: atrás (0–.2 s) → solta à frente (.24 s) → desce
      const wx = kf(nadeT, [[0, v.a.x], [.2, .26], [.26, .02], [.42, -.06], [.7, v.a.x]]), wy = kf(nadeT, [[0, v.a.y], [.2, .02], [.26, -.02], [.42, -.34], [.7, v.a.y]]), wz = kf(nadeT, [[0, v.a.z], [.2, -.16], [.26, -.5], [.42, -.42], [.7, v.a.z]]);
      v.a.set(wx, wy, wz);
      if (!nadeMesh) { nadeMesh = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), new THREE.MeshStandardMaterial({ color: 0x3d4a2c, roughness: .6, metalness: .3 })); scene2.add(nadeMesh) }
      nadeMesh.visible = nadeT < .25; nadeMesh.position.copy(v.a).add(v.t.set(0, -.045, -.04));
    } else if (nadeMesh) nadeMesh.visible = false;
    place(armR, v.a, v.b.set(.3, -.46, .06), .295);
    place(armL, v.g.fromArray(hand).applyMatrix4(root.matrix), v.f.set(pistol ? -.22 : -.3, -.47, -.04), .3);
  }
  function place(arm, hand, elbow, len) {
    const dir = v.d.copy(hand).sub(elbow).normalize();
    arm.quaternion.setFromUnitVectors(v.DOWN, dir); arm.position.copy(hand).addScaledVector(dir, -len);
  }
  function render(renderer, env) {
    if (!gun) return;
    scene2.environment = env || null;
    renderer.autoClear = false; renderer.clearDepth(); renderer.render(scene2, cam); renderer.autoClear = true;
  }
  function reset() { aimT = kick = cycle = inspectT = lowerT = sprintT = nadeT = 0; pending = null; lastReload = 0 }
  return { init, resize, set, fire, nade, inspect, update, render, reset, get aim() { return aimT }, get key() { return key }, get scene() { return scene2 }, get camera() { return cam }, get inspecting() { return inspectT > 0 } };
})();
