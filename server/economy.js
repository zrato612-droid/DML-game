/* Loja, recompensas, missões e CS Rank. Tudo o que mexe em dinheiro, gemas, itens ou pontos passa por aqui,
   e só o servidor executa: o celular apenas pede. */
'use strict';
const D = globalThis.DML;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const BR = 3 * 3600e3;                                   // virada do dia no horário de Brasília
const weekKey = now => { const d = new Date(now - BR), day = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - day); return d.toISOString().slice(0, 10) };
const eventActive = now => { const d = new Date(now - BR).getUTCDay(); return d === 0 || d === 5 || d === 6 };

/* ---------- loja ---------- */
const owns = (acc, id) => { const it = D.CATALOG[id]; return !!it && (!!it.free || acc.owned.includes(id)) };

function buy(acc, id, reqId, now = Date.now()) {
  if (typeof reqId !== 'string' || reqId.length < 8 || reqId.length > 40) return { error: 'Pedido inválido.' };
  if (acc.purchases.includes(reqId)) return { ok: true, repeated: true };    // mesmo pedido reenviado: não cobra de novo
  if (!Object.hasOwn(D.CATALOG, id)) return { error: 'Item inexistente.' };
  if (owns(acc, id)) return { error: 'Você já tem este item.' };
  const it = D.CATALOG[id];
  if (!it.shop) return { error: it.src ? `Este item não é vendido na loja. Como conseguir: ${D.SRC[it.src] || it.src}.` : 'Este item não está à venda.' };
  if (!D.inStock(id, now)) return { error: 'Este item não está na loja hoje. O catálogo muda todo dia à meia-noite (horário de Brasília).' };
  const p = D.priceOf(id, now);
  const have = p.cur === 'gems' ? acc.gems : acc.money;
  if (have < p.price) return { error: p.cur === 'gems' ? 'Gemas insuficientes.' : 'Dinheiro insuficiente.' };
  if (p.cur === 'gems') acc.gems -= p.price; else acc.money -= p.price;
  acc.owned.push(id);
  acc.purchases.push(reqId); if (acc.purchases.length > 200) acc.purchases.shift();
  return { ok: true, price: p.price, cur: p.cur };
}

function equip(acc, id) {
  if (typeof id !== 'string') return { error: 'Item inválido.' };
  if (id.startsWith('default:')) { const w = id.slice(8); if (!Object.hasOwn(D.WEAPONS, w)) return { error: 'Arma inexistente.' }; delete acc.eq.skins[w]; return { ok: true } }
  if (id.startsWith('kill:')) {   // skins liberadas por abates
    const [, key, w] = id.split(':'), s = D.KILLSKINS[key];
    if (!s || !Object.hasOwn(D.WEAPONS, w)) return { error: 'Skin inexistente.' };
    if (acc.stats.kills < s.kills) return { error: `Faltam ${s.kills - acc.stats.kills} abates em partidas online.` };
    acc.eq.skins[w] = 'kill:' + key; return { ok: true };
  }
  if (!Object.hasOwn(D.CATALOG, id) || !owns(acc, id)) return { error: 'Você ainda não tem este item.' };
  const it = D.CATALOG[id];
  if (it.cat === 'armas') acc.eq.weapon = it.ref;
  else if (it.cat === 'skins') acc.eq.skins[D.SKINS[it.ref].w] = it.ref;
  else if (it.cat === 'personagens') acc.eq.char = it.ref;
  else if (it.cat === 'uniformes') acc.eq.uniform = it.ref;
  else if (it.cat === 'capacetes') acc.eq.helmet = it.ref;
  else if (it.cat === 'mochilas') acc.eq.backpack = it.ref;
  else if (it.cat === 'mascaras') acc.eq.mask = it.ref;
  else if (it.cat === 'acessorios') acc.eq.acc = it.ref;
  else if (id.startsWith('ej:')) acc.eq.avatar = it.ref;
  else if (id.startsWith('nc:')) acc.eq.nameColor = it.ref;
  else if (it.cat !== 'emotes' && it.cat !== 'avatares' && it.cat !== 'banners') return { error: 'Item não equipável.' };
  return { ok: true };
}

/* ---------- missões ---------- */
function missionDefs(now) {
  const day = D.dayKey(now);
  let h = 7; for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const pool = D.MISSIONS.daily.slice(), daily = [];
  for (let i = 0; i < 3; i++) { h = (h * 1103515245 + 12345) >>> 0; daily.push(pool.splice((h >>> 8) % pool.length, 1)[0]) }
  return { daily, weekly: D.MISSIONS.weekly, event: eventActive(now) ? D.MISSIONS.event : null };
}
const mkey = (kind, id) => kind + ':' + id;
function rollMissions(acc, now) {
  const m = acc.missions, day = D.dayKey(now), week = weekKey(now);
  const drop = pre => { for (const k of Object.keys(m.progress)) if (k.startsWith(pre)) delete m.progress[k]; m.claimed = m.claimed.filter(k => !k.startsWith(pre)) };
  if (m.day !== day) { drop('daily:'); m.day = day }
  if (m.week !== week) { drop('weekly:'); drop('event:'); m.week = week }
}
function missionView(acc, now = Date.now()) {
  rollMissions(acc, now);
  const d = missionDefs(now), one = (kind, x) => ({ key: mkey(kind, x.id), kind, n: x.n, goal: x.goal, money: x.money || 0, gems: x.gems || 0, progress: Math.min(x.goal, acc.missions.progress[mkey(kind, x.id)] || 0), claimed: acc.missions.claimed.includes(mkey(kind, x.id)) });
  return [...d.daily.map(x => one('daily', x)), ...d.weekly.map(x => one('weekly', x)), ...(d.event ? [one('event', d.event)] : [])];
}
function progressMissions(acc, gain, now) {
  rollMissions(acc, now);
  const d = missionDefs(now), add = (kind, x) => { const k = mkey(kind, x.id); acc.missions.progress[k] = Math.min(x.goal, (acc.missions.progress[k] || 0) + (gain[x.key] || 0)) };
  d.daily.forEach(x => add('daily', x)); d.weekly.forEach(x => add('weekly', x)); if (d.event) add('event', d.event);
}
function claim(acc, key, now = Date.now()) {
  const m = missionView(acc, now).find(x => x.key === key);
  if (!m) return { error: 'Missão indisponível.' };
  if (m.claimed) return { error: 'Recompensa já recebida.' };
  if (m.progress < m.goal) return { error: 'Missão ainda não concluída.' };
  acc.missions.claimed.push(key); acc.money += m.money; acc.gems += m.gems;
  return { ok: true, money: m.money, gems: m.gems };
}

/* ---------- desempenho ---------- */
const score = p => p.rounds ? (p.dmg / 100 + p.k + p.a * .7 + p.surv * .5) / p.rounds : 0;
/* -1 (muito abaixo) a +1 (muito acima): compara com a média da partida e com a fatia de dano dentro da equipe,
   então abates sozinhos não decidem */
function performance(res, me) {
  const active = res.players.filter(p => p.rounds), avg = active.reduce((a, p) => a + score(p), 0) / (active.length || 1);
  const team = res.players.filter(p => p.team === me.team), tdmg = team.reduce((a, p) => a + p.dmg, 0);
  const share = tdmg ? me.dmg / tdmg : .25;
  return clamp((avg ? (score(me) - avg) / avg : 0) * .7 + (share - .25) * 1.4, -1, 1);
}
const isAfk = p => p.shots === 0 && p.dmg === 0 && p.moved < 12 * Math.max(1, p.rounds);
const outcome = (res, me) => res.winner < 0 ? 'd' : res.winner === me.team ? 'w' : 'l';

/* ---------- CS Rank ---------- */
function rankMatch(acc, res, me, ctx = {}) {
  const before = acc.rank.pts, tier = D.tierOf(before), R = D.RANKS[tier], r = outcome(res, me);
  const humans = res.players.filter(p => !p.bot || p.acc);
  const foes = humans.filter(p => p.team !== me.team && p.acc), mates = humans.filter(p => p.team === me.team && p.acc);
  const avg = l => l.length ? l.reduce((a, p) => a + p.rankPts, 0) / l.length : before;
  /* diferença de força: vencer quem está acima vale mais; perder para quem está abaixo custa mais */
  const expected = 1 / (1 + Math.pow(10, (avg(foes) - avg(mates)) / 1500));
  const strength = clamp(r === 'w' ? 2 * (1 - expected) : 2 * expected, .6, 1.4);
  const perf = performance(res, me);                                       // -1 a +1: abates, assistências, dano, participação e sobrevivência
  const floor = tier <= 3 ? .7 : tier >= 7 ? .45 : .55;                     // só bots do outro lado: vale menos, sobretudo no topo
  const humanF = floor + (1 - floor) * Math.min(4, foes.length) / 4;
  const repeated = foes.some(f => acc.recent.filter(m => m.includes(f.acc)).length >= 3), sameNet = !!ctx.sameNet;
  const exploitF = (repeated ? .5 : 1) * (sameNet ? .5 : 1);
  const afk = isAfk(me), floorPts = acc.rank.shield > 0 ? R.min : 0;        // recém-promovido: as 2 primeiras derrotas não rebaixam
  /* vitória: de ~60% a ~145% do valor da patente conforme o desempenho; derrota: o bom jogador perde menos (até ~55%) e o mau, mais (até 120%) */
  const winF = .62 + .42 * (perf + 1), lossF = clamp(1.2 - .325 * (perf + 1), .55, 1.2);
  let delta;
  if (afk) delta = r === 'w' ? 0 : -Math.round(R.loss * 1.5);
  else if (r === 'w') delta = Math.max(8, Math.round(R.gain * strength * winF * humanF * exploitF));
  else if (r === 'l') delta = -Math.max(5, Math.round(R.loss * strength * lossF));
  else delta = perf > 0 ? Math.round(R.gain * .2 * (perf + .2) * humanF * exploitF) : 0;
  const after = Math.max(floorPts, Math.max(0, before + delta));
  return { before, after, delta: after - before, res: r, parts: { base: r === 'l' ? -R.loss : R.gain, strength: +strength.toFixed(2), perf: +perf.toFixed(2), kills: me.k, assists: me.a, dmg: Math.round(me.dmg), shield: acc.rank.shield > 0 && r === 'l', humans: foes.length, humanF: +humanF.toFixed(2), repeated, sameNet, afk } };
}
function applyRank(acc, rr) {
  const t0 = D.tierOf(acc.rank.pts);
  acc.rank.pts = rr.after; acc.rank[rr.res]++; acc.rank.best = Math.max(acc.rank.best, rr.after);
  if (D.tierOf(rr.after) > t0) acc.rank.shield = 2; else if (rr.res === 'l' && acc.rank.shield > 0) acc.rank.shield--;
  let gems = 0;
  for (let t = 1; t <= D.tierOf(rr.after); t++) if (!acc.rank.paid.includes(t)) { acc.rank.paid.push(t); gems += D.RANKGEMS[t] }
  acc.gems += gems; return gems;
}
/* sair de uma partida ranqueada: conta derrota, perde mais pontos e fica um tempo sem poder procurar */
function abandon(acc, now = Date.now()) {
  const R = D.RANKS[D.tierOf(acc.rank.pts)], before = acc.rank.pts, after = Math.max(0, before - Math.round(R.loss * 1.75));
  acc.rank.pts = after; acc.rank.l++;
  acc.abandons = acc.abandons.filter(t => now - t < 86400e3); acc.abandons.push(now);
  acc.cooldown = now + [5, 15, 30, 60][Math.min(3, acc.abandons.length - 1)] * 60e3;
  addHistory(acc, { at: now, mode: 'csrank', res: 'abandono', rank: after - before });
  return { before, after, delta: after - before };
}

/* ---------- fim de partida ---------- */
const addHistory = (acc, h) => { acc.history.unshift(h); if (acc.history.length > 30) acc.history.length = 30 };

/* devolve o que o jogador ganhou; só partidas CS do servidor chegam aqui */
function settle(acc, res, me, ctx = {}, now = Date.now()) {
  const r = outcome(res, me), ranked = res.mode === 'csrank', counted = res.rounds >= 3, afk = isAfk(me);
  const out = { money: 0, gems: 0, rank: null, capped: false, xp: 0 };
  if (counted && !afk) {
    const foes = res.players.filter(p => p.team !== me.team && p.acc).length, perf = performance(res, me), E = D.ECON;
    const base = r === 'w' ? E.win : r === 'l' ? E.loss : E.draw;
    const raw = base + me.k * E.kill + me.a * E.assist + Math.min(E.dmgMax, me.dmg / E.dmgPer) + me.surv * E.surv + (perf > .45 ? E.mvp : 0) + Math.round(perf * E.perf);
    let money = Math.round(clamp(raw * (1 + D.tierOf(acc.rank.pts) * E.tier) * (foes ? 1 : .7), E.min, E.matchMax));
    const day = D.dayKey(now); if (acc.daily.day !== day) acc.daily = { day, money: 0, fw: false };
    const room = Math.max(0, D.ECON.dailyMax - acc.daily.money);
    if (money > room) { money = room; out.capped = true }
    acc.daily.money += money; acc.money += money; out.money = money;
    if (r === 'w' && !acc.daily.fw) { acc.daily.fw = true; acc.gems += D.ECON.firstWinGems; out.gems += D.ECON.firstWinGems; out.firstWin = true }
    progressMissions(acc, { matches: 1, wins: r === 'w' ? 1 : 0, kills: me.k, assists: me.a, damage: me.dmg, survived: me.surv }, now);
    const s = acc.stats; s.matches++; if (r === 'w') s.wins++; s.kills += me.k; s.deaths += me.d; s.assists += me.a; s.damage += me.dmg; s.hs += me.hsk;
    if (r === 'w') { s.streak++; s.best = Math.max(s.best, s.streak) } else if (r === 'l') s.streak = 0;
    out.xp = (r === 'w' ? 120 : r === 'l' ? 60 : 80) + Math.min(120, me.k * 8) + Math.min(60, me.a * 4) + Math.min(100, Math.floor(me.dmg / 40)) + (ranked ? 40 : 0);
    out.lvBefore = D.levelOf(acc.xp).lv; acc.xp += out.xp; out.lvAfter = D.levelOf(acc.xp).lv;
  }
  if (ranked && counted) {
    out.rank = rankMatch(acc, res, me, ctx);
    out.gems += applyRank(acc, out.rank);
    acc.recent.push(res.players.filter(p => p.team !== me.team && p.acc).map(p => p.acc)); if (acc.recent.length > 6) acc.recent.shift();
  } else if (counted) acc.normal[r]++;                      // CS Normal nunca mexe nos pontos de classificação
  addHistory(acc, { at: now, mode: res.mode, map: res.map, res: r, s: res.s, team: me.team, k: me.k, d: me.d, a: me.a, dmg: me.dmg, hs: me.hsk, xp: out.xp, money: out.money, gems: out.gems, rank: out.rank ? out.rank.delta : null });
  return out;
}

/* o que o próprio jogador recebe sobre a conta (sem segredos) */
const view = (acc, now = Date.now()) => ({
  id: acc.id, dml: acc.dml, kind: acc.google ? 'google' : 'guest', name: acc.name, user: acc.user, google: !!acc.google, pf: acc.pf, xp: acc.xp, level: D.levelOf(acc.xp), nameWait: Math.max(0, acc.nameAt + D.NAME.cooldown - now), created: acc.created,
  vch: acc.vch, luck: acc.royale.luck, royaleDaily: acc.royale.daily === D.dayKey(now), money: acc.money, gems: acc.gems, owned: acc.owned, eq: acc.eq, rank: { pts: acc.rank.pts, w: acc.rank.w, l: acc.rank.l, d: acc.rank.d, best: acc.rank.best },
  normal: acc.normal, stats: acc.stats, history: acc.history, missions: missionView(acc, now), cooldown: Math.max(0, acc.cooldown - now), cfg: acc.cfg, offers: D.offers(D.dayKey(now)), dailyLeft: Math.max(0, D.ECON.dailyMax - (acc.daily.day === D.dayKey(now) ? acc.daily.money : 0)), frag: acc.frag, incub: { n: acc.incub.n, pe: acc.incub.pe, pl: acc.incub.pl }, rot: D.nextRotation(now), now
});

module.exports = { buy, equip, owns, claim, missionView, missionDefs, progressMissions, performance, rankMatch, applyRank, abandon, settle, view, outcome, isAfk, weekKey };
