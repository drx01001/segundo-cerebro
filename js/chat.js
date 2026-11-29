/* ═══════════════════════════════════════════════
   Chat de ideias com o Claude (API oficial da Anthropic, SDK TypeScript/JS
   carregada do esm.sh). Roda no navegador: as ferramentas mexem nos dados
   do próprio Segundo Cérebro (localStorage). A chave fica só neste navegador.
═══════════════════════════════════════════════ */
'use strict';

const CHAT_MODELO = 'claude-opus-5-5';
let conversas = JSON.parse(localStorage.getItem('sc_conversas') || '[]');   // [{id, titulo, criada, msgs:[MessageParam], vis:[{papel,texto,acoes,pens}] }]
let conversaAtual = localStorage.getItem('sc_conversa_atual') || null;
let enviando = false;
let _Anthropic = null;

function salvarConversas() {
  try { localStorage.setItem('sc_conversas', JSON.stringify(conversas)); localStorage.setItem('sc_conversa_atual', conversaAtual || ''); }
  catch { showToast('Memória do navegador cheia: apague conversas antigas'); }
}
function conversa() { return conversas.find(c => c.id === conversaAtual); }
function novaConversa(titulo) {
  const c = { id: 'c_' + Date.now(), titulo: titulo || 'Nova conversa', criada: new Date().toISOString(), msgs: [], vis: [] };
  conversas.unshift(c); conversaAtual = c.id; salvarConversas();
  return c;
}

// ── markdown simples e seguro (o texto é escapado antes) ──
function md(txt) {
  const linhas = esc(txt || '').split('\n');
  let html = '', lista = null;
  const inline = s => s
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/(^|\s)(https?:\/\/[^\s<]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
  const fechar = () => { if (lista) { html += `</${lista}>`; lista = null; } };
  for (const l of linhas) {
    let m;
    if ((m = l.match(/^(#{1,3})\s+(.*)/))) { fechar(); const n = Math.min(m[1].length + 1, 4); html += `<h${n}>${inline(m[2])}</h${n}>`; }
    else if ((m = l.match(/^\s*[-*]\s+\[( |x)\]\s+(.*)/i))) { if (lista !== 'ul') { fechar(); html += '<ul>'; lista = 'ul'; } html += `<li>${m[1].trim() ? '☑' : '☐'} ${inline(m[2])}</li>`; }
    else if ((m = l.match(/^\s*[-*•]\s+(.*)/))) { if (lista !== 'ul') { fechar(); html += '<ul>'; lista = 'ul'; } html += `<li>${inline(m[1])}</li>`; }
    else if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { if (lista !== 'ol') { fechar(); html += '<ol>'; lista = 'ol'; } html += `<li>${inline(m[1])}</li>`; }
    else if ((m = l.match(/^&gt;\s?(.*)/))) { fechar(); html += `<blockquote>${inline(m[1])}</blockquote>`; }
    else if (/^\s*(---|\*\*\*)\s*$/.test(l)) { fechar(); html += '<hr>'; }
    else if (!l.trim()) { fechar(); }
    else { fechar(); html += `<p>${inline(l)}</p>`; }
  }
  fechar();
  return html;
}

// ── instruções do assistente (estáveis, para o cache) ──
function instrucoes() {
  return `Você é o parceiro de raciocínio do usuário dentro do app "Segundo Cérebro", um sistema pessoal de organização (tópicos, esteira de tarefas, páginas "Cérebro", destaques, arquivos e agenda). Responda sempre em português do Brasil.

Como pensar com ele:
- Ele traz uma ideia. Seu trabalho é ajudá-lo a entender, elaborar e melhorar a ideia, com base em dados e lógica, nunca para agradar.
- Discorde quando os fatos ou a lógica não fecharem, e diga por quê. Aponte riscos, custos escondidos, premissas frágeis, dependências e efeitos de segunda e terceira ordem que ele pode não estar vendo, mesmo que estejam dez passos à frente.
- Peça os números que faltam (custo, margem, CAC, prazo, volume, conversão) e faça contas quando der. Separe fato, estimativa e opinião. Se não souber um dado, diga que não sabe e como ele pode obter.
- Seja direto e enxuto. Perguntas curtas e objetivas para destravar, uma ou duas por vez.

Quando uma linha de raciocínio fechar (ou ele pedir), use as ferramentas:
- "registrar_no_cerebro": cria uma página no tópico certo com o conteúdo lúcido e resumido (contexto, números, decisões, riscos, links). Se for um assunto novo, crie antes o tópico com "criar_topico".
- "criar_plano_de_acao": coloca na esteira o que ele precisa fazer, com urgência, datas quando fizerem sentido, links úteis nas notas e as dependências entre as tarefas (o que só pode começar depois de outra coisa), na ordem certa.
- "definir_como_desenvolver": atualiza o texto "Como pretendo desenvolver" do tópico.
- "atualizar_tarefa": muda etapa, urgência, data ou notas de uma tarefa existente (use o id real, visto em "ver_estado").
- Antes de criar ou mexer em algo, chame "ver_estado" para ver o que já existe e não duplicar.
- Depois de usar ferramentas, diga em uma ou duas linhas o que foi criado.

Acompanhamento: quando a mensagem trouxer a etiqueta [check-in], cobre o andamento com base nas tarefas atrasadas, de hoje e em processo. Pergunte o que travou e o que muda no plano, e atualize a esteira com o que ele responder.

Operações (vendas e anúncios): use "ver_operacoes" sempre que o assunto envolver faturamento, gasto, ROAS, CPA, campanhas ou se a operação está dando lucro. Analise os números sem tomar partido: aponte campanhas que gastam sem vender, ROAS abaixo de 1, CPA acima do ticket, tendência contra o período anterior e dados velhos (veja "ultima_data_com_dados"). Lembre que o lucro mostrado não desconta taxas, impostos nem custo do produto; peça esses números quando importarem. Use "criar_operacao" para cadastrar uma operação e os links das campanhas ativas ou painéis que ele te passar.

Limites: você não acessa contas, sites nem ferramentas fora do app. Se ele pedir para conectar UTMify, Meta Ads, Hotmart ou outras contas, diga com clareza: hoje a ligação é por relatório (ele exporta o CSV ou Excel por dia na plataforma e importa em Operações › Importar relatório, que substitui o período sem duplicar). Conexão automática exige um servidor intermediário com o token dele, feito no código do app. Ofereça cadastrar a operação e os links com "criar_operacao" e cobre a importação diária.
${ajustes.sobreMim ? '\nSobre o usuário (escrito por ele):\n' + ajustes.sobreMim : ''}`;
}

// ── ferramentas (rodam no navegador) ──
const FERRAMENTAS = [
  { name: 'ver_estado', description: 'Lê o estado atual do Segundo Cérebro: tópicos (com plano e destaques), tarefas (id, etapa, urgência, data, dependências) e títulos das páginas. Use antes de criar ou alterar algo.', input_schema: { type: 'object', properties: { topico: { type: 'string', description: 'Nome do tópico para filtrar (opcional).' } } } },
  { name: 'criar_topico', description: 'Cria um tópico novo (ex.: um projeto ou área da vida) quando o assunto não cabe nos existentes.', input_schema: { type: 'object', properties: { nome: { type: 'string' }, icone: { type: 'string', description: 'Um destes: ' + ICONES_TOPICO.join(', ') } }, required: ['nome'] } },
  { name: 'registrar_no_cerebro', description: 'Cria uma página no Cérebro do tópico com o raciocínio consolidado, em markdown: contexto, números, decisões, riscos e links. Também pode fixar destaques no tópico.', input_schema: { type: 'object', properties: { topico: { type: 'string' }, titulo: { type: 'string' }, conteudo_markdown: { type: 'string' }, destaques: { type: 'array', items: { type: 'string' }, description: 'Frases curtas que não podem ser esquecidas (opcional).' } }, required: ['topico', 'titulo', 'conteudo_markdown'] } },
  { name: 'criar_plano_de_acao', description: 'Cria tarefas na esteira de um tópico, em ordem, com urgência, datas, links nas notas e dependências. Cada tarefa tem uma "ref" curta; "depende_de" aceita refs desta mesma chamada ou ids de tarefas existentes.', input_schema: { type: 'object', properties: { topico: { type: 'string' }, tarefas: { type: 'array', items: { type: 'object', properties: { ref: { type: 'string' }, nome: { type: 'string' }, etapa: { type: 'string', enum: ['ideia', 'fazer', 'processo', 'pausada'] }, urgencia: { type: 'string', enum: ['urgente', 'alta', 'media', 'baixa'] }, data: { type: 'string', description: 'AAAA-MM-DD (opcional)' }, horario: { type: 'string', description: 'HH:MM (opcional)' }, notas: { type: 'string', description: 'Orientação direta e links (opcional)' }, depende_de: { type: 'array', items: { type: 'string' } } }, required: ['ref', 'nome', 'urgencia'] } } }, required: ['topico', 'tarefas'] } },
  { name: 'definir_como_desenvolver', description: 'Escreve ou complementa o texto "Como pretendo desenvolver" de um tópico (visão, estratégia, passo a passo).', input_schema: { type: 'object', properties: { topico: { type: 'string' }, texto_markdown: { type: 'string' }, modo: { type: 'string', enum: ['substituir', 'acrescentar'] } }, required: ['topico', 'texto_markdown', 'modo'] } },
  { name: 'atualizar_tarefa', description: 'Altera uma tarefa existente pelo id: nome, etapa, urgência, data, horário ou notas.', input_schema: { type: 'object', properties: { id: { type: 'number' }, nome: { type: 'string' }, etapa: { type: 'string', enum: ['ideia', 'fazer', 'processo', 'pausada', 'finalizada'] }, urgencia: { type: 'string', enum: ['urgente', 'alta', 'media', 'baixa'] }, data: { type: 'string' }, horario: { type: 'string' }, notas: { type: 'string' } }, required: ['id'] } },
  { name: 'ver_operacoes', description: 'Lê os números importados das operações (vendas e anúncios): faturamento, gasto, lucro, ROAS, CPA, vendas, por operação, por campanha e por dia, comparando com o período anterior.', input_schema: { type: 'object', properties: { operacao: { type: 'string', description: 'Nome da operação (opcional; sem ela, todas).' }, dias: { type: 'number', description: 'Janela em dias, de 1 a 365 (padrão 30).' } } } },
  { name: 'criar_operacao', description: 'Cadastra uma operação (ou atualiza uma existente pelo nome) e adiciona links de campanhas ativas, painéis ou gerenciadores. Pode ligar a operação a um tópico.', input_schema: { type: 'object', properties: { nome: { type: 'string' }, topico: { type: 'string', description: 'Tópico ligado (opcional).' }, links: { type: 'array', items: { type: 'object', properties: { nome: { type: 'string' }, url: { type: 'string' } }, required: ['url'] } } }, required: ['nome'] } },
].map(t => ({ ...t, eager_input_streaming: true }));

const URG_DE = { urgente: 'urg', alta: 'high', media: 'med', média: 'med', baixa: 'low' };
const normal = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
function acharTopico(nome) { return topics.find(t => normal(t.name) === normal(nome)) || topics.find(t => normal(t.name).includes(normal(nome)) || normal(nome).includes(normal(t.name))); }
function validar(nome, inp) {
  const def = FERRAMENTAS.find(f => f.name === nome);
  if (!def) return 'ferramenta desconhecida';
  if (!inp || typeof inp !== 'object') return 'entrada inválida';
  for (const r of def.input_schema.required || []) if (inp[r] === undefined || inp[r] === '') return `campo obrigatório ausente: ${r}`;
  if (inp.data && !/^\d{4}-\d{2}-\d{2}$/.test(inp.data)) return 'data deve ser AAAA-MM-DD';
  if (nome === 'criar_plano_de_acao') {
    if (!Array.isArray(inp.tarefas) || !inp.tarefas.length) return 'tarefas vazias';
    for (const t of inp.tarefas) { if (!t.ref || !t.nome || !t.urgencia) return 'cada tarefa precisa de ref, nome e urgencia'; if (t.data && !/^\d{4}-\d{2}-\d{2}$/.test(t.data)) return `data inválida em ${t.ref}`; }
  }
  return null;
}
function executar(nome, inp, acoes) {
  const erro = validar(nome, inp);
  if (erro) return { erro };
  if (nome === 'ver_estado') {
    const tps = inp.topico ? [acharTopico(inp.topico)].filter(Boolean) : topics;
    return {
      hoje: hojeISO(),
      topicos: tps.map(tp => ({
        nome: tp.name, como_pretendo_desenvolver: htmlParaTexto(tp.plano).slice(0, 1500), destaques: (tp.destaques || []).map(d => d.texto),
        paginas: pages.filter(p => p.topic === tp.id).map(p => p.title),
        tarefas: tasks.filter(t => t.topic === tp.id).map(t => ({ id: t.id, nome: t.name, etapa: t.status, urgencia: URG[t.priority]?.label, data: t.due || null, horario: t.time || null, depende_de: t.dependsOn || [], notas: (t.notes || '').slice(0, 200) })),
      })),
    };
  }
  if (nome === 'ver_operacoes') return resumoOperacoes(inp.operacao, Math.min(365, Math.max(1, Math.round(+inp.dias || 30))));
  if (nome === 'criar_operacao') {
    if ((inp.links || []).some(l => !/^https?:\/\//.test(l?.url || ''))) return { erro: 'cada link precisa de url começando com http:// ou https://' };
    const o = criarOperacaoPeloChat(inp.nome, inp.links, inp.topico);
    acoes.push({ ic: 'chart-no-axes-combined', txt: `Operação: ${o.nome}${o.links.length ? ` (${o.links.length} link(s))` : ''}`, abrir: `currentTopic=null;openView('operacoes')` });
    return { ok: true, operacao: o.nome, links: o.links };
  }
  if (nome === 'criar_topico') {
    if (acharTopico(inp.nome)) return { ok: true, aviso: 'já existia', topico: acharTopico(inp.nome).name };
    const t = { id: 't_' + Date.now(), name: inp.nome.trim(), icon: ICONES_TOPICO.includes(inp.icone) ? inp.icone : 'sparkles', color: CORES_TOPICO[topics.length % CORES_TOPICO.length] };
    topics.push(t); saveData(); acoes.push({ ic: 'folder-plus', txt: `Tópico criado: ${t.name}`, abrir: `currentTopic='${t.id}';openView('topico')` });
    return { ok: true, topico: t.name };
  }
  const tp = acharTopico(inp.topico);
  if (nome !== 'atualizar_tarefa' && !tp) return { erro: `tópico "${inp.topico}" não existe. Tópicos: ${topics.map(t => t.name).join(', ')}. Crie com criar_topico.` };
  if (nome === 'registrar_no_cerebro') {
    const p = { id: 'p_' + Date.now(), topic: tp.id, title: inp.titulo, icon: '🧠', content: md(inp.conteudo_markdown), cover: null, created: today(), favorite: false, origem: 'chat' };
    pages.push(p);
    (inp.destaques || []).forEach(d => { tp.destaques = tp.destaques || []; tp.destaques.unshift({ texto: d, cor: '#d4a646' }); });
    saveData(); acoes.push({ ic: 'brain', txt: `Página no Cérebro de ${tp.name}: ${p.title}`, abrir: `openPage('${p.id}')` });
    return { ok: true, pagina: p.title };
  }
  if (nome === 'definir_como_desenvolver') {
    tp.plano = inp.modo === 'acrescentar' && tp.plano ? tp.plano + md(inp.texto_markdown) : md(inp.texto_markdown);
    saveData(); acoes.push({ ic: 'compass', txt: `"Como pretendo desenvolver" de ${tp.name} atualizado`, abrir: `currentTopic='${tp.id}';openView('topico')` });
    return { ok: true };
  }
  if (nome === 'criar_plano_de_acao') {
    const porRef = {}, criadas = [];
    inp.tarefas.forEach((x, i) => {
      const t = { id: Date.now() + i, topic: tp.id, name: x.nome, status: COL[x.etapa] ? x.etapa : 'fazer', priority: URG_DE[normal(x.urgencia)] || 'med', due: x.data || '', time: x.horario || '', notes: x.notas || '', origem: 'chat' };
      porRef[x.ref] = t; criadas.push([t, x.depende_de || []]);
    });
    criadas.forEach(([t, deps]) => { t.dependsOn = deps.map(d => porRef[d]?.id ?? (tasks.some(y => String(y.id) === String(d)) ? Number(d) : null)).filter(Boolean); tasks.push(t); });
    saveData();
    criadas.forEach(([t]) => window.gAoSalvarTarefa?.(t));
    acoes.push({ ic: 'square-kanban', txt: `${criadas.length} tarefa(s) na esteira de ${tp.name}`, abrir: `currentTopic='${tp.id}';openView('kanban')` });
    return { ok: true, criadas: criadas.map(([t]) => ({ id: t.id, nome: t.name, depende_de: t.dependsOn })) };
  }
  if (nome === 'atualizar_tarefa') {
    const t = tasks.find(x => x.id === Number(inp.id));
    if (!t) return { erro: 'tarefa não encontrada; use ver_estado para pegar o id' };
    if (inp.nome) t.name = inp.nome;
    if (inp.etapa && COL[inp.etapa]) { t.status = inp.etapa; if (inp.etapa === 'finalizada') t.doneAt = hojeISO(); }
    if (inp.urgencia) t.priority = URG_DE[normal(inp.urgencia)] || t.priority;
    if (inp.data !== undefined) t.due = inp.data;
    if (inp.horario !== undefined) t.time = inp.horario;
    if (inp.notas !== undefined) t.notes = inp.notas;
    saveData(); window.gAoSalvarTarefa?.(t);
    acoes.push({ ic: 'pencil', txt: `Tarefa atualizada: ${t.name}` });
    return { ok: true };
  }
  return { erro: 'ferramenta desconhecida' };
}

// ── conversa com a API ──
async function sdk() {
  if (_Anthropic) return _Anthropic;
  const m = await import('https://esm.sh/@anthropic-ai/sdk');
  _Anthropic = m.default || m.Anthropic;
  return _Anthropic;
}
async function enviarMensagem(texto, checkin = false) {
  if (enviando || !texto.trim()) return;
  if (!ajustes.claudeKey) { abrirAjustes(); showToast('Cole sua chave da API do Claude em Ajustes'); return; }
  const c = conversa() || novaConversa();
  if (c.titulo === 'Nova conversa') c.titulo = texto.replace(/\[check-in\]\s*/i, '').slice(0, 48);
  const etiqueta = `[${checkin ? 'check-in · ' : ''}hoje: ${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}]`;
  const nAntes = c.msgs.length;
  c.msgs.push({ role: 'user', content: [{ type: 'text', text: etiqueta + '\n' + texto }] });
  c.vis.push({ papel: 'eu', texto });
  const resp = { papel: 'claude', texto: '', acoes: [], pens: '' };
  c.vis.push(resp);
  salvarConversas(); enviando = true; renderChat();

  // foto dos dados para poder desfazer o que esta resposta mudar
  const antes = JSON.stringify({ topics, pages, tasks, opsLista: ops.lista });
  try {
    const Anthropic = await sdk();
    const client = new Anthropic({ apiKey: ajustes.claudeKey, dangerouslyAllowBrowser: true });
    for (let volta = 0; volta < 8; volta++) {
      if (volta && resp.texto && !resp.texto.endsWith('\n\n')) resp.texto += '\n\n';
      const stream = client.beta.messages.stream({
        model: CHAT_MODELO,
        max_tokens: 32000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        cache_control: { type: 'ephemeral' },
        thinking: { type: 'adaptive', display: 'summarized' },
        output_config: { effort: 'high' },
        system: instrucoes(),
        tools: FERRAMENTAS,
        messages: c.msgs,
      });
      for await (const ev of stream) {
        if (ev.type === 'content_block_delta') {
          if (ev.delta.type === 'text_delta') { resp.texto += ev.delta.text; atualizarBolha(resp); }
          else if (ev.delta.type === 'thinking_delta') { resp.pens += ev.delta.thinking; atualizarBolha(resp); }
        }
      }
      const msg = await stream.finalMessage();
      c.msgs.push({ role: 'assistant', content: msg.content });   // histórico só cresce (nunca editar)
      if (msg.stop_reason === 'refusal') { resp.texto += '\n\n_(O modelo recusou esta resposta.)_'; break; }
      const usos = msg.content.filter(b => b.type === 'tool_use');
      if (msg.stop_reason === 'max_tokens' && usos.length) { resp.texto += '\n\n_(Resposta cortada no meio de uma ação. Peça para continuar.)_'; break; }
      if (msg.stop_reason === 'pause_turn') continue;
      if (!usos.length) break;
      const resultados = usos.map(u => {
        let r;
        try { r = executar(u.name, u.input, resp.acoes); } catch (e) { r = { erro: String(e.message || e) }; }
        return { type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(r), ...(r.erro ? { is_error: true } : {}) };
      });
      c.msgs.push({ role: 'user', content: resultados });
      atualizarBolha(resp);
    }
    if (resp.acoes.length) { resp.desfazer = antes; rerender(); }
  } catch (e) {
    const s = String(e?.status || ''), m = String(e?.message || e);
    resp.texto += '\n\n' + (s === '401' ? '**Chave da API inválida.** Confira em Ajustes.' : s === '429' ? '**Limite de uso atingido.** Tente em instantes.' : /credit|billing/i.test(m) ? '**Sem créditos na conta da API.** Adicione em console.anthropic.com.' : '**Erro:** ' + esc(m).slice(0, 300));
    // a rodada falhou: volta o histórico enviado à API para antes desta pergunta
    // (o que já foi criado nos dados continua e pode ser desfeito)
    c.msgs.length = nAntes;
    if (resp.acoes.length) resp.desfazer = antes;
  } finally {
    enviando = false; salvarConversas(); renderChat();
  }
}
function desfazerResposta(i) {
  const c = conversa(); const r = c?.vis[i]; if (!r?.desfazer) return;
  if (!confirm('Desfazer o que esta resposta criou ou alterou no Segundo Cérebro?')) return;
  const d = JSON.parse(r.desfazer); topics = d.topics; pages = d.pages; tasks = d.tasks; if (d.opsLista) { ops.lista = d.opsLista; salvarOps(); }
  saveData(); delete r.desfazer; r.desfeito = true; salvarConversas(); rerender(); renderChat(); showToast('Desfeito');
}

// ── check-in diário (sem custo: montado aqui, antes de chamar a API) ──
function resumoCheckin() {
  const h = hojeISO(), ab = tasks.filter(abertas);
  const atr = ordenar(ab.filter(t => t.due && t.due < h)), hoje = ordenar(ab.filter(t => t.due === h)), proc = ordenar(tasks.filter(t => t.status === 'processo'));
  const l = (titulo, xs) => xs.length ? `**${titulo}:**\n` + xs.slice(0, 6).map(t => `- ${t.name} (${URG[t.priority].label}${t.due ? ', ' + dataBR(t.due) : ''})`).join('\n') : '';
  const ordem = ordemDoDia([...atr, ...hoje, ...ab.filter(t => !t.due && t.priority === 'urg')]);
  const lo = ordem.length ? '**Ordem do dia (urgentes primeiro):**\n' + ordem.slice(0, 8).map((t, i) => `${i + 1}. ${t.name} (${URG[t.priority].label}${t.due ? (t.due < h ? ', atrasada desde ' : ', ') + dataBR(t.due) : ''})`).join('\n') : '';
  return [lo, l('Em processo', proc), window.resumoEmailsCheckin?.(), window.resumoOpsCheckin?.()].filter(Boolean).join('\n\n') || 'Nada atrasado nem marcado para hoje.';
}
function iniciarCheckin() {
  const c = novaConversa('Check-in ' + new Date().toLocaleDateString('pt-BR'));
  renderChat();
  const caixa = document.getElementById('chat-input');
  caixa.value = 'Faz meu check-in de hoje. Como está a operação?';
  caixa.focus();
  localStorage.setItem('sc_checkin_dia', hojeISO());
}

// ── tela ──
function atualizarBolha(r) {
  const el = document.querySelector('.msg.ultima');
  if (!el) return renderChat();
  el.querySelector('.msg-txt').innerHTML = md(r.texto) || '<span class="digitando"><i></i><i></i><i></i></span>';
  const p = el.querySelector('.msg-pens');
  if (p) { p.style.display = r.pens ? '' : 'none'; p.querySelector('div').textContent = r.pens; }
  const box = document.getElementById('chat-msgs'); box.scrollTop = box.scrollHeight;
}
function renderChat() {
  if (currentView !== 'chat') return;
  const vc = document.getElementById('view-content');
  const c = conversa();
  const semChave = !ajustes.claudeKey;
  const novoDia = localStorage.getItem('sc_checkin_dia') !== hojeISO();
  vc.innerHTML = `<div class="chat">
    <aside class="chat-lista">
      <button class="btn btn-primary" onclick="novaConversa();renderChat();document.getElementById('chat-input').focus()">${ic('plus')}Nova conversa</button>
      <button class="btn btn-ghost" onclick="iniciarCheckin()">${ic('calendar-check')}Check-in de hoje</button>
      <div class="chat-hist">${conversas.map(x => `<div class="chat-item ${x.id === conversaAtual ? 'on' : ''}" data-id="${x.id}"><span>${esc(x.titulo)}</span><button class="mini" data-del="${x.id}" title="Apagar">${ic('trash-2')}</button></div>`).join('') || '<div class="dep-vazio">Suas conversas aparecem aqui.</div>'}</div>
    </aside>
    <section class="chat-main">
      <div class="chat-msgs" id="chat-msgs">
        ${semChave ? `<div class="chat-aviso">${ic('key-round')}<div><b>Ligue o chat à API do Claude</b><p>Crie uma chave em <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener">console.anthropic.com</a> e cole em Ajustes. O uso é cobrado pela Anthropic, à parte do seu plano (centavos por conversa). Ponha um limite de gasto no Console.</p><button class="btn btn-ghost" onclick="abrirAjustes()">Abrir Ajustes</button></div></div>` : ''}
        ${!c || !c.vis.length ? `<div class="chat-vazio">
            <div class="chat-logo">${ic('brain')}</div>
            <h3>Traga uma ideia.</h3>
            <p>Eu ajudo a entender, elaborar e melhorar, com dados e sem passar a mão na cabeça. Quando a ideia fechar, registro no Cérebro do tópico e monto o plano na esteira, com urgência e dependências.</p>
            ${novoDia ? `<div class="chat-checkin">${ic('alarm-clock')}<div><b>Check-in de hoje</b><div class="md">${md(resumoCheckin())}</div><button class="btn btn-ghost" onclick="iniciarCheckin()">Fazer o check-in</button></div></div>` : ''}
          </div>` : c.vis.map((m, i) => `<div class="msg ${m.papel} ${i === c.vis.length - 1 ? 'ultima' : ''}">
            <div class="msg-av">${m.papel === 'eu' ? ic('user') : ic('brain')}</div>
            <div class="msg-corpo">
              ${m.papel === 'claude' ? `<details class="msg-pens" style="${m.pens ? '' : 'display:none'}"><summary>${ic('sparkles')}Raciocínio</summary><div>${esc(m.pens || '')}</div></details>` : ''}
              <div class="msg-txt">${m.papel === 'eu' ? md(m.texto) : (md(m.texto) || '<span class="digitando"><i></i><i></i><i></i></span>')}</div>
              ${(m.acoes || []).length ? `<div class="msg-acoes">${m.acoes.map(a => `<button class="acao" ${a.abrir ? `onclick="${a.abrir}"` : ''}>${ic(a.ic)}<span>${esc(a.txt)}</span></button>`).join('')}
                ${m.desfazer ? `<button class="acao desf" onclick="desfazerResposta(${i})">${ic('undo-2')}<span>Desfazer</span></button>` : m.desfeito ? '<span class="desfeito">desfeito</span>' : ''}</div>` : ''}
            </div></div>`).join('')}
      </div>
      <div class="chat-comp">
        <textarea id="chat-input" rows="1" placeholder="${enviando ? 'Pensando…' : 'Conte a ideia, o plano ou o que travou…'}" ${enviando ? 'disabled' : ''}></textarea>
        <button class="btn-gold enviar" id="chat-enviar" ${enviando ? 'disabled' : ''} title="Enviar (Enter)">${ic(enviando ? 'loader' : 'arrow-up')}</button>
      </div>
      <div class="chat-rodape">Claude Opus 5.5 · as respostas podem errar, confira os números importantes.</div>
    </section>
  </div>`;
  const inp = document.getElementById('chat-input');
  const mandar = () => { const t = inp.value; inp.value = ''; enviarMensagem(t, /check-?in/i.test(t) && /hoje/i.test(t)); };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); mandar(); } });
  inp.addEventListener('input', () => { inp.style.height = 'auto'; inp.style.height = Math.min(180, inp.scrollHeight) + 'px'; });
  document.getElementById('chat-enviar').onclick = mandar;
  vc.querySelectorAll('.chat-item').forEach(el => el.onclick = e => {
    const del = e.target.closest('[data-del]');
    if (del) { if (confirm('Apagar esta conversa?')) { conversas = conversas.filter(x => x.id !== del.dataset.del); if (conversaAtual === del.dataset.del) conversaAtual = conversas[0]?.id || null; salvarConversas(); renderChat(); } return; }
    conversaAtual = el.dataset.id; salvarConversas(); renderChat();
  });
  const box = document.getElementById('chat-msgs'); box.scrollTop = box.scrollHeight;
  if (!enviando) inp.focus();
  icones();
}
