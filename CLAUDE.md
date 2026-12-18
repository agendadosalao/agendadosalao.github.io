# Agenda do Salão — contexto para o Claude Code

App para salões de beleza do Bruno (dono do OrçaOn). Ele vende a mensalidade pessoalmente; a cliente do salão usa de graça.
Tudo em português do Brasil, tema rosé/berry, feito para celular. Sem build: HTML/CSS/JS puros, um arquivo por app.

## Endereços (GitHub Pages da organização `agendadosalao`)
- `/` → `index.html` — app da equipe do salão
- `/admin` → `admin.html` — painel do dono (Bruno)
- `/codigo-do-salao` → `404.html` (cópia do `cliente.html`) — app da cliente com link curto
- `cliente.html?s=codigo` também funciona

**Sempre que mudar `cliente.html`, copie para `404.html`** (`cp cliente.html 404.html`).

O repositório antigo `Brunolemosxd/mural-salao` tem uma cópia dos mesmos arquivos (links antigos). Este aqui é o principal.

## Firebase (projeto `mural-salao`, plano grátis Spark)
- Config já embutida em `FIREBASE_CONFIG` nos 3 arquivos. Com `null`, o app roda só no aparelho (localStorage) com dados de exemplo — é assim que se testa localmente.
- Auth: e-mail/senha (conta do salão = `codigo@mural-salao.app`, ou `codigo.N@...` depois de trocar a senha) e Anônimo (cliente).
- Cada app usa uma instância Firebase com nome próprio para não dividir o login no mesmo navegador: equipe = padrão, cliente = `'cliente'`, painel = `'dono'`.
- Regras em `firestore.rules` (publicar no console: Firestore › Regras). Admin = doc `admins/{uid}`.

### Dados
- `membros/{uid}` → `{salaoId}` (liga a conta ao salão)
- `saloes/{sid}` → ficha: `nome, ativo, vence, plano ('teste'|'pago'), foto, uid, email (login interno), versao, contato (WhatsApp da dona, com máscara), emailDona, senha (do salão: 6 números sorteados pelo painel, para o dono consultar; gravada ao criar e no "Nova senha")` — só o admin escreve
- `saloes/{sid}/meta/config` → configuração do salão (nome, pinGerente, abre, fecha, dias, endereco, whats, instagram, tipo, logo, diasEsp, aceitaPedidos, ultimoBackup)
- `saloes/{sid}/{profs,servicos,ags,avisos,clientes,caixa,pedidos}` → dados da equipe
- `saloes/{sid}/publico/info` e `publico/marca` → o que a cliente vê (serviços, profissionais, horários, foto)
- `saloes/{sid}/publico/login` → e-mail interno para entrar só com o código
- `saloes/{sid}/publico/g_{id}` → foto da galeria (`tipo:'foto', profId, servicoId, servico, legenda, thumb 200px, ts, autor, rosto`) e `publico/gm_{id}` → foto grande 800px (`tipo:'fotoM', img`). Fica em `publico` para a cliente ler sem mudar regras.
- `saloes/{sid}/ocupados/{agId}` → horários ocupados sem nome de cliente (espelho da agenda)

## Funcionalidades já feitas (index.html)
Mural (urgente em destaque, "ciente"), Agenda por profissional (segurar = concluir/remarcar/cancelar, pagamento), Pedidos do app da cliente (aceitar/sugerir/recusar), Clientes, Serviços (toda a equipe edita), Painel (resumo, caixa, comissões, equipe, Dados da Empresa com % de perfil), WhatsApp com mensagem pronta + link do Google Maps, feriados nacionais/RS com pergunta na véspera, avisos de fim do teste/plano (7 dias e último dia), backup em arquivo + lembrete semanal, lembrete do horário para a cliente no dia anterior (card no Mural com WhatsApp pronto; `ags.lembrado`), PIN da gerência criado no primeiro acesso, botão verde "Ajuda" no topo (WhatsApp `SUPORTE_WHATS`), faixa VIP no topo com os dias restantes (só gerência), tema de Natal de 1/dez a 6/jan (desliga tocando no ícone do usuário no topo; `localStorage salaoMural_natal`).

## Tema Barbearia
- `meta/config.tema` = `''` (salão rosé) ou `'barbearia'` (preto/creme, vermelho couro, latão, títulos em Oswald maiúsculo e faixa de poste de barbeiro `.poste` no topo). Escolhe em Painel › Dados da Empresa (cartões "🌸 Salão / 💈 Barbearia") ou no painel do dono ao criar o salão (`#nTm`).
- CSS: `:root[data-tema=barbearia]{…}` troca as variáveis em `index.html` e `cliente.html`. `aplicaTema()` põe `data-tema` no `<html>` e guarda no localStorage (`salaoMural_tema` / `clienteSalao_tema_{sid}`) para não piscar. Vai para a cliente por `publico/info.tema`. No WhatsApp, 💖 vira 💈.

## Vários serviços num pedido
- Cliente escolhe 1 a 6 serviços (toque marca/desmarca, numerados na ordem), escolhe a profissional de cada um (ou "Qualquer") e o app acha horários em sequência, cada serviço na agenda da profissional certa.
- Pedido com mais de 1 serviço tem `itens: [{servicoId, servico, profId, ini (min depois do início), dur, valor}]`; `servico` = nomes com " + ", `dur`/`valor` = totais, `profId` = do 1º. Pedido de 1 serviço continua sem `itens`.
- Ao aceitar, cria um `ag` por item com `grupo` (= id do pedido), `item` (índice) e `combo` (texto "08:00 Escova (Ana) + …", aparece no Mural, nas ações e no WhatsApp). Lembrete do dia anterior: um por pacote. Remarcar/cancelar oferecem mover/cancelar o pacote todo.
- Aceitar em parte: em Pedidos, tocar num serviço tira/põe (`pedFora`, só na tela). Os tirados ficam em `itens` com `fora:true`; `servico/valor/dur/profId/hora` passam a ser só dos aceitos (`parcial:true`). A cliente vê riscado "o salão não vai conseguir fazer" e o WhatsApp/notificação avisam.

## Galeria de trabalhos
- Equipe: Serviços › "📸 Fotos dos trabalhos" › Postar foto (corta quadrado e comprime no celular; escolhe profissional, serviço e legenda; se aparece o rosto, exige "A cliente autorizou"). Máx. 30 por profissional (a mais antiga sai). Apaga: a própria profissional ou a gerência. Sem nuvem fica em `S.galeria` (localStorage).
- Cliente: "Nossos trabalhos" na tela inicial e tela `galeria` (filtro por profissional e por serviço, grade de 4, foto grande com "💖 Quero esse" → já abre o horário com o serviço e a profissional).

## Notificações no celular (Web Push, grátis)
- `sw.js` (raiz) recebe as notificações (Firebase Cloud Messaging). Chave pública `PUSH_VAPID` no `index.html` e no `cliente.html`; vazia = tudo desligado.
- Equipe: card "🔔 Ative as notificações" no Mural (e botão no ícone do usuário). Token em `saloes/{sid}/push/{DEV}`. Cliente: "Me avise" depois de pedir horário; token em `saloes/{sid}/pushCli/{uid}`.
- Os apps gravam `fila/{id}` `{sid, tipo: pedido|cancelou|resposta|urgente, ref, ts, por}`. O robô `push/enviar.js` roda no GitHub Actions (`.github/workflows/notificacoes.yml`, a cada 5 min; 21h UTC = lembrete do dia seguinte para a cliente), monta a mensagem, envia e apaga da fila. Segredo `FIREBASE_SA` (JSON da conta de serviço) no GitHub. iPhone só com o app na tela inicial (iOS 16.4+).

## Cobranças (admin.html)
- Planos: Individual (1 prof.) R$ 24,90/mês ou R$ 249/ano · Salão (até 3) R$ 39,90 ou R$ 399 · Salão maior (4+) R$ 59,90 ou R$ 599. Preços editáveis no painel.
- Pix do dono em `cobranca/config` (só admin; também guardado no localStorage do aparelho). A chave NÃO fica no código.
- "Cobrar no Pix" gera Pix copia e cola (BR Code estático com CRC16) + QR (qrcode-generator, MIT, embutido) + WhatsApp. "Recebi" grava em `saloes/{sid}`: `pacote, ciclo, valor, pagamentos[]` e estende `vence`.
- Botão "Passo a passo da tela inicial" no cartão do salão: envia `ajuda/tela-inicial-{android,iphone}.jpg` pelo compartilhar do aparelho (navigator.share com arquivos); sem suporte, abre o WhatsApp com o link das imagens.
- O painel copia o Pix e os preços para `saloes/{sid}.cobr` de cada salão (ao abrir e ao salvar); o app da equipe lê dali (e tenta `cobranca/publico` como reserva). No app da equipe, a gerência vê o card VIP no Mural (dias restantes do teste, ou do plano quando faltam ≤7 dias) e escolhe o plano; a escolha vai para `meta/config.planoEscolhido` e aparece no painel do dono (já selecionada no "Cobrar").

## Limites do plano (só quando `plano==='pago'`; em teste não tem limite)
- Individual: 1 profissional e 2 aparelhos · Salão: 3 e 5 · Salão maior: sem limite. `saloes/{sid}.limAp` (painel do dono) libera mais aparelhos para um salão.
- Profissionais além do limite (pela ordem em `S.profs`) não entram; "+ Profissional" mostra o limite com botão de mudar de plano.
- Aparelhos: cada navegador tem um id (`localStorage salaoMural_dev`) e se registra em `saloes/{sid}/aparelhos/{id}` (`nome, primeiro, ultimo, quem`). Passou do limite: tela `#bloqAp` para desconectar outro com o PIN da gerência. Aparelho apagado da lista sai da conta. O dono vê e desconecta no painel ("Aparelhos: x de y › ver").

## Como trabalhar
- Antes de publicar: extrair os `<script>` e rodar `node --check`; testar com Playwright numa cópia com `FIREBASE_CONFIG = null` (viewport 390x844). Para o modo nuvem, dá para simular o Firebase com um `window.firebase` falso via `add_init_script`.
- Cuidado com comentário `//` no meio de linha que tenha mais código depois (já quebrou o painel uma vez).
- Commit e push direto na `main`; o GitHub Pages publica em ~1 minuto.
- O Bruno fala português, prefere respostas curtas e testa pelo celular.
