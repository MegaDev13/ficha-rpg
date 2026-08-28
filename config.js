/**
 * ============================================================================
 * HERANÇA RPG — CONFIGURAÇÃO GLOBAL
 * Arquivo: config.js
 * 
 * Centraliza as configurações do sistema de pedidos.
 * Este arquivo pode ser lido diretamente pelo navegador ou ter seu conteúdo
 * atualizado via GitHub Actions através de GitHub Secrets.
 * ============================================================================
 */

window.RPG_CONFIG = {
  // URL oficial do Webhook do Discord para recebimento e julgamento de pedidos.
  // IMPORTANTE: para que cada pedido vire um TÓPICO separado, o Webhook precisa
  // estar em um canal do tipo FÓRUM (Configurações do canal > Tipo do canal > Fórum).
  DISCORD_WEBHOOK_URL: "https://discord.com/api/webhooks/1542587112279379978/u3jgV7i-sLv-3zxEPuVVeHC1aAC-y85IkxmXRGrSWhUGHLANwwnX-fxCf4oDff01oAzE",

  // ---------------------------------------------------------------------
  // TÓPICOS (POSTS DE FÓRUM) POR PEDIDO
  // ---------------------------------------------------------------------

  // true  => cada pedido abre um tópico novo no canal de Fórum, contendo o
  //          conteúdo completo do pedido feito no site (Discord: thread_name).
  // false => comportamento antigo: uma mensagem comum no canal de texto.
  DISCORD_CREATE_TOPIC: true,

  // Título (nome) do tópico criado para cada pedido.
  // Placeholders disponíveis:
  //   {icon}      ícone do tipo de pedido (⚔️, 🏰, 🔮...)
  //   {id}        ID do pedido (ex: PED-20260828-4821)
  //   {type}      tipo (Construção, Guerra, Pesquisa...)
  //   {charName}  nome do personagem
  //   {playerName} nome do jogador
  //   {priority}  prioridade (Baixa, Média, Alta)
  //   {date}      data resumida (ex: 28/08/2026)
  //   {status}    status atual (ex: PENDENTE)
  // O Discord limita o título do tópico a 100 caracteres (o sistema trunca sozinho).
  TOPIC_TITLE_TEMPLATE: "{icon} {id} • {type} • {charName}",

  // Título do tópico usado pelo Painel dos Mestres quando não há tópico vinculado
  // ao pedido (ex: pedido julgado manualmente por ID). Placeholders: {id} {status} {charName} {type} {icon}
  TOPIC_TITLE_JUDGMENT_TEMPLATE: "📜 Parecer {id} • {status}",

  // Tags do canal de Fórum aplicadas automaticamente em todo tópico criado.
  // Pegue o ID da tag em: Configurações do canal > Tags > (habilitar Modo Desenvolvedor
  // no Discord > botão direito na tag > Copiar ID). Exemplo: ["1234567890123456789"]
  FORUM_TAG_IDS: [],

  // Tags específicas por tipo de pedido (opcional). Exemplo:
  //   { "Guerra": "1234567890123456789", "Construção": "1234567890123456790" }
  FORUM_TAGS_BY_TYPE: {},

  // Se o canal NÃO for de Fórum (e o Discord recusar a criação do tópico), o pedido
  // é reenviado como mensagem comum no canal para não se perder. Coloque false para
  // que o sistema apenas avise o erro ao jogador.
  FALLBACK_TO_CHANNEL_MESSAGE: true,

  // Senha padrão para acessar o Painel dos Mestres (admin.html)
  // Altere esta senha para o que desejar para restringir o acesso dos jogadores
  MASTER_PASSWORD: "Mega1#@#",

  // Nome padrão do Sistema
  SYSTEM_NAME: "HERANÇA RPG",

  // Versão do Sistema
  VERSION: "1.1.0"
};
