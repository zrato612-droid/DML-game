/* Telas sociais e de conta: janela, convites, modos, amigos, grupo e perfil.
   Tudo vem do servidor (amigos, grupo, perfil); aqui só desenhamos e enviamos pedidos. */
'use strict';

const SCR = (() => {
  const P = () => UI.P();
  const rankTxt = t => (D.RANKS[t] || D.RANKS[0]).n;
  const rkIcon = (t, n = 22) => rankIcon(clamp(t | 0, 0, D.RANKS.length - 1), n);
  const ago = t => { if (!t) return ''; const m = Math.max(1, Math.round((Date.now() - t) / 60000)); return m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d` };
  const av = (c, px) => `<span class="avwrap" style="width:${px}px;height:${px}px">${Art.avatar(c && c.pf && c.pf.av, px)}</span>`;

  /* ---------- janela e textos legais ---------- */
  function modal(o) {
    $('#mTitle').textContent = o.title || ''; $('#mBody').innerHTML = o.html || '';
    const box = $('#mBtns'); box.innerHTML = '';
    for (const b of (o.buttons || [{ t: 'OK', cls: 'gold' }])) {
      const e = document.createElement('button'); e.textContent = b.t; if (b.cls) e.className = b.cls;
      e.onclick = async () => { if (b.fn) { e.disabled = true; let keep; try { keep = await b.fn() } finally { e.disabled = false } if (keep === false) return } close() };
      box.appendChild(e);
    }
    $('#modal').classList.remove('hide'); Controls.release('modal');
  }
  const close = () => $('#modal').classList.add('hide');
  const LEGAL = {
    terms: ['TERMOS DE SERVIÇO (RESUMO)', '<p>Ao jogar o DML: CROSSFIRE você concorda em: usar um apelido que respeite os outros jogadores; não usar programas que alterem o jogo ou deem vantagem; não tentar burlar compras, recompensas, giros ou pontos de patente — tudo isso é conferido pelo servidor; e aceitar que contas com trapaça possam ser limitadas.</p><p>Moedas (ouro e diamantes) e itens do jogo não têm valor em dinheiro e não podem ser transferidos entre contas.</p><p class="note">Este é um resumo. O responsável pelo jogo deve publicar o texto oficial completo.</p>'],
    privacy: ['POLÍTICA DE PRIVACIDADE (RESUMO)', '<p>O servidor guarda: seu apelido, DML ID, progresso (nível, patente, estatísticas, histórico de partidas, itens e moedas) e a lista de amigos.</p><p>No login com Google, o servidor recebe apenas a confirmação de identidade do Google; o jogo não publica nem usa seu e-mail ou seus contatos. Como convidado, a conta fica ligada ao aparelho até você vincular o Google.</p><p>Você pode excluir sua conta em Configurações › Conta; o DML ID excluído nunca é entregue a outra pessoa.</p><p class="note">Este é um resumo. O responsável pelo jogo deve publicar o texto oficial completo.</p>']
  };
  const legal = k => modal({ title: LEGAL[k][0], html: LEGAL[k][1] });
  const confirm = (title, html, okText, fn, danger) => modal({ title, html, buttons: [{ t: 'CANCELAR' }, { t: okText, cls: danger ? 'danger' : 'gold', fn }] });
  async function copy(text, msg) {
    try { await navigator.clipboard.writeText(String(text)) } catch (e) { const t = document.createElement('textarea'); t.value = String(text); document.body.appendChild(t); t.select(); try { document.execCommand('copy') } catch (x) {} t.remove() }
    toast(msg || 'Copiado');
  }

  /* ---------- convites recebidos ---------- */
  const modeLbl = m => (UI.MODES[m] || UI.MODES.cs).n;
  function renderInvites() {
    const box = $('#invPop'), list = Soc.st.invites;
    if (!list.length || G.active || S.notif === false) { box.classList.add('hide'); box.innerHTML = ''; return }
    box.innerHTML = list.map(i => `<div class="inv" data-id="${i.id}">${av(i.from, 46)}<div class="tx"><b>${esc(i.from.name)}</b>convida você · ${modeLbl(i.mode)} · ${UI.sizeLabel[i.size] || ''} <small data-left>${Math.max(0, Math.ceil((i.until - Date.now()) / 1000))}s</small></div><button class="gold" data-inv="1" data-id="${i.id}">ACEITAR</button><button data-inv="0" data-id="${i.id}">RECUSAR</button></div>`).join('');
    box.classList.remove('hide');
  }
  setInterval(() => { for (const i of Soc.st.invites) { const e = document.querySelector(`.inv[data-id="${i.id}"] [data-left]`); if (e) e.textContent = Math.max(0, Math.ceil((i.until - Date.now()) / 1000)) + 's' } }, 1000);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-inv]'); if (!b) return;
    if (!UI.online()) return;
    Soc.respond(b.dataset.id, b.dataset.inv === '1');
    if (b.dataset.inv === '1') toast('Entrando no grupo…');
  });

  /* ---------- escolha de modo ---------- */
  let mdTab = 'all', mdPick = 'cs', mdSize = 1;
  const MD_TABS = [['all', 'TODOS OS MODOS'], ['ranked', 'RANQUEADO'], ['casual', 'CASUAL'], ['treino', 'TREINO'], ['maps', 'MAPAS'], ['content', 'CONTEÚDO']];
  /* conteúdos do jogo: cada card abre a tela real correspondente */
  const CONTENT = [
    { id: 'shop', go: 'shop', n: 'LOJA', tag: 'RENOVA A CADA 24 H', d: 'Itens comuns, incomuns e raros. O catálogo troca pelo relógio do servidor.' },
    { id: 'royale', go: 'royale', n: 'SORTE ROYALE', tag: 'CHANCES À MOSTRA', d: 'Roletas com as probabilidades de cada raridade exibidas antes de girar.' },
    { id: 'incub', go: 'incubator', n: 'INCUBADORA', tag: '4 PARES DE SKINS', d: 'Oito personagens em quatro pares temáticos, com garantia e fragmentos.' },
    { id: 'exchange', go: 'incubator', ex: true, n: 'LOJA DE TROCA', tag: 'FRAGMENTOS', d: 'Troque os fragmentos da incubadora pela skin que você quiser.' }
  ];
  const sizeTxt = m => m.size ? `${m.size} × ${m.size} m` : '64 × 64 m';
  function mapCards() {
    return Object.entries(D.MAPS).map(([id, m]) => {
      const modes = [m.cs && 'CS NORMAL', m.cs && 'CS RANK', D.FREE_MAPS.includes(id) && 'MATA-MATA', D.FREE_MAPS.includes(id) && 'OFFLINE'].filter(Boolean);
      return `<div class="mc map${m.big ? ' big' : ''}"><span class="art">${MODEART.mapImg(id, m.n)}</span><h3>${esc(m.n)}</h3><span class="tag">${sizeTxt(m)}${m.big ? ' · MAPA GRANDE' : ''}</span><p>${esc(m.d || '')}</p><div class="mchips">${modes.map(x => `<i>${x}</i>`).join('')}</div></div>`;
    }).join('');
  }
  function renderModes() {
    mdPick = UI.SEL.mode; mdSize = UI.party() ? UI.party().size : UI.SEL.size;
    drawModes();
  }
  function drawModes() {
    $('#mdTabs').innerHTML = MD_TABS.map(([k, n]) => `<button data-mdtab="${k}" class="${mdTab === k ? 'on' : ''}">${n}</button>`).join('');
    const p = P(), box = $('#mdCards'), pageOnly = mdTab === 'maps' || mdTab === 'content';
    $('.mdfoot').classList.toggle('hide', pageOnly);
    if (mdTab === 'maps') box.innerHTML = mapCards();
    else if (mdTab === 'content') box.innerHTML = CONTENT.map(c => `<button class="mc content" data-mdgo="${c.go}"${c.ex ? ' data-mdex="1"' : ''}><span class="art">${MODEART.scene(c.id)}</span><h3>${c.n}</h3><span class="tag">${c.tag}</span><p>${c.d}</p></button>`).join('');
    else {
      const list = [...Object.entries(UI.MODES), ...Object.entries(UI.SOON)].filter(([k, m]) => mdTab === 'all' || m.cat === mdTab);
      box.innerHTML = list.map(([k, m]) => {
        if (m.soon) return `<button class="mc soon" data-mdsoon="${k}" aria-disabled="true" aria-label="${m.n} (em breve)"><span class="art">${MODEART.scene(k)}</span><span class="ribbon">EM BREVE</span><span class="mi">${icon(m.icon, 'bi')}</span><h3>${m.n}</h3><span class="tag">${m.tag}</span><p>${m.d}</p></button>`;
        const rank = k === 'csrank' && p ? `<span class="tag">${rkIcon(D.tierOf(p.rank.pts), 16)} MODO RANQUEADO · ${rankTxt(D.tierOf(p.rank.pts)).toUpperCase()}</span>` : `<span class="tag">${m.tag}</span>`;
        return `<button class="mc${mdPick === k ? ' sel' : ''}" data-mdpick="${k}"><span class="art">${MODEART.scene(k)}</span><span class="mi">${icon(m.icon, 'bi')}</span><h3>${m.n}</h3>${rank}<p>${m.d}</p></button>`;
      }).join('') || '<p class="empty">Nenhum modo nesta categoria.</p>';
    }
    const m = UI.MODES[mdPick];
    $('#mdSel').textContent = m.n + (m.net ? ` (${UI.sizeLabel[mdSize]})` : '');
    $('#mdSizes').innerHTML = m.net ? [1, 2, 4].map(n => `<button data-mdsize="${n}" class="${mdSize === n ? 'on' : ''}">${icon('users', 'bi')}${n}<small>${UI.sizeLabel[n]}</small></button>`).join('') : '';
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-mdtab],[data-mdpick],[data-mdsize],[data-mdsoon],[data-mdgo]'); if (!t) return;
    if (t.dataset.mdsoon) return toast('Battle Royale ainda está em desenvolvimento. Em breve!');       // não seleciona nem entra
    if (t.dataset.mdgo) { UI.show(t.dataset.mdgo); if (t.dataset.mdex) { const b = document.querySelector('[data-ictab=exch]'); if (b) b.click() } return }
    if (t.dataset.mdtab) mdTab = t.dataset.mdtab;
    if (t.dataset.mdpick) mdPick = t.dataset.mdpick;
    if (t.dataset.mdsize) mdSize = +t.dataset.mdsize;
    drawModes();
  });
  function confirmMode() {
    const m = UI.MODES[mdPick], pt = UI.party();
    UI.selectMode(mdPick);
    if (m.net && mdSize !== (pt ? pt.size : UI.SEL.size)) UI.selectSize(mdSize);
    UI.home();
  }

  /* ---------- amigos ---------- */
  let frTab = 'list', frFilter = '', frResults = null, frBusy = false;
  const stTxt = f => f.status === 'lobby' ? '<span class="good">● Online</span> · No lobby' : f.status === 'match' ? '<span class="good">● Online</span> · Em partida' : `<span style="color:#8b9ca6">● Offline</span>${f.seen ? ' · Visto ' + ago(f.seen) : ''}`;
  const cardRow = (c, st, acts) => `<div class="frow">${av(c, 52)}<div class="who"><b style="color:${(D.NAMECOLORS[c.nameColor] || { c: '#fff' }).c}">${esc(c.name)}</b><div class="meta">${rkIcon(c.tier, 22)}<span>${rankTxt(c.tier)}</span><span>Nível ${c.level}</span><span>ID ${c.dml}</span></div></div>${st ? `<div class="st">${st}</div>` : ''}<div class="acts">${acts}</div></div>`;
  function renderFriends() {
    const inc = Soc.st.inc.length;
    $('#frTabs').innerHTML = [['list', 'users', 'AMIGOS DO JOGO'], ['add', 'users', 'ADICIONAR'], ['req', 'history', 'SOLICITAÇÕES']].map(([k, ic, n]) => `<button class="vt${frTab === k ? ' on' : ''}" data-frtab="${k}">${icon(ic, 'ic')}<span>${n}</span>${k === 'req' && inc ? `<i class="badge">${inc}</i>` : ''}</button>`).join('');
    const box = $('#frPanel'), p = P();
    if (!UI.online()) { box.innerHTML = '<p class="empty">Amigos precisam do servidor do jogo.<br>Entre na sua conta para usar.</p>'; return }
    if (frTab === 'list') {
      const all = Soc.st.friends, f = frFilter.toLowerCase(), list = all.filter(x => !f || x.name.toLowerCase().includes(f) || String(x.dml).includes(f));
      list.sort((a, b) => (b.status !== 'offline') - (a.status !== 'offline') || a.name.localeCompare(b.name));
      const pt = UI.party(), full = pt && pt.members.length >= pt.size && pt.size > 1, canInv = !pt || pt.members.length < 2 || Soc.isLeader();
      box.innerHTML = `<div class="frhead"><h3>LISTA DE AMIGOS (${all.length} / ${Soc.st.max})</h3><input id="frSearch" placeholder="Buscar por nome ou ID…" value="${esc(frFilter)}" maxlength="20" autocomplete="off"></div><div class="frlist">${
        list.map(x => cardRow(x, stTxt(x), `${x.status === 'lobby' ? `<button class="gold" data-frinv="${x.dml}" ${full || !canInv ? 'disabled' : ''}>CONVIDAR</button>` : `<button disabled>${x.status === 'match' ? 'EM JOGO' : 'OFFLINE'}</button>`}<button data-frdel="${x.dml}" title="Remover amigo" aria-label="Remover amigo">${icon('close', 'bi')}</button>`)).join('') || `<p class="empty">${all.length ? 'Nenhum amigo com esse nome.' : 'Você ainda não tem amigos. Use ADICIONAR para procurar por ID ou apelido.'}</p>`
      }</div><div class="frfoot"><span>Online: ${all.filter(x => x.status !== 'offline').length} / ${all.length}</span><span class="grow"></span><div class="myid">MEU ID: <b>${p.dml}</b><button data-copyid aria-label="Copiar ID">${icon('check', 'bi')}</button></div><button data-frtab="add">ADICIONAR AMIGO</button></div>`;
      const inp = $('#frSearch'); if (inp && document.activeElement !== inp && frFilter) { inp.focus(); inp.setSelectionRange(frFilter.length, frFilter.length) }
    } else if (frTab === 'add') {
      box.innerHTML = `<div class="frhead"><h3>ADICIONAR AMIGO</h3></div><div class="fradd"><input id="frQ" placeholder="ID numérico (ex.: ${p.dml}) ou apelido" maxlength="20" autocomplete="off" inputmode="text"><button class="gold" id="frGo">BUSCAR</button></div><div class="frlist" id="frRes">${frResults === null ? '<p class="empty">Digite o DML ID (9 números) ou o apelido do jogador.</p>' : frResults.length ? frResults.map(c => resRow(c)).join('') : '<p class="empty">Nenhum jogador encontrado.</p>'}</div><div class="frfoot"><span class="grow"></span><div class="myid">MEU ID: <b>${p.dml}</b><button data-copyid aria-label="Copiar ID">${icon('check', 'bi')}</button></div></div>`;
    } else {
      const inn = Soc.st.inc, out = Soc.st.out;
      box.innerHTML = `<div class="frhead"><h3>SOLICITAÇÕES RECEBIDAS (${inn.length})</h3></div><div class="frlist">${inn.map(c => cardRow(c, '', `<button class="gold" data-fracc="${c.dml}">ACEITAR</button><button data-frdec="${c.dml}">RECUSAR</button>`)).join('') || '<p class="empty">Nenhuma solicitação recebida.</p>'}</div><div class="frhead"><h3>ENVIADAS (${out.length})</h3></div><div class="frlist">${out.map(c => cardRow(c, 'Aguardando resposta', `<button data-frcan="${c.dml}">CANCELAR</button>`)).join('') || '<p class="empty">Nenhuma solicitação enviada.</p>'}</div>`;
    }
  }
  function resRow(c) {
    const isF = Soc.find(c.dml), sent = Soc.st.out.find(x => x.dml === c.dml), got = Soc.st.inc.find(x => x.dml === c.dml);
    const btn = isF ? '<button disabled>JÁ É AMIGO</button>' : sent ? `<button data-frcan="${c.dml}">CANCELAR PEDIDO</button>` : got ? `<button class="gold" data-fracc="${c.dml}">ACEITAR</button>` : `<button class="gold" data-fradd="${c.dml}">ENVIAR SOLICITAÇÃO</button>`;
    return cardRow(c, '', btn);
  }
  async function frAct(fn, okMsg) {
    if (frBusy) return; frBusy = true;
    try { const r = await fn(); if (okMsg) toast(typeof okMsg === 'function' ? okMsg(r) : okMsg) } catch (e) { toast(e.message) } finally { frBusy = false }
    if (UI.view === 'friends') renderFriends();
  }
  async function frSearch() {
    const q = $('#frQ').value.trim(); if (q.length < 2) return toast('Digite pelo menos 2 caracteres');
    $('#frGo').disabled = true;
    try { frResults = await Soc.search(q) } catch (e) { toast(e.message); frResults = null }
    if (UI.view === 'friends') renderFriends();
  }
  function inviteFriend(dml) {
    const pt = UI.party(); let size = pt ? pt.size : Math.max(2, UI.SEL.size); const mode = UI.MODES[UI.SEL.mode].net ? UI.SEL.mode : 'cs';
    if (!pt) { UI.setSel({ size }); UI.selectMode(mode) }
    Soc.invite(dml, size, mode); toast('Convite enviado');
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-frtab],[data-frinv],[data-frdel],[data-fradd],[data-fracc],[data-frdec],[data-frcan],[data-copyid],#frGo'); if (!t || UI.view !== 'friends' && !t.matches('[data-copyid]')) return;
    const d = t.dataset;
    if (d.frtab) { frTab = d.frtab; if (frTab !== 'add') frResults = null; return renderFriends() }
    if (d.frinv) return inviteFriend(+d.frinv);
    if (d.frdel) { const f = Soc.find(+d.frdel); return confirm('REMOVER AMIGO', `<p>Remover <b>${esc(f ? f.name : '')}</b> da sua lista de amigos? Os dois deixam de ser amigos.</p>`, 'REMOVER', () => frAct(() => Soc.remove(+d.frdel), 'Amigo removido'), true) }
    if (d.fradd) return frAct(() => Soc.add(+d.fradd), r => r.accepted ? 'Vocês agora são amigos!' : 'Solicitação enviada').then(() => { if (frResults) frResults = frResults.slice() });
    if (d.fracc) return frAct(() => Soc.accept(+d.fracc), 'Amigo adicionado');
    if (d.frdec) return frAct(() => Soc.decline(+d.frdec), 'Solicitação recusada');
    if (d.frcan) return frAct(() => Soc.cancel(+d.frcan), 'Solicitação cancelada');
    if (t.matches('[data-copyid]')) return copy(P().dml, 'ID copiado: ' + P().dml);
    if (t.id === 'frGo') return frSearch();
  });
  document.addEventListener('input', e => { if (e.target.id === 'frSearch') { frFilter = e.target.value; const pos = e.target.selectionStart; renderFriends(); const i = $('#frSearch'); if (i) { i.focus(); i.setSelectionRange(pos, pos) } } });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'frQ') frSearch() });

  /* ---------- grupo (squad) ---------- */
  const cs = new Map();
  function charImg(m) {
    const look = { char: m.look.char, uniform: m.look.uniform, helmet: m.look.helmet, backpack: m.look.backpack }, key = JSON.stringify([look, m.look.weapon]);
    if (!cs.has(key)) { try { cs.set(key, UI.charShot(look, D.WEAPONS[m.look.weapon] ? m.look.weapon : 'ak47', { w: 200, h: 260, yaw: .3 })) } catch (e) { cs.set(key, '') } }
    return cs.get(key);
  }
  function renderParty() {
    const pt = UI.party(), me = P() && P().dml, isL = !pt || pt.members.length < 2 || Soc.isLeader(), size = pt ? pt.size : Math.max(2, UI.SEL.size);
    const members = pt ? pt.members : (P() ? [Object.assign(Object.assign({}, P()), { leader: true, level: P().level.lv, tier: D.tierOf(P().rank.pts), look: Object.assign({}, UI.myEq(), { weapon: UI.myWeapon() }), status: 'lobby' })] : []);
    let h = '';
    for (let i = 0; i < size; i++) {
      const m = members[i];
      if (!m) { h += `<div class="ptc empty2"><button data-act="pt-invite" class="gold">+ CONVIDAR</button><small>Vaga livre</small></div>`; continue }
      const img = charImg(m);
      h += `<div class="ptc${m.leader ? ' lead' : ''}">${m.leader ? '<i class="crown">LÍDER</i>' : ''}<span class="ava">${av(m, 40)}</span><div class="ch">${img ? `<img src="${img}" alt="">` : ''}</div><b>${esc(m.name)}${m.dml === me ? ' (você)' : ''}</b><small class="note">Nível ${m.level} · ${rankTxt(m.tier)}${m.status === 'match' ? ' · em partida' : ''}</small>${isL && pt && m.dml !== me ? `<button data-ptkick="${m.dml}">REMOVER</button>` : ''}</div>`;
    }
    $('#ptCards').innerHTML = h;
    const m = UI.MODES[pt && UI.MODES[pt.mode] ? pt.mode : UI.SEL.mode];
    $('#ptSizes').innerHTML = [2, 4].map(n => `<button data-ptsize="${n}" class="${size === n ? 'on' : ''}" ${isL ? '' : 'disabled'}>${icon('users', 'bi')}${n}<small>${UI.sizeLabel[n]}</small></button>`).join('');
    $('#ptModes').innerHTML = [['cs', 'CS NORMAL'], ['csrank', 'CS RANK']].map(([k, n]) => `<button data-ptmode="${k}" class="${(pt ? pt.mode : UI.SEL.mode) === k ? 'on' : ''}" ${isL ? '' : 'disabled'}>${n}</button>`).join('');
    $('#ptLeave').classList.toggle('hide', !pt || pt.members.length < 2);
    $('#ptInvite').classList.toggle('hide', !isL);
    const play = $('#ptPlay'); play.disabled = !isL || !!(pt && pt.queued); play.textContent = pt && pt.queued ? 'PROCURANDO…' : 'INICIAR BUSCA';
    const wait = pt && pt.invites.length ? ` Convites pendentes: ${pt.invites.map(i => esc(i.name)).join(', ')}.` : '';
    $('#ptNote').textContent = (!isL ? 'Só o líder do grupo inicia a busca de partida. ' : pt && pt.members.length > 1 ? 'Vocês entram juntos e ficam sempre no mesmo time. ' : 'Convide amigos pela lista: quem aceitar entra no seu grupo. ') + wait;
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-ptkick],[data-ptsize],[data-ptmode],[data-act="pt-invite"],#ptLeave,#ptInvite,#ptPlay'); if (!t) return;
    const d = t.dataset;
    if (d.ptkick) return confirm('REMOVER DO GRUPO', '<p>Remover este jogador do grupo?</p>', 'REMOVER', () => { Soc.kick(+d.ptkick) }, true);
    if (d.ptsize) { const pt = UI.party(); if (pt && pt.members.length > 1) Soc.setSize(+d.ptsize); else { UI.setSel({ size: +d.ptsize }); renderParty() } return }
    if (d.ptmode) { const pt = UI.party(); UI.setSel({ mode: d.ptmode }); if (pt) Soc.setMode(d.ptmode); return renderParty() }
    if (t.id === 'ptLeave') return confirm('SAIR DO GRUPO', '<p>Deixar este grupo?</p>', 'SAIR', () => { Soc.leave(); UI.home() });
    if (t.id === 'ptInvite' || d.act === 'pt-invite') return UI.show('friends');
    if (t.id === 'ptPlay') { UI.setSel({ mode: (UI.party() || {}).mode || UI.SEL.mode }); if (!UI.MODES[UI.SEL.mode].net) UI.setSel({ mode: 'cs' }); return UI.play() }
  });

  /* ---------- perfil ---------- */
  let pfTab = 'over', pvKey = '';
  const pct = (a, b) => b ? (a / b * 100).toFixed(1) + '%' : '0.0%';
  function renderProfile() {
    const p = P(); if (!p) { $('#pfHead').innerHTML = '<p class="empty">O perfil precisa do servidor do jogo.</p>'; $('#pfTabs').innerHTML = ''; $('#pfBody').innerHTML = ''; $('#pfNick').textContent = UI.myName(); return }
    const lv = p.level, rk = D.rankBar(p.rank.pts), R = D.RANKS[rk.i], st = p.stats;
    if (!pvKey || pvKey !== JSON.stringify([p.eq, UI.myWeapon()])) { pvKey = JSON.stringify([p.eq, UI.myWeapon()]); try { UI.setPreview({ look: UI.myLook(), weapon: UI.myWeapon() }) } catch (e) { console.error(e) } }
    $('#pfNick').textContent = p.name; $('#pfNick').style.color = (D.NAMECOLORS[p.eq.nameColor] || D.NAMECOLORS.branco).c;
    $('#pfLv').textContent = lv.lv; $('#pfXpTxt').innerHTML = `EXP ${fmt(lv.cur)} / ${fmt(lv.need)}`;
    $('#pfXpBar').innerHTML = `<i style="width:${clamp(lv.cur / lv.need * 100, 0, 100).toFixed(1)}%"></i>`;
    $('#pfHead').innerHTML = `<span class="avwrap">${Art.avatar(p.pf.av, 92)}</span><div class="info"><div class="banner" style="background:${Art.banner(p.pf.bn)}">${esc(p.name)}</div><div class="idl">ID: <b>${p.dml}</b><button data-copyid>COPIAR</button>${p.kind === 'guest' ? '<span class="tag chip">CONVIDADO</span>' : '<span class="tag chip">GOOGLE</span>'}</div><div class="note">Criado em ${new Date(p.created).toLocaleDateString('pt-BR')}</div></div><div class="rk">${rankIcon(rk.i, 56)}<div style="color:${R.color}">${R.n} · ${p.rank.pts} PR<small>${rk.txt}</small></div></div><button class="ico" data-pftab="edit" aria-label="Editar perfil" title="Editar perfil">${icon('gear', 'bi')}</button>`;
    $('#pfTabs').innerHTML = [['over', 'VISÃO GERAL'], ['hist', 'HISTÓRICO'], ['edit', 'EDITAR PERFIL']].map(([k, n]) => `<button data-pftab="${k}" class="${pfTab === k ? 'on' : ''}">${n}</button>`).join('');
    const body = $('#pfBody');
    if (pfTab === 'over') {
      const losses = p.normal.l + p.rank.l, draws = p.normal.d + p.rank.d, cells = [
        ['PARTIDAS', st.matches, 'CS Normal e CS Rank'], ['VITÓRIAS', st.wins, 'Taxa de vitória: ' + pct(st.wins, st.matches)], ['DERROTAS', losses, draws ? draws + ' empates' : ''], ['ABATES', st.kills, ''],
        ['K/D', st.deaths ? (st.kills / st.deaths).toFixed(2) : st.kills.toFixed(2), `${st.deaths} mortes`], ['DANO MÉDIO', st.matches ? Math.round(st.damage / st.matches) : 0, 'por partida'], ['TAXA DE CAPA', pct(st.hs, st.kills), `${st.hs} tiros na cabeça`], ['MAIOR SEQUÊNCIA', st.best || 0, 'vitórias seguidas'],
        ['ASSISTÊNCIAS', st.assists, ''], ['CS NORMAL', `${p.normal.w}V ${p.normal.l}D`, ''], ['CS RANK', `${p.rank.w}V ${p.rank.l}D`, 'recorde ' + p.rank.best + ' PR'], ['SEQUÊNCIA ATUAL', st.streak || 0, '']
      ];
      body.innerHTML = `<div class="stats">${cells.map(c => `<div class="stat"><small>${c[0]}</small><b>${c[1]}</b><em>${c[2] || '&nbsp;'}</em></div>`).join('')}</div>`;
    } else if (pfTab === 'hist') {
      body.innerHTML = `<div class="hist">${p.history.length ? p.history.map(h => {
        const when = new Date(h.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        if (h.res === 'abandono') return `<div class="row"><b class="bad">ABANDONO</b><span>CS Rank · ${when}</span><span class="grow"></span><span class="bad">${h.rank} PR</span></div>`;
        const t = h.team || 0;
        return `<div class="row"><b class="${h.res === 'w' ? 'good' : h.res === 'l' ? 'bad' : ''}">${h.res === 'w' ? 'VITÓRIA' : h.res === 'l' ? 'DERROTA' : 'EMPATE'}</b><span>${h.s[t]} x ${h.s[1 - t]}</span><span>${h.mode === 'csrank' ? 'CS Rank' : 'CS Normal'} · ${D.MAPS[h.map] ? D.MAPS[h.map].n : ''}</span><span class="grow"></span><span>${h.k}/${h.d}/${h.a}</span><span>${fmt(h.dmg)} dano</span><span class="note">${when}</span></div>`;
      }).join('') : '<p class="empty">Nenhuma partida CS ainda.</p>'}</div>`;
    } else drawEdit(body, p);
  }
  function drawEdit(body, p) {
    const lv = p.level.lv, tier = D.tierOf(p.rank.pts);
    const avs = Object.entries(D.AVATARS).map(([id, it]) => { const ok = Art.unlocked(it, lv, tier); return `<button class="pick${p.pf.av === id ? ' on' : ''}${ok ? '' : ' lock'}" data-pfav="${id}" title="${esc(it.n)}${ok ? '' : ' · ' + Art.need(it)}"><span class="avwrap">${Art.avatar(id, 64)}</span>${ok ? '' : `<span class="lk">${Art.need(it)}</span>`}</button>` }).join('');
    const bns = Object.entries(D.BANNERS).map(([id, it]) => { const ok = Art.unlocked(it, lv, tier); return `<button class="pick bn${p.pf.bn === id ? ' on' : ''}${ok ? '' : ' lock'}" data-pfbn="${id}" title="${esc(it.n)}${ok ? '' : ' · ' + Art.need(it)}" style="background:${Art.banner(id)}">${ok ? '' : `<span class="lk">${Art.need(it)}</span>`}</button>` }).join('');
    const cols = Object.entries(D.NAMECOLORS).filter(([k]) => UI.owns('nc:' + k)).map(([k, c]) => `<button class="pick${p.eq.nameColor === k ? ' on' : ''}" data-nc="${k}" style="background:${c.c};width:38px;height:38px" aria-label="${c.n}"></button>`).join('');
    const wait = p.nameWait > 0 ? `Próxima troca de apelido em ${Math.ceil(p.nameWait / 3600000)} h.` : 'Você pode trocar o apelido agora (1 troca a cada 24 h; a primeira é grátis).';
    body.innerHTML = `<div class="sech">AVATAR</div><div class="pickrow">${avs}</div><div class="sech">BANNER</div><div class="pickrow">${bns}</div><div class="sech">APELIDO</div><div class="nickrow"><input id="pfName" maxlength="14" value="${esc(p.name)}" autocomplete="off"><button class="gold" id="pfNameGo" ${p.nameWait > 0 ? 'disabled' : ''}>SALVAR</button></div><small class="note">${wait} 3 a 14 caracteres: letras, números, espaço, _ . -</small><div class="sech">COR DO NOME</div><div class="pickrow">${cols}</div><div class="sech">DML ID</div><div class="nickrow"><b style="font-size:22px">${p.dml}</b><button data-copyid>COPIAR ID</button></div><small class="note">O ID nunca muda, mesmo trocando o apelido, e nunca é dado a outra pessoa.</small>`;
  }
  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-pftab],[data-pfav],[data-pfbn],#pfNameGo'); if (!t || UI.view !== 'profile') return;
    const d = t.dataset, p = P();
    if (d.pftab) { pfTab = d.pftab; return renderProfile() }
    try {
      if (d.pfav) { if (t.classList.contains('lock')) return toast('Bloqueado: ' + Art.need(D.AVATARS[d.pfav])); await Net.setProfile(d.pfav, p.pf.bn) }
      else if (d.pfbn) { if (t.classList.contains('lock')) return toast('Bloqueado: ' + Art.need(D.BANNERS[d.pfbn])); await Net.setProfile(p.pf.av, d.pfbn) }
      else if (t.id === 'pfNameGo') { await Net.setName($('#pfName').value); toast('Apelido alterado') }
    } catch (x) { toast(x.message) }
    if (UI.view === 'profile') renderProfile();
  });

  /* ---------- orientação: o jogo é na horizontal ---------- */
  let locked = false;
  function orient() {
    const portrait = innerHeight > innerWidth * 1.08, touchy = TOUCH || matchMedia('(pointer:coarse)').matches;
    $('#rot').classList.toggle('hide', !(portrait && touchy));
  }
  async function lockLandscape() {
    if (locked) return; locked = true;
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen && TOUCH) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
      if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape').catch(() => {});
    } catch (e) {}
  }
  addEventListener('resize', orient); addEventListener('orientationchange', orient);
  document.addEventListener('pointerdown', () => { if (TOUCH && S.autoFull !== false) lockLandscape() }, { once: true, capture: true });
  orient();

  /* ---------- ligações ---------- */
  UI.reg('modes', renderModes); UI.reg('friends', renderFriends); UI.reg('party', renderParty); UI.reg('profile', renderProfile);
  $('#mdOk').onclick = confirmMode;
  Soc.on(what => {
    if (what === 'invite') renderInvites();
    if (what === 'friends' && UI.view === 'friends') renderFriends();
    if (what === 'friends' && UI.view === 'menu') UI.lobby();
    if (what === 'party') { if (UI.view === 'party') renderParty(); if (UI.view === 'menu') UI.lobby() }
    if (what === 'notify' && UI.view === 'menu') UI.lobby();
  });
  Net.onProfile(() => { UI.fillWallets(); if (UI.view === 'menu') UI.lobby() });
  return {
    modal, close, confirm, legal, copy, orient, lockLandscape, renderInvites,
    shown(id) { if (id === 'menu' || id === 'friends') renderInvites(); if (id === 'friends') { frTab = 'list'; frFilter = ''; frResults = null; Soc.load() } if (id !== 'profile') pvKey = '';
      if (id === 'profile') { pfTab = 'over'; Net.refresh().then(() => { if (UI.view === 'profile') renderProfile() }).catch(() => {}) } },
    refreshSettings() { if (typeof SET !== 'undefined') SET.refresh() }
  };
})();
/* login em tela baixa: ao abrir "Outras opções", rola para mostrar as opções */
document.addEventListener('toggle', e => { const d = e.target; if (d && d.classList && d.classList.contains('lgmore') && d.open) setTimeout(() => { try { d.scrollIntoView({ block: 'end', behavior: 'smooth' }) } catch (x) {} }, 60) }, true);
