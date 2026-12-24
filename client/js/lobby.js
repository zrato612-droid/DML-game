/* Lobby com amigos: o grupo aparece de verdade ao lado do seu personagem, cada um com a roupa, o capacete, a máscara e a arma
   que ele tem equipada (o servidor manda o cartão de cada membro e avisa de novo quando alguém troca de visual).
   Nomes e marca de LÍDER ficam em etiquetas HTML presas à cabeça de cada um. Emotes do lobby são enviados ao grupo. */
'use strict';

const LOB = (() => {
  const crew = new Map();             // dml → { ent, key, card }
  let tagBox = null, tagKey = '', slots = [], emoOpen = false;
  const timers = new Map();
  const $l = s => document.querySelector(s);
  const myDml = () => { const p = UI.P(); return p && p.dml };
  const party = () => Soc.st.party;
  const others = () => { const pt = party(), me = myDml(); return pt ? pt.members.filter(m => m.dml !== me) : [] };

  function wpn(card) { const w = card.look && card.look.weapon; return D.WEAPONS[w] ? w : 'ak47' }
  function make(card) {
    const w = wpn(card), ent = { id: 'lob:' + card.dml, x: 6, y: 0, z: -10, yaw: .5, pitch: 0, speed: 0, w, skins: card.skins || {}, dead: false, reload: 0 };
    ent.mesh = createChar(card.look || {}, null); setCharGun(ent, w); scene.add(ent.mesh); ent.mesh.visible = false;
    return ent;
  }
  function drop(dml) { const c = crew.get(dml); if (!c) return; scene.remove(c.ent.mesh); crew.delete(dml); clearTimeout(timers.get(dml)); timers.delete(dml) }
  function clear() { for (const k of [...crew.keys()]) drop(k); tagKey = ''; if (tagBox) tagBox.innerHTML = ''; closeEmotes() }

  /* acompanha o grupo: entra gente → personagem novo; sai → some; trocou skin/roupa/arma → refaz só esse personagem */
  function sync() {
    const list = UI.hasHero() ? others() : [], want = new Set(list.map(m => m.dml));
    for (const k of [...crew.keys()]) if (!want.has(k)) drop(k);
    for (const m of list) {
      const key = JSON.stringify([m.look, m.skins, qIndex()]), c = crew.get(m.dml);
      if (c && c.key === key) { c.card = m; continue }
      if (c) drop(m.dml);
      crew.set(m.dml, { ent: make(m), key, card: m });
    }
  }

  /* posições: eu no meio (ou perto dele), amigos dos lados, em arco leve — todos viram para a câmera */
  function order() {
    const list = others(), n = 1 + list.length, my = n === 1 ? 0 : n >> 1, out = []; let j = 0;
    for (let i = 0; i < n; i++) out.push(i === my ? { me: true } : { card: list[j++] });
    return out;
  }
  const count = () => 1 + (UI.hasHero() ? crew.size : 0);

  /* chamado a cada quadro do lobby, com a câmera já posicionada */
  function frame(hero, dt, cam, on) {
    for (const c of crew.values()) c.ent.mesh.visible = on;
    if (!on || !hero) { if (tagBox) tagBox.classList.add('hide'); if (hero) { hero.x = 6; hero.z = -10 } slots = []; return }
    const slotsNow = order(), n = slotsNow.length, sp = cam.aspect < 1 ? .72 : .9, rx = -cam.dz / cam.l, rz = cam.dx / cam.l, fx = cam.dx / cam.l, fz = cam.dz / cam.l;
    slots = slotsNow.map((s, i) => {
      const x = (i - (n - 1) / 2) * sp, back = Math.abs(x) * .2 + (n > 2 ? .05 : 0), px = 6 + rx * x + fx * back, pz = -10 + rz * x + fz * back;
      const ent = s.me ? hero : (crew.get(s.card.dml) || {}).ent; if (!ent) return null;
      ent.x = px; ent.z = pz; ent.speed = 0; ent.yaw = .5;
      return { ent, card: s.card, me: !!s.me, x, rot: Math.PI + .2 - Math.sign(x) * Math.min(.38, Math.abs(x) * .2) };
    }).filter(Boolean);
    for (const s of slots) if (!s.me) { animChar(s.ent, dt); s.ent.mesh.rotation.y = s.rot }
  }
  /* de frente para a câmera (3/4), com os dos lados virados levemente para o centro */
  const rotOf = ent => { const s = slots.find(q => q.ent === ent); return s ? s.rot : Math.PI + .2 };
  /* etiquetas (nome, avatar, líder): projetadas na tela depois do desenho */
  const v3 = new THREE.Vector3();
  function tags(cam) {
    if (!tagBox) tagBox = $l('#lobTags'); if (!tagBox) return;
    const pt = party();
    if (!pt || pt.members.length < 2 || !slots.length) { tagBox.classList.add('hide'); return }
    const key = slots.map(s => (s.me ? '*' : '') + (s.card ? s.card.dml + s.card.name + (s.card.leader ? 'L' : '') + ((s.card.pf || {}).av || '') : '')).join('|') + '|' + (pt.leader || '') + '|' + (myDml() || '');
    if (key !== tagKey) {
      tagKey = key; const me = myDml(), P = UI.P(), mine = pt.members.find(m => m.dml === me) || { name: UI.myName(), pf: P && P.pf, leader: false };
      tagBox.innerHTML = slots.map((s, i) => { const c = s.me ? mine : s.card, col = (D.NAMECOLORS[c.nameColor] || D.NAMECOLORS.branco).c;
        return `<div class="ltag${c.leader ? ' lead' : ''}${s.me ? ' me' : ''}" data-i="${i}"><span class="avwrap">${Art.avatar(c.pf && c.pf.av, 26)}</span><b style="color:${col}">${esc(c.name)}</b>${c.leader ? '<i class="crown">LÍDER</i>' : ''}<i class="vox hide" data-vox="${esc(c.dml || me || '')}"></i></div>` }).join('');
    }
    tagBox.classList.remove('hide');
    const els = tagBox.children;
    for (let i = 0; i < slots.length && i < els.length; i++) {
      const s = slots[i]; v3.set(s.ent.x, slots.length > 2 && i % 2 ? 2.42 : 2.02, s.ent.z).project(cam);
      const vis = v3.z < 1 && Math.abs(v3.x) < 1.2;
      els[i].style.display = vis ? '' : 'none';
      if (vis) els[i].style.transform = `translate(${((v3.x * .5 + .5) * innerWidth / UIS.z).toFixed(1)}px,${((-v3.y * .5 + .5) * innerHeight / UIS.z).toFixed(1)}px) translate(-50%,-100%)`;   // a tela é ampliada pela escala da interface: divide para cair no ponto certo
    }
  }
  /* quem está falando (voz): acende o ícone da etiqueta */
  function speaking(dml, on) { document.querySelectorAll(`#lobTags [data-vox="${CSS.escape(dml)}"]`).forEach(e => e.classList.toggle('hide', !on)) }

  /* ---------- emotes no lobby ---------- */
  function play(ent, e, dml) {
    if (!ent || !D.EMOTES[e]) return;
    ent.emote = e; const dur = (D.emoteDur(e) + .15) * 1000; clearTimeout(timers.get(dml));
    timers.set(dml, setTimeout(() => { if (ent.emote === e) ent.emote = null }, dur));
  }
  function myEmotes() { return Object.keys(D.EMOTES).filter(k => UI.owns('em:' + k)) }
  function closeEmotes() { emoOpen = false; const p = $l('#mEmoPop'); if (p) p.classList.add('hide') }
  function openEmotes() {
    const p = $l('#mEmoPop'); if (!p) return; const list = myEmotes();
    p.innerHTML = list.length ? list.map(k => { const E = D.EMOTES[k], r = D.RAR[E.rar !== undefined ? E.rar : 0] || D.RAR[0]; return `<button class="emb" data-lemo="${k}" style="--rc:${r.c}"><span class="eico-w">${emoteIcon(k)}</span><b>${esc(E.n)}</b></button>` }).join('') : '<p class="empty">Você ainda não tem emotes.</p>';
    p.classList.remove('hide'); emoOpen = true;
  }
  function sendEmote(e) {
    const hero = slots.find(s => s.me); if (!hero || !UI.owns('em:' + e)) return;
    play(hero.ent, e, 'me'); closeEmotes();
    if (party() && party().members.length > 1) Net.send({ type: 'party_emote', e });
  }
  /* botões de voz do lobby: só aparecem para quem está num grupo (a voz é do grupo) */
  function voiceBtns() {
    const mic = $l('#mMic'), spk = $l('#mSpk'); if (!mic || !spk) return;
    const on = !!(party() && party().members.length > 1), v = VOICE.info();
    mic.classList.toggle('hide', !on); spk.classList.toggle('hide', !on); if (!on) return;
    const k = (v.mic ? 'm1' : 'm0') + (v.spk ? 's1' : 's0');
    if (mic.dataset.k !== k) { mic.dataset.k = k; mic.innerHTML = icon(v.mic ? 'mic' : 'micoff', 'bi') + '<b>' + (v.mic ? 'MIC LIGADO' : 'MIC') + '</b>'; spk.innerHTML = icon(v.spk ? 'spk' : 'spkoff', 'bi') }
    mic.classList.toggle('on', v.mic); mic.classList.toggle('dis', !v.supported); spk.classList.toggle('dis', !v.supported);
    mic.classList.toggle('talk', v.mic && VOICE.speaking(v.me)); spk.classList.toggle('on', v.spk);
    mic.title = v.supported ? 'Microfone do grupo' : v.why; spk.title = v.supported ? 'Som da voz do grupo' : v.why;
  }
  function init() {
    VOICE.on(voiceBtns); Soc.on(w => { if (w === 'party') voiceBtns() });
    document.addEventListener('click', ev => {
      if (UI.view !== 'menu') return;
      if (ev.target.closest('#mMic')) return void VOICE.toggleMic();
      if (ev.target.closest('#mSpk')) return void VOICE.toggleSpeaker();
      const b = ev.target.closest('#mEmote, [data-lemo]');
      if (b) { if (b.id === 'mEmote') return emoOpen ? closeEmotes() : openEmotes(); return sendEmote(b.dataset.lemo) }
      if (emoOpen && !ev.target.closest('#mEmoPop')) closeEmotes();
    });
    Net.on(m => {
      if (m.type !== 'party_emote' || m.dml === myDml() || UI.view !== 'menu') return;
      const c = crew.get(m.dml); if (c) play(c.ent, m.e, m.dml);
    });
    Soc.on(w => { if (w === 'party') { if (UI.view === 'menu' || UI.view === 'login') sync(); if (!party()) clear() } });
  }
  return { sync, frame, rotOf, tags, clear, count, speaking, init, slots: () => slots, crew: () => crew, play, sendEmote };
})();
