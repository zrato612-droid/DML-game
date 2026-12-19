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

  function wheelSvg() {
    const slots = R[wheel].slots, cx = 100, cy = 100, r = 98;
    let s = `<svg class="wh" viewBox="0 0 200 200" style="transform:rotate(${rot}deg)" aria-hidden="true"><circle cx="100" cy="100" r="99" fill="#0b1015" stroke="#f3a712" stroke-width="2"/>`;
    slots.forEach((sl, i) => {
      const a0 = (i - .5) * SEG - 90, a1 = (i + .5) * SEG - 90, rad = d => d * Math.PI / 180;
      const x0 = cx + r * Math.cos(rad(a0)), y0 = cy + r * Math.sin(rad(a0)), x1 = cx + r * Math.cos(rad(a1)), y1 = cy + r * Math.sin(rad(a1));
      const l = lab(sl), main = i === 0, fill = main ? '#6a4a0c' : i % 2 ? '#17222c' : '#1d2b37';
      s += `<path d="M${cx} ${cy}L${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z" fill="${fill}" stroke="#05080c" stroke-width="1"/>`;
      s += `<g transform="rotate(${i * SEG} 100 100)"><rect x="93" y="9" width="14" height="3" rx="1.5" fill="${l.c}"/><text x="100" y="26" text-anchor="middle" font-size="9.5" font-weight="900" fill="${main ? '#ffe9a8' : '#fff'}" font-family="Arial,sans-serif">${esc(short(l.a, 12))}</text><text x="100" y="36" text-anchor="middle" font-size="6.2" font-weight="700" fill="${l.c}" font-family="Arial,sans-serif">${esc(short(l.b, 16))}</text></g>`;
    });
    return s + '</svg><i class="ptr"></i><div class="hub">ROYALE</div>';
  }

  function render() {
    const p = P(), w = R[wheel], tabs = $('#ryTabs');
    if (!p) { $('#ryWheelBox').innerHTML = '<p class="empty">A Sorte Royale precisa do servidor do jogo.</p>'; return }
    tabs.innerHTML = R.order.map(k => `<button class="vt${wheel === k ? ' on' : ''}" data-rywheel="${k}" ${busy ? 'disabled' : ''}><span>${R[k].n.toUpperCase()}</span>${(p.vch[k] || 0) ? `<i class="badge">${p.vch[k]}</i>` : ''}</button>`).join('');
    $('#ryWheelBox').innerHTML = wheelSvg();
    const m = w.slots[0], ml = lab(m);
    $('#ryMain').textContent = m.k === 'bundle' || m.k === 'item' ? ml.a : `${ml.a} ${ml.b}`;
    const items = m.k === 'bundle' ? m.items : m.k === 'item' ? [m.id] : [];
    $('#ryMainItems').innerHTML = items.map(id => { const it = D.CATALOG[id]; let th = ''; try { th = it ? UI.thumbItem(it) : '' } catch (e) {} return `<span class="th" title="${esc(it ? it.n : id)}">${th}</span>` }).join('') || `<span class="th">${ico(m)}</span>`;
    const luck = p.luck[wheel] | 0;
    $('#ryLuckN').textContent = `${luck} / 100`; $('#ryLuck').style.width = luck + '%';
    $('#ryLuckHint').textContent = luck >= 100 ? 'Barra cheia! O próximo giro entrega o prêmio principal.' : `Cada giro sem o prêmio principal sobe a barra (+${w.luckStep}). Com 100/100, o próximo giro garante o prêmio principal.`;
    $('#ryGrid').innerHTML = w.slots.map((s, i) => { const l = lab(s); return `<div class="pz${i ? '' : ' main'}" title="${esc(l.a + ' · ' + l.b)}">${ico(s)}<span>${esc(short(l.a, 14))}</span><b>${s.w}%</b></div>` }).join('');
    const cost = n => w.cur === 'gems' ? UI.gem(n) : UI.coin(n), have = w.cur === 'gems' ? p.gems : p.money, v = p.vch[wheel] | 0;
    const useV = $('#ryVoucher').checked && v > 0; $('#ryVoucher').disabled = v < 1 || busy; if (v < 1) $('#ryVoucher').checked = false;
    $('#ryVchTxt').textContent = v ? `Pagar com voucher (você tem ${v})` : 'Você não tem vouchers desta roleta';
    $('#ryOne').innerHTML = `<b>1 GIRO</b><span>${useV ? '1 voucher' : cost(w.cost)}</span>`;
    $('#ryTen').innerHTML = `<b>10 + 1 GIROS</b><span>${useV ? '10 vouchers' : cost(w.ten)}</span>`;
    $('#ryOne').disabled = busy || (useV ? v < 1 : have < w.cost);
    $('#ryTen').disabled = busy || (useV ? v < 10 : have < w.ten);
    $('#ryDaily').disabled = busy || !!p.royaleDaily; $('#ryDaily').textContent = p.royaleDaily ? 'VOUCHERS DE HOJE RETIRADOS' : 'VOUCHERS DIÁRIOS GRÁTIS';
    $('#ryHist').disabled = busy;
    $('#ryInfo').textContent = wheel === 'incubadora' ? 'Incubadora: o prêmio sai na hora, sem tempo de espera. Itens repetidos viram moedas.' : 'Chances em %. Itens que você já tem viram moedas. O servidor sorteia e registra cada giro.';
  }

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

  function gotCard(x) {
    const l = lab(x), extra = x.dupe ? `<small class="note">Repetido → +${fmt(x.dupe.n)} ${x.dupe.cur === 'gems' ? 'diamantes' : 'ouro'}</small>` : x.forced ? '<small class="note">Sorte 100/100</small>' : '';
    let th = ''; const one = x.k === 'item' ? D.CATALOG[x.id] : null;
    if (one) { try { th = UI.thumbItem(one) } catch (e) {} }
    return `<div class="g${x.main ? ' main' : ''}">${th || ico(x)}<span>${esc(short(l.a, 22))}</span><small style="color:${l.c}">${esc(short(l.b, 18))}</small>${x.k === 'bundle' ? `<small class="note">${x.items.map(i => esc((D.CATALOG[i.id] || { n: i.id }).n)).join(', ')}</small>` : ''}${extra}</div>`;
  }
  function showResult(r) {
    const box = $('#ryRes'), main = r.results.some(x => x.main);
    box.innerHTML = `<div class="rybox"><h3>${main ? 'PRÊMIO PRINCIPAL!' : r.spins > 1 ? `SEUS ${r.spins} PRÊMIOS` : 'VOCÊ GANHOU'}</h3><div class="rygot">${r.results.map(gotCard).join('')}</div><small class="note">${r.spent.voucher ? `${r.spent.voucher} voucher(s) usado(s).` : `Gasto: ${fmt(r.spent.n)} ${r.spent.cur === 'gems' ? 'diamantes' : 'ouro'}.`} Barra de sorte: ${r.luck}/100.${r.repeated ? ' (pedido repetido: nada foi cobrado de novo)' : ''}</small><div class="row"><button id="ryResOk" class="gold">OK</button></div></div>`;
    box.classList.remove('hide'); Controls.release('modal');
    $('#ryResOk').onclick = () => { box.classList.add('hide'); box.innerHTML = '' };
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
  return { render, spinTo, get wheel() { return wheel }, set wheel(v) { wheel = v }, lab };
})();
