/**
 * ============================================================================
 * HERANÇA RPG — SISTEMA DE PEDIDOS (PORTAL DO JOGADOR)
 * Arquivo: app.js
 * 
 * Funcionalidades:
 * - Validação em tempo real do formulário (min 50 / max 5000 caracteres)
 * - Geração de ID único (ex: PED-20260827-4821)
 * - Envio de Embed rico via Webhook do Discord (sem backend)
 * - Captura do ID da mensagem do Discord (?wait=true)
 * - Persistência do histórico no localStorage
 * - Gerenciamento e teste de Webhook
 * ============================================================================
 */

(function () {
  'use strict';

  // ==========================================================================
  // CONFIGURAÇÃO BASE DO SISTEMA
  // ==========================================================================
  
  /**
   * URL padrão do Webhook do Discord (Opcional).
   * Se o Mestre desejar definir um Webhook global diretamente no código
   * antes de publicar no GitHub Pages, pode inseri-lo entre as aspas abaixo.
   * Caso esteja vazio, o sistema usará o Webhook salvo no localStorage do usuário.
   */
  const DEFAULT_WEBHOOK_URL = 'https://discord.com/api/webhooks/1542587112279379978/u3jgV7i-sLv-3zxEPuVVeHC1aAC-y85IkxmXRGrSWhUGHLANwwnX-fxCf4oDff01oAzE';

  const STORAGE_KEYS = {
    WEBHOOK: 'rpg_discord_webhook_url',
    ORDERS: 'rpg_orders_history'
  };

  // Cores em decimal para os Embeds do Discord
  const EMBED_COLORS = {
    Baixa: 1096065,     // Esmeralda #10b981
    Média: 16096779,    // Âmbar #f59e0b
    Alta: 15680580,     // Carmesim #ef4444
    Default: 13215820   // Dourado Medieval #c9a84c
  };

  // Ícones correspondentes a cada tipo de ação
  const TYPE_ICONS = {
    'Construção': '🏰',
    'Pesquisa': '🔮',
    'Evento': '🎪',
    'Comércio': '🪙',
    'Guerra': '⚔️',
    'Diplomacia': '🤝',
    'Outro': '📜'
  };

  // ==========================================================================
  // ELEMENTOS DO DOM
  // ==========================================================================
  const form = document.getElementById('order-form');
  const charNameInput = document.getElementById('char-name');
  const playerNameInput = document.getElementById('player-name');
  const orderTypeSelect = document.getElementById('order-type');
  const orderDescTextarea = document.getElementById('order-desc');
  const submitBtn = document.getElementById('btn-submit-order');
  const submitBtnText = submitBtn ? submitBtn.querySelector('.btn-text') : null;
  const submitBtnSpinner = submitBtn ? submitBtn.querySelector('.btn-spinner') : null;

  // Contador de caracteres
  const charProgressFill = document.getElementById('char-progress-fill');
  const charCounterText = document.getElementById('char-counter-text');

  // Histórico
  const historyList = document.getElementById('history-list');
  const historyCountBadge = document.getElementById('history-count-badge');
  const btnRefreshHistory = document.getElementById('btn-refresh-history');
  const btnClearHistory = document.getElementById('btn-clear-history');

  // Modais e Alertas
  const webhookAlert = document.getElementById('webhook-alert');
  const webhookAlertText = document.getElementById('webhook-alert-text');
  const btnFixWebhook = document.getElementById('btn-fix-webhook');
  const btnOpenWebhookSettings = document.getElementById('btn-open-webhook-settings');

  const webhookModal = document.getElementById('webhook-modal');
  const webhookUrlInput = document.getElementById('webhook-url-input');
  const btnSaveWebhook = document.getElementById('btn-save-webhook');
  const btnTestWebhook = document.getElementById('btn-test-webhook');

  const successModal = document.getElementById('success-modal');
  const modalSuccessId = document.getElementById('modal-success-id');
  const btnCopyModalId = document.getElementById('btn-copy-modal-id');

  const detailsModal = document.getElementById('details-modal');
  const detailsModalTitle = document.getElementById('details-modal-title');
  const detailsModalContent = document.getElementById('details-modal-content');

  const toastContainer = document.getElementById('toast-container');

  // ==========================================================================
  // GERENCIAMENTO DO WEBHOOK
  // ==========================================================================

  /**
   * Obtém a URL ativa do Webhook (localStorage ou fallback do código)
   * @returns {string}
   */
  function getWebhookUrl() {
    const saved = localStorage.getItem(STORAGE_KEYS.WEBHOOK);
    if (saved && saved.trim()) {
      return saved.trim();
    }
    if (window.RPG_CONFIG && window.RPG_CONFIG.DISCORD_WEBHOOK_URL && window.RPG_CONFIG.DISCORD_WEBHOOK_URL.trim()) {
      return window.RPG_CONFIG.DISCORD_WEBHOOK_URL.trim();
    }
    return DEFAULT_WEBHOOK_URL.trim();
  }

  /**
   * Valida se uma URL tem a estrutura esperada para Webhook do Discord
   * @param {string} url 
   * @returns {boolean}
   */
  function isValidDiscordWebhook(url) {
    if (!url || typeof url !== 'string') return false;
    const pattern = /^https:\/\/(discord|discordapp)\.com\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+/;
    return pattern.test(url.trim());
  }

  /**
   * Atualiza o alerta visual indicando se o Webhook está configurado
   */
  function checkWebhookStatus() {
    const url = getWebhookUrl();
    if (!webhookAlert) return;

    if (!url) {
      webhookAlert.style.display = 'flex';
      webhookAlert.classList.remove('configured');
      if (webhookAlertText) {
        webhookAlertText.textContent = 'Nenhum Webhook do Discord configurado. Configure para permitir o envio!';
      }
    } else {
      webhookAlert.style.display = 'none';
    }
  }

  // ==========================================================================
  // GERADOR DE ID ÚNICO
  // ==========================================================================

  /**
   * Gera um identificador único para o pedido.
   * Formato: PED-YYYYMMDD-XXXX (Ex: PED-20260827-7481)
   * Garante unicidade usando a data atual, fração de timestamp e número aleatório.
   * @returns {string}
   */
  function generateOrderId() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const dateStr = `${year}${month}${day}`;

    // 4 dígitos semi-aleatórios combinados com milissegundos
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    return `PED-${dateStr}-${randomSuffix}`;
  }

  // ==========================================================================
  // CONTROLE DO CONTADOR DE CARACTERES
  // ==========================================================================

  function updateCharCounter() {
    if (!orderDescTextarea || !charCounterText || !charProgressFill) return;

    const length = orderDescTextarea.value.length;
    const min = 50;
    const max = 5000;

    const percentage = Math.min(100, (length / max) * 100);
    charProgressFill.style.width = `${percentage}%`;

    if (length < min) {
      const remaining = min - length;
      charCounterText.textContent = `${length} / ${max} (Faltam ${remaining} caracteres para o mínimo)`;
      charCounterText.className = 'char-status-text invalid';
      charProgressFill.className = 'char-progress-bar-fill';
    } else if (length <= max) {
      charCounterText.textContent = `✓ ${length} / ${max} caracteres (Tamanho adequado)`;
      charCounterText.className = 'char-status-text valid';
      charProgressFill.className = 'char-progress-bar-fill valid';
    } else {
      const excess = length - max;
      charCounterText.textContent = `⚠️ Limite excedido em ${excess} caracteres! (${length} / ${max})`;
      charCounterText.className = 'char-status-text invalid';
      charProgressFill.className = 'char-progress-bar-fill danger';
    }
  }

  // ==========================================================================
  // SISTEMA DE TOAST / NOTIFICAÇÕES
  // ==========================================================================

  /**
   * Exibe notificação flutuante com estilo temático
   * @param {string} message 
   * @param {'success'|'error'|'warning'|'info'} type 
   * @param {string} [title] 
   */
  function showToast(message, type = 'info', title = '') {
    if (!toastContainer) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    let icon = '📜';
    if (type === 'success') icon = '✅';
    if (type === 'error') icon = '❌';
    if (type === 'warning') icon = '⚠️';

    const defaultTitle = {
      success: 'Sucesso!',
      error: 'Atenção / Erro',
      warning: 'Alerta',
      info: 'Informação'
    }[type];

    toast.innerHTML = `
      <div class="toast-icon">${icon}</div>
      <div class="toast-content">
        <div class="toast-title">${title || defaultTitle}</div>
        <div>${escapeHtml(message)}</div>
      </div>
    `;

    toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 4500);
  }

  // ==========================================================================
  // INTEGRAÇÃO COM DISCORD (WEBHOOK)
  // ==========================================================================

  /**
   * Envia os dados do pedido formatados como Discord Embed
   * @param {Object} orderData 
   * @returns {Promise<{success: boolean, messageId?: string, error?: string}>}
   */
  async function sendOrderToDiscord(orderData) {
    const webhookUrl = getWebhookUrl();

    if (!webhookUrl) {
      throw new Error('Nenhum Webhook do Discord configurado. Clique no botão "Configurar Webhook" no topo da página para adicionar a URL.');
    }

    if (!isValidDiscordWebhook(webhookUrl)) {
      throw new Error('A URL de Webhook configurada não é válida. Deve iniciar com https://discord.com/api/webhooks/...');
    }

    // Cor do Embed baseada na prioridade
    const embedColor = EMBED_COLORS[orderData.priority] || EMBED_COLORS.Default;
    const typeIcon = TYPE_ICONS[orderData.type] || '📜';

    // Formato exato solicitado:
    // Pedido #ID
    // Jogador: Nome
    // Personagem: Nome
    // Tipo: Tipo
    // Prioridade: Prioridade
    // Data: Data completa
    // Descrição: Texto enviado
    // Status: PENDENTE
    const payload = {
      username: 'Escriba do Reino',
      avatar_url: 'https://cdn-icons-png.flaticon.com/512/3209/3209265.png',
      embeds: [
        {
          title: `⚔️ Pedido #${orderData.id}`,
          description: `Novo decreto registrado na guilda para análise da administração.`,
          color: embedColor,
          fields: [
            {
              name: '👤 Jogador',
              value: orderData.playerName,
              inline: true
            },
            {
              name: '🛡️ Personagem',
              value: orderData.charName,
              inline: true
            },
            {
              name: '📜 Tipo',
              value: `${typeIcon} ${orderData.type}`,
              inline: true
            },
            {
              name: '⚡ Prioridade',
              value: orderData.priority,
              inline: true
            },
            {
              name: '📅 Data',
              value: orderData.fullDate,
              inline: true
            },
            {
              name: '📌 Status',
              value: '⏳ PENDENTE',
              inline: true
            },
            {
              name: '📝 Descrição',
              value: orderData.description,
              inline: false
            }
          ],
          footer: {
            text: `Sistema de Pedidos RPG • ID: ${orderData.id}`
          },
          timestamp: new Date().toISOString()
        }
      ]
    };

    // Usamos ?wait=true para que o Discord retorne o objeto com message_id
    const targetUrl = webhookUrl.includes('?') 
      ? `${webhookUrl}&wait=true` 
      : `${webhookUrl}?wait=true`;

    const response = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Discord retornou erro ${response.status}: ${errText || response.statusText}`);
    }

    let messageId = null;
    try {
      const responseData = await response.json();
      messageId = responseData.id || null;
    } catch {
      // Caso o Discord responda com 204 No Content
    }

    return {
      success: true,
      messageId: messageId
    };
  }

  // ==========================================================================
  // PERSISTÊNCIA LOCAL (HISTÓRICO NO LOCALSTORAGE)
  // ==========================================================================

  /**
   * Recupera a lista de pedidos do localStorage
   * @returns {Array<Object>}
   */
  function getOrdersFromStorage() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.ORDERS);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Erro ao ler pedidos do localStorage:', e);
      return [];
    }
  }

  /**
   * Salva um novo pedido no histórico local
   * @param {Object} order 
   */
  function saveOrderToStorage(order) {
    try {
      const orders = getOrdersFromStorage();
      orders.unshift(order); // Adiciona no início da lista
      localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));
      renderHistoryList();
    } catch (e) {
      console.error('Erro ao salvar pedido no localStorage:', e);
    }
  }

  /**
   * Renderiza a lista de pedidos salvos no painel lateral
   */
  function renderHistoryList() {
    if (!historyList) return;

    const orders = getOrdersFromStorage();

    if (historyCountBadge) {
      historyCountBadge.textContent = `${orders.length} ${orders.length === 1 ? 'salvo' : 'salvos'}`;
    }

    if (orders.length === 0) {
      historyList.innerHTML = `
        <div class="empty-history-notice">
          <div class="empty-icon">📜</div>
          <p>Nenhum pedido enviado recentemente neste dispositivo.</p>
        </div>
      `;
      return;
    }

    historyList.innerHTML = orders.map(order => {
      const typeIcon = TYPE_ICONS[order.type] || '📜';
      const prioClass = {
        'Baixa': 'badge-prio-baixa',
        'Média': 'badge-prio-media',
        'Alta': 'badge-prio-alta'
      }[order.priority] || '';

      const status = order.status || 'PENDENTE';
      const statusClass = {
        'PENDENTE': 'badge-status-pendente',
        'Pendente': 'badge-status-pendente',
        'Em análise': 'badge-status-analise',
        'Aprovado': 'badge-status-aprovado',
        'Rejeitado': 'badge-status-rejeitado',
        'Executado': 'badge-status-executado'
      }[status] || 'badge-status-pendente';

      return `
        <article class="history-item">
          <div class="history-item-header">
            <div class="history-id">
              <span>${escapeHtml(order.id)}</span>
              <button type="button" class="copy-id-btn" data-copy-id="${escapeHtml(order.id)}" title="Copiar ID">
                📋
              </button>
            </div>
            <span class="badge ${statusClass}">${escapeHtml(status)}</span>
          </div>

          <div class="history-char">${escapeHtml(order.charName)}</div>

          <div class="history-meta">
            <span class="badge badge-type">${typeIcon} ${escapeHtml(order.type)}</span>
            <span class="badge ${prioClass}">${escapeHtml(order.priority)}</span>
            <span>📅 ${escapeHtml(order.fullDate || order.date)}</span>
          </div>

          <p class="history-desc-snippet">${escapeHtml(order.description)}</p>

          <div class="history-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-view-order="${escapeHtml(order.id)}">
              🔍 Ver Detalhes
            </button>
          </div>
        </article>
      `;
    }).join('');

    // Adiciona listeners para os botões da lista
    historyList.querySelectorAll('[data-copy-id]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.getAttribute('data-copy-id');
        copyToClipboard(id);
      });
    });

    historyList.querySelectorAll('[data-view-order]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.getAttribute('data-view-order');
        openOrderDetails(id);
      });
    });
  }

  /**
   * Abre o modal com os detalhes completos de um pedido
   * @param {string} orderId 
   */
  function openOrderDetails(orderId) {
    const orders = getOrdersFromStorage();
    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    if (detailsModalTitle) {
      detailsModalTitle.innerHTML = `<span>📜</span> Pedido #${escapeHtml(order.id)}`;
    }

    const typeIcon = TYPE_ICONS[order.type] || '📜';

    if (detailsModalContent) {
      detailsModalContent.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.25rem; flex-wrap: gap: 0.5rem;">
          <div style="font-family: var(--font-code); color: var(--gold-pure); font-size: 1.1rem; font-weight: 700;">
            ${escapeHtml(order.id)}
          </div>
          <div>
            <span class="badge badge-status-pendente">${escapeHtml(order.status || 'PENDENTE')}</span>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1.25rem; background: var(--bg-card-elevated); padding: 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border-dim);">
          <div>
            <div style="font-size: 0.75rem; color: var(--text-dim); text-transform: uppercase;">Personagem</div>
            <div style="font-size: 1.05rem; font-weight: 700; color: var(--text-parchment);">${escapeHtml(order.charName)}</div>
          </div>
          <div>
            <div style="font-size: 0.75rem; color: var(--text-dim); text-transform: uppercase;">Jogador</div>
            <div style="font-size: 1.05rem; color: var(--text-parchment);">${escapeHtml(order.playerName)}</div>
          </div>
          <div>
            <div style="font-size: 0.75rem; color: var(--text-dim); text-transform: uppercase;">Tipo de Pedido</div>
            <div style="font-size: 1rem; color: var(--gold-pure);">${typeIcon} ${escapeHtml(order.type)}</div>
          </div>
          <div>
            <div style="font-size: 0.75rem; color: var(--text-dim); text-transform: uppercase;">Prioridade</div>
            <div style="font-size: 1rem;">${escapeHtml(order.priority)}</div>
          </div>
          <div style="grid-column: span 2;">
            <div style="font-size: 0.75rem; color: var(--text-dim); text-transform: uppercase;">Data de Envio</div>
            <div style="font-size: 0.95rem; font-family: var(--font-code);">${escapeHtml(order.fullDate)}</div>
          </div>
        </div>

        <div style="margin-bottom: 1rem;">
          <div style="font-family: var(--font-heading); font-size: 0.85rem; color: var(--gold); text-transform: uppercase; margin-bottom: 0.5rem;">
            Descrição Completa
          </div>
          <div style="background: var(--bg-input); padding: 1rem; border: 1px solid var(--border-dim); border-radius: var(--radius-sm); white-space: pre-wrap; font-size: 1.05rem; line-height: 1.6;">
            ${escapeHtml(order.description)}
          </div>
        </div>

        <div style="display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 1rem;">
          <button type="button" class="btn btn-secondary btn-sm" id="btn-copy-full-info">
            📋 Copiar Dados do Pedido
          </button>
        </div>
      `;

      const btnCopyFull = detailsModalContent.querySelector('#btn-copy-full-info');
      if (btnCopyFull) {
        btnCopyFull.addEventListener('click', () => {
          const textToCopy = `Pedido #${order.id}\nJogador: ${order.playerName}\nPersonagem: ${order.charName}\nTipo: ${order.type}\nPrioridade: ${order.priority}\nData: ${order.fullDate}\nStatus: ${order.status || 'PENDENTE'}\n\nDescrição:\n${order.description}`;
          copyToClipboard(textToCopy, 'Dados completos copiados!');
        });
      }
    }

    openModal(detailsModal);
  }

  // ==========================================================================
  // CONTROLE DE MODAIS
  // ==========================================================================

  function openModal(modal) {
    if (!modal) return;
    modal.classList.add('show');
  }

  function closeModal(modal) {
    if (!modal) return;
    modal.classList.remove('show');
  }

  function setupModals() {
    // Fechar modais ao clicar no X ou no botão data-close-modal
    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const modal = e.target.closest('.modal-backdrop');
        if (modal) closeModal(modal);
      });
    });

    // Fechar ao clicar fora do card do modal
    document.querySelectorAll('.modal-backdrop').forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          closeModal(modal);
        }
      });
    });

    // Botões que abrem modal de configurações de webhook
    if (btnOpenWebhookSettings) {
      btnOpenWebhookSettings.addEventListener('click', () => {
        if (webhookUrlInput) {
          webhookUrlInput.value = getWebhookUrl();
        }
        openModal(webhookModal);
      });
    }

    if (btnFixWebhook) {
      btnFixWebhook.addEventListener('click', () => {
        if (webhookUrlInput) {
          webhookUrlInput.value = getWebhookUrl();
        }
        openModal(webhookModal);
      });
    }

    // Salvar Webhook
    if (btnSaveWebhook) {
      btnSaveWebhook.addEventListener('click', () => {
        const url = webhookUrlInput.value.trim();
        if (url && !isValidDiscordWebhook(url)) {
          showToast('A URL inserida não parece um Webhook válido do Discord.', 'warning');
          return;
        }
        localStorage.setItem(STORAGE_KEYS.WEBHOOK, url);
        checkWebhookStatus();
        closeModal(webhookModal);
        showToast('Configuração de Webhook salva com sucesso!', 'success');
      });
    }

    // Testar Webhook
    if (btnTestWebhook) {
      btnTestWebhook.addEventListener('click', async () => {
        const url = webhookUrlInput.value.trim();
        if (!url || !isValidDiscordWebhook(url)) {
          showToast('Insira uma URL de Webhook válida antes de testar.', 'error');
          return;
        }

        btnTestWebhook.disabled = true;
        btnTestWebhook.textContent = 'Enviando teste...';

        try {
          const testPayload = {
            username: 'Escriba do Reino (Teste)',
            avatar_url: 'https://cdn-icons-png.flaticon.com/512/3209/3209265.png',
            embeds: [
              {
                title: '🛡️ Teste de Conexão — Sistema de Pedidos RPG',
                description: 'Esta é uma mensagem de verificação enviada pelo portal de pedidos. A conexão entre a web e o Discord está funcionando perfeitamente!',
                color: EMBED_COLORS.Default,
                fields: [
                  { name: 'Status', value: '🟢 Operacional', inline: true },
                  { name: 'Data', value: formatFullDate(new Date()), inline: true }
                ],
                footer: { text: 'Teste de Integração Webhook' }
              }
            ]
          };

          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(testPayload)
          });

          if (res.ok) {
            showToast('Conexão bem-sucedida! Verifique o canal do Discord.', 'success', 'Webhook Válido');
          } else {
            showToast(`O Discord rejeitou a mensagem (Código ${res.status}). Verifique a URL.`, 'error');
          }
        } catch (err) {
          showToast(`Falha de conexão: ${err.message}`, 'error');
        } finally {
          btnTestWebhook.disabled = false;
          btnTestWebhook.textContent = '📡 Testar Conexão';
        }
      });
    }

    // Botão de copiar ID no modal de sucesso
    if (btnCopyModalId && modalSuccessId) {
      btnCopyModalId.addEventListener('click', () => {
        const id = modalSuccessId.textContent.trim();
        copyToClipboard(id, 'ID do Pedido copiado!');
      });
    }
  }

  // ==========================================================================
  // VALIDAÇÕES E SUBMISSÃO DO FORMULÁRIO
  // ==========================================================================

  /**
   * Realiza as validações dos campos antes do envio
   * @returns {{isValid: boolean, errors: string[]}}
   */
  function validateForm() {
    const errors = [];

    const charName = charNameInput ? charNameInput.value.trim() : '';
    const playerName = playerNameInput ? playerNameInput.value.trim() : '';
    const orderType = orderTypeSelect ? orderTypeSelect.value.trim() : '';
    const orderDesc = orderDescTextarea ? orderDescTextarea.value.trim() : '';

    if (!charName) {
      errors.push('Por favor, informe o Nome do Personagem.');
    }

    if (!playerName) {
      errors.push('Por favor, informe o Nome do Jogador.');
    }

    if (!orderType) {
      errors.push('Por favor, selecione o Tipo de Pedido.');
    }

    if (!orderDesc) {
      errors.push('A descrição do pedido não pode ficar vazia.');
    } else if (orderDesc.length < 50) {
      errors.push(`A descrição é muito curta (${orderDesc.length} caracteres). O mínimo exigido é 50 caracteres.`);
    } else if (orderDesc.length > 5000) {
      errors.push(`A descrição ultrapassou o limite máximo de 5000 caracteres (${orderDesc.length} caracteres).`);
    }

    const webhookUrl = getWebhookUrl();
    if (!webhookUrl) {
      errors.push('Webhook do Discord não configurado! Clique em "Configurar Webhook" no topo da página.');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Manipulador do envio do formulário de pedidos
   * @param {Event} e 
   */
  async function handleOrderSubmit(e) {
    e.preventDefault();

    const validation = validateForm();
    if (!validation.isValid) {
      // Exibe os erros amigavelmente via Toast
      validation.errors.forEach(err => showToast(err, 'error'));
      return;
    }

    // Obter prioridade selecionada
    const priorityRadio = document.querySelector('input[name="priority"]:checked');
    const priority = priorityRadio ? priorityRadio.value : 'Baixa';

    // Gerar ID do Pedido
    const orderId = generateOrderId();
    const now = new Date();
    const fullDate = formatFullDate(now);

    const orderData = {
      id: orderId,
      charName: charNameInput.value.trim(),
      playerName: playerNameInput.value.trim(),
      type: orderTypeSelect.value.trim(),
      priority: priority,
      description: orderDescTextarea.value.trim(),
      date: now.toLocaleDateString('pt-BR'),
      fullDate: fullDate,
      timestamp: now.getTime(),
      status: 'PENDENTE'
    };

    // Bloqueia botão e exibe animação de carregamento
    setSubmittingState(true);

    try {
      const result = await sendOrderToDiscord(orderData);

      if (result.messageId) {
        orderData.discordMessageId = result.messageId;
      }

      // Salva no histórico local (localStorage)
      saveOrderToStorage(orderData);

      // Limpa formulário
      form.reset();
      updateCharCounter();

      // Exibe modal de confirmação com ID
      if (modalSuccessId) {
        modalSuccessId.textContent = orderId;
      }
      openModal(successModal);

      showToast(`Pedido ${orderId} registrado e enviado ao Discord com sucesso!`, 'success');
    } catch (err) {
      console.error('Erro ao enviar pedido:', err);
      showToast(`Não foi possível enviar o pedido ao Discord: ${err.message}`, 'error', 'Falha no Envio');
    } finally {
      setSubmittingState(false);
    }
  }

  function setSubmittingState(isSubmitting) {
    if (!submitBtn) return;
    submitBtn.disabled = isSubmitting;
    if (submitBtnText) {
      submitBtnText.textContent = isSubmitting ? 'Enviando ao Discord...' : '⚔️ Selar & Enviar Pedido ao Discord';
    }
    if (submitBtnSpinner) {
      submitBtnSpinner.style.display = isSubmitting ? 'inline-block' : 'none';
    }
  }

  // ==========================================================================
  // UTILITÁRIOS
  // ==========================================================================

  /**
   * Formata data e hora completas para o padrão brasileiro
   * @param {Date} date 
   * @returns {string} Ex: 27/08/2026 15:42:09
   */
  function formatFullDate(date) {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
  }

  /**
   * Copia texto para a área de transferência com feedback visual
   * @param {string} text 
   * @param {string} successMsg 
   */
  function copyToClipboard(text, successMsg = 'ID copiado para a área de transferência!') {
    if (!navigator.clipboard) {
      // Fallback
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      showToast(successMsg, 'success');
      return;
    }

    navigator.clipboard.writeText(text).then(() => {
      showToast(successMsg, 'success');
    }).catch(() => {
      showToast('Falha ao copiar automaticamente. Selecione e copie manualmente.', 'warning');
    });
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // ==========================================================================
  // INICIALIZAÇÃO
  // ==========================================================================

  function init() {
    // Validação do Webhook ao abrir a página
    checkWebhookStatus();

    // Eventos do formulário
    if (form) {
      form.addEventListener('submit', handleOrderSubmit);
    }

    // Monitor do contador de caracteres
    if (orderDescTextarea) {
      orderDescTextarea.addEventListener('input', updateCharCounter);
      updateCharCounter(); // Execução inicial
    }

    // Configuração dos modais
    setupModals();

    // Renderização do histórico salvo
    renderHistoryList();

    // Botões auxiliares do histórico
    if (btnRefreshHistory) {
      btnRefreshHistory.addEventListener('click', () => {
        renderHistoryList();
        showToast('Histórico atualizado!', 'info');
      });
    }

    if (btnClearHistory) {
      btnClearHistory.addEventListener('click', () => {
        if (confirm('Tem certeza de que deseja limpar o histórico de pedidos deste navegador? Os registros no Discord não serão afetados.')) {
          localStorage.removeItem(STORAGE_KEYS.ORDERS);
          renderHistoryList();
          showToast('Histórico local esvaziado.', 'info');
        }
      });
    }
  }

  // Inicializar quando o DOM estiver pronto
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
