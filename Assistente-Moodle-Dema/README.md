# 🎓 Assistente Moodle Demà — Equipe Bojador (v5.3)

Extensão de navegador (Manifest V3 para Google Chrome, Microsoft Edge e navegadores baseados em Chromium) desenvolvida para automatizar a rotina pedagógica dos instrutores e tutores da **Unidade Bojador** na plataforma **Moodle Demà Digital** (`demadigital.renapsi.org.br`).

---

## 📋 Índice

1. [Visão Geral e Principais Funcionalidades](#-1-visão-geral-e-principais-funcionalidades)
2. [Arquitetura e Estrutura de Arquivos](#-2-arquitetura-e-estrutura-de-arquivos)
3. [Regras de Negócio e Inteligência de Filtragem](#-3-regras-de-negócio-e-inteligência-de-filtragem)
4. [Passo a Passo de Como Funciona (Guia de Uso)](#-4-passo-a-passo-de-como-funciona-guia-de-uso)
   - [4.1. Instalação da Extensão](#41-instalação-da-extensão)
   - [4.2. Uso na Aba de Participantes (Seleção + Mensagem)](#42-uso-na-aba-de-participantes-seleção--mensagem)
   - [4.3. Uso na Seção "Restringir Acesso" (Grupos + Datas em 5+ Blocos)](#43-uso-na-seção-restringir-acesso-grupos--datas-em-5-blocos)
   - [4.4. Personalização de Tutores e Edição Manual de Turmas](#44-personalização-de-tutores-e-edição-manual-de-turmas)
   - [4.5. Gráfico de Análise Automático](#45-gráfico-de-análise-automático)
   - [4.6. Painel Admin: Importação do SharePoint (.xlsx) e Publicação no GitHub](#46-painel-admin-importação-do-sharepoint-xlsx-e-publicação-no-github)
   - [4.7. Auditor Automático de Vídeos Panda (Bloco "Pé na Estrada")](#47-auditor-automático-de-vídeos-panda-bloco-pé-na-estrada)
5. [Fluxo Técnico Interno (Por Dentro do Código)](#-5-fluxo-técnico-interno-por-dentro-do-código)
6. [Segurança e Privacidade (LGPD)](#-6-segurança-e-privacidade-lgpd)

---

## 🚀 1. Visão Geral e Principais Funcionalidades

O **Assistente Moodle Demà v5.3** elimina o trabalho manual repetitivo de marcar dezenas de checkboxes de alunos ou configurar dezenas de caixas de grupos e datas nas atividades do Moodle:

- **Dashboard de Gráficos de Análise (Acessos aos Recursos/Atividades)**: Ao clicar em **`📊 Gráficos`** (requer login ativo na plataforma), acessa automaticamente os dados de *Acessos aos recursos/atividades* (`block_analytics_graphs`) e consolida **todas as turmas do Tutor de uma só vez** separadas por **☀️ Manhã** e **🌇 Tarde**, exibindo todos os alunos que **não fizeram** cada atividade (ex.: *Fórum de Abertura*, *Tarefa*, *Questionário*), além de matriz geral de pendências, cópia rápida e exportação `.CSV`.

- **Memória do Estado Minimizado**: Ao clicar em minimizar (`—`), o painel lembra automaticamente dessa preferência entre páginas, recarregamentos e abas do Moodle (salvo em `localStorage` + `chrome.storage.local`) até que você clique em expandir (`➕`).

- **Seleção Precisa de Participantes (Manhã / Tarde)**: Expande automaticamente a lista completa de alunos da sala, identifica os códigos de turma em cada linha, marca apenas os jovens pertencentes ao tutor, turno (`.xM.` ou `.xV.`) e dia da semana selecionados, e já abre a janela modal de envio de mensagem pronta para digitar.
- **Automação de Restrições de Acesso (5+ Blocos)**:
  - Cria automaticamente a estrutura de conjuntos de restrição (1º Bloco Manhã, 2º Bloco Tarde, ou múltiplos blocos existentes) caso a atividade esteja vazia.
  - Preenche todas as caixas de seleção de **Grupo** correspondentes ao turno, tutor e dia da semana, removendo caixas excedentes e configurando os conectores lógicos (`Deve` / `Qualquer` / `Tudo`).
  - Atualiza simultaneamente todas as linhas de **Data** (`de` / `até`) em todos os blocos de restrição, sincronizando o estado interno do YUI/Moodle e o JSON oculto do formulário (`availabilityconditionsjson`).
  - Detecta automaticamente atividades do bloco **"Pé na Estrada"** (que normalmente não levam restrição) e alerta o instrutor antes de aplicar alterações.
- **Recolhimento Automático da Barra Lateral Esquerda**: Fecha automaticamente o menu lateral esquerdo do Moodle (versões 3.x e 4.x) para ampliar a área útil da tela, respeitando caso o usuário decida abri-lo manualmente.
- **Sincronização Automática em Nuvem (GitHub Sync)**: Mantém a lista de tutores, turmas, módulos, exceções de dia efetivo e janelas de substituição sempre atualizada a partir do repositório GitHub, sem exigir reinstalação da extensão.
- **Sistema de Deltas para Edições Manuais**: Caso um tutor adicione ou remova uma turma manualmente no painel lateral, essa modificação é salva como um *delta* (`adicionadas` / `removidas`) e preservada mesmo quando a base da nuvem recebe atualizações.
- **Painel Admin com Leitor `.xlsx` Nativo**: Permite arrastar a planilha `.xlsx` ou `.csv` baixada do SharePoint diretamente no navegador (100% offline/client-side), visualizar as diferenças (*diff*) e publicar a nova versão do `turmas.json` no GitHub com 1 clique.
- **Auditor Automático de Vídeos Panda (Bloco "Pé na Estrada")**: Percorre automaticamente em segundo plano o caminho `Hall Principal ➔ Módulo / Arco / Olimpismo ➔ Tema do Encontro ➔ Bloco Pé na Estrada`, identifica se o vídeo já está na versão **Panda Video** (`✅ Com Panda`), se ainda está em outro player (`⚠️ Sem Panda: YouTube, Vimeo, Drive, MP4`), ou se o bloco está sem vídeo (`❌ Sem Vídeo`), permite **assistir/validar o vídeo direto na tela do auditor** sem navegar pelo caminho longo e exporta a lista completa em `.CSV`/Excel ou texto pronto.

---

## 📂 2. Arquitetura e Estrutura de Arquivos

```text
Assistente-Moodle-Dema-v5.0/
├── manifest.json       # Configuração da extensão Chrome (Manifest V3)
├── shared-config.js    # Configurações globais, Regex, sanitização e Base Padrão v4.6
├── background.js       # Service Worker: cache e sincronização automática com o GitHub
├── bridge.js               # Ponte segura (ISOLATED <-> MAIN world) via window.postMessage
├── content.js              # Motor principal injetado no Moodle (UI flutuante + automação DOM/YUI)
├── assistente-dema.user.js # Instalador Userscript (Tampermonkey/Violentmonkey) c/ auto-update via GitHub
├── popup.html          # Interface do popup da extensão na barra do navegador
├── popup.js            # Lógica de status da sincronização e atalho para o Painel Admin
├── admin.html          # Interface do Painel Administrativo (Importação XLSX, Editor e Publicação)
├── admin.js            # Lógica do Painel Admin, cálculo de diff e upload via GitHub REST API
├── xlsx-parser.js      # Descompactador ZIP/Deflate e parser XML/CSV 100% nativo para planilhas
├── turmas.json         # Base de dados estruturada (tutores, turmas, módulos, regras)
└── icon16/48/128.png   # Ícones da extensão
```

### Papel de Cada Componente

| Arquivo | Mundo / Contexto | Responsabilidade Principal |
| :--- | :--- | :--- |
| `manifest.json` | Extensão | Declara permissões (`storage`), acesso ao GitHub (`raw.githubusercontent.com` e `api.github.com`), Service Worker e injeção em `*://demadigital.renapsi.org.br/*`. |
| `shared-config.js` | Compartilhado | Define `DEMA_CONFIG`: constantes de repositório, limites de segurança, expressões regulares de códigos `.APC`, normalização, validação de versão e a base padrão embutida (`v4.6`). |
| `background.js` | Service Worker | Busca `turmas.json` no GitHub com timeout de 5s, gerencia cache em `chrome.storage.local` (TTL automático de 3 min, cooldown manual de 8s) e valida integridade/versão. |
| `bridge.js` | Content Script (`ISOLATED`) | Faz a ponte entre `chrome.storage.local` / `chrome.runtime` e o script principal da página usando eventos `window.postMessage` verificados por origem. |
| `content.js` | Content Script (`MAIN`) | Roda diretamente no contexto da página do Moodle para acessar `window.M` (Moodle Core Availability) e `window.Y` (YUI), renderiza o painel flutuante e executa as automações. |
| `popup.html` / `popup.js` | Action Popup | Exibe diagnósticos rápidos (origem da base, versão, data, contagem de tutores/turmas, horário da última checagem) e botões de sincronização e acesso ao Admin. |
| `admin.html` / `admin.js` | Options Page | Painel completo para importar planilhas `.xlsx`/`.csv`, editar tutores/regras/módulos, visualizar diff e publicar direto no GitHub via Personal Access Token (PAT). |
| `xlsx-parser.js` | Options Page | Lê arquivos `.xlsx` descompactando o container ZIP via `DecompressionStream('deflate-raw')` e interpretando o XML das planilhas sem bibliotecas externas. |

---

## 🧠 3. Regras de Negócio e Inteligência de Filtragem

### 3.1. Anatomia e Normalização do Código de Turma
Os códigos de turma seguem padrões como `3872.APC02.2M.100`, `03872.APC09.0M.54` ou `4.0.APC02.3V.91`.
A função `normalizarCodigoTurma()` padroniza variações de digitação para evitar falhas de cruzamento:
- Remove zeros à esquerda no código inicial (`03872...` → `3872...`).
- Unifica `4.0.APC` para `4.APC` e `.APC.02` para `.APC02`.
- Identifica o **Turno** pelo sufixo do bloco central:
  - **`M` (Manhã)**: Regex `/\.\d+M\./i` (ex.: `.0M.`, `.2M.`, `.4M.`).
  - **`V` (Vespertino / Tarde)**: Regex `/\.\d+V\./i` (ex.: `.0V.`, `.2V.`, `.4V.`).

### 3.2. Filtragem por Dia da Semana e Exceções (`dia_efetivo`)
O dígito imediatamente anterior à letra do turno indica o dia da semana da turma:
- `.0M.` / `.0V.`: **Turmas Diárias** (sempre incluídas em qualquer dia útil selecionado).
- `.2M.` / `.2V.`: **2ª Feira** (código de dia `2`).
- `.3M.` / `.3V.`: **3ª Feira** (código de dia `3`).
- `.4M.` / `.4V.`: **4ª Feira** (código de dia `4`).
- `.5M.` / `.5V.`: **5ª Feira** (código de dia `5`).
- `.6M.` / `.6V.`: **6ª Feira** (código de dia `6`).

> **Exceções de Grade (`dia_efetivo`)**: Algumas turmas possuem no código um dígito diferente do dia real em que a aula ocorre na grade horária (por exemplo, `"3872.APC01.4M.115": 2`, que tem `.4M.` no código mas ocorre na 2ª feira). O mapa `dia_efetivo` sobrescreve o dígito do código automaticamente.

> **Fallback Inteligente de Dia**: Se para a data selecionada nenhuma turma da sala corresponder ao dia específico da semana, o assistente faz fallback automático e seleciona todas as turmas daquele instrutor/turno presentes na sala.

### 3.3. Janela Pedagógica e Substituição Automática (`substituicoes`)
Quando um instrutor específico está selecionado no painel (ex.: `Kleyton`), a função `resolverContextoInstrutorNaSala()` analisa todas as turmas existentes na sala do Moodle atual:
1. **Caso Titular**: Se o instrutor possui ao menos 1 turma própria naquela sala, o assistente filtra **estritamente** pelas turmas titulares dele.
2. **Caso Substituição (Janela)**: Se o instrutor **não possui nenhuma turma própria** naquela sala, o assistente consulta a lista de substituições (`SUBSTITUICOES_JANELA`) na ordem de prioridade configurada. Ao encontrar um colega substituível que possua turmas na sala, aplica o filtro desse colega e indica no visor: `(Subst. NomeDoTitular)`.

---

## 📖 4. Passo a Passo de Como Funciona (Guia de Uso)

### 4.1. Instalação da Extensão
1. Baixe ou descompacte a pasta do projeto `Assistente-Moodle-Dema-v5.0` no computador.
2. No navegador Google Chrome ou Microsoft Edge, acesse `chrome://extensions/` (ou `edge://extensions/`).
3. Ative a chave **Modo do desenvolvedor** (no canto superior direito).
4. Clique em **Carregar sem compactação** (*Load unpacked*) e selecione a pasta do projeto.
5. A extensão será instalada e fará automaticamente a primeira sincronização com a nuvem.

### 4.1-B. Instalação Gratuita com Atualização Automática de Código (Userscript no Chrome)
Para que novos recursos e correções cheguem automaticamente no Chrome **sem pagar taxa da Chrome Web Store** e **sem precisar baixar pasta novamente**:
1. Instale gratuitamente na Chrome Web Store a extensão **Violentmonkey** ou **Tampermonkey** (apenas 1 vez). *(Se você já tinha a extensão descompactada antiga no `chrome://extensions`, desative ou remova-a depois de migrar para evitar conflito — suas preferências salvas no Moodle continuam no `localStorage`.)*
2. Abra o link direto de instalação: `https://raw.githubusercontent.com/GbezerraOficial/central-instrutor/main/Assistente-Moodle-Dema/assistente-dema.user.js`
3. Clique em **Instalar** na tela que o Violentmonkey/Tampermonkey abrir e recarregue a aba do Moodle (`F5`).
4. Nas próximas atualizações publicadas no GitHub (`@updateURL`), o gerenciador atualizará o código sozinho (ou imediatamente ao clicar em **Verificar atualizações**).

---

### 4.2. Uso na Aba de Participantes (Seleção + Mensagem)
Quando você acessa a página de **Participantes** de qualquer curso no Moodle (`demadigital.renapsi.org.br`), o painel flutuante aparece no canto inferior esquerdo:

1. **Escolha o Instrutor / Tutor**:
   - No menu suspenso **Instrutor / Tutor**, selecione o seu nome (ex.: `👤 Guilherme (99 turmas)`) ou deixe em `🌐 Todas da Sala (.xM. / .xV.)` para filtrar qualquer turma da sala.
2. **Verifique a Data da Aula / Filtro**:
   - O campo **Data da Aula / Filtro** vem preenchido com a data de hoje (definindo automaticamente o dia da semana, de 2ª a 6ª feira). Caso queira filtrar turmas de outro dia da semana, basta alterar a data.
3. **Clique no Botão do Turno Desejado**:
   - Clique em **☀️ Manhã (M)** ou **🌇 Tarde (V)**.
4. **O que o Assistente faz automaticamente em segundos**:
   - Recolhe a barra lateral esquerda do Moodle para liberar espaço.
   - Verifica se a tabela está paginada (ex.: mostrando apenas 20 alunos) e clica automaticamente em **"Mostrar todos"**, aguardando o carregamento completo via AJAX.
   - Percorre todas as linhas da tabela, extrai os códigos de turma de cada participante e marca apenas os checkboxes que correspondem ao tutor, turno e dia da semana (desmarcando os demais).
   - Aciona automaticamente a caixa de seleção **"Com os selecionados..." → "Enviar uma mensagem"**.
   - Remove eventuais modais ou fundos escuros (*backdrops*) duplicados gerados pelo Moodle e posiciona o cursor dentro da caixa de texto da mensagem.

---

### 4.3. Uso na Seção "Restringir Acesso" (Grupos + Datas em 5+ Blocos)
Ao editar uma atividade ou seção do Moodle que possua a área **Restringir acesso**:

1. **Proteção Automática "Pé na Estrada"**:
   - Se a atividade ou seção tiver "Pé na Estrada" no título ou na trilha de navegação (*breadcrumb*), o visor fica vermelho (`⛔ Bloco "Pé na Estrada" Detectado!`) e pede confirmação antes de preencher restrições.
2. **Para Preencher os Grupos (Manhã e Tarde)**:
   - Selecione o **Instrutor / Tutor** e a **Data de Referência** no painel.
   - Clique em **⚡ Preencher Turmas M e V (Todos Blocos)**.
   - **O que acontece passo a passo**:
     - Se a seção "Restringir acesso" estiver recolhida, o assistente a expande automaticamente.
     - Se ainda **não existir nenhuma estrutura** de restrição criada, o assistente constrói automaticamente 2 conjuntos completos:
       - **1º Bloco (Manhã)** com 2 condições de Data (`de` e `até`), conector `Tudo` e um subconjunto de Grupos com conector `Qualquer`.
       - **2º Bloco (Tarde)** com a mesma estrutura.
     - Se a atividade **já tiver 2, 5 ou mais blocos**, o assistente detecta automaticamente o turno de cada subconjunto de grupos (analisando os grupos já selecionados, o horário da condição de data do bloco pai — antes ou depois das 12h — ou alternância par/ímpar).
     - Preenche todos os grupos correspondentes ao filtro, reaproveitando caixas existentes, criando novas caixas apenas para grupos faltantes e excluindo caixas sobressalentes.
3. **Para Atualizar a Data em Todos os Blocos**:
   - Escolha a data desejada no calendário do painel flutuante.
   - Clique em **📅 Aplicar Data (5+ Blocos)**.
   - **O que acontece passo a passo**:
     - Localiza todas as linhas de condição de data (`de` e `até`) em todos os blocos da atividade.
     - Caso algum bloco de nível 1 esteja sem as duas datas (`de` e `até`), cria as linhas faltantes automaticamente.
     - Altera os seletores de Ano, Mês e Dia em cada linha, preservando os horários configurados.
     - Atualiza os timestamps internos do YUI (`yNode.setData('time', ts)`), invoca `M.core_availability.form.update()` e reescreve os timestamps diretamente na árvore JSON do campo oculto `availabilityconditionsjson` (garantindo que o Moodle salve a data correta ao submeter o formulário).

---

### 4.4. Personalização de Tutores e Edição Manual de Turmas
No próprio painel flutuante dentro do Moodle, há três botões de ferramentas rápidas:

- **👤+ Novo Tutor**:
  - Permite cadastrar um tutor personalizado localmente, colando os códigos de suas turmas (um por linha ou separados por espaço/vírgula).
- **✏️ Editar Turmas**:
  - Abre o editor inline para o tutor atualmente selecionado.
  - **Adição Rápida com Autocompletar**: O campo de adicionar turma sugere automaticamente (via `<datalist>`) códigos de turmas presentes na sala atual do Moodle que ainda não estão na lista do tutor.
  - **Remoção Individual e Restauração**: Cada turma exibe seu ícone de turno (☀️/🌇) e um botão `✖` para remoção imediata. Turmas removidas da base padrão ficam listadas em uma seção recolhível para que possam ser restauradas com 1 clique (`↩️`).
  - **Modo Lote (`📝 Lote`)**: Permite editar toda a lista de turmas em uma caixa de texto livre.
  - **Persistência Inteligente**: Todas as alterações são salvas no `localStorage` e replicadas via `bridge.js` para `chrome.storage.local` (`dema_user_overrides`), sobrevivendo a atualizações da nuvem.

---

### 4.5. Dashboard de Gráficos de Análise (Acessos aos Recursos/Atividades)
Ao clicar no botão **`📊 Gráficos`** no painel flutuante (ou no ícone **`📊`** do cabeçalho — **disponível apenas quando logado na plataforma Demà Digital**):
1. **Acesso Automático ao Gráfico de Análise**: O assistente consulta automaticamente `/blocks/analytics_graphs/graphresourcestartup.php` e `graphresourceurl.php` do Encontro atual (ou de qualquer Encontro selecionado no seletor do topo).
2. **Consolidação por Tutor e Turno (sem precisar selecionar turma por turma)**:
   - Selecione o **Tutor** (com detecção automática de substituição de janela) e alterne entre **☀️ Manhã**, **🌇 Tarde** ou **📊 Ambos**.
   - Todas as turmas daquele tutor no turno escolhido são somadas automaticamente em uma visão única (com chips clicáveis caso queira isolar/ocultar uma turma específica).
3. **Foco em Quem NÃO Fez + Envio Direto de E-mail**:
   - Na coluna esquerda, clique em qualquer atividade (ex.: **Fórum de Abertura**, **Questionário**, **Tarefa**).
   - Na coluna direita, veja imediatamente **todos os alunos do turno que NÃO fizeram** (com resumo de quantidade, porcentagem, turmas com pendência, checkbox individual e link para o perfil) ou alterne para **📋 Pendências por Aluno**.
   - Clique em **`✉️ Mandar E-mail (N)`** para enviar e-mail diretamente pelo Moodle (`/blocks/analytics_graphs/email.php`) para todos os alunos selecionados que não fizeram a atividade (com assunto automático, botão de modelo de lembrete e opção de cópia para professores), ou exporte via **`📋 Copiar Lista`** / **`📊 Baixar CSV`**.

---

### 4.6. Painel Admin: Importação do SharePoint (.xlsx) e Publicação no GitHub
Para atualizar a base de turmas de **todos os tutores da equipe** sem precisar enviar uma nova versão da extensão:

1. **Abrir o Painel Admin**:
   - Clique no ícone da extensão na barra do navegador e clique em **⚙️ Painel Admin (Atualizar Turmas)**.
2. **Passo 1 — Importar a Planilha do SharePoint**:
   - Clique em **📊 Abrir Planilha no SharePoint** no topo (ou acesse a planilha oficial de alocações).
   - No SharePoint, vá em *Arquivo → Criar uma Cópia → Baixar uma Cópia (.xlsx)*.
   - Arraste o arquivo `.xlsx` (ou `.csv`) para a área tracejada do Painel Admin.
   - O leitor nativo (`xlsx-parser.js`) analisa as abas localmente, pré-seleciona as abas que contêm códigos de turma, aplica o filtro de unidade (`Bojador`) e exibe quantos tutores e turmas foram extraídos.
   - Clique em **✅ Aplicar Dados Extraídos no Editor**.
3. **Passo 2 — Revisar e Editar Base**:
   - Na aba **👤 Tutores e Turmas**, confira os cards de cada tutor (com contadores de total, Manhã `M` e Tarde `V`), adicione/remova códigos ou crie novos tutores.
   - Na aba **📅 Dias Efetivos e Substituições**, ajuste exceções de dia efetivo (`CODIGO = DIA`) e regras de janela (`Titular: Sub1, Sub2`).
   - Na aba **📚 Módulos (Gráfico)**, revise o resumo dos módulos.
   - Na aba **{ } Prévia do turmas.json**, confira o JSON final formatado.
4. **Passo 3 — Conferir o Diff e Publicar no GitHub**:
   - Na seção 3, veja a caixa **Comparativo com a base atual no GitHub**, que destaca tutores novos (`➕`), removidos (`➖`) e quantidades exatas de turmas adicionadas/removidas por tutor (`✏️`).
   - Informe o **Token do GitHub** (Fine-grained Personal Access Token com permissão `Contents: Read & Write` no repositório `GbezerraOficial/central-instrutor`). Você pode marcar *"Lembrar token apenas neste navegador"*.
   - Clique em **🚀 Publicar no GitHub (Atualizar Todos os Tutores)**.
   - O painel envia o commit via API do GitHub, incrementa automaticamente a versão do banco (ex.: `4.6.1` → `4.6.2`) e atualiza o cache local imediatamente. Todos os outros tutores receberão a nova base automaticamente em até 3 minutos (ou ao clicarem no botão `🔄`).

---

### 4.7. Auditor Automático de Vídeos Fora do Modelo Panda (Todos os Blocos do Encontro)
Para auditar um **Módulo específico por vez**, verificando **Encontro por Encontro** em **todos os blocos do encontro** e identificando **somente os vídeos que NÃO estão no modelo Panda**:

1. **Descarte Total do que Já é Panda**:
   - Qualquer vídeo ou player que já esteja no modelo Panda (`pandavideo.com`, `tv.pandavideo.com`, `player-vz-`, `b-vz-`, `b-cdn.net`) é **ignorado e não aparece na listagem**.
   - Atividades ou seções ocultas para estudantes no Moodle (`Oculto para estudantes`, `.dimmed`, `.ishidden`) também são ignoradas para não acusar vídeos antigos desativados.
2. **Separação Inteligente entre Vídeo e Áudio**:
   - **Áudios puros são ignorados**: Arquivos `.mp3`, `.wav`, `.ogg`, `.m4a`, `.aac`, `<audio>` e players de áudio do Moodle VideoJS (`type="audio/..."`, `.mediaplugin_mp3`) **não são contados**.
   - **Áudios em formato de vídeo são contados**: Caso um áudio tenha sido exportado/hospedado em formato de vídeo (`.mp4`, `.webm`, `.mov`, `type="video/..."`, YouTube, Vimeo, etc.) e não esteja no modelo Panda, ele é identificado normalmente.
3. **Varredura de Todos os Blocos dentro do Encontro**:
   - Ao auditar um encontro (`course/view.php?id=...`), o assistente analisa **todos os blocos/seções/tiles** do encontro (`Contextualização`, `Pé na Estrada`, `Mão na Massa`, `Desafio`, etc.) e identifica em **qual bloco** cada vídeo fora do Panda está:
     `▶️ Vídeo Sem Panda 1: [Nome do Bloco] — ⚠️ Vimeo`
     `▶️ Vídeo Sem Panda 2: [Nome do Bloco] — ⚠️ YouTube`
4. **Exporte as Anotações dos Encontros "Sem Panda"**:
   - Ao concluir a auditoria do módulo, a tabela filtra automaticamente para **`⚠️ Somente Com Vídeo Fora do Panda`**, exibindo apenas os encontros que possuem pendências.
   - Clique em **`📋 Copiar Lista dos "Sem Panda"`** ou em **`📊 Baixar Planilha "Sem Panda" (.CSV)`**.

---

## ⚙️ 5. Fluxo Técnico Interno (Por Dentro do Código)

```mermaid
sequenceDiagram
    participant Admin as Painel Admin (admin.js)
    participant GH as GitHub (turmas.json)
    participant BG as Service Worker (background.js)
    participant Storage as chrome.storage.local
    participant Bridge as Content Script ISOLATED (bridge.js)
    participant Main as Content Script MAIN (content.js)
    participant Moodle as DOM / YUI / Moodle (window.M & window.Y)

    Admin->>GH: PUT /repos/.../contents/turmas.json (Publica nova versão)
    BG->>GH: GET turmas.json (OnStartup / TTL 3min / Sync Manual)
    GH-->>BG: JSON validado e sanitizado (versao >= 4.6)
    BG->>Storage: Salva dema_cloud_cache
    Bridge->>BG: OBTER_ESTADO_SYNC / Listener onChanged
    Bridge->>Main: window.postMessage({ canal: 'DEMA_SYNC_TURMAS', pacote })
    Main->>Main: Mescla pacote da nuvem + Deltas manuais do tutor
    Main->>Moodle: Automatiza checkboxes de Participantes & JSON/YUI de Restrições
```

### Detalhes de Implementação Relevantes
- **Isolamento de Mundos (`ISOLATED` vs. `MAIN`)**:
  - No Manifest V3, scripts executados em `world: "MAIN"` têm acesso direto às variáveis globais JavaScript da página (`window.M.core_availability.form`, `window.Y.one`, `M.util.set_user_preference`), essenciais para que o Moodle reconheça mudanças dinâmicas nos formulários YUI, mas não têm acesso às APIs `chrome.*`.
  - Por isso, `bridge.js` roda no mundo `ISOLATED` padrão e atua como proxy seguro entre `chrome.storage.local` / `background.js` e `content.js`.
- **Parser ZIP/XLSX Zero-Dependency (`xlsx-parser.js`)**:
  - Localiza a assinatura *End of Central Directory* (`0x06054b50`) de trás para frente no `ArrayBuffer`, percorre os registros do Diretório Central (`0x02014b50`) e cabeçalhos locais (`0x04034b50`), descompacta entradas `deflate-raw` (método 8) via API nativa `DecompressionStream` do navegador e reconstrói as células cruzando `xl/workbook.xml`, `xl/_rels/workbook.xml.rels`, `xl/sharedStrings.xml` e `xl/worksheets/sheet*.xml`.

---

## 🔒 6. Segurança e Privacidade (LGPD)

- **Processamento 100% Client-Side**: Nenhum dado pessoal de alunos, nomes de participantes ou mensagens do Moodle é enviado para servidores externos. Toda a leitura da tabela de participantes e de planilhas `.xlsx` ocorre exclusivamente na memória local do navegador.
- **Proteção contra Prototype Pollution e XSS**:
  - Mapas dinâmicos são instanciados com `Object.create(null)` (`criarMapaNulo`) e filtram chaves proibidas (`__proto__`, `constructor`, `prototype`).
  - Toda a construção de interface no `content.js`, `popup.js` e `admin.js` utiliza criação segura de nós DOM (`document.createElement`, `textContent`, `replaceChildren`) em vez de `innerHTML` com dados externos.
- **Proteção contra Zip Bomb e Payloads Excessivos**:
  - O sincronizador em nuvem rejeita arquivos maiores que `512 KB` (`LIMITE_BYTES_SYNC`), aplica `AbortController` com timeout rígido e bloqueia redirecionamentos HTTP (`redirect: 'error'`).
  - O leitor `.xlsx` impõe limites máximos de `15 MB` por arquivo interno, `30 MB` descompactados no total e `500` entradas ZIP.
