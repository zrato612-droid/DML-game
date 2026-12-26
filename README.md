# DML: CROSSFIRE

FPS 3D tático para navegador e para celular (aplicativo WebView gerado pelo WebIntoApp). Este pacote tem **o jogo (cliente)** e
**o servidor Node.js** de que ele precisa: contas, login com Google, loja, moedas, inventário, patentes, amigos, grupos, Sorte Royale,
incubadora, partidas CS Normal/CS Rank e a sinalização da voz em tempo real. **Não usa Firebase.**

```
shared/   regras do jogo usadas igualmente pelo servidor e pelo celular (armas, mapas, bots, partida, rank, economia, catálogo)
server/   servidor Node.js sem dependências (HTTP + WebSocket próprio): contas, Google OAuth, compras, matchmaking, partidas, voz
client/   código-fonte do jogo (JS, CSS, HTML)
public/   index.html (gerado por `node tools/build.js`), manifest.webmanifest, icons/, music/ e vendor/three.min.js (reserva)
music/    a faixa "Ticket to the Rome" enviada pelo dono do jogo (começa e repete a partir de 1:40)
tools/    build.js (junta tudo em um index.html e copia os arquivos estáticos para public/)
tests/    testes do núcleo, do servidor e de navegador (Playwright)
```

## Rodar no computador

```
node tools/build.js           # só se você mexeu em client/ ou shared/
node server/index.js          # Node 18 ou mais novo; abre em http://localhost:8080
```

Os dados das contas ficam em `data/accounts.json` (arquivo) quando não há Upstash configurado.

## Colocar no ar no Render

O servidor é o que faz CS Normal/CS Rank, contas, moedas e voz existirem. Sem ele o jogo abre, mas só funcionam o modo offline, o
treinamento e as salas personalizadas (e nada disso dá moedas ou pontos).

1. **GitHub.** Crie um repositório e envie esta pasta inteira (veja "Atualizar o GitHub"). Nunca envie senhas, chaves ou a pasta `data/`.
2. **Render.** Em [render.com](https://render.com): *New +* → *Blueprint* → escolha o repositório (o `render.yaml` já está pronto) **ou**
   *New +* → *Web Service* com: Runtime **Node**, Build Command `node tools/build.js`, Start Command `node server/index.js`, Health Check Path `/health`.
3. **Variáveis de ambiente** (aba *Environment* do serviço; os valores secretos ficam **só aqui**):

| Variável | Obrigatória? | Para que serve |
|---|---|---|
| `PUBLIC_URL` | **sim** (para o login com Google) | endereço público do serviço, ex.: `https://dml-crossfire.onrender.com` (sem barra no final) |
| `GOOGLE_CLIENT_ID` | **sim** (Google) | ID do cliente OAuth criado no Google Cloud |
| `GOOGLE_CLIENT_SECRET` | **sim** (Google) | segredo do cliente OAuth. **Nunca** vai para o código nem para o GitHub |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | **muito recomendado** | banco onde as contas ficam salvas (veja abaixo) |
| `TURN_URL` | opcional (voz) | um ou mais servidores TURN separados por vírgula, ex.: `turn:meu.servidor:3478,turns:meu.servidor:5349` |
| `TURN_SECRET` | opcional (voz) | segredo compartilhado do coturn (`use-auth-secret`): o servidor gera credenciais temporárias de 6 h |
| `TURN_USER` / `TURN_PASS` | opcional (voz) | alternativa ao `TURN_SECRET`, com usuário e senha fixos |
| `PORT` | não | o Render define sozinho (padrão local 8080) |
| `DATA_DIR` | não | pasta do `accounts.json` (só faz sentido com disco persistente pago, ex.: `/var/data`) |
| `MM_WAIT_CS` / `MM_WAIT_RANK` | não | ms de espera por jogadores reais antes de completar com bots (12000 / 20000) |
| `LOAD_MAX`, `REJOIN_MAX`, `REG_LIMIT`, `GOOGLE_LIMIT` | não | limites de carregamento, reconexão, contas novas por hora e tentativas de login |
| `MUSIC_DIR` | não | pasta da música (padrão `./music`) |

4. **Contas fora do disco.** No plano grátis do Render o disco é apagado a cada reinício/deploy e o serviço "dorme" depois de 15 minutos
   sem tráfego (acorda em cerca de 1 minuto). Crie um Redis grátis na [Upstash](https://upstash.com) e copie a *REST URL* e o *REST Token*
   para `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`. **Sem isso as contas somem a cada deploy.** (Confira os limites atuais do plano grátis da Upstash.)
5. Abra `https://seu-servico.onrender.com/health`: deve responder `ok`. Depois abra o endereço do serviço: é o jogo.

### Configurar o login com Google (prioridade máxima)

O login é OAuth 2.0 / OpenID Connect **feito no servidor** (código de autorização + PKCE + `state` + `nonce`). O servidor troca o código
pelos tokens com o segredo, confere assinatura (RS256, chaves públicas do Google), emissor, público, validade e `nonce`, e só então cria ou
recupera a conta. Nenhum segredo, token do Google ou e-mail passa pelo JavaScript do jogo; guardamos só o identificador do Google e o primeiro nome.

1. [console.cloud.google.com](https://console.cloud.google.com) → crie (ou escolha) um projeto → *APIs e serviços* → **Tela de permissão OAuth**
   (tipo *Externo*; escopos `openid`, `email` e `profile`; se o app ficar em "Teste", adicione os e-mails dos testadores).
2. *Credenciais* → *Criar credenciais* → **ID do cliente OAuth** → tipo **Aplicativo da Web**.
3. Em **URIs de redirecionamento autorizados** coloque exatamente: `https://seu-servico.onrender.com/auth/google/callback`
   (é `PUBLIC_URL` + `/auth/google/callback`). Não é preciso preencher "origens JavaScript autorizadas".
4. Copie o *ID do cliente* e o *Segredo do cliente* para `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` no Render e faça *Manual Deploy*.
5. **Dentro do aplicativo (WebView) o Google bloqueia o login.** Por isso o jogo mostra um link e um código curto: o jogador abre o link no
   navegador do aparelho ("Abrir no navegador" / "Copiar link"), confere o código, entra com a conta Google e **volta ao jogo**, que
   estava esperando e entra sozinho (se o sistema fechar o app enquanto isso, a espera é retomada ao reabrir). A mesma conta é recuperada em
   qualquer aparelho: o ID DML não muda.

### Voz em tempo real

* É **WebRTC** de aparelho para aparelho; o servidor só encaminha a sinalização, e **só entre colegas de equipe** (CS Normal/CS Rank) ou **do mesmo grupo** (lobby).
  Inimigo nunca recebe nem envia sinal. O microfone **só liga quando o jogador toca no botão** e o aparelho pede a permissão.
* Funciona só em **HTTPS** (o Render já é). Sem `TURN_*`, usa só STUN do Google: funciona na maioria das redes, mas pode falhar em dados móveis
  com NAT restrito. Para cobrir esses casos configure um servidor TURN (por exemplo um coturn próprio ou um serviço TURN gerenciado) e preencha `TURN_URL` + `TURN_SECRET` (ou `TURN_USER`/`TURN_PASS`).
  As credenciais TURN são entregues só a quem está logado (`GET /api/ice`) e nunca ficam no JavaScript público.
* Se o navegador/WebView não tiver WebRTC, microfone ou HTTPS, ou se a permissão for negada, o jogo **diz isso** (botões desativados, mensagem em
  Configurações › Áudio) e não simula conexão.
* **Salas personalizadas** (P2P via PeerJS) **não têm voz**: a voz é das partidas pelo servidor e do grupo no lobby.

## Atualizar o GitHub

```
git add -A
git commit -m "Atualização"
git push
```

* O Render refaz o deploy sozinho a cada `push` (se *Auto-Deploy* estiver ligado). O `render.yaml` roda `node tools/build.js`, então o `public/index.html` é regenerado no servidor;
  mesmo assim ele pode (e é bom) ir no repositório, para hospedagem só de arquivos.
* **Não envie**: `data/`, `node_modules/`, segredos. As chaves do Google, do Upstash e do TURN ficam apenas nas variáveis de ambiente do Render.
* Depois de mexer em `client/` ou `shared/`, rode `node tools/build.js` e confira com `node tools/build.js --check`.

## Gerar de novo o aplicativo no WebIntoApp

O aplicativo é uma casca (WebView) que abre o endereço do jogo no Render. Por isso:

* **Mudanças no jogo ou no servidor não exigem gerar o app de novo**: basta o deploy no Render (o jogador recebe a versão nova ao abrir).
* **Gere de novo o app** quando mudar: o endereço (URL do Render), o nome, o ícone (`public/icons/`), a orientação ou as permissões.
  No WebIntoApp: informe a URL `https://seu-servico.onrender.com`, nome, ícone (`public/icons/icon-512.png`), orientação **horizontal** e tela cheia
  (o `manifest.webmanifest` também declara isso), gere e instale o novo APK/AAB.
* **Para a voz funcionar no app, o aplicativo precisa da permissão de microfone** (no Android, `RECORD_AUDIO`; no WebIntoApp procure a opção de permissões/microfone).
  Sem ela o Android nega o microfone ao WebView e o jogo mostra "Permissão do microfone negada". Não consegui conferir as opções atuais do WebIntoApp daqui: confira na tela de configuração dele.
* Login com Google no app: abre o navegador do aparelho (veja acima). Se o app deixar de pedir o navegador, use "Copiar link".

## O que a atualização geral entregou (33 itens)

Legenda: **FEITO E TESTADO** = existe de verdade e há teste automático; **PARCIAL** = existe, mas com limite descrito; **NÃO FEITO**.

| # | Item | Estado |
|---|---|---|
| 1 | HUD que sumia depois de editar; salvar; restaurar padrão | FEITO E TESTADO (`hudfix.js`, 15 checagens: sequência partida → editar → salvar → voltar, layout mantido na partida seguinte) |
| 2 | Placar antigo recuperado; aba Multiplayer removida (sistema mantido); compra de armas só na loja | FEITO E TESTADO (`sb1.js`, `ui3.js`, `ui6.js`) |
| 3 | Imagens de cada modo, de cada mapa e dos conteúdos | FEITO E TESTADO (`modes2.js`). Cenas **ilustradas em vetor** (SVG) para cada modo e conteúdo; miniaturas dos 15 mapas **desenhadas a partir da própria geometria do mapa**. Não há "eventos" no jogo: a aba CONTEÚDO leva à Loja, Sorte Royale, Incubadora e Loja de troca (nada de evento inventado) |
| 4 | Personalização ampliada (skins por tema, uniformes, capacetes, máscaras, mochilas, avatares, banners, skins de arma) | FEITO E TESTADO (`catalog.test.js`, 57 checagens; `skins.js`) |
| 5 | Modelagem melhor dos personagens, leve para celular fraco | PARCIAL: 26 personagens procedurais (formas geradas por código, não malhas esculpidas) com rosto, mãos, roupas em camadas e acessórios; validado por imagens, não em aparelhos reais |
| 6 | Battle Royale "EM BREVE" | FEITO E TESTADO: card com imagem própria, não selecionável; o servidor recusa a fila (`modes2.js`) |
| 7 | Personagens dos amigos no lobby | FEITO E TESTADO (`lobby1.js`: skin do amigo, atualização ao trocar visual, líder, nome, emote, saída) |
| 8 | Movimento articulado e fluido | FEITO (rig com pescoço, ombros, cotovelos, pulsos, quadril, joelhos, tornozelos; transições suaves; teste visual e de granada). Não medi a "sensação" em aparelhos reais |
| 9 | Sorte Royale com imagem, raridade e animações | FEITO E TESTADO (`royale` em `social.test.js`; telas em `ui3.js`) |
| 10 | Pontos variáveis no CS Rank (24 a 48), validados no servidor | FEITO E TESTADO (`rules.test.js`, 72 checagens) |
| 11 | Bots mais difíceis a partir da 5ª patente, sem mira perfeita | FEITO E TESTADO (`bots.test.js`) |
| 12 | Seis raridades com cor fixa | FEITO E TESTADO (`catalog.test.js`) |
| 13 | Raridade alta = mais difícil, chances exibidas | FEITO E TESTADO |
| 14 | Loja só com comum/incomum/raro, renovação a cada 24 h pelo relógio do servidor | FEITO E TESTADO (`catalog.test.js`, `shop.js`) |
| 15 | Economia (dinheiro variável, diamantes escassos), validada no servidor | FEITO E TESTADO (`server.e2e.js`, `rules.test.js`) |
| 16 | Incubadora com 8 skins (4 pares masculino/feminino) | FEITO E TESTADO (`incubator.test.js`, 77 checagens) |
| 17 | Loja de troca da incubadora | FEITO E TESTADO |
| 18 | Mapa novo 420 × 420 m (Vale da Fronteira) em Mata-Mata, CS Normal e CS Rank | FEITO E TESTADO (`bigmap.test.js`, 811 checagens; `bigmap.js` roda os três modos no navegador) |
| 19 | 350 munições no CS Normal/Rank | FEITO E TESTADO (`ammo.test.js`) |
| 20 | Voz em tempo real | FEITO E TESTADO com microfone simulado do Chromium (`voice.test.js` e `voice.js`): conexão WebRTC real entre dois jogadores, pacotes de áudio chegando, indicador de fala, silenciar e volume por jogador. **Não testado em Android real nem em WebView.** Salas personalizadas sem voz. TURN opcional |
| 21 | Animação e física do arremesso (granada) | FEITO E TESTADO (`nade.test.js`). Só existe granada; não há arma arremessável |
| 22 | Login com Google | FEITO E TESTADO **contra um Google simulado** (`google.test.js`, 68 checagens; `google2.js` no navegador). **Nunca executado contra o Google real** (sem internet nem credenciais aqui): confira com a sua conta |
| 23 | Salvamento da conta (backend) | FEITO E TESTADO (`server.e2e.js`; progresso, itens, configurações e HUD sobrevivem a sair/entrar e a reiniciar o servidor). Em produção exige o Upstash (ou disco persistente) |
| 24 | 15 skins novas **por arma** (cada arma tem as suas) | FEITO E TESTADO (`catalog.test.js`): 15 armas × 18 skins (3 antigas + 15 novas); só cosmético, sem mudar atributos |
| 25 | Identificação dos jogadores na partida | FEITO E TESTADO (`tags.js`): aliado com nome, avatar, equipe, vida e ícone de voz, até 70 m e **só com linha de visão**; inimigo só sob a mira (a até 38 m), marcado INIMIGO/RIVAL e BOT; some atrás de parede |
| 26 | Otimização para 1 GB / 2 GB de RAM | PARCIAL (veja "Limites") |
| 27 | Escala padrão da interface (médio para pequeno) | FEITO E TESTADO (`uiscale.js`) |
| 28 | Alinhamento de ícones e textos em todas as telas | FEITO E TESTADO (`align.js` audita todas as telas) |
| 29 | 25+ itens cosméticos novos | FEITO E TESTADO (`catalog.test.js`) |
| 30 | 20 emotes novos (partida e lobby) | FEITO E TESTADO (28 emotes no total; `lobby1.js`, `catalog.test.js`) |
| 31 | Armas e Estilo só com o que o jogador possui; compra só na loja | FEITO E TESTADO (`ui3.js`, `shop.js`) |
| 32 | Testes obrigatórios | veja "Testes" |
| 33 | Regras finais | sem Firebase; multiplayer preservado; sem botões falsos |

## Como o jogo funciona

* **CS Normal e CS Rank**: 4 contra 4, melhor de 7, compra de armas no início de cada rodada (dinheiro da partida, separado do da conta).
  Fila automática; se não aparecerem jogadores reais, as vagas são completadas com bots, **sempre marcados BOT**.
* **Patentes** (só CS Rank): nove patentes; os pontos de cada partida variam (por exemplo 24, 31, 36, 42 ou 48 por vitória) conforme resultado, abates,
  assistências, dano, rodadas e diferença de força entre as equipes, calculados **no servidor**. A partir da 5ª patente os bots ficam gradualmente mais difíceis.
* **Economia**: *dinheiro* (varia com o desempenho; compra itens comuns, incomuns e raros) e *diamantes* (escassos). Tudo é gravado e validado no servidor.
* **Raridades**: COMUM (branco), INCOMUM (verde-claro), RARO (azul), ÉPICO (roxo), LENDÁRIO (amarelo), MÍTICO (vermelho). Épico, lendário e mítico só saem de
  Sorte Royale, incubadora e troca, e as chances aparecem antes de qualquer giro pago.
* **Mapas**: 10 mapas CS de 64 × 64 m, 4 mapas livres e o **Vale da Fronteira (420 × 420 m)** nos três modos de combate (Mata-Mata, CS Normal e CS Rank).
* **Qualidade gráfica**: 5 níveis (Mínima, Suave, Padrão, Alto, Ultra) com detecção do aparelho (RAM, núcleos, GPU, desempenho medido) e ajuste manual em Configurações › Gráficos.

### Música

A faixa enviada (`ticket-to-the-rome.mp3`) toca de fundo, sempre a partir de **1:40**, e repete a partir de 1:40 quando termina. Fica em `music/` (servida em `/music/track`) e é copiada para `public/music/` pelo build.

## Testes

```
npm test    # núcleo, granadas, bots, manifesto, servidor, regras/rank, Google, catálogo, social, incubadora, munição, mapa grande e voz (servidor)
```

Testes de navegador (`tests/browser/*.js`, Playwright + Chromium; rode **um de cada vez**: `node tests/browser/hudfix.js`):

| Teste | O que cobre |
|---|---|
| `hudfix.js` | bug do HUD: editar, salvar, restaurar, layout mantido |
| `sb1.js`, `ui2-6.js` | placar, todas as telas e botões, granada, loja da rodada |
| `flow1-4.js`, `rooms.js`, `regen.js`, `maps.js`, `modes.js`, `skins.js`, `smoke.js`, `shop.js`, `touch.js` | partidas completas, salas, regeneração, mapas, modos, skins, loja, toques |
| `cloud.js`, `google2.js` | sincronização das configurações na conta; login com Google contra o Google simulado |
| `lobby1.js` | amigos no lobby, skin, líder, emotes |
| `quality.js`, `lowend.js`, `uiscale.js`, `align.js` | níveis gráficos, aparelho fraco, escala da interface, alinhamento |
| `bigmap.js` | Vale da Fronteira em Mata-Mata, TDM, CS treino, CS Normal e CS Rank |
| `voice.js` | dois navegadores: voz do grupo e da equipe, áudio real, indicador de fala, silenciar, permissão negada, sem WebRTC |
| `tags.js` | etiquetas dos jogadores: linha de visão, parede, mira, voz |
| `modes2.js` | modos com imagem, Battle Royale em breve, mapas, conteúdo |

Nenhum teste fala com o Google nem com o Upstash de verdade (há um Google simulado com chaves RSA reais em `tests/mockgoogle.js`).
Se o seu computador for fraco, feche outros navegadores: dois jogadores renderizando ao mesmo tempo (sem GPU) deixam alguns testes lentos.

## Limites conhecidos (sem rodeios)

* **Nada disto foi executado em celular real.** Testei em Chromium sem GPU (renderização por software). Os números reais de FPS, memória e a sensação dos controles dependem do aparelho.
* **Google, Render, Upstash e WebIntoApp reais não foram exercitados** (sem internet nem credenciais aqui): só contra simulações. As partes que você precisa configurar estão acima.
* **Celulares de 1 GB e 2 GB**: há detecção de capacidade (RAM, núcleos, GPU, desempenho medido), cinco níveis, texturas e sombras reduzidas, menor alcance de visão, cores quantizadas e
  fusão de malhas por bloco (menos *draw calls*), *frustum culling*, limite de FPS e resolução dinâmica; um mapa por vez na memória. **Não há compressão de textura de GPU (KTX2/ASTC)**,
  **nem *occlusion culling***; *instancing* só na vegetação rasteira. O mapa grande demora mais para montar em aparelho fraco. Não afirmo que rode bem em todo aparelho de 1 GB.
* **Voz**: precisa de HTTPS, permissão de microfone e, em algumas redes móveis, de um servidor TURN (não incluído). Testada com microfone simulado. Salas personalizadas (PeerJS) não têm voz.
* **Eventos**: o jogo não tem sistema de eventos; não inventei cards de eventos falsos.
* **Personagens e armas** são modelos procedurais (gerados por código), não esculpidos.
* **Salas personalizadas** (P2P, PeerJS) dependem de um serviço público de sinalização e do celular de quem criou a sala; não valem moedas nem pontos.
* Presença online e grupos ficam **na memória do servidor** (somem se ele reiniciar; contas, amigos e itens são gravados).
* Os textos de Termos de Serviço e Política de Privacidade são **resumos provisórios**: substitua pelos seus. Idioma: só português. Sem filtro de palavrões nos apelidos.
