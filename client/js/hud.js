/* Interface de partida: vida/colete/capacete, munição, placar, radar, avisos, loja da rodada e roda de emotes. */
'use strict';

const HUD = (() => {
  const set = (sel, html) => { const e = $(sel); if (e && e.__h !== html) e.innerHTML = e.__h = html };
  const txt = (sel, t) => { const e = $(sel); if (e && e.__t !== t) e.textContent = e.__t = t };
  const vis = (sel, on) => $(sel).classList.toggle('hide', !on);
  const width = (sel, pct) => { const e = $(sel), v = pct.toFixed(1) + '%'; if (e.style.width !== v) e.style.width = v };
  let mode = '', ghost = 1, miniT = 0, hurtT = 0, hitT = 0, dirT = 0, dirAng = 0, bannerT = 0, popT = 0, buyOpen = false, buySig = '', deadAt = 0, lastLeft = 0, teamSig = '';

  const buzz = p => { if (S.vib !== false && navigator.vibrate) try { navigator.vibrate(p) } catch (e) {} };
  const gunName = k => D.WEAPONS[k] ? D.WEAPONS[k].n : '';
  const teamColor = t => t === 0 ? 'var(--blue)' : 'var(--red)';

  function show(m) {
    mode = m; ghost = 1; buySig = teamSig = '';
    const cs = D.isCS(m);
    $('#hud').classList.remove('hide', 'edit'); $('#hud').classList.toggle('desk', !TOUCH); $('#hud').classList.toggle('cs', cs);
    $('#feed').innerHTML = ''; vis('#dead', false); vis('#spec', false); closePopups(); $('#banner').className = '';
    $('#hurt').style.opacity = $('#lowhp').style.opacity = 0;
  }
  function hide() { $('#hud').classList.add('hide'); closePopups(); vis('#scope', false); $('#lowhp').style.opacity = 0; $('#hurt').style.opacity = 0 }
  const popupOpen = () => !$('#buyPanel').classList.contains('hide') || !$('#wheel').classList.contains('hide') || !$('#swapPanel').classList.contains('hide');
  function closePopups() { vis('#buyPanel', false); vis('#wheel', false); vis('#swapPanel', false); buyOpen = false; $('#mini').classList.remove('big') }

  /* ---------- avisos ---------- */
  function banner(title, sub = '', ms = 1800, cls = '') {
    const b = $('#banner'); b.innerHTML = `<b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}`; b.className = 'on ' + cls; bannerT = ms / 1000;
  }
  function killPop(name, hs, assist) {
    if (!assist) buzz(hs ? [25, 30, 25] : 25);
    const p = $('#killpop'); p.innerHTML = `${icon(assist ? 'users' : hs ? 'target' : 'skull')}<span>${assist ? 'Assistência' : hs ? 'Capa!' : 'Eliminado'} <b>${esc(name)}</b></span>`; p.className = 'on' + (hs ? ' hs' : ''); popT = 1.6;
  }
  function feed(by, v, w, hs) {
    if (!v) return;
    const side = e => mode === 'ffa' || mode === 'train' ? (e.id === G.you ? 'var(--amber)' : '#eee') : teamColor(e.team);
    const who = e => `<span style="color:${side(e)}">${esc(e.name)}${e.bot ? '<i class="bt">BOT</i>' : ''}</span>`;
    const li = document.createElement('li'); li.innerHTML = `${by && by !== v ? who(by) : ''} ${gunIcon(D.WEAPONS[w] || w === 'nade' ? w : 'ak47')}${hs ? icon('target', 'mini hsi') : ''} ${who(v)}`;
    if ((by && by.id === G.you) || v.id === G.you) li.className = 'me';
    const f = $('#feed'); f.appendChild(li); while (f.children.length > 4) f.firstChild.remove(); setTimeout(() => li.remove(), 5000);
  }
  function chat(name, text) { const li = document.createElement('li'); li.innerHTML = `<span>${esc(name)}</span> <span class="em">${text}</span>`; const f = $('#feed'); f.appendChild(li); while (f.children.length > 4) f.firstChild.remove(); setTimeout(() => li.remove(), 3500) }
  function hit(hs) { const m = $('#hitmark'); m.className = 'on' + (hs ? ' hs' : ''); hitT = .18 }
  function hurt(n, fx, fz, armored) {
    hurtT = Math.min(1, .35 + n / 80); buzz(n > 40 ? 70 : 30);
    const e = Game.me(); if (e && (fx || fz)) { dirAng = e.yaw - Math.atan2(-(fx - e.x), -(fz - e.z)); dirT = 1 }
    const v = $('#vitals'); v.classList.remove('hit'); void v.offsetWidth; v.classList.add('hit');
    $('#vitals').classList.toggle('armored', !!armored);
  }
  function death(killer) {
    buzz([60, 40, 120]);
    vis('#dead', true); closePopups(); deadAt = G.t;
    $('#dead').dataset.who = killer ? `Eliminado por ${killer.name} (${gunName(killer.w)})` : 'Você foi eliminado';
  }
  function revive() { vis('#dead', false); vis('#spec', false) }
  function spectate(name) { vis('#spec', !!name); if (name) txt('#specName', name) }
  function pay(n) { toast(`+$ ${fmt(n)} para a próxima rodada`) }

  function phase(ev) {
    const me = Game.me(), team = me ? me.team : 0;
    if (ev.ph === 'freeze') { banner('RODADA ' + ev.round, 'Preparação: compre armas e equipamentos', 2000); if (D.isCS(mode)) bag(true) }
    else if (ev.ph === 'live') { if (mode !== 'ffa' && D.isCS(mode)) banner('AÇÃO!', 'Elimine a equipe adversária', 1200); if (buyOpen) closePopups() }
    else if (ev.ph === 'over') {
      closePopups();
      const why = ev.why === 'elim' ? 'equipe eliminada' : 'tempo esgotado';
      banner(ev.win < 0 ? 'RODADA EMPATADA' : ev.win === team ? 'RODADA VENCIDA' : 'RODADA PERDIDA', `${why} · ${ev.s[team]} x ${ev.s[1 - team]}`, 3500, ev.win < 0 ? '' : ev.win === team ? 'good' : 'bad');
    }
  }

  /* ---------- loja da rodada (dinheiro da partida, não é o da conta) ---------- */
  function bag(force) {
    const me = Game.me(); if (!me || G.dead) return;
    if (!D.isCS(mode)) { if (!$('#swapPanel').classList.contains('hide') && !force) return closePopups(); closePopups(); return swapList() }
    if (buyOpen && !force) return closePopups();
    if (!G.snap || (G.snap.ph !== 'freeze' && !force)) return toast('A loja só abre na preparação da rodada');
    closePopups(); buyOpen = true; buySig = ''; vis('#buyPanel', true); Controls.release(); Controls.unlock(); renderBuy();
  }
  function renderBuy() {
    const p = G.priv; if (!p || !buyOpen) return;
    const sig = [p.money, p.prim, p.sec, p.vest, p.helmet, p.ng, JSON.stringify(p.ammo)].join('|'); if (sig === buySig) return; buySig = sig;
    $('#buyMoney').textContent = '$ ' + fmt(p.money);
    const card = (item, name, price, pic, info, own) => `<button class="buyit${own ? ' own' : p.money < price ? ' poor' : ''}" data-buy="${item}" ${own || p.money < price ? 'aria-disabled="true"' : ''}>${pic}<b>${esc(name)}</b><small>${info}</small><em>${own ? 'Equipado' : '$ ' + fmt(price)}</em></button>`;
    let h = '';
    for (const [cat, label] of Object.entries(D.CATS)) {
      h += `<h4>${label}</h4><div class="buyrow">`;
      for (const k of D.WK.filter(k => D.WEAPONS[k].cat === cat)) { const W = D.WEAPONS[k]; h += card(k, W.n, W.price, UI.thumbGun(k), `dano ${W.d}${W.pel > 1 ? '×' + W.pel : ''} · ${W.mag} balas${D.SIGHTS[W.sight] ? ' · ' + D.SIGHTS[W.sight] : ''}`, p.prim === k || p.sec === k) }
      h += '</div>';
    }
    const ammoFull = [p.prim, p.sec].filter(Boolean).every(k => p.res[k] >= D.WEAPONS[k].mag * (k === 'awm' ? 4 : 3) && p.ammo[k] >= D.WEAPONS[k].mag);
    h += '<h4>Equipamento</h4><div class="buyrow">' + card('nade', 'Granada', D.CS.nade, icon('nade', 'bic'), `fragmentação · você tem ${p.ng || 0}/${D.CS.nadeMax}`, (p.ng || 0) >= D.CS.nadeMax) + card('vest', 'Colete', D.CS.vest, icon('vest', 'bic'), 'reduz dano no tronco', p.vest >= D.RULES.vest) + card('helmet', 'Capacete', D.CS.helmet, icon('helmet', 'bic'), 'protege a cabeça', p.helmet >= D.RULES.helmet) + card('ammo', 'Munição', D.CS.ammo, icon('ammo', 'bic'), 'enche a reserva', ammoFull) + '</div>';
    const list = $('#buyList'), top = list.scrollTop; list.innerHTML = h; list.scrollTop = top;
  }
  /* troca de arma fora do CS: as armas liberadas na conta */
  function swapList() {
    const me = Game.me(); vis('#swapPanel', true); Controls.release(); Controls.unlock();
    $('#swapList').innerHTML = Game.ownedWeapons().map(k => `<button class="buyit${me.w === k ? ' own' : ''}" data-take="${k}">${UI.thumbGun(k)}<b>${D.WEAPONS[k].n}</b><small>${D.CATS[D.WEAPONS[k].cat]}</small></button>`).join('');
  }

  /* ---------- reações e emotes ---------- */
  function wheel() {
    if (!$('#wheel').classList.contains('hide')) return closePopups();
    const me = Game.me(); if (!me || G.dead) return;
    closePopups(); vis('#wheel', true); Controls.release(); Controls.unlock();
    const prof = Net.profile, owned = (prof && prof.owned) || [], has = id => D.FREE.includes(id) || owned.includes(id);
    $('#wheelEmoji').innerHTML = Object.entries(D.EMOJIS).filter(([k]) => has('ej:' + k)).map(([k, v]) => `<button data-emoji="${k}">${v}</button>`).join('');
    $('#wheelEmote').innerHTML = Object.entries(D.EMOTES).filter(([k]) => has('em:' + k)).map(([k, v]) => `<button data-emote="${k}">${v.n}</button>`).join('');
  }
  function bigMap() { $('#mini').classList.toggle('big'); miniT = 9 }

  function drawMini() {
    const cv = $('#mini'), c = cv.getContext('2d'), sz = c.canvas.width, k = sz / 64, me = Game.me(); if (!me || !G.world) return;
    const big = cv.classList.contains('big'), rot = S.mini !== 'fix' && !big, Z = rot ? 1.5 : 1, u = 1 / Z;
    cv.classList.toggle('rot', S.mini !== 'fix');
    c.clearRect(0, 0, sz, sz); c.save();
    if (rot) { c.translate(sz / 2, sz / 2); c.rotate(me.yaw); c.scale(Z, Z); c.translate(-(me.x + 32) * k, -(me.z + 32) * k) }
    c.fillStyle = '#3c454c';
    for (const b of G.world.boxes) if (b.x1 - b.x0 < 60 && b.z1 - b.z0 < 60) c.fillRect((b.x0 + 32) * k, (b.z0 + 32) * k, (b.x1 - b.x0) * k, (b.z1 - b.z0) * k);
    if (D.isCS(mode)) [0, 1].forEach(i => { c.fillStyle = i ? '#ff453a33' : '#2aa3ff33'; c.fillRect(23.5 * k, ((i ? 26.8 : -26.8) + 32 - 3) * k, 17 * k, 6 * k) });
    for (const e of G.ents.values()) {
      if (e.dead || e.dummy || e.id === G.you) continue;
      const foe = mode === 'ffa' || e.team !== me.team;
      if (foe && !(G.noise[e.id] !== undefined && G.t - G.noise[e.id] < 1.6)) continue;      // inimigo só aparece quando atira
      c.fillStyle = foe ? '#ff453a' : e.team === 0 ? '#2aa3ff' : '#ff8a7a'; if (!foe && mode !== 'ffa') c.fillStyle = e.team === 0 ? '#2aa3ff' : '#ff453a';
      c.beginPath(); c.arc((e.x + 32) * k, (e.z + 32) * k, sz / 44 * u, 0, 7); c.fill();
    }
    c.save(); c.translate((me.x + 32) * k, (me.z + 32) * k); c.rotate(-me.yaw); c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(0, -sz / 22 * u); c.lineTo(sz / 34 * u, sz / 36 * u); c.lineTo(-sz / 34 * u, sz / 36 * u); c.fill(); c.restore();
    c.restore();
  }

  /* mira circular escolhida nas Configurações: o desenho só é refeito quando a escolha muda; o tamanho acompanha a dispersão */
  let xhKey = '';
  function applyCross() {
    const c = $('#cross'), key = [S.xhStyle, S.xhColor, S.xhOp].join('|');
    if (key !== xhKey) { xhKey = key; c.innerHTML = Art.crosshair(S.xhStyle, S.xhColor, S.xhOp, 64).replace('width="64" height="64"', 'width="100%" height="100%"') }
    sizeCross(10);
  }
  function sizeCross(g) { const c = $('#cross'), px = Math.round((22 + (g - 10) * .8) * clamp(S.xhSize || 1, .5, 2) * 64 / 20); c.style.width = c.style.height = px + 'px'; c.style.margin = `${-px / 2}px` }
  function cross(me) {
    const W = D.WEAPONS[me.w], a = VM.aim;
    const spr = W.spr * (me.aim ? (me.w === 'awm' ? .15 : .35) : me.w === 'awm' ? 9 : 1) * (me.speed > .5 ? (me.sprint ? 2.4 : 1.6) : 1) * (me.airborne ? 2.4 : 1) * (me.crouch ? .75 : 1) * (1 + Math.min(.7, (performance.now() / 1000 - G.shotAt < .35 ? G.shotN : 0) * .07));
    const g = clamp(10 + spr * innerHeight * .8 + G.recP * 90, 10, 70), c = $('#cross');
    const show = !G.dead && a < .5 && G.t >= (G.emoteCam || 0);
    c.style.display = show ? '' : 'none'; if (show) { if (!xhKey) applyCross(); sizeCross(g) }
  }

  /* FPS e ping na tela (Configurações › Básico) */
  let pfN = 0, pfT = 0;
  function perf(dt) {
    const el = $('#perf'), on = S.showFps || S.showPing;
    el.classList.toggle('hide', !on); if (!on) return;
    pfN++; pfT += dt; if (pfT < .5) return;
    const fps = Math.round(pfN / pfT), lat = Net.latency; pfN = pfT = 0;
    const parts = []; if (S.showFps) parts.push(fps + ' FPS'); if (S.showPing) parts.push(G.sess && G.sess.kind !== 'local' && lat > 0 && Net.online ? lat + ' ms' : '— ms');
    txt('#perf', parts.join(' · '));
  }

  function csTop(s, me) {
    const t = me.team, left = Math.max(0, Math.ceil(s.left));
    txt('#scA', String(s.s[t])); txt('#scB', String(s.s[1 - t]));
    $('#teamA').style.color = teamColor(t); $('#teamB').style.color = teamColor(1 - t);
    txt('#csClock', `${left / 60 | 0}:${String(left % 60).padStart(2, '0')}`);
    txt('#csRound', s.ph === 'freeze' ? 'PREPARAÇÃO' : `RODADA ${s.round}`);
    const all = [...G.ents.values()].filter(e => !e.dummy);
    for (const [sel, side] of [['#pipsA', t], ['#pipsB', 1 - t]]) set(sel, all.filter(e => e.team === side).map(e => `<i class="${e.dead ? 'off' : ''}" style="background:${teamColor(side)}"></i>`).join(''));
    if (s.ph === 'live' && left <= 10 && left !== lastLeft && left > 0) SFX.run('tick'); lastLeft = left;
    set('#csTeam', all.filter(e => e.team === t).map(e => `<li class="${e.dead ? 'off' : ''}${e.id === G.you ? ' me' : ''}"><span>${esc(e.name)}</span>${e.bot ? '<i class="bt">BOT</i>' : ''}<u><s style="width:${clamp((e.id === G.you ? G.priv.hp : e.hp) / D.RULES.hp * 100, 0, 100).toFixed(0)}%"></s></u></li>`).join(''));
    if (buyOpen) { if (s.ph !== 'freeze') closePopups(); else { txt('#buyTime', left + ' s'); renderBuy() } }
  }

  function frame(dt) {
    const me = Game.me(), p = G.priv, s = G.snap; if (!me || !p || !s) return;
    const cs = D.isCS(mode), frac = clamp(p.hp / D.RULES.hp, 0, 1);
    /* vida: barra colorida + rastro do dano que desce devagar */
    ghost = frac > ghost ? frac : ghost + (frac - ghost) * Math.min(1, dt * 3);
    width('#hpFill', frac * 100); width('#hpGhost', ghost * 100); txt('#hpNum', String(p.hp));
    const v = $('#vitals'); v.dataset.lv = frac > .5 ? 'ok' : frac > .25 ? 'warn' : 'low'; v.classList.toggle('regen', !!p.rg);
    width('#vestFill', p.vest / D.RULES.vest * 100); txt('#vestNum', String(p.vest));
    $('#vestRow').classList.toggle('none', !p.vest); $('#helmInd').classList.toggle('none', !p.helmet); txt('#helmNum', p.helmet ? String(p.helmet) : '—');
    $('#lowhp').style.opacity = !G.dead && p.hp < 70 ? (clamp((70 - p.hp) / 60, 0, 1) * (.75 + Math.sin(performance.now() / 170) * .25)).toFixed(2) : 0;
    hurtT = Math.max(0, hurtT - dt * 2.2); $('#hurt').style.opacity = hurtT.toFixed(2);
    dirT = Math.max(0, dirT - dt * .9); const d = $('#dmgDir'); d.style.opacity = dirT.toFixed(2); d.style.transform = `rotate(${dirAng}rad)`;
    if (hitT > 0 && (hitT -= dt) <= 0) $('#hitmark').className = '';
    if (bannerT > 0 && (bannerT -= dt) <= 0) $('#banner').className = '';
    if (popT > 0 && (popT -= dt) <= 0) $('#killpop').className = '';
    /* arma e munição */
    set('#wIcon', gunIcon(me.w)); txt('#wName', D.WEAPONS[me.w].n);
    const res = p.res[me.w];
    txt('#ammoNum', mode === 'train' ? '∞' : G.rl ? '··' : String(G.ammo)); txt('#ammoRes', mode === 'train' || res === undefined || res < 0 ? '/ ' + D.WEAPONS[me.w].mag : '/ ' + res);
    $('#ammoBox').classList.toggle('low', !G.rl && G.ammo <= Math.ceil(D.WEAPONS[me.w].mag * .25));
    width('#rlFill', G.rl ? (1 - G.rl / D.WEAPONS[me.w].rel) * 100 : 0);
    vis('#money', cs); if (cs) txt('#money', '$ ' + fmt(p.money));
    { const nb = $('.hbtn[data-id=nade]'); nb.classList.toggle('nonade', !cs); nb.classList.toggle('zero', !p.ng); txt('#nadeN', String(p.ng || 0)) }
    vis('#scope', Game.scoped());
    cross(me); perf(dt);
    /* placar */
    if (cs) csTop(s, me);
    else {
      const names = { ffa: 'Cada um por si', bots: 'Contra bots', tdm: 'Mata-mata em equipe', survival: 'Sobrevivência · onda ' + s.wave, train: 'Treinamento' };
      txt('#hMode', names[mode] || mode);
      if (mode === 'tdm') txt('#hScore', `Sua equipe ${s.s[me.team]} x ${s.s[1 - me.team]}`);
      else if (mode === 'train') txt('#hScore', `Abates ${p.k}`);
      else if (mode === 'survival') txt('#hScore', `Abates ${p.k} · inimigos ${[...G.ents.values()].filter(e => e.team === 1 && !e.dead).length}`);
      else { const lead = [...G.ents.values()].filter(e => !e.dummy && e.id !== G.you).sort((a, b) => b.k - a.k)[0]; txt('#hScore', `Você ${p.k}${lead ? ` · ${lead.name} ${lead.k}` : ''}`) }
      txt('#hTime', s.left > 0 ? Math.ceil(s.left) + ' s' : '');
    }
    if (G.dead) set('#dead', `<b>${esc($('#dead').dataset.who || '')}</b><small>${cs ? 'Você volta na próxima rodada · toque em FOGO para trocar a câmera' : mode === 'survival' ? '' : 'Renascendo em ' + Math.max(1, Math.ceil((me.bot ? 4 : 3) - (G.t - deadAt))) + '…'}</small>`);
    if ((miniT += dt) > .1) { miniT = 0; drawMini() }
  }

  function init() {
    $('#buyList').addEventListener('click', e => { const b = e.target.closest('[data-buy]'); if (!b) return; const item = b.dataset.buy, W = D.WEAPONS[item], price = W ? W.price : D.CS[item]; if (b.classList.contains('own')) return toast('Você já tem isso'); if (G.priv.money < price) { SFX.run('deny'); return toast('Dinheiro insuficiente') } Game.buy(item) });
    $('#buyClose').onclick = () => { closePopups(); Controls.lock() };
    $('#swapList').addEventListener('click', e => { const b = e.target.closest('[data-take]'); if (!b) return; Game.switchTo(b.dataset.take); closePopups(); Controls.lock() });
    $('#swapClose').onclick = () => { closePopups(); Controls.lock() };
    $('#wheel').addEventListener('click', e => {
      const a = e.target.closest('[data-emoji]'), b = e.target.closest('[data-emote]');
      if (a) Game.emoji(a.dataset.emoji); else if (b) Game.emote(b.dataset.emote); else if (e.target.id !== 'wheelClose' && e.target.id !== 'wheel') return;
      closePopups(); Controls.lock();
    });
    $('#mini').onclick = () => { if ($('#mini').classList.contains('big') || !TOUCH) bigMap() };
    $('#wInfo').addEventListener('pointerdown', e => { e.stopPropagation(); Game.inspect() });
  }
  function bought() { buySig = ''; renderBuy() }
  return { init, show, hide, frame, banner, killPop, feed, chat, hit, hurt, death, revive, spectate, pay, phase, bag, bought, wheel, bigMap, popupOpen, closePopups, applyCross, buzz };
})();
