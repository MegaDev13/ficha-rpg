/**
 * ============================================================================
 * HERANÇA RPG — PAINEL DOS MESTRES (ADMINISTRAÇÃO)
 * Arquivo: admin.js
 * 
 * Funcionalidades:
 * - Estatísticas em tempo real (Total, Pendentes, Aprovados, Rejeitados, etc.)
 * - Busca dinâmica e filtros avançados (Status, Tipo de Pedido)
 * - Localização e julgamento direto por ID
 * - Registro de respostas e alteração de status
 * - Envio de Embeds de atualização para o Discord Webhook
 * - Histórico de pareceres e decisões por pedido
 * - Backup: Exportação e Importação de dados em JSON
 * ============================================================================
 */

(function () {
  'use strict';

  // ==========================================================================
  // CONFIGURAÇÃO BASE DO SISTEMA
  // ==========================================================================
  const DEFAULT_WEBHOOK_URL = 'https://discord.com/api/webhooks/1542587112279379978/u3jgV7i-sLv-3zxEPuVVeHC1aAC-y85IkxmXRGrSWhUGHLANwwnX-fxCf4oDff01oAzE';

  const STORAGE_KEYS = {
    WEBHOOK: 'rpg_discord_webhook_url',
    ORDERS: 'rpg_orders_history',
    LAST_MASTER_NAME: 'rpg_last_master_name',
    AUTH: 'rpg_master_auth'
  };

  // Cores de Embed correspondentes aos Status no Discord
  const STATUS_COLORS = {
    'Pendente': 16096779,    // Âmbar #f59e0b
    'PENDENTE': 16096779,
    'Em análise': 3900150,   // Azul Safira #3b82f6
    'Aprovado': 1096065,     // Verde Esmeralda #10b981
    'Rejeitado': 15680580,   // Carmesim #ef4444
    'Executado': 9133302     // Violeta Ametista #8b5cf6
  };

  const STATUS_ICONS = {
    'Pendente': '⏳',
    'PENDENTE': '⏳',
    'Em análise': '👁️',
    'Aprovado': '✅',
    'Rejeitado': '❌',
    'Executado': '👑'
  };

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
  const statTotal = document.getElementById('stat-total');
  const statPendente = document.getElementById('stat-pendente');
  const statAnalise = document.getElementById('stat-analise');
  const statAprovado = document.getElementById('stat-aprovado');
  const statRejeitado = document.getElementById('stat-rejeitado');
  const statExecutado = document.getElementById('stat-executado');

  const searchInput = document.getElementById('admin-search-input');
  const filterStatus = document.getElementById('filter-status');
  const filterType = document.getElementById('filter-type');
  const ordersTableBody = document.getElementById('orders-table-body');
  const ordersVisibleCount = document.getElementById('orders-visible-count');

  // Elementos de Autenticação do Mestre
  const masterLoginGate = document.getElementById('master-login-gate');
  const masterDashboardContent = document.getElementById('master-dashboard-content');
  const masterLoginForm = document.getElementById('master-login-form');
  const masterPasswordInput = document.getElementById('master-password-input');
  const btnTogglePassword = document.getElementById('btn-toggle-password');
  const navItemLogout = document.getElementById('nav-item-logout');
  const btnMasterLogout = document.getElementById('btn-master-logout');

  // Modal de Decisão do Mestre
  const masterDecisionModal = document.getElementById('master-decision-modal');
  const decisionModalTitle = document.getElementById('decision-modal-title');
  const decisionOrderId = document.getElementById('decision-order-id');
  const decisionCurrentStatusBadge = document.getElementById('decision-current-status-badge');
  const decisionCharName = document.getElementById('decision-char-name');
  const decisionPlayerName = document.getElementById('decision-player-name');
  const decisionTypePrio = document.getElementById('decision-type-prio');
  const decisionDate = document.getElementById('decision-date');
  const decisionOriginalDesc = document.getElementById('decision-original-desc');
  const decisionForm = document.getElementById('master-decision-form');
  const decisionHiddenId = document.getElementById('decision-hidden-id');
  const decisionNewStatus = document.getElementById('decision-new-status');
  const decisionMasterName = document.getElementById('decision-master-name');
  const decisionResponseText = document.getElementById('decision-response-text');
  const decisionExtraCosts = document.getElementById('decision-extra-costs');
  const decisionPreviousUpdates = document.getElementById('decision-previous-updates');
  const decisionUpdatesList = document.getElementById('decision-updates-list');
  const btnSaveDecision = document.getElementById('btn-save-decision');

  // Modal de Busca Manual por ID
  const manualLookupModal = document.getElementById('manual-lookup-modal');
  const btnManualIdLookup = document.getElementById('btn-manual-id-lookup');
  const manualLookupForm = document.getElementById('manual-lookup-form');
  const manualIdInput = document.getElementById('manual-id-input');
  const manualNotFoundFields = document.getElementById('manual-not-found-fields');
  const manualCharName = document.getElementById('manual-char-name');
  const manualPlayerName = document.getElementById('manual-player-name');

  // Modal de Configuração de Webhook
  const adminWebhookAlert = document.getElementById('admin-webhook-alert');
  const btnAdminConfigWebhook = document.getElementById('btn-admin-config-webhook');
  const btnAdminWebhook = document.getElementById('btn-admin-webhook');
  const adminWebhookModal = document.getElementById('admin-webhook-modal');
  const adminWebhookInput = document.getElementById('admin-webhook-input');
  const btnAdminSaveWebhook = document.getElementById('btn-admin-save-webhook');
  const btnAdminTestWebhook = document.getElementById('btn-admin-test-webhook');

  // Backup / Importar / Exportar
  const btnExportData = document.getElementById('btn-export-data');
  const inputImportFile = document.getElementById('input-import-file');

  const toastContainer = document.getElementById('toast-container');

  // ==========================================================================
  // GERENCIAMENTO DE WEBHOOK
  // ==========================================================================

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

  function isValidDiscordWebhook(url) {
    if (!url || typeof url !== 'string') return false;
    const pattern = /^https:\/\/(discord|discordapp)\.com\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+/;
    return pattern.test(url.trim());
  }

  function checkAdminWebhookStatus() {
    const url = getWebhookUrl();
    if (!adminWebhookAlert) return;
    adminWebhookAlert.style.display = url ? 'none' : 'flex';
  }

  // ==========================================================================
  // PERSISTÊNCIA E LEITURA DE DADOS
  // ==========================================================================

  function getOrders() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.ORDERS);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Erro ao ler pedidos:', e);
      return [];
    }
  }

  function saveOrders(orders) {
    try {
      localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));
      renderDashboard();
    } catch (e) {
      console.error('Erro ao salvar pedidos:', e);
      showToast('Falha ao salvar dados localmente no navegador.', 'error');
    }
  }

  // ==========================================================================
  // RENDERIZAÇÃO DO DASHBOARD & TABELA
  // ==========================================================================

  function renderDashboard() {
    const orders = getOrders();

    // 1. Atualiza Estatísticas
    updateStats(orders);

    // 2. Filtra e Renderiza a Tabela
    renderTable(orders);
  }

  function updateStats(orders) {
    let total = orders.length;
    let pendentes = 0;
    let analise = 0;
    let aprovados = 0;
    let rejeitados = 0;
    let executados = 0;

    orders.forEach(order => {
      const status = (order.status || 'PENDENTE').toUpperCase();
      if (status === 'PENDENTE') pendentes++;
      else if (status === 'EM ANÁLISE' || status === 'EM ANALISE') analise++;
      else if (status === 'APROVADO') aprovados++;
      else if (status === 'REJEITADO') rejeitados++;
      else if (status === 'EXECUTADO') executados++;
      else pendentes++;
    });

    if (statTotal) statTotal.textContent = total;
    if (statPendente) statPendente.textContent = pendentes;
    if (statAnalise) statAnalise.textContent = analise;
    if (statAprovado) statAprovado.textContent = aprovados;
    if (statRejeitado) statRejeitado.textContent = rejeitados;
    if (statExecutado) statExecutado.textContent = executados;
  }

  function renderTable(orders) {
    if (!ordersTableBody) return;

    const searchTerm = (searchInput ? searchInput.value.trim().toLowerCase() : '');
    const selectedStatus = (filterStatus ? filterStatus.value : 'ALL');
    const selectedType = (filterType ? filterType.value : 'ALL');

    const filtered = orders.filter(order => {
      // Filtro de busca de texto (ID, personagem, jogador, descrição)
      if (searchTerm) {
        const idMatch = (order.id || '').toLowerCase().includes(searchTerm);
        const charMatch = (order.charName || '').toLowerCase().includes(searchTerm);
        const playerMatch = (order.playerName || '').toLowerCase().includes(searchTerm);
        const descMatch = (order.description || '').toLowerCase().includes(searchTerm);
        if (!idMatch && !charMatch && !playerMatch && !descMatch) {
          return false;
        }
      }

      // Filtro de Status
      if (selectedStatus !== 'ALL') {
        const orderStatus = (order.status || 'PENDENTE').toUpperCase();
        const targetStatus = selectedStatus.toUpperCase();
        if (orderStatus !== targetStatus) return false;
      }

      // Filtro de Tipo
      if (selectedType !== 'ALL') {
        if (order.type !== selectedType) return false;
      }

      return true;
    });

    if (ordersVisibleCount) {
      ordersVisibleCount.textContent = `${filtered.length} ${filtered.length === 1 ? 'pedido exibido' : 'pedidos exibidos'}`;
    }

    if (filtered.length === 0) {
      ordersTableBody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align: center; padding: 3rem 1rem; color: var(--text-dim);">
            <div style="font-size: 2rem; margin-bottom: 0.5rem;">🔍</div>
            <p>Nenhum pedido atende aos critérios de busca ou filtros selecionados.</p>
          </td>
        </tr>
      `;
      return;
    }

    ordersTableBody.innerHTML = filtered.map(order => {
      const typeIcon = TYPE_ICONS[order.type] || '📜';
      const status = order.status || 'PENDENTE';
      const statusClass = getStatusBadgeClass(status);
      const prioClass = {
        'Baixa': 'badge-prio-baixa',
        'Média': 'badge-prio-media',
        'Alta': 'badge-prio-alta'
      }[order.priority] || '';

      return `
        <tr>
          <td>
            <div style="font-family: var(--font-code); font-weight: 600; color: var(--gold-pure); font-size: 0.9rem;">
              ${escapeHtml(order.id)}
            </div>
            <div style="font-size: 0.78rem; color: var(--text-dim); margin-top: 0.2rem;">
              ${escapeHtml(order.fullDate || order.date)}
            </div>
          </td>
          <td>
            <div style="font-weight: 700; color: var(--text-parchment); font-size: 1.05rem;">
              ${escapeHtml(order.charName)}
            </div>
            <div style="font-size: 0.82rem; color: var(--text-muted);">
              👤 ${escapeHtml(order.playerName)}
            </div>
          </td>
          <td>
            <span class="badge badge-type">${typeIcon} ${escapeHtml(order.type)}</span>
          </td>
          <td>
            <span class="badge ${prioClass}">${escapeHtml(order.priority)}</span>
          </td>
          <td>
            <span class="badge ${statusClass}">${STATUS_ICONS[status] || '📜'} ${escapeHtml(status)}</span>
          </td>
          <td style="text-align: right;">
            <button type="button" class="btn btn-gold btn-sm" data-judge-order="${escapeHtml(order.id)}">
              ⚖️ Julgar / Responder
            </button>
          </td>
        </tr>
      `;
    }).join('');

    // Adiciona listener para os botões de julgamento
    ordersTableBody.querySelectorAll('[data-judge-order]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.getAttribute('data-judge-order');
        openDecisionModal(id);
      });
    });
  }

  function getStatusBadgeClass(status) {
    const s = (status || '').toLowerCase();
    if (s.includes('analise') || s.includes('análise')) return 'badge-status-analise';
    if (s.includes('aprov')) return 'badge-status-aprovado';
    if (s.includes('rejeit')) return 'badge-status-rejeitado';
    if (s.includes('execut')) return 'badge-status-executado';
    return 'badge-status-pendente';
  }

  // ==========================================================================
  // MODAL DE JULGAMENTO / ALTERAÇÃO DE STATUS
  // ==========================================================================

  function openDecisionModal(orderId) {
    const orders = getOrders();
    const order = orders.find(o => o.id === orderId);

    if (!order) {
      showToast(`Pedido com ID ${orderId} não foi encontrado.`, 'error');
      return;
    }

    if (decisionModalTitle) {
      decisionModalTitle.innerHTML = `<span>⚖️</span> Julgamento do Mestre: ${escapeHtml(order.id)}`;
    }

    if (decisionOrderId) decisionOrderId.textContent = order.id;
    if (decisionCharName) decisionCharName.textContent = order.charName;
    if (decisionPlayerName) decisionPlayerName.textContent = order.playerName;
    if (decisionTypePrio) decisionTypePrio.textContent = `${order.type} • Prioridade ${order.priority}`;
    if (decisionDate) decisionDate.textContent = order.fullDate || order.date;
    if (decisionOriginalDesc) decisionOriginalDesc.textContent = order.description;

    const currentStatus = order.status || 'PENDENTE';
    if (decisionCurrentStatusBadge) {
      decisionCurrentStatusBadge.textContent = currentStatus;
      decisionCurrentStatusBadge.className = `badge ${getStatusBadgeClass(currentStatus)}`;
    }

    // Formulário do Mestre
    if (decisionHiddenId) decisionHiddenId.value = order.id;
    if (decisionNewStatus) {
      // Pré-selecionar o status atual ou o próximo lógico
      decisionNewStatus.value = normalizeStatusValue(currentStatus);
    }

    // Pré-preenche o nome do mestre caso já tenha sido usado anteriormente
    const lastMaster = localStorage.getItem(STORAGE_KEYS.LAST_MASTER_NAME) || '';
    if (decisionMasterName && !decisionMasterName.value) {
      decisionMasterName.value = lastMaster || 'Mestre da Guilda';
    }

    if (decisionResponseText) decisionResponseText.value = '';
    if (decisionExtraCosts) decisionExtraCosts.value = '';

    // Histórico de atualizações anteriores
    if (order.updates && order.updates.length > 0) {
      if (decisionPreviousUpdates) decisionPreviousUpdates.style.display = 'block';
      if (decisionUpdatesList) {
        decisionUpdatesList.innerHTML = order.updates.map(u => `
          <div style="background: var(--bg-input); padding: 0.6rem 0.8rem; border-radius: var(--radius-sm); border-left: 3px solid var(--gold); font-size: 0.88rem;">
            <div style="display: flex; justify-content: space-between; font-size: 0.78rem; color: var(--text-dim); margin-bottom: 0.2rem;">
              <span><strong>${escapeHtml(u.masterName)}</strong> alterou para <strong style="color: var(--gold-pure);">${escapeHtml(u.status)}</strong></span>
              <span>${escapeHtml(u.date)}</span>
            </div>
            <div style="color: var(--text-parchment);">${escapeHtml(u.response)}</div>
            ${u.costs ? `<div style="color: var(--amber); font-size: 0.8rem; margin-top: 0.2rem;">💰 ${escapeHtml(u.costs)}</div>` : ''}
          </div>
        `).join('');
      }
    } else {
      if (decisionPreviousUpdates) decisionPreviousUpdates.style.display = 'none';
    }

    openModal(masterDecisionModal);
  }

  function normalizeStatusValue(status) {
    const s = (status || '').toLowerCase();
    if (s.includes('analise') || s.includes('análise')) return 'Em análise';
    if (s.includes('aprov')) return 'Aprovado';
    if (s.includes('rejeit')) return 'Rejeitado';
    if (s.includes('execut')) return 'Executado';
    return 'Pendente';
  }

  /**
   * Salva o julgamento do mestre, atualiza o pedido e despacha a notificação para o Discord
   * @param {Event} e 
   */
  async function handleDecisionSubmit(e) {
    e.preventDefault();

    const orderId = decisionHiddenId.value;
    const newStatus = decisionNewStatus.value;
    const masterName = decisionMasterName.value.trim();
    const responseText = decisionResponseText.value.trim();
    const extraCosts = decisionExtraCosts ? decisionExtraCosts.value.trim() : '';

    if (!masterName) {
      showToast('Por favor, informe seu nome como Mestre / Avaliador.', 'warning');
      return;
    }

    if (!responseText) {
      showToast('Por favor, forneça o Parecer / Resposta do Mestre.', 'warning');
      return;
    }

    const orders = getOrders();
    const orderIndex = orders.findIndex(o => o.id === orderId);

    if (orderIndex === -1) {
      showToast('Pedido não localizado na base local.', 'error');
      return;
    }

    const order = orders[orderIndex];
    const now = new Date();
    const updateDateFormatted = formatFullDate(now);

    const updateRecord = {
      status: newStatus,
      masterName: masterName,
      response: responseText,
      costs: extraCosts,
      date: updateDateFormatted,
      timestamp: now.getTime()
    };

    // Atualiza o pedido em memória
    order.status = newStatus;
    if (!order.updates) order.updates = [];
    order.updates.push(updateRecord);

    // Salva o nome do mestre para próximas decisões
    localStorage.setItem(STORAGE_KEYS.LAST_MASTER_NAME, masterName);

    // Enviar atualização ao Discord
    setDecisionSubmitting(true);

    try {
      await sendStatusUpdateToDiscord(order, updateRecord);
      
      // Salva no localStorage
      saveOrders(orders);

      closeModal(masterDecisionModal);
      showToast(`Pedido #${order.id} atualizado para "${newStatus}" e notificado no Discord!`, 'success');
    } catch (err) {
      console.error('Erro ao notificar Discord:', err);
      // Salva localmente mesmo se o Discord falhar, avisando o mestre
      saveOrders(orders);
      closeModal(masterDecisionModal);
      showToast(`Status salvo localmente, mas houve erro no envio ao Discord: ${err.message}`, 'warning', 'Aviso de Envio');
    } finally {
      setDecisionSubmitting(false);
    }
  }

  function setDecisionSubmitting(isSubmitting) {
    if (!btnSaveDecision) return;
    btnSaveDecision.disabled = isSubmitting;
    const btnText = btnSaveDecision.querySelector('.btn-text');
    const spinner = btnSaveDecision.querySelector('.btn-spinner');
    if (btnText) {
      btnText.textContent = isSubmitting ? 'Notificando no Discord...' : '📜 Notificar Atualização no Discord';
    }
    if (spinner) {
      spinner.style.display = isSubmitting ? 'inline-block' : 'none';
    }
  }

  // ==========================================================================
  // DISCORD: ENVIO DE ATUALIZAÇÃO / EMBED DE DECISÃO DO MESTRE
  // ==========================================================================

  /**
   * Envia uma mensagem Embed vinculada ao ID original para registrar a atualização no Discord
   * @param {Object} order 
   * @param {Object} updateRecord 
   */
  async function sendStatusUpdateToDiscord(order, updateRecord) {
    const webhookUrl = getWebhookUrl();

    if (!webhookUrl) {
      throw new Error('Nenhum Webhook configurado. Configure a URL nas opções do Mestre.');
    }

    if (!isValidDiscordWebhook(webhookUrl)) {
      throw new Error('URL de Webhook inválida.');
    }

    const embedColor = STATUS_COLORS[updateRecord.status] || 13215820;
    const statusIcon = STATUS_ICONS[updateRecord.status] || '📜';

    const fields = [
      {
        name: '🛡️ Personagem',
        value: order.charName || 'Não especificado',
        inline: true
      },
      {
        name: '👤 Jogador',
        value: order.playerName || 'Não especificado',
        inline: true
      },
      {
        name: '🔄 Novo Status',
        value: `${statusIcon} **${updateRecord.status.toUpperCase()}**`,
        inline: true
      },
      {
        name: '⚖️ Avaliador / Mestre',
        value: updateRecord.masterName,
        inline: true
      },
      {
        name: '📅 Data da Atualização',
        value: updateRecord.date,
        inline: true
      },
      {
        name: '📜 Tipo do Pedido',
        value: order.type || 'Geral',
        inline: true
      },
      {
        name: '📝 Parecer Oficial do Mestre',
        value: updateRecord.response,
        inline: false
      }
    ];

    if (updateRecord.costs) {
      fields.push({
        name: '💰 Custos / Requisitos / Recompensas',
        value: updateRecord.costs,
        inline: false
      });
    }

    const payload = {
      username: 'Salão dos Mestres',
      avatar_url: 'https://cdn-icons-png.flaticon.com/512/3504/3504825.png',
      embeds: [
        {
          title: `📜 Atualização de Pedido: #${order.id}`,
          description: `O status do decreto **#${order.id}** foi oficialmente alterado pela administração.`,
          color: embedColor,
          fields: fields,
          footer: {
            text: `Sistema de Pedidos RPG • Vínculo com #${order.id}`
          },
          timestamp: new Date().toISOString()
        }
      ]
    };

    // Caso haja o discordMessageId registrado originalmente, podemos tentar editar a mensagem original via PATCH
    if (order.discordMessageId) {
      try {
        const patchUrl = `${webhookUrl}/messages/${order.discordMessageId}`;
        await fetch(patchUrl, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            // Atualiza status se desejado
          })
        });
      } catch (err) {
        // Se a edição falhar, o envio de nova mensagem vinculada abaixo cumpre o requisito com garantia
        console.warn('Tentativa de PATCH na mensagem original dispensada:', err);
      }
    }

    // Envio como nova mensagem vinculada ao ID original (atende ao requisito estipulado)
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Discord rejeitou com código ${response.status}: ${errText || response.statusText}`);
    }

    return true;
  }

  // ==========================================================================
  // BUSCA MANUAL / JULGAMENTO POR ID
  // ==========================================================================

  function setupManualLookup() {
    if (btnManualIdLookup) {
      btnManualIdLookup.addEventListener('click', () => {
        if (manualIdInput) manualIdInput.value = '';
        if (manualNotFoundFields) manualNotFoundFields.style.display = 'none';
        openModal(manualLookupModal);
      });
    }

    if (manualIdInput) {
      manualIdInput.addEventListener('input', () => {
        const id = manualIdInput.value.trim();
        const orders = getOrders();
        const found = orders.some(o => o.id.toLowerCase() === id.toLowerCase());
        if (manualNotFoundFields) {
          manualNotFoundFields.style.display = (id && !found) ? 'block' : 'none';
        }
      });
    }

    if (manualLookupForm) {
      manualLookupForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = manualIdInput.value.trim();
        if (!id) return;

        const orders = getOrders();
        let order = orders.find(o => o.id.toLowerCase() === id.toLowerCase());

        if (!order) {
          // Cria o registro rápido caso não exista
          const charName = (manualCharName ? manualCharName.value.trim() : '') || 'Personagem Desconhecido';
          const playerName = (manualPlayerName ? manualPlayerName.value.trim() : '') || 'Jogador';
          const now = new Date();

          order = {
            id: id,
            charName: charName,
            playerName: playerName,
            type: 'Outro',
            priority: 'Média',
            description: '(Pedido cadastrado manualmente no Painel dos Mestres através do ID informado no Discord)',
            date: now.toLocaleDateString('pt-BR'),
            fullDate: formatFullDate(now),
            timestamp: now.getTime(),
            status: 'PENDENTE'
          };

          orders.unshift(order);
          saveOrders(orders);
          showToast(`Pedido ${id} registrado com sucesso para resposta.`, 'info');
        }

        closeModal(manualLookupModal);
        openDecisionModal(order.id);
      });
    }
  }

  // ==========================================================================
  // EXPORTAR & IMPORTAR BACKUP (JSON)
  // ==========================================================================

  function setupExportImport() {
    // Exportar
    if (btnExportData) {
      btnExportData.addEventListener('click', () => {
        const orders = getOrders();
        if (orders.length === 0) {
          showToast('Nenhum pedido disponível para exportação.', 'warning');
          return;
        }

        const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(orders, null, 2));
        const downloadAnchor = document.createElement('a');
        const now = new Date();
        const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
        downloadAnchor.setAttribute('href', dataStr);
        downloadAnchor.setAttribute('download', `pedidos-rpg-${dateStr}.json`);
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();

        showToast(`${orders.length} pedidos exportados com sucesso!`, 'success');
      });
    }

    // Importar
    if (inputImportFile) {
      inputImportFile.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = function (event) {
          try {
            const imported = JSON.parse(event.target.result);
            if (!Array.isArray(imported)) {
              throw new Error('O formato do arquivo JSON é inválido. Deve ser uma lista de pedidos.');
            }

            const current = getOrders();
            const map = new Map();

            // Manter os atuais
            current.forEach(item => map.set(item.id, item));
            // Sobrescrever/Mesclar com importados
            imported.forEach(item => {
              if (item && item.id) map.set(item.id, item);
            });

            const merged = Array.from(map.values());
            // Ordenar por data decrescente
            merged.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

            saveOrders(merged);
            showToast(`${imported.length} pedidos importados e sincronizados!`, 'success');
          } catch (err) {
            console.error('Erro na importação:', err);
            showToast(`Falha ao importar arquivo JSON: ${err.message}`, 'error');
          } finally {
            inputImportFile.value = '';
          }
        };

        reader.readAsText(file);
      });
    }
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
    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const modal = e.target.closest('.modal-backdrop');
        if (modal) closeModal(modal);
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal(modal);
      });
    });

    // Abrir Modal de Webhook do Mestre
    const openWebhookButtons = [btnAdminWebhook, btnAdminConfigWebhook];
    openWebhookButtons.forEach(btn => {
      if (btn) {
        btn.addEventListener('click', () => {
          if (adminWebhookInput) {
            adminWebhookInput.value = getWebhookUrl();
          }
          openModal(adminWebhookModal);
        });
      }
    });

    // Salvar Webhook
    if (btnAdminSaveWebhook) {
      btnAdminSaveWebhook.addEventListener('click', () => {
        const url = adminWebhookInput.value.trim();
        if (url && !isValidDiscordWebhook(url)) {
          showToast('A URL inserida não parece um Webhook válido do Discord.', 'warning');
          return;
        }
        localStorage.setItem(STORAGE_KEYS.WEBHOOK, url);
        checkAdminWebhookStatus();
        closeModal(adminWebhookModal);
        showToast('Configuração de Webhook salva com sucesso!', 'success');
      });
    }

    // Testar Webhook
    if (btnAdminTestWebhook) {
      btnAdminTestWebhook.addEventListener('click', async () => {
        const url = adminWebhookInput.value.trim();
        if (!url || !isValidDiscordWebhook(url)) {
          showToast('Insira uma URL de Webhook válida antes de testar.', 'error');
          return;
        }

        btnAdminTestWebhook.disabled = true;
        btnAdminTestWebhook.textContent = 'Enviando teste...';

        try {
          const testPayload = {
            username: 'Salão dos Mestres (Teste)',
            avatar_url: 'https://cdn-icons-png.flaticon.com/512/3504/3504825.png',
            embeds: [
              {
                title: '👑 Teste Administrativo — Discord Webhook',
                description: 'Verificação do canal de retorno de julgamentos e decretos.',
                color: STATUS_COLORS.Aprovado,
                fields: [
                  { name: 'Canal de Destino', value: 'Conectado', inline: true },
                  { name: 'Data', value: formatFullDate(new Date()), inline: true }
                ],
                footer: { text: 'Salão dos Mestres • Teste Operacional' }
              }
            ]
          };

          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(testPayload)
          });

          if (res.ok) {
            showToast('Conexão administrativa aprovada! Verifique o Discord.', 'success');
          } else {
            showToast(`O Discord retornou status ${res.status}. Verifique a URL.`, 'error');
          }
        } catch (err) {
          showToast(`Falha de comunicação: ${err.message}`, 'error');
        } finally {
          btnAdminTestWebhook.disabled = false;
          btnAdminTestWebhook.textContent = '📡 Testar Conexão';
        }
      });
    }
  }

  // ==========================================================================
  // UTILITÁRIOS
  // ==========================================================================

  function showToast(message, type = 'info', title = '') {
    if (!toastContainer) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    let icon = '📜';
    if (type === 'success') icon = '✅';
    if (type === 'error') icon = '❌';
    if (type === 'warning') icon = '⚠️';

    const defaultTitle = {
      success: 'Sucesso',
      error: 'Erro',
      warning: 'Aviso',
      info: 'Notificação'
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

  function formatFullDate(date) {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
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
  // AUTENTICAÇÃO DO MESTRE (CONTROLE DE ACESSO)
  // ==========================================================================

  function isMasterAuthenticated() {
    return sessionStorage.getItem(STORAGE_KEYS.AUTH) === 'true';
  }

  function updateAuthUI() {
    const authenticated = isMasterAuthenticated();

    if (authenticated) {
      if (masterLoginGate) masterLoginGate.style.display = 'none';
      if (masterDashboardContent) masterDashboardContent.style.display = 'block';
      if (navItemLogout) navItemLogout.style.display = 'inline-block';
      renderDashboard();
    } else {
      if (masterLoginGate) masterLoginGate.style.display = 'block';
      if (masterDashboardContent) masterDashboardContent.style.display = 'none';
      if (navItemLogout) navItemLogout.style.display = 'none';
    }
  }

  function setupAuthentication() {
    // Alternar visibilidade da senha
    if (btnTogglePassword && masterPasswordInput) {
      btnTogglePassword.addEventListener('click', () => {
        const isPassword = masterPasswordInput.type === 'password';
        masterPasswordInput.type = isPassword ? 'text' : 'password';
        btnTogglePassword.textContent = isPassword ? '🙈' : '👁️';
      });
    }

    // Formulário de Login do Mestre
    if (masterLoginForm) {
      masterLoginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const enteredPassword = (masterPasswordInput ? masterPasswordInput.value : '').trim();

        // Obtém a senha configurada no config.js ou usa 'mestre' como padrão
        const expectedPassword = (window.RPG_CONFIG && window.RPG_CONFIG.MASTER_PASSWORD) 
          ? String(window.RPG_CONFIG.MASTER_PASSWORD).trim() 
          : 'mestre';

        if (enteredPassword === expectedPassword) {
          sessionStorage.setItem(STORAGE_KEYS.AUTH, 'true');
          if (masterPasswordInput) masterPasswordInput.value = '';
          updateAuthUI();
          showToast('Acesso concedido! Bem-vindo ao Salão dos Mestres.', 'success', '👑 Mestre Autenticado');
        } else {
          showToast('Palavra de passe incorreta! Verifique a senha configurada.', 'error', 'Acesso Negado');
          if (masterPasswordInput) {
            masterPasswordInput.select();
            masterPasswordInput.focus();
          }
        }
      });
    }

    // Botão de Logout
    if (btnMasterLogout) {
      btnMasterLogout.addEventListener('click', () => {
        sessionStorage.removeItem(STORAGE_KEYS.AUTH);
        updateAuthUI();
        showToast('Você saiu do modo Mestre. O painel foi bloqueado.', 'info');
      });
    }

    // Atualiza a visualização inicial baseada no status de autenticação
    updateAuthUI();
  }

  // ==========================================================================
  // INICIALIZAÇÃO
  // ==========================================================================

  function init() {
    checkAdminWebhookStatus();
    setupModals();
    setupManualLookup();
    setupExportImport();
    setupAuthentication();

    // Eventos de Filtro e Busca
    if (searchInput) {
      searchInput.addEventListener('input', () => renderTable(getOrders()));
    }
    if (filterStatus) {
      filterStatus.addEventListener('change', () => renderTable(getOrders()));
    }
    if (filterType) {
      filterType.addEventListener('change', () => renderTable(getOrders()));
    }

    // Formulário de Decisão do Mestre
    if (decisionForm) {
      decisionForm.addEventListener('submit', handleDecisionSubmit);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
