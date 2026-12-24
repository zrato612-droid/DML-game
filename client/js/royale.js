/* Sorte Royale — a roleta só mostra o que o servidor sorteou. O servidor cobra, sorteia, entrega
   o prêmio e guarda o histórico; aqui o giro é apenas a animação até a casa que ele devolveu. */
'use strict';

const ROY = (() => {
  const R = D.ROYALE, N = 8, SEG = 360 / N;
  let wheel = 'diamante', rot = 0, busy = false, last = null;
  const P = () => UI.P();
  const catName = { armas: 'ARMA', skins: 'SKIN', personagens: 'PERSONAGEM', uniformes: 'UNIFORME', capacetes: 'CAPACETE', mochilas: 'MOCHILA', emotes: 'EMOTE', cosmeticos: 'COSMÉTICO' };
  const KC = { gems: '#3fa9f5', money: '#f3a712', voucher: '#9b6bff', item: '#2fcf8f', bundle: '#ff5a6a' };
  const wname = w => (R[w] || {}).n || w;

  /* rótulo curto de uma casa (ou de um resultado) */
  function lab(s) {
    if (s.k === 'gems') return { a: fmt(s.n), b: 'DIAMANTES', c: KC.gems };
    if (s.k === 'money') return { a: fmt(s.n), b: 'OURO', c: KC.money };
    if (s.k === 'voucher') return { a: 'VOUCHER', b: wname(s.wheel).toUpperCase(), c: KC.voucher };
    if (s.k === 'bundle') return { a: s.name, b: 'PACOTE', c: KC.bundle };
    const it = D.CATALOG[s.id]; return { a: it ? it.n : s.id, b: it ? catName[it.cat] || 'ITEM' : 'ITEM', c: KC.item };
  }
  const short = (t, n) => t.length > n ? t.slice(0, n - 1) + '…' : t;
  const ico = s => s.k === 'gems' ? icon('gem', 'ic') : s.k === 'money' ? icon('coin', 'ic') : s.k === 'voucher' ? icon('star', 'ic') : s.k === 'bundle' ? icon('bag', 'ic') : icon('cart', 'ic');

  /* ---------- imagens das casas: cada prêmio aparece com a própria imagem e a cor da raridade ---------- */
  const rarOfRes = x => x.k === 'bundle' ? Math.max(0, ...(x.items || []).map(i => (D.CATALOG[i.id || i] || { rar: 0 }).rar)) : D.slotRar(x);
  const imgSrc = it => { try { const m = /<img[^>]*src="([^"]+)"/.exec(UI.thumbItem(it)); return m ? m[1] : null } catch (e) { return null } };
  const itemOf = s => s.k === 'item' ? D.CATALOG[s.id] : s.k === 'bundle' ? D.CATALOG[(s.items[0] || {}).id || s.items[0]] : null;
  const gemSvg = '<path d="M-9 -4 L-5 -10 L5 -10 L9 -4 L0 11 Z" fill="#3fa9f5" stroke="#bfe6ff" stroke-width="1"/><path d="M-9 -4 L9 -4 M-3 -4 L0 11 L3 -4 L0 -10 Z" stroke="#bfe6ff" stroke-width=".8" fill="none"/>';
  const coinSvg = '<circle r="10" fill="#f3a712" stroke="#ffe9a8" stroke-width="1.4"/><circle r="6.5" fill="none" stroke="#b9760b" stroke-width="1.2"/><path d="M-2 -4h4M-2 4h4M0 -5v10" stroke="#8a5a08" stroke-width="1.5" fill="none"/>';
  const ticketSvg = '<path d="M-11 -6 H11 V-2 A2.5 2.5 0 0 0 11 2 V6 H-11 V2 A2.5 2.5 0 0 0 -11 -2 Z" fill="#9b6bff" stroke="#e0d0ff" stroke-width="1"/><path d="M0 -3.5 L1.2 -1 L4 -.8 L2 1 L2.6 3.8 L0 2.4 L-2.6 3.8 L-2 1 L-4 -.8 L-1.2 -1 Z" fill="#fff"/>';
  /* HTML da imagem de uma casa/resultado */
  function art(s) {
    if (s.k === 'gems') return `<span class="rya"><svg viewBox="-12 -12 24 24">${gemSvg}</svg><b>${fmt(s.n)}</b></span>`;
    if (s.k === 'money') return `<span class="rya"><svg viewBox="-12 -12 24 24">${coinSvg}</svg><b>${fmt(s.n)}</b></span>`;
    if (s.k === 'voucher') return `<span class="rya"><svg viewBox="-12 -12 24 24">${ticketSvg}</svg></span>`;
    const it = itemOf(s); let th = ''; try { th = it ? UI.thumbItem(it) : '' } catch (e) {}
    const more = s.k === 'bundle' && s.items.length > 1 ? `<em class="plus">+${s.items.length - 1}</em>` : '';
    return `<span class="rya">${th || icon('cart', 'ic')}${more}</span>`;
  }
  const nameOf = s => s.k === 'gems' ? 'diamantes' : s.k === 'money' ? 'ouro' : s.k === 'voucher' ? 'voucher ' + wname(s.wheel).replace(' Royale', '') : lab(s).a;
  const card = (s, extra = '') => {
    const r = rarOfRes(s), C = D.RAR[r], l = lab(s);
    return `<div class="pz r${r}${s.main ? ' main' : ''}" style="--rc:${C.c};--rb:${C.bg}" title="${esc(l.a + ' · ' + C.n)}">${art(s)}<span class="nm">${esc(short(nameOf(s), 20))}</span><i class="rchip">${C.n}</i>${extra}</div>`;
  };

  /* roleta: cada casa mostra a imagem do prêmio, com a cor da raridade na borda */
  function wheelSvg() {
    const slots = R[wheel].slots, cx = 100, cy = 100, r = 98, rad = d => d * Math.PI / 180;
    let s = `<svg class="wh" viewBox="0 0 200 200" style="transform:rotate(${rot}deg)" aria-hidden="true"><circle cx="100" cy="100" r="99" fill="#0b1015" stroke="#f3a712" stroke-width="2"/>`;
    slots.forEach((sl, i) => {
      const a0 = (i - .5) * SEG - 90, a1 = (i + .5) * SEG - 90, x0 = cx + r * Math.cos(rad(a0)), y0 = cy + r * Math.sin(rad(a0)), x1 = cx + r * Math.cos(rad(a1)), y1 = cy + r * Math.sin(rad(a1));
      const C = D.RAR[rarOfRes(sl)], main = i === 0, fill = main ? '#5a410c' : i % 2 ? '#17222c' : '#1d2b37', rr = 90;
      const bx0 = cx + rr * Math.cos(rad(a0 + 2)), by0 = cy + rr * Math.sin(rad(a0 + 2)), bx1 = cx + rr * Math.cos(rad(a1 - 2)), by1 = cy + rr * Math.sin(rad(a1 - 2));
      s += `<path d="M${cx} ${cy}L${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z" fill="${fill}" stroke="#05080c" stroke-width="1"/>`;
      s += `<path d="M${bx0.toFixed(2)} ${by0.toFixed(2)}A${rr} ${rr} 0 0 1 ${bx1.toFixed(2)} ${by1.toFixed(2)}" fill="none" stroke="${C.c}" stroke-width="4" stroke-linecap="round"/>`;
      let img = ''; const it = itemOf(sl), cur = (svg, k) => `<g transform="translate(100 38) scale(${k})">${svg}</g>`;
      if (sl.k === 'gems') img = cur(gemSvg, 1.5); else if (sl.k === 'money') img = cur(coinSvg, 1.5); else if (sl.k === 'voucher') img = cur(ticketSvg, 1.7);
      else if (it && it.cat === 'emotes') img = emoteIcon(it.ref).replace('<svg class="eico"', '<svg x="83" y="20" width="34" height="34" color="#fff"');
      else { const src = it && imgSrc(it); img = src ? `<image href="${src}" x="78" y="16" width="44" height="44" preserveAspectRatio="xMidYMid meet"/>` : cur(coinSvg, 1.5) }
      const label = sl.k === 'gems' || sl.k === 'money' ? `<text x="100" y="64" text-anchor="middle" font-size="10" font-weight="900" fill="#fff" font-family="Arial,sans-serif">${fmt(sl.n)}</text>` : sl.k === 'bundle' ? `<text x="100" y="66" text-anchor="middle" font-size="8" font-weight="900" fill="${C.c}" font-family="Arial,sans-serif">PACOTE</text>` : '';
      s += `<g transform="rotate(${i * SEG} 100 100)">${img}${label}</g>`;
    });
    return s + '</svg><i class="ptr"></i><div class="hub">ROYALE</div>';
  }

  function render() {
    const p = P(), w = R[wheel], tabs = $('#ryTabs');
    if (!p) { $('#ryWheelBox').innerHTML = '<p class="empty">A Sorte Royale precisa do servidor do jogo.</p>'; return }
    tabs.innerHTML = R.order.map(k => `<button class="vt${wheel === k ? ' on' : ''}" data-rywheel="${k}" ${busy ? 'disabled' : ''}><span>${R[k].n.toUpperCase()}</span>${(p.vch[k] || 0) ? `<i class="badge">${p.vch[k]}</i>` : ''}</button>`).join('');
    $('#ryWheelBox').innerHTML = wheelSvg();
    const m = w.slots[0], mr = D.RAR[rarOfRes(m)];
    $('#ryMain').innerHTML = `<i class="rchip" style="--rc:${mr.c}">${mr.n}</i> ${esc(m.k === 'bundle' || m.k === 'item' ? lab(m).a : `${lab(m).a} ${lab(m).b}`)}`;
    const items = m.k === 'bundle' ? m.items : m.k === 'item' ? [m.id] : [];
    $('#ryMainItems').innerHTML = items.map(id => { id = id.id || id; const it = D.CATALOG[id], C = D.RAR[it ? it.rar : 0]; let th = ''; try { th = it ? UI.thumbItem(it) : '' } catch (e) {} return `<span class="th" title="${esc(it ? it.n : id)}" style="border-color:${C.c}">${th}</span>` }).join('') || `<span class="th">${art(m)}</span>`;
    const luck = p.luck[wheel] | 0;
    $('#ryLuckN').textContent = `${luck} / 100`; $('#ryLuck').style.width = luck + '%';
    $('#ryLuckHint').textContent = luck >= 100 ? 'Barra cheia! O próximo giro entrega o prêmio principal.' : `Cada giro sem o prêmio principal sobe a barra (+${w.luckStep}). Com 100/100, o próximo giro garante o prêmio principal.`;
    $('#ryGrid').innerHTML = w.slots.map(s => card(s, `<b class="pct">${pct(s.w)}%</b>`)).join('');
    const odds = D.wheelOdds(wheel);
    $('#ryOdds').innerHTML = `<small>CHANCES POR RARIDADE (cada giro, somam 100%)</small><div class="odds">${odds.map((v, i) => v > 0 ? `<span class="rchip" style="--rc:${D.RAR[i].c}">${D.RAR[i].n} ${pct(v)}%</span>` : '').join('')}</div>`;
    const cost = n => w.cur === 'gems' ? UI.gem(n) : UI.coin(n), have = w.cur === 'gems' ? p.gems : p.money, v = p.vch[wheel] | 0;
    const useV = $('#ryVoucher').checked && v > 0; $('#ryVoucher').disabled = v < 1 || busy; if (v < 1) $('#ryVoucher').checked = false;
    $('#ryVchTxt').textContent = v ? `Pagar com voucher (você tem ${v})` : 'Você não tem vouchers desta roleta';
    $('#ryOne').innerHTML = `<b>1 GIRO</b><span>${useV ? '1 voucher' : cost(w.cost)}</span>`;
    $('#ryTen').innerHTML = `<b>10 + 1 GIROS</b><span>${useV ? '10 vouchers' : cost(w.ten)}</span>`;
    $('#ryOne').disabled = busy || (useV ? v < 1 : have < w.cost);
    $('#ryTen').disabled = busy || (useV ? v < 10 : have < w.ten);
    $('#ryDaily').disabled = busy || !!p.royaleDaily; $('#ryDaily').textContent = p.royaleDaily ? 'VOUCHERS DE HOJE RETIRADOS' : 'VOUCHERS DIÁRIOS GRÁTIS';
    $('#ryHist').disabled = busy;
    $('#ryInfo').textContent = 'As chances acima são as reais: o servidor sorteia, cobra e registra cada giro. Itens que você já tem viram moedas.';
  }
  const pct = v => String(Math.round(v * 10) / 10).replace('.', ',');

  /* gira até a casa pedida: a roleta termina com a casa sob o ponteiro (no topo) */
  function spinTo(slot) {
    const svg = $('#ryWheelBox svg.wh'); if (!svg) return Promise.resolve();
    const jit = (Math.random() - .5) * SEG * .6, want = ((-(slot * SEG) + jit) % 360 + 360) % 360, cur = ((rot % 360) + 360) % 360;
    rot += 360 * 5 + ((want - cur) % 360 + 360) % 360;
    return new Promise(res => {
      let done = false; const fin = () => { if (!done) { done = true; res() } };
      svg.addEventListener('transitionend', fin, { once: true }); setTimeout(fin, 4600);
      requestAnimationFrame(() => requestAnimationFrame(() => { svg.style.transform = `rotate(${rot}deg)` }));
    });
  }

  async function spin(ten) {
    if (busy) return; const p = P(); if (!p) return;
    const w = R[wheel], pay = $('#ryVoucher').checked && (p.vch[wheel] | 0) > 0 ? 'voucher' : 'cur';
    busy = true; render();
    let r;
    try { r = await Net.spin(wheel, ten, pay) } catch (e) { busy = false; render(); return toast(e.message) }
    last = r; const lastSlot = r.results[r.results.length - 1].slot;
    await spinTo(lastSlot);
    busy = false; render(); showResult(r);
  }

  /* revelação: as cartas aparecem uma a uma (virando), as raras brilham e soltam faíscas; depois "entregue" e voam para a carteira */
  function gotCard(x, i) {
    const r = rarOfRes(x), C = D.RAR[r], l = lab(x), d = Math.min(i * .11, 1.1);
    const extra = x.dupe ? `<small class="note">Repetido → +${fmt(x.dupe.n)} ${x.dupe.cur === 'gems' ? 'diamantes' : 'ouro'}</small>` : x.forced ? '<small class="note">Sorte 100/100</small>' : '';
    const bundle = x.k === 'bundle' ? `<small class="note">${x.items.map(i => esc((D.CATALOG[i.id || i] || { n: i.id }).n)).join(', ')}</small>` : '';
    return `<div class="g r${r}${x.main ? ' main' : ''}${r >= 4 ? ' shine' : ''}" style="--rc:${C.c};--rb:${C.bg};--d:${d.toFixed(2)}s">${art(x)}<span class="nm">${esc(short(nameOf(x), 22))}</span><i class="rchip">${C.n}</i>${bundle}${extra}</div>`;
  }
  const spark = col => Array.from({ length: 14 }, (_, i) => `<i style="--a:${i * 360 / 14}deg;--c:${col}"></i>`).join('');
  function showResult(r) {
    const box = $('#ryRes'), main = r.results.some(x => x.main), top = Math.max(...r.results.map(rarOfRes)), fx = Q().fx >= .8;
    box.innerHTML = `<div class="rybox">${fx && top >= 3 ? `<div class="burst" style="--c:${D.RAR[top].c}">${spark(D.RAR[top].c)}</div>` : ''}<h3>${main ? 'PRÊMIO PRINCIPAL!' : r.spins > 1 ? `SEUS ${r.spins} PRÊMIOS` : 'VOCÊ GANHOU'}</h3><div class="rygot">${r.results.map(gotCard).join('')}</div><div class="recv" style="--d:${Math.min(r.results.length * .11, 1.1) + .5}s">${icon('check', 'ic')} ENTREGUE NO SEU INVENTÁRIO</div><small class="note">${r.spent.voucher ? `${r.spent.voucher} voucher(s) usado(s).` : `Gasto: ${fmt(r.spent.n)} ${r.spent.cur === 'gems' ? 'diamantes' : 'ouro'}.`} Barra de sorte: ${r.luck}/100.${r.repeated ? ' (pedido repetido: nada foi cobrado de novo)' : ''}</small><div class="row"><button id="ryResOk" class="gold">OK</button></div></div>`;
    box.classList.remove('hide'); Controls.release('modal');
    $('#ryResOk').onclick = () => { if (fx) flyToWallet(box); box.classList.add('hide'); box.innerHTML = '' };
  }
  /* recebimento: as imagens dos prêmios deslizam até a carteira (só em qualidade média/alta) */
  function flyToWallet(box) {
    const tgt = document.querySelector('#royale [data-wallet]'); if (!tgt) return; const t = tgt.getBoundingClientRect();
    [...box.querySelectorAll('.rygot .g')].slice(0, 12).forEach((g, i) => {
      const src = g.querySelector('img,svg'); if (!src) return; const r = g.getBoundingClientRect(), c = src.cloneNode(true), f = document.createElement('div');
      f.className = 'fly'; f.style.cssText = `left:${r.left + r.width / 2 - 22}px;top:${r.top + 8}px;transition-delay:${i * 40}ms`; f.appendChild(c); document.body.appendChild(f);
      requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transform = `translate(${t.left + t.width / 2 - r.left - r.width / 2}px,${t.top + t.height / 2 - r.top - 8 - 22}px) scale(.3)`; f.style.opacity = '0' }));
      setTimeout(() => f.remove(), 900 + i * 40);
    });
  }

  async function history() {
    let h; try { h = (await Net.royaleHistory()).history } catch (e) { return toast(e.message) }
    const line = x => {
      const l = lab(x); return esc(l.a) + (x.k === 'gems' ? ' diam.' : x.k === 'money' ? ' ouro' : x.k === 'voucher' ? ' ' + esc(l.b) : '') + (x.main ? ' ★' : '') + (x.dupe ? ' (repetido)' : '');
    };
    const html = h.length ? `<div class="hist">${h.map(e => `<div class="row"><b>${esc(wname(e.wheel))}</b><span class="note">${new Date(e.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · ${e.spent.voucher ? e.spent.voucher + ' voucher(s)' : fmt(e.spent.n) + (e.spent.cur === 'gems' ? ' diam.' : ' ouro')}</span><span class="grow">${e.results.map(line).join(' · ')}</span></div>`).join('')}</div>` : '<p class="empty">Você ainda não girou nenhuma roleta.</p>';
    SCR.modal({ title: 'HISTÓRICO DE GIROS', html });
  }
  async function daily() {
    try { const r = await Net.daily(); toast('Vouchers recebidos: ' + r.vouchers.map(wname).join(' e ')) } catch (e) { toast(e.message) }
    if (UI.view === 'royale') render();
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-rywheel],#ryOne,#ryTen,#ryHist,#ryDaily'); if (!t || UI.view !== 'royale') return;
    if (t.dataset.rywheel) { if (!busy) { wheel = t.dataset.rywheel; render() } return }
    if (t.id === 'ryOne') return spin(false); if (t.id === 'ryTen') return spin(true);
    if (t.id === 'ryHist') return history(); if (t.id === 'ryDaily') return daily();
  });
  document.addEventListener('change', e => { if (e.target.id === 'ryVoucher' && UI.view === 'royale') render() });
  UI.reg('royale', () => { render(); Net.refresh().then(() => { if (UI.view === 'royale' && !busy) render() }).catch(() => {}) });
  return { render, spinTo, show: showResult, get wheel() { return wheel }, set wheel(v) { wheel = v }, lab };
})();
