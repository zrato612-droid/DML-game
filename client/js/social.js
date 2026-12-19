/* Amigos e grupo (squad) no cliente. O servidor decide tudo; aqui só guardamos o último estado recebido
   (lista via HTTP, mudanças em tempo real via WebSocket) e avisamos as telas. */
'use strict';

const Soc = (() => {
  const st = { friends: [], inc: [], out: [], max: 100, party: null, invites: [], loaded: false };
  const subs = new Set();
  let off = null, timer = 0;
  const emit = what => { for (const f of subs) try { f(what) } catch (e) { console.error(e) } };
  const apply = r => { if (!r) return; st.friends = r.friends || []; st.inc = r.inc || []; st.out = r.out || []; st.max = r.max || 100; st.loaded = true; emit('friends') };
  async function load() { try { apply(await Net.social()) } catch (e) {} }
  const rankOrd = c => c.tier || 0;
  const find = dml => st.friends.find(f => f.dml === dml);

  function onMsg(m) {
    switch (m.type) {
      case 'social':
        if (m.what === 'presence') { const f = find(m.dml); if (f) { f.status = m.status; if (m.seen) f.seen = m.seen; emit('friends') } }
        else if (m.what === 'request') { load(); toast(`${m.from.name} quer ser seu amigo`); emit('notify') }
        else if (m.what === 'friend') { load(); toast('Pedido aceito: novo amigo!') }
        else load();
        return;
      case 'party': st.party = m.party || null; emit('party'); return;
      case 'invite': {
        st.invites = st.invites.filter(i => i.id !== m.id);
        st.invites.push({ id: m.id, from: m.from, mode: m.mode, size: m.size, until: Date.now() + (m.ms || 60000) });
        emit('invite'); return;
      }
      case 'invite_end': st.invites = st.invites.filter(i => i.id !== m.id); emit('invite'); return;
      case 'party_note': toast(m.msg); return;
      case 'net': if (m.state === 'back') load(); return;
    }
  }
  /* liga ao WebSocket da conta; chamado depois do login e ao carregar uma conta salva */
  function start() {
    if (off) return load();
    off = Net.on(onMsg);
    clearInterval(timer); timer = setInterval(() => { const n = Date.now(), len = st.invites.length; st.invites = st.invites.filter(i => i.until > n); if (st.invites.length !== len) emit('invite') }, 1000);
    return load();
  }
  function stop() { if (off) off(); off = null; clearInterval(timer); st.friends = []; st.inc = []; st.out = []; st.party = null; st.invites = []; st.loaded = false; emit('friends'); emit('party'); emit('invite') }
  const act = async (what, dml) => { const r = await Net.friend(what, dml); apply(r.social); return r };

  return {
    st, start, stop, load, find,
    on: f => { subs.add(f); return () => subs.delete(f) },
    add: dml => act('add', dml), accept: dml => act('accept', dml), decline: dml => act('decline', dml), cancel: dml => act('cancel', dml), remove: dml => act('remove', dml),
    search: async q => (await Net.search(q)).results,
    invite: (dml, size, mode) => Net.send({ type: 'party_invite', dml, size, mode }),
    respond: (id, accept) => { Net.send({ type: 'party_respond', id, accept }); st.invites = st.invites.filter(i => i.id !== id); emit('invite') },
    leave: () => Net.send({ type: 'party_leave' }),
    kick: dml => Net.send({ type: 'party_kick', dml }),
    setSize: n => Net.send({ type: 'party_size', n }),
    setMode: mode => Net.send({ type: 'party_mode', mode }),
    status: f => f.status || 'offline',
    isLeader: () => !!(st.party && st.party.members.find(x => x.leader && Net.profile && x.dml === Net.profile.dml)),
    get inParty() { return !!(st.party && st.party.members.length > 1) }
  };
})();
