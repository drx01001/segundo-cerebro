// ── TAREFAS QUE ESPERAM UM E-MAIL ─────────────────────────
// A tarefa guarda o que procurar (remetente, assunto, palavras). O app busca no Gmail
// da conta escolhida (permissão só de leitura), avisa quando chega e mostra o que veio.
// Só funciona com o site aberto e a conta conectada (o acesso do Google dura cerca de 1 hora).

const RESULTADOS_EMAIL = [
  { id: 'negado', rot: 'Negado', cor: '#f2777a', ic: 'circle-x', re: /reprovad|negad|recusad|indeferid|nao aprovad|rejeitad|nao foi possivel|declined|rejected|denied|unfortunately/ },
  { id: 'pendencia', rot: 'Pede algo', cor: '#f3b267', ic: 'circle-alert', re: /pendenc|pendente|faltando|precisamos|envie|enviar|complement|correc|ajuste|action required|needed/ },
  { id: 'aprovado', rot: 'Aprovado', cor: '#6fd0a5', ic: 'circle-check', re: /aprovad|deferid|contemplad|liberad|confirmad|aceit|parabens|approved|accepted|confirmed|congratulations/ },
];
const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function classificarEmail(texto) {
  const t = semAcento(texto);
  return RESULTADOS_EMAIL.find(r => r.re.test(t))?.id || 'chegou';
}
const rotuloResultado = id => RESULTADOS_EMAIL.find(r => r.id === id) || { rot: 'Chegou', cor: '#8fb4f0', ic: 'mail-check' };

function consultaGmail(e) {
  const q = [];
  if (e.de) q.push(`from:(${e.de})`);
  if (e.assunto) q.push(`subject:(${e.assunto})`);
  if (e.termos) q.push(e.termos);
  q.push('after:' + Math.floor(new Date(e.desde + 'T00:00:00').getTime() / 1000));
  return q.join(' ');
}

// ── na janela da tarefa ──
function montarEsperaEmail(t) {
  const box = document.getElementById('task-email'); if (!box) return;
  const e = t.email || {}, contas = window.gContas?.() || [];
  const det = document.getElementById('task-email-box');
  det.open = !!t.email;
  const padraoConta = e.conta || topicoDe(t.topic)?.gconta || ajustes.gcontaPadrao || contas[0]?.email || '';
  box.innerHTML = `
    ${e.status === 'chegou' ? cartaoEmail(t, true) : ''}
    <label class="dep"><input type="checkbox" id="em-on" ${t.email ? 'checked' : ''} /><span>Avisar quando chegar o e-mail</span></label>
    <div class="em-grid">
      <div><label>Conta do Gmail</label>${contas.length ? `<select id="em-conta">${contas.map(c => `<option ${c.email === padraoConta ? 'selected' : ''}>${esc(c.email)}</option>`).join('')}</select>` : `<p class="modal-desc">Nenhuma conta Google ligada. Ligue em Ajustes.</p><input type="hidden" id="em-conta" value="" />`}</div>
      <div><label>De quem (e-mail ou domínio)</label><input type="text" id="em-de" value="${esc(e.de || '')}" placeholder="ex.: banco.com.br ou fulano@empresa.com" /></div>
      <div><label>Assunto contém</label><input type="text" id="em-assunto" value="${esc(e.assunto || '')}" placeholder="ex.: proposta, aprovação" /></div>
      <div><label>Outras palavras (opcional)</label><input type="text" id="em-termos" value="${esc(e.termos || '')}" placeholder="ex.: contrato 1234" /></div>
    </div>
    <p class="modal-desc">Procura só e-mails que chegarem a partir de ${dataBR(e.desde || hojeISO())}. Se o e-mail vier de outra conta (Outlook, empresa), crie nela uma regra que encaminha para este Gmail.</p>`;
  box.querySelectorAll('input[type=text],select').forEach(i => i.addEventListener('input', () => { document.getElementById('em-on').checked = true; }));
}
function lerEsperaEmail(t) {
  const on = document.getElementById('em-on')?.checked;
  if (!on) { delete t.email; return; }
  const v = id => (document.getElementById(id)?.value || '').trim();
  const novo = { conta: v('em-conta'), de: v('em-de'), assunto: v('em-assunto'), termos: v('em-termos') };
  if (!novo.de && !novo.assunto && !novo.termos) { delete t.email; showToast('Para esperar um e-mail, diga de quem ou o assunto'); return; }
  const mudou = !t.email || ['conta', 'de', 'assunto', 'termos'].some(k => (t.email[k] || '') !== novo[k]);
  t.email = mudou ? { ...novo, desde: t.email?.desde || hojeISO(), status: 'esperando' } : { ...t.email, ...novo };
  if (mudou) setTimeout(() => verificarEmails(), 300);
}

// ── busca ──
let verificando = false;
async function verificarEmails(manual) {
  if (verificando || !window.gGmail) return;
  const espera = tasks.filter(t => t.email?.status === 'esperando' && t.status !== 'finalizada');
  if (!espera.length) { if (manual) showToast('Nenhuma tarefa esperando e-mail'); return; }
  verificando = true;
  const ativas = new Set((window.gContas?.() || []).filter(c => c.ativa).map(c => c.email));
  let chegaram = 0, semConta = 0, semPermissao = 0;
  for (const t of espera) {
    const conta = t.email.conta || ajustes.gcontaPadrao;
    if (!ativas.has(conta)) { semConta++; continue; }
    try {
      const l = await gGmail(conta, '/messages?maxResults=1&q=' + encodeURIComponent(consultaGmail(t.email)));
      t.email.verificadoEm = new Date().toISOString();
      const id = l?.messages?.[0]?.id; if (!id) continue;
      const m = await gGmail(conta, `/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`);
      const cab = n => m.payload?.headers?.find(h => h.name.toLowerCase() === n)?.value || '';
      const txt = document.createElement('textarea'); txt.innerHTML = m.snippet || '';
      t.email.msg = { id, thread: m.threadId, de: cab('from'), assunto: cab('subject'), data: new Date(+m.internalDate || Date.now()).toISOString(), trecho: txt.value.slice(0, 400) };
      t.email.resultado = classificarEmail(t.email.msg.assunto + ' ' + t.email.msg.trecho);
      t.email.status = 'chegou';
      chegaram++;
      avisarEmail(t);
    } catch (err) {
      if (/insufficient|permission|scope|403/i.test(err.message)) semPermissao++;
      else console.warn('Gmail:', err.message);
    }
  }
  verificando = false;
  saveData();
  if (chegaram) rerender();
  if (manual) showToast(chegaram ? `${chegaram} e-mail(s) chegaram` : semPermissao ? 'Reconecte a conta Google para liberar a leitura do Gmail' : semConta ? 'Conecte a conta Google para procurar os e-mails' : 'Nada novo ainda');
  else if (semPermissao) showToast('Reconecte a conta Google para liberar a leitura do Gmail');
}
function avisarEmail(t) {
  const r = rotuloResultado(t.email.resultado);
  showToast(`📩 Chegou o e-mail de "${t.name}" · ${r.rot}`);
  if ('Notification' in window && Notification.permission === 'granted') {
    try { new Notification('📩 ' + t.name + ' · ' + r.rot, { body: (t.email.msg.assunto || '') + '\n' + (t.email.msg.trecho || '').slice(0, 140), tag: 'email-' + t.id }); } catch {}
  }
}
const linkGmail = t => `https://mail.google.com/mail/u/${encodeURIComponent(t.email.conta || '')}/#all/${t.email.msg?.thread || ''}`;

// cartão usado no Hoje, na janela da tarefa e no check-in
function cartaoEmail(t, naJanela) {
  const e = t.email;
  if (e.status !== 'chegou') {
    return `<div class="em-card esperando"><span class="em-ic">${ic('hourglass')}</span><div class="em-txt"><b>${esc(t.name)}</b>
      <small>Esperando ${esc(e.de || '')}${e.de && e.assunto ? ' · ' : ''}${e.assunto ? '"' + esc(e.assunto) + '"' : ''}${e.verificadoEm ? ' · olhado às ' + new Date(e.verificadoEm).toTimeString().slice(0, 5) : ''}</small></div>
      <button class="mini" title="Editar" onclick="openTaskModal(tasks.find(x=>x.id===${t.id}))">${ic('pencil')}</button></div>`;
  }
  const r = rotuloResultado(e.resultado), m = e.msg;
  return `<div class="em-card chegou" style="--rc:${r.cor}">
    <span class="em-ic">${ic(r.ic)}</span>
    <div class="em-txt"><b>${naJanela ? 'Chegou' : esc(t.name)} <span class="em-res">${r.rot}</span></b>
      <small>${esc(m.de.replace(/<.*>/, '').trim() || m.de)} · ${new Date(m.data).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small>
      <div class="em-assunto">${esc(m.assunto)}</div><div class="em-trecho">${esc(m.trecho)}</div>
      <div class="em-acoes"><a class="chip" href="${linkGmail(t)}" target="_blank" rel="noopener">${ic('external-link')}Abrir no Gmail</a>
        ${naJanela ? '' : `<button class="chip" onclick="concluirPorEmail(${t.id})">${ic('check')}Concluir tarefa</button><button class="chip" onclick="voltarAEsperar(${t.id})">${ic('rotate-ccw')}Não era esse</button>`}</div>
      <p class="em-aviso">O rótulo "${r.rot}" é um palpite pelas palavras do e-mail. Confira lendo.</p>
    </div></div>`;
}
function concluirPorEmail(id) { const t = tasks.find(x => x.id === id); if (!t) return; finalizar(t); }
function voltarAEsperar(id) {
  const t = tasks.find(x => x.id === id); if (!t) return;
  // ignora esse e-mail e os anteriores: volta a procurar a partir do dia seguinte a ele
  const d = new Date(t.email.msg.data); d.setDate(d.getDate() + 1);
  t.email = { ...t.email, status: 'esperando', desde: d.toISOString().slice(0, 10), msg: null, resultado: null };
  saveData(); rerender(); showToast('Voltou a esperar');
}
function blocoEmailsHoje() {
  const ts = tasks.filter(t => t.email && t.status !== 'finalizada' && (!currentTopic || t.topic === currentTopic));
  if (!ts.length) return '';
  const chegou = ts.filter(t => t.email.status === 'chegou'), esp = ts.filter(t => t.email.status !== 'chegou');
  return `<div class="bloco" style="--bc:#8fb4f0">
    <div class="bloco-h">${ic('mail-search')}Aguardando e-mail<span class="n">${ts.length}</span><button class="mini" title="Procurar agora" onclick="verificarEmails(true)">${ic('refresh-cw')}</button></div>
    ${[...chegou, ...esp].map(t => cartaoEmail(t)).join('')}
  </div>`;
}
function resumoEmailsCheckin() {
  const ts = tasks.filter(t => t.email && t.status !== 'finalizada');
  if (!ts.length) return '';
  return '**E-mails:**\n' + ts.map(t => t.email.status === 'chegou'
    ? `- ${t.name}: chegou (${rotuloResultado(t.email.resultado).rot}) — "${t.email.msg.assunto}"`
    : `- ${t.name}: ainda esperando${t.email.de ? ' ' + t.email.de : ''}`).join('\n');
}

window.addEventListener('load', () => {
  setTimeout(() => verificarEmails(), 4000);
  setInterval(() => verificarEmails(), 5 * 60 * 1000);
});
