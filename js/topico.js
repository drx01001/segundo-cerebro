/* ═══════════════════════════════════════════════
   Painel do tópico: como pretendo desenvolver, destaques, ideias, o que fazer,
   arquivos (IndexedDB), páginas/links incorporados e exportação.
═══════════════════════════════════════════════ */
'use strict';

// ── arquivos no IndexedDB (ficam só neste navegador) ──
const ArqDB = (() => {
  let db;
  const abrir = () => db ? Promise.resolve(db) : new Promise((ok, erro) => {
    const r = indexedDB.open('segundo-cerebro', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('arquivos', { keyPath: 'id' });
    r.onsuccess = () => { db = r.result; ok(db); };
    r.onerror = () => erro(r.error);
  });
  const tx = (modo, fn) => abrir().then(d => new Promise((ok, erro) => {
    const t = d.transaction('arquivos', modo); const st = t.objectStore('arquivos');
    const r = fn(st); t.oncomplete = () => ok(r?.result); t.onerror = () => erro(t.error);
  }));
  return {
    salvar: a => tx('readwrite', st => st.put(a)),
    pegar: id => tx('readonly', st => st.get(id)),
    apagar: id => tx('readwrite', st => st.delete(id)),
    todos: () => tx('readonly', st => st.getAll()),
  };
})();

function tamanhoBonito(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
function iconeArquivo(tipo, nome) {
  if (/^image\//.test(tipo)) return 'image';
  if (/pdf/.test(tipo)) return 'file-text';
  if (/sheet|excel|csv/.test(tipo) || /\.(xlsx?|csv)$/i.test(nome)) return 'file-spreadsheet';
  if (/video/.test(tipo)) return 'file-video';
  if (/audio/.test(tipo)) return 'file-audio';
  if (/html/.test(tipo) || /\.html?$/i.test(nome)) return 'file-code';
  if (/zip|rar/.test(tipo)) return 'file-archive';
  return 'file';
}
async function enviarArquivos(topicId, lista) {
  for (const f of lista) {
    if (f.size > 50 * 1048576) { showToast(`${f.name}: maior que 50 MB`); continue; }
    await ArqDB.salvar({ id: 'f_' + Date.now() + Math.random().toString(36).slice(2, 6), topic: topicId, name: f.name, type: f.type || '', size: f.size, created: new Date().toISOString(), blob: f });
  }
  showToast(lista.length > 1 ? `${lista.length} arquivos guardados` : 'Arquivo guardado');
  if (currentView === 'topico') renderTopico();
}
async function abrirArquivo(id, baixar = false) {
  const a = await ArqDB.pegar(id); if (!a) return;
  const url = URL.createObjectURL(a.blob);
  if (baixar) { const l = document.createElement('a'); l.href = url; l.download = a.name; l.click(); }
  else window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
async function apagarArquivo(id) {
  const a = await ArqDB.pegar(id);
  if (!a || !confirm(`Apagar o arquivo "${a.name}"? Não tem como desfazer.`)) return;
  await ArqDB.apagar(id);
  topics.forEach(t => { t.embeds = (t.embeds || []).filter(e => e.fileId !== id); });
  saveData(); rerender(); showToast('Arquivo apagado');
}

// ── dependências entre tarefas ──
function bloqueadaPor(t) {
  return (t.dependsOn || []).map(id => tasks.find(x => x.id === id)).filter(x => x && x.status !== 'finalizada');
}

// ── painel do tópico ──
async function renderTopico() {
  const tp = topicoDe(currentTopic);
  const vc = document.getElementById('view-content');
  if (!tp) { openView('hoje'); return; }
  tp.destaques = tp.destaques || []; tp.embeds = tp.embeds || [];
  const minhas = tasks.filter(t => t.topic === tp.id);
  const ideias = ordenar(minhas.filter(t => t.status === 'ideia'));
  const fazer = ordenar(minhas.filter(t => t.status === 'fazer' || t.status === 'processo'));
  const feitas = minhas.filter(t => t.status === 'finalizada').length;
  const arquivos = (await ArqDB.todos().catch(() => [])).filter(a => a.topic === tp.id && !tp.embeds.some(e => e.fileId === a.id)).sort((a, b) => b.created.localeCompare(a.created));
  const pags = pages.filter(p => p.topic === tp.id);

  const linhaT = t => {
    const u = URG[t.priority] || URG.med, bl = bloqueadaPor(t);
    return `<div class="linha" data-id="${t.id}" style="--u:${u.cor}">
      <button class="check-btn" data-a="feito" title="Finalizar">${ic('check')}</button>
      <div class="linha-txt"><div class="linha-nome">${esc(t.name)}</div><div class="linha-meta">${chipsTarefa(t, { etapa: true, topico: false })}${bl.length ? `<span class="chip late">${ic('lock')}depende de: ${esc(bl.map(x => x.name).join(', '))}</span>` : ''}</div></div>
      ${t.due ? botaoGoogle(t) : ''}</div>`;
  };
  vc.innerHTML = `<div class="topico" style="--tc:${tp.color}">
    <div class="tp-acoes">
      <button class="btn btn-ghost" onclick="openTaskModal(null,{status:'ideia'})">${ic('lightbulb')}Nova ideia</button>
      <button class="btn btn-ghost" onclick="openTaskModal(null,{status:'fazer'})">${ic('flag')}Nova tarefa</button>
      <button class="btn btn-ghost" onclick="document.getElementById('tp-upload').click()">${ic('upload')}Enviar arquivo</button>
      <button class="btn btn-ghost" onclick="abrirIncorporar()">${ic('panel-top')}Incorporar</button>
      <span class="grow"></span>
      <div class="menu-wrap">
        <button class="btn btn-ghost" onclick="this.nextElementSibling.classList.toggle('open')">${ic('share')}Exportar${ic('chevron-down')}</button>
        <div class="menu-pop">
          <button onclick="exportarTopico('${tp.id}','md')">${ic('file-text')}Documento (Markdown)</button>
          <button onclick="exportarTopico('${tp.id}','csv')">${ic('file-spreadsheet')}Planilha de tarefas (CSV)</button>
          <button onclick="exportarTopico('${tp.id}','json')">${ic('braces')}Dados completos (JSON)</button>
        </div>
      </div>
      <input type="file" id="tp-upload" multiple style="display:none" onchange="enviarArquivos('${tp.id}', [...this.files]); this.value=''">
    </div>

    <div class="tp-grid">
      <div class="tp-col">
        <section class="bloco plano">
          <div class="bloco-h">${ic('compass')}Como pretendo desenvolver<span class="salvo" id="plano-salvo"></span></div>
          <div class="plano-txt" id="plano-txt" contenteditable="true" data-ph="Escreva a visão, a estratégia, o passo a passo… O que é sucesso aqui? Quais números importam?">${tp.plano || ''}</div>
        </section>
        <section class="bloco" style="--bc:#d4a646">
          <div class="bloco-h">${ic('flag')}O que precisa ser feito<span class="n">${fazer.length}</span></div>
          ${fazer.map(linhaT).join('') || `<div class="vazio">${ic('circle-check-big')}Nada pendente. Use "Nova tarefa".</div>`}
        </section>
        <section class="bloco" style="--bc:#9c8cff">
          <div class="bloco-h">${ic('lightbulb')}Ideias<span class="n">${ideias.length}</span></div>
          <div class="quick"><input id="quick-ideia" placeholder="Digite uma ideia e aperte Enter" /></div>
          ${ideias.map(linhaT).join('')}
        </section>
      </div>
      <div class="tp-col">
        <section class="bloco resumo-tp">
          <div class="mini-stats">
            <div><b>${fazer.length}</b><span>a fazer</span></div>
            <div><b>${ideias.length}</b><span>ideias</span></div>
            <div><b>${feitas}</b><span>finalizadas</span></div>
            <div><b>${arquivos.length}</b><span>arquivos</span></div>
          </div>
        </section>
        <section class="bloco" style="--bc:#e5534b">
          <div class="bloco-h">${ic('highlighter')}Destaques<button class="mini" onclick="novoDestaque()" title="Novo destaque">${ic('plus')}</button></div>
          ${tp.destaques.map((d, i) => `<div class="destaque" style="--dc:${d.cor}"><div class="destaque-txt" contenteditable="true" data-i="${i}">${esc(d.texto)}</div><button class="mini" data-del="${i}" title="Remover">${ic('x')}</button></div>`).join('') || `<div class="vazio">${ic('pin')}Fixe aqui o que não pode ser esquecido.</div>`}
        </section>
        <section class="bloco" style="--bc:#5b9bf0">
          <div class="bloco-h">${ic('panel-top')}Incorporados<button class="mini" onclick="abrirIncorporar()" title="Incorporar">${ic('plus')}</button></div>
          ${tp.embeds.map(e => `<div class="arq" onclick="abrirEmbed('${tp.id}','${e.id}')"><span class="arq-ic">${ic(e.tipo === 'html' ? 'file-code' : 'globe')}</span><div class="arq-txt"><b>${esc(e.nome)}</b><small>${e.tipo === 'html' ? 'arquivo do seu computador' : esc(e.url)}</small></div>${ic('chevron-right')}</div>`).join('') || `<div class="vazio">${ic('link')}Painéis e sites para abrir aqui dentro.</div>`}
        </section>
        <section class="bloco" style="--bc:#3fa37a">
          <div class="bloco-h">${ic('folder-open')}Arquivos<span class="n">${arquivos.length}</span></div>
          <div class="drop" id="drop">${ic('upload-cloud')}<span>Arraste arquivos para cá ou <a onclick="document.getElementById('tp-upload').click()">escolha</a></span><small>Ficam guardados só neste navegador.</small></div>
          ${arquivos.map(a => `<div class="arq"><span class="arq-ic">${ic(iconeArquivo(a.type, a.name))}</span><div class="arq-txt" onclick="abrirArquivo('${a.id}')"><b>${esc(a.name)}</b><small>${tamanhoBonito(a.size)} · ${new Date(a.created).toLocaleDateString('pt-BR')}</small></div>
            <button class="mini" title="Baixar" onclick="abrirArquivo('${a.id}', true)">${ic('download')}</button><button class="mini" title="Apagar" onclick="apagarArquivo('${a.id}')">${ic('trash-2')}</button></div>`).join('')}
        </section>
        <section class="bloco" style="--bc:#cfc6b4">
          <div class="bloco-h">${ic('brain')}Cérebro (páginas)<button class="mini" onclick="createNewPage('${tp.id}')" title="Nova página">${ic('plus')}</button></div>
          ${pags.map(p => `<div class="arq" onclick="openPage('${p.id}')"><span class="arq-ic">${ic('file-text')}</span><div class="arq-txt"><b>${esc(p.title)}</b><small>criada em ${esc(p.created || '')}</small></div>${ic('chevron-right')}</div>`).join('')}
        </section>
      </div>
    </div>
  </div>`;

  // interações
  const plano = document.getElementById('plano-txt');
  let tPlano;
  plano.addEventListener('input', () => {
    // guarda na hora: se a tela for redesenhada antes de salvar (ex.: novo destaque), o texto não some
    tp.plano = plano.innerHTML;
    clearTimeout(tPlano);
    document.getElementById('plano-salvo').textContent = 'salvando…';
    tPlano = setTimeout(() => { saveData(); const s = document.getElementById('plano-salvo'); if (s) s.textContent = 'salvo'; }, 600);
  });
  vc.querySelectorAll('.destaque-txt').forEach(el => el.addEventListener('blur', () => { tp.destaques[el.dataset.i].texto = el.textContent.trim(); saveData(); }));
  vc.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { tp.destaques.splice(+b.dataset.del, 1); saveData(); renderTopico(); });
  const q = document.getElementById('quick-ideia');
  q.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !q.value.trim()) return;
    tasks.push({ id: Date.now(), topic: tp.id, name: q.value.trim(), status: 'ideia', priority: 'med', due: '', time: '', notes: '' });
    saveData(); rerender(); setTimeout(() => document.getElementById('quick-ideia')?.focus(), 30);
  });
  vc.querySelectorAll('.linha').forEach(row => {
    const t = tasks.find(x => x.id === Number(row.dataset.id));
    row.onclick = e => {
      if (e.target.closest('a')) return;
      if (e.target.closest('[data-a=feito]')) { e.stopPropagation(); finalizar(t); return; }
      openTaskModal(t);
    };
  });
  const drop = document.getElementById('drop');
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('on'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('on'); }));
  drop.addEventListener('drop', e => { if (e.dataTransfer.files.length) enviarArquivos(tp.id, [...e.dataTransfer.files]); });
  document.addEventListener('click', e => { if (!e.target.closest('.menu-wrap')) document.querySelectorAll('.menu-pop.open').forEach(m => m.classList.remove('open')); }, { once: true });
  icones();
}
function novoDestaque() {
  const tp = topicoDe(currentTopic); if (!tp) return;
  const texto = prompt('O que você quer destacar?');
  if (!texto) return;
  const cores = ['#e5534b', '#d4a646', '#5b9bf0', '#3fa37a', '#9c8cff'];
  tp.destaques = tp.destaques || [];
  tp.destaques.unshift({ texto: texto.trim(), cor: cores[tp.destaques.length % cores.length] });
  saveData(); renderTopico();
}

// ── incorporados (páginas do seu computador ou sites) ──
function abrirIncorporar() {
  const tp = topicoDe(currentTopic); if (!tp) return;
  document.getElementById('emb-nome').value = '';
  document.getElementById('emb-url').value = '';
  document.getElementById('emb-arq').value = '';
  document.getElementById('emb-topic').textContent = tp.name;
  showModal('embed-modal');
  icones();
}
async function salvarIncorporado() {
  const tp = topicoDe(currentTopic); if (!tp) return;
  const nome = document.getElementById('emb-nome').value.trim();
  const url = document.getElementById('emb-url').value.trim();
  const arq = document.getElementById('emb-arq').files[0];
  if (!arq && !/^https?:\/\//.test(url)) { showToast('Escolha um arquivo .html ou cole um link que comece com https://'); return; }
  const e = { id: 'e_' + Date.now(), nome: nome || (arq ? arq.name.replace(/\.html?$/i, '') : new URL(url).hostname) };
  if (arq) {
    const fileId = 'f_' + Date.now();
    await ArqDB.salvar({ id: fileId, topic: tp.id, name: arq.name, type: 'text/html', size: arq.size, created: new Date().toISOString(), blob: arq });
    Object.assign(e, { tipo: 'html', fileId });
  } else Object.assign(e, { tipo: 'url', url });
  tp.embeds = tp.embeds || []; tp.embeds.push(e);
  collapsedTopics[tp.id] = false;
  saveData(); closeModal('embed-modal');
  abrirEmbed(tp.id, e.id);
  showToast('Incorporado em ' + tp.name);
}
let urlEmbedAtual = null;
async function abrirEmbed(topicId, embedId) {
  const tp = topicoDe(topicId); const e = (tp?.embeds || []).find(x => x.id === embedId);
  if (!e) return;
  currentTopic = topicId;
  openView('embed');
  document.getElementById('view-title').innerHTML = tileTopico(tp) + esc(e.nome);
  document.getElementById('bc-current').textContent = tp.name + ' › ' + e.nome;
  document.querySelectorAll('.page-item[data-emb]').forEach(x => x.classList.toggle('active', x.dataset.emb === embedId));
  if (urlEmbedAtual) { URL.revokeObjectURL(urlEmbedAtual); urlEmbedAtual = null; }
  let src = e.url;
  if (e.tipo === 'html') {
    const a = await ArqDB.pegar(e.fileId);
    if (!a) { document.getElementById('view-content').innerHTML = `<div class="vazio">${ic('circle-alert')}O arquivo deste painel não está neste navegador. Incorpore de novo.</div>`; icones(); return; }
    src = urlEmbedAtual = URL.createObjectURL(new Blob([a.blob], { type: 'text/html' }));
  }
  document.getElementById('view-content').innerHTML = `<div class="embed-wrap">
    <div class="embed-bar">${ic(e.tipo === 'html' ? 'file-code' : 'globe')}<span>${e.tipo === 'html' ? 'Arquivo guardado neste navegador' : esc(e.url)}</span><span class="grow"></span>
      ${e.tipo === 'url' ? `<a class="btn btn-ghost" href="${esc(e.url)}" target="_blank" rel="noopener">${ic('external-link')}Abrir em nova aba</a>` : `<button class="btn btn-ghost" onclick="window.open('${src}','_blank')">${ic('external-link')}Tela cheia</button>`}
      <button class="btn btn-danger" onclick="removerEmbed('${tp.id}','${e.id}')">${ic('trash-2')}Remover</button></div>
    <iframe class="embed-frame" src="${src}" ${e.tipo === 'url' ? 'sandbox="allow-scripts allow-forms allow-popups allow-same-origin allow-downloads"' : ''} referrerpolicy="no-referrer"></iframe>
    ${e.tipo === 'url' ? `<p class="hint">${ic('info')}Se a área ficar em branco, o site não permite ser aberto dentro de outro. Use "Abrir em nova aba".</p>` : ''}
  </div>`;
  icones();
}
async function removerEmbed(topicId, embedId) {
  const tp = topicoDe(topicId); const e = (tp?.embeds || []).find(x => x.id === embedId);
  if (!e || !confirm(`Remover "${e.nome}" deste tópico?`)) return;
  tp.embeds = tp.embeds.filter(x => x.id !== embedId);
  if (e.fileId) await ArqDB.apagar(e.fileId);
  saveData(); openView('topico');
}

// ── exportação ──
function baixarTexto(nome, conteudo, tipo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function htmlParaTexto(h) { const d = document.createElement('div'); d.innerHTML = (h || '').replace(/<\/(p|li|h[1-6]|div|blockquote)>/g, '\n').replace(/<br\s*\/?>/g, '\n'); return d.textContent.replace(/\n{3,}/g, '\n\n').trim(); }
function dadosTopico(id) {
  const tp = topicoDe(id);
  const ts = tasks.filter(t => t.topic === id).map(t => ({ ...t, etapa: COL[t.status]?.label, urgencia: URG[t.priority]?.label, depende_de: (t.dependsOn || []).map(x => tasks.find(y => y.id === x)?.name).filter(Boolean) }));
  return { topico: tp.name, exportadoEm: new Date().toISOString(), comoPretendoDesenvolver: htmlParaTexto(tp.plano), destaques: (tp.destaques || []).map(d => d.texto), tarefas: ts, paginas: pages.filter(p => p.topic === id).map(p => ({ titulo: p.title, texto: htmlParaTexto(p.content) })), incorporados: (tp.embeds || []).map(e => ({ nome: e.nome, tipo: e.tipo, url: e.url || null })) };
}
function exportarTopico(id, formato) {
  const d = dadosTopico(id), base = 'segundo-cerebro-' + d.topico.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').toLowerCase() + '-' + hojeISO();
  if (formato === 'json') return baixarTexto(base + '.json', JSON.stringify(d, null, 2), 'application/json');
  if (formato === 'csv') {
    const cab = ['Tarefa', 'Etapa', 'Urgência', 'Data', 'Horário', 'Depende de', 'Notas'];
    const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const linhas = d.tarefas.map(t => [t.name, t.etapa, t.urgencia, t.due, t.time, t.depende_de.join('; '), t.notes].map(q).join(';'));
    return baixarTexto(base + '.csv', '﻿' + [cab.map(q).join(';'), ...linhas].join('\n'), 'text/csv');
  }
  let md = `# ${d.topico}\n\n_Exportado em ${new Date().toLocaleString('pt-BR')}_\n\n`;
  if (d.comoPretendoDesenvolver) md += `## Como pretendo desenvolver\n\n${d.comoPretendoDesenvolver}\n\n`;
  if (d.destaques.length) md += `## Destaques\n\n${d.destaques.map(x => '- **' + x + '**').join('\n')}\n\n`;
  for (const c of COLUNAS) {
    const l = d.tarefas.filter(t => t.status === c.id);
    if (l.length) md += `## ${c.label}\n\n${l.map(t => `- [${t.status === 'finalizada' ? 'x' : ' '}] ${t.name} — ${t.urgencia}${t.due ? ', ' + dataBR(t.due) : ''}${t.depende_de.length ? ' (depende de: ' + t.depende_de.join(', ') + ')' : ''}${t.notes ? '\n  ' + t.notes : ''}`).join('\n')}\n\n`;
  }
  d.paginas.forEach(p => { md += `## ${p.titulo}\n\n${p.texto}\n\n`; });
  baixarTexto(base + '.md', md, 'text/markdown');
}
function exportarTudo() {
  baixarTexto('segundo-cerebro-tudo-' + hojeISO() + '.json', JSON.stringify(topics.map(t => dadosTopico(t.id)), null, 2), 'application/json');
}
// destacar texto no editor (marca-texto dourado)
function marcaTexto() { document.execCommand('hiliteColor', false, 'rgba(212,166,70,.38)'); }
