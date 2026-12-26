/* Incubadora e loja de troca. Tudo acontece aqui, numa operação síncrona sobre a conta (sem "await" no meio):
   o sorteio, a cobrança, o item, os fragmentos, a garantia e o registro. O mesmo reqId reenviado devolve o resultado
   anterior e não cobra nem entrega de novo. Os números das chances vêm de D.INCUB — os mesmos que a tela mostra. */
'use strict';
const crypto = require('crypto');
const D = globalThis.DML;
const eco = require('./economy');
const I = D.INCUB;

const rnd = () => crypto.randomInt(1e9) / 1e9;
const okId = r => typeof r === 'string' && r.length >= 8 && r.length <= 40;

/* sorteia a raridade: pela tabela de chances, ou só entre as raridades altas quando a garantia vale */
function rollRarity(st) {
  const lo = st.pl >= I.pity.legend - 1 ? 4 : st.pe >= I.pity.epic - 1 ? 3 : 0;
  const w = I.odds.map((o, i) => i < lo ? 0 : o), tot = w.reduce((a, b) => a + b, 0);
  let r = rnd() * tot; for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) return i }
  return 5;
}

function draw(acc, m, now = Date.now()) {
  const st = acc.incub;
  if (!m || !okId(m.reqId)) return { error: 'Pedido inválido.' };
  const old = st.req.find(r => r.id === m.reqId); if (old) return Object.assign({ ok: true, repeated: true }, old.out);
  const ten = m.ten === true, voucher = m.pay === 'voucher', count = ten ? 10 : 1, n = ten ? count + D.ROYALE.bonus : 1, price = ten ? I.ten : I.cost;
  if (voucher) { if ((acc.vch[I.voucher] || 0) < count) return { error: count === 1 ? 'Você não tem voucher da incubadora.' : `Você precisa de ${count} vouchers da incubadora.` } }
  else if (acc.money < price) return { error: 'Dinheiro insuficiente.' };
  if (voucher) acc.vch[I.voucher] -= count; else acc.money -= price;
  const results = [];
  for (let i = 0; i < n; i++) {
    const forced = st.pl >= I.pity.legend - 1 || st.pe >= I.pity.epic - 1, rar = rollRarity(st), pool = I.pool[rar], id = pool[crypto.randomInt(pool.length)];
    const dupe = eco.owns(acc, id); let frag = I.bonus[rar];
    if (dupe) frag += I.dupe[rar]; else acc.owned.push(id);
    acc.frag += frag; st.n++;
    st.pe = rar >= 3 ? 0 : st.pe + 1; st.pl = rar >= 4 ? 0 : st.pl + 1;
    results.push({ id, rar, dupe, frag, forced });
  }
  const out = { ten, count: n, spent: voucher ? { voucher: count } : { cur: 'money', n: price }, results, frag: acc.frag, pe: st.pe, pl: st.pl };
  st.hist.unshift({ at: now, ten, spent: out.spent, results: results.map(r => ({ id: r.id, rar: r.rar, dupe: r.dupe, frag: r.frag })) }); if (st.hist.length > I.history) st.hist.length = I.history;
  st.req.unshift({ id: m.reqId, out }); if (st.req.length > 12) st.req.length = 12;
  return Object.assign({ ok: true }, out);
}

/* troca: fragmentos viram um item específico. Só troca quem tem o material, e item que já tem não se compra de novo */
function exchange(acc, m, now = Date.now()) {
  const st = acc.incub;
  if (!m || !okId(m.reqId)) return { error: 'Pedido inválido.' };
  const old = st.tx.find(t => t.req === m.reqId); if (old) return { ok: true, repeated: true, id: old.id, cost: old.cost };
  const id = m.item;
  if (typeof id !== 'string' || !Object.hasOwn(D.EXCHMAP, id)) return { error: 'Este item não está na loja de troca.' };
  if (eco.owns(acc, id)) return { error: 'Você já tem este item.' };
  const cost = D.EXCHMAP[id];
  if (acc.frag < cost) return { error: `Fragmentos insuficientes: você tem ${acc.frag} e precisa de ${cost}.` };
  acc.frag -= cost; acc.owned.push(id);
  st.tx.unshift({ req: m.reqId, id, cost, at: now }); if (st.tx.length > 50) st.tx.length = 50;
  return { ok: true, id, cost };
}
const history = acc => acc.incub.hist;
module.exports = { draw, exchange, history };
