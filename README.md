# DML: CROSSFIRE

FPS 3D tático para navegador (celular e computador). Este pacote tem **o jogo (cliente)** e **o servidor** que ele precisa para
CS Normal, CS Rank, contas, loja e moedas.

```
shared/   regras do jogo usadas igualmente pelo servidor e pelo celular (armas, mapas, bots, partida, rank, economia)
server/   servidor Node.js sem dependências (HTTP + WebSocket próprio): contas, compras, matchmaking, partidas, rank
client/   código-fonte do jogo (JS, CSS, HTML)
public/   index.html (gerado por `node tools/build.js`) + vendor/three.min.js (reserva do three.js)
tools/    build.js (junta tudo em um index.html)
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

Teste de saúde: `GET /health`.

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
* **Armas**: 15 armas, cada uma com miras físicas, recuo próprio, recarga própria por categoria (pistola, fuzil, submetralhadora, escopeta
  com munição uma a uma, sniper com ferrolho) e inspeção (tecla F, ou toque no ícone da arma no HUD).
* **Gráficos**: Baixo, Médio, Alto e Ultra de verdade (texturas de 128 a 1024 px, normal maps, sombras, ambiente refletido, vegetação,
  alcance de visão) e modo **Automático** que parte do que o aparelho informa e baixa resolução/qualidade se o FPS cair.

## Testes

```
npm test                       # núcleo (20 partidas simuladas), servidor (63 verificações) e regras/rank (64 verificações)
node tests/browser/flow3.js cs # exemplo de teste de navegador: partida CS completa com um jogador automático
```

Os testes de navegador (`tests/browser/*.js`) usam Playwright + Chromium e sobem o servidor de verdade.

## Limites conhecidos (sem rodeios)

* Não há **texturas comprimidas por GPU** (KTX2/ASTC): faltou ferramenta para gerar. O nível Baixo usa texturas de 128 px, que ocupam
  pouquíssima memória, mas não é compressão. Só um mapa fica na memória por vez, e a resolução cai sozinha em aparelhos lentos.
* Salas privadas (P2P pelo PeerJS) rodam no celular do dono; por isso não valem moedas nem pontos. Dependem do serviço público do PeerJS e de internet.
* Contas por navegador: sem e-mail. Para trocar de aparelho, crie usuário e senha em **Perfil → Conta**.
* O progresso do PEX ARENA (versão antiga) não é migrado para as contas novas.
* Testei em Chromium com renderização por software, não em aparelhos Android reais; os números de FPS reais dependem do celular.
