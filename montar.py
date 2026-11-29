"""Gera index.html a partir do luminary.html original (MIT), com a camada do Segundo Cérebro.
Rodar de novo sempre que o luminary.html mudar: python montar.py"""
import re, pathlib

base = pathlib.Path(__file__).parent
s = (base / 'luminary.html').read_text(encoding='utf-8')

def troca(velho, novo, obrigatorio=True):
    global s
    if velho not in s:
        if obrigatorio:
            raise SystemExit('não achei: ' + velho[:70])
        return
    s = s.replace(velho, novo)

# cabeçalho
troca('<title>Luminary ✦ Your Personal Workspace</title>', '''<title>Segundo Cérebro</title>
  <link rel="icon" type="image/svg+xml" href="favicon/favicon.svg" />
  <link rel="icon" type="image/png" sizes="32x32" href="favicon/favicon-32x32.png" />
  <link rel="apple-touch-icon" href="favicon/apple-touch-icon.png" />
  <link rel="manifest" href="favicon/site.webmanifest" />
  <meta name="theme-color" content="#0f0f12" />
  <meta name="apple-mobile-web-app-capable" content="yes" />''')
troca('<html lang="en">', '<html lang="pt-BR">', False)

# barra lateral: navegação e tópicos
s = re.sub(r'<nav class="sidebar-nav">.*?</nav>\s*<div class="sidebar-pages">\s*<div class="nav-label">.*?</div>',
'''<nav class="sidebar-nav">
      <div class="nav-label">Organização</div>
      <div class="nav-item" data-view="hoje" onclick="openView('hoje')"><i class="fa fa-sun"></i><span>Hoje</span><span class="nav-badge" id="nav-hoje-badge"></span></div>
      <div class="nav-item" data-view="kanban" onclick="currentTopic=null;openView('kanban')"><i class="fa fa-columns"></i><span>Esteira (tudo)</span></div>
      <div class="nav-item" data-view="calendar" onclick="openView('calendar')"><i class="fa fa-calendar-alt"></i><span>Calendário</span></div>
      <div class="nav-item" data-view="table" onclick="openView('table')"><i class="fa fa-table"></i><span>Tabela</span></div>
    </nav>

    <div class="sidebar-pages">
      <div class="nav-label">
        Tópicos
        <button class="inline-btn" onclick="addTopic()" title="Novo tópico"><i class="fa fa-plus"></i></button>
      </div>''', s, count=1, flags=re.S)

# modal de tarefa
s = re.sub(r'<!-- Task Modal -->.*?<!-- Share Modal -->', '''<!-- Task Modal -->
  <div class="modal-overlay" id="task-modal">
    <div class="modal">
      <div class="modal-title" id="task-modal-title">✅ Nova tarefa</div>
      <label>O que precisa ser feito?</label>
      <input type="text" id="task-name" placeholder="Ex.: ligar para o cliente" onkeydown="if(event.key==='Enter')confirmTask()" />
      <div class="modal-row">
        <div><label>Tópico</label><select id="task-topic"></select></div>
        <div><label>Etapa</label>
          <select id="task-status">
            <option value="ideia">💡 Ideias</option>
            <option value="fazer">📌 Falta fazer</option>
            <option value="processo">⚙️ Em processo</option>
            <option value="pausada">⏸️ Pausadas</option>
            <option value="finalizada">✅ Finalizadas</option>
          </select></div>
      </div>
      <label>Urgência</label>
      <select id="task-priority">
        <option value="urg">🔴 Urgente</option>
        <option value="high">🟠 Alta</option>
        <option value="med">🟡 Média</option>
        <option value="low">🟢 Baixa</option>
      </select>
      <div class="modal-row">
        <div><label>Data</label><input type="date" id="task-due" /></div>
        <div><label>Horário (opcional)</label><input type="time" id="task-time" /></div>
      </div>
      <label>Anotações</label>
      <textarea id="task-notes" placeholder="Detalhes, links, próximo passo…"></textarea>
      <div class="modal-footer">
        <button class="btn btn-ghost" id="task-delete-btn" style="margin-right:auto;color:var(--red)" onclick="deleteTask(editingTaskId)"><i class="fa fa-trash"></i> Apagar</button>
        <a class="btn btn-ghost" id="task-gcal-btn" target="_blank" rel="noopener">📅 Pôr no Google Agenda</a>
        <button class="btn btn-ghost" onclick="closeModal('task-modal')">Cancelar</button>
        <button class="btn btn-primary" id="task-confirm-btn" onclick="confirmTask()">Adicionar</button>
      </div>
    </div>
  </div>

  <!-- Share Modal -->''', s, count=1, flags=re.S)

# modal de nova página
troca('<div class="modal-title">✦ New Page</div>', '<div class="modal-title">✦ Nova página</div>')
troca('''      <label>Title</label>
      <input type="text" id="np-title" placeholder="Page title…" />
      <label>Icon</label>
      <input type="text" id="np-icon" placeholder="📝 Emoji icon" />
      <label>Template</label>''', '''      <label>Título</label>
      <input type="text" id="np-title" placeholder="Título da página…" />
      <label>Tópico</label>
      <select id="np-topic"></select>
      <label>Ícone</label>
      <input type="text" id="np-icon" placeholder="📝 Emoji" />
      <label>Modelo</label>''')
troca('<option value="blank">Blank</option>', '<option value="blank">Em branco</option>\n        <option value="cerebro">🧠 Cérebro (ideias, observações, links)</option>')
for a, b in [('Meeting Notes', 'Reunião'), ('To-do List', 'Lista de tarefas'), ('Daily Journal</option>', 'Diário</option>'),
             ('Project Plan', 'Plano de projeto'), ('Brain Dump', 'Despejo de ideias')]:
    troca(a, b, False)
troca('''<button class="btn btn-ghost" onclick="closeModal('new-page-modal')">Cancel</button>
        <button class="btn btn-primary" onclick="confirmNewPage()">Create</button>''', '''<button class="btn btn-ghost" onclick="closeModal('new-page-modal')">Cancelar</button>
        <button class="btn btn-primary" onclick="confirmNewPage()">Criar</button>''')

# traduções gerais da interface
for a, b in [
    ('<div class="ws-name">Luminary</div>', '<div class="ws-name">Segundo Cérebro</div>'),
    ('<div class="ws-badge">Unlimited</div>', '<div class="ws-badge">Organização pessoal</div>'),
    ('placeholder="Search  (Ctrl+K)"', 'placeholder="Buscar páginas  (Ctrl+K)"'),
    ('<i class="fa fa-file-import"></i> Import Backup', '<i class="fa fa-file-import"></i> Restaurar backup'),
    ('accept=".lmn"', 'accept=".json,.lmn"'),
    ('<span class="bc-root">Luminary</span>', '<span class="bc-root">Segundo Cérebro</span>'),
    ('<span id="bc-current">Home</span>', '<span id="bc-current">Hoje</span>'),
    ('<i class="fa fa-download"></i> Export', '<i class="fa fa-download"></i> Backup'),
    ('<i class="fa fa-print"></i> Print / PDF', '<i class="fa fa-print"></i> Imprimir'),
    ('<i class="fa fa-image"></i> Change Cover', '<i class="fa fa-image"></i> Trocar capa'),
    ('<i class="fa fa-times"></i> Remove</button>', '<i class="fa fa-times"></i> Remover</button>'),
    ('<i class="fa fa-image"></i> Add Cover', '<i class="fa fa-image"></i> Capa'),
    ('''<button class="ghost-btn" onclick="showModal('task-modal')"><i class="fa fa-plus"></i> Add Property</button>''',
     '''<button class="ghost-btn" onclick="openTaskModal(null,{topic:pages.find(p=>p.id===currentPageId)?.topic})"><i class="fa fa-plus"></i> Nova tarefa</button>'''),
    ('placeholder="Untitled"', 'placeholder="Sem título"'),
    ('<span id="meta-modified">just now</span>', '<span id="meta-modified">agora</span>'),
    ('</span> words</div>', '</span> palavras</div>'),
    ('''data-placeholder="Type '/' for commands, or just start writing…"''', '''data-placeholder="Digite '/' para inserir blocos, ou comece a escrever…"'''),
    ('<h2 id="view-title">Board</h2>', '<h2 id="view-title">Hoje</h2>'),
    ('''<button class="tb-action" onclick="showModal('task-modal')"><i class="fa fa-plus"></i> Add Task</button>''',
     '''<button class="tb-action" onclick="openTaskModal(null)"><i class="fa fa-plus"></i> Nova tarefa</button>'''),
    ('<span id="save-status">Saved</span>', '<span id="save-status">Salvo</span>'),
    ('<span id="toast-msg">Saved</span>', '<span id="toast-msg">Salvo</span>'),
    ('<i class="fa fa-lock"></i> Local & Encrypted', '<i class="fa fa-lock"></i> Fica só neste navegador'),
    ('<span id="read-time">0 min read</span>', '<span id="read-time">0 min de leitura</span>'),
    ('<div class="ep-title">Choose Icon</div>', '<div class="ep-title">Escolha o ícone</div>'),
    ('<i class="fa fa-image"></i> Page Cover', '<i class="fa fa-image"></i> Capa da página'),
    (">Gradients</button>", ">Degradês</button>"), (">Colors</button>", ">Cores</button>"),
    (">Upload Image</button>", ">Enviar imagem</button>"), (">Image URL</button>", ">Link da imagem</button>"),
    ('''<button class="btn btn-ghost" onclick="closeModal('cover-picker')">Cancel</button>''', '''<button class="btn btn-ghost" onclick="closeModal('cover-picker')">Cancelar</button>'''),
    ('<i class="fa fa-keyboard"></i> Shortcuts</span>', '<i class="fa fa-keyboard"></i> Atalhos</span>'),
    ('<span>Save page</span>', '<span>Salvar página</span>'), ('<span>Search</span>', '<span>Buscar</span>'),
    ('<span>New page</span>', '<span>Nova página</span>'), ('<span>Export backup</span>', '<span>Salvar backup</span>'),
    ('<span>Toggle sidebar</span>', '<span>Mostrar/ocultar barra</span>'), ('<span>Command menu</span>', '<span>Menu de blocos</span>'),
    ('<span>Bold</span>', '<span>Negrito</span>'), ('<span>Italic</span>', '<span>Itálico</span>'), ('<span>Close panels</span>', '<span>Fechar painéis</span>'),
    ('<div class="modal-title">⚙️ Settings</div>', '<div class="modal-title">⚙️ Ajustes</div>'),
    ('<label>Workspace Name</label>', '<label>Nome</label>'), ('value="My Luminary"', 'value="Segundo Cérebro"'),
    ('<label>Editor Font</label>', '<label>Fonte do editor</label>'), ('<label>Editor Width</label>', '<label>Largura do editor</label>'),
    ('>Centered</option>', '>Centralizado</option>'), ('>Full Width</option>', '>Largura total</option>'),
    ('''<button class="btn btn-ghost" onclick="closeModal('settings-modal')">Cancel</button>
        <button class="btn btn-primary" onclick="saveSettings()">Save</button>''', '''<button class="btn btn-ghost" onclick="closeModal('settings-modal')">Cancelar</button>
        <button class="btn btn-primary" onclick="saveSettings()">Salvar</button>'''),
]:
    troca(a, b, False)

# textos que o script original mostra
for a, b in [("'Saved ✓'", "'Salvo ✓'"), ("'Saved'", "'Salvo'"), ("'Saving…'", "'Salvando…'"), ("'Settings saved ✓'", "'Ajustes salvos ✓'"),
             ("'Page favorited ⭐'", "'Favoritada ⭐'"), ("'Removed from favorites'", "'Tirada dos favoritos'"),
             ("'Cover updated 🖼'", "'Capa atualizada 🖼'"), ("'Cover removed'", "'Capa removida'"),
             ("prompt('Enter URL:')", "prompt('Link (URL):')"), (" min read'", " min de leitura'")]:
    troca(a, b, False)

# estilo e script próprios
troca('</body>', '''<link rel="stylesheet" href="css/cerebro.css" />
<script src="js/cerebro.js"></script>
</body>''')

(base / 'index.html').write_text(s, encoding='utf-8')
print('index.html gerado,', len(s), 'caracteres')
