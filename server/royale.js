/* Sorte Royale: roletas validadas no servidor. O sorteio, a cobrança, o prêmio, a barra de sorte e o histórico acontecem aqui,
   numa única operação síncrona sobre a conta (sem "await" no meio): dois pedidos ao mesmo tempo não conseguem gastar o mesmo saldo
   nem ler a mesma barra de sorte. O mesmo reqId reenviado devolve o resultado anterior e não cobra de novo. */
'use strict';
const crypto = require('crypto');
const D = globalThis.DML;
const eco = require('./economy');
const R = D.ROYALE;

/* chance de cada casa = peso / soma dos pesos (é isso que a tela mostra) */
const pick = wheel => { const tot = wheel.slots.reduce((a, s) => a + s.w, 0); let r = crypto.randomInt(1e9) / 1e9 * tot; for (let i = 0; i < wheel.slots.length; i++) { r -= wheel.slots[i].w; if (r < 0) return i } return wheel.slots.length - 1 };

/* item repetido não se perde: vira metade do preço na mesma moeda (mínimo 5) */
function giveItem(acc, id, now) {
  if (eco.owns(acc, id)) { const n = Math.max(5, Math.round(D.worth(id) / 2)); acc.money += n; return { id, dupe: { cur: 'money', n } } }
  acc.owned.push(id); return { id };
}
function grant(acc, slot, wheelId, now) {
  switch (slot.k) {
    case 'gems': acc.gems += slot.n; return { k: 'gems', n: slot.n };
    case 'money': acc.money += slot.n; return { k: 'money', n: slot.n };
    case 'voucher': acc.vch[slot.wheel] = (acc.vch[slot.wheel] || 0) + slot.n; return { k: 'voucher', wheel: slot.wheel, n: slot.n };
    case 'item': return Object.assign({ k: 'item' }, giveItem(acc, slot.id, now));
    case 'bundle': return { k: 'bundle', name: slot.name, items: slot.items.map(id => giveItem(acc, id, now)) };
  }
}

function spin(acc, m, now = Date.now()) {
  const wheel = R[m && m.wheel];
  if (!wheel || !R.order.includes(m.wheel)) return { error: 'Roleta inexistente.' };
  if (typeof m.reqId !== 'string' || m.reqId.length < 8 || m.reqId.length > 40) return { error: 'Pedido inválido.' };
  const st = acc.royale, old = st.req.find(r => r.id === m.reqId);
  if (old) return Object.assign({ ok: true, repeated: true }, old.out);
  const ten = m.ten === true, voucher = m.pay === 'voucher', count = ten ? 10 : 1, spins = ten ? count + R.bonus : 1;
  const price = ten ? wheel.ten : wheel.cost;
  if (voucher) { if ((acc.vch[m.wheel] || 0) < count) return { error: count === 1 ? 'Você não tem voucher desta roleta.' : `Você precisa de ${count} vouchers desta roleta.` } }
  else {
    const have = wheel.cur === 'gems' ? acc.gems : acc.money;
    if (have < price) return { error: wheel.cur === 'gems' ? 'Diamantes insuficientes.' : 'Ouro insuficiente.' };
  }
  /* cobra */
  const spent = voucher ? { voucher: count } : { cur: wheel.cur, n: price };
  if (voucher) acc.vch[m.wheel] -= count; else if (wheel.cur === 'gems') acc.gems -= price; else acc.money -= price;
  /* gira: a barra de sorte sobe a cada giro sem prêmio principal; cheia (100), o próximo giro é o prêmio principal */
  const results = []; let luck = st.luck[m.wheel] || 0;
  for (let i = 0; i < spins; i++) {
    const forced = luck >= 100, slot = forced ? 0 : pick(wheel), main = slot === 0;
    luck = main ? 0 : Math.min(100, luck + wheel.luckStep);
    results.push(Object.assign({ slot, main, forced, luck }, grant(acc, wheel.slots[slot], m.wheel, now)));
  }
  st.luck[m.wheel] = luck; st.n[m.wheel] = (st.n[m.wheel] || 0) + spins;
  const out = { wheel: m.wheel, ten, spins, spent, results, luck };
  st.hist.unshift({ at: now, wheel: m.wheel, ten, spent, results: results.map(r => ({ slot: r.slot, main: r.main, k: r.k, n: r.n, id: r.id, wheel: r.wheel, name: r.name, items: r.items, dupe: r.dupe })) });
  if (st.hist.length > R.history) st.hist.length = R.history;
  st.req.unshift({ id: m.reqId, out }); if (st.req.length > 12) st.req.length = 12;
  return Object.assign({ ok: true }, out);
}

/* vouchers diários grátis (das roletas de ouro e incubadora) */
function daily(acc, now = Date.now()) {
  const day = D.dayKey(now);
  if (acc.royale.daily === day) return { error: 'Você já pegou os vouchers de hoje. Volte amanhã.' };
  acc.royale.daily = day; for (const w of R.dailyVouchers) acc.vch[w] = (acc.vch[w] || 0) + 1;
  return { ok: true, vouchers: R.dailyVouchers };
}
const history = acc => acc.royale.hist;
module.exports = { spin, daily, history, pick };
