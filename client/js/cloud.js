/* Configurações e HUD personalizado acompanham a CONTA: o servidor guarda (validando e limitando) e outro aparelho recebe ao entrar.
   O navegador continua guardando uma cópia local para abrir rápido/offline, mas a conta é a dona.
   Fica no aparelho (não vai para a conta): endereço do servidor, gráficos e FPS (cada celular é diferente). */
'use strict';
const CLOUD = (() => {
  let timer = 0, at = LS('cfgAt', 0), pushing = false;
  const owner = () => LS('cfgOwner', null);
  const dirty = () => LS('cfgDirty', false);
  const keys = () => [...Object.keys(D.CFG.num), ...D.CFG.bool, ...Object.keys(D.CFG.enum), ...D.CFG.color];
  const pick = () => { const set = {}; for (const k of keys()) if (S[k] !== undefined) set[k] = S[k]; return { set, hud: Controls.huds() } };
  const has = () => !!(Net.profile && Net.profile.id && Net.base());

  /* algo mudou (configuração ou HUD): envia daqui a pouco, agrupando mudanças seguidas */
  function touch() {
    if (!has()) return; SV('cfgDirty', true); SV('cfgOwner', Net.profile.id);
    clearTimeout(timer); timer = setTimeout(push, 1500);
  }
  async function push() {
    if (!has() || pushing) { if (has()) timer = setTimeout(push, 2000); return }
    pushing = true; const sent = JSON.stringify(pick());
    try {
      const r = await Net.api('POST', '/api/cfg', JSON.parse(sent));
      at = r.at; SV('cfgAt', at); SV('cfgOwner', Net.profile.id);
      if (JSON.stringify(pick()) === sent) SV('cfgDirty', false); else timer = setTimeout(push, 500);        // mudou durante o envio: manda de novo
    } catch (e) { timer = setTimeout(push, e && e.offline ? 15000 : 60000) }
    finally { pushing = false }
  }
  function apply(c) {
    const d = D.cleanCfg(c);
    for (const k in d.set) S[k] = d.set[k];
    SV('set', S); SV('hud', d.hud);
    try { Controls.reload(); HUD.applyCross(); MUS.apply() } catch (e) { console.error(e) }
  }
  /* depois de entrar: se este aparelho tem mudanças ainda não enviadas dessa mesma conta, elas valem; senão vale o que está na conta */
  function pull(p) {
    if (!p || !p.id) return;
    const mine = owner() === p.id, c = p.cfg;
    if (mine && dirty()) return push();
    if (c && (c.at !== at || !mine)) { apply(c); at = c.at; SV('cfgAt', at); SV('cfgOwner', p.id); SV('cfgDirty', false); return }
    if (!c) { SV('cfgOwner', p.id); SV('cfgDirty', true); push() }                       // conta sem configurações guardadas: leva as deste aparelho
    else SV('cfgOwner', p.id);
  }
  const forget = () => { clearTimeout(timer); SV('cfgAt', 0); SV('cfgDirty', false); SV('cfgOwner', null); at = 0 };
  return { touch, pull, push, forget, pick };
})();
