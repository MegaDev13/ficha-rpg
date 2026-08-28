# ⚔️ Sistema de Pedidos para RPG de Mesa (GitHub Pages + Discord)

Um sistema completo, leve, gratuito e moderno de gerenciamento de pedidos, ações de downtime, pesquisas, construções e decretos para RPG de Mesa.

Hospedado gratuitamente no **GitHub Pages**, o sistema utiliza o **Discord Webhook** como camada de persistência descentralizada e canal seguro para os Mestres e Administradores receberem notificações instantâneas com formatação rica (*Embeds*), sem necessidade de banco de dados tradicional ou servidores backend.

---

## 🧭 Sumário

1. [Visão Geral da Arquitetura](#-visão-geral-da-arquitetura)
2. [Estrutura dos Arquivos](#-estrutura-dos-arquivos)
3. [Como Criar o Webhook no Discord](#1-como-criar-o-webhook-no-discord)
4. [Tópicos por Pedido (Canal de Fórum)](#15-tópicos-por-pedido-canal-de-fórum)
5. [Onde Inserir a URL do Webhook](#2-onde-inserir-a-url-do-webhook)
6. [Como Publicar no GitHub Pages](#3-como-publicar-no-github-pages)
7. [Como Alterar o Canal de Destino](#4-como-alterar-o-canal-de-destino)
8. [Como Personalizar o Visual](#5-como-personalizar-o-visual)
9. [Como Recuperar Pedidos Enviados](#6-como-recuperar-pedidos-enviados)
10. [Painel dos Mestres (admin.html)](#-painel-dos-mestres-adminhtml)
11. [Segurança e Boas Práticas](#-segurança-e-boas-práticas)

---

## 🏛️ Visão Geral da Arquitetura

* **Frontend:** HTML5 semântico, CSS3 puro (estética Dark Medieval Fantasia) e JavaScript moderno (Vanilla ES6+).
* **Backend:** Nenhum servidor necessário. O navegador se comunica diretamente com a API pública de Webhooks do Discord através da Fetch API.
* **Persistência Principal:** Canal de **Fórum** do Discord — cada pedido vira um **tópico** próprio, com todo o conteúdo da solicitação e o parecer do Mestre dentro dele.
* **Persistência Secundária:** `localStorage` do navegador para manter histórico local, IDs gerados e preferências.

### Fluxo de Funcionamento:
```
  [ Jogador ]
       │  Preenche o formulário (Nome, Personagem, Tipo, Prioridade, Descrição)
       ▼
 [ Validações ]  (Checagem de campos vazios e tamanho: 50 a 5000 caracteres)
       │  Gera ID único (Ex: PED-20260827-4821)
       ▼
 [ Discord Webhook ] ─── POST ───► [ Canal de FÓRUM no Discord ]
       │  (thread_name)               Cria um TÓPICO por pedido com o conteúdo completo
       ▼                              e o Embed oficial PENDENTE
 [ Painel dos Mestres ] ◄─────── Mestre avalia e altera status
       │                         (Aprovado, Rejeitado, Em Análise, etc.)
       ▼
 [ Parecer no Discord ] ─── POST ───► Publicado DENTRO do tópico do pedido
                                      (thread_id) ou em um tópico novo de parecer
```

---

## 📁 Estrutura dos Arquivos

| Arquivo | Descrição |
| :--- | :--- |
| `index.html` | Portal do Jogador: formulário completo, contador em tempo real, validação e histórico local. |
| `admin.html` | Painel dos Mestres: estatísticas, busca por ID, julgamento, alteração de status e respostas. |
| `style.css` | Folha de estilos Dark Medieval Fantasia responsiva (desktop e mobile), sem bibliotecas pesadas. |
| `app.js` | Lógica do jogador: geração de ID único, despacho do Embed ao Discord e armazenamento local. |
| `admin.js` | Lógica da administração: estatísticas, filtros, notificações de atualização e exportação/importação JSON. |
| `README.md` | Documentação técnica e guia passo a passo de configuração e operação. |

---

## 1. Como Criar o Webhook no Discord

O Webhook é uma ponte segura que permite ao site publicar mensagens diretamente em um canal do seu servidor Discord sem exigir credenciais ou bots complexos.

### Passo a passo:
1. Abra o seu servidor no **Discord** (é necessário ter permissão de *Gerenciar Servidor* ou *Gerenciar Webhooks*).
2. Recomendamos criar um canal dedicado (por exemplo: `pedidos-rpg` ou `decretos-da-guilda`) e configurá-lo como **Canal Privado** para que apenas os Mestres vejam, ou mantê-lo visível aos jogadores se os pedidos forem públicos.
3. Clique com o botão direito no nome do canal e selecione **"Editar Canal"** (ícone de engrenagem ⚙️).
4. Em **Tipo do canal**, selecione **Fórum** — é isso que permite ao sistema abrir **um tópico por pedido**. (Em **Tags** você pode criar etiquetas como `Pendente`, `Aprovado` ou `Guerra` para organizar os tópicos.)
5. No menu lateral esquerdo da janela, clique em **"Integrações"**.
6. Clique na opção **"Webhooks"** (ou **"Criar Webhook"** / **"Ver Webhooks"**).
7. Clique no botão **"Novo Webhook"**.
8. Personalize o Webhook:
   * **Nome:** Sugestão: `Escriba do Reino` ou `Central de Pedidos`.
   * **Canal:** Certifique-se de que está selecionado o canal correto.
   * **Avatar (opcional):** Escolha um ícone temático de pergaminho, escudo ou espada.
9. Clique no botão **"Copiar URL do Webhook"**. A URL copiada terá o formato:
   ```
   https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz_0123456789
   ```
10. Clique em **"Salvar alterações"** e feche as configurações do canal.

---

## 1.5 Tópicos por Pedido (Canal de Fórum)

Cada pedido enviado pelo site cria um **tópico próprio** no canal de Fórum do Discord, contendo todo o conteúdo digitado pelo jogador (personagem, tipo, prioridade, data e a descrição completa). O parecer do Mestre é publicado **dentro do mesmo tópico**, mantendo a conversa do pedido reunida em um único lugar.

### Como funciona por baixo dos panos
Quando o Webhook pertence a um canal de Fórum, a API do Discord aceita o parâmetro `thread_name` no corpo da requisição: ele abre um post/tópico com aquele título e usa a mensagem enviada como primeiro conteúdo do tópico. Para responder dentro de um tópico existente, o sistema envia o parâmetro `thread_id` na URL do Webhook.

### Título do tópico
Definido no `config.js` pelo modelo `TOPIC_TITLE_TEMPLATE` (limite do Discord: 100 caracteres, o sistema trunca sozinho):

```javascript
window.RPG_CONFIG = {
  // Placeholders: {icon} {id} {type} {charName} {playerName} {priority} {date} {status}
  TOPIC_TITLE_TEMPLATE: "{icon} {id} • {type} • {charName}",
  // Exemplo gerado: "🏰 PED-20260828-4821 • Construção • Aldric Ferroluz"

  // Título usado quando o parecer precisa abrir um tópico novo
  TOPIC_TITLE_JUDGMENT_TEMPLATE: "📜 Parecer {id} • {status}",

  // true = um tópico por pedido | false = mensagem comum no canal (comportamento antigo)
  DISCORD_CREATE_TOPIC: true,

  // Tags aplicadas automaticamente em todos os tópicos (IDs das tags do canal)
  FORUM_TAG_IDS: [],
  // Tags específicas por tipo de pedido
  FORUM_TAGS_BY_TYPE: { "Guerra": "1234567890123456789" },

  // Se o canal não for de Fórum, reenvia como mensagem comum para o pedido não se perder
  FALLBACK_TO_CHANNEL_MESSAGE: true
};
```

As tags também podem ser informadas pela interface (**⚙️ Configurar Webhook** > *IDs das tags do canal de Fórum*), sem editar código. Para copiar o ID de uma tag: ative o **Modo Desenvolvedor** no Discord (Configurações > Avançado) e clique com o botão direito na tag > **Copiar ID**.

### Parecer do Mestre dentro do tópico
* Se o pedido foi enviado **pelo mesmo navegador** que abre o Painel dos Mestres, o tópico já fica vinculado automaticamente e a resposta cai dentro dele.
* Caso contrário, cole o **ID do tópico** no campo *ID do Tópico no Discord* do modal de julgamento (botão direito no tópico > **Copiar ID**). O vínculo fica salvo no pedido para as próximas atualizações.
* Sem nenhum vínculo, o sistema cria um tópico novo com o título do parecer (ex: `📜 Parecer PED-20260828-4821 • APROVADO`).

### Descrições longas
O formulário aceita até 5000 caracteres, mas cada campo de Embed do Discord comporta 1024. Por isso a descrição é fatiada automaticamente em blocos (`📝 Descrição (parte 1/5)`, `parte 2/5`, ...) — **nada do texto do jogador é cortado**.

---

## 2. Onde Inserir a URL do Webhook

A URL fornecida já está totalmente configurada e integrada no sistema para funcionamento imediato. Você pode gerenciá-la de duas formas:

### Opção A: Centralizada no Arquivo `config.js` (Padrão Ativo)
O arquivo `config.js` centraliza o Webhook oficial do servidor:
```javascript
window.RPG_CONFIG = {
  DISCORD_WEBHOOK_URL: "https://discord.com/api/webhooks/1542587112279379978/u3jgV7i-sLv-3zxEPuVVeHC1aAC-y85IkxmXRGrSWhUGHLANwwnX-fxCf4oDff01oAzE"
};
```
Isso garante que **qualquer jogador ou Mestre que acesse o link no GitHub Pages já consegue enviar e gerenciar pedidos imediatamente**, sem precisar de nenhuma configuração extra!

> **Nota sobre GitHub Secrets vs. GitHub Pages:**
> Como o GitHub Pages é uma hospedagem estática executada diretamente no navegador do usuário (*client-side*), o navegador precisa conhecer o endereço do Webhook para realizar o `fetch` para o Discord. Variáveis cadastradas no *GitHub Secrets* só existem durante a execução de pipelines de CI/CD (GitHub Actions no servidor do GitHub). Por isso, a configuração em `config.js` é a forma padrão e mais confiável para aplicações estáticas sem backend.

### Opção B: Pela Interface Web (Personalizado por Navegador)
1. Ao abrir `index.html` ou `admin.html` no seu navegador, clique no botão **"⚙️ Configurar Webhook"** na barra superior.
2. Você pode testar a conexão com o botão **"📡 Testar Conexão"** ou alterar o Webhook para outro canal de sua preferência. O valor salvo no navegador se sobrepõe ao padrão caso deseje testar em canais isolados.

---

## 3. Como Publicar no GitHub Pages

O sistema foi desenvolvido utilizando tecnologias web nativas, sem etapa de compilação (*build step*), tornando o deploy no GitHub Pages instantâneo:

1. Suba os arquivos do projeto para o seu repositório no GitHub:
   ```bash
   git add index.html admin.html style.css app.js admin.js README.md
   git commit -m "Publicação do Sistema de Pedidos RPG"
   git push origin main
   ```
2. No GitHub, abra a página do repositório no seu navegador.
3. Acesse a aba **Settings** (Configurações do repositório).
4. No menu lateral esquerdo, clique em **Pages** (sob a seção *Code and automation*).
5. Na seção **Build and deployment**:
   * **Source:** Selecione `Deploy from a branch`.
   * **Branch:** Selecione a branch principal (ex: `main` ou `arena/01a04438-ficha-rpg`) e a pasta raiz `/(root)`.
   * Clique em **Save**.
6. Aguarde cerca de 1 a 2 minutos. O GitHub gerará o link oficial do seu site (ex: `https://seu-usuario.github.io/ficha-rpg/`).
7. Compartilhe o link da página principal com os seus jogadores!

> **Nota sobre Domínio Personalizado (CNAME):** Caso o repositório possua um arquivo `CNAME` configurado, o GitHub Pages responderá no domínio customizado configurado em vez do subdomínio padrão do github.io.

---

## 4. Como Alterar o Canal de Destino

Se no futuro você desejar enviar os pedidos para outro canal (por exemplo, separar pedidos de *Construção* e *Diplomacia*, ou iniciar uma nova temporada de campanha):

1. No Discord, crie o novo Webhook no novo canal desejado (seguindo o [Passo 1](#1-como-criar-o-webhook-no-discord)).
2. **Pela Interface:** Clique no botão **"⚙️ Configurar Webhook"** no cabeçalho do site, cole a nova URL e clique em **Salvar**.
3. **Pelo Código:** Altere a variável `DEFAULT_WEBHOOK_URL` em `app.js` e `admin.js` com a nova URL e envie a alteração para o GitHub.

---

## 5. Como Personalizar o Visual

Todo o estilo visual é centralizado no arquivo `style.css` através de **Variáveis CSS** (*CSS Custom Properties*) limpas e documentadas.

Para alterar as cores, abra o arquivo `style.css` e edite o bloco `:root`:

```css
:root {
  /* Dourados e realces medievais */
  --gold-pure: #e8c97a;
  --gold: #c9a84c;
  --gold-dark: #8a6520;

  /* Tons escuros de fundo */
  --bg-abyss: #080604;
  --bg-dark: #0e0a07;
  --bg-card: #15100b;
  --bg-input: #110d09;

  /* Texto pergaminho */
  --text-parchment: #f5eedf;
  --text-muted: #b8a690;

  /* Cores temáticas de prioridades e status */
  --crimson: #c53030;  /* Vermelho / Alta Prioridade / Rejeitado */
  --amber: #d97706;    /* Laranja / Média Prioridade / Pendente */
  --emerald: #10b981;  /* Verde / Baixa Prioridade / Aprovado */
  --sapphire: #3b82f6; /* Azul / Em Análise */
  --amethyst: #8b5cf6; /* Roxo / Executado */

  /* Tipografias */
  --font-heading: 'Cinzel', Georgia, serif;
  --font-body: 'Crimson Pro', Georgia, serif;
  --font-code: 'Fira Code', monospace;
}
```

### Dicas de Customização:
* **Tema Sci-Fi / Cyberpunk:** Substitua as fontes por `Rajdhani` ou `Orbitron`, mude `--gold` para azul neon (`#00f0ff`) e os fundos para tons de cinza grafite (`#0b0d14`).
* **Adicionar Novos Tipos de Pedido:** No arquivo `index.html`, adicione a nova opção na tag `<select id="order-type">` e mapeie o ícone correspondente no objeto `TYPE_ICONS` em `app.js` e `admin.js`.

---

## 6. Como Recuperar Pedidos Enviados

Como o sistema opera sem servidor dedicado, o **Discord atua como o banco de dados oficial e permanente**:

### Método 1: Busca Direta no Canal do Discord (Recomendado)
* Todas as mensagens no Discord contêm o ID do pedido no título (ex: `⚔️ Pedido #PED-20260827-4821`).
* Utilize a barra de busca nativa do Discord pressionando `Ctrl + F` (ou `Cmd + F`) dentro do canal e digite o ID do pedido ou o nome do personagem/jogador.
* O Discord listará imediatamente a postagem original e qualquer atualização subsequente vinculada àquele ID.

### Método 2: Histórico Local no Navegador
* Tanto na página principal (`index.html`) quanto no painel do mestre (`admin.html`), os pedidos emitidos ou consultados naquele dispositivo são gravados no `localStorage`.
* O jogador pode visualizar seus últimos pedidos na lateral direita da tela e copiar o ID com apenas 1 clique.

### Método 3: Backup e Sincronização via JSON (Painel do Mestre)
* No painel `admin.html`, o Mestre conta com os botões **"📥 Exportar"** e **"📤 Importar"**.
* O Mestre pode gerar um arquivo `.json` com todos os pedidos julgados e importá-lo em outros dispositivos para sincronizar o painel offline.

### Método 4: Julgamento Manual por ID
* Se um jogador informar ao Mestre apenas o código do pedido (ex: `PED-20260827-0482`) e o Mestre estiver em um navegador que ainda não possui o pedido em cache, basta clicar em **"🎯 Julgar por ID"** no `admin.html`.
* O sistema permite registrar a decisão imediatamente e disparar o parecer oficial para o Discord, mantendo o vínculo com o ID original.

---

## 👑 Painel dos Mestres (`admin.html`)

O arquivo `admin.html` oferece aos Mestres uma mesa de comando completa e protegida por senha:

### 🔐 Como Logar como Mestre:
1. No menu superior de qualquer página, clique em **"👑 Painel dos Mestres"** (ou acesse diretamente `/admin.html`).
2. Será exibida a tela de autenticação do Conselho dos Mestres.
3. Digite a senha do Mestre:
   * **Senha padrão:** `mestre`
4. Clique em **"🔓 Entrar no Salão dos Mestres"**.
5. O painel será desbloqueado e sua sessão ficará ativa durante a navegação.
6. Para bloquear novamente ao terminar, basta clicar no botão **"🚪 Sair"** no topo direito.

> **Como alterar a senha do Mestre:**  
> Abra o arquivo `config.js` e altere o valor da propriedade `MASTER_PASSWORD`:
> ```javascript
> window.RPG_CONFIG = {
>   DISCORD_WEBHOOK_URL: "...",
>   MASTER_PASSWORD: "sua_senha_secreta_aqui",
> };
> ```

### Recursos do Painel:
* **Contadores Dinâmicos:** Total de pedidos, pedidos Pendentes, Em Análise, Aprovados, Rejeitados e Executados.
* **Filtros Avançados:** Filtre pedidos por Status e Tipo em tempo real.
* **Busca Instantânea:** Digite qualquer termo para buscar por ID, Nome de Personagem, Jogador ou palavras-chave da descrição.
* **Decisão Oficial:** Clique em **"⚖️ Julgar / Responder"** para abrir o modal onde o Mestre:
  * Altera o status para `Pendente`, `Em análise`, `Aprovado`, `Rejeitado` ou `Executado`.
  * Insere seu nome (ex: *Mestre Arthur*).
  * Redige o parecer oficial detalhado.
  * Define custos opcionais (ex: *Custo: 400 Moedas de Ouro e 3 Turnos*).
  * Notifica a guilda no Discord através de um novo Embed com cores alinhadas ao status!

---

## 🔒 Segurança e Boas Práticas

1. **Nunca use Bot Tokens:** O sistema foi projetado especificamente para utilizar **Webhooks**. Bots com tokens completos possuem permissões amplas de leitura e controle do servidor e jamais devem ser expostos em código estático de front-end.
2. **Canal Privado:** Crie o canal do Webhook com acesso restrito a Mestres/Moderadores caso os pedidos dos jogadores contenham planos secretos, táticas de guerra ou magias ocultas.
3. **Múltiplos Mestres:** O sistema não requer autenticação centralizada, facilitando a moderação cooperativa entre múltiplos narradores via Discord.

---

## 📜 Licença & Créditos

Desenvolvido para mesas e comunidades de RPG que buscam agilidade, elegância estética e autonomia técnica. Sinta-se livre para customizar, clonar e expandir de acordo com o cenário da sua campanha!
