"""Gera index.html a partir do luminary.html original (MIT), com a camada do Segundo Cérebro.
Rodar de novo sempre que o luminary.html mudar: python montar.py"""
import re, pathlib, time
VERSAO = time.strftime('%Y%m%d%H%M')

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

# ═══ estrutura nova (identidade Ônix & Ouro) ═══
ICON = lambda n, c='': f'<i data-lucide="{n}" class="ic {c}"></i>'

s = re.sub(r'<aside id="sidebar">.*?</aside>', f'''<aside id="sidebar">
    <div class="sb-brand">
      <div class="sb-logo">{ICON('brain')}</div>
      <div class="sb-brand-txt">
        <div class="sb-name">Segundo Cérebro</div>
        <div class="sb-tag" id="sb-tag">Foco · Constância · Execução</div>
      </div>
      <button class="sb-icon-btn" onclick="toggleSidebar()" title="Recolher menu">{ICON('panel-left-close')}</button>
    </div>

    <label class="sb-search">
      {ICON('search')}
      <input type="text" id="search-input" placeholder="Buscar páginas" oninput="filterPages(this.value)" />
      <kbd>Ctrl K</kbd>
    </label>

    <div class="sb-scroll">
      <div class="sb-section">
        <div class="sb-label">Agora</div>
        <button class="nav-item" data-view="hoje" onclick="openView('hoje')">{ICON('sun')}<span>Hoje</span><span class="nav-badge" id="nav-hoje-badge"></span></button>
        <button class="nav-item" data-view="chat" onclick="openView('chat')">{ICON('message-square-text')}<span>Chat de ideias</span><span class="nav-ia">IA</span></button>
        <button class="nav-item" data-view="operacoes" onclick="currentTopic=null;openView('operacoes')">{ICON('chart-no-axes-combined')}<span>Operações</span></button>
        <button class="nav-item" data-view="kanban" onclick="currentTopic=null;openView('kanban')">{ICON('square-kanban')}<span>Esteira geral</span></button>
        <button class="nav-item" data-view="calendar" onclick="openView('calendar')">{ICON('calendar-days')}<span>Calendário</span></button>
        <button class="nav-item" data-view="table" onclick="openView('table')">{ICON('table-2')}<span>Tabela</span></button>
      </div>

      <div class="sb-section">
        <div class="sb-label">
          <span>Tópicos</span>
          <button class="sb-mini-btn" onclick="abrirTopico()" title="Novo tópico">{ICON('plus')}</button>
        </div>
        <div id="pages-list"></div>
      </div>
    </div>

    <div class="sb-bottom">
      <button class="sb-google" id="sb-google" onclick="clicarGoogle()">
        <span class="g-logo"><svg viewBox="0 0 48 48" width="16" height="16"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.9 6.2C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C1 16.6 0 20.2 0 24s1 7.4 2.7 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg></span>
        <span class="g-txt"><b id="g-titulo">Conectar Google Agenda</b><small id="g-sub">Tarefas viram eventos e lembretes</small></span>
        <span class="g-dot" id="g-dot"></span>
      </button>
      <div class="sb-tools">
        <button class="sb-tool" onclick="exportData()" title="Salvar backup">{ICON('download')}<span>Backup</span></button>
        <button class="sb-tool" onclick="triggerImport()" title="Restaurar backup">{ICON('upload')}<span>Restaurar</span></button>
        <button class="sb-tool" onclick="abrirAjustes()" title="Ajustes">{ICON('settings-2')}<span>Ajustes</span></button>
      </div>
      <input type="file" id="import-file" accept=".json,.lmn" style="display:none" onchange="importData(event)" />
    </div>
  </aside>
  <div id="sb-backdrop" onclick="toggleSidebar()"></div>''', s, count=1, flags=re.S)

s = re.sub(r'<header id="topbar">.*?</header>', f'''<header id="topbar">
      <div class="topbar-left">
        <button class="tb-icon" onclick="toggleSidebar()" title="Menu">{ICON('panel-left')}</button>
        <button class="tb-icon hide-sm" onclick="goBack()" title="Voltar">{ICON('chevron-left')}</button>
        <button class="tb-icon hide-sm" onclick="goForward()" title="Avançar">{ICON('chevron-right')}</button>
        <div class="breadcrumb">
          <span class="bc-root">Segundo Cérebro</span>
          {ICON('chevron-right', 'bc-sep')}
          <span id="bc-current">Hoje</span>
        </div>
      </div>
      <div class="topbar-right">
        <button class="tb-icon" id="fav-btn" onclick="toggleFavorite()" title="Favoritar página">{ICON('star')}</button>
        <button class="tb-icon hide-sm" onclick="printPage()" title="Imprimir">{ICON('printer')}</button>
        <button class="tb-icon hide-sm" id="shortcuts-toggle" onclick="toggleShortcuts()" title="Atalhos">{ICON('keyboard')}</button>
        <button class="btn-gold" onclick="openTaskModal(null)">{ICON('plus')}<span>Nova tarefa</span></button>
      </div>
    </header>''', s, count=1, flags=re.S)

# modal de tarefa com seletores visuais
s = re.sub(r'<!-- Task Modal -->.*?<!-- Share Modal -->', f'''<!-- Task Modal -->
  <div class="modal-overlay" id="task-modal">
    <div class="modal modal-task">
      <div class="modal-head">
        <div class="modal-title" id="task-modal-title">Nova tarefa</div>
        <button class="tb-icon" onclick="closeModal('task-modal')" title="Fechar">{ICON('x')}</button>
      </div>
      <input type="text" id="task-name" class="input-title" placeholder="O que precisa ser feito?" onkeydown="if(event.key==='Enter')confirmTask()" />
      <label>Etapa</label>
      <input type="hidden" id="task-status" />
      <div class="seg" id="seg-status"></div>
      <label>Urgência</label>
      <input type="hidden" id="task-priority" />
      <div class="seg" id="seg-priority"></div>
      <div class="modal-row three">
        <div><label>Tópico</label><select id="task-topic"></select></div>
        <div><label>Data</label><input type="date" id="task-due" /></div>
        <div><label>Horário</label><input type="time" id="task-time" /></div>
      </div>
      <label>Anotações</label>
      <textarea id="task-notes" placeholder="Detalhes, links, próximo passo…"></textarea>
      <details class="deps"><summary>{ICON('git-branch')}Depende de outra tarefa?</summary><div id="task-deps" class="deps-lista"></div></details>
      <details class="deps" id="task-email-box"><summary>{ICON('mail-search')}Aguardando um e-mail?</summary><div id="task-email"></div></details>
      <div class="gsync" id="task-gsync"></div>
      <div class="modal-footer">
        <button class="btn btn-danger" id="task-delete-btn" onclick="deleteTask(editingTaskId)">{ICON('trash-2')} Apagar</button>
        <span class="grow"></span>
        <button class="btn btn-ghost" onclick="closeModal('task-modal')">Cancelar</button>
        <button class="btn btn-primary" id="task-confirm-btn" onclick="confirmTask()">Adicionar</button>
      </div>
    </div>
  </div>

  <!-- Topic Modal -->
  <div class="modal-overlay" id="topic-modal">
    <div class="modal">
      <div class="modal-head">
        <div class="modal-title" id="topic-modal-title">Novo tópico</div>
        <button class="tb-icon" onclick="closeModal('topic-modal')" title="Fechar">{ICON('x')}</button>
      </div>
      <label>Nome</label>
      <input type="text" id="topic-name" placeholder="Ex.: Consórcio, Saúde, Estudos…" onkeydown="if(event.key==='Enter')salvarTopico()" />
      <label>Ícone</label>
      <div class="icon-grid" id="topic-icons"></div>
      <label>Cor</label>
      <div class="color-row" id="topic-colors"></div>
      <label>Conta Google deste tópico</label>
      <select id="topic-gconta"></select>
      <div class="modal-footer">
        <button class="btn btn-danger" id="topic-delete-btn" onclick="deleteTopic(editandoTopico)">{ICON('trash-2')} Apagar</button>
        <span class="grow"></span>
        <button class="btn btn-ghost" onclick="closeModal('topic-modal')">Cancelar</button>
        <button class="btn btn-primary" onclick="salvarTopico()">Salvar</button>
      </div>
    </div>
  </div>

  <!-- Embed Modal -->
  <div class="modal-overlay" id="embed-modal">
    <div class="modal">
      <div class="modal-head">
        <div class="modal-title">Incorporar em <span id="emb-topic"></span></div>
        <button class="tb-icon" onclick="closeModal('embed-modal')" title="Fechar">{ICON('x')}</button>
      </div>
      <p class="modal-desc">Um painel ou site que abre aqui dentro, no menu do tópico.</p>
      <label>Nome</label>
      <input type="text" id="emb-nome" placeholder="Ex.: Painel de perfis" />
      <label>Arquivo .html do seu computador</label>
      <input type="file" id="emb-arq" accept=".html,.htm,text/html" class="file-in" />
      <p class="modal-desc">Fica guardado só neste navegador e não vai para a internet. Use para painéis com dados sensíveis.</p>
      <label>ou um link (https://…)</label>
      <input type="text" id="emb-url" placeholder="https://…" />
      <div class="modal-footer">
        <span class="grow"></span>
        <button class="btn btn-ghost" onclick="closeModal('embed-modal')">Cancelar</button>
        <button class="btn btn-primary" onclick="salvarIncorporado()">Incorporar</button>
      </div>
    </div>
  </div>

  <!-- Share Modal -->''', s, count=1, flags=re.S)

# ajustes: nome, capa do Hoje e Google
s = re.sub(r'<!-- Settings Modal -->.*?(?=\n\s*<script>)', f'''<!-- Settings Modal -->
  <div class="modal-overlay" id="settings-modal">
    <div class="modal modal-wide">
      <div class="modal-head">
        <div class="modal-title">Ajustes</div>
        <button class="tb-icon" onclick="closeModal('settings-modal')" title="Fechar">{ICON('x')}</button>
      </div>
      <label>Como você quer ser chamado?</label>
      <input type="text" id="aj-nome" placeholder="Seu nome ou apelido" />
      <label>Frase do menu</label>
      <input type="text" id="aj-tag" placeholder="Foco · Constância · Execução" />
      <div class="aj-google">
        <div class="aj-google-head"><span class="g-logo claude">{ICON('brain')}</span><b>Chat de ideias (Claude)</b><span class="pill" id="aj-c-status">Sem chave</span></div>
        <p>O chat usa a API oficial do Claude. Crie uma chave em <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener">console.anthropic.com</a> (cobrança à parte do seu plano; ponha um limite de gasto lá). A chave fica só neste navegador e não vai para o backup.</p>
        <label>Chave da API do Claude</label>
        <input type="password" id="aj-claude" placeholder="sk-ant-…" autocomplete="off" spellcheck="false" />
        <label>Sobre você (o chat lê isto para te conhecer)</label>
        <textarea id="aj-sobre" placeholder="Quem você é, seus negócios, metas, números importantes, como prefere que falem com você…"></textarea>
      </div>
      <div class="aj-google">
        <div class="aj-google-head"><span class="g-logo">G</span><b>Google Agenda</b><span class="pill" id="aj-g-status">Desconectado</span></div>
        <p>Com a conta ligada, toda tarefa com data vira evento na sua agenda (com o lembrete do celular), e seus compromissos aparecem no Hoje e no Calendário.</p>
        <label>ID do cliente OAuth do Google</label>
        <input type="text" id="aj-client" placeholder="xxxxxxxx.apps.googleusercontent.com" spellcheck="false" />
        <label class="check"><input type="checkbox" id="aj-autosync" checked /> Enviar automaticamente as tarefas com data para a agenda</label>
        <label>Contas conectadas</label>
        <div id="aj-contas" class="contas"></div>
        <button class="btn btn-ghost add-conta" onclick="salvarAjustes(false, true)">{ICON('user-plus')}Adicionar conta Google</button>
        <p class="modal-desc">Cada tópico pode usar uma conta diferente (escolha em "Editar tópico"). Os que não escolherem usam a conta principal.</p>
        <label>Cobrança diária</label>
        <label class="check"><input type="checkbox" id="aj-checkin" /> Criar um lembrete diário "Check-in do Segundo Cérebro" na conta principal às <input type="time" id="aj-checkin-hora" class="hora-in" value="08:00" /></label>
        <details class="guia"><summary>Como conseguir o ID (uma vez só, uns 5 minutos)</summary>
          <ol>
            <li>Entre em <b>console.cloud.google.com</b> com sua conta Google e crie um projeto (ex.: “Segundo Cérebro”).</li>
            <li>Em <b>APIs e serviços → Biblioteca</b>, ative a <b>Google Calendar API</b> e a <b>Gmail API</b> (o Gmail é só leitura, para avisar quando chega um e-mail que uma tarefa espera).</li>
            <li>Em <b>Tela de consentimento OAuth</b>, escolha <b>Externo</b>, preencha nome e e-mail e, em <b>Usuários de teste</b>, adicione o seu e-mail.</li>
            <li>Em <b>Credenciais → Criar credenciais → ID do cliente OAuth</b>, tipo <b>Aplicativo da Web</b>. Em <b>Origens JavaScript autorizadas</b>, adicione <code id="aj-origem"></code>.</li>
            <li>Copie o <b>ID do cliente</b> e cole aqui. Pronto: clique em Conectar.</li>
          </ol>
        </details>

      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" onclick="exportarTudo()">{ICON('share')}Exportar tudo</button>
        <span class="grow"></span>
        <button class="btn btn-ghost" onclick="closeModal('settings-modal')">Cancelar</button>
        <button class="btn btn-primary" onclick="salvarAjustes(false)">Salvar</button>
      </div>
    </div>
  </div>
''', s, count=1, flags=re.S)

troca('<link rel="preconnect" href="https://fonts.googleapis.com" />', '''<link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;1,9..144,400&display=swap" rel="stylesheet" />''')

troca('<button class="ft-btn" onclick="cycleColor()"><i class="fa fa-palette"></i></button>', '<button class="ft-btn" onclick="cycleColor()"><i class="fa fa-palette"></i></button>\n    <button class="ft-btn" onclick="marcaTexto()" title="Destacar"><i class="fa fa-highlighter"></i></button>')

# capas motivacionais como primeira aba do seletor
troca('''<button class="cover-tab active" onclick="switchCoverTab('gradients', this)">Degradês</button>''',
      '''<button class="cover-tab active" onclick="switchCoverTab('motiv', this)">Motivacionais</button>
        <button class="cover-tab" onclick="switchCoverTab('gradients', this)">Degradês</button>''')

# estilo e script próprios
troca('</body>', f'''<link rel="stylesheet" href="css/tema.css?v={VERSAO}" />
<link rel="stylesheet" href="css/topico.css?v={VERSAO}" />
<link rel="stylesheet" href="css/chat.css?v={VERSAO}" />
<link rel="stylesheet" href="css/operacoes.css?v={VERSAO}" />
<script src="https://unpkg.com/lucide@0.469.0/dist/umd/lucide.min.js"></script>
<script src="https://accounts.google.com/gsi/client" async defer></script>
<script src="js/cerebro.js?v={VERSAO}"></script>
<script src="js/topico.js?v={VERSAO}"></script>
<script src="js/operacoes.js?v={VERSAO}"></script>
<script src="js/email.js?v={VERSAO}"></script>
<script src="js/chat.js?v={VERSAO}"></script>
<script src="js/google.js?v={VERSAO}"></script>
</body>''')

(base / 'index.html').write_text(s, encoding='utf-8')
print('index.html gerado,', len(s), 'caracteres')
