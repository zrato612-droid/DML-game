/* Telas: cadastro, lobby, matchmaking, carregamento, resultado, loja, perfil, missões, histórico,
   patentes, configurações, offline e salas privadas. Moedas, itens e pontos vêm sempre do servidor. */
'use strict';

const UI = (() => {
  let view = 'menu', boot = 'offline', hero = null, heroKey = '', queueMode = null, serverMsgHooked = false;
  let shopCat = 'ofertas', shopSel = null, shopBusy = false, preview = null, resume = 0;
  const TIPS = [
    'Atire em rajadas curtas: o recuo volta quando você solta o gatilho.',
    'Mirando pela mira da arma, a dispersão cai muito.',
    'Agachado e parado você acerta mais longe.',
    'No CS, a vida volta sozinha depois de 6 segundos sem levar dano.',
    'O colete protege o tronco; o capacete protege contra tiros na cabeça.',
    'Sem dinheiro para um fuzil? Guarde e compre na rodada seguinte.',
    'Perder rodadas seguidas aumenta o dinheiro de consolação.',
    'Números amarelos são capas; brancos, acertos no corpo.',
    'No radar, inimigos só aparecem quando atiram.',
    'Cada mapa tem pelo menos três rotas entre as bases. Flanqueie.',
    'Bots sempre aparecem marcados como BOT.'
  ];
  const P = () => Net.profile;
  const online = () => boot === 'ok' && !!P();
  const localPrefs = () => LS('loadout', { weapon: OLD('prof', {}).w || 'ak47', name: OLD('prof', {}).name || 'Soldado' });
  const myName = () => (P() && P().name) || localPrefs().name;
  const myEq = () => (P() && P().eq) || { char: 'soldado', uniform: 'padrao', helmet: 'padrao', backpack: 'padrao', skins: {}, avatar: 'mira', nameColor: 'branco', weapon: localPrefs().weapon };
  const owns = id => D.FREE.includes(id) || !!(P() && P().owned.includes(id));
  const myLook = (eq = myEq()) => ({ char: eq.char, uniform: eq.uniform, helmet: eq.helmet, backpack: eq.backpack, avatar: eq.avatar, nameColor: eq.nameColor });
  const myWeapon = () => { const w = myEq().weapon; return D.WEAPONS[w] && owns('w:' + w) ? w : 'ak47' };
  const rankPts = () => (P() ? P().rank.pts : 0);
  const coin = n => `<span class="coin">${icon('coin', 'mini')}${fmt(n)}</span>`;
  const gem = n => `<span class="gem">${icon('gem', 'mini')}${fmt(n)}</span>`;
  const money = (cur, n) => cur === 'gems' ? gem(n) : coin(n);
  const bar = pct => `<span class="pbar"><i style="width:${clamp(pct, 0, 100).toFixed(1)}%"></i></span>`;

  /* ---------- miniaturas 3D (desenhadas uma vez e guardadas) ---------- */
  const thumbs = new Map();
  let studio = null;
  function studioScene() {
    if (studio) return studio;
    const s = new THREE.Scene();
    s.add(new THREE.HemisphereLight(0xe8f0ff, 0x3a3128, 1.05));
    const a = new THREE.DirectionalLight(0xfff1da, 1.2); a.position.set(2, 3, -2); s.add(a);
    const b = new THREE.DirectionalLight(0x8fb0ff, .6); b.position.set(-3, 1, 2); s.add(b);
    return studio = s;
  }
  function snapshotObj(obj, w, h, cam) {
    const s = studioScene(), rt = new THREE.WebGLRenderTarget(w * 2, h * 2), buf = new Uint8Array(w * h * 16);
    rt.texture.encoding = THREE.sRGBEncoding;
    s.add(obj); const oldClear = renderer.getClearColor(new THREE.Color()).clone(), oldA = renderer.getClearAlpha();
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(s, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, w * 2, h * 2, buf); renderer.setRenderTarget(null); renderer.setClearColor(oldClear, oldA); s.remove(obj); rt.dispose();
    const big = canvas(w * 2, h * 2), bx = big.getContext('2d'), img = bx.createImageData(w * 2, h * 2), row = w * 8;
    for (let y = 0; y < h * 2; y++) img.data.set(buf.subarray((h * 2 - 1 - y) * row, (h * 2 - y) * row), y * row);
    bx.putImageData(img, 0, 0);
    const out = canvas(w, h); out.getContext('2d').drawImage(big, 0, 0, w, h); return out.toDataURL();
  }
  function gunShot(k, skin) {
    const g = makeGun(k, skin), box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
    const W = 200, H = 90, half = Math.max(sz.z / 2 * 1.06, sz.y / 2 * 1.15 * W / H);
    const cam = new THREE.OrthographicCamera(-half, half, half * H / W, -half * H / W, .1, 10); cam.position.set(c.x + 3, c.y + .25, c.z - .35); cam.lookAt(c);
    return snapshotObj(g, W, H, cam);
  }
  function thumbGun(k, skin = myEq().skins[k]) {
    const key = 'g|' + k + '|' + (skin || '') + '|' + qIndex(); let url = thumbs.get(key);
    if (!url) thumbs.set(key, url = gunShot(k, skin));
    return `<img class="gthumb" src="${url}" alt="">`;
  }
  function charEntity(look, weapon, emote) {
    const e = { id: 'thumb', x: 0, y: 0, z: 0, yaw: 0, pitch: 0, speed: 0, dead: false, reload: 0, w: weapon, skins: myEq().skins, emote: emote || null };
    e.mesh = createChar(look, null); setCharGun(e, weapon); if (e.mesh.userData.blob) e.mesh.userData.blob.visible = false;
    return e;
  }
  function charShot(look, weapon, opts = {}) {
    const e = charEntity(look, weapon, opts.emote), W = opts.w || 150, H = opts.h || 190;
    for (let i = 0; i < 14; i++) animChar(e, .1);
    e.mesh.rotation.y = opts.yaw ?? .35; e.mesh.userData.blob && (e.mesh.userData.blob.visible = false);
    const cam = new THREE.PerspectiveCamera(30, W / H, .1, 20);
    const [y, d] = opts.bust ? [1.55, 1.9] : [1.02, 4.1]; cam.position.set(0, y + .12, -d); cam.lookAt(0, y, 0);
    return snapshotObj(e.mesh, W, H, cam);
  }
  function thumbItem(it) {
    const eq = myEq();
    if (it.cat === 'armas') return thumbGun(it.ref, null);
    if (it.cat === 'skins') return thumbGun(D.SKINS[it.ref].w, it.ref);
    if (it.cat === 'emotes') return `<span class="glyph">${icon('smile', 'bic')}</span>`;
    if (it.id.startsWith('ej:')) return `<span class="glyph em">${D.EMOJIS[it.ref]}</span>`;
    if (it.id.startsWith('nc:')) return `<span class="glyph" style="color:${D.NAMECOLORS[it.ref].c};font-weight:900">Aa</span>`;
    const field = { personagens: 'char', uniformes: 'uniform', capacetes: 'helmet', mochilas: 'backpack' }[it.cat], look = Object.assign(myLook(eq), { [field]: it.ref });
    const key = 'c|' + JSON.stringify([look.char, look.uniform, look.helmet, look.backpack, it.cat]) + qIndex(); let url = thumbs.get(key);
    if (!url) thumbs.set(key, url = charShot(look, 'm4a1', { bust: it.cat === 'capacetes' || it.cat === 'personagens', yaw: it.cat === 'mochilas' ? Math.PI - .5 : .35, w: 130, h: 150 }));
    return `<img class="cthumb" src="${url}" alt="">`;
  }

  /* ---------- prévia 3D girando (loja e perfil) ---------- */
  function setPreview(spec) {
    if (preview && preview.obj) studioScene().remove(preview.obj);
    preview = null; if (!spec) return;
    if (spec.gun) {
      const g = makeGun(spec.gun, spec.skin), box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).length();
      const wrap = new THREE.Group(); g.position.sub(c); wrap.add(g);
      preview = { obj: wrap, dist: size * 1.25, y: .05, t: 0, gun: true };
    } else {
      const e = charEntity(spec.look, spec.weapon || myWeapon(), spec.emote);
      preview = { obj: e.mesh, ent: e, dist: spec.bust ? 2 : 4.6, y: spec.bust ? 1.55 : 1.0, t: 0, emote: spec.emote };
    }
    studioScene().add(preview.obj);
  }
  function renderPreview(dt) {
    const box = $(view === 'shop' ? '#shopView' : '#profView');
    renderer.setClearColor(0x10151a, 1); renderer.clear();
    if (!preview || !box) return;
    const r = box.getBoundingClientRect(); if (r.width < 20 || r.height < 20) return;
    preview.t += dt;
    if (preview.ent) { const e = preview.ent; if (preview.emote) e.emote = preview.emote; animChar(e, dt); if (e.mesh.userData.blob) e.mesh.userData.blob.visible = false; e.mesh.rotation.y = .35 + Math.sin(preview.t * .5) * (preview.emote ? .5 : 1.6) + (preview.back ? Math.PI : 0) }
    else preview.obj.rotation.y = Math.PI / 2 + Math.sin(preview.t * .6) * 1.25;
    const cam = new THREE.PerspectiveCamera(32, r.width / r.height, .05, 30), fit = r.width / r.height < 1 && preview.gun ? 1 / (r.width / r.height) : 1;
    cam.position.set(0, preview.y + .1, -preview.dist * fit); cam.lookAt(0, preview.y, 0);
    renderer.setScissorTest(true); renderer.setViewport(r.left, innerHeight - r.bottom, r.width, r.height); renderer.setScissor(r.left, innerHeight - r.bottom, r.width, r.height);
    renderer.render(studioScene(), cam);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
  }

  /* ---------- navegação ---------- */
  function show(id) {
    view = id;
    $$('.scr').forEach(s => s.classList.add('hide')); $('#' + id).classList.remove('hide');
    if (id !== 'shop' && id !== 'profile') setPreview(null);
    const r = { menu: lobby, shop: renderShop, profile: renderProfile, missions: renderMissions, history: renderHistory, ranks: renderRanks, settings: syncSettings, offline: renderOffline, rooms: renderRooms }[id];
    if (r) r();
    if (hero) hero.mesh.visible = id !== 'loading';
  }
  function home() {
    Game.clearPodium();
    if (!G.sess) { if (mapId !== 'deposito' && mapId !== 'menu') loadMap3D('deposito'); buildHero() }
    show('menu');
  }
  function buildHero() {
    const look = myLook(), w = myWeapon(), key = JSON.stringify([look, w, myEq().skins[w], qIndex()]);
    if (hero && key === heroKey) return;
    if (hero) scene.remove(hero.mesh);
    heroKey = key;
    hero = { id: 'hero0', x: 6, y: 0, z: -10, yaw: .5, pitch: 0, speed: 0, w, skins: myEq().skins, dead: false, reload: 0 };
    hero.mesh = createChar(look, null); setCharGun(hero, w); scene.add(hero.mesh);
  }

  /* ---------- lobby ---------- */
  function lobby() {
    buildHero();
    const p = P(), eq = myEq(), bar_ = D.rankBar(rankPts()), rank = D.RANKS[bar_.i];
    $('#mAvatar').textContent = D.EMOJIS[eq.avatar] || D.EMOJIS.mira;
    $('#mName').textContent = myName(); $('#mName').style.color = (D.NAMECOLORS[eq.nameColor] || D.NAMECOLORS.branco).c;
    $('#mRankName').textContent = p ? `${rank.n} · ${rankPts()} PR` : 'Sem conta no servidor'; $('#mRankName').style.color = p ? rank.color : '';
    $('#mRankIcon').innerHTML = rankIcon(bar_.i, 38);
    $('#mMoney').textContent = p ? fmt(p.money) : '—'; $('#mGems').textContent = p ? fmt(p.gems) : '—';
    $('#mBar').innerHTML = bar(bar_.pct);
    const owned = D.WK.filter(k => owns('w:' + k)), sel = $('#mWeapon'), w = myWeapon();
    sel.innerHTML = owned.map(k => `<option value="${k}">${D.WEAPONS[k].n}</option>`).join(''); sel.value = w;
    $('#mWeaponImg').innerHTML = thumbGun(w);
    const n = $('#mNotice');
    if (!online()) { n.innerHTML = `${Net.base() ? 'Servidor indisponível no momento.' : 'Este arquivo está sem servidor.'} CS Normal, CS Rank, loja e moedas precisam dele. Offline e salas privadas funcionam. <button class="link" data-act="retry">Tentar de novo</button>`; n.classList.remove('hide') }
    else if (p.cooldown > 0) { n.textContent = `CS Rank liberado em ${Math.ceil(p.cooldown / 60000)} min (abandono recente).`; n.classList.remove('hide') }
    else n.classList.add('hide');
    const claimable = p ? p.missions.filter(m => !m.claimed && m.progress >= m.goal).length : 0;
    $('#mMisBadge').textContent = claimable || ''; $('#mMisBadge').classList.toggle('hide', !claimable);
  }

  /* ---------- conta ---------- */
  async function start() {
    boot = await Net.boot();
    if (boot === 'name' && LS('skipname', false)) boot = 'offline';
    if (boot === 'name') { show('register'); $('#rName').value = localPrefs().name === 'Soldado' ? '' : localPrefs().name; return }
    if (boot === 'ok') hookServer(true);
    home();
  }
  async function doRegister() {
    const name = $('#rName').value.trim(); if (name.length < 2) return toast('Digite um nome com pelo menos 2 letras');
    $('#rGo').disabled = true;
    try { await Net.register(name); boot = 'ok'; hookServer(true); home(); toast('Conta criada. Você começa com $ ' + D.ECON.startMoney) }
    catch (e) { toast(e.message) } finally { $('#rGo').disabled = false }
  }
  async function doLogin(userSel, passSel, btn) {
    const user = $(userSel).value.trim(), pass = $(passSel).value; if (!user || !pass) return toast('Preencha usuário e senha');
    $(btn).disabled = true;
    try { await Net.login(user, pass); boot = 'ok'; thumbs.clear(); heroKey = ''; hookServer(true); home(); toast('Conta carregada') }
    catch (e) { toast(e.message) } finally { $(btn).disabled = false }
  }

  /* ---------- matchmaking ---------- */
  function hookServer(connect) {
    Net.setHandler(onServer);
    if (connect) Net.connect().catch(() => {});
  }
  function onServer(m) {
    const s = G.sess && G.sess.kind === 'server' ? G.sess : null;
    switch (m.type) {
      case 'queue':
        if (m.cancelled) { queueMode = null; return }
        if (!queueMode) return;
        $('#qTime').textContent = `${Math.floor(m.elapsed / 1000)} s`;
        $('#qCount').textContent = m.searching > 1 ? `${m.searching} jogadores procurando` : 'Você é o único na fila agora';
        $('#qHint').textContent = `Procurando jogadores reais. Em até ${Math.round(m.maxWait / 1000)} s as vagas que faltarem são completadas com bots, identificados como BOT.`;
        return;
      case 'found': {
        queueMode = null; clearTimeout(resume);
        if (m.resume) toast('Voltando para a partida em andamento');
        const sess = new ServerSession(m);
        if (s) { s.done = true }
        Game.join(sess); return;
      }
      case 'err':
        if (m.code === 'cooldown') { queueMode = null; home() }
        if (m.code === 'auth') { boot = 'name'; Net.drop(); if (!G.sess) show('register') }
        if (m.code === 'replaced') { boot = 'offline'; Net.drop(); Game.leave(true); home() }
        return toast(m.msg);
      case 'net':
        if (m.state === 'lost') { toast('Conexão perdida. Reconectando…'); return }
        if (m.state === 'back') {
          toast('Reconectado');
          if (queueMode) Net.send({ type: 'queue', mode: queueMode });
          if (s) { clearTimeout(resume); resume = setTimeout(() => { if (G.sess === s) { Game.leave(true); home(); toast('A partida já tinha terminado.') } }, 5000) }
          return;
        }
        boot = 'offline'; if (s || queueMode) { queueMode = null; Game.leave(true); home() } return toast('Não foi possível reconectar ao servidor.');
      case 'left': if (m.rank) toast(`Abandono: ${m.rank.delta} PR`); if (view === 'menu') lobby(); return;
      default:
        if (s) { if (m.type === 's') clearTimeout(resume); s.receive(m) }
    }
  }
  async function queue(mode) {
    if (!online()) { toast('Precisa de conexão com o servidor do jogo'); return }
    queueMode = mode; show('queue'); $('#qTitle').textContent = mode === 'cs' ? 'CS NORMAL' : 'CS RANK'; $('#qTime').textContent = '0 s'; $('#qCount').textContent = 'Conectando…'; $('#qHint').textContent = '';
    try { hookServer(false); await Net.connect(); if (queueMode === mode) Net.send({ type: 'queue', mode }) }
    catch (e) { if (queueMode === mode) { queueMode = null; home(); toast(e.message) } }
  }
  function cancelQueue() { queueMode = null; Net.send({ type: 'cancel' }); home() }

  /* ---------- carregamento ---------- */
  let tipT = 0;
  const modeName = m => ({ cs: 'CS NORMAL', csrank: 'CS RANK', cstrain: 'TREINO CS', ffa: 'CADA UM POR SI', tdm: 'EQUIPE CONTRA EQUIPE', survival: 'SOBREVIVÊNCIA', train: 'TREINAMENTO' }[m] || m);
  const loading = {
    show(info) {
      show('loading'); const map = D.MAPS[info.map];
      $('#ldMode').textContent = modeName(info.mode); $('#ldName').textContent = map.n; $('#ldDesc').textContent = map.d || '';
      $('#ldBar').style.width = '0%'; $('#ldPct').textContent = '0%'; $('#ldStat').textContent = ''; $('#ldPlayers').textContent = '';
      const c = $('#ldPrev'); c.getContext('2d').clearRect(0, 0, c.width, c.height);
      const tip = () => { $('#ldTip').textContent = TIPS[Math.random() * TIPS.length | 0] }; tip(); clearInterval(tipT); tipT = setInterval(() => { if (view !== 'loading') return clearInterval(tipT); tip() }, 5000);
      try { $('#ldSoldier').src = charShot(myLook(), myWeapon(), { w: 300, h: 420, yaw: .5 }) } catch (e) {}
      const list = info.players.filter(p => !p.dummy);
      $('#ldTeams').innerHTML = D.isCS(info.mode) ? [0, 1].map(t => `<div class="t${t}">${list.filter(p => p.team === t).map(p => `<span class="${p.id === info.you ? 'me' : ''}">${esc(p.name)}${p.bot ? '<i class="bt">BOT</i>' : ''}</span>`).join('')}</div>`).join('') : '';
    },
    progress(p, label) { $('#ldBar').style.width = p + '%'; $('#ldPct').textContent = p + '%'; if (label) $('#ldStat').textContent = label },
    preview(info) { try { mapPreview($('#ldPrev'), (info.players.find(p => p.id === info.you) || {}).team || 0) } catch (e) { console.warn(e) } },
    players(pct, ents) { const all = Object.entries(pct); $('#ldPlayers').textContent = all.length > 1 ? all.map(([id, v]) => `${ents.get(id) ? ents.get(id).name : 'Jogador'} ${v}%`).join(' · ') : '' }
  };
  function enterMatch() { view = 'match'; $$('.scr').forEach(s => s.classList.add('hide')); setPreview(null); if (hero) hero.mesh.visible = false; Controls.lock() }

  /* ---------- pausa ---------- */
  function pause(on) {
    if (!G.active) return;
    G.paused = on;
    if (on) {
      Controls.release(); HUD.closePopups(); Controls.unlock();
      $('#pQuit').textContent = G.mode === 'csrank' ? 'Abandonar (perde pontos no CS Rank)' : 'Sair da partida';
      $('#pNote').textContent = G.sess && G.sess.kind === 'local' ? 'Jogo pausado.' : 'A partida continua enquanto este menu está aberto.';
      show('pause');
    } else { view = 'match'; $$('.scr').forEach(s => s.classList.add('hide')); Controls.lock() }
  }
  let quitArm = 0;
  function quit() {
    if (G.mode === 'csrank' && performance.now() - quitArm > 4000) { quitArm = performance.now(); $('#pQuit').textContent = 'Toque de novo para abandonar'; return }
    const room = G.sess && (G.sess.kind === 'host' || G.sess.kind === 'guest');
    Game.leave(); if (room) Rooms.leave(); home();
  }

  /* ---------- resultado ---------- */
  function results(data, info) {
    const res = data.results, you = info.you, me = res.players.find(p => p.id === you) || res.players[0];
    const ffa = res.mode === 'ffa', won = ffa ? res.winner === you : res.winner === me.team, draw = !ffa && res.winner < 0, surv = res.mode === 'survival';
    show('results');
    $('#eTitle').textContent = surv ? 'FIM DA LINHA' : draw ? 'EMPATE' : won ? 'VITÓRIA' : 'DERROTA';
    $('#eTitle').className = won ? 'good' : draw ? '' : 'bad';
    $('#eScore').innerHTML = surv ? `Onda ${res.wave}` : D.isCS(res.mode) || res.mode === 'tdm' ? `<span style="color:${me.team ? 'var(--red)' : 'var(--blue)'}">${res.s[me.team]}</span> x <span style="color:${me.team ? 'var(--blue)' : 'var(--red)'}">${res.s[1 - me.team]}</span>` : '';
    $('#eSub').textContent = `${modeName(res.mode)} · ${D.MAPS[res.map].n}`;
    const row = p => `<tr class="${p.id === you ? 'me' : ''}"><td>${esc(p.name)}${p.bot ? '<i class="bt">BOT</i>' : ''}${p.gone ? '<i class="bt">saiu</i>' : ''}</td><td>${p.k}</td><td>${p.d}</td><td>${p.a}</td><td>${fmt(p.dmg)}</td></tr>`;
    const head = '<tr><th>Jogador</th><th>E</th><th>M</th><th>A</th><th>Dano</th></tr>';
    const sorted = res.players.slice().sort((a, b) => b.k - a.k || b.dmg - a.dmg);
    $('#eTable').innerHTML = ffa || surv ? head + sorted.slice(0, 10).map(row).join('') : head + [me.team, 1 - me.team].map(t => `<tr class="th t${t}"><td colspan="5">${t === me.team ? 'Sua equipe' : 'Adversários'}</td></tr>` + sorted.filter(p => p.team === t).map(row).join('')).join('');
    let h = '';
    const rw = data.reward, rk = data.rank;
    if (rw) {
      h += `<div class="rewards">${coin(rw.money)}${rw.gems ? gem(rw.gems) : ''}${rw.money || rw.gems ? '' : ''}</div>`;
      if (res.rounds < 3) h += '<p class="note">Partida curta demais: sem recompensas.</p>';
      else if (!rw.money) h += `<p class="note">${rw.capped ? 'Limite diário de dinheiro atingido.' : 'Sem recompensa: é preciso participar da partida.'}</p>`;
      else if (rw.capped) h += '<p class="note">Você chegou ao limite diário de dinheiro.</p>';
    } else if (G.mode) h += '<p class="note">Modo sem recompensas: moedas e pontos só em CS Normal e CS Rank.</p>';
    if (rk) {
      const b = D.rankBar(rk.after), a = D.tierOf(rk.before), up = b.i > a, down = b.i < a, R = D.RANKS[b.i], parts = rk.parts;
      h += `<div class="rankres">${rankIcon(b.i, 72)}<div><b style="color:${R.color}">${R.n}</b> <em class="${rk.delta >= 0 ? 'good' : 'bad'}">${rk.delta >= 0 ? '+' : ''}${rk.delta} PR</em>${bar(b.pct)}<small>${b.txt}</small>${up ? '<small class="good">PROMOÇÃO!</small>' : down ? '<small class="bad">Rebaixamento</small>' : ''}</div></div>`;
      if (parts) h += `<p class="note">Base ${parts.base > 0 ? '+' : ''}${parts.base} · desempenho ${parts.perf > 0 ? '+' : ''}${Math.round(parts.perf * 100)}% · força das equipes x${parts.strength}${parts.humans < 4 ? ` · ${parts.humans} adversários reais (vale menos)` : ''}${parts.repeated ? ' · mesmos adversários repetidos' : ''}${parts.sameNet ? ' · adversário na mesma rede' : ''}${parts.afk ? ' · inatividade' : ''}</p>`;
    } else if (res.mode === 'cs') h += '<p class="note">CS Normal não altera sua patente.</p>';
    $('#eRewards').innerHTML = h;
    $('#eOk').onclick = () => {
      Game.clearPodium();
      if (Rooms.current) { loadMap3D('deposito'); buildHero(); return show(Rooms.current.host ? 'room' : 'room') }
      if (res.mode === 'cstrain' || ['ffa', 'tdm', 'survival', 'train'].includes(res.mode)) { home(); return show('offline') }
      home();
    };
    if (online()) Net.refresh().catch(() => {});
  }

  /* ---------- loja ---------- */
  function shopItems() {
    const all = Object.values(D.CATALOG);
    if (shopCat === 'ofertas') return (P() ? P().offers : D.offers(D.dayKey(Date.now()))).map(o => D.CATALOG[o.id]).filter(Boolean);
    if (shopCat === 'cosmeticos') return all.filter(i => i.cat === 'cosmeticos');
    return all.filter(i => i.cat === shopCat);
  }
  const priceOf = it => D.priceOf(it.id, Net.serverNow());
  const equipped = it => {
    const eq = myEq(); if (!owns(it.id)) return false;
    return it.cat === 'armas' ? eq.weapon === it.ref : it.cat === 'skins' ? eq.skins[D.SKINS[it.ref].w] === it.ref : it.cat === 'personagens' ? eq.char === it.ref : it.cat === 'uniformes' ? eq.uniform === it.ref : it.cat === 'capacetes' ? eq.helmet === it.ref : it.cat === 'mochilas' ? eq.backpack === it.ref : it.id.startsWith('ej:') ? eq.avatar === it.ref : it.id.startsWith('nc:') ? eq.nameColor === it.ref : false;
  };
  function renderShop() {
    const p = P();
    $('#shopWallet').innerHTML = p ? coin(p.money) + gem(p.gems) : '<span class="note">Sem servidor: só visualização</span>';
    $('#shopTabs').innerHTML = Object.entries(D.SHOPCATS).map(([k, n]) => `<button class="${k === shopCat ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('');
    const items = shopItems(), grid = $('#shopGrid'), top = grid.scrollTop;
    if (!items.find(i => i.id === shopSel)) shopSel = items[0] && items[0].id;
    grid.innerHTML = items.map(it => {
      const price = priceOf(it), own = owns(it.id);
      return `<button class="card${it.id === shopSel ? ' sel' : ''}" data-item="${it.id}">${thumbItem(it)}<b>${esc(it.n)}</b><small>${own ? equipped(it) ? '<span class="good">Em uso</span>' : 'Seu' : price ? (price.off ? `<s>${fmt(price.base)}</s> ` : '') + money(price.cur, price.price) : ''}</small>${price && price.off && !own ? `<i class="off">-${price.off}%</i>` : ''}</button>`;
    }).join('') || '<p class="note">Nada aqui hoje.</p>';
    grid.scrollTop = top;
    selectItem(shopSel);
  }
  function selectItem(id) {
    shopSel = id; const it = D.CATALOG[id]; if (!it) { $('#shopInfo').innerHTML = ''; return setPreview(null) }
    $$('#shopGrid .card').forEach(c => c.classList.toggle('sel', c.dataset.item === id));
    const price = priceOf(it), own = owns(it.id), eq = myEq(), p = P();
    let desc = '', spec = null;
    if (it.cat === 'armas') { const W = D.WEAPONS[it.ref]; spec = { gun: it.ref, skin: eq.skins[it.ref] }; desc = `${D.CATS[W.cat]} · dano ${W.d}${W.pel > 1 ? ' × ' + W.pel : ''} · ${W.mag} balas · recarga ${W.rel}s<br>Para os modos offline e salas. No CS, compre na própria rodada.` }
    else if (it.cat === 'skins') { spec = { gun: D.SKINS[it.ref].w, skin: it.ref }; desc = 'Visual da arma em todas as partidas, inclusive CS.' }
    else if (it.cat === 'emotes') { spec = { look: myLook(), emote: it.ref }; desc = 'Animação do personagem, usada pela roda de reações.' }
    else if (it.id.startsWith('ej:')) { desc = 'Reação rápida na partida e avatar do perfil.' }
    else if (it.id.startsWith('nc:')) { desc = `Cor do seu nome: <b style="color:${D.NAMECOLORS[it.ref].c}">${esc(myName())}</b>` }
    else { const field = { personagens: 'char', uniformes: 'uniform', capacetes: 'helmet', mochilas: 'backpack' }[it.cat]; spec = { look: Object.assign(myLook(), { [field]: it.ref }), bust: it.cat === 'capacetes' }; desc = it.cat === 'uniformes' ? 'Nos modos em equipe, mistura-se à cor do time.' : 'Somente aparência.' }
    setPreview(spec); if (preview && it.cat === 'mochilas') preview.back = true;
    $('#shopView').innerHTML = spec ? '' : `<span class="bigglyph">${it.id.startsWith('ej:') ? D.EMOJIS[it.ref] : 'Aa'}</span>`;
    const have = p ? (price && price.cur === 'gems' ? p.gems : p.money) : 0;
    let btn;
    if (own) btn = it.cat === 'emotes' ? '<button disabled>Liberado</button>' : equipped(it) ? (it.cat === 'skins' ? '<button data-act="unskin">Usar padrão</button>' : '<button disabled>Em uso</button>') : '<button class="pri" data-act="equip">Usar</button>';
    else btn = `<button class="pri" data-act="buy" ${!online() || shopBusy || have < price.price ? 'disabled' : ''}>${!online() ? 'Precisa do servidor' : have < price.price ? (price.cur === 'gems' ? 'Sem gemas' : 'Sem dinheiro') : 'Comprar'}</button>`;
    let extra = '';
    if (it.cat === 'skins' || it.cat === 'armas') {
      const w = it.cat === 'skins' ? D.SKINS[it.ref].w : it.ref, kills = p ? p.stats.kills : 0;
      extra = `<div class="kills"><small>Skins por abates (${kills} em partidas CS):</small>${Object.entries(D.KILLSKINS).map(([k, s]) => `<button data-kill="kill:${k}:${w}" class="${eq.skins[w] === 'kill:' + k ? 'on' : ''}" ${kills < s.kills ? 'disabled' : ''}>${s.n} ${kills < s.kills ? `(${s.kills})` : ''}</button>`).join('')}</div>`;
    }
    $('#shopInfo').innerHTML = `<h3>${esc(it.n)}</h3><p class="note">${desc}</p><div class="buyline">${own ? '<b class="good">Você tem este item</b>' : price ? `<b>${money(price.cur, price.price)}</b>${price.off ? ` <s>${fmt(price.base)}</s>` : ''}` : ''}${btn}</div>${extra}`;
  }
  let armed = null;
  async function shopAction(act, killId) {
    const it = D.CATALOG[shopSel]; if (!it || shopBusy) return;
    if (!online()) return toast('Precisa de conexão com o servidor');
    if (act === 'buy') {
      const price = priceOf(it);
      if (!armed || armed.id !== it.id || performance.now() - armed.t > 3500) { armed = { id: it.id, t: performance.now() }; const b = $('#shopInfo [data-act="buy"]'); if (b) b.textContent = `Confirmar: ${fmt(price.price)} ${price.cur === 'gems' ? 'gemas' : '$'}`; return }
      armed = null;
    }
    shopBusy = true;
    try {
      if (act === 'buy') { await Net.buy(it.id); SFX.run('buy'); if (it.cat !== 'emotes' && it.cat !== 'armas') await Net.equip(it.id); toast('Comprado: ' + it.n) }
      else if (act === 'equip') await Net.equip(it.id);
      else if (act === 'unskin') await Net.equip('default:' + D.SKINS[it.ref].w);
      else if (act === 'kill') await Net.equip(killId);
      heroKey = '';
    } catch (e) { toast(e.message) }
    finally { shopBusy = false; if (view === 'shop') renderShop() }
  }

  /* ---------- perfil ---------- */
  function renderProfile() {
    const p = P(), eq = myEq(), b = D.rankBar(rankPts()), s = p ? p.stats : null;
    $('#pfName').value = myName();
    $('#pfRank').innerHTML = `${rankIcon(b.i, 84)}<div><b style="color:${D.RANKS[b.i].color}">${D.RANKS[b.i].n}</b>${bar(b.pct)}<small>${b.txt}</small></div>`;
    $('#pfAvatar').innerHTML = Object.entries(D.EMOJIS).filter(([k]) => owns('ej:' + k)).map(([k, e]) => `<button class="${eq.avatar === k ? 'on' : ''}" data-av="${k}">${e}</button>`).join('');
    $('#pfColor').innerHTML = Object.entries(D.NAMECOLORS).filter(([k]) => owns('nc:' + k)).map(([k, c]) => `<button class="${eq.nameColor === k ? 'on' : ''}" data-nc="${k}" style="background:${c.c}" aria-label="${c.n}"></button>`).join('');
    $('#pfStats').innerHTML = s ? [['Partidas CS', s.matches], ['Vitórias', s.wins], ['Eliminações', s.kills], ['Mortes', s.deaths], ['Assistências', s.assists], ['Dano', fmt(s.damage)], ['Capas', s.hs], ['CS Normal', `${p.normal.w}V ${p.normal.l}D`], ['CS Rank', `${p.rank.w}V ${p.rank.l}D`]].map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('') : '<p class="note">As estatísticas aparecem quando houver conta no servidor.</p>';
    $('#pfAcc').classList.toggle('hide', !online());
    if (online()) $('#pfAccInfo').textContent = p.user ? `Conta protegida: ${p.user}. Use este usuário e senha para entrar em outro aparelho.` : 'Crie usuário e senha para não perder o progresso se limpar o navegador ou trocar de celular.';
    setPreview({ look: myLook(), weapon: myWeapon() });
  }
  async function profileSave(what, value) {
    if (what === 'name') {
      const n = $('#pfName').value.trim(); if (n.length < 2) return toast('Nome muito curto');
      SV('loadout', Object.assign(localPrefs(), { name: n.slice(0, 14) }));
      if (online()) { try { await Net.setName(n) } catch (e) { return toast(e.message) } }
      toast('Nome salvo');
    } else if (what === 'equip') { if (!online()) return toast('Precisa do servidor'); try { await Net.equip(value); heroKey = '' } catch (e) { return toast(e.message) } }
    else if (what === 'account') {
      try { await Net.setAccount($('#pfUser').value, $('#pfPass').value); $('#pfPass').value = ''; toast('Conta protegida com usuário e senha') } catch (e) { return toast(e.message) }
    }
    if (view === 'profile') renderProfile();
  }

  /* ---------- missões, histórico, patentes ---------- */
  function renderMissions() {
    const p = P();
    if (!p) return $('#msList').innerHTML = '<p class="note">As missões precisam do servidor.</p>';
    const kind = { daily: 'Diária', weekly: 'Semanal', event: 'Evento' };
    $('#msList').innerHTML = p.missions.map(m => `<div class="mission ${m.kind}"><div><small>${kind[m.kind]}</small><b>${esc(m.n)}</b>${bar(m.progress / m.goal * 100)}<small>${fmt(m.progress)} / ${fmt(m.goal)}</small></div><div class="rw">${m.money ? coin(m.money) : ''}${m.gems ? gem(m.gems) : ''}<button data-claim="${m.key}" class="${!m.claimed && m.progress >= m.goal ? 'pri' : ''}" ${m.claimed || m.progress < m.goal ? 'disabled' : ''}>${m.claimed ? 'Recebida' : 'Receber'}</button></div></div>`).join('');
    $('#msNote').textContent = `Contam só partidas CS Normal e CS Rank. Dinheiro de partidas hoje: até mais ${fmt(p.dailyLeft)}.`;
  }
  async function claim(key) { try { const r = await Net.claim(key); SFX.run('buy'); toast(`Recebido: ${r.money ? '$ ' + r.money : ''}${r.gems ? r.gems + ' gemas' : ''}`) } catch (e) { toast(e.message) } if (view === 'missions') renderMissions() }
  function renderHistory() {
    const p = P(), list = p ? p.history : [];
    $('#hsList').innerHTML = list.length ? list.map(h => {
      const when = new Date(h.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      if (h.res === 'abandono') return `<li class="bad"><b>Abandono</b><span>CS Rank · ${when}</span><em>${h.rank} PR</em></li>`;
      const t = h.team || 0;
      return `<li class="${h.res === 'w' ? 'good' : h.res === 'l' ? 'bad' : ''}"><b>${h.res === 'w' ? 'Vitória' : h.res === 'l' ? 'Derrota' : 'Empate'} ${h.s[t]}x${h.s[1 - t]}</b><span>${h.mode === 'csrank' ? 'CS Rank' : 'CS Normal'} · ${D.MAPS[h.map] ? D.MAPS[h.map].n : ''} · ${when}<br>${h.k}/${h.d}/${h.a} · ${fmt(h.dmg)} de dano</span><em>${h.money ? coin(h.money) : ''}${h.gems ? gem(h.gems) : ''}${h.rank !== null ? ` ${h.rank >= 0 ? '+' : ''}${h.rank} PR` : ''}</em></li>`;
    }).join('') : `<li><span>${p ? 'Nenhuma partida CS ainda.' : 'O histórico precisa do servidor.'}</span></li>`;
  }
  function renderRanks() {
    const b = D.rankBar(rankPts()), p = P();
    $('#rkNow').innerHTML = `${rankIcon(b.i, 96)}<div><b style="color:${D.RANKS[b.i].color}">${D.RANKS[b.i].n}</b>${bar(b.pct)}<small>${b.txt}</small>${p ? `<small>${p.rank.w} vitórias · ${p.rank.l} derrotas · ${p.rank.d} empates · recorde ${p.rank.best} PR</small>` : ''}</div>`;
    $('#rkList').innerHTML = D.RANKS.map((r, i) => `<li class="${i === b.i ? 'on' : ''}">${rankIcon(i, 40)}<b style="color:${r.color}">${r.n}</b><span>${fmt(r.min)} PR</span><small>+${r.gain} / −${r.loss}${D.RANKGEMS[i] ? ` · ${D.RANKGEMS[i]} gemas ao chegar` : ''}</small></li>`).join('');
  }

  /* ---------- configurações ---------- */
  function syncSettings() {
    $('#sQ').value = String(S.q); $('#sFps').value = S.fps; $('#sSens').value = S.sens; $('#sAim').value = S.aim; $('#sMus').value = S.mus; $('#sSfx').value = S.sfx; $('#sInv').checked = S.inv; $('#sFp').checked = S.fp; $('#sSrv').value = S.srv;
    $('#sSrv').placeholder = /^https?:$/.test(location.protocol) ? location.origin : 'https://seu-servidor.com';
    $('#sQNow').textContent = S.q === 'auto' ? `(automático: ${Q().n})` : '';
    $('#sInfo').textContent = `DML: CROSSFIRE · ${online() ? 'conectado' + (Net.latency ? ` · ${Net.latency} ms` : '') : 'sem servidor'}`;
  }
  function applyQuality() {
    MAIN.applyQuality(); thumbs.clear(); heroKey = ''; if (hero) { scene.remove(hero.mesh); hero = null }
    if (!G.active) { loadMap3D('deposito', true); if (view === 'menu') buildHero() }
    if (view === 'settings') syncSettings();
  }
  const settingsBack = () => G.active ? show('pause') : home();
  function afterEditor() { show('settings') }

  /* ---------- offline ---------- */
  function renderOffline() {
    const mode = $('#offMode').value, cs = mode === 'cstrain', sel = $('#offMap'), cur = sel.value;
    const maps = cs ? D.CS_MAPS : D.FREE_MAPS;
    sel.innerHTML = '<option value="random">Aleatório</option>' + maps.map(k => `<option value="${k}">${D.MAPS[k].n}</option>`).join('');
    if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
    $('#offBotsRow').classList.toggle('hide', mode !== 'ffa' && mode !== 'tdm');
    $('#offLimitRow').classList.toggle('hide', mode !== 'ffa' && mode !== 'tdm');
    $('#offNote').textContent = cs ? 'CS 4 contra 4 com 7 bots, para conhecer mapas e economia. Não dá moedas nem pontos.' : mode === 'train' ? 'Alvos parados e todas as armas liberadas.' : 'Não dá moedas nem pontos.';
  }
  const meSetup = () => { const eq = myEq(); return { name: myName(), look: myLook(eq), skins: eq.skins, weapon: myWeapon(), owned: D.WK.filter(k => owns('w:' + k)), emotes: Object.keys(D.EMOTES).filter(k => owns('em:' + k)), emojis: Object.keys(D.EMOJIS).filter(k => owns('ej:' + k)), rankPts: rankPts() } };
  function botSetup(i, team) {
    const chars = ['soldado', 'ranger', 'recruta', 'veterano'], helm = ['padrao', 'leve', 'padrao', 'balistico'], kit = ['ak47', 'm4a1', 'mp40', 'ump', 'famas', 'thompson', 'xm8', 'scar'];
    return { id: 'b' + i, name: D.BOT_NAMES[i % D.BOT_NAMES.length], team, weapon: kit[Math.random() * kit.length | 0], look: { char: chars[i % 4], helmet: helm[i % 4], uniform: ['padrao', 'floresta', 'urbano', 'digital'][i % 4] } };
  }
  function startOffline() {
    const mode = $('#offMode').value, diff = [.15, .45, .72, .92][+$('#offDiff').value], n = clamp(+$('#offBots').value || 5, 1, 11), limit = clamp(+$('#offLimit').value || 15, 3, 100);
    let map = $('#offMap').value; const pool = mode === 'cstrain' ? D.CS_MAPS : D.FREE_MAPS; if (map === 'random') map = pool[Math.random() * pool.length | 0];
    const me = meSetup(), bots = [];
    if (mode === 'train') me.owned = D.WK.slice();
    if (mode === 'ffa') for (let i = 0; i < n; i++) bots.push(botSetup(i, 0));
    if (mode === 'tdm') for (let i = 0; i < n; i++) bots.push(botSetup(i, 1));
    if (mode === 'cstrain') for (let i = 0; i < 7; i++) bots.push(botSetup(i, i < 3 ? 0 : 1));
    Game.join(new LocalSession({ mode, map, limit, skill: diff, me, bots }));
  }

  /* ---------- salas privadas ---------- */
  function renderRooms() {
    const mode = $('#rmMode').value, cs = mode === 'cs', sel = $('#rmMap'), cur = sel.value;
    sel.innerHTML = '<option value="random">Aleatório</option>' + (cs ? D.CS_MAPS : D.FREE_MAPS).map(k => `<option value="${k}">${D.MAPS[k].n}</option>`).join('');
    if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
    $('#rmLimitRow').classList.toggle('hide', cs || mode === 'duel');
    $('#rmFriendlyRow').classList.toggle('hide', !cs);
  }
  async function createRoom() {
    const b = $('#rmCreate'); b.disabled = true; $('#rmErr').textContent = 'Criando sala…';
    try {
      await Rooms.create({ mode: $('#rmMode').value, map: $('#rmMap').value, limit: clamp(+$('#rmLimit').value || 20, 3, 100), bots: $('#rmBots').checked, friendly: $('#rmFriendly').checked }, meSetup(), renderRoom);
      $('#rmErr').textContent = ''; show('room'); Rooms.push();
    } catch (e) { $('#rmErr').textContent = e.message } finally { b.disabled = false }
  }
  async function joinRoom() {
    const b = $('#rmJoin'); b.disabled = true; $('#rmErr').textContent = 'Procurando sala…';
    try {
      await Rooms.join($('#rmCode').value, meSetup(), (v, you) => { renderRoom(v, you); if (view === 'rooms') show('room') }, sess => Game.join(sess), why => { Game.leave(true); home(); toast(why) });
      $('#rmErr').textContent = '';
    } catch (e) { $('#rmErr').textContent = e.message } finally { b.disabled = false }
  }
  let roomView = null, roomYou = null;
  function renderRoom(v, you) {
    roomView = v; roomYou = you;
    const host = Rooms.current && Rooms.current.host, cs = v.cfg.mode === 'cs', teams = cs || v.cfg.mode === 'tdm';
    $('#roomCode').textContent = v.code;
    $('#roomInfo').textContent = `${Rooms.MODES[v.cfg.mode]} · ${v.cfg.map === 'random' ? 'mapa aleatório' : D.MAPS[v.cfg.map].n}${v.cfg.bots ? ' · vagas com bots' : ''}${v.cfg.friendly ? ' · amistoso (menos de 8)' : ''}`;
    const item = p => `<li class="${p.pid === you ? 'me' : ''}${p.off ? ' off' : ''}">${p.host ? icon('star', 'mini') : ''}${esc(p.name)}${p.pid === you ? ' (você)' : ''}${p.off ? ' · desconectado' : ''}</li>`;
    $('#roomList').innerHTML = teams ? [0, 1].map(t => `<div class="t${t}"><h4>${t ? 'Vermelha' : 'Azul'}</h4><ul>${v.players.filter(p => p.team === t).map(item).join('')}</ul></div>`).join('') : `<div><ul>${v.players.map(item).join('')}</ul></div>`;
    $('#roomSwap').classList.toggle('hide', !teams);
    $('#roomStart').classList.toggle('hide', !host);
    $('#roomWait').textContent = v.playing ? 'Partida em andamento.' : host ? (cs && !v.cfg.bots && !v.cfg.friendly ? 'CS precisa de 4 jogadores em cada equipe (ou ative bots/amistoso).' : '') : 'Aguardando o dono da sala iniciar.';
  }
  function startRoom() {
    const sess = Rooms.start(); if (!sess) return toast(roomView && roomView.cfg.mode === 'cs' ? 'Complete as equipes, ative os bots ou o amistoso' : 'São necessários pelo menos 2 jogadores');
    sess.start(); Game.join(sess);
  }

  /* ---------- ligações ---------- */
  function init() {
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-go],[data-act],[data-tab],[data-item],[data-kill],[data-av],[data-nc],[data-claim]'); if (!b) return;
      SFX.init(); SFX.run('ui');
      const d = b.dataset;
      if (d.go) return d.go === 'menu' ? home() : d.go === 'back-settings' ? settingsBack() : show(d.go);
      if (d.tab) { shopCat = d.tab; $('#shopGrid').scrollTop = 0; return renderShop() }
      if (d.item) return selectItem(d.item);
      if (d.kill) return shopAction('kill', d.kill);
      if (d.av) return profileSave('equip', 'ej:' + d.av);
      if (d.nc) return profileSave('equip', 'nc:' + d.nc);
      if (d.claim) return claim(d.claim);
      if (d.act === 'retry') return start();
      if (['buy', 'equip', 'unskin'].includes(d.act)) return shopAction(d.act);
    });
    $('#mCs').onclick = () => { SFX.init(); queue('cs') }; $('#mRank').onclick = () => { SFX.init(); queue('csrank') }; $('#qCancel').onclick = cancelQueue;
    $('#mProfile').onclick = () => { SFX.init(); show('profile') };
    $('#mWeapon').onchange = async e => {
      const w = e.target.value; SV('loadout', Object.assign(localPrefs(), { weapon: w }));
      if (online()) { try { await Net.equip('w:' + w) } catch (x) { toast(x.message) } }
      lobby();
    };
    $('#rGo').onclick = doRegister; $('#rName').onkeydown = e => { if (e.key === 'Enter') doRegister() };
    $('#rLogin').onclick = () => doLogin('#rUser', '#rPass', '#rLogin');
    $('#rSkip').onclick = () => { SV('skipname', true); boot = 'offline'; home() };
    $('#pfSave').onclick = () => profileSave('name'); $('#pfProtect').onclick = () => profileSave('account'); $('#pfLoginGo').onclick = () => doLogin('#pfUser', '#pfPass', '#pfLoginGo');
    $('#offMode').onchange = renderOffline; $('#offGo').onclick = () => { SFX.init(); startOffline() };
    $('#rmMode').onchange = renderRooms; $('#rmCreate').onclick = () => { SFX.init(); createRoom() }; $('#rmJoin').onclick = () => { SFX.init(); joinRoom() };
    $('#roomSwap').onclick = () => { const me = roomView && roomView.players.find(p => p.pid === roomYou); if (me) Rooms.team(1 - me.team) };
    $('#roomStart').onclick = startRoom; $('#roomLeave').onclick = () => { Rooms.leave(); show('rooms') };
    $('#pauseBtn').onclick = () => pause(true); $('#pResume').onclick = () => pause(false); $('#pQuit').onclick = quit;
    const num = { sSens: 'sens', sAim: 'aim', sMus: 'mus', sSfx: 'sfx', sFps: 'fps' };
    for (const [id, k] of Object.entries(num)) $('#' + id).oninput = e => { S[k] = +e.target.value; saveSet() };
    $('#sQ').onchange = e => { S.q = e.target.value === 'auto' ? 'auto' : +e.target.value; saveSet(); applyQuality() };
    $('#sInv').onchange = e => { S.inv = e.target.checked; saveSet() }; $('#sFp').onchange = e => { S.fp = e.target.checked; saveSet() };
    $('#sSrv').onchange = e => { S.srv = e.target.value.trim(); saveSet(); Net.drop(); SV('skipname', false); start() };
    $('#sHud').onclick = () => Controls.openEditor();
    $('#sFull').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}) };
    $$('[data-icon]').forEach(b => b.insertAdjacentHTML('afterbegin', icon(b.dataset.icon, b.classList.contains('hbtn') || b.classList.contains('ico') || b.classList.contains('nb') ? 'ic' : 'bi')));
    $('#specPrev').onclick = () => Game.spectate(-1); $('#specNext').onclick = () => Game.spectate(1);
  }

  /* desenho quando não há partida */
  function frame(dt, now) {
    if (view === 'shop' || view === 'profile') return renderPreview(dt);
    if (G.podium) return Game.renderPodium(dt);
    if (view === 'loading') return;
    if (hero) {
      const a = .7 + Math.sin(now / 4200) * .3, aspect = innerWidth / innerHeight;
      animChar(hero, dt); hero.mesh.rotation.y = .5;
      camera.fov = 55; camera.updateProjectionMatrix();
      const d = aspect < 1 ? 5.6 : 4, px = 6 + Math.sin(a) * d, pz = -10 + Math.cos(a) * d, dx = 6 - px, dz = -10 - pz, l = Math.hypot(dx, dz);
      camera.position.set(px, aspect < 1 ? 1.5 : 1.45, pz);
      /* o soldado fica no vão livre entre os menus (o painel da esquerda e a arma à direita) */
      const L = $('.mleft'), Rr = $('.wcard'); let cx = innerWidth / 2;
      if (aspect >= 1 && L && view === 'menu') { const l = L.getBoundingClientRect().right, rt = Rr ? Rr.getBoundingClientRect() : null, r = rt && rt.top < innerHeight * .9 ? rt.left : innerWidth; cx = (l + r) / 2 }
      camera.setViewOffset(innerWidth, innerHeight, innerWidth / 2 - cx, 0, innerWidth, innerHeight);
      /* deitado: soldado no meio, entre os menus; em pé: acima deles */
      if (aspect < 1) camera.lookAt(6, .55, -10); else camera.lookAt(6 - dz / l * .12, 1.12, -10 + dx / l * .12);
      syncSky(camera); renderer.render(scene, camera); camera.clearViewOffset();
    }
  }

  return { init, start, show, home, loading, enterMatch, pause, results, afterEditor, thumbGun, frame, queue, hasHero: () => !!hero, get view() { return view } };
})();
