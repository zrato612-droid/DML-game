/* Telas: cadastro, lobby, matchmaking, carregamento, resultado, loja, perfil, missões, histórico,
   patentes, configurações, offline e salas privadas. Moedas, itens e pontos vêm sempre do servidor. */
'use strict';

const UI = (() => {
  let view = 'menu', boot = 'offline', hero = null, heroKey = '', queueMode = null, serverMsgHooked = false;
  let shopCat = 'ofertas', shopSel = null, shopBusy = false, preview = null, resume = 0, shopMode = 'loja';
  const REG = {}, reg = (id, fn) => { REG[id] = fn };
  /* o que está escolhido no lobby (modo e tamanho do grupo) fica guardado neste aparelho */
  const SEL = Object.assign({ mode: 'cs', size: 1 }, LS('lobbysel', {}));
  const MODES = {
    cs: { n: 'CS NORMAL', cat: 'casual', tag: 'SQUAD CONTRA SQUAD · 4V4', sub: '4 contra 4 · rounds rápidos', d: 'Disputa intensa em rounds rápidos. Compre armas e domine o mapa.', icon: 'versus', net: true },
    csrank: { n: 'CS RANK', cat: 'ranked', tag: 'MODO RANQUEADO', sub: 'Suba de patente', d: 'Suba de patente e prove sua habilidade competitiva.', icon: 'medal', net: true },
    offline: { n: 'JOGAR OFFLINE', cat: 'treino', tag: 'PRÁTICA CONTRA BOTS', sub: 'Sem internet', d: 'Treine suas táticas sem conexão com a internet.', icon: 'bot' },
    train: { n: 'TREINAMENTO', cat: 'treino', tag: 'ALVOS · LIVRE', sub: 'Alvos parados e todas as armas', d: 'Ajuste sua mira, teste armas e melhore sua movimentação.', icon: 'target' },
    room: { n: 'SALA PERSONALIZADA', cat: 'casual', tag: 'CRIE SUA SALA', sub: 'Jogue com amigos', d: 'Jogue com amigos ou organize suas próprias partidas.', icon: 'users' }
  };
  /* modos anunciados que ainda NÃO existem: aparecem na tela de modos, mas não dá para selecionar nem entrar */
  const SOON = { br: { n: 'BATTLE ROYALE', cat: 'casual', tag: 'EM BREVE', sub: 'Em breve', d: 'Salte de paraquedas, saqueie e seja o último de pé. Em desenvolvimento: ainda não dá para jogar.', icon: 'lock', soon: true } };
  if (!MODES[SEL.mode]) SEL.mode = 'cs';
  const setSel = (o) => { Object.assign(SEL, o); SV('lobbysel', SEL) };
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
  const myLook = (eq = myEq()) => D.lookOf(eq);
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
    if (opts.emote) { const n = Math.max(2, Math.round((opts.t ?? 1.4) / .05)); animChar(e, .05); e.mesh.userData.a.em = 1; for (let i = 1; i < n; i++) animChar(e, .05) }
    else for (let i = 0; i < 14; i++) animChar(e, .1);
    e.mesh.rotation.y = opts.yaw ?? .35; e.mesh.userData.blob && (e.mesh.userData.blob.visible = false);
    const cam = new THREE.PerspectiveCamera(30, W / H, .1, 20);
    const [y, d] = opts.bust ? [1.55, 1.9] : [1.02, 4.1]; cam.position.set(0, y + .12, -d); cam.lookAt(0, y, 0);
    return snapshotObj(e.mesh, W, H, cam);
  }
  function thumbItem(it) {
    const eq = myEq();
    if (it.cat === 'armas') return thumbGun(it.ref, null);
    if (it.cat === 'skins') return thumbGun(D.SKINS[it.ref].w, it.ref);
    if (it.cat === 'avatares') return `<span class="avth">${Art.avatar(it.ref, 64)}</span>`;
    if (it.cat === 'banners') return `<span class="bnth" style="background:${Art.banner(it.ref)}"></span>`;
    if (it.cat === 'emotes') return `<span class="glyph eic">${emoteIcon(it.ref)}</span>`;
    if (it.id.startsWith('ej:')) return `<span class="glyph em">${D.EMOJIS[it.ref]}</span>`;
    if (it.id.startsWith('nc:')) return `<span class="glyph" style="color:${D.NAMECOLORS[it.ref].c};font-weight:900">Aa</span>`;
    const field = LOOKF[it.cat], look = Object.assign(myLook(eq), { [field]: it.ref });
    const key = 'c|' + JSON.stringify([look.char, look.uniform, look.helmet, look.backpack, look.mask, look.acc, it.cat]) + qIndex(); let url = thumbs.get(key);
    if (!url) thumbs.set(key, url = charShot(look, 'm4a1', { bust: it.cat === 'capacetes' || it.cat === 'mascaras' || it.cat === 'acessorios' && it.ref !== 'capa', yaw: it.cat === 'mochilas' || it.ref === 'capa' ? Math.PI - .5 : .35, w: 130, h: 150 }));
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
    const box = $(view === 'shop' ? '#shopView' : view === 'incubator' ? '#icView' : '#profView');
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
  const SHOPCATS = { loja: ['ofertas', 'armas', 'skins', 'personagens', 'uniformes', 'capacetes', 'mascaras', 'mochilas', 'acessorios', 'emotes', 'avatares', 'banners', 'cosmeticos'], estilo: ['personagens', 'uniformes', 'capacetes', 'mascaras', 'mochilas', 'acessorios', 'emotes', 'avatares', 'banners', 'cosmeticos'], armas: ['armas', 'skins'] };
  const LOOKF = { personagens: 'char', uniformes: 'uniform', capacetes: 'helmet', mochilas: 'backpack', mascaras: 'mask', acessorios: 'acc' };
  const NONE = { uniformes: 'un:padrao', capacetes: 'hm:padrao', mochilas: 'bp:padrao', mascaras: 'mk:nenhuma', acessorios: 'ac:nenhum' };   // "retirar" = voltar ao padrão
  let skinFilter = 'todas';
  const walletHtml = () => { const p = P(); return (p ? `<span class="wal" title="Ouro">${icon('coin', 'mini')}${fmt(p.money)}</span><span class="wal" title="Diamantes">${icon('gem', 'mini')}${fmt(p.gems)}</span>` : '<span class="wal">OFFLINE</span>') + `<button class="gear" data-go="settings" aria-label="Configurações">${icon('gear', 'bi')}</button>` };
  const fillWallets = () => { const h = walletHtml(); $$('[data-wallet]').forEach(e => { e.innerHTML = h }) };
  function show(id) {
    if (id === 'style' || id === 'weapons') { shopMode = id === 'style' ? 'estilo' : 'armas'; id = 'shop' }
    else if (id === 'shop') shopMode = 'loja';
    if (id === 'shop') { const cats = SHOPCATS[shopMode]; if (!cats.includes(shopCat)) shopCat = cats[0] }
    view = id;
    $$('.scr').forEach(s => s.classList.add('hide')); $('#' + id).classList.remove('hide');
    if (id !== 'shop' && id !== 'profile' && id !== 'incubator') setPreview(null);
    const r = REG[id] || { menu: lobby, shop: renderShop, missions: renderMissions, history: renderHistory, ranks: renderRanks, offline: renderOffline, rooms: renderRooms }[id];
    fillWallets();
    if (r) r();
    if (hero) hero.mesh.visible = id !== 'loading';
    if (typeof SCR !== 'undefined') SCR.shown(id);
  }
  function home() {
    Game.clearPodium();
    if (!G.sess) { if (mapId !== 'deposito' && mapId !== 'menu') loadMap3D('deposito'); buildHero() }
    show('menu');
  }
  /* ao voltar ao lobby depois de uma partida: solta modelos de armas e personagens usados e o mapa da partida (só o necessário para o lobby fica na memória) */
  function trimMemory() {
    if (!G.trim || G.active || G.loading || G.sess) return; G.trim = false;
    LOB.clear(); clearCharCache(); clearGunCache(); VM.reset(); thumbs.clear(); heroKey = ''; if (hero) { scene.remove(hero.mesh); hero = null }
    if (mapId !== 'deposito' && mapId !== 'menu') loadMap3D('deposito');          // loadMap3D já descarta o mapa anterior e suas texturas
  }
  function buildHero() {
    trimMemory();
    const look = myLook(), w = myWeapon(), key = JSON.stringify([look, w, myEq().skins[w], qIndex()]);
    if (hero && key === heroKey) return;
    if (hero) scene.remove(hero.mesh);
    heroKey = key;
    hero = { id: 'hero0', x: 6, y: 0, z: -10, yaw: .5, pitch: 0, speed: 0, w, skins: myEq().skins, dead: false, reload: 0 };
    hero.mesh = createChar(look, null); setCharGun(hero, w); scene.add(hero.mesh);
  }

  /* ---------- lobby ---------- */
  const sizeLabel = { 1: 'SOLO', 2: 'DUO', 4: 'SQUAD' };
  const netMode = () => MODES[SEL.mode].net;
  const party = () => Soc.st.party;
  const effSize = () => party() ? party().size : SEL.size;
  function lobby() {
    buildHero(); LOB.sync();
    const p = P(), rk = D.rankBar(rankPts()), rank = D.RANKS[rk.i], lv = p && p.level ? p.level : { lv: 1, cur: 0, need: D.LEVEL.need(1) };
    $('#mAvatar').innerHTML = Art.avatar(p && p.pf ? p.pf.av : 'a02', 60);
    $('#mLv').textContent = 'Lv. ' + lv.lv;
    $('#mName').textContent = myName(); $('#mName').style.color = (D.NAMECOLORS[myEq().nameColor] || D.NAMECOLORS.branco).c;
    $('#mXp').innerHTML = `<i style="width:${clamp(lv.cur / lv.need * 100, 0, 100).toFixed(1)}%"></i>`;
    $('#mRankChip').innerHTML = p ? `${rankIcon(rk.i, 40)}<span style="color:${rank.color}">${rank.n} · ${rankPts()} PR</span>` : '<span>SEM CONTA ONLINE</span>';
    lobbyParty(); lobbyMode();
    const n = $('#mNotice'), cd = p && p.cooldown > 0 && SEL.mode === 'csrank';
    if (!online()) { n.innerHTML = `${Net.base() ? 'Servidor indisponível no momento.' : 'Este arquivo está sem servidor.'} CS Normal, CS Rank, amigos, loja e moedas precisam dele. Treino, offline e salas privadas funcionam. <button class="link" data-act="retry">Tentar de novo</button>`; n.classList.remove('hide') }
    else if (cd) { n.textContent = `CS Rank liberado em ${Math.ceil(p.cooldown / 60000)} min (abandono recente).`; n.classList.remove('hide') }
    else n.classList.add('hide');
    const claimable = p ? p.missions.filter(m => !m.claimed && m.progress >= m.goal).length : 0;
    $('#mMisBadge').textContent = claimable || ''; $('#mMisBadge').classList.toggle('hide', !claimable);
    const rq = Soc.st.inc.length; $('#mFrBadge').textContent = rq || ''; $('#mFrBadge').classList.toggle('hide', !rq);
    $('#mRyBadge').classList.toggle('hide', !(p && !p.royaleDaily));
  }
  /* vagas do grupo ao lado do perfil: avatar de quem entrou, ou "+" para convidar */
  function lobbyParty() {
    const pt = party(), size = netMode() ? effSize() : 1, me = P() && P().dml, others = pt ? pt.members.filter(m => m.dml !== me) : [];
    let h = '';
    for (let i = 0; i < size - 1; i++) {
      const m = others[i];
      h += m ? `<button class="slot${m.leader ? ' lead' : ''}" data-go="party" title="${esc(m.name)}"><span class="avwrap">${Art.avatar(m.pf && m.pf.av, 56)}</span>${m.leader ? '<i class="crown">LÍDER</i>' : ''}</button>`
             : `<button class="slot" data-act="invite-slot" title="Convidar amigo">+</button>`;
    }
    if (pt && pt.members.length > 1 && pt.leader !== me) h = h.replace(/<button class="slot/, '<button class="slot');
    $('#mSlots').innerHTML = h;
  }
  function lobbyMode() {
    const m = MODES[SEL.mode], pt = party();
    $('#mModeName').textContent = m.n;
    $('#mModeSub').textContent = m.net ? `${sizeLabel[effSize()]}${pt && pt.members.length > 1 ? ` · ${pt.members.length} no grupo` : ''} · ${m.sub}` : m.sub;
    $('#mChips').innerHTML = [['cs', 'CS NORMAL'], ['csrank', 'CS RANK'], ['train', 'TREINO']].map(([k, n]) => `<button data-sel="${k}" class="${SEL.mode === k ? 'on' : ''}">${n}</button>`).join('') + `<button data-go="modes" title="Mais modos">···</button>`;
    const isL = !pt || pt.members.length < 2 || Soc.isLeader();
    $('#mSizes').innerHTML = m.net ? [1, 2, 4].map(n => `<button data-size="${n}" class="${effSize() === n ? 'on' : ''}" ${pt && pt.members.length > 1 && !isL ? 'disabled' : ''}>${icon('users', 'bi')}${n}<small>${sizeLabel[n]}</small></button>`).join('') : '';
    const pb = $('#mPlay');
    pb.textContent = pt && pt.queued ? 'PROCURANDO…' : 'JOGAR';
    pb.disabled = !!(m.net && pt && pt.members.length > 1 && !isL);
    pb.title = pb.disabled ? 'Só o líder do grupo inicia a busca' : '';
  }
  /* botão JOGAR: confere o modo escolhido AGORA e o grupo antes de qualquer coisa */
  async function play() {
    SFX.init();
    const mode = SEL.mode, pt = party();
    if (mode === 'cs' || mode === 'csrank') {
      if (pt && pt.members.length > 1 && !Soc.isLeader()) return toast('Só o líder do grupo inicia a busca.');
      return queue(mode);
    }
    if (mode === 'train') return startTraining();
    if (mode === 'offline') return show('offline');
    if (mode === 'room') return show('rooms');
  }
  function selectMode(k, size) {
    if (!MODES[k]) return;
    setSel({ mode: k }); if (size) setSel({ size });
    const pt = party(); if (pt && pt.members.length > 1 && Soc.isLeader() && MODES[k].net) Soc.setMode(k);
    if (view === 'menu') lobby();
  }
  function selectSize(n) {
    const pt = party();
    if (pt && pt.members.length > 1) { if (!Soc.isLeader()) return toast('Só o líder muda o tamanho do grupo.'); return Soc.setSize(n) }
    if (pt && !online()) return;
    setSel({ size: n }); if (pt && pt.members.length < 2) Soc.setSize(n === 1 ? 2 : n);
    if (view === 'menu') lobby();
  }
  function startTraining() {
    const me = meSetup(); me.owned = D.WK.slice();
    const map = D.FREE_MAPS[Math.random() * D.FREE_MAPS.length | 0];
    Game.join(new LocalSession({ mode: 'train', map, limit: 20, skill: .45, me, bots: [] }));
  }

  /* ---------- conta e entrada ---------- */
  const stage = (pct, txt) => { $('#spBar').style.width = pct + '%'; $('#spPct').textContent = pct + '%'; if (txt) $('#spStat').textContent = txt };
  const lgError = msg => { const e = $('#lgErr'); e.textContent = msg || ''; e.classList.toggle('hide', !msg) };
  function lgNet(state, text) { const d = $('#lgNet .dot'); d.className = 'dot' + (state === 'bad' ? ' bad' : state === 'mid' ? ' mid' : ''); $('#lgNetTxt').textContent = text }
  async function start() {
    show('splash'); $('#spTip').textContent = TIPS[Math.random() * TIPS.length | 0];
    $('#spPing').lastChild.textContent = 'PING: —'; $('#spReg').textContent = 'SERVIDOR: —';
    stage(6, 'INICIANDO…'); await nextFrame();
    stage(18, 'VERIFICANDO CONEXÃO E CONTA…');
    boot = await Net.boot();
    const ms = boot === 'offline' ? -1 : await Net.pingMs();
    $('#spPing').lastChild.textContent = ms >= 0 ? `PING: ${ms} ms` : 'PING: —';
    $('#spPing .dot').className = 'dot' + (ms < 0 ? ' bad' : ms > 200 ? ' mid' : '');
    $('#spReg').textContent = boot === 'offline' ? 'SERVIDOR: INDISPONÍVEL' : 'SERVIDOR: ' + (Net.base().replace(/^https?:\/\//, '').slice(0, 28) || '—').toUpperCase();
    $('#spConn').textContent = boot === 'offline' ? 'CONEXÃO: SEM SERVIDOR' : 'CONEXÃO: ESTÁVEL';
    if (boot === 'name' && LS('skipname', false)) boot = 'offline';
    stage(46, 'CARREGANDO CENÁRIO…'); await nextFrame();
    if (!G.sess) { if (mapId !== 'deposito' && mapId !== 'menu') loadMap3D('deposito'); buildHero() }
    if (boot === 'name') { stage(100, 'PRONTO'); showLogin(); resumeGoogle(); return }
    if (boot === 'ok') {
      stage(70, 'CARREGANDO DADOS DA CONTA…'); await nextFrame();
      CLOUD.pull(Net.profile); hookServer(true); await Soc.start();
    }
    stage(100, 'ENTRANDO NO LOBBY…'); await nextFrame();
    home(); if (boot === 'ok') resumeGoogle();
  }
  function showLogin(err) {
    $('#lgTerms').checked = !!LS('terms', false);
    lgError(err || ''); lgNet(Net.base() ? 'ok' : 'bad', Net.base() ? 'Servidor conectado' : 'Sem servidor configurado');
    show('login');
    Net.pingMs().then(ms => { if (view === 'login') { lgNet(ms < 0 ? 'bad' : ms > 200 ? 'mid' : 'ok', ms < 0 ? 'Sem conexão com o servidor' : `Servidor · ${ms} ms`); if (ms < 0 && !err) lgError('Sem conexão com o servidor. Verifique a internet e tente de novo.') } });
  }
  const termsOk = () => { if ($('#lgTerms').checked) { SV('terms', true); return true } lgError('Para continuar, marque que leu e concorda com os Termos de Serviço e a Política de Privacidade.'); return false };
  async function afterLogin(msg) { boot = 'ok'; CLOUD.pull(Net.profile); thumbs.clear(); heroKey = ''; hookServer(true); await Soc.start(); home(); if (msg) toast(msg) }
  const busy = (on) => ['#lgGuest', '#lgGoogle', '#rLogin'].forEach(s => { $(s).disabled = on });
  async function guestLogin() {
    lgError(''); if (!termsOk()) return; busy(true);
    try { const r = await Net.guest(); await afterLogin(`Conta de convidado criada · DML ID ${r.profile.dml}`) }
    catch (e) { lgError(e.message) } finally { busy(false) }
  }
  async function doLogin(userSel, passSel, btn) {
    const user = $(userSel).value.trim(), pass = $(passSel).value; if (!user || !pass) return lgError('Preencha usuário e senha.');
    lgError(''); if (!termsOk()) return; busy(true);
    try { await Net.login(user, pass); await afterLogin('Conta carregada') }
    catch (e) { lgError(e.message) } finally { busy(false) }
  }
  /* Google: o servidor fala com o Google (OAuth); o jogo abre o link, mostra o código de conferência e espera */
  async function googleLogin() {
    lgError(''); if (!termsOk()) return; busy(true);
    try {
      const r = await GA.login();
      await afterLogin(r.created ? `Conta criada com o Google · DML ID ${r.profile.dml}` : 'Conta carregada');
    } catch (e) { if (!e.cancelled) lgError(e.message) } finally { busy(false) }
  }
  /* o app foi fechado/recarregado enquanto o jogador entrava no navegador: continua esperando o mesmo login */
  async function resumeGoogle() {
    const r = await GA.resume(); if (!r) return;
    if (r.error) { if (!r.error.cancelled) { try { lgError(r.error.message) } catch (e) {} toast(r.error.message) } return }
    if (r.link) { await Net.refresh(); return toast('Conta Google vinculada: o progresso do convidado agora está nela.') }
    await afterLogin(r.result.created ? `Conta criada com o Google · DML ID ${r.result.profile.dml}` : 'Conta carregada');
  }
  async function googleLink() {
    try { await GA.login({ link: true }); await Net.refresh(); toast('Conta Google vinculada: o progresso do convidado agora está nela.'); return true }
    catch (e) { if (!e.cancelled) toast(e.message); return false }
  }
  async function logout() {
    Soc.stop(); VOICE.leave(); CLOUD.push().catch(() => {}); Net.logout(); SV('skipname', false); thumbs.clear(); heroKey = ''; boot = 'name'; showLogin();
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
        if (m.cancelled) { const was = queueMode; queueMode = null; if (was && view === 'queue') home(); return }
        if (!queueMode && !G.sess) { queueMode = m.mode; show('queue'); $('#qTitle').textContent = m.mode === 'cs' ? 'CS NORMAL' : 'CS RANK' }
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
        if (m.code === 'auth') { boot = 'name'; Net.drop(); if (!G.sess) showLogin('Sua sessão expirou. Entre de novo.') }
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
    const pt = party();
    if (online() && pt && pt.members.length > 1 && !Soc.isLeader()) return toast('Só o líder do grupo inicia a busca.');
    if (!online()) { toast(mode === 'cs' ? 'CS Normal precisa do servidor do jogo. Sem ele, use o Treinamento offline ou uma sala por código.' : 'CS Rank precisa do servidor do jogo: os pontos de patente só valem em partidas validadas por ele'); return }
    queueMode = mode; show('queue'); $('#qTitle').textContent = mode === 'cs' ? 'CS NORMAL' : 'CS RANK'; $('#qTime').textContent = '0 s'; $('#qCount').textContent = 'Conectando…'; $('#qHint').textContent = '';
    try { hookServer(false); await Net.connect(); if (queueMode === mode) Net.send({ type: 'queue', mode }) }
    catch (e) { if (queueMode === mode) { queueMode = null; home(); toast(e.message) } }
  }
  function cancelQueue() { Net.send({ type: 'cancel' }); queueMode = null; home() }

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
  function enterMatch() { view = 'match'; $$('.scr').forEach(s => s.classList.add('hide')); setPreview(null); LOB.clear(); if (hero) hero.mesh.visible = false; Controls.lock() }

  /* ---------- pausa ---------- */
  function pause(on) {
    if (!G.active) return;
    G.paused = on;
    if (on) {
      Controls.release(); HUD.closePopups(); Controls.unlock();
      $('#pQuit').textContent = G.mode === 'csrank' ? 'Abandonar (perde pontos no CS Rank)' : 'Sair da partida';
      $('#pNote').textContent = G.sess && G.sess.kind === 'local' ? 'Jogo pausado.' : 'A partida continua enquanto este menu está aberto.';
      show('pause');
    } else { view = 'match'; $$('.scr').forEach(s => s.classList.add('hide')); HUD.restore(); Controls.applyLayout(); Controls.lock() }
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
    } else if (Rooms.current) h += '<p class="note">Partida entre jogadores, sem servidor: não vale dinheiro, gemas nem pontos de patente.</p>';
    else if (G.mode) h += '<p class="note">Modo sem recompensas: moedas e pontos só em CS Normal e CS Rank.</p>';
    if (rk) {
      const b = D.rankBar(rk.after), a = D.tierOf(rk.before), up = b.i > a, down = b.i < a, R = D.RANKS[b.i], parts = rk.parts;
      h += `<div class="rankres">${rankIcon(b.i, 72)}<div><b style="color:${R.color}">${R.n}</b> <em class="${rk.delta >= 0 ? 'good' : 'bad'}">${rk.delta >= 0 ? '+' : ''}${rk.delta} PR</em>${bar(b.pct)}<small>${b.txt}</small>${up ? '<small class="good">PROMOÇÃO!</small>' : down ? '<small class="bad">Rebaixamento</small>' : ''}</div></div>`;
      if (parts) h += `<p class="note">Base ${parts.base > 0 ? '+' : ''}${parts.base} · desempenho ${parts.perf > 0 ? '+' : ''}${Math.round(parts.perf * 100)}% · força das equipes x${parts.strength}${parts.humans < 4 ? ` · ${parts.humans} adversários reais (vale menos)` : ''}${parts.repeated ? ' · mesmos adversários repetidos' : ''}${parts.sameNet ? ' · adversário na mesma rede' : ''}${parts.afk ? ' · inatividade' : ''}</p>`;
    } else if (res.mode === 'cs' && !Rooms.current) h += '<p class="note">CS Normal não altera sua patente.</p>';
    $('#eRewards').innerHTML = h;
    $('#eOk').onclick = () => {
      Game.clearPodium();
      if (Rooms.current) { loadMap3D('deposito'); buildHero(); return show('room') }
      if (res.mode === 'cstrain' || ['ffa', 'tdm', 'survival', 'train'].includes(res.mode)) { home(); return show('offline') }
      home();
    };
    if (online()) Net.refresh().catch(() => {});
  }

  /* ---------- loja ---------- */
  const nowS = () => Net.serverNow();
  /* LOJA: só o catálogo do dia (relógio do servidor). ARMAS e ESTILO: só o que o jogador tem. Comprar é só na Loja. */
  function shopItems() {
    const day = D.dayKey(nowS()), stock = D.stock(day);
    if (shopCat === 'ofertas') return D.offers(day).map(o => D.CATALOG[o.id]).filter(Boolean);
    let list = Object.values(D.CATALOG).filter(i => i.cat === shopCat);
    if (shopMode === 'loja') list = list.filter(i => stock.has(i.id) && !i.free);
    else list = list.filter(i => owns(i.id));
    if (shopCat === 'skins' && skinFilter !== 'todas') list = list.filter(i => D.SKINS[i.ref].w === skinFilter);
    return list.sort((a, b) => a.rar - b.rar || (a.money || 0) - (b.money || 0) || a.n.localeCompare(b.n));
  }
  const priceOf = it => it.shop ? D.priceOf(it.id, nowS()) : null;
  const equipped = it => {
    const eq = myEq(); if (!owns(it.id)) return false;
    return it.cat === 'armas' ? eq.weapon === it.ref : it.cat === 'skins' ? eq.skins[D.SKINS[it.ref].w] === it.ref : it.cat === 'personagens' ? eq.char === it.ref : it.cat === 'uniformes' ? eq.uniform === it.ref : it.cat === 'capacetes' ? eq.helmet === it.ref : it.cat === 'mochilas' ? eq.backpack === it.ref : it.cat === 'mascaras' ? (eq.mask || 'nenhuma') === it.ref : it.cat === 'acessorios' ? (eq.acc || 'nenhum') === it.ref : it.cat === 'avatares' ? P().pf.av === it.ref : it.cat === 'banners' ? P().pf.bn === it.ref : it.id.startsWith('ej:') ? eq.avatar === it.ref : it.id.startsWith('nc:') ? eq.nameColor === it.ref : false;
  };
  const rar = it => D.RAR[it.rar] || D.RAR[0];
  const rarChip = it => `<i class="rchip" style="--rc:${rar(it).c}">${rar(it).n}</i>`;
  /* tempo até o catálogo mudar: sempre pelo relógio do servidor (Net.serverNow), nunca pelo do aparelho */
  const leftTxt = ms => { const t = Math.max(0, Math.ceil(ms / 1000)), h = t / 3600 | 0, m = t % 3600 / 60 | 0, s = t % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` };
  let shopTick = 0, shopRotKey = '';
  function shopClock() {
    const el = $('#shopTimer'); if (!el) return;
    const on = view === 'shop' && shopMode === 'loja'; el.classList.toggle('hide', !on); if (!on) return;
    const rot = (P() && P().rot) || D.nextRotation(nowS()), left = rot - nowS();
    el.innerHTML = `<small>Novos itens em</small><b>${leftTxt(left)}</b>`;
    if (left <= 0 && shopRotKey !== String(rot)) { shopRotKey = String(rot); Net.refresh().then(() => { if (view === 'shop') renderShop() }).catch(() => { if (view === 'shop') renderShop() }) }
  }
  function renderShop() {
    const p = P();
    $('#shopWallet').innerHTML = p ? coin(p.money) + gem(p.gems) : '<span class="note">Sem servidor: só visualização</span>';
    $('#shopTitle').textContent = { loja: 'LOJA', estilo: 'ESTILO', armas: 'ARMAS' }[shopMode];
    $('#shopTabs').innerHTML = SHOPCATS[shopMode].map(k => `<button class="${k === shopCat ? 'on' : ''}" data-tab="${k}">${D.SHOPCATS[k]}</button>`).join('');
    const filt = $('#shopFilt');
    if (shopCat === 'skins') { filt.classList.remove('hide'); filt.innerHTML = ['todas', ...D.WK].map(k => `<button class="${k === skinFilter ? 'on' : ''}" data-skf="${k}">${k === 'todas' ? 'Todas as armas' : D.WEAPONS[k].n}</button>`).join('') } else { filt.classList.add('hide'); filt.innerHTML = '' }
    const items = shopItems(), grid = $('#shopGrid'), top = grid.scrollTop;
    if (!items.find(i => i.id === shopSel)) shopSel = items[0] && items[0].id;
    grid.innerHTML = items.map(it => {
      const price = priceOf(it), own = owns(it.id);
      const line = own ? (equipped(it) ? '<span class="good">Em uso</span>' : 'Seu') : price ? (price.off ? `<s>${fmt(price.base)}</s> ` : '') + money(price.cur, price.price) : '';
      return `<button class="card r${it.rar}${it.id === shopSel ? ' sel' : ''}" style="--rc:${rar(it).c};--rb:${rar(it).bg}" data-item="${it.id}">${thumbItem(it)}<b>${esc(it.n)}</b>${rarChip(it)}${shopMode === 'loja' ? `<small>${line}</small>` : equipped(it) ? '<small><span class="good">Em uso</span></small>' : ''}${price && price.off && !own ? `<i class="off">-${price.off}%</i>` : ''}</button>`;
    }).join('') || (shopMode === 'loja' ? '<p class="empty">Nada aqui hoje. Volte quando o catálogo mudar.</p>' : `<div class="empty"><p class="note">Você ainda não tem nada nesta categoria.</p><button class="gold" data-go="shop">IR PARA A LOJA</button></div>`);
    grid.scrollTop = top;
    shopClock(); if (!shopTick) shopTick = setInterval(() => { if (view === 'shop') shopClock(); else { clearInterval(shopTick); shopTick = 0 } }, 1000);
    selectItem(shopSel);
  }
  function selectItem(id) {
    shopSel = id; const it = D.CATALOG[id]; if (!it) { $('#shopInfo').innerHTML = ''; return setPreview(null) }
    $$('#shopGrid .card').forEach(c => c.classList.toggle('sel', c.dataset.item === id));
    const price = priceOf(it), own = owns(it.id), eq = myEq(), p = P(), R = rar(it);
    let desc = '', spec = null;
    if (it.cat === 'armas') { const W = D.WEAPONS[it.ref]; spec = { gun: it.ref, skin: eq.skins[it.ref] }; desc = `${D.CATS[W.cat]} · dano ${W.d}${W.pel > 1 ? ' × ' + W.pel : ''} · ${W.mag} balas · recarga ${W.rel}s${D.SIGHTS[W.sight] ? ' · mira ' + D.SIGHTS[W.sight] : ''}<br>Para os modos offline e salas. No CS, compre na rodada.` }
    else if (it.cat === 'skins') { const S = D.SKINS[it.ref]; spec = { gun: S.w, skin: it.ref }; desc = `Visual da ${D.WEAPONS[S.w].n}${S.theme ? ' · tema ' + (D.SKTHEMES.find(t => t.id === S.theme) || {}).n : ''}. Só aparência: não muda dano nem desempenho.` }
    else if (it.cat === 'emotes') { const E = D.EMOTES[it.ref]; spec = { look: myLook(), emote: it.ref }; desc = `Emote de ${E.kind || 'gesto'}, usado pela roda de reações.` }
    else if (it.cat === 'avatares' || it.cat === 'banners') { desc = it.cat === 'avatares' ? 'Foto do seu perfil.' : 'Fundo do seu cartão de perfil.' }
    else if (it.id.startsWith('ej:')) { desc = 'Reação rápida na partida e avatar do perfil.' }
    else if (it.id.startsWith('nc:')) { desc = `Cor do seu nome: <b style="color:${D.NAMECOLORS[it.ref].c}">${esc(myName())}</b>` }
    else { const field = LOOKF[it.cat]; spec = { look: Object.assign(myLook(), { [field]: it.ref }), bust: it.cat === 'capacetes' || it.cat === 'mascaras' }; desc = it.cat === 'uniformes' ? 'Nos modos em equipe, mistura-se à cor do time.' : it.cat === 'personagens' ? `${D.CHARACTERS[it.ref].sex === 'f' ? 'Personagem feminina' : 'Personagem masculino'} com roupa própria.` : 'Somente aparência.' }
    setPreview(spec); if (preview && (it.cat === 'mochilas' || it.ref === 'capa')) preview.back = true;
    $('#shopView').innerHTML = spec ? '' : it.cat === 'avatares' ? `<span class="bigav">${Art.avatar(it.ref, 160)}</span>` : it.cat === 'banners' ? `<span class="bigbn" style="background:${Art.banner(it.ref)}"></span>` : `<span class="bigglyph">${it.id.startsWith('ej:') ? D.EMOJIS[it.ref] : 'Aa'}</span>`;
    const have = p ? (price && price.cur === 'gems' ? p.gems : p.money) : 0;
    let btn;
    if (own) {
      if (shopMode === 'loja') btn = '<button disabled>Você já tem</button>';
      else if (it.cat === 'emotes') btn = '<button disabled>Liberado</button>';
      else if (equipped(it)) btn = it.cat === 'skins' ? '<button data-act="unskin">Usar padrão</button>' : NONE[it.cat] && NONE[it.cat] !== it.id ? '<button data-act="unequip">Retirar</button>' : '<button disabled>Em uso</button>';
      else btn = '<button class="pri" data-act="equip">Equipar</button>';
    } else btn = `<button class="pri" data-act="buy" ${!online() || shopBusy || have < price.price ? 'disabled' : ''}>${!online() ? 'Precisa do servidor' : have < price.price ? (price.cur === 'gems' ? 'Sem diamantes' : 'Sem ouro') : 'Comprar'}</button>`;
    let extra = '';
    if (shopMode === 'armas' && (it.cat === 'skins' || it.cat === 'armas')) {
      const w = it.cat === 'skins' ? D.SKINS[it.ref].w : it.ref, kills = p ? p.stats.kills : 0;
      extra = `<div class="kills"><small>Skins por abates (${kills} em partidas CS):</small>${Object.entries(D.KILLSKINS).map(([k, s]) => `<button data-kill="kill:${k}:${w}" class="${eq.skins[w] === 'kill:' + k ? 'on' : ''}" ${kills < s.kills ? 'disabled' : ''}>${s.n} ${kills < s.kills ? `(${s.kills})` : ''}</button>`).join('')}</div>`;
    }
    const how = !own && !it.shop && it.src ? `<p class="note">Como conseguir: ${esc(D.SRC[it.src] || it.src)}</p>` : '';
    $('#shopInfo').innerHTML = `<h3>${esc(it.n)}</h3><div class="rline" style="--rc:${R.c}"><i class="rchip">${R.n}</i></div><p class="note">${desc}</p>${how}<div class="buyline">${shopMode !== 'loja' ? '' : own ? '<b class="good">Você tem este item</b>' : price ? `<b>${money(price.cur, price.price)}</b>${price.off ? ` <s>${fmt(price.base)}</s>` : ''}` : ''}${btn}</div>${extra}`;
  }
  /* compra: janela de confirmação (com a imagem, a raridade e o preço) e janela de "compra concluída" */
  async function shopAction(act, killId) {
    const it = D.CATALOG[shopSel]; if (!it || shopBusy) return;
    if (!online()) return toast('Precisa de conexão com o servidor');
    if (act === 'buy') {
      const price = priceOf(it); if (!price) return toast('Este item não está à venda.');
      const cur = price.cur === 'gems' ? 'diamantes' : 'ouro', left = (P() ? (price.cur === 'gems' ? P().gems : P().money) : 0) - price.price;
      return SCR.modal({ title: 'CONFIRMAR COMPRA', html: `<div class="buyconf r${it.rar}" style="--rc:${rar(it).c};--rb:${rar(it).bg}"><div class="bcth">${thumbItem(it)}</div><b>${esc(it.n)}</b>${rarChip(it)}<p>${price.off ? `<s>${fmt(price.base)}</s> ` : ''}<b>${fmt(price.price)} ${cur}</b></p><small class="note">Saldo depois da compra: ${fmt(left)} ${cur}</small></div>`, buttons: [{ t: 'CANCELAR' }, { t: 'COMPRAR', cls: 'gold', fn: async () => (await doBuy(it)) ? false : undefined }] });          // false = não fecha: a janela já virou "COMPRA CONCLUÍDA"
    }
    shopBusy = true;
    try {
      if (act === 'equip') await Net.equip(it.id);
      else if (act === 'unequip') await Net.equip(NONE[it.cat]);
      else if (act === 'unskin') await Net.equip('default:' + D.SKINS[it.ref].w);
      else if (act === 'kill') await Net.equip(killId);
      heroKey = '';
    } catch (e) { toast(e.message) }
    finally { shopBusy = false; if (view === 'shop') renderShop() }
  }
  async function doBuy(it) {
    if (shopBusy) return; shopBusy = true;
    try {
      const r = await Net.buy(it.id); SFX.run('buy');
      shopBusy = false; if (view === 'shop') renderShop();
      const canEq = !['emotes', 'armas'].includes(it.cat) && !it.id.startsWith('ej:');
      SCR.modal({ title: 'COMPRA CONCLUÍDA', html: `<div class="buyconf done r${it.rar}" style="--rc:${rar(it).c};--rb:${rar(it).bg}"><div class="bcth">${thumbItem(it)}</div><b>${esc(it.n)}</b>${rarChip(it)}<p class="good">O item já está no seu inventário.</p>${r && r.repeated ? '<small class="note">Pedido repetido: nada foi cobrado de novo.</small>' : ''}</div>`, buttons: [{ t: 'OK' }, ...(canEq ? [{ t: 'EQUIPAR AGORA', cls: 'gold', fn: async () => { try { await equipItem(it.id) } catch (e) {} if (view === 'shop') renderShop() } }] : [])] });
      return true;
    } catch (e) { toast(e.message) }
    finally { shopBusy = false; if (view === 'shop') renderShop() }
  }

  /* ---------- perfil: ver screens.js ---------- */
  async function equipItem(id) {
    if (!online()) return toast('Precisa do servidor');
    const it = D.CATALOG[id];
    try {
      if (it && it.cat === 'avatares') await Net.setProfile(it.ref, P().pf.bn);
      else if (it && it.cat === 'banners') await Net.setProfile(P().pf.av, it.ref);
      else await Net.equip(id);
      heroKey = '';
    } catch (e) { return toast(e.message) }
  }

  /* ---------- missões, histórico, patentes ---------- */
  function renderMissions() {
    const p = P();
    if (!p) return $('#msList').innerHTML = '<p class="note">As missões precisam do servidor.</p>';
    const kind = { daily: 'Diária', weekly: 'Semanal', event: 'Evento' };
    $('#msList').innerHTML = p.missions.map(m => `<div class="mission ${m.kind}"><div><small>${kind[m.kind]}</small><b>${esc(m.n)}</b>${bar(m.progress / m.goal * 100)}<small>${fmt(m.progress)} / ${fmt(m.goal)}</small></div><div class="rw">${m.money ? coin(m.money) : ''}${m.gems ? gem(m.gems) : ''}<button data-claim="${m.key}" class="${!m.claimed && m.progress >= m.goal ? 'pri' : ''}" ${m.claimed || m.progress < m.goal ? 'disabled' : ''}>${m.claimed ? 'Recebida' : 'Receber'}</button></div></div>`).join('');
    $('#msNote').textContent = `Contam só partidas CS Normal e CS Rank. Dinheiro de partidas hoje: até mais ${fmt(p.dailyLeft)}.`;
  }
  async function claim(key) { try { const r = await Net.claim(key); SFX.run('buy'); toast(`Recebido: ${r.money ? r.money + ' ouro ' : ''}${r.gems ? r.gems + ' diamantes' : ''}`) } catch (e) { toast(e.message) } if (view === 'missions') renderMissions() }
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
    $('#rkList').innerHTML = D.RANKS.map((r, i) => `<li class="${i === b.i ? 'on' : ''}">${rankIcon(i, 40)}<b style="color:${r.color}">${r.n}</b><span>${fmt(r.min)} PR</span><small>+${r.gain} / −${r.loss}${D.RANKGEMS[i] ? ` · ${D.RANKGEMS[i]} diamantes ao chegar` : ''}</small></li>`).join('');
  }

  /* ---------- configurações: ver screens.js ---------- */
  function applyQuality() {
    MAIN.applyQuality(); LOB.clear(); thumbs.clear(); heroKey = ''; if (hero) { scene.remove(hero.mesh); hero = null }
    if (!G.active) { loadMap3D('deposito', true); if (view === 'menu') buildHero() }
    if (typeof SCR !== 'undefined') SCR.refreshSettings();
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
      const b = e.target.closest('[data-go],[data-act],[data-tab],[data-item],[data-kill],[data-nc],[data-claim],[data-sel],[data-size],[data-skf]'); if (!b || b.disabled) return;
      SFX.init(); SFX.run('ui');
      const d = b.dataset;
      if (d.go) return d.go === 'menu' ? home() : d.go === 'back-settings' ? settingsBack() : show(d.go);
      if (d.tab) { shopCat = d.tab; $('#shopGrid').scrollTop = 0; return renderShop() }
      if (d.item) return selectItem(d.item);
      if (d.skf) { skinFilter = d.skf; return renderShop() }
      if (d.kill) return shopAction('kill', d.kill);
      if (d.sel) return selectMode(d.sel);
      if (d.size) return selectSize(+d.size);
      if (d.nc) return equipItem('nc:' + d.nc);
      if (d.claim) return claim(d.claim);
      if (d.act === 'retry') return start();
      if (d.act === 'invite-slot') return online() ? show('friends') : toast('Amigos precisam do servidor.');
      if (d.act === 'terms' || d.act === 'privacy') return SCR.legal(d.act);
      if (['buy', 'equip', 'unskin', 'unequip'].includes(d.act)) return shopAction(d.act);
    });
    $('#qCancel').onclick = cancelQueue;
    $('#mProfile').onclick = () => { SFX.init(); show('profile') };
    $('#mFriends').onclick = () => { SFX.init(); show('friends') };
    $('#mPlay').onclick = play;
    $('#lgGuest').onclick = guestLogin; $('#lgGoogle').onclick = googleLogin;
    $('#rLogin').onclick = () => doLogin('#rUser', '#rPass', '#rLogin');
    $('#rPass').onkeydown = e => { if (e.key === 'Enter') doLogin('#rUser', '#rPass', '#rLogin') };
    $('#rSkip').onclick = () => { SV('skipname', true); boot = 'offline'; home() };
    $('#offMode').onchange = renderOffline; $('#offGo').onclick = () => { SFX.init(); startOffline() };
    $('#rmMode').onchange = renderRooms; $('#rmCreate').onclick = () => { SFX.init(); createRoom() }; $('#rmJoin').onclick = () => { SFX.init(); joinRoom() };
    $('#roomSwap').onclick = () => { const me = roomView && roomView.players.find(p => p.pid === roomYou); if (me) Rooms.team(1 - me.team) };
    $('#roomStart').onclick = startRoom; $('#roomLeave').onclick = () => { Rooms.leave(); show('rooms') };
    $('#pauseBtn').onclick = () => pause(true); $('#pResume').onclick = () => pause(false); $('#pQuit').onclick = quit;
    $$('[data-icon]').forEach(b => { const n = b.dataset.icon, c = b.classList.contains('hbtn') || b.classList.contains('ico') || b.classList.contains('nb') ? 'ic' : 'bi'; b.insertAdjacentHTML('afterbegin', GUN_ICONS[n] && !UI_ICONS[n] ? gunIcon(n, c + ' gunic') : icon(n, c)) });
    $('#specPrev').onclick = () => Game.spectate(-1); $('#specNext').onclick = () => Game.spectate(1);
  }

  /* desenho quando não há partida */
  function frame(dt, now) {
    if (view === 'shop' || view === 'profile' || view === 'incubator') return renderPreview(dt);
    if (G.podium) return Game.renderPodium(dt);
    if (view === 'loading') return;
    if (hero && view !== 'pause') {
      const a = .7 + Math.sin(now / 4200) * .3, aspect = innerWidth / innerHeight, n = view === 'menu' ? LOB.count() : 1;
      camera.fov = 55 + (n - 1) * (aspect < 1 ? 5 : 3.5); camera.updateProjectionMatrix();
      /* mais gente no grupo → o campo de visão abre (sem a câmera recuar para trás das caixas e colunas do cenário) */
      const d = (aspect < 1 ? 5.6 : 4) + (n - 1) * .15, px = 6 + Math.sin(a) * d, pz = -10 + Math.cos(a) * d, dx = 6 - px, dz = -10 - pz, l = Math.hypot(dx, dz);
      LOB.frame(hero, dt, { dx, dz, l, aspect }, view === 'menu');
      animChar(hero, dt); hero.mesh.rotation.y = LOB.rotOf(hero);
      camera.position.set(px, aspect < 1 ? 1.5 : 1.45, pz);
      /* o soldado fica no vão livre: entre o menu e o painel de jogar (lobby), à direita (login), no centro nas demais */
      let cx = innerWidth / 2;
      if (aspect >= 1 && view === 'menu') { const L = $('.lmenu'), Rr = $('.lplay'); if (L && Rr) cx = (L.getBoundingClientRect().right + Rr.getBoundingClientRect().left) / 2 }
      else if (aspect >= 1 && view === 'login') cx = innerWidth * .8;
      camera.setViewOffset(innerWidth, innerHeight, innerWidth / 2 - cx, 0, innerWidth, innerHeight);
      /* deitado: soldado no meio, entre os menus; em pé: acima deles */
      if (aspect < 1) camera.lookAt(6, .55, -10); else camera.lookAt(6 - dz / l * .12, 1.12, -10 + dx / l * .12);
      syncSky(camera); renderer.render(scene, camera); if (view === 'menu') { camera.updateMatrixWorld(); LOB.tags(camera) } camera.clearViewOffset();
    }
  }

  return {
    init, start, show, home, loading, enterMatch, pause, results, afterEditor, thumbGun, frame, queue, hasHero: () => !!hero, get view() { return view },
    reg, SEL, MODES, SOON, setSel, selectMode, selectSize, play, lobby, applyQuality, logout, googleLink, fillWallets, showLogin,
    P, online, myEq, myLook, myWeapon, myName, owns, coin, gem, bar, charShot, thumbItem, setPreview, equipItem, sizeLabel, party, rankPts, meSetup,
    heroReset: () => { heroKey = ''; thumbs.clear() }, get shopMode() { return shopMode }
  };
})();
