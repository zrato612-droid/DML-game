# DML: CROSSFIRE

FPS 3D tático para navegador (celular e computador). Este pacote tem **o jogo (cliente)**, **o servidor** que ele precisa para
CS Normal, CS Rank, contas, loja e moedas, e a ligação com o **Firebase** (login com Google e salas/partida rápida sem servidor).

```
shared/   regras do jogo usadas igualmente pelo servidor e pelo celular (armas, mapas, bots, partida, rank, economia)
server/   servidor Node.js sem dependências (HTTP + WebSocket próprio): contas, compras, matchmaking, partidas, rank
client/   código-fonte do jogo (JS, CSS, HTML); fb.js e fbnet.js são a parte do Firebase
firebase/ regras do Realtime Database (database.rules.json) para publicar no projeto dmlcrossfire
public/   index.html (gerado por `node tools/build.js`), manifest.webmanifest, icons/ e vendor/three.min.js (reserva do three.js)
music/    pasta onde o dono do jogo coloca o arquivo AUTORIZADO de "Ticket to the Rome" (veja "Música" abaixo)
tools/    build.js (junta tudo em um index.html e copia client/static/ para public/)
tests/    testes do núcleo, do servidor e de navegador (Playwright)
```

## Rodar no seu computador

```
node server/index.js          # Node 18 ou mais novo; abre em http://localhost:8080
```

Abra `http://localhost:8080` no navegador (ou o IP do computador na rede, no celular). Os dados das contas ficam em `data/accounts.json`.
Depois de mexer em `client/` ou `shared/`: `node tools/build.js`.

## Colocar no ar (para jogar com outras pessoas)

O servidor é **o que faz o CS Normal/Rank existir**: ele guarda contas, moedas e itens, decide dano, dinheiro e pontos e junta jogadores na fila.
Sem servidor o jogo ainda abre, mas só funcionam **Offline** e **Salas privadas** (e nada disso dá moedas ou pontos).

1. Suba esta pasta em um repositório (GitHub) e crie um *Web Service* Node no [Render](https://render.com) (há um `render.yaml` pronto):
   build `node tools/build.js`, start `node server/index.js`.
2. **Guarde as contas fora do disco.** No plano grátis do Render o disco é apagado a cada reinício/redeploy e o serviço
   "dorme" após 15 minutos sem tráfego (acorda em cerca de 1 minuto). Para não perder progresso, crie um banco Redis grátis na
   [Upstash](https://upstash.com) e coloque no serviço as variáveis `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`.
   (Plano grátis da Upstash na época desta entrega: 500 mil comandos/mês e 250 MB; cada gravação de conta usa 2 comandos.
   Confira os limites atuais antes de contar com eles.)
3. Abra o endereço do serviço. Se você publicar o `index.html` em outro lugar (GitHub Pages, por exemplo), em
   **Configurações → Endereço do servidor** informe `https://seu-servico.onrender.com` (o servidor aceita pedidos de outros sites).

### Variáveis de ambiente (todas opcionais)

| Variável | Padrão | Para que serve |
|---|---|---|
| `PORT` | 8080 | porta HTTP/WebSocket |
| `DATA_DIR` | `./data` | pasta do `accounts.json` (use um disco persistente) |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | — | guarda as contas no Redis da Upstash em vez de arquivo |
| `MM_WAIT_CS` / `MM_WAIT_RANK` | 12000 / 20000 | ms de espera por jogadores reais antes de completar com bots |
| `LOAD_MAX` | 60000 | ms máximos esperando todos carregarem a partida |
| `REJOIN_MAX` | 45000 | ms para quem caiu voltar à partida |
| `REG_LIMIT` | 20 | contas novas por hora por endereço de rede |
| `FIREBASE_AUTH_PROJECT` | `dmlgoog` | projeto Firebase cujos tokens do Google o servidor aceita |
| `GOOGLE_LIMIT` | 20 | tentativas de login com Google por 5 min por endereço de rede |
| `MUSIC_DIR` | `./music` | pasta onde está `ticket-to-the-rome.(mp3/m4a/ogg/wav)` |

Teste de saúde: `GET /health`.

## Firebase: login com Google e multiplayer

O jogo usa **dois projetos Firebase** (as chaves `apiKey` do console são identificadores públicos de aplicativo, não segredos; já estão em `client/js/fb.js`):

| Projeto | Para quê | O que o jogo usa |
|---|---|---|
| `dmlgoog` | **Login com Google** | Authentication (provedor Google) |
| `dmlcrossfire-6b049` | **Multiplayer** (salas e partida rápida) | Realtime Database + login **anônimo** |

O Analytics não foi incluído (o jogo não precisa dele).

### O que você precisa fazer no console do Firebase (eu não tenho acesso a ele)

1. **`dmlgoog` → Authentication → Sign-in method:** ative **Google**. Em **Settings → Authorized domains**, acrescente o domínio onde o jogo roda
   (por exemplo `seu-servico.onrender.com`; `localhost` já costuma estar na lista). Sem isso o Google recusa o popup com "domínio não autorizado".
2. **`dmlcrossfire-6b049` → Authentication → Sign-in method:** ative **Anonymous**. É ele que dá a cada jogador um `uid` para as regras do banco.
3. **`dmlcrossfire-6b049` → Realtime Database → Rules:** cole o conteúdo de `firebase/database.rules.json` e publique
   (ou `firebase deploy --only database` com a CLI; `firebase.json` já aponta para o arquivo). **Teste no "Rules Playground"**: eu não consegui executar as regras
   de verdade. Se as regras não estiverem publicadas, o jogo mostra "O Firebase recusou o acesso…".
4. No servidor do jogo, a variável `FIREBASE_AUTH_PROJECT` (padrão `dmlgoog`) diz qual projeto emite os tokens aceitos.

### Login com Google

* O botão **Entrar com Google** abre o popup do Firebase (`signInWithPopup`) no projeto `dmlgoog`. O navegador recebe um token e o manda para o **servidor do jogo**
  (`POST /api/google`), que **confere a assinatura** (RS256, chaves públicas do Google em cache), o projeto (`aud`/`iss`), a validade e a idade do token, e só então
  cria ou encontra a conta e entrega a **sessão do próprio jogo**. O cliente nunca decide quem é o jogador.
* Guardamos só o identificador (`uid`) do Google e o **primeiro nome** como nome inicial da conta, **sem e-mail** e sem sobrenome.
* **Perfil → Vincular Google** liga o Google a uma conta que já existe (dinheiro, gemas, patente, itens ficam onde estão). Se aquele Google já pertence a outra conta, o servidor recusa
  e o Perfil oferece "Entrar com Google" para trocar de conta.
* Como contas, loja, moedas e patente vivem no servidor Node, **o login com Google só faz sentido com o servidor do jogo no ar**. Só o popup é suportado
  (sem fluxo de redirecionamento): em navegador embutido de aplicativo (WebView), popup bloqueado ou `file://` o jogo mostra a mensagem do problema.
* Variáveis do servidor: `FIREBASE_AUTH_PROJECT` (padrão `dmlgoog`), `GOOGLE_LIMIT` (tentativas por 5 min por endereço, padrão 20), `GOOGLE_TOKEN_MAX_AGE` (segundos, padrão 900).

### Multiplayer pelo Firebase

* **Salas privadas** (código de 6 caracteres) e **CS Normal sem servidor (partida rápida)** passam pelo Realtime Database. O celular de quem criou a sala é quem arbitra a partida
  (igual às salas PeerJS de antes); o Firebase só **repassa** as mensagens. Funciona também em dados móveis, onde o P2P (WebRTC) muitas vezes falha.
* **Partida rápida**: quem procura entra numa fila no Firebase; o mais antigo vira anfitrião, os outros entram na sala dele; a partida começa com 8 jogadores ou depois de ~12 s,
  e as vagas que sobrarem são completadas com **BOT** (sempre marcado). Sem outros jogadores, você joga 1 contra 7 BOT.
* **Quedas**: quem perde a internet é substituído por um BOT e volta ao próprio soldado ao reconectar; se o **anfitrião** cai, a sala é refeita quando ele volta e os convidados reentram sozinhos.
* **Sem dinheiro, gemas ou pontos de patente** nessas partidas: o anfitrião é um celular, então o resultado não é confiável. **CS Rank exige o servidor** do jogo.
* Em **Configurações → "Salas e partida rápida via"** dá para escolher Firebase (padrão) ou PeerJS (a opção antiga).
* **Limites do plano grátis (Spark) do Firebase**, que valem para o projeto inteiro: **100 conexões simultâneas** e **10 GB/mês** de download. Uma sala cheia (8 jogadores) gasta em torno de
  0,4 GB por hora de jogo (estimativa a partir do tamanho medido das mensagens; confira no console, em Realtime Database → Uso). Acima disso o Firebase passa a recusar conexões.
* A latência pelo Firebase é maior que a de WebRTC (cada mensagem vai ao servidor e volta). Não medi no Brasil; espere algumas centenas de ms.
* O que fica no banco: `rooms/{código}` (anfitrião, conexões e mensagens, apagados ao sair/cair) e `mm/cs/{uid}` (fila). Nada de nome completo, e-mail ou conta do jogo.

## O que mudou na atualização 2.0

**Controles (prioridade nº 1).** O analógico foi reescrito: **uma única tabela de dedos** (cada dedo tem dono: analógico, câmera ou botão) e **uma função central de limpeza** (`Controls.clear`) chamada ao soltar o dedo,
`touchcancel`/`pointercancel`, perda de foco, página oculta, pausa, fim da partida, abrir menu, girar o aparelho e a cada quadro (reconciliação: se não há dedo ativo, o movimento é zerado).
O movimento é normalizado e limitado ao círculo; analógico **fixo ou dinâmico**, com tamanho, posição, transparência e sensibilidade salvos. O editor de HUD é uma tela própria (3 layouts; arrastar, tamanho e transparência **por botão**, restaurar, salvar).
**Assistência de mira fraca** (liga/desliga em Configurações › Sensibilidade): só reduz um pouco a velocidade da câmera perto de um inimigo **visível** e nunca atravessa parede nem trava a mira.

**Contas.** Login com Google (verificado no servidor) ou convidado; **DML ID** numérico permanente de 9 dígitos (nunca reaproveitado, nem de conta excluída); convidado pode **vincular ao Google** mantendo o progresso
(só se aquele Google ainda não tiver conta; não há fusão de duas contas). Fluxo: carregamento → verificação de sessão → login (só se precisar) → dados da conta → lobby.
**Perfil** (avatar, banner, apelido, ID com botão copiar, nível/XP, patente, partidas, vitórias, derrotas, abates, dano médio, % de cabeça, histórico, editar perfil).

**Social.** Amigos (até 100) por ID ou apelido, solicitações enviar/aceitar/recusar/cancelar, presença (lobby / em partida / offline) em tempo real; **grupo Solo/Duo/Squad (até 4)** com convites,
líder que controla a busca, expulsar integrante, e **quem está no mesmo grupo cai sempre no mesmo time**. Convites expiram. Tudo validado no servidor.

**Lobby e telas.** Personagem 3D no centro, barra superior (ouro, diamantes, configurações, perfil), seletor de modo (CS Rank / CS Normal / Treinamento) que abre a tela de modos, botão **JOGAR** no canto inferior direito
(o modo e o grupo são conferidos antes de começar), **Sorte Royale** (Diamante, Arma, Ouro, Incubadora; 1 giro ou 10+1; moedas ou vouchers; barra de sorte 100/100; histórico; tudo sorteado e gravado no servidor), loja, estilo, armas, amigos, perfil, configurações
com abas na vertical (Básico, Controles, Sensibilidade, Gráficos, Áudio, Conta).

**Partida.** Nomes só dos **aliados** (inimigos nunca aparecem por nome, nem pela parede), HUD com placar em hexágono azul/laranja, 7 miras circulares com tamanho/cor/transparência, sensibilidades por tipo de mira (geral, câmera, mirando, Red Dot, 2x, 4x, sniper),
**armas com miras 2x (XM8) e 4x (SCAR)** além de ponto vermelho e luneta, **granada de fragmentação** (loja da rodada, botão no HUD e tecla G; voo, quique e explosão calculados pelo servidor, sem fogo amigo), minimapa rotativo ou fixo, FPS/ping opcionais, vibração.

**Bots.** Percepção por campo de visão e linha de visão (nada de ver através de parede), audição, memória da última posição, aviso por rádio entre aliados (quando um é atingido), cobertura, **recuo quando estão em desvantagem ou feridos**,
andam em dupla, **escolhem destinos só pelo que a equipe viu/ouviu** (antes iam direto à posição real de um inimigo), recarregam atrás de cobertura, compram e **jogam granada** contra a última posição conhecida de um inimigo escondido. Níveis de dificuldade contínuos (0 a 1), mira com erro que diminui conforme enxergam o alvo.

**Otimização.** Níveis Suave/Padrão/Alto/Ultra + automático, detalhes ajustáveis, limite de FPS, resolução dinâmica, **um mapa por vez na memória**, e ao voltar ao lobby depois de uma partida a memória de vídeo volta ao nível do lobby
(corrigi um vazamento de texturas e de mapas de sombra que acumulava a cada partida; `tests/browser/leak.js`).

### Música: "Ticket to the Rome"

**O jogo não traz nem baixa essa gravação.** Para ela tocar você precisa de um arquivo que tenha autorização para usar:

1. Coloque `ticket-to-the-rome.mp3` (ou `.m4a`, `.ogg`, `.wav`) na pasta `music/` do servidor (veja `music/LEIA-ME.txt`), **ou**
2. cada jogador escolhe o arquivo em **Configurações › Áudio › Arquivo de música** (fica guardado só no aparelho dele; tem prioridade sobre o do servidor).

A música **sempre começa em 1:40** (também ao voltar do lobby depois da partida e quando a faixa termina; arquivos com menos de ~1:48 tocam do início). Há fade de entrada e saída, volume geral/música/mudo,
"Música durante a partida" (desligada / baixa / normal), pausa em segundo plano, e nunca toca duas faixas ao mesmo tempo. Sem arquivo, continua a música sintetizada antiga como reserva.

### Orientação horizontal

`manifest.webmanifest` declara `orientation: landscape` e `display: fullscreen` (ao **instalar o jogo na tela inicial** ele abre direto na horizontal). No navegador comum, o jogo pede tela cheia no primeiro toque
e trava a orientação com `screen.orientation.lock('landscape')`; onde o navegador não permite travar (Safari/iOS, abas comuns), aparece o aviso **"Gire o aparelho"** em vez de uma tela torta. Isso é limite do navegador, não do jogo.

## Como o jogo funciona

* **CS Normal e CS Rank**: 4 contra 4, azul e vermelho, **7 rodadas no máximo** (vence quem chegar a 4; rodada empatada é repetida, até 10).
  Fila automática: jogadores reais primeiro; se não aparecerem em alguns segundos, as vagas são completadas com bots, **sempre marcados BOT**
  (na tela, no placar, no resultado). No CS Rank a dificuldade dos bots acompanha a patente.
* **Patentes** (só CS Rank; o CS Normal nunca mexe nelas): Bronze, Prata, Ouro, Diamante, Esmeralda, Ruby, Mestre, Grão-Mestre, Lenda.
  Pontos vêm de vitória/derrota, desempenho (dano, abates, assistências, rodadas), diferença de força entre as equipes e valem menos contra
  bots, adversários repetidos ou da mesma rede; abandono penaliza. Ganho cai e perda sobe a partir do Ruby.
* **Economia**: *dinheiro* (armas, skins, itens; limite diário vindo de partidas) e *gemas* (raras: skins exclusivas, personagem especial,
  patentes altas, missões difíceis). Tudo é gravado e validado **no servidor**; o cliente só pede a compra. Dinheiro da rodada do CS é outro, só da partida.
* **Combate**: 200 de vida, regeneração depois de 6 s sem dano, colete (tronco) e capacete (cabeça), dano e acerto calculados no servidor com
  compensação de latência; números de dano brancos (corpo) e amarelos (cabeça).
* **Armas**: 15 armas, cada uma com miras físicas (ferro, ponto vermelho, 2x, 4x ou luneta), recuo próprio, recarga própria por categoria (pistola, fuzil, submetralhadora, escopeta
  com munição uma a uma, sniper com ferrolho) e inspeção (tecla F, ou toque no ícone da arma no HUD).
* **Gráficos**: Suave, Padrão, Alto e Ultra de verdade (texturas de 128 a 1024 px, normal maps, sombras, ambiente refletido, vegetação,
  alcance de visão) e modo **Automático** que parte do que o aparelho informa e baixa resolução/qualidade se o FPS cair.

## Testes

```
npm test    # núcleo (partidas simuladas só de bots), granadas, bots, manifesto/orientação, servidor, regras/rank, login com Google e sistema social (contas, amigos, grupos, Sorte Royale)
```

Testes de navegador (`tests/browser/*.js`, Playwright + Chromium; rode **um de cada vez**, o servidor sobe de verdade):

| Teste | O que cobre |
|---|---|
| `touch.js check fixed` / `check dynamic` | analógico com toques reais (CDP): 4 direções, círculos, diagonais, soltar rápido, segurar, analógico + tiro + câmera, vários botões, abrir/fechar menus, girar o aparelho |
| `ui2.js`, `ui3.js` | todas as telas e botões; login → convidado → lobby → modos → perfil → Sorte Royale → configurações |
| `ui4.js` | dois navegadores: amigos por ID e nome, solicitações, convite, grupo e **mesmo time** na partida |
| `ui5.js` | HUD: miras, FPS/ping, placar, minimapa, sem nomes de inimigos, sensibilidades por mira |
| `ui6.js` | granada numa partida CS real (loja, saldo da partida, limite, botão, voo, explosão, editor de HUD) |
| `music.js` | arquivo do servidor/jogador, início em 1:40, fades, mudo, modos de partida, sem duplicar, Range |
| `leak.js` | memória de vídeo volta ao nível do lobby depois de várias partidas |
| `gunshot.js` | fotografa as armas (parada e mirando) em `tests/browser/out/` |
| `fbgoogle.js`, `fbquick.js`, `fbrooms.js`, `fbdrop.js` | Firebase/Google contra um **Firebase simulado** |
| `flow1-4.js`, `modes.js`, `shop.js`, `portrait.js`, `lowend.js`, `perf.js` … | partidas completas, modos, loja/economia, orientação, aparelho fraco, desempenho |

**Nenhum teste fala com o Firebase real** (`tests/browser/fbmock.js` simula; o de Google usa chaves RSA sintéticas). Se o seu computador for fraco, feche outros navegadores: dois jogadores renderizando ao mesmo tempo pesam.

## Limites conhecidos (sem rodeios)

* Não há **texturas comprimidas por GPU** (KTX2/ASTC): faltou ferramenta para gerar. O nível Baixo usa texturas de 128 px, que ocupam
  pouquíssima memória, mas não é compressão. Só um mapa fica na memória por vez, e a resolução cai sozinha em aparelhos lentos.
* Salas privadas e a partida rápida sem servidor rodam no celular do dono (por isso não valem moedas nem pontos) e usam o Firebase (ou o PeerJS, se escolhido nas Configurações).
* **Firebase e login com Google nunca foram executados contra o Firebase de verdade**: só contra um simulado e com chaves de teste. O popup real do Google, as regras publicadas
  (`firebase/database.rules.json`), a latência real e as cotas do plano grátis precisam ser conferidos por você depois de seguir os passos acima.
* Login com Google exige o servidor Node no ar (ele valida o token e guarda a conta).
* Contas por navegador: sem e-mail. Para trocar de aparelho, crie usuário e senha em **Perfil → Conta**.
* O progresso do PEX ARENA (versão antiga) não é migrado para as contas novas.
* Testei em Chromium com renderização por software, não em aparelhos Android reais; os números de FPS reais dependem do celular. Os toques do analógico foram **sintéticos** (CDP): a causa exata do travamento que você via num aparelho real
  não pôde ser reproduzida; a correção é estrutural (tabela única de dedos, limpeza central, reconciliação por quadro), mas **teste no seu celular**.
* **Música**: sem o arquivo autorizado não há "Ticket to the Rome" (o jogo não a traz nem baixa). **Voz da equipe** e **auto-coleta** não existem no jogo, e por isso aparecem como "indisponível"/"não se aplica" em vez de falsos botões.
* **Incubadora** (Sorte Royale) não tem tempo de espera: gira como as outras. Só existe **granada de fragmentação** (sem fumaça ou flash).
* Presença online e grupos ficam **na memória do servidor** (somem se ele reiniciar; contas, amigos e itens são gravados). Salas P2P/Firebase não usam grupos nem DML ID.
* Não há filtro de palavrões nos apelidos; os textos de Termos de Serviço e Política de Privacidade são **resumos provisórios** que você precisa substituir pelos seus.
* Idioma: só português. Os modelos 3D das armas e dos soldados são **procedurais** (formas geradas por código), não malhas esculpidas.
* Imagens de referência diziam "PEX ARENA"/"PEX STUDIOS": usei só o layout e a identidade, com o nome DML: CROSSFIRE.
