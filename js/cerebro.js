/* ═══════════════════════════════════════════════
   SEGUNDO CÉREBRO — camada própria sobre o Luminary (MIT)
   Carregado depois do script original: substitui as funções de mesmo nome.
═══════════════════════════════════════════════ */
'use strict';

let topics = [];
let currentTopic = null;          // null = todos os tópicos
let editingTaskId = null;
let editandoTopico = null;
let collapsedTopics = JSON.parse(localStorage.getItem('sc_collapsed') || '{}');
let ajustes = JSON.parse(localStorage.getItem('sc_ajustes') || '{}');

const COLUNAS = [
  { id: 'ideia',      label: 'Ideias',      icon: 'lightbulb',         color: '#9c8cff' },
  { id: 'fazer',      label: 'Falta fazer', icon: 'flag',              color: '#d4a646' },
  { id: 'processo',   label: 'Em processo', icon: 'zap',               color: '#5b9bf0' },
  { id: 'pausada',    label: 'Pausadas',    icon: 'circle-pause',      color: '#8c857a' },
  { id: 'finalizada', label: 'Finalizadas', icon: 'circle-check-big',  color: '#3fa37a' },
];
const URGENCIAS = [
  { id: 'urg',  label: 'Urgente', cor: '#e5534b', peso: 0 },
  { id: 'high', label: 'Alta',    cor: '#e8913a', peso: 1 },
  { id: 'med',  label: 'Média',   cor: '#d4a646', peso: 2 },
  { id: 'low',  label: 'Baixa',   cor: '#3fa37a', peso: 3 },
];
const URG = Object.fromEntries(URGENCIAS.map(u => [u.id, u]));
const COL = Object.fromEntries(COLUNAS.map(c => [c.id, c]));
const STATUS_ANTIGO = { todo: 'fazer', progress: 'processo', done: 'finalizada', blocked: 'pausada' };
const ICONES_TOPICO = ['handshake','heart','laptop','briefcase','wallet','piggy-bank','hand-coins','trending-up','target','rocket','flame','gem','crown','dumbbell','graduation-cap','book-open','house','plane','music','camera','gamepad-2','code-xml','megaphone','shopping-bag','sprout','lightbulb','sparkles','brain'];
const CORES_TOPICO = ['#d4a646','#e26d8a','#5b9bf0','#3fa37a','#9c8cff','#e8913a','#3bb0a8','#e5534b','#cfc6b4'];
const CAPAS = ['dark-foco','dark-voce-vs-voce','dark-disciplina','dark-sem-desculpas','dark-obsessao','dark-de-novo','dark-nao-desista','dark-constancia'];
const CAPAS_SUAVES = ['aurora-dourada','onix-ouro','noite-estrelada','mar-calmo','amanhecer-rose','arcos-boho','colinas-salvia','marfim-tipografica'];
const capaURL = n => `capas/${n}.jpg`;

// ── utilidades ──
const ic = (n, cls = '') => `<i data-lucide="${n}" class="ic ${cls}"></i>`;
function icones() { if (window.lucide) lucide.createIcons(); }
function hojeISO(desloc = 0) {
  const d = new Date(); d.setDate(d.getDate() + desloc);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function today() { return new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }); }
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function dataBR(iso) { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${d}/${m}`; }
function dataCurta(iso) {
  if (!iso) return '';
  if (iso === hojeISO()) return 'Hoje';
  if (iso === hojeISO(1)) return 'Amanhã';
  if (iso === hojeISO(-1)) return 'Ontem';
  return new Date(iso + 'T12:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
}
function topicoDe(id) { return topics.find(t => t.id === id); }
function ordenar(lista) {
  return [...lista].sort((a, b) =>
    (URG[a.priority]?.peso ?? 2) - (URG[b.priority]?.peso ?? 2) ||
    (a.due || '9999').localeCompare(b.due || '9999') ||
    (a.time || '99').localeCompare(b.time || '99'));
}
function tarefasVisiveis() { return currentTopic ? tasks.filter(t => t.topic === currentTopic) : tasks; }
function abertas(t) { return t.status !== 'finalizada' && t.status !== 'ideia'; }
function rerender() {
  renderSidebar();
  if (currentView === 'kanban') renderKanban();
  else if (currentView === 'table') renderTable();
  else if (currentView === 'calendar') renderCalendar();
  else if (currentView === 'hoje') renderHoje();
  else if (currentView === 'topico') renderTopico();
  atualizarTitulo();
}
function tileTopico(tp, grande = false) {
  return `<span class="tp-tile" style="--tc:${tp.color}">${ic(tp.icon || 'folder')}</span>`;
}
function chipsTarefa(t, opts = {}) {
  const u = URG[t.priority] || URG.med, tp = topicoDe(t.topic);
  const late = t.due && t.due < hojeISO() && t.status !== 'finalizada';
  let h = `<span class="chip urg" style="--u:${u.cor}">${u.label}</span>`;
  if (t.due) h += `<span class="chip ${late ? 'late' : t.due === hojeISO() ? 'today' : ''}">${ic(late ? 'alarm-clock' : 'calendar')}${dataCurta(t.due)}${t.time ? ' · ' + t.time : ''}</span>`;
  if (opts.topico !== false && tp && !currentTopic) h += `<span class="chip tp-chip" style="--tc:${tp.color}">${ic(tp.icon)}${esc(tp.name)}</span>`;
  if (opts.etapa) h += `<span class="chip">${ic(COL[t.status].icon)}${COL[t.status].label}</span>`;
  const bl = typeof bloqueadaPor === 'function' ? bloqueadaPor(t) : [];
  if (bl.length && opts.bloqueio !== false) h += `<span class="chip lock" title="Depende de: ${esc(bl.map(x => x.name).join(', '))}">${ic('lock')}depende de ${bl.length}</span>`;
  return h;
}

// ── dados ──
function loadData() {
  topics = JSON.parse(localStorage.getItem('sc_topics') || 'null') || defaultTopics();
  pages  = JSON.parse(localStorage.getItem('sc_pages')  || 'null') || defaultPages();
  tasks  = JSON.parse(localStorage.getItem('sc_tasks')  || 'null') || defaultTasks();
  // migração da versão anterior (ícones emoji, sem cor)
  const padrao = { 't_consorcio': ['handshake', '#d4a646'], 't_pessoal': ['heart', '#e26d8a'], 't_digital': ['laptop', '#5b9bf0'] };
  topics.forEach((t, i) => {
    if (!t.icon || !ICONES_TOPICO.includes(t.icon)) t.icon = (padrao[t.id] || [])[0] || ICONES_TOPICO[(i + 3) % ICONES_TOPICO.length];
    if (!t.color) t.color = (padrao[t.id] || [])[1] || CORES_TOPICO[i % CORES_TOPICO.length];
  });
  pages.forEach(p => { if (typeof p.cover === 'string' && p.cover.startsWith('linear-gradient') && /^p_[cpd]$/.test(p.id)) p.cover = capaURL({ p_c: 'aurora-dourada', p_p: 'amanhecer-rose', p_d: 'noite-estrelada' }[p.id]); });
  tasks.forEach(t => { if (STATUS_ANTIGO[t.status]) t.status = STATUS_ANTIGO[t.status]; if (!COL[t.status]) t.status = 'fazer'; });
}
function saveData() {
  localStorage.setItem('sc_topics', JSON.stringify(topics));
  localStorage.setItem('sc_pages', JSON.stringify(pages));
  localStorage.setItem('sc_tasks', JSON.stringify(tasks));
}
// botão Imprimir da barra do topo (o original do Luminary chamava uma função que não existia)
function printPage() { window.print(); }
function salvarAjustesLocal() { localStorage.setItem('sc_ajustes', JSON.stringify(ajustes)); }
function defaultTopics() {
  return [
    { id: 't_consorcio', name: 'Consórcio', icon: 'handshake', color: '#d4a646' },
    { id: 't_pessoal',   name: 'Pessoal',   icon: 'heart',     color: '#e26d8a' },
    { id: 't_digital',   name: 'Digital',   icon: 'laptop',    color: '#5b9bf0' },
  ];
}
function cerebroHTML(nome, sub) {
  return `<h2>Cérebro — ${nome}</h2><blockquote>${sub}. Aqui fica tudo o que ainda não virou tarefa.</blockquote>` +
    `<h3>Visão deste tópico</h3><ul><li>Onde quero chegar:</li><li>Por que isso importa:</li></ul>` +
    `<h3>Ideias soltas</h3><ul><li></li></ul>` +
    `<h3>Observações e aprendizados</h3><ul><li></li></ul>` +
    `<h3>Referências e links</h3><ul><li></li></ul>` +
    `<h3>Decisões tomadas</h3><ul><li></li></ul>`;
}
function defaultPages() {
  return [
    { id: 'p_c', topic: 't_consorcio', title: 'Cérebro Consórcio', icon: '🧠', content: cerebroHTML('Consórcio', 'Vendas, clientes, estratégias e ideias para o consórcio'), cover: capaURL('dark-foco'), created: today(), favorite: false },
    { id: 'p_p', topic: 't_pessoal',   title: 'Cérebro Pessoal',   icon: '🧠', content: cerebroHTML('Pessoal', 'Metas, saúde, finanças, estudos e vida'), cover: capaURL('dark-constancia'), created: today(), favorite: false },
    { id: 'p_d', topic: 't_digital',   title: 'Cérebro Digital',   icon: '🧠', content: cerebroHTML('Digital', 'Projetos online, ofertas, sites e ferramentas'), cover: capaURL('dark-obsessao'), created: today(), favorite: false },
  ];
}
function defaultTasks() {
  let n = 1;
  const t = (topic, name, status, priority, due, notes = '') => ({ id: Date.now() + n++, topic, name, status, priority, due, time: '', notes });
  // exemplos genéricos (o repositório é público): edite ou apague à vontade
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
  if (!list) return;
  list.innerHTML = '';
  const nHoje = tasks.filter(t => abertas(t) && t.due && t.due <= hojeISO()).length;
  const badge = document.getElementById('nav-hoje-badge');
  if (badge) { badge.textContent = nHoje || ''; badge.style.display = nHoje ? '' : 'none'; }
  const tag = document.getElementById('sb-tag');
  if (tag) tag.textContent = ajustes.tag || (ajustes.nome ? `de ${ajustes.nome}` : 'Foco · Constância');

  const grupos = [...topics, { id: null, name: 'Sem tópico', icon: 'folder', color: '#7b7468' }];
  grupos.forEach(tp => {
    const paginas = pages.filter(p => (p.topic || null) === tp.id && p.title.toLowerCase().includes(f));
    if (tp.id === null && !paginas.length) return;
    if (f && !paginas.length && !tp.name.toLowerCase().includes(f)) return;
    const nTar = tasks.filter(t => t.topic === tp.id && abertas(t)).length;
    const fechado = !!collapsedTopics[tp.id] && !f;
    const ativo = ['kanban', 'topico', 'embed'].includes(currentView) && currentTopic === tp.id && tp.id;
    const el = document.createElement('div');
    el.className = 'tp' + (fechado ? ' fechado' : '');
    el.innerHTML = `
      <div class="tp-row ${ativo ? 'active' : ''}">
        <span class="tp-caret">${ic('chevron-down')}</span>
        ${tileTopico(tp)}
        <span class="tp-name">${esc(tp.name)}</span>
        ${nTar ? `<span class="tp-count">${nTar}</span>` : ''}
        ${tp.id ? `<span class="tp-acts">
          <button data-a="nova" title="Nova página">${ic('file-plus')}</button>
          <button data-a="editar" title="Editar tópico">${ic('pencil')}</button>
        </span>` : ''}
      </div>
      <div class="tp-kids"></div>`;
    const row = el.querySelector('.tp-row');
    el.querySelector('.tp-caret').onclick = e => { e.stopPropagation(); collapsedTopics[tp.id] = !fechado; localStorage.setItem('sc_collapsed', JSON.stringify(collapsedTopics)); renderSidebar(filter); };
    row.onclick = e => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'nova') return createNewPage(tp.id);
      if (a === 'editar') return abrirTopico(tp.id);
      if (tp.id) { currentTopic = tp.id; openView('topico'); }
      else { collapsedTopics[tp.id] = !fechado; renderSidebar(filter); }
    };
    const kids = el.querySelector('.tp-kids');
    if (tp.id) {
      const painel = document.createElement('div');
      painel.className = 'page-item' + (currentView === 'topico' && currentTopic === tp.id ? ' active' : '');
      painel.innerHTML = `${ic('layout-dashboard')}<span class="page-name">Painel</span>`;
      painel.onclick = () => { currentTopic = tp.id; openView('topico'); };
      kids.appendChild(painel);
      const est = document.createElement('div');
      est.className = 'page-item' + (currentView === 'kanban' && currentTopic === tp.id ? ' active' : '');
      est.innerHTML = `${ic('square-kanban')}<span class="page-name">Esteira</span>`;
      est.onclick = () => { currentTopic = tp.id; openView('kanban'); };
      kids.appendChild(est);
      (tp.embeds || []).forEach(e => {
        const it = document.createElement('div');
        it.className = 'page-item'; it.dataset.emb = e.id;
        it.innerHTML = `${ic(e.tipo === 'html' ? 'panel-top' : 'globe')}<span class="page-name">${esc(e.nome)}</span>`;
        it.onclick = () => abrirEmbed(tp.id, e.id);
        kids.appendChild(it);
      });
    }
    paginas.forEach(p => {
      const div = document.createElement('div');
      div.className = 'page-item' + (p.id === currentPageId && currentView === 'editor' ? ' active' : '');
      div.innerHTML = `${ic(/c[ée]rebro/i.test(p.title) ? 'brain' : 'file-text')}
        <span class="page-name">${esc(p.title || 'Sem título')}</span>
        ${p.favorite ? ic('star') : ''}
        <span class="page-actions">
          <button data-a="dup" title="Duplicar">${ic('copy')}</button>
          <button data-a="del" title="Apagar">${ic('trash-2')}</button>
        </span>`;
      div.onclick = e => {
        const a = e.target.closest('[data-a]')?.dataset.a;
        if (a === 'dup') return duplicatePage(p.id);
        if (a === 'del') return deletePage(p.id);
        openPage(p.id);
      };
      kids.appendChild(div);
    });
    if (tp.id) {
      const add = document.createElement('div');
      add.className = 'page-item add';
      add.innerHTML = `${ic('plus')}<span class="page-name">Nova página</span>`;
      add.onclick = () => createNewPage(tp.id);
      kids.appendChild(add);
    }
    list.appendChild(el);
  });
  icones();
}
function filterPages(v) { renderSidebar(v); }
function toggleSidebar() { document.getElementById('sidebar').classList.toggle('collapsed'); }

// ── tópicos (janela própria, com ícone e cor) ──
function abrirTopico(id) {
  editandoTopico = id || null;
  const tp = topicoDe(id) || { name: '', icon: ICONES_TOPICO[(topics.length + 3) % ICONES_TOPICO.length], color: CORES_TOPICO[topics.length % CORES_TOPICO.length] };
  document.getElementById('topic-modal-title').textContent = id ? 'Editar tópico' : 'Novo tópico';
  document.getElementById('topic-name').value = tp.name;
  document.getElementById('topic-delete-btn').style.display = id ? '' : 'none';
  const gi = document.getElementById('topic-icons');
  gi.innerHTML = ICONES_TOPICO.map(n => `<button type="button" data-i="${n}" class="${n === tp.icon ? 'on' : ''}" title="${n}">${ic(n)}</button>`).join('');
  gi.onclick = e => { const b = e.target.closest('button'); if (!b) return; gi.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
  const gc = document.getElementById('topic-colors');
  gc.innerHTML = CORES_TOPICO.map(c => `<button type="button" data-c="${c}" style="--c:${c}" class="${c === tp.color ? 'on' : ''}"></button>`).join('');
  gc.onclick = e => { const b = e.target.closest('button'); if (!b) return; gc.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
  const sg = document.getElementById('topic-gconta');
  const contas = window.gContas?.() || [];
  sg.innerHTML = '<option value="">Conta principal</option>' + contas.map(c => `<option value="${esc(c.email)}">${esc(c.email)}</option>`).join('');
  sg.value = tp.gconta || '';
  sg.disabled = !contas.length;
  if (!contas.length) sg.innerHTML = '<option>Conecte uma conta em Ajustes</option>';
  showModal('topic-modal');
  icones();
  setTimeout(() => document.getElementById('topic-name').focus(), 80);
}
function salvarTopico() {
  const name = document.getElementById('topic-name').value.trim();
  if (!name) { showToast('Dê um nome ao tópico'); return; }
  const icon = document.querySelector('#topic-icons .on')?.dataset.i || 'folder';
  const color = document.querySelector('#topic-colors .on')?.dataset.c || CORES_TOPICO[0];
  const gconta = document.getElementById('topic-gconta').disabled ? undefined : (document.getElementById('topic-gconta').value || undefined);
  if (editandoTopico) {
    const tp = topicoDe(editandoTopico), mudou = tp.gconta !== gconta;
    Object.assign(tp, { name, icon, color }); if (gconta) tp.gconta = gconta; else delete tp.gconta;
    if (mudou) tasks.filter(t => t.topic === tp.id && t.due).forEach(t => window.gAoSalvarTarefa?.(t));
  }
  else {
    const t = { id: 't_' + Date.now(), name, icon, color, ...(gconta ? { gconta } : {}) };
    topics.push(t);
    pages.push({ id: 'p_' + Date.now(), topic: t.id, title: 'Cérebro ' + name, icon: '🧠', content: cerebroHTML(name, 'Ideias, observações e referências'), cover: capaURL(CAPAS[topics.length % CAPAS.length]), created: today(), favorite: false });
    currentTopic = t.id;
  }
  saveData(); closeModal('topic-modal');
  if (!editandoTopico) openView('kanban'); else rerender();
  showToast(editandoTopico ? 'Tópico atualizado' : 'Tópico criado');
}
function deleteTopic(id) {
  const t = topicoDe(id); if (!t) return;
  const nT = tasks.filter(x => x.topic === id).length, nP = pages.filter(x => x.topic === id).length;
  if (!confirm(`Apagar o tópico "${t.name}"?\n\nAs ${nT} tarefas e ${nP} páginas dele não são apagadas: vão para "Sem tópico".`)) return;
  topics = topics.filter(x => x.id !== id);
  tasks.forEach(x => { if (x.topic === id) x.topic = null; });
  pages.forEach(x => { if (x.topic === id) x.topic = null; });
  if (currentTopic === id) currentTopic = null;
  saveData(); closeModal('topic-modal'); rerender(); showToast('Tópico apagado');
}

// ── páginas ──
function preencherSelectTopicos(sel, valor) {
  sel.innerHTML = topics.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('') + '<option value="">Sem tópico</option>';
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
  const p = { id: 'p_' + Date.now(), topic, title, icon, content: getTemplate(tpl, title), cover: tpl === 'cerebro' ? capaURL(CAPAS[pages.length % CAPAS.length]) : null, created: today(), favorite: false };
  if (topic) collapsedTopics[topic] = false;
  pages.push(p); saveData();
  closeModal('new-page-modal');
  openPage(p.id);
  showToast('Página criada');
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
  if (currentPageId === id) openView('hoje'); else renderSidebar();
  showToast('Página apagada');
}
function duplicatePage(id) {
  const p = pages.find(x => x.id === id); if (!p) return;
  pages.push({ ...p, id: 'p_' + Date.now(), title: p.title + ' (cópia)', created: today() });
  saveData(); renderSidebar(); showToast('Página duplicada');
}
// capas: imagens locais (capas/*.jpg), dados e links viram <img>
function applyCoverToUI(cover) {
  const el = document.getElementById('page-cover');
  el.querySelector('img.cover-img')?.remove();
  if (!cover) { el.classList.remove('has-cover'); el.style.background = ''; return; }
  el.classList.add('has-cover');
  if (/^(data:|https?:|capas\/)/.test(cover)) {
    el.style.background = 'transparent';
    const img = document.createElement('img');
    img.className = 'cover-img'; img.src = cover;
    el.insertBefore(img, el.firstChild);
  } else el.style.background = cover;
}
const _initCoverTab = initCoverTabContent;
initCoverTabContent = function (tab) {
  if (tab !== 'motiv') return _initCoverTab(tab);
  const el = document.getElementById('cover-tab-content');
  const grade = l => '<div class="capas-grid">' + l.map(c => `<button style="background-image:url(${capaURL(c)})" onclick="setPageCover('${capaURL(c)}')" title="${c}"></button>`).join('') + '</div>';
  el.innerHTML = '<div class="capas-sub">Foco e disciplina</div>' + grade(CAPAS) + '<div class="capas-sub">Suaves</div>' + grade(CAPAS_SUAVES);
};

// ── visões ──
const ABAS = [
  { label: 'Painel', view: 'topico', icon: 'layout-dashboard', soTopico: true },
  { label: 'Hoje', view: 'hoje', icon: 'sun' },
  { label: 'Esteira', view: 'kanban', icon: 'square-kanban' },
  { label: 'Calendário', view: 'calendar', icon: 'calendar-days' },
  { label: 'Tabela', view: 'table', icon: 'table-2' },
];
function openView(type) {
  saveCurrentPage();
  currentView = type;
  document.getElementById('content').style.display = 'none';
  document.getElementById('view-panel').style.display = 'flex';
  const tp = topicoDe(currentTopic);
  if ((type === 'topico' || type === 'embed') && !tp) type = currentView = 'hoje';
  const nomes = { operacoes: 'Operações', chat: 'Chat de ideias', hoje: 'Hoje', kanban: tp ? tp.name : 'Esteira geral', table: 'Tabela', calendar: 'Calendário', topico: tp?.name, embed: tp?.name };
  const vt = document.getElementById('view-title');
  vt.innerHTML = (tp && type !== 'hoje' ? tileTopico(tp) : '') + esc(nomes[type] || type);
  vt.style.display = type === 'hoje' || type === 'chat' ? 'none' : '';
  document.getElementById('view-tabs').style.display = type === 'chat' || type === 'operacoes' ? 'none' : '';
  document.getElementById('view-panel').classList.toggle('modo-chat', type === 'chat');   // no Hoje, a saudação faz o papel de título
  document.getElementById('bc-current').textContent = (tp && type !== 'hoje' ? tp.name + ' › ' : '') + ({ kanban: tp ? 'Esteira' : nomes.kanban, topico: 'Painel', embed: '' }[type] ?? nomes[type]);
  const tabsEl = document.getElementById('view-tabs');
  tabsEl.innerHTML = ABAS.filter(t => !t.soTopico || tp).map(t => `<button class="view-tab ${t.view === type ? 'active' : ''}" data-v="${t.view}">${ic(t.icon)}${t.label}</button>`).join('') +
    `<select class="topic-filter"><option value="">Todos os tópicos</option>${topics.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select>`;
  tabsEl.querySelectorAll('.view-tab').forEach(b => b.onclick = () => openView(b.dataset.v));
  const filtro = tabsEl.querySelector('select');
  filtro.value = currentTopic || '';
  filtro.onchange = () => { currentTopic = filtro.value || null; openView(currentView); };

  if (type === 'kanban') renderKanban();
  else if (type === 'table') renderTable();
  else if (type === 'calendar') renderCalendar();
  else if (type === 'hoje') renderHoje();
  else if (type === 'topico') renderTopico();
  else if (type === 'chat') renderChat();
  else if (type === 'operacoes') renderOperacoes();
  document.querySelectorAll('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.view === type && !(type === 'kanban' && currentTopic)));
  renderSidebar();
  icones();
  fecharMenuNoCelular();
  document.getElementById('view-panel').scrollTop = 0;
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
  document.getElementById('bc-current').textContent = (tp ? tp.name + ' › ' : '') + (p.title || 'Sem título');
  document.getElementById('meta-created').textContent = p.created || today();
  document.getElementById('meta-modified').textContent = 'agora';
  document.getElementById('fav-btn').classList.toggle('favorited', !!p.favorite);
  if (historyStack[historyIndex] !== id) { historyStack.splice(historyIndex + 1); historyStack.push(id); historyIndex = historyStack.length - 1; }
  updateWordCount();
  renderSidebar();
  fecharMenuNoCelular();
}

// ── HOJE ──
function saudacao() {
  const h = new Date().getHours();
  const s = h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  return ajustes.nome ? `${s}, ${esc(ajustes.nome)}` : s;
}
function capaDoDia() {
  if (ajustes.capaHoje && CAPAS.includes(ajustes.capaHoje)) return ajustes.capaHoje;
  const dia = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 864e5);
  return CAPAS[dia % CAPAS.length];
}
function trocarCapaHoje() {
  const i = CAPAS.indexOf(capaDoDia());
  ajustes.capaHoje = CAPAS[(i + 1) % CAPAS.length];
  salvarAjustesLocal(); renderHoje();
}
function renderHoje() {
  const h = hojeISO(), sem = hojeISO(7);
  const vis = tarefasVisiveis();
  const ab = vis.filter(abertas);
  const atrasadas = ordenar(ab.filter(t => t.due && t.due < h));
  const doDia = ordenar(ab.filter(t => t.due === h));
  const urgSem = ordenar(ab.filter(t => !t.due && t.priority === 'urg'));
  const ordem = ordemDoDia([...atrasadas, ...doDia, ...urgSem]);
  const proximas = ordenar(ab.filter(t => t.due > h && t.due <= sem));
  const feitasHoje = vis.filter(t => t.status === 'finalizada' && t.doneAt === h).length;
  const totalDia = atrasadas.length + doDia.length + feitasHoje;
  const pct = totalDia ? feitasHoje / totalDia : 0;
  const emProc = vis.filter(t => t.status === 'processo').length;
  const dataLonga = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const C = 2 * Math.PI * 22;

  const linha = t => {
    const u = URG[t.priority] || URG.med;
    return `<div class="linha" data-id="${t.id}" style="--u:${u.cor}">
      <button class="check-btn" data-a="feito" title="Finalizar">${ic('check')}</button>
      <div class="linha-txt"><div class="linha-nome">${esc(t.name)}</div><div class="linha-meta">${chipsTarefa(t, { etapa: true })}</div></div>
      ${t.due ? botaoGoogle(t) : ''}
    </div>`;
  };
  const bloco = (titulo, icone, cor, itens, vazio) => `<div class="bloco" style="--bc:${cor}">
      <div class="bloco-h">${ic(icone)}${titulo}<span class="n">${itens.length}</span></div>
      ${itens.length ? itens.map(linha).join('') : `<div class="vazio">${ic('circle-check-big')}${vazio}</div>`}
    </div>`;

  const vc = document.getElementById('view-content');
  vc.innerHTML = `<div class="hoje">
    <div class="hoje-topo">
      <div><div class="hero-saud">${saudacao()}</div><div class="hero-data">${dataLonga}</div></div>
      <div class="hoje-resumo">${resumoDoDia(doDia.length, atrasadas.length, ordem.filter(t => t.priority === 'urg').length)}</div>
    </div>
    <div class="hero" style="background-image:url(${capaURL(capaDoDia())})">
      <button class="hero-trocar" onclick="trocarCapaHoje()">${ic('refresh-cw')}Trocar capa</button>
    </div>
    <div class="stats">
      <div class="stat">
        <svg class="ring" viewBox="0 0 54 54"><defs><linearGradient id="ouro" x1="0" x2="1"><stop offset="0" stop-color="#ecd08a"/><stop offset="1" stop-color="#b8862c"/></linearGradient></defs>
          <circle class="bg" cx="27" cy="27" r="22"/><circle class="fg" cx="27" cy="27" r="22" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}"/></svg>
        <div><div class="stat-n">${feitasHoje}/${totalDia}</div><div class="stat-l">concluídas hoje</div></div>
      </div>
      <div class="stat" style="--sc:#d4a646"><span class="stat-ic">${ic('target')}</span><div><div class="stat-n">${doDia.length}</div><div class="stat-l">para hoje</div></div></div>
      <div class="stat" style="--sc:#e5534b"><span class="stat-ic">${ic('alarm-clock')}</span><div><div class="stat-n">${atrasadas.length}</div><div class="stat-l">atrasadas</div></div></div>
      <div class="stat" style="--sc:#5b9bf0"><span class="stat-ic">${ic('zap')}</span><div><div class="stat-n">${emProc}</div><div class="stat-l">em processo</div></div></div>
    </div>
    <div class="hoje-cols">
      <div style="display:flex;flex-direction:column;gap:14px">
        <div class="bloco ordem" style="--bc:#e5534b">
          <div class="bloco-h">${ic('list-ordered')}Ordem do dia<span class="ordem-dica">urgentes primeiro</span><span class="n">${ordem.length}</span></div>
          ${ordem.length ? ordem.map((t, i) => linha(t).replace('<button class="check-btn"', `<span class="ordem-n">${i + 1}</span><button class="check-btn"`).replace('<div class="linha-meta">', `<div class="linha-meta">${t.due && t.due < h ? `<span class="chip atraso">${ic('alarm-clock')}atrasada desde ${dataBR(t.due)}</span>` : ''}${typeof bloqueadaPor === 'function' && bloqueadaPor(t).length ? `<span class="chip lock">${ic('hourglass')}esperando: ${esc(bloqueadaPor(t)[0].name)}</span>` : ''}`)).join('') : `<div class="vazio">${ic('circle-check-big')}Nada atrasado, nada para hoje e nenhuma urgente.</div>`}
        </div>
        ${bloco('Próximos 7 dias', 'calendar-range', '#5b9bf0', proximas, 'Semana livre por enquanto.')}
      </div>
      <div style="display:flex;flex-direction:column;gap:14px">
        ${window.blocoEmailsHoje?.() || ''}
        <div class="bloco" style="--bc:#4285f4" id="bloco-agenda">${blocoAgendaGoogle()}</div>
        <div class="bloco" style="--bc:#9c8cff">
          <div class="bloco-h">${ic('lightbulb')}Ideias recentes<span class="n">${vis.filter(t => t.status === 'ideia').length}</span></div>
          ${vis.filter(t => t.status === 'ideia').slice(-4).reverse().map(linha).join('') || `<div class="vazio">${ic('sparkles')}Sem ideias soltas.</div>`}
        </div>
      </div>
    </div>
  </div>`;
  vc.querySelectorAll('.linha').forEach(row => {
    const t = tasks.find(x => x.id === Number(row.dataset.id));
    row.onclick = e => {
      if (e.target.closest('a')) return;
      if (e.target.closest('[data-a=feito]')) { e.stopPropagation(); finalizar(t); return; }
      openTaskModal(t);
    };
  });
  icones();
}
// ordem do dia: urgência primeiro; no mesmo nível, a atrasada antes; o que espera outra tarefa vai para o fim
function ordemDoDia(lista) {
  const preso = t => typeof bloqueadaPor === 'function' && bloqueadaPor(t).length ? 1 : 0;
  return ordenar([...new Map(lista.map(t => [t.id, t])).values()]).sort((a, b) => preso(a) - preso(b));
}
function resumoDoDia(n, atr, urg = 0) {
  if (!n && !atr && !urg) return 'Dia limpo. Bom momento para adiantar algo da esteira.';
  const p = [];
  if (urg) p.push(`Comece pelas <b>${urg}</b> urgente${urg > 1 ? 's' : ''}`);
  if (n) p.push(`<b>${n}</b> tarefa${n > 1 ? 's' : ''} para hoje`);
  if (atr) p.push(`<b>${atr}</b> atrasada${atr > 1 ? 's' : ''}`);
  return p.join(' e ') + '. Uma de cada vez.';
}
function finalizar(t) {
  t.status = 'finalizada'; t.doneAt = hojeISO();
  saveData(); rerender(); showToast('Finalizada. Boa!');
  window.gAoSalvarTarefa?.(t);
}
function blocoAgendaGoogle() {
  const g = window.gEstado?.() || {};
  if (!g.conectado) return `<div class="bloco-h">${ic('calendar-check')}Agenda do Google</div>
    <div class="vazio" style="flex-direction:column;align-items:flex-start;gap:10px">Ligue sua conta para ver seus compromissos aqui e mandar tarefas direto para a agenda.
    <button class="btn btn-ghost" onclick="clicarGoogle()">${ic('link')}Conectar Google Agenda</button></div>`;
  const evs = g.eventosHoje || [];
  return `<div class="bloco-h">${ic('calendar-check')}Agenda de hoje<span class="n">${evs.length}</span></div>` +
    (evs.length ? evs.map(e => `<div class="evento" style="--ec:${e.cor || '#4285f4'}"><div class="evento-h">${e.hora || 'dia'}</div><div><div class="evento-t">${esc(e.titulo)}</div>${e.local ? `<div class="evento-s">${esc(e.local)}</div>` : ''}</div></div>`).join('')
      : `<div class="vazio">${ic('coffee')}Nenhum compromisso hoje.</div>`);
}
function botaoGoogle(t) {
  if (t.gcalId) return `<a class="g-btn ok" title="Já está no Google Agenda" href="${t.gcalLink || 'https://calendar.google.com'}" target="_blank" rel="noopener">${ic('calendar-check')}</a>`;
  return `<a class="g-btn" title="Pôr no Google Agenda" href="${googleAgendaUrl(t)}" target="_blank" rel="noopener" onclick="return window.gEnviarTarefa ? gEnviarTarefa(${t.id}, event) : true">${ic('calendar-plus')}</a>`;
}

// ── esteira ──
function renderKanban() {
  const board = document.createElement('div');
  board.className = 'kanban-board';
  const lista = tarefasVisiveis();
  COLUNAS.forEach(col => {
    const colTasks = ordenar(lista.filter(t => t.status === col.id));
    const colEl = document.createElement('div');
    colEl.className = 'kanban-col';
    colEl.dataset.col = col.id;
    colEl.style.setProperty('--cc', col.color);
    colEl.innerHTML = `
      <div class="kanban-col-hd">
        <span class="col-ic">${ic(col.icon)}</span>
        <span class="col-label">${col.label}</span>
        <span class="col-count">${colTasks.length}</span>
        <button class="col-add" title="Adicionar em ${col.label}">${ic('plus')}</button>
      </div>
      <div class="kanban-cards">${colTasks.length ? '' : '<div class="col-vazia">Arraste um cartão para cá</div>'}</div>`;
    const cardsEl = colEl.querySelector('.kanban-cards');
    colTasks.forEach(task => cardsEl.appendChild(makeKanbanCard(task)));
    colEl.querySelector('.col-add').onclick = () => openTaskModal(null, { status: col.id });
    const addBtn = document.createElement('button');
    addBtn.className = 'add-card';
    addBtn.innerHTML = `${ic('plus')} Adicionar tarefa`;
    addBtn.onclick = () => openTaskModal(null, { status: col.id });
    colEl.appendChild(addBtn);
    board.appendChild(colEl);
  });
  const vc = document.getElementById('view-content');
  vc.innerHTML = `<p class="hint">${ic('grip-vertical')}Arraste os cartões entre as etapas. Em cada coluna, os mais urgentes ficam no topo.</p>`;
  vc.appendChild(board);
  icones();
}
function makeKanbanCard(task) {
  const div = document.createElement('div');
  div.className = 'kanban-card';
  div.dataset.id = task.id;
  const u = URG[task.priority] || URG.med;
  div.style.setProperty('--u', u.cor);
  div.innerHTML = `
    <button class="card-del" title="Apagar">${ic('x')}</button>
    <div class="card-title">${esc(task.name)}</div>
    ${task.notes ? `<div class="card-notes">${esc(task.notes)}</div>` : ''}
    <div class="card-meta">${chipsTarefa(task)}${task.due ? botaoGoogle(task) : ''}</div>`;
  div.querySelector('.card-del').onclick = e => deleteTask(task.id, e);
  arrastavel(div, task, '.kanban-col', alvo => {
    if (task.status === alvo.dataset.col) return;
    task.status = alvo.dataset.col;
    if (task.status === 'finalizada') task.doneAt = hojeISO();
    saveData(); rerender();
    showToast('Movida para ' + COL[task.status].label);
    window.gAoSalvarTarefa?.(task);
  });
  return div;
}
function setupColDrop() {}

// Arraste próprio com mouse e dedo (o arraste nativo não funciona no celular).
function arrastavel(el, task, seletorAlvo, aoSoltar) {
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
        if (!liberado) { limpar(); return; }
        const r = el.getBoundingClientRect();
        fantasma = el.cloneNode(true);
        fantasma.classList.add('fantasma');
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
      if (arrastou) { el._arrastou = true; setTimeout(() => { el._arrastou = false; }, 0); if (destino) aoSoltar(destino); }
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
  if (!t || !confirm(`Apagar a tarefa "${t.name}"?${t.gcalId ? '\n\nO evento dela no Google Agenda também será apagado.' : ''}`)) return;
  tasks = tasks.filter(x => x.id !== id);
  saveData(); closeModal('task-modal'); rerender();
  showToast('Tarefa apagada');
  window.gAoApagarTarefa?.(t);
}

// ── janela de tarefa ──
function montarSeg(id, itens, valor, campo) {
  const el = document.getElementById(id);
  el.innerHTML = itens.map(i => `<button type="button" data-v="${i.id}" style="--sc:${i.color || i.cor}" class="${i.id === valor ? 'on' : ''}">${i.icon ? ic(i.icon) : '<span class="dot"></span>'}${i.label}</button>`).join('');
  document.getElementById(campo).value = valor;
  el.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    el.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    document.getElementById(campo).value = b.dataset.v;
  };
}
function openTaskModal(task, padrao = {}) {
  editingTaskId = task ? task.id : null;
  const t = task || { name: '', status: 'fazer', priority: 'med', due: '', time: '', notes: '', topic: currentTopic || topics[0]?.id || '', ...padrao };
  document.getElementById('task-modal-title').textContent = task ? 'Editar tarefa' : 'Nova tarefa';
  document.getElementById('task-name').value = t.name;
  preencherSelectTopicos(document.getElementById('task-topic'), t.topic ?? '');
  montarSeg('seg-status', COLUNAS, t.status, 'task-status');
  montarSeg('seg-priority', URGENCIAS, t.priority, 'task-priority');
  document.getElementById('task-due').value = t.due || '';
  document.getElementById('task-time').value = t.time || '';
  document.getElementById('task-notes').value = t.notes || '';
  montarDependencias(t);
  window.montarEsperaEmail?.(t);
  document.getElementById('task-delete-btn').style.display = task ? '' : 'none';
  document.getElementById('task-confirm-btn').textContent = task ? 'Salvar' : 'Adicionar tarefa';
  const gs = document.getElementById('task-gsync');
  const g = window.gEstado?.() || {};
  gs.innerHTML = task?.gcalId ? `${ic('calendar-check')}Sincronizada com o Google Agenda. <a href="${task.gcalLink || '#'}" target="_blank" rel="noopener">Abrir evento</a>`
    : g.conectado && g.auto ? `${ic('calendar-sync')}Se tiver data, vai para o Google Agenda ao salvar.`
    : task?.due ? `${ic('calendar-plus')}<a href="${googleAgendaUrl(task)}" target="_blank" rel="noopener">Pôr no Google Agenda</a>` : '';
  showModal('task-modal');
  icones();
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
    dependsOn: [...document.querySelectorAll('#task-deps input:checked')].map(i => Number(i.value)),
  };
  let t;
  if (editingTaskId) { t = tasks.find(x => x.id === editingTaskId); Object.assign(t, dados); }
  else { t = { id: Date.now(), ...dados }; tasks.push(t); }
  if (t.status === 'finalizada' && !t.doneAt) t.doneAt = hojeISO();
  window.lerEsperaEmail?.(t);
  saveData();
  closeModal('task-modal');
  showToast(editingTaskId ? 'Tarefa salva' : 'Tarefa adicionada');
  editingTaskId = null;
  rerender();
  window.gAoSalvarTarefa?.(t);
}

function montarDependencias(t) {
  const box = document.getElementById('task-deps');
  const cands = ordenar(tasks.filter(x => x.id !== t.id && x.status !== 'finalizada' && (!t.topic || x.topic === t.topic)));
  const sel = new Set(t.dependsOn || []);
  box.innerHTML = cands.length ? cands.map(x => `<label class="dep"><input type="checkbox" value="${x.id}" ${sel.has(x.id) ? 'checked' : ''}><span>${esc(x.name)}</span><em>${COL[x.status].label}</em></label>`).join('')
    : '<div class="dep-vazio">Nenhuma outra tarefa aberta neste tópico.</div>';
}

// link de modelo do Google Agenda (funciona sem conta ligada)
function googleAgendaUrl(t) {
  const d = (t.due || hojeISO()).replace(/-/g, '');
  let dates;
  if (t.time) {
    const [h, m] = t.time.split(':').map(Number);
    const fim = new Date(2000, 0, 1, h, m + 60);
    dates = `${d}T${String(h).padStart(2, '0')}${String(m).padStart(2, '0')}00/${d}T${String(fim.getHours()).padStart(2, '0')}${String(fim.getMinutes()).padStart(2, '0')}00`;
  } else {
    const prox = new Date((t.due || hojeISO()) + 'T12:00:00'); prox.setDate(prox.getDate() + 1);
    dates = `${d}/${prox.getFullYear()}${String(prox.getMonth() + 1).padStart(2, '0')}${String(prox.getDate()).padStart(2, '0')}`;
  }
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(t.name) + '&dates=' + dates +
    '&ctz=America/Sao_Paulo&details=' + encodeURIComponent(descricaoTarefa(t));
}
function descricaoTarefa(t) {
  const tp = topicoDe(t.topic);
  return `Urgência: ${URG[t.priority]?.label || ''}${tp ? ' · Tópico: ' + tp.name : ''}${t.notes ? '\n\n' + t.notes : ''}\n\n— Segundo Cérebro`;
}

// ── avisos do navegador ──
function avisarDoDia(forcar = false) {
  const h = hojeISO();
  const pend = ordenar(tasks.filter(t => abertas(t) && t.due && t.due <= h));
  atualizarTitulo();
  if (!('Notification' in window) || Notification.permission !== 'granted' || !pend.length) return;
  if (!forcar && localStorage.getItem('sc_avisado') === h) return;
  localStorage.setItem('sc_avisado', h);
  new Notification(`${pend.length} tarefa${pend.length > 1 ? 's' : ''} para hoje`, { body: pend.slice(0, 5).map(t => `• ${t.name}`).join('\n'), icon: 'favicon/android-chrome-192x192.png' });
}
function atualizarTitulo() {
  const n = tasks.filter(t => abertas(t) && t.due && t.due <= hojeISO()).length;
  document.title = (n ? `(${n}) ` : '') + 'Segundo Cérebro';
}

// ── tabela ──
function renderTable() {
  const linhas = ordenar(tarefasVisiveis()).map(t => {
    const tp = topicoDe(t.topic), u = URG[t.priority] || URG.med, c = COL[t.status];
    return `<tr data-id="${t.id}" style="cursor:pointer">
      <td>${esc(t.name)}</td>
      <td>${tp ? `<span class="chip tp-chip" style="--tc:${tp.color}">${ic(tp.icon)}${esc(tp.name)}</span>` : '—'}</td>
      <td><span class="chip" style="color:${c.color}">${ic(c.icon)}${c.label}</span></td>
      <td><span class="chip urg" style="--u:${u.cor}">${u.label}</span></td>
      <td>${t.due ? dataCurta(t.due) + (t.time ? ' · ' + t.time : '') : '—'}</td>
      <td style="color:var(--text3)">${esc(t.notes) || '—'}</td>
      <td><button class="row-delete-btn" data-del="${t.id}" title="Apagar">${ic('trash-2')}</button></td></tr>`;
  }).join('');
  const vc = document.getElementById('view-content');
  vc.innerHTML = `<div><table class="db-table"><thead><tr><th>Tarefa</th><th>Tópico</th><th>Etapa</th><th>Urgência</th><th>Data</th><th>Notas</th><th></th></tr></thead><tbody>${linhas}</tbody></table>
    <button class="add-row" onclick="openTaskModal(null)">${ic('plus')}Nova tarefa</button></div>`;
  vc.querySelectorAll('tbody tr').forEach(tr => tr.onclick = e => {
    const del = e.target.closest('[data-del]');
    if (del) return deleteTask(Number(del.dataset.del), e);
    openTaskModal(tasks.find(t => t.id === Number(tr.dataset.id)));
  });
  icones();
}

// ── calendário ──
function renderCalendar() {
  const year = calendarDate.getFullYear(), month = calendarDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrev = new Date(year, month, 0).getDate();
  const meses = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  const vc = document.getElementById('view-content');
  vc.innerHTML = `<div>
    <div class="cal-nav">
      <button class="cal-nav-btn" onclick="changeCalMonth(-1)" title="Mês anterior">${ic('chevron-left')}</button>
      <button class="cal-nav-btn" onclick="changeCalMonth(1)" title="Próximo mês">${ic('chevron-right')}</button>
      <h3>${meses[month]} <span style="color:var(--text3)">${year}</span></h3>
      <button class="cal-nav-btn" onclick="calendarDate=new Date();renderCalendar()">Hoje</button>
    </div>
    <p class="hint">${ic('mouse-pointer-click')}Clique num dia para criar uma tarefa. Arraste uma tarefa para trocar a data.</p>
    <div class="cal-grid"></div></div>`;
  const grid = vc.querySelector('.cal-grid');
  ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].forEach(d => grid.insertAdjacentHTML('beforeend', `<div class="cal-dn">${d}</div>`));
  const lista = tarefasVisiveis();
  const gevs = window.gEstado?.().eventosMes || {};
  let dayCount = 1, nextCount = 1;
  for (let i = 0; i < 42; i++) {
    let num, other = false;
    if (i < firstDay) { num = daysInPrev - firstDay + 1 + i; other = true; }
    else if (dayCount <= daysInMonth) num = dayCount++;
    else { num = nextCount++; other = true; }
    if (other && i >= 35) break;
    const cell = document.createElement('div');
    cell.className = 'cal-cell' + (other ? ' other' : '');
    cell.innerHTML = `<div class="cal-num">${num}</div>`;
    if (!other) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(num).padStart(2, '0')}`;
      cell.dataset.date = dateStr;
      if (dateStr === hojeISO()) cell.classList.add('today');
      ordenar(lista.filter(t => t.due === dateStr)).forEach(t => {
        const ev = document.createElement('div');
        ev.className = 'cal-ev' + (t.status === 'finalizada' ? ' done' : '');
        ev.style.setProperty('--u', (URG[t.priority] || URG.med).cor);
        ev.textContent = (t.time ? t.time + ' ' : '') + t.name;
        arrastavel(ev, t, '.cal-cell[data-date]', alvo => {
          if (t.due === alvo.dataset.date) return;
          t.due = alvo.dataset.date; saveData(); rerender();
          showToast('Data alterada para ' + dataCurta(t.due));
          window.gAoSalvarTarefa?.(t);
        });
        cell.appendChild(ev);
      });
      (gevs[dateStr] || []).forEach(e => cell.insertAdjacentHTML('beforeend', `<div class="cal-ev gev" style="border-left-color:${e.cor || '#4285f4'}" title="Google Agenda">${e.hora ? e.hora + ' ' : ''}${esc(e.titulo)}</div>`));
      cell.onclick = () => openTaskModal(null, { due: dateStr });
    }
    grid.appendChild(cell);
  }
  icones();
  window.gCarregarMes?.(year, month);
}

// ── ajustes ──
function abrirAjustes() {
  document.getElementById('aj-nome').value = ajustes.nome || '';
  document.getElementById('aj-tag').value = ajustes.tag || '';
  document.getElementById('aj-client').value = ajustes.clientId || '';
  document.getElementById('aj-autosync').checked = ajustes.autoSync !== false;
  document.getElementById('aj-checkin').checked = !!ajustes.checkin;
  document.getElementById('aj-checkin-hora').value = ajustes.checkinHora || '08:00';
  document.getElementById('aj-origem').textContent = location.origin;
  document.getElementById('aj-claude').value = ajustes.claudeKey || '';
  document.getElementById('aj-sobre').value = ajustes.sobreMim || '';
  const cs = document.getElementById('aj-c-status'); cs.textContent = ajustes.claudeKey ? 'Chave salva' : 'Sem chave'; cs.classList.toggle('on', !!ajustes.claudeKey);
  window.gAtualizarUI?.();
  showModal('settings-modal');
}
function salvarAjustes(conectar, novaConta) {
  ajustes.nome = document.getElementById('aj-nome').value.trim();
  ajustes.tag = document.getElementById('aj-tag').value.trim();
  ajustes.clientId = document.getElementById('aj-client').value.trim();
  ajustes.autoSync = document.getElementById('aj-autosync').checked;
  ajustes.claudeKey = document.getElementById('aj-claude').value.trim();
  ajustes.sobreMim = document.getElementById('aj-sobre').value.trim();
  const checkinAntes = JSON.stringify([ajustes.checkin, ajustes.checkinHora]);
  ajustes.checkin = document.getElementById('aj-checkin').checked;
  ajustes.checkinHora = document.getElementById('aj-checkin-hora').value || '08:00';
  salvarAjustesLocal();
  if (checkinAntes !== JSON.stringify([ajustes.checkin, ajustes.checkinHora])) window.gAplicarCheckin?.();
  if (novaConta) { window.gConectar?.(); return; }
  closeModal('settings-modal');
  renderSidebar();
  if (currentView === 'hoje') renderHoje();
  if (currentView === 'chat') renderChat();
  showToast('Ajustes salvos');
  if (conectar) window.gReconectarTodas?.();
}
function saveSettings() { salvarAjustes(false); }
function clicarGoogle() {
  const g = window.gEstado?.() || {};
  if (!ajustes.clientId || !g.contas?.length || g.contas.every(c => c.ativa)) return abrirAjustes();
  window.gReconectarTodas?.();
}

// ── backup ──
async function exportData() {
  const arquivos = await Promise.all((await ArqDB.todos().catch(() => [])).map(a => new Promise(ok => {
    const r = new FileReader(); r.onload = () => ok({ ...a, blob: undefined, dataURL: r.result }); r.readAsDataURL(a.blob);
  })));
  const aj = { ...ajustes }; delete aj.claudeKey;
  const db = { version: 4, exportedAt: new Date().toISOString(), appName: 'SegundoCerebro', topics, pages, tasks, ajustes: aj, arquivos, operacoes: ops };
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `segundo-cerebro-backup-${hojeISO()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Backup salvo');
}
function importData(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const db = JSON.parse(e.target.result);
      if (!db.pages || !db.tasks) { showToast('Arquivo de backup inválido'); return; }
      if (!confirm(`Importar ${db.pages.length} páginas e ${db.tasks.length} tarefas?\n\nIsso substitui tudo o que está aqui agora.`)) return;
      topics = db.topics || topics; pages = db.pages; tasks = db.tasks;
      (db.arquivos || []).forEach(a => fetch(a.dataURL).then(r => r.blob()).then(blob => { const c = { ...a, blob }; delete c.dataURL; ArqDB.salvar(c); }));
      if (db.operacoes) { ops = db.operacoes; salvarOps(); }
      if (db.ajustes) { ajustes = { ...ajustes, ...db.ajustes }; salvarAjustesLocal(); }
      saveData(); loadData(); currentTopic = null; openView('hoje');
      showToast('Backup restaurado');
    } catch { showToast('Não consegui ler o arquivo'); }
  };
  reader.readAsText(file);
  event.target.value = '';
}

// ── celular ──
function ehCelular() { return window.innerWidth < 760; }
function fecharMenuNoCelular() { if (ehCelular()) document.getElementById('sidebar')?.classList.add('collapsed'); }

// ── início ──
window.addEventListener('load', () => {
  if (ehCelular()) document.getElementById('sidebar').classList.add('collapsed');
  initCoverTabContent('motiv');
  openView('hoje');
  avisarDoDia();
  if ('Notification' in window && Notification.permission === 'default') {
    document.addEventListener('click', function pedir() { document.removeEventListener('click', pedir); Notification.requestPermission().then(() => avisarDoDia(true)); }, { once: true });
  }
  setInterval(() => { if (currentView === 'hoje') renderHoje(); avisarDoDia(); }, 30 * 60 * 1000);
});
