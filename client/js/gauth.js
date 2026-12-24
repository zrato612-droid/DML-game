/* Login com Google, lado do jogo. Quem conversa com o Google e decide quem é o jogador é o SERVIDOR (OAuth 2.0 + PKCE):
   aqui só se abre o link no navegador, mostra o código de conferência e espera o servidor dizer que terminou.
   Nenhum segredo, token do Google ou e-mail passa por este arquivo. Sem Firebase.
   Dentro do app (WebView) o Google bloqueia o login, então o link tem de abrir no navegador do aparelho:
   se o app não abrir sozinho, o jogador usa "Abrir no navegador" ou "Copiar link". Se o app for fechado pelo sistema
   enquanto o jogador está no navegador, o pareamento fica guardado e o jogo retoma a espera ao abrir de novo. */
'use strict';
const GA = (() => {
  const KEY = 'gpair', POLL = 1500;
  const ua = navigator.userAgent || '';
  /* WebView do Android ("; wv)") ou do iOS (sem "Safari" no agente) */
  const inApp = () => /; wv\)|\bwv\b/.test(ua) || (/iPhone|iPad|iPod/.test(ua) && !/Safari|CriOS|FxiOS/.test(ua)) || /WebIntoApp|FBAN|FBAV|Instagram|Line\//i.test(ua);
  const $ = s => document.querySelector(s);
  let run = null;

  const saved = () => { try { const p = JSON.parse(localStorage.getItem('dml_' + KEY) || 'null'); return p && p.until > Date.now() ? p : null } catch (e) { return null } };
  const keep = p => { try { p ? localStorage.setItem('dml_' + KEY, JSON.stringify(p)) : localStorage.removeItem('dml_' + KEY) } catch (e) {} };
  const intentUrl = url => { try { const u = new URL(url); return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.replace(':', '')};action=android.intent.action.VIEW;end` } catch (e) { return url } };
  const copy = async text => { try { await navigator.clipboard.writeText(text); return true } catch (e) { try { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok } catch (x) { return false } } };

  const cfg = () => Net.api('GET', '/api/config');

  /* mostra a espera e devolve a promessa do resultado; cancelar rejeita */
  function wait(pair, link) {
    return new Promise((ok, no) => {
      const box = $('#gpair'); let dead = false, timer = 0, opened = false;
      const finish = (fn, v) => { if (dead) return; dead = true; clearTimeout(timer); document.removeEventListener('visibilitychange', tick); box.classList.add('hide'); keep(null); run = null; fn(v) };
      const stat = t => { $('#gpStat').textContent = t };
      $('#gpCode').textContent = pair.code; $('#gpLink').textContent = pair.url; box.classList.remove('hide');
      $('#gpMsg').textContent = inApp() ? 'O Google não deixa entrar dentro do app. Abra o link no navegador do aparelho, entre com sua conta e volte para cá.' : 'Abrimos o Google em outra aba. Entre com sua conta e volte para cá.';
      $('#gpChrome').classList.toggle('hide', !(inApp() && /Android/.test(ua)));
      const open = () => { try { const w = window.open(pair.url, '_blank'); opened = !!w; if (!w) stat('O navegador bloqueou a janela. Toque em "Abrir no navegador" ou copie o link.') } catch (e) { stat('Toque em "Copiar link" e cole no navegador.') } };
      $('#gpOpen').onclick = open;
      $('#gpChrome').onclick = () => { location.href = intentUrl(pair.url) };
      $('#gpCopy').onclick = async () => { stat(await copy(pair.url) ? 'Link copiado. Cole no navegador.' : 'Não consegui copiar. Toque e segure o link para copiar.') };
      $('#gpCancel').onclick = () => { Net.api('POST', '/api/google/cancel', { pairId: pair.pairId, secret: pair.secret }).catch(() => {}); finish(no, Object.assign(new Error('Login cancelado.'), { cancelled: true })) };
      const tick = async () => {
        if (dead) return; clearTimeout(timer);
        if (Date.now() > pair.until) return finish(no, new Error('O tempo para entrar com o Google acabou. Tente de novo.'));
        try {
          const r = await Net.api('POST', '/api/google/poll', { pairId: pair.pairId, secret: pair.secret }, 8000);
          if (dead) return;
          if (r.status === 'done') return finish(ok, r.result);
          if (r.status === 'error') return finish(no, new Error(r.error || 'O Google não deixou entrar.'));
          if (r.status === 'expired') return finish(no, new Error('O tempo para entrar com o Google acabou. Tente de novo.'));
          stat(r.status === 'google' ? 'Quase lá: conclua no Google e volte para cá.' : 'Aguardando você entrar no navegador…');
        } catch (e) { if (!dead) stat('Sem conexão por um instante… tentando de novo.') }
        timer = setTimeout(tick, POLL);
      };
      document.addEventListener('visibilitychange', () => { if (!document.hidden) tick() });
      stat('Aguardando você entrar no navegador…'); if (!inApp()) open(); timer = setTimeout(tick, POLL);
    });
  }

  /* começa um login (ou o vínculo de um convidado com o Google) */
  async function login({ link = false } = {}) {
    if (run) throw new Error('Já existe um login com o Google em andamento.');
    const c = await cfg(); if (!c.google) throw new Error('O login com Google ainda não foi configurado neste servidor. O administrador precisa definir GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET (veja o README).');
    const p = await Net.api('POST', '/api/google/start', link ? { link: true } : {});
    const pair = Object.assign({}, p, { until: Date.now() + p.expiresIn * 1000, link });
    keep(pair); run = wait(pair, link);
    const r = await run;
    if (!link) Net.adopt(r); return r;
  }
  /* o app foi recarregado no meio do login: continua esperando o mesmo pareamento */
  async function resume() {
    const p = saved(); if (!p || run || !Net.base()) return null;
    try { run = wait(p, p.link); const r = await run; if (!p.link) Net.adopt(r); return { result: r, link: p.link } } catch (e) { return { error: e } }
  }
  return { login, resume, inApp, get busy() { return !!run } };
})();
