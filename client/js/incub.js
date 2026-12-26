/* Incubadora e loja de troca. O servidor sorteia, cobra, entrega e guarda tudo (com garantia e fragmentos);
   aqui ficam a apresentação (prévia 3D, chances, animação da cápsula, cartas) e os pedidos. */
'use strict';

const INC = (() => {
  const I = D.INCUB;
  const PAIRS = [
    { k: 'ninja', n: 'NINJA', ids: ['ninja_m', 'ninja_f'] }, { k: 'oni', n: 'ONI', ids: ['oni_m', 'oni_f'] },
    { k: 'samurai', n: 'SAMURAI', ids: ['samurai_m', 'samurai_f'] }, { k: 'neon', n: 'FUTURISTA', ids: ['neon_m', 'neon_f'] }
  ];
  let tab = 'draw', pair = 0, sex = 0, rarTab = 3, busy = false, exRar = -1, poolTok = 0;
  const P = () => UI.P(), RAR = r => D.RAR[r] || D.RAR[0];
  const FR = '<svg class="fr" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.500 L19.500 9 L12 22.500 L4.500 9 Z" fill="#7be7ff" stroke="#e6fbff" stroke-width="1.200"/><path d="M4.500 9 H19.500 M12 1.500 L9 9 L12 22.500 L15 9 Z" fill="none" stroke="#e6fbff" stroke-width=".9"/></svg>';
  const pct = v => String(Math.round(v * 10) / 10).replace('.', ',');
  const item = id => D.CATALOG[id];
  const th = it => { try { return it ? UI.thumbItem(it) : '' } catch (e) { return '' } };
  const rchip = r => `<i class="rchip" style="--rc:${RAR(r).c}">${RAR(r).n}</i>`;
  const charItem = id => item('ch:' + id);

  function head() {
    const p = P(); $('#icFrag').innerHTML = `${FR}<b>${fmt(p ? p.frag | 0 : 0)}</b><small>fragmentos</small>`;
    $$('#icTabs [data-ictab]').forEach(b => b.classList.toggle('on', b.dataset.ictab === tab));
    $('#icDraw').classList.toggle('hide', tab !== 'draw'); $('#icExch').classList.toggle('hide', tab !== 'exch');
  }

  /* ---------- aba INCUBAR ---------- */
  function showcase() {
    const pr = PAIRS[pair], id = pr.ids[sex], it = charItem(id), p = P(), own = p && (p.owned || []).includes('ch:' + id);
    $('#icPairs').innerHTML = PAIRS.map((q, i) => `<button class="icp${i === pair ? ' on' : ''}" data-icpair="${i}"><span class="two">${q.ids.map(x => th(charItem(x))).join('')}</span><b>${q.n}</b></button>`).join('');
    $('#icSex').innerHTML = pr.ids.map((x, i) => `<button class="${i === sex ? 'on' : ''}" data-icsex="${i}" style="--rc:${RAR(charItem(x).rar).c}"><b>${i ? 'FEMININA' : 'MASCULINO'}</b><small>${esc(charItem(x).n)}</small></button>`).join('');
    $('#icName').innerHTML = `${rchip(it.rar)} <b>${esc(it.n)}</b>${own ? '<em class="own">VOCÊ JÁ TEM</em>' : ''}`;
    UI.setPreview({ look: Object.assign(UI.myLook(), { char: id, mask: 'nenhuma', acc: 'nenhum' }), emote: 'heroi' });
  }
  function odds() {
    const p = P(), st = (p && p.incub) || { pe: 0, pl: 0, n: 0 };
    $('#icOdds').innerHTML = `<small class="cap">CHANCES POR INCUBAÇÃO (somam 100%)</small>` + I.odds.map((v, i) => `<div class="orow" style="--rc:${RAR(i).c}">${rchip(i)}<span class="bar"><i style="width:${Math.max(2, v)}%"></i></span><b>${pct(v)}%</b><small>+${I.bonus[i]} ${FR}</small></div>`).join('');
    const bar = (n, max, t) => `<div class="pity"><span>${t}</span><span class="pbar"><i style="width:${Math.min(100, n / max * 100)}%"></i></span><b>${Math.min(n, max)}/${max}</b></div>`;
    $('#icPity').innerHTML = bar(st.pe, I.pity.epic, `Garantia ÉPICO ou melhor`) + bar(st.pl, I.pity.legend, `Garantia LENDÁRIO ou melhor`) + `<small class="note">Sem ÉPICO em ${I.pity.epic} incubações seguidas, a próxima sai ÉPICO ou melhor; sem LENDÁRIO em ${I.pity.legend}, a próxima sai LENDÁRIA ou melhor. Item repetido vira fragmentos. Você incubou ${st.n | 0} vez(es).</small>`;
  }
  /* prévia dos prêmios por raridade (carrega aos poucos para não travar celular fraco) */
  function pool() {
    $('#icRarTabs').innerHTML = I.pool.map((l, i) => l.length ? `<button class="rt${i === rarTab ? ' on' : ''}" data-icrar="${i}" style="--rc:${RAR(i).c}">${RAR(i).n} <small>${l.length}</small></button>` : '').join('');
    const list = I.pool[rarTab] || [], box = $('#icPool'), tok = ++poolTok, MAX = 60; box.innerHTML = '';
    const show = list.slice(0, MAX); let i = 0;
    const step = () => {
      if (tok !== poolTok || UI.view !== 'incubator') return;
      for (let n = 0; n < 6 && i < show.length; n++, i++) { const it = item(show[i]); if (!it) continue; const d = document.createElement('div'); d.className = 'pz r' + it.rar; d.style.cssText = `--rc:${RAR(it.rar).c};--rb:${RAR(it.rar).bg}`; d.innerHTML = `<span class="rya">${th(it)}</span><span class="nm">${esc(it.n)}</span>`; box.appendChild(d) }
      if (i < show.length) requestAnimationFrame(step); else if (list.length > MAX) { const m = document.createElement('small'); m.className = 'note'; m.textContent = `+ ${list.length - MAX} itens desta raridade`; box.appendChild(m) }
    };
    step();
  }
  function buttons() {
    const p = P(), v = p ? p.vch[I.voucher] | 0 : 0, useV = $('#icVoucher').checked && v > 0, money = p ? p.money : 0;
    $('#icVoucher').disabled = v < 1 || busy; if (v < 1) $('#icVoucher').checked = false;
    $('#icVchTxt').textContent = v ? `Pagar com voucher (você tem ${v})` : 'Você não tem vouchers da incubadora';
    $('#icOne').innerHTML = `<b>INCUBAR</b><span>${useV ? '1 voucher' : UI.coin(I.cost)}</span>`;
    $('#icTen').innerHTML = `<b>10 + 1 INCUBAÇÕES</b><span>${useV ? '10 vouchers' : UI.coin(I.ten)}</span>`;
    $('#icOne').disabled = busy || !p || (useV ? v < 1 : money < I.cost);
    $('#icTen').disabled = busy || !p || (useV ? v < 10 : money < I.ten);
    $('#icHist').disabled = busy;
  }
  function renderDraw() { showcase(); odds(); pool(); buttons() }

  const rarMax = r => Math.max(...r.results.map(x => x.rar));
  function card(x, i) {
    const it = item(x.id), C = RAR(x.rar), d = Math.min(i * .11, 1.1);
    return `<div class="g r${x.rar}${x.rar >= 4 ? ' shine' : ''}" style="--rc:${C.c};--rb:${C.bg};--d:${d.toFixed(2)}s"><span class="rya">${th(it)}</span><span class="nm">${esc(it ? it.n : x.id)}</span>${rchip(x.rar)}<small class="note">${x.dupe ? `Repetido → ` : 'Novo! + '}${x.frag} ${FR}</small></div>`;
  }
  async function draw(ten) {
    if (busy) return; const p = P(); if (!p) return;
    const pay = $('#icVoucher').checked && (p.vch[I.voucher] | 0) > 0 ? 'voucher' : 'cur';
    busy = true; buttons(); let r;
    try { r = await Net.incub(ten, pay) } catch (e) { busy = false; buttons(); return toast(e.message) }
    const box = $('#icRes'), top = rarMax(r), fx = Q().fx;
    /* 1) cápsula balança e brilha na cor da melhor raridade; 2) cartas viram uma a uma */
    box.innerHTML = `<div class="capwrap"><div class="capsule" style="--c:${RAR(top).c}"><i></i><u></u></div><small>INCUBANDO…</small></div>`; box.classList.remove('hide'); Controls.release('modal');
    await sleep(fx >= .8 ? 1300 : 450);
    const total = r.results.reduce((a, x) => a + x.frag, 0), spark = Array.from({ length: 14 }, (_, i) => `<i style="--a:${i * 360 / 14}deg;--c:${RAR(top).c}"></i>`).join('');
    box.innerHTML = `<div class="rybox">${fx >= .8 && top >= 3 ? `<div class="burst">${spark}</div>` : ''}<h3>${top >= 4 ? 'ACHADO RARO!' : r.results.length > 1 ? `SUAS ${r.results.length} INCUBAÇÕES` : 'VOCÊ INCUBOU'}</h3><div class="rygot">${r.results.map(card).join('')}</div><div class="recv" style="--d:${Math.min(r.results.length * .11, 1.1) + .5}s">${icon('check', 'ic')} ENTREGUE NO SEU INVENTÁRIO · +${fmt(total)} ${FR} (total ${fmt(r.frag)})</div><small class="note">${r.spent.voucher ? `${r.spent.voucher} voucher(s) usado(s).` : `Gasto: ${fmt(r.spent.n)} ouro.`}${r.repeated ? ' (pedido repetido: nada foi cobrado de novo)' : ''}</small><div class="row"><button id="icResOk" class="gold">OK</button></div></div>`;
    busy = false; head(); if (UI.view === 'incubator') { odds(); buttons(); showcase() }
    UI.fillWallets();
    $('#icResOk').onclick = () => { box.classList.add('hide'); box.innerHTML = '' };
  }
  async function history() {
    let h; try { h = (await Net.incubHistory()).history } catch (e) { return toast(e.message) }
    const html = h.length ? `<div class="hist">${h.map(e => `<div class="row"><b>${e.ten ? '10+1' : '1x'}</b><span class="note">${new Date(e.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · ${e.spent.voucher ? e.spent.voucher + ' voucher(s)' : fmt(e.spent.n) + ' ouro'}</span><span>${e.results.map(x => `<i class="rchip" style="--rc:${RAR(x.rar).c}">${esc((item(x.id) || { n: x.id }).n)}</i>`).join(' ')}</span></div>`).join('')}</div>` : '<p class="empty">Você ainda não incubou.</p>';
    SCR.modal({ title: 'HISTÓRICO DA INCUBADORA', html });
  }

  /* ---------- aba LOJA DE TROCA ---------- */
  function renderExch() {
    const p = P(), frag = p ? p.frag | 0 : 0, owned = p ? p.owned || [] : [];
    $('#icExFilt').innerHTML = [-1, 3, 4, 5].map(r => `<button class="rt${exRar === r ? ' on' : ''}" data-icexr="${r}" style="--rc:${r < 0 ? '#fff' : RAR(r).c}">${r < 0 ? 'TODAS' : RAR(r).n}</button>`).join('');
    const list = D.EXCH.filter(x => exRar < 0 || (item(x.id) || {}).rar === exRar).sort((a, b) => item(a.id).rar - item(b.id).rar || a.cost - b.cost);
    $('#icExGrid').innerHTML = list.map(x => {
      const it = item(x.id), C = RAR(it.rar), has = owned.includes(x.id), ok = frag >= x.cost;
      return `<div class="pz xc r${it.rar}${has ? ' has' : ''}" style="--rc:${C.c};--rb:${C.bg}"><span class="rya">${th(it)}</span><span class="nm">${esc(it.n)}</span>${rchip(it.rar)}<div class="need">${has ? '<b class="own">JÁ TEM</b>' : `<span>Necessário <b>${fmt(x.cost)}</b> ${FR}</span><span class="${ok ? 'good' : 'bad'}">Você tem <b>${fmt(frag)}</b></span>`}</div><button class="${ok && !has ? 'gold' : ''}" data-icx="${x.id}" ${has || !ok ? 'disabled' : ''}>${has ? 'POSSUI' : ok ? 'TROCAR' : `FALTAM ${fmt(x.cost - frag)}`}</button></div>`;
    }).join('') || '<p class="empty">Nada nesta raridade.</p>';
    $('#icExInfo').textContent = `Fragmentos vêm da incubadora: cada incubação dá fragmentos e itens repetidos viram mais fragmentos. Você tem ${fmt(frag)}.`;
  }
  function askExchange(id) {
    const p = P(), it = item(id), x = D.EXCHMAP[id]; if (!p || !it || x === undefined) return;
    const left = (p.frag | 0) - x, C = RAR(it.rar);
    SCR.modal({
      title: 'CONFIRMAR TROCA', html: `<div class="buyconf r${it.rar}" style="--rc:${C.c};--rb:${C.bg}"><div class="bcth">${th(it)}</div><b>${esc(it.n)}</b>${rchip(it.rar)}<p><b>${fmt(x)}</b> ${FR} fragmentos</p><small>Saldo depois da troca: ${fmt(left)} fragmentos</small></div>`,
      buttons: [{ t: 'CANCELAR' }, { t: 'TROCAR', cls: 'gold', fn: () => doExchange(id) }]
    });
  }
  async function doExchange(id) {
    if (busy) return; busy = true;
    try {
      const r = await Net.exchange(id), it = item(id), C = RAR(it.rar); busy = false; UI.fillWallets();
      if (UI.view === 'incubator') { head(); renderExch() }
      setTimeout(() => SCR.modal({ title: 'TROCA CONCLUÍDA', html: `<div class="buyconf done r${it.rar}" style="--rc:${C.c};--rb:${C.bg}"><div class="bcth">${th(it)}</div><b>${esc(it.n)}</b>${rchip(it.rar)}<p class="good">O item já está no seu inventário.</p>${r && r.repeated ? '<small class="note">(pedido repetido: nada foi cobrado de novo)</small>' : ''}</div>` }), 50);
    } catch (e) { busy = false; toast(e.message) }
  }

  function render() { head(); if (tab === 'draw') renderDraw(); else { UI.setPreview(null); renderExch() } }
  document.addEventListener('click', e => {
    if (UI.view !== 'incubator') return;
    const t = e.target.closest('[data-ictab],[data-icpair],[data-icsex],[data-icrar],[data-icexr],[data-icx],#icOne,#icTen,#icHist'); if (!t) return;
    if (t.dataset.ictab) { tab = t.dataset.ictab; return render() }
    if (t.dataset.icpair) { pair = +t.dataset.icpair; sex = 0; return renderDraw() }
    if (t.dataset.icsex) { sex = +t.dataset.icsex; return showcase() }
    if (t.dataset.icrar) { rarTab = +t.dataset.icrar; return pool() }
    if (t.dataset.icexr) { exRar = +t.dataset.icexr; return renderExch() }
    if (t.dataset.icx) return askExchange(t.dataset.icx);
    if (t.id === 'icOne') return draw(false); if (t.id === 'icTen') return draw(true); if (t.id === 'icHist') return history();
  });
  document.addEventListener('change', e => { if (e.target.id === 'icVoucher' && UI.view === 'incubator') buttons() });
  UI.reg('incubator', () => { render(); Net.refresh().then(() => { if (UI.view === 'incubator' && !busy) { head(); if (tab === 'draw') { odds(); buttons() } else renderExch() } }).catch(() => {}) });
  return { render, PAIRS };
})();
