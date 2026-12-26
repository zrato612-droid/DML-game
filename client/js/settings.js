/* Configurações: abas na lateral esquerda, conteúdo à direita. Cada ajuste é gravado na hora (localStorage deste aparelho);
   SALVAR confirma e volta, PADRÃO restaura só a aba aberta. */
'use strict';

const SET = (() => {
  let tab = 'basic', fns = [], pingTxt = '…';
  const TABS = [['basic', 'BÁSICO', 'gear'], ['ctrl', 'CONTROLES', 'sprint'], ['sens', 'SENSIBILIDADE', 'target'], ['gfx', 'GRÁFICOS', 'eye'], ['aud', 'ÁUDIO', 'star'], ['acc', 'CONTA', 'soldier']];
  const ON_OFF = [[true, 'ATIVADO'], [false, 'DESATIVADO']];
  /* padrões por aba (PADRÃO restaura só estes) */
  const DEF = {
    basic: { uiScale: 1, mini: 'rot', showFps: false, showPing: false, vib: true, notif: true },
    ctrl: { joyMode: 'fixed', joySens: .5, inv: false, fp: false, xhStyle: 1, xhSize: 1, xhColor: '#ffffff', xhOp: 1 },
    sens: { sensAll: 50, sensCam: 50, sensAim: 29, sensRed: 29, sens2x: 25, sens4x: 20, sensSniper: 8, assist: true },
    gfx: { q: 'auto', fps: 60, gx: {} },
    aud: { vol: 1, mus: .35, sfx: .7, mute: false, musMatch: 'low' }
  };
  const gset = (k, v) => { S[k] = v; saveSet(); if (k.startsWith('xh')) HUD.applyCross(); if (k === 'vol' || k === 'mus' || k === 'mute' || k === 'musMatch') MUS.apply() };
  const P = () => UI.P();
  const SW = ['#ffffff', '#39ff6a', '#ff4a4a', '#27e4ff', '#ffe03a', '#ff5cf0', '#ff9a2a'];

  const bool = (k, label, note, after) => ({ t: 'seg', k, label, note, opts: ON_OFF, get: () => !!S[k], after });
  /* voz da equipe: estado real do aparelho (suporte, permissão, canal atual) + preferências */
  function voiceRows() {
    const v = VOICE.info();
    const val = !v.supported ? 'Indisponível' : v.mic ? 'Microfone ligado' : v.reason ? 'Sem microfone' : 'Pronta';
    const note = !v.supported ? v.why : v.reason ? v.reason : 'Fale com a sua equipe nas partidas online (CS Normal e CS Rank) e com o seu grupo no lobby. Só quem é da equipe/grupo ouve. O microfone só liga quando você toca no botão de microfone.';
    return [{ t: 'info', label: 'Voz da equipe', val, note },
      bool('spkOn', 'Ouvir a voz dos colegas', 'Desligue para silenciar toda a voz sem sair do canal.', v => VOICE.setSpeaker(v)),
      bool('micOn', 'Ligar o microfone ao entrar na voz', 'O aparelho pede a permissão do microfone. Desligado: você entra só ouvindo e liga o microfone pelo botão.', v => { if (!v) VOICE.setMic(false) })];
  }
  const pctOf = (k, lo = 0, hi = 1) => ({ get: () => Math.round((S[k] - lo) / (hi - lo) * 100), set: v => gset(k, lo + v / 100 * (hi - lo)) });
  const sensRow = (k, label, note) => ({ t: 'rng', label, note, min: 0, max: 100, step: 1, get: () => S[k], set: v => gset(k, v), fmt: v => v });

  function rows() {
    const p = P(), R = [];
    if (tab === 'basic') {
      R.push({ t: 'head', label: 'CONFIGURAÇÕES GERAIS' },
        { t: 'info', label: 'Idioma', val: 'Português (BR)', note: 'O jogo está disponível só em português por enquanto.' },
        { t: 'seg', label: 'Tamanho da interface', opts: [[.88, 'PEQUENO'], [1, 'MÉDIO'], [1.14, 'GRANDE']], get: () => { const v = +S.uiScale || 1; return v < .94 ? .88 : v > 1.07 ? 1.14 : 1 }, custom: v => { gset('uiScale', v); UIS.apply(); render() }, note: 'Menus, placar e HUD têm o mesmo tamanho em qualquer celular (proporcional à tela). MÉDIO é o padrão; o jogador ainda move e redimensiona os botões no editor de HUD.' },
        { t: 'seg', k: 'mini', label: 'Minimapa', opts: [['rot', 'ROTATIVO'], ['fix', 'FIXO']], get: () => S.mini, note: 'Rotativo gira com a câmera; fixo mantém o norte para cima.' },
        bool('showFps', 'Mostrar FPS', 'Contador de quadros por segundo na partida.'),
        bool('showPing', 'Mostrar ping', 'Latência até o servidor na partida (partidas online).'),
        bool('vib', 'Vibração', 'Vibra ao ser atingido e ao abater (se o aparelho permitir).', v => { if (v && navigator.vibrate) navigator.vibrate(60) }),
        bool('notif', 'Notificações', 'Avisos de convite para grupo durante o lobby.', v => { if (!v) { Soc.st.invites.length && SCR.renderInvites() } else SCR.renderInvites() }),
        { t: 'head', label: 'TELA' },
        { t: 'btn', label: 'Tela cheia', note: 'Ajuda a manter o jogo na horizontal e esconde as barras do navegador.', text: document.fullscreenElement ? 'SAIR DA TELA CHEIA' : 'ENTRAR EM TELA CHEIA', fn: async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); SCR.lockLandscape() } } catch (e) { toast('O navegador não permitiu a tela cheia.') } setTimeout(render, 200) } },
        { t: 'head', label: 'CONEXÃO' },
        { t: 'html', label: 'Servidor', html: `<input id="stSrv" type="text" placeholder="(este site)" value="${esc(S.srv || '')}" autocomplete="off" autocapitalize="off" spellcheck="false" style="width:min(260px,40vw)"><button id="stSrvGo">APLICAR</button>`, note: 'Deixe vazio para usar o servidor deste site. Ao aplicar, o jogo reconecta.' },);
    } else if (tab === 'ctrl') {
      const dyn = S.joyMode === 'dynamic';
      R.push({ t: 'head', label: 'ANALÓGICO' },
        { t: 'seg', k: 'joyMode', label: 'Tipo de analógico', opts: [['fixed', 'FIXO'], ['dynamic', 'DINÂMICO']], get: () => S.joyMode === 'dynamic' ? 'dynamic' : 'fixed', after: () => Controls.applyLayout(), note: dyn ? 'Dinâmico: aparece onde você toca, na metade esquerda da tela.' : 'Fixo: fica sempre no mesmo lugar (arraste no editor do HUD para mudar a posição).' },
        { t: 'rng', label: 'Tamanho do analógico', min: 60, max: 180, step: 5, get: () => Math.round(Controls.getProp('joy', 's') * 100), set: v => Controls.setProp('joy', 's', v / 100), fmt: v => v + '%' },
        { t: 'rng', label: 'Transparência do analógico', min: 20, max: 100, step: 5, get: () => Math.round(Controls.getProp('joy', 'o') * 100), set: v => Controls.setProp('joy', 'o', v / 100), fmt: v => v + '%', note: '100% = totalmente visível.' },
        { t: 'rng', label: 'Sensibilidade do analógico', min: 0, max: 100, step: 1, get: () => Math.round(S.joySens * 100), set: v => gset('joySens', v / 100), fmt: v => v, note: 'Quanto menor, mais longe você precisa arrastar para correr.' },
        { t: 'head', label: 'BOTÕES E HUD' },
        { t: 'btn', label: 'Personalizar HUD', note: 'Tela própria para arrastar botões, mudar tamanho e transparência de cada um (3 layouts).', text: 'ABRIR EDITOR', cls: 'gold', fn: () => Controls.openEditor() },
        { t: 'seg', label: 'Layout em uso', opts: [['A', 'LAYOUT 1'], ['B', 'LAYOUT 2'], ['C', 'LAYOUT 3']], get: () => Controls.layout, custom: v => { Controls.useLayout(v); Controls.save() } },
        { t: 'head', label: 'CÂMERA E VISÃO' },
        bool('inv', 'Inverter eixo vertical', 'Arrastar para cima olha para baixo.'),
        bool('fp', 'Primeira pessoa', 'Câmera dentro do personagem (tecla V no computador).'),
        { t: 'info', label: 'Auto-coleta', val: 'Não se aplica', note: 'No CS não há itens no chão: o equipamento é comprado na fase de compras.' },
        { t: 'head', label: 'MIRA (CROSSHAIR)' },
        { t: 'html', label: 'Formato', cls: 'col', html: `<div class="xhs">${Art.XH.map((n, i) => `<button data-xh="${i + 1}" class="xh${S.xhStyle === i + 1 ? ' on' : ''}" title="${n}" aria-label="${n}"><span class="xhpv">${Art.crosshair(i + 1, S.xhColor, 1, 46)}</span><small>${n}</small></button>`).join('')}</div>` },
        { t: 'rng', label: 'Tamanho da mira', min: 50, max: 200, step: 5, get: () => Math.round(S.xhSize * 100), set: v => gset('xhSize', v / 100), fmt: v => v + '%' },
        { t: 'rng', label: 'Transparência da mira', min: 20, max: 100, step: 5, get: () => Math.round(S.xhOp * 100), set: v => gset('xhOp', v / 100), fmt: v => v + '%' },
        { t: 'html', label: 'Cor da mira', html: `<div class="swr">${SW.map(c => `<button data-xhc="${c}" class="sw${S.xhColor === c ? ' on' : ''}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('')}</div><span class="xhprev">${Art.crosshair(S.xhStyle, S.xhColor, S.xhOp, Math.round(46 * S.xhSize))}</span>` });
    } else if (tab === 'sens') {
      R.push({ t: 'head', label: 'SENSIBILIDADE (0 A 100)' },
        sensRow('sensAll', 'Geral', 'Multiplica todas as outras. 50 = padrão.'),
        sensRow('sensCam', 'Câmera', 'Girar a câmera sem mirar.'),
        sensRow('sensAim', 'Mirando', 'Mira de ferro e mirar com qualquer arma sem luneta.'),
        sensRow('sensRed', 'Red Dot', 'Armas com mira de ponto vermelho, ao mirar.'),
        sensRow('sens2x', 'Mira 2x', 'Armas com luneta 2x, ao mirar.'),
        sensRow('sens4x', 'Mira 4x', 'Armas com luneta 4x, ao mirar.'),
        sensRow('sensSniper', 'Sniper', 'Sniper com luneta, ao mirar.'),
        { t: 'head', label: 'ASSISTÊNCIA DE MIRA' },
        bool('assist', 'Assistência de mira fraca', 'Reduz um pouco a velocidade da câmera quando a mira passa perto de um inimigo visível. Não trava no alvo e não funciona através de paredes.'));
    } else if (tab === 'gfx') {
      const g = S.gx || {}, gx = (k, label, opts, note) => ({ t: 'seg', label, note, opts: [['', 'AUTO'], ...opts], get: () => g[k] || '', custom: v => { const o = Object.assign({}, S.gx); if (v) o[k] = v; else delete o[k]; S.gx = o; saveSet(); UI.applyQuality() } });
      R.push({ t: 'head', label: 'QUALIDADE GRÁFICA' },
        { t: 'info', label: 'Seu aparelho', val: `${DEV.mem ? DEV.mem + ' GB' : 'RAM ?'} · ${DEV.cpu || '?'} núcleos`, note: `GPU: ${esc(DEV.gpu || 'não informada')}${DEV.soft ? ' (por software)' : ''}. Pontuação ${DEV.score}/100 → nível sugerido: ${QUALITY[DEV.level].n}${DEV.why.length ? ' (' + esc(DEV.why.join(', ')) + ')' : ''}.` },
        { t: 'seg', label: 'Nível', opts: [['auto', 'AUTO'], [0, 'MÍNIMA'], [1, 'SUAVE'], [2, 'PADRÃO'], [3, 'ALTO'], [4, 'ULTRA']], get: () => S.q === 'auto' ? 'auto' : +S.q, custom: v => { S.q = v; saveSet(); UI.applyQuality() }, note: S.q === 'auto' ? `Automático: começa pelo seu aparelho e ajusta pelo FPS e pela memória livre (agora: ${QUALITY[qTier()].n}). MÍNIMA é para 1 GB de RAM, SUAVE para 2 GB.` : `Nível fixo: ${QUALITY[qTier()].n}. Escolha AUTO para o jogo se ajustar sozinho.` },
        { t: 'seg', label: 'Limite de FPS', opts: [[30, '30'], [45, '45'], [60, '60'], [90, '90'], [0, 'MÁX']], get: () => S.fps | 0, set: v => gset('fps', v), note: 'Menos FPS poupa bateria e esquenta menos o aparelho.' },
        { t: 'head', label: 'DETALHES (AUTO = DO NÍVEL ESCOLHIDO)' },
        gx('shadow', 'Sombras', [['off', 'DESLIG.'], ['low', 'BAIXA'], ['mid', 'MÉDIA'], ['high', 'ALTA']]),
        gx('tex', 'Texturas', [['low', 'BAIXA'], ['mid', 'MÉDIA'], ['high', 'ALTA'], ['ultra', 'ULTRA']], 'Texturas maiores usam mais memória.'),
        gx('fx', 'Efeitos', [['low', 'BAIXOS'], ['mid', 'MÉDIOS'], ['high', 'ALTOS']], 'Fumaça, faíscas, marcas de tiro e partículas.'),
        gx('far', 'Distância de renderização', [['short', 'CURTA'], ['mid', 'MÉDIA'], ['long', 'LONGA']]),
        gx('detail', 'Qualidade dos modelos', [['low', 'BAIXA'], ['mid', 'MÉDIA'], ['high', 'ALTA']], 'Quantidade de detalhes nos personagens e armas.'));
    } else if (tab === 'aud') {
      R.push({ t: 'head', label: 'VOLUME' },
        Object.assign({ t: 'rng', label: 'Volume geral', min: 0, max: 100, step: 1, fmt: v => v }, pctOf('vol')),
        Object.assign({ t: 'rng', label: 'Música', min: 0, max: 100, step: 1, fmt: v => v }, pctOf('mus')),
        Object.assign({ t: 'rng', label: 'Efeitos sonoros', min: 0, max: 100, step: 1, fmt: v => v }, pctOf('sfx')),
        bool('mute', 'Silenciar tudo', 'Desliga música e efeitos sem mudar os volumes.'),
        { t: 'seg', k: 'musMatch', label: 'Música durante a partida', opts: [['off', 'DESLIGADA'], ['low', 'BAIXA'], ['on', 'NORMAL']], get: () => S.musMatch, note: 'No lobby e nos menus a música toca normalmente.' },
        ...voiceRows());
      if (typeof MUS !== 'undefined' && MUS.rows) R.push(...MUS.rows());
    } else if (tab === 'acc') {
      const guest = p && p.kind === 'guest', prot = p && p.user;
      R.push({ t: 'head', label: 'CONTA E CONEXÃO' });
      if (!p) R.push({ t: 'info', label: 'Sem conta', val: 'Offline', note: 'Entre na sua conta para ver seus dados. Você ainda pode jogar offline.' }, { t: 'btn', label: 'Entrar', text: 'IR PARA O LOGIN', cls: 'gold', fn: () => UI.logout() });
      else {
        R.push({ t: 'info', label: guest ? 'Conta de convidado' : 'Conectado com: Google', val: esc(p.name), note: `ID do jogador: ${p.dml} · Ping atual: ${pingTxt}` },
          { t: 'btn', label: 'DML ID', text: 'COPIAR ' + p.dml, fn: () => SCR.copy(p.dml, 'ID copiado: ' + p.dml) },
          { t: 'info', label: 'Nível e patente', val: `Nível ${p.level.lv} · ${D.RANKS[D.tierOf(p.rank.pts)].n}`, note: 'Criada em ' + new Date(p.created).toLocaleDateString('pt-BR') });
        if (guest) R.push({ t: 'btn', label: 'Vincular conta Google', note: 'Seu progresso (nível, itens, moedas, amigos) passa a pertencer à conta Google. Só funciona se esse Google ainda não tiver uma conta no jogo.', text: 'VINCULAR GOOGLE', cls: 'gold', fn: async () => { await UI.googleLink(); render() } },
          { t: 'html', label: prot ? `Usuário e senha: ${esc(prot)}` : 'Proteger com usuário e senha', html: `<input id="acUser" type="text" placeholder="usuário" maxlength="20" autocomplete="off" autocapitalize="off" style="width:130px"><input id="acPass" type="password" placeholder="senha" maxlength="40" autocomplete="new-password" style="width:130px"><button id="acSave">${prot ? 'TROCAR' : 'SALVAR'}</button>`, note: 'Permite entrar de novo neste ou em outro aparelho sem o Google.' });
        R.push({ t: 'head', label: 'SESSÃO' },
          { t: 'btn', label: 'Sair da conta', note: guest && !prot ? 'ATENÇÃO: esta conta de convidado não está vinculada ao Google nem tem usuário e senha. Se sair, você pode perder o acesso a ela.' : 'Você volta para a tela de login. O progresso fica salvo na conta.', text: 'SAIR DA CONTA', cls: 'danger', fn: () => SCR.confirm('SAIR DA CONTA', guest && !prot ? `<p><b>Esta conta de convidado não está vinculada.</b> Se você sair, o acesso a ela pode ser perdido para sempre (nível, itens e moedas).</p><p>Vincule o Google antes de sair, ou saia mesmo assim.</p>` : '<p>Sair desta conta?</p>', 'SAIR', () => { UI.logout() }, !!(guest && !prot)) },
          { t: 'btn', label: 'Excluir conta', note: 'Apaga a conta e todo o progresso. O DML ID nunca será dado a outra pessoa.', text: 'EXCLUIR…', cls: 'danger', fn: delAccount });
      }
      R.push({ t: 'head', label: 'SOBRE' }, { t: 'info', label: 'DML: CROSSFIRE', val: 'Versão 1.1', note: 'Termos de Serviço e Política de Privacidade abaixo.' },
        { t: 'html', label: 'Documentos', html: '<button data-act="terms">TERMOS</button><button data-act="privacy">PRIVACIDADE</button>' });
    }
    return R;
  }

  function delAccount() {
    SCR.modal({ title: 'EXCLUIR CONTA', html: '<p>Isso apaga <b>tudo</b>: nível, itens, moedas, amigos e histórico. Não dá para desfazer.</p><p>Digite <b>EXCLUIR</b> para confirmar:</p><input id="delTxt" type="text" autocomplete="off" autocapitalize="characters" style="width:100%">', buttons: [{ t: 'CANCELAR' }, { t: 'EXCLUIR PARA SEMPRE', cls: 'danger', fn: async () => {
      if (($('#delTxt').value || '').trim() !== 'EXCLUIR') { toast('Digite EXCLUIR para confirmar'); return false }
      try { await Net.deleteAccount(); toast('Conta excluída'); UI.logout() } catch (e) { toast(e.message); return false }
    } }] });
  }

  function rowHtml(r) {
    const n = r.note ? `<small>${r.note}</small>` : '';
    if (r.t === 'head') return `<div class="sech">${r.label}</div>`;
    if (r.t === 'info') return `<div class="srow"><span>${r.label}${n}</span><b>${r.val}</b></div>`;
    if (r.t === 'seg') { const cur = r.get(); return `<div class="srow"><span>${r.label}${n}</span><div class="seg">${r.opts.map(([v, l]) => `<button data-sg="${fns.push(r) - 1}" data-sv='${JSON.stringify(v)}' class="${JSON.stringify(v) === JSON.stringify(cur) ? 'on' : ''}">${l}</button>`).join('')}</div></div>` }
    if (r.t === 'rng') { const v = r.get(); return `<div class="srow"><span>${r.label}${n}</span><div class="rng"><input type="range" min="${r.min}" max="${r.max}" step="${r.step}" value="${v}" data-rg="${fns.push(r) - 1}" aria-label="${esc(r.label)}"><b>${r.fmt(v)}</b></div></div>` }
    if (r.t === 'btn') return `<div class="srow"><span>${r.label}${n}</span><button data-bt="${fns.push(r) - 1}" class="${r.cls || ''}">${r.text}</button></div>`;
    if (r.t === 'html') return `<div class="srow${r.cls ? ' ' + r.cls : ''}"><span>${r.label}${n}</span><div class="seg">${r.html}</div></div>`;
    return '';
  }

  function render() {
    fns = []; const tabs = $('#stTabs');
    tabs.innerHTML = TABS.map(([k, n, ic]) => `<button class="vt${tab === k ? ' on' : ''}" data-sttab="${k}">${icon(ic, 'ic')}<span>${n}</span></button>`).join('');
    $('#stBody').innerHTML = rows().map(rowHtml).join('');
    $('#stDefault').disabled = !DEF[tab]; $('#stDefault').title = DEF[tab] ? 'Restaura só esta aba' : 'Esta aba não tem valores padrão';
  }

  /* ---------- ações ---------- */
  document.addEventListener('click', async e => {
    if (UI.view !== 'settings') return;
    const t = e.target.closest('[data-sttab],[data-sg],[data-bt],[data-xh],[data-xhc],#stSrvGo,#acSave,#stDefault,#stSave'); if (!t) return;
    const d = t.dataset;
    if (d.sttab) { tab = d.sttab; render(); if (tab === 'acc') ping(); return }
    if (d.sg !== undefined) { const r = fns[+d.sg], v = JSON.parse(d.sv); if (r.custom) r.custom(v); else if (r.set) r.set(v); else gset(r.k, v); if (r.after) r.after(v); return render() }
    if (d.bt !== undefined) { const r = fns[+d.bt]; t.disabled = true; try { await r.fn() } finally { t.disabled = false } return }
    if (d.xh) { gset('xhStyle', +d.xh); return render() }
    if (d.xhc) { gset('xhColor', d.xhc); return render() }
    if (t.id === 'stSrvGo') { const v = $('#stSrv').value.trim(); if (v && !/^https?:\/\//i.test(v)) return toast('Use o endereço completo, começando com http:// ou https://'); gset('srv', v.replace(/\/+$/, '')); SV('skipname', false); toast('Reconectando…'); return UI.start() }
    if (t.id === 'acSave') { try { await Net.setAccount($('#acUser').value.trim(), $('#acPass').value); toast('Usuário e senha salvos'); $('#acPass').value = '' } catch (x) { toast(x.message) } return render() }
    if (t.id === 'stDefault') {
      const d0 = DEF[tab]; if (!d0) return;
      for (const k of Object.keys(d0)) S[k] = typeof d0[k] === 'object' ? JSON.parse(JSON.stringify(d0[k])) : d0[k];
      if (tab === 'ctrl') { Controls.resetProp('joy'); Controls.applyLayout() }
      saveSet(); if (tab === 'gfx') UI.applyQuality(); if (tab === 'aud') MUS.apply(); toast('Aba restaurada ao padrão'); return render();
    }
    if (t.id === 'stSave') { saveSet(); toast('Configurações salvas'); return UI.view === 'settings' && (G.active ? UI.show('pause') : UI.home()) }
  });
  document.addEventListener('input', e => {
    const el = e.target; if (UI.view !== 'settings' || el.dataset.rg === undefined) return;
    const r = fns[+el.dataset.rg], v = +el.value; r.set(v); el.nextElementSibling.textContent = r.fmt(v);
    if (r.after) r.after(v);
  });
  async function ping() { const ms = await Net.pingMs(); pingTxt = ms < 0 ? 'sem conexão' : ms + ' ms'; if (UI.view === 'settings' && tab === 'acc') render() }

  UI.reg('settings', () => { render(); if (tab === 'acc') ping() });
  return { render, refresh() { if (typeof UI !== 'undefined' && UI.view === 'settings') render() }, get tab() { return tab }, set tab(v) { tab = v } };
})();
