/* Firebase. Dois projetos, cada um com uma função:
   · dmlgoog         → login com Google (Authentication). O navegador só obtém o token; quem decide é o servidor do jogo.
   · dmlcrossfire    → Realtime Database das salas e da partida rápida (login anônimo só para o banco aceitar o aparelho).
   Os módulos vêm do CDN do Google quando são usados pela primeira vez; sem internet nada aqui quebra o jogo offline.
   As chaves abaixo são identificadores públicos de app web (não são segredo): a segurança está nas regras do banco
   (database.rules.json), nos domínios autorizados do Authentication e na validação do token no servidor. */
'use strict';
const FB = (() => {
  const VER = '13.5.1', CDN = `https://www.gstatic.com/firebasejs/${VER}/`;
  const CFG = {
    auth: { apiKey: 'AIzaSyCey99bknCEUZWzd4RbjOhj3t_iTko73Dg', authDomain: 'dmlgoog.firebaseapp.com', projectId: 'dmlgoog', appId: '1:15924129142:web:9678448eada553ab0e5e57' },
    db: { apiKey: 'AIzaSyCVN3EPaLA74NkeN8nu-iTYs2szgdW_rso', authDomain: 'dmlcrossfire-6b049.firebaseapp.com', databaseURL: 'https://dmlcrossfire-6b049-default-rtdb.firebaseio.com', projectId: 'dmlcrossfire-6b049', appId: '1:284132390366:web:788e2c0c3695436188d94f' }
  };
  const fail = (msg, e) => Object.assign(new Error(msg), { code: e && e.code, cause: e });
  const denied = e => /PERMISSION/i.test((e && (e.code || e.message)) || '');
  const rulesMsg = 'O Firebase recusou o acesso. Confira se as regras do banco (firebase/database.rules.json) foram publicadas no projeto dmlcrossfire.';
  const timeout = (p, ms, msg) => new Promise((ok, no) => { const t = setTimeout(() => no(fail(msg)), ms); p.then(v => { clearTimeout(t); ok(v) }, e => { clearTimeout(t); no(e) }) });

  const mods = {}, apps = {};
  const mod = n => mods[n] || (mods[n] = timeout(import(CDN + 'firebase-' + n + '.js'), 20000, 'O Firebase não carregou. Verifique a internet.').catch(e => { delete mods[n]; throw fail('O Firebase não carregou. Verifique a internet.', e) }));
  const app = kind => apps[kind] || (apps[kind] = mod('app').then(m => m.initializeApp(CFG[kind], 'dml-' + kind)));

  /* ---------- login com Google ---------- */
  function googleError(e) {
    const c = e && e.code || '';
    if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request') return fail('Login cancelado.', e);
    if (c === 'auth/popup-blocked') return fail('O navegador bloqueou a janela do Google. Permita pop-ups para este site e toque de novo.', e);
    if (c === 'auth/operation-not-supported-in-this-environment') return fail('Este navegador não permite o login do Google aqui. Abra o jogo pelo endereço do servidor (https) no Chrome.', e);
    if (c === 'auth/unauthorized-domain') return fail(`O endereço ${location.hostname || 'deste arquivo'} não está autorizado no Firebase. No projeto dmlgoog: Authentication > Settings > Authorized domains.`, e);
    if (c === 'auth/operation-not-allowed') return fail('O login com Google não está ativado no projeto dmlgoog (Authentication > Sign-in method).', e);
    if (c === 'auth/network-request-failed') return fail('Sem internet para falar com o Google.', e);
    return e && /carregou|internet/.test(e.message) ? e : fail('Falha no login do Google' + (c ? ' (' + c + ')' : '') + '.', e);
  }
  /* abre a janela do Google e devolve o token de identificação (quem valida é o servidor do jogo) */
  async function google() {
    try {
      const [A, a] = await Promise.all([mod('auth'), app('auth')]);
      const auth = A.getAuth(a), prov = new A.GoogleAuthProvider();
      prov.setCustomParameters({ prompt: 'select_account' });
      const cred = await A.signInWithPopup(auth, prov);
      const token = await cred.user.getIdToken(true);
      A.signOut(auth).catch(() => {});                 // o jogo usa a própria sessão; não deixa o login do Google guardado no navegador
      return token;
    } catch (e) { throw googleError(e) }
  }

  /* ---------- banco em tempo real ---------- */
  let dbp = null, offset = 0;
  function dbError(e) {
    const c = e && e.code || '';
    if (c === 'auth/operation-not-allowed' || c === 'auth/admin-restricted-operation') return fail('Ative o login anônimo no projeto dmlcrossfire (Authentication > Sign-in method > Anônimo).', e);
    if (c === 'auth/network-request-failed') return fail('Sem conexão com o Firebase.', e);
    return e && /Firebase|internet|conexão/.test(e.message) ? e : fail('Não foi possível entrar no Firebase' + (c ? ' (' + c + ')' : '') + '.', e);
  }
  /* devolve { d: módulo do banco, db, uid, ref(path) } já autenticado */
  function db() {
    if (dbp) return dbp;
    return dbp = (async () => {
      const [A, D2, a] = await Promise.all([mod('auth'), mod('database'), app('db')]);
      const auth = A.getAuth(a);
      if (auth.authStateReady) await timeout(auth.authStateReady(), 10000, 'Sem conexão com o Firebase.');
      if (!auth.currentUser) await timeout(A.signInAnonymously(auth), 15000, 'Sem conexão com o Firebase.');
      const base = D2.getDatabase(a);
      D2.onValue(D2.ref(base, '.info/serverTimeOffset'), s => { offset = +s.val() || 0 });
      return { d: D2, db: base, uid: auth.currentUser.uid, ref: p => D2.ref(base, p) };
    })().catch(e => { dbp = null; throw dbError(e) });
  }
  return { google, db, timeout, denied, rulesMsg, now: () => Date.now() + offset, CFG };
})();
