/* ═══════════════════════════════════════════════
   SEGUNDO CÉREBRO — camada própria sobre o Luminary (MIT)
   Tópicos, esteira de 5 colunas, urgência, Hoje e Google Agenda.
   Este arquivo é carregado depois do script original e
   substitui as funções de mesmo nome.
═══════════════════════════════════════════════ */
'use strict';

let topics = [];
let currentTopic = null;     // null = todos os tópicos
let editingTaskId = null;
let collapsedTopics = JSON.parse(localStorage.getItem('sc_collapsed') || '{}');

const COLUNAS = [
  { id: 'ideia',      label: '💡 Ideias',      color: '#a399ff' },
  { id: 'fazer',      label: '📌 Falta fazer', color: '#f0b850' },
  { id: 'processo',   label: '⚙️ Em processo', color: '#5aabf0' },
  { id: 'pausada',    label: '⏸️ Pausadas',    color: '#8a8891' },
  { id: 'finalizada', label: '✅ Finalizadas', color: '#5cc896' },
];
const URGENCIAS = [
  { id: 'urg',  label: '🔴 Urgente', cor: '#f05a5a', peso: 0 },
  { id: 'high', label: '🟠 Alta',    cor: '#f0904a', peso: 1 },
  { id: 'med',  label: '🟡 Média',   cor: '#f0c84a', peso: 2 },
  { id: 'low',  label: '🟢 Baixa',   cor: '#5cc896', peso: 3 },
];
const URG = Object.fromEntries(URGENCIAS.map(u => [u.id, u]));
const COL = Object.fromEntries(COLUNAS.map(c => [c.id, c]));
const STATUS_ANTIGO = { todo: 'fazer', progress: 'processo', done: 'finalizada', blocked: 'pausada' };

// ── utilidades ──
function hojeISO(desloc = 0) {
  const d = new Date(); d.setDate(d.getDate() + desloc);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function today() { return new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }); }
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function dataBR(iso) { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; }
function topicoDe(id) { return topics.find(t => t.id === id); }
function ordenar(lista) {
  return [...lista].sort((a, b) =>
    (URG[a.priority]?.peso ?? 2) - (URG[b.priority]?.peso ?? 2) ||
    (a.due || '9999').localeCompare(b.due || '9999') ||
    (a.time || '99').localeCompare(b.time || '99'));
}
function tarefasVisiveis() { return currentTopic ? tasks.filter(t => t.topic === currentTopic) : tasks; }
function rerender() {
  renderSidebar();
  if (currentView === 'kanban') renderKanban();
  else if (currentView === 'table') renderTable();
  else if (currentView === 'calendar') renderCalendar();
  else if (currentView === 'hoje') renderHoje();
  atualizarTitulo();
}

// ── dados ──
function loadData() {
  topics = JSON.parse(localStorage.getItem('sc_topics') || 'null') || defaultTopics();
  pages  = JSON.parse(localStorage.getItem('sc_pages')  || 'null') || defaultPages();
  tasks  = JSON.parse(localStorage.getItem('sc_tasks')  || 'null') || defaultTasks();
  tasks.forEach(t => { if (STATUS_ANTIGO[t.status]) t.status = STATUS_ANTIGO[t.status]; if (!COL[t.status]) t.status = 'fazer'; });
}
function saveData() {
  localStorage.setItem('sc_topics', JSON.stringify(topics));
  localStorage.setItem('sc_pages', JSON.stringify(pages));
  localStorage.setItem('sc_tasks', JSON.stringify(tasks));
}
function defaultTopics() {
  return [
    { id: 't_consorcio', name: 'Consórcio', icon: '🤝' },
    { id: 't_pessoal',   name: 'Pessoal',   icon: '💖' },
    { id: 't_digital',   name: 'Digital',   icon: '💻' },
  ];
}
function cerebroHTML(nome, sub) {
  return `<h2>🧠 Cérebro – ${nome}</h2><blockquote>${sub}. Aqui fica tudo que ainda não virou tarefa.</blockquote>` +
    `<h3>🎯 Visão deste tópico</h3><ul><li>Onde quero chegar:</li><li>Por que isso importa:</li></ul>` +
    `<h3>💡 Ideias soltas</h3><ul><li></li></ul>` +
    `<h3>📝 Observações e aprendizados</h3><ul><li></li></ul>` +
    `<h3>🔗 Referências e links</h3><ul><li></li></ul>` +
    `<h3>✅ Decisões tomadas</h3><ul><li></li></ul>`;
}
function defaultPages() {
  return [
    { id: 'p_c', topic: 't_consorcio', title: 'Cérebro Consórcio', icon: '🧠', content: cerebroHTML('Consórcio', 'Vendas, clientes, estratégias e ideias para o consórcio'), cover: GRADIENTS[5], created: today(), favorite: false },
    { id: 'p_p', topic: 't_pessoal',   title: 'Cérebro Pessoal',   icon: '🧠', content: cerebroHTML('Pessoal', 'Metas, saúde, finanças, estudos e vida'), cover: GRADIENTS[3], created: today(), favorite: false },
    { id: 'p_d', topic: 't_digital',   title: 'Cérebro Digital',   icon: '🧠', content: cerebroHTML('Digital', 'Projetos online, ofertas, sites e ferramentas'), cover: GRADIENTS[1], created: today(), favorite: false },
  ];
}
function defaultTasks() {
  let n = 1;
  const t = (topic, name, status, priority, due, notes = '') => ({ id: Date.now() + n++, topic, name, status, priority, due, time: '', notes });
  // exemplos genéricos: dá para apagar ou editar todos
  return [
    t('t_consorcio', 'Exemplo: lista de clientes para prospectar', 'ideia', 'high', '', 'Clique no cartão para editar ou apagar'),
    t('t_consorcio', 'Exemplo: roteiro de abordagem', 'fazer', 'urg', hojeISO(), 'Urgente com data de hoje aparece em Hoje'),
    t('t_pessoal', 'Exemplo: metas do ano', 'fazer', 'high', hojeISO(3), ''),
    t('t_pessoal', 'Exemplo: rotina de exercícios', 'processo', 'med', hojeISO(1), 'Arraste o cartão para mudar de etapa'),
    t('t_digital', 'Exemplo: projeto em pausa', 'pausada', 'low', '', ''),
    t('t_digital', 'Exemplo: ideia de conteúdo', 'ideia', 'med', '', ''),
  ];
}

// ── barra lateral ──
function renderSidebar(filter = '') {
  const f = (filter || '').toLowerCase();
  const list = document.getElementById('pages-list');
  list.innerHTML = '';
  const nHoje = tasks.filter(t => t.status !== 'finalizada' && t.status !== 'ideia' && t.due && t.due <= hojeISO()).length;
  const badge = document.getElementById('nav-hoje-badge');
  if (badge) { badge.textContent = nHoje || ''; badge.style.display = nHoje ? '' : 'none'; }

  const grupos = [...topics.map(t => ({ ...t })), { id: null, name: 'Sem tópico', icon: '📄' }];
  grupos.forEach(tp => {
    const paginas = pages.filter(p => (p.topic || null) === tp.id && p.title.toLowerCase().includes(f));
    if (tp.id === null && !paginas.length) return;
    const nTar = tasks.filter(t => t.topic === tp.id && t.status !== 'finalizada').length;
    const fechado = !!collapsedTopics[tp.id];
    const head = document.createElement('div');
    head.className = 'topic-item' + (currentView === 'kanban' && currentTopic === tp.id && tp.id ? ' active' : '');
    head.innerHTML = `
      <span class="topic-caret" title="Mostrar/ocultar páginas">${fechado ? '▸' : '▾'}</span>
      <span class="page-emoji">${esc(tp.icon)}</span>
      <span class="page-name">${esc(tp.name)}</span>
      ${tp.id && nTar ? `<span class="topic-count">${nTar}</span>` : ''}
      ${tp.id ? `<span class="page-actions">
        <button title="Nova página neste tópico" onclick="event.stopPropagation();createNewPage('${tp.id}')"><i class="fa fa-file-medical"></i></button>
        <button title="Renomear tópico" onclick="event.stopPropagation();renameTopic('${tp.id}')"><i class="fa fa-pen"></i></button>
        <button title="Apagar tópico" onclick="event.stopPropagation();deleteTopic('${tp.id}')"><i class="fa fa-trash"></i></button>
      </span>` : ''}`;
    head.querySelector('.topic-caret').onclick = e => { e.stopPropagation(); collapsedTopics[tp.id] = !fechado; localStorage.setItem('sc_collapsed', JSON.stringify(collapsedTopics)); renderSidebar(filter); };
    head.onclick = () => { if (tp.id) { currentTopic = tp.id; openView('kanban'); } };
    list.appendChild(head);
    if (fechado) return;
    if (tp.id) {
      const est = document.createElement('div');
      est.className = 'page-item sub' + (currentView === 'kanban' && currentTopic === tp.id ? ' active' : '');
      est.innerHTML = `<span class="page-emoji">🚀</span><span class="page-name">Esteira</span>`;
      est.onclick = () => { currentTopic = tp.id; openView('kanban'); };
      list.appendChild(est);
    }
    paginas.forEach(p => {
      const div = document.createElement('div');
      div.className = 'page-item sub' + (p.id === currentPageId && currentView === 'editor' ? ' active' : '');
      div.innerHTML = `
        <span class="page-emoji">${esc(p.icon || '📝')}</span>
        <span class="page-name">${esc(p.title || 'Sem título')}</span>
        ${p.favorite ? '<i class="fa fa-star fav-star"></i>' : ''}
        <span class="page-actions">
          <button onclick="event.stopPropagation();duplicatePage('${p.id}')" title="Duplicar"><i class="fa fa-copy"></i></button>
          <button onclick="event.stopPropagation();deletePage('${p.id}')" title="Apagar"><i class="fa fa-trash"></i></button>
        </span>`;
      div.onclick = () => openPage(p.id);
      list.appendChild(div);
    });
  });
}

// ── tópicos ──
function addTopic() {
  const name = (prompt('Nome do novo tópico:') || '').trim();
  if (!name) return;
  const icon = (prompt('Emoji do tópico (opcional):', '📁') || '📁').trim();
  const t = { id: 't_' + Date.now(), name, icon };
  topics.push(t);
  pages.push({ id: 'p_' + Date.now(), topic: t.id, title: 'Cérebro ' + name, icon: '🧠', content: cerebroHTML(name, 'Ideias, observações e referências'), cover: null, created: today(), favorite: false });
  saveData();
  currentTopic = t.id;
  openView('kanban');
  showToast('Tópico criado ✨');
}
function renameTopic(id) {
  const t = topicoDe(id); if (!t) return;
  const name = (prompt('Novo nome do tópico:', t.name) || '').trim();
  if (!name) return;
  const icon = (prompt('Emoji do tópico:', t.icon) || t.icon).trim();
  t.name = name; t.icon = icon;
  saveData(); rerender(); showToast('Tópico renomeado ✓');
}
function deleteTopic(id) {
  const t = topicoDe(id); if (!t) return;
  const nT = tasks.filter(x => x.topic === id).length, nP = pages.filter(x => x.topic === id).length;
  if (!confirm(`Apagar o tópico "${t.name}"?\n\nAs ${nT} tarefas e ${nP} páginas dele NÃO são apagadas: vão para "Sem tópico".`)) return;
  topics = topics.filter(x => x.id !== id);
  tasks.forEach(x => { if (x.topic === id) x.topic = null; });
  pages.forEach(x => { if (x.topic === id) x.topic = null; });
  if (currentTopic === id) currentTopic = null;
  saveData(); rerender(); showToast('Tópico apagado');
}

// ── páginas ──
function preencherSelectTopicos(sel, valor) {
  sel.innerHTML = topics.map(t => `<option value="${t.id}">${esc(t.icon)} ${esc(t.name)}</option>`).join('') + '<option value="">📄 Sem tópico</option>';
  sel.value = valor ?? (topics[0]?.id || '');
}
function createNewPage(topicId) {
  document.getElementById('np-title').value = '';
  document.getElementById('np-icon').value = '';
  preencherSelectTopicos(document.getElementById('np-topic'), topicId || currentTopic || pages.find(p => p.id === currentPageId)?.topic);
  showModal('new-page-modal');
  setTimeout(() => document.getElementById('np-title').focus(), 100);
}
function confirmNewPage() {
  const title = document.getElementById('np-title').value.trim() || 'Sem título';
  const icon = document.getElementById('np-icon').value.trim() || '📝';
  const tpl = document.getElementById('np-template').value;
  const topic = document.getElementById('np-topic').value || null;
  const p = { id: 'p_' + Date.now(), topic, title, icon, content: getTemplate(tpl, title), cover: null, created: today(), favorite: false };
  if (topic) collapsedTopics[topic] = false;
  pages.push(p); saveData();
  closeModal('new-page-modal');
  openPage(p.id);
  showToast('Página criada ✨');
}
function getTemplate(tpl, title) {
  const d = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  const map = {
    blank: '',
    cerebro: cerebroHTML(title, 'Ideias, observações e referências'),
    meeting: `<h2>${title}</h2><p><strong>Data:</strong> ${d}</p><h3>Pauta</h3><ul><li></li></ul><h3>Anotações</h3><p></p><h3>Próximos passos</h3><ul><li>☐ </li></ul>`,
    todo: `<h2>${title}</h2><ul><li>☐ </li><li>☐ </li><li>☐ </li></ul>`,
    journal: `<h2>${title}</h2><p><strong>${d}</strong></p><blockquote>Intenção do dia…</blockquote><h3>Destaques</h3><p></p><h3>Gratidão</h3><ul><li></li></ul>`,
    project: `<h2>${title}</h2><h3>Resumo</h3><p></p><h3>Objetivos</h3><ul><li></li></ul><h3>Prazos</h3><p>Início → Fim</p><h3>Recursos</h3><p></p>`,
    braindump: `<h2>${title}</h2><p>Escreva sem filtro. Depois transforme em tarefa.</p><p></p>`,
  };
  return map[tpl] || '';
}
function deletePage(id) {
  if (pages.length <= 1) { showToast('Não dá para apagar a última página'); return; }
  const p = pages.find(x => x.id === id);
  if (!confirm(`Apagar a página "${p?.title || ''}"? Não tem como desfazer.`)) return;
  pages = pages.filter(x => x.id !== id);
  saveData();
  if (currentPageId === id) openPage(pages[0].id); else renderSidebar();
  showToast('Página apagada');
}
function duplicatePage(id) {
  const p = pages.find(x => x.id === id); if (!p) return;
  pages.push({ ...p, id: 'p_' + Date.now(), title: p.title + ' (cópia)', created: today() });
  saveData(); renderSidebar(); showToast('Página duplicada');
}

// ── visões ──
function openView(type) {
  saveCurrentPage();
  currentView = type;
  document.getElementById('content').style.display = 'none';
  document.getElementById('view-panel').style.display = 'flex';
  const tp = topicoDe(currentTopic);
  const titulos = { hoje: '🌅 Hoje', kanban: tp ? `${tp.icon} ${tp.name} — Esteira` : '🚀 Esteira (todos os tópicos)', table: '🗂️ Tabela', calendar: '📅 Calendário' };
  document.getElementById('view-title').textContent = titulos[type] || type;
  document.getElementById('bc-current').textContent = titulos[type] || type;
  const TABS = [
    { label: '🌅 Hoje', view: 'hoje' },
    { label: '🚀 Esteira', view: 'kanban' },
    { label: '📅 Calendário', view: 'calendar' },
    { label: '🗂️ Tabela', view: 'table' },
  ];
  const tabsEl = document.getElementById('view-tabs');
  tabsEl.innerHTML = '';
  TABS.forEach(t => {
    const btn = document.createElement('button');
    btn.className = 'view-tab' + (t.view === type ? ' active' : '');
    btn.textContent = t.label;
    btn.onclick = () => openView(t.view);
    tabsEl.appendChild(btn);
  });
  // filtro de tópico
  const filtro = document.createElement('select');
  filtro.className = 'topic-filter';
  filtro.innerHTML = '<option value="">Todos os tópicos</option>' + topics.map(t => `<option value="${t.id}">${esc(t.icon)} ${esc(t.name)}</option>`).join('');
  filtro.value = currentTopic || '';
  filtro.onchange = () => { currentTopic = filtro.value || null; openView(currentView); };
  tabsEl.appendChild(filtro);

  if (type === 'kanban') renderKanban();
  else if (type === 'table') renderTable();
  else if (type === 'calendar') renderCalendar();
  else if (type === 'hoje') renderHoje();
  document.querySelectorAll('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.view === type && !(type === 'kanban' && currentTopic)));
  renderSidebar();
}
function showEditorView() {
  currentView = 'editor';
  document.getElementById('content').style.display = 'block';
  document.getElementById('view-panel').style.display = 'none';
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
}
function openPage(id) {
  saveCurrentPage();
  currentPageId = id;
  const p = pages.find(x => x.id === id);
  if (!p) return;
  showEditorView();
  applyCoverToUI(p.cover);
  document.getElementById('page-icon').textContent = p.icon || '📝';
  const titleEl = document.getElementById('page-title');
  titleEl.value = p.title || '';
  autoResizeTitle(titleEl);
  document.getElementById('editor').innerHTML = p.content || '';
  const tp = topicoDe(p.topic);
  document.getElementById('bc-current').textContent = (tp ? tp.icon + ' ' + tp.name + ' › ' : '') + (p.title || 'Sem título');
  document.getElementById('meta-created').textContent = p.created || today();
  document.getElementById('meta-modified').textContent = 'agora';
  document.getElementById('fav-btn').classList.toggle('favorited', !!p.favorite);
  if (historyStack[historyIndex] !== id) { historyStack.splice(historyIndex + 1); historyStack.push(id); historyIndex = historyStack.length - 1; }
  updateWordCount();
  renderSidebar();
}

// ── esteira (kanban) ──
function renderKanban() {
  const board = document.createElement('div');
  board.className = 'kanban-board';
  const lista = tarefasVisiveis();
  COLUNAS.forEach(col => {
    const colTasks = ordenar(lista.filter(t => t.status === col.id));
    const colEl = document.createElement('div');
    colEl.className = 'kanban-col';
    colEl.dataset.col = col.id;
    colEl.innerHTML = `
      <div class="kanban-col-hd">
        <div class="col-label"><div class="col-dot" style="background:${col.color}"></div>${col.label}</div>
        <div class="col-count">${colTasks.length}</div>
      </div>
      <div class="kanban-cards"></div>`;
    const cardsEl = colEl.querySelector('.kanban-cards');
    colTasks.forEach(task => cardsEl.appendChild(makeKanbanCard(task)));
    const addBtn = document.createElement('button');
    addBtn.className = 'add-card';
    addBtn.innerHTML = '<i class="fa fa-plus"></i> Adicionar';
    addBtn.onclick = () => openTaskModal(null, { status: col.id });
    colEl.appendChild(addBtn);
    setupColDrop(colEl);
    board.appendChild(colEl);
  });
  const vc = document.getElementById('view-content');
  vc.innerHTML = '<p class="hint">Arraste os cartões entre as colunas. Dentro de cada coluna, os mais urgentes ficam no topo. Clique num cartão para editar.</p>';
  vc.appendChild(board);
}
function makeKanbanCard(task) {
  const div = document.createElement('div');
  div.className = 'kanban-card';
  div.draggable = true;
  div.dataset.id = task.id;
  const u = URG[task.priority] || URG.med;
  const tp = topicoDe(task.topic);
  const atrasada = task.due && task.due < hojeISO() && task.status !== 'finalizada';
  const ehHoje = task.due === hojeISO();
  div.innerHTML = `
    <div class="card-header">
      <div class="card-title">${esc(task.name)}</div>
      <button class="card-delete-btn" title="Apagar" onclick="deleteTask(${task.id}, event)"><i class="fa fa-times"></i></button>
    </div>
    <div class="card-tags">
      <span class="urg-chip" style="--u:${u.cor}">${u.label}</span>
      ${!currentTopic && tp ? `<span class="topic-chip">${esc(tp.icon)} ${esc(tp.name)}</span>` : ''}
    </div>
    ${task.notes ? `<div class="card-notes">${esc(task.notes)}</div>` : ''}
    <div class="card-foot">
      <div class="card-due ${atrasada ? 'late' : ''} ${ehHoje ? 'today' : ''}"><i class="fa fa-calendar"></i> ${task.due ? (ehHoje ? 'Hoje' : dataBR(task.due)) + (task.time ? ' ' + task.time : '') : 'sem data'}${atrasada ? ' · atrasada' : ''}</div>
      ${task.due ? `<a class="gcal-btn" title="Adicionar ao Google Agenda" href="${googleAgendaUrl(task)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">📅 Google</a>` : ''}
    </div>`;
  div.style.setProperty('--card-color', u.cor);
  div.draggable = false;
  arrastavel(div, task, '.kanban-col', alvo => {
    if (task.status === alvo.dataset.col) return;
    task.status = alvo.dataset.col;
    saveData(); rerender();
    showToast('Movido para ' + COL[task.status].label);
  });
  return div;
}
function setupColDrop() { /* o arraste agora é feito por arrastavel() */ }

// Arraste próprio com mouse e dedo (o arraste nativo do navegador não funciona no celular).
// Clique sem mover abre a tarefa; segurar e mover arrasta.
function arrastavel(el, task, seletorAlvo, aoSoltar) {
  // no celular, depois do toque longo, impede a tela de rolar enquanto arrasta
  el.addEventListener('touchmove', e => { if (el.classList.contains('pronto') || el.classList.contains('dragging')) e.preventDefault(); }, { passive: false });
  el.addEventListener('contextmenu', e => { if (el.classList.contains('pronto')) e.preventDefault(); });
  el.addEventListener('click', e => {
    e.stopPropagation();
    if (el._arrastou || e.target.closest('a,button')) return;
    openTaskModal(task);
  });
  el.addEventListener('pointerdown', ini => {
    if (ini.button !== 0 || ini.target.closest('a,button')) return;
    const x0 = ini.clientX, y0 = ini.clientY;
    let fantasma = null, alvo = null, toqueLongo = null, liberado = ini.pointerType === 'mouse';
    if (!liberado) toqueLongo = setTimeout(() => { liberado = true; el.classList.add('pronto'); navigator.vibrate?.(15); }, 280);
    const mover = ev => {
      const dist = Math.hypot(ev.clientX - x0, ev.clientY - y0);
      if (!fantasma) {
        if (dist < 6) return;
        if (!liberado) { limpar(); return; }   // no celular, mover antes do toque longo = rolar a tela
        const r = el.getBoundingClientRect();
        fantasma = el.cloneNode(true);
        fantasma.className = el.className + ' fantasma';
        Object.assign(fantasma.style, { width: r.width + 'px', left: r.left + 'px', top: r.top + 'px' });
        fantasma.dataset.dx = x0 - r.left; fantasma.dataset.dy = y0 - r.top;
        document.body.appendChild(fantasma);
        el.classList.add('dragging');
      }
      ev.preventDefault();
      fantasma.style.left = (ev.clientX - fantasma.dataset.dx) + 'px';
      fantasma.style.top = (ev.clientY - fantasma.dataset.dy) + 'px';
      fantasma.style.display = 'none';
      const sob = document.elementFromPoint(ev.clientX, ev.clientY)?.closest(seletorAlvo);
      fantasma.style.display = '';
      if (sob !== alvo) { alvo?.classList.remove('drag-over'); alvo = sob; alvo?.classList.add('drag-over'); }
    };
    const soltar = () => {
      const arrastou = !!fantasma, destino = alvo;
      limpar();
      if (arrastou) {
        el._arrastou = true; setTimeout(() => { el._arrastou = false; }, 0);
        if (destino) aoSoltar(destino);
      }
    };
    const limpar = () => {
      clearTimeout(toqueLongo);
      document.removeEventListener('pointermove', mover);
      document.removeEventListener('pointerup', soltar);
      document.removeEventListener('pointercancel', cancelar);
      fantasma?.remove(); el.classList.remove('dragging', 'pronto'); alvo?.classList.remove('drag-over');
    };
    const cancelar = () => { fantasma = null; limpar(); };
    document.addEventListener('pointermove', mover, { passive: false });
    document.addEventListener('pointerup', soltar);
    document.addEventListener('pointercancel', cancelar);
  });
}
function deleteTask(id, event) {
  if (event) { event.stopPropagation(); event.preventDefault(); }
  const t = tasks.find(x => x.id === id);
  if (!confirm(`Apagar a tarefa "${t?.name || ''}"?`)) return;
  tasks = tasks.filter(x => x.id !== id);
  saveData(); closeModal('task-modal'); rerender();
  showToast('Tarefa apagada');
}

// ── modal de tarefa (criar e editar) ──
function openTaskModal(task, padrao = {}) {
  editingTaskId = task ? task.id : null;
  const t = task || { name: '', status: 'fazer', priority: 'med', due: '', time: '', notes: '', topic: currentTopic || topics[0]?.id || '', ...padrao };
  document.getElementById('task-modal-title').textContent = task ? '✏️ Editar tarefa' : '✅ Nova tarefa';
  document.getElementById('task-name').value = t.name;
  preencherSelectTopicos(document.getElementById('task-topic'), t.topic ?? '');
  document.getElementById('task-status').value = t.status;
  document.getElementById('task-priority').value = t.priority;
  document.getElementById('task-due').value = t.due || '';
  document.getElementById('task-time').value = t.time || '';
  document.getElementById('task-notes').value = t.notes || '';
  document.getElementById('task-delete-btn').style.display = task ? '' : 'none';
  document.getElementById('task-gcal-btn').style.display = task && task.due ? '' : 'none';
  if (task && task.due) document.getElementById('task-gcal-btn').href = googleAgendaUrl(task);
  document.getElementById('task-confirm-btn').textContent = task ? 'Salvar' : 'Adicionar';
  showModal('task-modal');
  setTimeout(() => document.getElementById('task-name').focus(), 80);
}
function confirmTask() {
  const name = document.getElementById('task-name').value.trim();
  if (!name) { showToast('Escreva o nome da tarefa'); return; }
  const dados = {
    name,
    topic: document.getElementById('task-topic').value || null,
    status: document.getElementById('task-status').value,
    priority: document.getElementById('task-priority').value,
    due: document.getElementById('task-due').value,
    time: document.getElementById('task-time').value,
    notes: document.getElementById('task-notes').value,
  };
  if (editingTaskId) Object.assign(tasks.find(t => t.id === editingTaskId) || {}, dados);
  else tasks.push({ id: Date.now(), ...dados });
  saveData();
  closeModal('task-modal');
  showToast(editingTaskId ? 'Tarefa salva ✓' : 'Tarefa adicionada ✅');
  editingTaskId = null;
  rerender();
}

// ── Google Agenda (abre o evento pronto para salvar, sem login no app) ──
function googleAgendaUrl(t) {
  const d = (t.due || hojeISO()).replace(/-/g, '');
  let dates;
  if (t.time) {
    const [h, m] = t.time.split(':').map(Number);
    const fim = new Date(2000, 0, 1, h, m + 60);
    dates = `${d}T${String(h).padStart(2, '0')}${String(m).padStart(2, '0')}00/` +
      `${d}T${String(fim.getHours()).padStart(2, '0')}${String(fim.getMinutes()).padStart(2, '0')}00`;
  } else {
    const prox = new Date(t.due + 'T12:00:00'); prox.setDate(prox.getDate() + 1);
    dates = `${d}/${prox.getFullYear()}${String(prox.getMonth() + 1).padStart(2, '0')}${String(prox.getDate()).padStart(2, '0')}`;
  }
  const tp = topicoDe(t.topic);
  const detalhes = `${URG[t.priority]?.label || ''}${tp ? ' · ' + tp.icon + ' ' + tp.name : ''}${t.notes ? '\n\n' + t.notes : ''}`;
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE' +
    '&text=' + encodeURIComponent(t.name) + '&dates=' + dates +
    '&ctz=America/Sao_Paulo&details=' + encodeURIComponent(detalhes);
}

// ── HOJE ──
function renderHoje() {
  const h = hojeISO(), sem = hojeISO(7);
  const abertas = tarefasVisiveis().filter(t => t.status !== 'finalizada' && t.status !== 'ideia');
  const grupos = [
    { titulo: '⚠️ Atrasadas', itens: ordenar(abertas.filter(t => t.due && t.due < h)) },
    { titulo: '🌅 Para hoje', itens: ordenar(abertas.filter(t => t.due === h)) },
    { titulo: '🔴 Urgentes sem data', itens: ordenar(abertas.filter(t => !t.due && t.priority === 'urg')) },
    { titulo: '📆 Próximos 7 dias', itens: ordenar(abertas.filter(t => t.due > h && t.due <= sem)) },
  ];
  const nome = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
  const total = grupos[0].itens.length + grupos[1].itens.length;
  const wrap = document.createElement('div');
  wrap.className = 'hoje-wrap';
  const notifOk = 'Notification' in window && Notification.permission === 'granted';
  wrap.innerHTML = `
    <div class="hoje-top">
      <div><div class="hoje-data">${nome}</div>
      <div class="hoje-resumo">${total ? `Você tem <b>${total}</b> tarefa${total > 1 ? 's' : ''} para hoje${grupos[0].itens.length ? ' (contando as atrasadas)' : ''}.` : 'Nada pendente para hoje. 🎉'}</div></div>
      <div class="hoje-acoes">
        <button class="tb-action" onclick="openTaskModal(null,{due:hojeISO(),status:'fazer'})"><i class="fa fa-plus"></i> Tarefa para hoje</button>
        ${'Notification' in window && !notifOk ? '<button class="tb-action" onclick="ativarAvisos()"><i class="fa fa-bell"></i> Ativar avisos</button>' : ''}
      </div>
    </div>`;
  grupos.forEach(g => {
    if (!g.itens.length) return;
    const sec = document.createElement('div');
    sec.className = 'hoje-sec';
    sec.innerHTML = `<h3>${g.titulo} <span>${g.itens.length}</span></h3>`;
    g.itens.forEach(t => {
      const u = URG[t.priority] || URG.med, tp = topicoDe(t.topic);
      const row = document.createElement('div');
      row.className = 'hoje-item';
      row.style.setProperty('--u', u.cor);
      row.innerHTML = `
        <button class="hoje-check" title="Marcar como finalizada"><i class="fa fa-check"></i></button>
        <div class="hoje-txt"><div class="hoje-nome">${esc(t.name)}</div>
          <div class="hoje-meta">${u.label}${tp ? ' · ' + esc(tp.icon + ' ' + tp.name) : ''} · ${COL[t.status].label}${t.due ? ' · ' + (t.due === h ? 'hoje' : dataBR(t.due)) : ''}${t.time ? ' ' + t.time : ''}</div></div>
        ${t.due ? `<a class="gcal-btn" href="${googleAgendaUrl(t)}" target="_blank" rel="noopener">📅 Google</a>` : ''}`;
      row.querySelector('.hoje-check').onclick = e => { e.stopPropagation(); t.status = 'finalizada'; saveData(); rerender(); showToast('Finalizada ✅'); };
      row.querySelector('.gcal-btn')?.addEventListener('click', e => e.stopPropagation());
      row.onclick = () => openTaskModal(t);
      sec.appendChild(row);
    });
    wrap.appendChild(sec);
  });
  const vc = document.getElementById('view-content');
  vc.innerHTML = ''; vc.appendChild(wrap);
}

// ── avisos ──
function ativarAvisos() {
  Notification.requestPermission().then(p => {
    if (p === 'granted') { showToast('Avisos ativados 🔔'); avisarDoDia(true); }
    else showToast('O navegador bloqueou os avisos');
    if (currentView === 'hoje') renderHoje();
  });
}
function avisarDoDia(forcar = false) {
  const h = hojeISO();
  const pend = ordenar(tasks.filter(t => t.status !== 'finalizada' && t.status !== 'ideia' && t.due && t.due <= h));
  atualizarTitulo();
  if (!('Notification' in window) || Notification.permission !== 'granted' || !pend.length) return;
  if (!forcar && localStorage.getItem('sc_avisado') === h) return;
  localStorage.setItem('sc_avisado', h);
  new Notification(`🧠 ${pend.length} tarefa${pend.length > 1 ? 's' : ''} para hoje`, {
    body: pend.slice(0, 5).map(t => `${URG[t.priority]?.label.split(' ')[0] || ''} ${t.name}`).join('\n'),
  });
}
function atualizarTitulo() {
  const n = tasks.filter(t => t.status !== 'finalizada' && t.status !== 'ideia' && t.due && t.due <= hojeISO()).length;
  document.title = (n ? `(${n}) ` : '') + 'Segundo Cérebro';
}

// ── tabela ──
function renderTable() {
  const wrap = document.createElement('div');
  const table = document.createElement('table');
  table.className = 'db-table';
  table.innerHTML = '<thead><tr><th>Tarefa</th><th>Tópico</th><th>Etapa</th><th>Urgência</th><th>Data</th><th>Notas</th><th></th></tr></thead>';
  const tbody = document.createElement('tbody');
  ordenar(tarefasVisiveis()).forEach(t => {
    const tp = topicoDe(t.topic), u = URG[t.priority] || URG.med;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${esc(t.name)}</td>
      <td>${tp ? esc(tp.icon + ' ' + tp.name) : '—'}</td>
      <td>${COL[t.status]?.label || ''}</td>
      <td><span class="urg-chip" style="--u:${u.cor}">${u.label}</span></td>
      <td>${t.due ? dataBR(t.due) + (t.time ? ' ' + t.time : '') : '—'}</td>
      <td style="color:var(--text3);font-style:italic;">${esc(t.notes) || '—'}</td>
      <td><button class="row-delete-btn" onclick="deleteTask(${t.id}, event)" title="Apagar"><i class="fa fa-trash"></i></button></td>`;
    tr.style.cursor = 'pointer';
    tr.onclick = () => openTaskModal(t);
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  wrap.appendChild(table);
  const addBtn = document.createElement('button');
  addBtn.className = 'add-row';
  addBtn.innerHTML = '<i class="fa fa-plus"></i> Nova tarefa';
  addBtn.onclick = () => openTaskModal(null);
  wrap.appendChild(addBtn);
  const vc = document.getElementById('view-content');
  vc.innerHTML = ''; vc.appendChild(wrap);
}

// ── calendário ──
function renderCalendar() {
  const year = calendarDate.getFullYear(), month = calendarDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrev = new Date(year, month, 0).getDate();
  const meses = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  const wrap = document.createElement('div');
  const nav = document.createElement('div');
  nav.className = 'cal-nav';
  nav.innerHTML = `
    <button class="cal-nav-btn" onclick="changeCalMonth(-1)"><i class="fa fa-chevron-left"></i></button>
    <h3>${meses[month]} ${year}</h3>
    <button class="cal-nav-btn" onclick="changeCalMonth(1)"><i class="fa fa-chevron-right"></i></button>
    <button class="cal-nav-btn" onclick="calendarDate=new Date();renderCalendar()" style="margin-left:8px">Hoje</button>
    <span class="hint" style="margin-left:12px">Clique num dia para criar uma tarefa. Arraste uma tarefa para outro dia.</span>`;
  wrap.appendChild(nav);
  const grid = document.createElement('div');
  grid.className = 'cal-grid';
  ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].forEach(d => { const dn = document.createElement('div'); dn.className = 'cal-dn'; dn.textContent = d; grid.appendChild(dn); });
  const lista = tarefasVisiveis();
  let dayCount = 1, nextCount = 1;
  for (let i = 0; i < 42; i++) {
    let num, other = false;
    if (i < firstDay) { num = daysInPrev - firstDay + 1 + i; other = true; }
    else if (dayCount <= daysInMonth) num = dayCount++;
    else { num = nextCount++; other = true; }
    const cell = document.createElement('div');
    cell.className = 'cal-cell' + (other ? ' other' : '');
    const numEl = document.createElement('div');
    numEl.className = 'cal-num'; numEl.textContent = num;
    cell.appendChild(numEl);
    if (!other) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(num).padStart(2, '0')}`;
      if (dateStr === hojeISO()) cell.classList.add('today');
      ordenar(lista.filter(t => t.due === dateStr)).forEach(t => {
        const ev = document.createElement('div');
        ev.className = 'cal-ev' + (t.status === 'finalizada' ? ' done' : '');
        ev.style.borderLeft = `3px solid ${(URG[t.priority] || URG.med).cor}`;
        ev.textContent = (t.time ? t.time + ' ' : '') + t.name;
        arrastavel(ev, t, '.cal-cell[data-date]', alvo => {
          if (t.due === alvo.dataset.date) return;
          t.due = alvo.dataset.date; saveData(); rerender();
          showToast('Data alterada para ' + dataBR(t.due));
        });
        cell.appendChild(ev);
      });
      cell.dataset.date = dateStr;
      cell.onclick = () => openTaskModal(null, { due: dateStr });
    }
    grid.appendChild(cell);
  }
  wrap.appendChild(grid);
  const vc = document.getElementById('view-content');
  vc.innerHTML = ''; vc.appendChild(wrap);
}

// ── backup ──
function exportData() {
  const db = { version: 2, exportedAt: new Date().toISOString(), appName: 'SegundoCerebro', topics, pages, tasks };
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `segundo-cerebro-backup-${hojeISO()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Backup salvo 💾');
}
function importData(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const db = JSON.parse(e.target.result);
      if (!db.pages || !db.tasks) { showToast('Arquivo de backup inválido'); return; }
      if (!confirm(`Importar ${db.pages.length} páginas e ${db.tasks.length} tarefas?\n\nIsso substitui tudo que está aqui agora.`)) return;
      topics = db.topics || topics; pages = db.pages; tasks = db.tasks;
      tasks.forEach(t => { if (STATUS_ANTIGO[t.status]) t.status = STATUS_ANTIGO[t.status]; });
      saveData(); currentTopic = null; openView('hoje');
      showToast('Backup importado ✅');
    } catch { showToast('Não consegui ler o arquivo'); }
  };
  reader.readAsText(file);
  event.target.value = '';
}

// ── celular: barra lateral vira menu ──
function ehCelular() { return window.innerWidth < 760; }
function fecharMenuNoCelular() { if (ehCelular()) document.getElementById('sidebar').classList.add('collapsed'); }
const _openView = openView, _openPage = openPage;
openView = function (t) { _openView(t); fecharMenuNoCelular(); };
openPage = function (id) { _openPage(id); fecharMenuNoCelular(); };

// ── início: abre no Hoje ──
window.addEventListener('load', () => {
  document.getElementById('main').addEventListener('click', e => {
    if (ehCelular() && !e.target.closest('#topbar')) document.getElementById('sidebar').classList.add('collapsed');
  });
  openView('hoje');
  avisarDoDia();
  setInterval(() => { if (currentView === 'hoje') renderHoje(); avisarDoDia(); }, 30 * 60 * 1000);
});
