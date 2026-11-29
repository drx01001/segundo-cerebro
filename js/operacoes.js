// ── OPERAÇÕES ─────────────────────────────────────────────
// Junta relatórios de vendas e anúncios (UTMify, Meta Ads, Hotmart, Kiwify…) num painel só.
// Tudo roda no navegador: o arquivo é lido aqui e os números ficam no localStorage.

const FONTES = ['UTMify', 'Meta Ads', 'Google Ads', 'TikTok Ads', 'Hotmart', 'Kiwify', 'Eduzz', 'Monetizze', 'Braip', 'Shopify', 'Yampi', 'Planilha própria', 'Outra'];
const CORES_OP = ['#d4a646', '#3fa37a', '#5b86c9', '#c9675b', '#9c8cff', '#d27fb0', '#46a5b8', '#b0a48a'];
const COR_RECEITA = '#b5852c', COR_GASTO = '#5b86c9';   // validadas no fundo escuro (faixa de luminosidade, daltonismo e contraste)

let ops = (() => { try { return JSON.parse(localStorage.getItem('sc_ops')) || null; } catch { return null; } })() || { lista: [], linhas: [], lotes: [] };
ops.lista ||= []; ops.linhas ||= []; ops.lotes ||= [];
let opsFiltro = { op: '', periodo: '30' };
let opsImport = null;   // arquivo lido, esperando a confirmação das colunas
function salvarOps() { localStorage.setItem('sc_ops', JSON.stringify(ops)); }
const opDe = id => ops.lista.find(o => o.id === id);

// ── números e datas ──
function numero(v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  let s = String(v ?? '').replace(/R\$|US\$|€|£|\$|%|\s| /g, '').trim();
  if (!s || s === '-') return 0;
  const neg = /^\(.*\)$/.test(s) || s.startsWith('-'); s = s.replace(/[()\-+]/g, '');
  const pv = s.lastIndexOf(','), pp = s.lastIndexOf('.');
  if (pv > -1 && pp > -1) s = pv > pp ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (pv > -1) s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s);
  return isFinite(n) ? (neg ? -n : n) : 0;
}
function dataISO(v) {
  if (v instanceof Date && !isNaN(v)) return v.toISOString().slice(0, 10);
  if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Date.UTC(1899, 11, 30) + v * 864e5).toISOString().slice(0, 10); // data do Excel
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);
  if (m) {
    let [, d, mes, a] = m; if (a.length === 2) a = '20' + a;
    if (+mes > 12 && +d <= 12) [d, mes] = [mes, d];   // formato americano
    return `${a}-${mes.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return '';
}
const brl = n => (n < 0 ? '-' : '') + 'R$ ' + Math.abs(n).toLocaleString('pt-BR', { minimumFractionDigits: Math.abs(n) >= 1000 ? 0 : 2, maximumFractionDigits: Math.abs(n) >= 1000 ? 0 : 2 });
const brlCurto = n => Math.abs(n) >= 1e6 ? 'R$ ' + (n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi' : Math.abs(n) >= 1e3 ? 'R$ ' + (n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : 'R$ ' + Math.round(n);
const fmtRoas = r => r == null ? '—' : r.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + 'x';

// ── leitura de CSV / Excel / JSON ──
function lerCSV(txt) {
  txt = txt.replace(/^﻿/, '');
  const prim = txt.split(/\r?\n/).find(l => l.trim()) || '';
  const sep = [';', '\t', ','].map(c => [c, prim.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const linhas = []; let lin = [], campo = '', aspas = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (aspas) { if (c === '"') { if (txt[i + 1] === '"') { campo += '"'; i++; } else aspas = false; } else campo += c; }
    else if (c === '"') aspas = true;
    else if (c === sep) { lin.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; lin.push(campo); campo = ''; if (lin.some(x => x.trim())) linhas.push(lin); lin = []; }
    else campo += c;
  }
  lin.push(campo); if (lin.some(x => x.trim())) linhas.push(lin);
  return linhas;
}
async function lerArquivo(file) {
  const nome = file.name.toLowerCase();
  if (/\.(xlsx|xls)$/.test(nome)) {
    const XLSX = await import('https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs');
    const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
    return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' });
  }
  const txt = await file.text();
  if (nome.endsWith('.json')) {
    let d = JSON.parse(txt); if (!Array.isArray(d)) d = d.data || d.rows || d.items || Object.values(d).find(Array.isArray) || [];
    const cab = [...new Set(d.flatMap(o => Object.keys(o || {})))];
    return [cab, ...d.map(o => cab.map(k => o[k] ?? ''))];
  }
  return lerCSV(txt);
}

// ── reconhecer as colunas ──
const CAMPOS = [
  ['data', 'Data', ['data', 'date', 'dia', 'day', 'reporting starts', 'inicio dos relatorios', 'data da venda', 'data do pedido', 'data de aprovacao', 'data da compra', 'data de criacao', 'created at', 'approved date', 'purchase date', 'order date', 'transaction date', 'data de pagamento', 'data de confirmacao']],
  ['gasto', 'Gasto (anúncios)', ['gasto', 'valor gasto', 'valor usado', 'amount spent', 'spend', 'investimento', 'valor investido', 'custo', 'cost', 'gastos']],
  ['campanha', 'Campanha', ['campanha', 'nome da campanha', 'campaign', 'campaign name', 'utm_campaign', 'utm campaign', 'produto', 'product', 'nome do produto', 'oferta']],
  ['vendas', 'Vendas', ['vendas', 'compras', 'purchases', 'resultados', 'results', 'conversoes', 'conversions', 'pedidos', 'vendas aprovadas', 'qtd', 'quantidade']],
  ['cliques', 'Cliques', ['cliques', 'cliques no link', 'clicks', 'link clicks', 'cliques (todos)']],
  ['impressoes', 'Impressões', ['impressoes', 'impressions']],
  ['status', 'Status da venda', ['status', 'situacao', 'status da venda', 'status do pagamento', 'transaction status', 'order status']],
  ['receita', 'Faturamento', ['faturamento', 'receita', 'revenue', 'faturamento liquido', 'receita liquida', 'comissao', 'minha comissao', 'valor da venda', 'valor de conversao da compra', 'purchase conversion value', 'purchases conversion value', 'valor liquido', 'valor', 'total', 'preco', 'price', 'amount', 'net']],
];
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\(.*?\)/g, '').replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
function mapearColunas(cab) {
  const n = cab.map(norm), usado = new Set(), mapa = {};
  for (const [campo, , sin] of CAMPOS) {
    let melhor = -1, nota = 0;
    n.forEach((h, i) => {
      if (usado.has(i) || !h) return;
      const s = sin.includes(h) ? 3 : sin.some(x => h.startsWith(x + ' ') || h.startsWith(x)) ? 2 : sin.some(x => x.length > 4 && h.includes(x)) || (campo === 'data' && /(data|date|dia)/.test(h)) ? 1 : 0;
      if (s > nota) { nota = s; melhor = i; }
    });
    if (melhor > -1) { mapa[campo] = melhor; usado.add(melhor); }
  }
  return mapa;
}
function adivinharFonte(nome, cab) {
  const t = norm(nome + ' ' + cab.join(' '));
  return FONTES.find(f => t.includes(norm(f).split(' ')[0])) || (t.includes('amount spent') || t.includes('valor usado') ? 'Meta Ads' : 'Outra');
}
const RUINS = /reembols|cancel|recus|estorn|chargeback|refund|devolv|expir|pendente|aguardando|boleto gerado|abandon|disput/;

// ── tela ──
function opsPeriodo(per = opsFiltro.periodo) {
  const h = hojeISO();
  if (per === 'hoje') return [h, h];
  if (per === 'mes') return [h.slice(0, 8) + '01', h];
  if (per === 'tudo') return ['0000', '9999'];
  return [hojeISO(-(+per - 1)), h];
}
function opsAnterior() {
  const [a, b] = opsPeriodo(); if (opsFiltro.periodo === 'tudo') return null;
  const dias = Math.round((new Date(b) - new Date(a)) / 864e5) + 1;
  const fim = new Date(a); fim.setDate(fim.getDate() - 1);
  const ini = new Date(fim); ini.setDate(ini.getDate() - dias + 1);
  return [ini.toISOString().slice(0, 10), fim.toISOString().slice(0, 10)];
}
function opsLinhas(ini, fim, op = opsFiltro.op) { return ops.linhas.filter(l => l.data >= ini && l.data <= fim && (!op || l.op === op)); }
function somar(ls) {
  const t = ls.reduce((a, l) => ({ gasto: a.gasto + (l.gasto || 0), receita: a.receita + (l.receita || 0), vendas: a.vendas + (l.vendas || 0), cliques: a.cliques + (l.cliques || 0) }), { gasto: 0, receita: 0, vendas: 0, cliques: 0 });
  t.lucro = t.receita - t.gasto; t.roas = t.gasto ? t.receita / t.gasto : null; t.cpa = t.vendas && t.gasto ? t.gasto / t.vendas : null; t.ticket = t.vendas ? t.receita / t.vendas : null;
  return t;
}
function variacao(atual, antes, inverso) {
  if (antes == null || !antes || atual == null) return '';
  const p = (atual - antes) / Math.abs(antes) * 100; if (!isFinite(p)) return '';
  const bom = inverso ? p <= 0 : p >= 0;
  return `<span class="var ${bom ? 'bom' : 'ruim'}">${ic(p >= 0 ? 'arrow-up-right' : 'arrow-down-right')}${Math.abs(p).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}%</span>`;
}

function renderOperacoes() {
  const el = document.getElementById('view-content');
  const [ini, fim] = opsPeriodo(), ant = opsAnterior();
  const ls = opsLinhas(ini, fim), t = somar(ls), tp = ant ? somar(opsLinhas(...ant)) : null;
  const per = [['hoje', 'Hoje'], ['7', '7 dias'], ['30', '30 dias'], ['mes', 'Este mês'], ['90', '90 dias'], ['tudo', 'Tudo']];
  const kpi = (rot, val, icone, cor, v = '', dica = '') => `<div class="kpi" style="--sc:${cor}" title="${esc(dica)}"><div class="kpi-h">${ic(icone)}${rot}</div><div class="kpi-n">${val}</div><div class="kpi-v">${v || '&nbsp;'}</div></div>`;
  const ultima = ops.linhas.reduce((m, l) => l.data > m ? l.data : m, '');
  const diasSem = ultima ? Math.round((new Date(hojeISO()) - new Date(ultima)) / 864e5) : null;

  el.innerHTML = `<div class="ops">
    <div class="ops-barra">
      <div class="seg-per">${per.map(([v, r]) => `<button class="${opsFiltro.periodo === v ? 'on' : ''}" onclick="opsFiltro.periodo='${v}';renderOperacoes()">${r}</button>`).join('')}</div>
      <select class="topic-filter" onchange="opsFiltro.op=this.value;renderOperacoes()"><option value="">Todas as operações</option>${ops.lista.map(o => `<option value="${o.id}" ${opsFiltro.op === o.id ? 'selected' : ''}>${esc(o.nome)}</option>`).join('')}</select>
      <span class="grow"></span>
      <button class="btn btn-ghost" onclick="abrirLancamento()">${ic('pencil-line')}Lançar à mão</button>
      <button class="btn btn-ghost" onclick="abrirOperacao()">${ic('plus')}Operação</button>
      <button class="btn btn-primary" onclick="document.getElementById('ops-arq').click()">${ic('upload')}Importar relatório</button>
      <input type="file" id="ops-arq" accept=".csv,.txt,.tsv,.json,.xlsx,.xls" style="display:none" onchange="importarRelatorio(this.files[0]);this.value=''" />
    </div>
    ${!ops.linhas.length ? opsVazio() : `
    ${diasSem > 1 ? `<div class="ops-alerta">${ic('clock-alert')}<span>Os dados mais novos são de <b>${dataBR(ultima)}</b> (${diasSem} dias atrás). Importe o relatório de novo para o painel refletir a operação de hoje.</span></div>` : ''}
    <div class="kpis">
      ${kpi('Faturamento', brl(t.receita), 'wallet', COR_RECEITA, variacao(t.receita, tp?.receita))}
      ${kpi('Gasto em anúncios', brl(t.gasto), 'megaphone', COR_GASTO, variacao(t.gasto, tp?.gasto, true))}
      ${kpi('Lucro', brl(t.lucro), t.lucro >= 0 ? 'trending-up' : 'trending-down', t.lucro >= 0 ? '#3fa37a' : '#e5484d', variacao(t.lucro, tp?.lucro), 'Faturamento menos gasto em anúncios. Não desconta taxas, impostos nem custo de produto.')}
      ${kpi('ROAS', fmtRoas(t.roas), 'gauge', '#9c8cff', variacao(t.roas, tp?.roas), 'Faturamento dividido pelo gasto. Abaixo de 1x, a operação perde dinheiro.')}
      ${kpi('Vendas', t.vendas.toLocaleString('pt-BR'), 'shopping-bag', '#d4a646', variacao(t.vendas, tp?.vendas))}
      ${kpi('CPA', t.cpa == null ? '—' : brl(t.cpa), 'target', '#46a5b8', variacao(t.cpa, tp?.cpa, true), 'Custo por venda: gasto dividido pelas vendas.')}
    </div>
    <section class="bloco ops-graf">
      <div class="bloco-h">${ic('chart-column')}Faturamento e gasto por dia
        <span class="legenda"><i style="background:${COR_RECEITA}"></i>Faturamento<i style="background:${COR_GASTO}"></i>Gasto</span>
        <button class="mini" title="Ver em tabela" onclick="document.getElementById('ops-tab-dias').toggleAttribute('hidden')">${ic('table-2')}</button></div>
      ${graficoDias(ls, ini, fim)}
    </section>
    <div class="ops-grid">
      <section class="bloco"><div class="bloco-h">${ic('layers')}Operações<span class="n">${ops.lista.length}</span></div>${cartoesOps(ini, fim)}</section>
      <section class="bloco"><div class="bloco-h">${ic('megaphone')}Campanhas no período</div>${tabelaCampanhas(ls)}</section>
    </div>`}
    <div class="ops-grid">
      <section class="bloco"><div class="bloco-h">${ic('file-up')}Relatórios importados<span class="n">${ops.lotes.length}</span></div>${listaLotes()}</section>
      <section class="bloco"><div class="bloco-h">${ic('plug')}Conexão direta com as plataformas</div>${conexoes()}</section>
    </div>
  </div>`;
  ligarDica();
  icones();
  const gw = el.querySelector('.graf-wrap'); if (gw) gw.scrollLeft = gw.scrollWidth;   // no celular, começa nos dias mais recentes
}
function opsVazio() {
  return `<div class="ops-vazio">${ic('chart-no-axes-combined')}<h3>Suas operações num lugar só</h3>
    <p>Exporte o relatório da UTMify, do Gerenciador de Anúncios ou da plataforma de vendas (CSV ou Excel) e importe aqui. O app reconhece as colunas de data, gasto, faturamento, vendas e campanha, e junta tudo por operação.</p>
    <div class="ops-passos"><div><b>1</b>Crie uma operação (ex.: "Consórcio", "Oferta EUA")</div><div><b>2</b>Exporte o relatório por dia na plataforma</div><div><b>3</b>Importe e confira as colunas</div></div>
    <button class="btn btn-primary" onclick="${ops.lista.length ? "document.getElementById('ops-arq').click()" : 'abrirOperacao()'}">${ic(ops.lista.length ? 'upload' : 'plus')}${ops.lista.length ? 'Importar o primeiro relatório' : 'Criar a primeira operação'}</button></div>`;
}

// gráfico: barras agrupadas por dia, uma escala só, dica ao passar o mouse
function graficoDias(ls, ini, fim) {
  if (ini === '0000') { const ds = ls.map(l => l.data).sort(); ini = ds[0]; fim = ds.at(-1); }
  const dias = []; for (let d = new Date(ini + 'T12:00'); d <= new Date(fim + 'T12:00'); d.setDate(d.getDate() + 1)) dias.push(d.toISOString().slice(0, 10));
  if (dias.length > 120) dias.splice(0, dias.length - 120);
  const por = Object.fromEntries(dias.map(d => [d, { r: 0, g: 0, v: 0 }]));
  ls.forEach(l => { if (por[l.data]) { por[l.data].r += l.receita || 0; por[l.data].g += l.gasto || 0; por[l.data].v += l.vendas || 0; } });
  const max = Math.max(1, ...dias.flatMap(d => [por[d].r, por[d].g]));
  const bruto = max / 4, mag = 10 ** Math.floor(Math.log10(bruto)), passo = [1, 2, 2.5, 5, 10].map(f => f * mag).find(x => x >= bruto), topo = passo * 4;
  const W = 900, H = 230, E = 56, B = 26, C = 10, larg = (W - E - 8) / dias.length, bw = Math.max(2, Math.min(18, (larg - 4) / 2 - 1));
  const y = v => C + (H - C - B) * (1 - v / topo);
  const barra = (x, v, cor) => { const h = Math.max(v > 0 ? 2 : 0, (H - B) - y(v)); const r = Math.min(4, bw / 2, h); return h ? `<path d="M${x},${H - B} v${-(h - r)} q0,${-r} ${r},${-r} h${bw - 2 * r} q${r},0 ${r},${r} v${h - r} z" fill="${cor}"/>` : ''; };
  const linhasGrade = [0, .25, .5, .75, 1].map(f => `<line x1="${E}" x2="${W - 8}" y1="${y(topo * f)}" y2="${y(topo * f)}" class="grade"/><text x="${E - 8}" y="${y(topo * f) + 4}" class="eixo" text-anchor="end">${brlCurto(topo * f)}</text>`).join('');
  const cada = Math.ceil(dias.length / 10);
  const corpo = dias.map((d, i) => {
    const x0 = E + i * larg + (larg - (bw * 2 + 2)) / 2, p = por[d];
    return `<g class="dia" data-d="${d}" data-r="${p.r}" data-g="${p.g}" data-v="${p.v}"><rect x="${E + i * larg}" y="${C}" width="${larg}" height="${H - C - B}" class="alvo"/>${barra(x0, p.r, COR_RECEITA)}${barra(x0 + bw + 2, p.g, COR_GASTO)}${i % cada === 0 ? `<text x="${E + i * larg + larg / 2}" y="${H - 8}" class="eixo" text-anchor="middle">${dataBR(d)}</text>` : ''}</g>`;
  }).join('');
  const tabela = `<table class="ops-tab" id="ops-tab-dias" hidden><thead><tr><th>Dia</th><th>Faturamento</th><th>Gasto</th><th>Lucro</th><th>Vendas</th></tr></thead><tbody>${dias.filter(d => por[d].r || por[d].g).reverse().map(d => `<tr><td>${dataBR(d)}</td><td>${brl(por[d].r)}</td><td>${brl(por[d].g)}</td><td class="${por[d].r - por[d].g < 0 ? 'neg' : ''}">${brl(por[d].r - por[d].g)}</td><td>${por[d].v}</td></tr>`).join('')}</tbody></table>`;
  return `<div class="graf-wrap"><svg viewBox="0 0 ${W} ${H}" class="graf" role="img" aria-label="Faturamento e gasto por dia">${linhasGrade}<line x1="${E}" x2="${W - 8}" y1="${H - B}" y2="${H - B}" class="base"/>${corpo}</svg><div class="dica" id="ops-dica"></div></div>${tabela}`;
}
function ligarDica() {
  const dica = document.getElementById('ops-dica'); if (!dica) return;
  document.querySelectorAll('.graf .dia').forEach(g => {
    g.onmouseenter = () => {
      const { d, r, g: ga, v } = g.dataset, luc = r - ga;
      dica.innerHTML = `<b>${new Date(d + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })}</b>
        <div><i style="background:${COR_RECEITA}"></i>Faturamento<span>${brl(+r)}</span></div><div><i style="background:${COR_GASTO}"></i>Gasto<span>${brl(+ga)}</span></div>
        <div class="sep">Lucro<span class="${luc < 0 ? 'neg' : ''}">${brl(luc)}</span></div><div>Vendas<span>${v}</span></div><div>ROAS<span>${+ga ? fmtRoas(r / ga) : '—'}</span></div>`;
      dica.classList.add('on'); g.classList.add('on');
      const caixa = g.closest('.graf-wrap').getBoundingClientRect(), alvo = g.querySelector('.alvo').getBoundingClientRect();
      let x = alvo.right - caixa.left + 8; if (x + 190 > caixa.width) x = alvo.left - caixa.left - 198;
      dica.style.left = Math.max(0, x) + 'px';
    };
    g.onmouseleave = () => { dica.classList.remove('on'); g.classList.remove('on'); };
  });
}
function cartoesOps(ini, fim) {
  if (!ops.lista.length) return `<p class="ops-nada">Nenhuma operação. <a onclick="abrirOperacao()">Criar uma</a></p>`;
  return ops.lista.map(o => {
    const t = somar(ops.linhas.filter(l => l.op === o.id && l.data >= ini && l.data <= fim)), tp = topicoDe(o.topico);
    return `<div class="op-card" style="--oc:${o.cor}">
      <div class="op-top"><span class="op-dot"></span><b>${esc(o.nome)}</b>${tp ? `<button class="chip" onclick="currentTopic='${tp.id}';openView('topico')">${ic(tp.icon)}${esc(tp.name)}</button>` : ''}<span class="grow"></span>
        <span class="roas ${t.roas == null ? '' : t.roas < 1 ? 'ruim' : t.roas < 1.5 ? 'medio' : 'bom'}">${t.roas == null ? 'sem gasto' : 'ROAS ' + fmtRoas(t.roas)}</span>
        <button class="mini" title="Editar operação" onclick="abrirOperacao('${o.id}')">${ic('pencil')}</button></div>
      <div class="op-nums"><div><small>Faturamento</small>${brl(t.receita)}</div><div><small>Gasto</small>${brl(t.gasto)}</div><div><small>Lucro</small><span class="${t.lucro < 0 ? 'neg' : ''}">${brl(t.lucro)}</span></div><div><small>Vendas</small>${t.vendas}</div></div>
      ${(o.links || []).length ? `<div class="op-links">${o.links.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener" class="chip">${ic('external-link')}${esc(l.nome || 'Link')}</a>`).join('')}</div>` : ''}
    </div>`;
  }).join('');
}
function tabelaCampanhas(ls) {
  const por = {};
  ls.forEach(l => { const k = (l.campanha || '(sem campanha)') + '|' + l.op; (por[k] ||= { nome: l.campanha || '(sem campanha)', op: l.op, ls: [] }).ls.push(l); });
  const linhas = Object.values(por).map(c => ({ ...c, ...somar(c.ls) })).sort((a, b) => b.gasto - a.gasto || b.receita - a.receita).slice(0, 25);
  if (!linhas.length) return `<p class="ops-nada">Nada no período.</p>`;
  return `<div class="tab-rolo"><table class="ops-tab"><thead><tr><th>Campanha</th><th>Gasto</th><th>Faturamento</th><th>Vendas</th><th>ROAS</th><th>CPA</th></tr></thead><tbody>${linhas.map(c => `<tr>
    <td><span class="op-dot" style="--oc:${opDe(c.op)?.cor || '#888'}"></span>${esc(c.nome)}${c.gasto > 0 && !c.vendas ? `<span class="alerta-mini" title="Gastou sem vender no período">${ic('triangle-alert')}</span>` : ''}</td>
    <td>${brl(c.gasto)}</td><td>${brl(c.receita)}</td><td>${c.vendas}</td><td class="${c.roas != null && c.roas < 1 ? 'neg' : ''}">${fmtRoas(c.roas)}</td><td>${c.cpa == null ? '—' : brl(c.cpa)}</td></tr>`).join('')}</tbody></table></div>`;
}
function listaLotes() {
  if (!ops.lotes.length) return `<p class="ops-nada">Nenhum relatório ainda.</p>`;
  return ops.lotes.slice().reverse().map(l => `<div class="arq"><div class="arq-ic">${ic(l.fonte === 'Manual' ? 'pencil-line' : 'file-spreadsheet')}</div>
    <div class="arq-txt"><b>${esc(l.arquivo)}</b><small>${esc(l.fonte)} · ${esc(opDe(l.op)?.nome || '—')} · ${l.n} linha(s) · ${dataBR(l.ini)} a ${dataBR(l.fim)}</small></div>
    <button class="mini" title="Apagar este relatório" onclick="apagarLote('${l.id}')">${ic('trash-2')}</button></div>`).join('');
}
function conexoes() {
  return `<div class="conexoes"><p>Ligar a UTMify, o Meta Ads ou a Hotmart direto aqui exige um pequeno servidor intermediário: essas plataformas não deixam o navegador chamar a API delas e o token de acesso não pode ficar num site público. Até lá, o caminho seguro é exportar o relatório e importar.</p>
    <div class="fontes">${['UTMify', 'Meta Ads', 'Google Ads', 'Hotmart', 'Kiwify', 'TikTok Ads'].map(f => `<span class="chip">${ic('file-down')}${f}<em>CSV</em></span>`).join('')}</div>
    <p class="dica-txt">${ic('lightbulb')}Exporte <b>por dia</b> (quebra diária) e com a coluna de campanha. Reimportar o mesmo período substitui os números antigos, sem duplicar.</p></div>`;
}

// ── modal genérico desta tela ──
function opsModal(html) {
  let m = document.getElementById('ops-modal');
  if (!m) { m = document.createElement('div'); m.className = 'modal-overlay'; m.id = 'ops-modal'; m.innerHTML = '<div class="modal modal-wide" id="ops-modal-box"></div>'; m.onclick = e => { if (e.target === m) closeModal('ops-modal'); }; document.body.appendChild(m); }
  document.getElementById('ops-modal-box').innerHTML = html;
  showModal('ops-modal'); icones();
}
const cabModal = t => `<div class="modal-head"><div class="modal-title">${t}</div><button class="tb-icon" onclick="closeModal('ops-modal')" title="Fechar">${ic('x')}</button></div>`;
const selOps = (id, atual) => `<select id="${id}">${ops.lista.map(o => `<option value="${o.id}" ${o.id === atual ? 'selected' : ''}>${esc(o.nome)}</option>`).join('')}</select>`;

function abrirOperacao(id) {
  const o = opDe(id) || { nome: '', cor: CORES_OP[ops.lista.length % CORES_OP.length], topico: currentTopic || '', links: [] };
  opsModal(`${cabModal(id ? 'Editar operação' : 'Nova operação')}
    <label>Nome</label><input type="text" id="op-nome" value="${esc(o.nome)}" placeholder="Ex.: Consórcio, Oferta EUA, Loja X" />
    <label>Cor</label><div class="cores">${CORES_OP.map(c => `<button class="cor ${c === o.cor ? 'on' : ''}" style="background:${c}" data-c="${c}" onclick="this.parentNode.querySelectorAll('.cor').forEach(b=>b.classList.remove('on'));this.classList.add('on')"></button>`).join('')}</div>
    <label>Tópico ligado (opcional)</label><select id="op-topico"><option value="">Nenhum</option>${topics.map(t => `<option value="${t.id}" ${t.id === o.topico ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
    <label>Links das campanhas ativas e painéis (um por linha: nome | link)</label>
    <textarea id="op-links" placeholder="Campanha Black Friday | https://adsmanager.facebook.com/...&#10;Painel UTMify | https://app.utmify.com.br/...">${esc((o.links || []).map(l => `${l.nome} | ${l.url}`).join('\n'))}</textarea>
    <div class="modal-footer">${id ? `<button class="btn btn-ghost perigo" onclick="apagarOperacao('${id}')">${ic('trash-2')}Apagar</button>` : ''}<span class="grow"></span>
      <button class="btn btn-ghost" onclick="closeModal('ops-modal')">Cancelar</button><button class="btn btn-primary" onclick="salvarOperacao('${id || ''}')">Salvar</button></div>`);
  setTimeout(() => document.getElementById('op-nome').focus(), 50);
}
function salvarOperacao(id) {
  const nome = document.getElementById('op-nome').value.trim();
  if (!nome) return showToast('Dê um nome à operação');
  const links = document.getElementById('op-links').value.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const [a, b] = l.includes('|') ? l.split('|').map(x => x.trim()) : ['', l];
    return { nome: a || b.replace(/^https?:\/\/(www\.)?/, '').split('/')[0], url: /^https?:\/\//.test(b) ? b : 'https://' + b };
  });
  const dados = { nome, cor: document.querySelector('#ops-modal .cor.on')?.dataset.c || CORES_OP[0], topico: document.getElementById('op-topico').value, links };
  if (id) Object.assign(opDe(id), dados); else ops.lista.push({ id: 'op_' + Date.now(), ...dados });
  salvarOps(); closeModal('ops-modal'); renderOperacoes(); showToast('Operação salva');
}
function apagarOperacao(id) {
  const n = ops.linhas.filter(l => l.op === id).length;
  if (!confirm(`Apagar a operação "${opDe(id).nome}" e ${n} linha(s) de dados dela?`)) return;
  ops.lista = ops.lista.filter(o => o.id !== id); ops.linhas = ops.linhas.filter(l => l.op !== id); ops.lotes = ops.lotes.filter(l => l.op !== id);
  if (opsFiltro.op === id) opsFiltro.op = '';
  salvarOps(); closeModal('ops-modal'); renderOperacoes();
}

// importar: lê, mostra as colunas reconhecidas e uma prévia, e só grava depois da confirmação
async function importarRelatorio(file) {
  if (!file) return;
  if (!ops.lista.length) { showToast('Crie uma operação antes de importar'); return abrirOperacao(); }
  let linhas;
  try { linhas = await lerArquivo(file); } catch (e) { console.error(e); return showToast(/xls/i.test(file.name) ? 'Não consegui abrir o Excel. Salve como CSV e tente de novo.' : 'Não consegui ler o arquivo'); }
  const iCab = linhas.slice(0, 15).findIndex(l => l.filter(x => String(x).trim()).length >= 2 && Object.keys(mapearColunas(l)).length >= 2);
  if (iCab < 0) return showToast('Não achei o cabeçalho com data e valores nesse arquivo');
  const cab = linhas[iCab].map(x => String(x).trim()), corpo = linhas.slice(iCab + 1).filter(l => l.some(x => String(x).trim()));
  const mapa = mapearColunas(cab);
  opsImport = { arquivo: file.name, cab, corpo };
  const amostra = corpo.slice(0, 30).flat().join(' ');
  const moeda = /US\$|USD|(^|[^R])\$\s?\d/.test(amostra) || /usd/i.test(cab.join(' ')) ? 'USD' : /€|EUR/.test(amostra + cab.join(' ')) ? 'EUR' : /£|GBP/.test(amostra + cab.join(' ')) ? 'GBP' : '';
  const fonte = adivinharFonte(file.name, cab), porVenda = mapa.vendas == null && mapa.receita != null && mapa.gasto == null;
  const opc = sel => `<option value="">— nenhuma —</option>` + cab.map((h, i) => `<option value="${i}" ${sel === i ? 'selected' : ''}>${esc(h || 'Coluna ' + (i + 1))}</option>`).join('');
  opsModal(`${cabModal('Importar relatório')}
    <p class="modal-desc"><b>${esc(file.name)}</b> · ${corpo.length} linha(s). Confira se cada campo pegou a coluna certa.</p>
    <div class="imp-grid">
      <div><label>Operação</label>${selOps('imp-op', opsFiltro.op || ops.lista[0].id)}</div>
      <div><label>Origem</label><select id="imp-fonte">${FONTES.map(f => `<option ${f === fonte ? 'selected' : ''}>${f}</option>`).join('')}</select></div>
      ${CAMPOS.map(([c, rot]) => `<div><label>${rot}</label><select data-campo="${c}" onchange="previaImport()">${opc(mapa[c])}</select></div>`).join('')}
    </div>
    <div class="imp-grid"><div><label>Cotação para converter em reais</label><input type="text" inputmode="decimal" id="imp-cambio" value="1" oninput="previaImport()" /></div>
      <div class="imp-moeda">${moeda ? `${ic('circle-dollar-sign')}<span>Os valores parecem estar em <b>${moeda}</b>. Ponha a cotação do dia (ex.: 5,40) para somar com o resto em reais.</span>` : 'Deixe 1 se o relatório já está em reais.'}</div></div>
    <label class="check"><input type="checkbox" id="imp-porvenda" ${porVenda ? 'checked' : ''} onchange="previaImport()" />Cada linha é uma venda (relatório de plataforma de vendas)</label>
    <label class="check"><input type="checkbox" id="imp-subst" checked />Substituir o que já existe desta origem e operação nas mesmas datas</label>
    <div id="imp-previa"></div>
    <div class="modal-footer"><span class="grow"></span><button class="btn btn-ghost" onclick="closeModal('ops-modal')">Cancelar</button><button class="btn btn-primary" onclick="confirmarImport()">${ic('check')}Importar</button></div>`);
  previaImport();
}
function linhasDoImport() {
  const m = {}; document.querySelectorAll('#ops-modal [data-campo]').forEach(s => { if (s.value !== '') m[s.dataset.campo] = +s.value; });
  const porVenda = document.getElementById('imp-porvenda').checked, cambio = numero(document.getElementById('imp-cambio').value) || 1;
  let descartadas = 0, semData = 0;
  const out = opsImport.corpo.map(l => {
    const data = dataISO(l[m.data]);
    if (!data) { semData++; return null; }
    if (m.status != null && RUINS.test(norm(l[m.status]))) { descartadas++; return null; }
    const r = { data, campanha: m.campanha != null ? String(l[m.campanha]).trim() : '', gasto: m.gasto != null ? numero(l[m.gasto]) * cambio : 0, receita: m.receita != null ? numero(l[m.receita]) * cambio : 0,
      vendas: m.vendas != null ? numero(l[m.vendas]) : porVenda ? 1 : 0, cliques: m.cliques != null ? numero(l[m.cliques]) : 0, impressoes: m.impressoes != null ? numero(l[m.impressoes]) : 0 };
    return r.gasto || r.receita || r.vendas || r.cliques ? r : null;
  }).filter(Boolean);
  return { out, descartadas, semData, m };
}
function previaImport() {
  const { out, descartadas, semData, m } = linhasDoImport(), t = somar(out), el = document.getElementById('imp-previa');
  const ds = out.map(l => l.data).sort();
  el.innerHTML = `<div class="imp-resumo ${out.length ? '' : 'vazio'}">
    ${m.data == null ? `<b>${ic('triangle-alert')}Escolha a coluna de data.</b>` : out.length ? `<b>${out.length} linha(s) válidas</b> de ${dataBR(ds[0])} a ${dataBR(ds.at(-1))} · Faturamento ${brl(t.receita)} · Gasto ${brl(t.gasto)} · ${t.vendas} venda(s)` : `<b>${ic('triangle-alert')}Nenhuma linha com valores.</b> Confira as colunas.`}
    ${descartadas ? `<small>${descartadas} venda(s) reembolsada(s), canceladas ou pendentes ficaram de fora.</small>` : ''}${semData && m.data != null ? `<small>${semData} linha(s) sem data reconhecível (totais ou rodapé) foram ignoradas.</small>` : ''}</div>
    ${out.length ? `<div class="tab-rolo curta"><table class="ops-tab"><thead><tr><th>Data</th><th>Campanha</th><th>Gasto</th><th>Faturamento</th><th>Vendas</th></tr></thead><tbody>${out.slice(0, 5).map(l => `<tr><td>${dataBR(l.data)}</td><td>${esc(l.campanha || '—')}</td><td>${brl(l.gasto)}</td><td>${brl(l.receita)}</td><td>${l.vendas}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
  icones();
}
function confirmarImport() {
  const { out } = linhasDoImport();
  if (!out.length) return showToast('Nada para importar');
  const op = document.getElementById('imp-op').value, fonte = document.getElementById('imp-fonte').value;
  const ds = out.map(l => l.data).sort(), ini = ds[0], fim = ds.at(-1), lote = 'l_' + Date.now();
  let removidas = 0;
  if (document.getElementById('imp-subst').checked) {
    const antes = ops.linhas.length;
    ops.linhas = ops.linhas.filter(l => !(l.op === op && l.fonte === fonte && l.data >= ini && l.data <= fim));
    removidas = antes - ops.linhas.length;
    ops.lotes.forEach(x => { if (x.op === op && x.fonte === fonte) x.n = ops.linhas.filter(l => l.lote === x.id).length; });
    ops.lotes = ops.lotes.filter(x => x.n > 0);
  }
  out.forEach(l => ops.linhas.push({ ...l, op, fonte, lote }));
  ops.lotes.push({ id: lote, arquivo: opsImport.arquivo, fonte, op, n: out.length, ini, fim, em: hojeISO() });
  salvarOps(); opsImport = null; closeModal('ops-modal');
  opsFiltro.op = ''; renderOperacoes();
  showToast(`${out.length} linha(s) importadas${removidas ? `, ${removidas} antigas substituídas` : ''}`);
}
function apagarLote(id) {
  const l = ops.lotes.find(x => x.id === id);
  if (!confirm(`Apagar os ${l.n} registro(s) de "${l.arquivo}"?`)) return;
  ops.linhas = ops.linhas.filter(x => x.lote !== id); ops.lotes = ops.lotes.filter(x => x.id !== id);
  salvarOps(); renderOperacoes();
}
function abrirLancamento() {
  if (!ops.lista.length) return abrirOperacao();
  opsModal(`${cabModal('Lançar resultado do dia')}
    <div class="imp-grid">
      <div><label>Operação</label>${selOps('lc-op', opsFiltro.op || ops.lista[0].id)}</div>
      <div><label>Data</label><input type="date" id="lc-data" value="${hojeISO(-1)}" /></div>
      <div><label>Gasto em anúncios (R$)</label><input type="text" inputmode="decimal" id="lc-gasto" placeholder="0,00" /></div>
      <div><label>Faturamento (R$)</label><input type="text" inputmode="decimal" id="lc-receita" placeholder="0,00" /></div>
      <div><label>Vendas</label><input type="text" inputmode="numeric" id="lc-vendas" placeholder="0" /></div>
      <div><label>Campanha (opcional)</label><input type="text" id="lc-camp" placeholder="Nome da campanha" /></div>
    </div>
    <div class="modal-footer"><span class="grow"></span><button class="btn btn-ghost" onclick="closeModal('ops-modal')">Cancelar</button><button class="btn btn-primary" onclick="salvarLancamento()">Lançar</button></div>`);
}
function salvarLancamento() {
  const g = id => document.getElementById(id).value;
  const l = { op: g('lc-op'), data: g('lc-data'), campanha: g('lc-camp').trim(), gasto: numero(g('lc-gasto')), receita: numero(g('lc-receita')), vendas: numero(g('lc-vendas')), cliques: 0, impressoes: 0, fonte: 'Manual' };
  if (!l.data || !(l.gasto || l.receita || l.vendas)) return showToast('Preencha a data e algum valor');
  let lote = ops.lotes.find(x => x.fonte === 'Manual' && x.op === l.op);
  if (!lote) { lote = { id: 'l_' + Date.now(), arquivo: 'Lançamentos à mão', fonte: 'Manual', op: l.op, n: 0, ini: l.data, fim: l.data, em: hojeISO() }; ops.lotes.push(lote); }
  lote.n++; lote.ini = l.data < lote.ini ? l.data : lote.ini; lote.fim = l.data > lote.fim ? l.data : lote.fim;
  ops.linhas.push({ ...l, lote: lote.id });
  salvarOps(); closeModal('ops-modal'); renderOperacoes(); showToast('Lançado');
}

// ── para o chat de ideias ──
function resumoOperacoes(nomeOp, dias = 30) {
  const o = nomeOp ? ops.lista.find(x => norm(x.nome) === norm(nomeOp)) || ops.lista.find(x => norm(x.nome).includes(norm(nomeOp))) : null;
  if (nomeOp && !o) return { erro: `operação "${nomeOp}" não existe. Operações: ${ops.lista.map(x => x.nome).join(', ') || 'nenhuma'}` };
  const ini = hojeISO(-(dias - 1)), fim = hojeISO(), ls = opsLinhas(ini, fim, o?.id || '');
  const antes = somar(opsLinhas(hojeISO(-(2 * dias - 1)), hojeISO(-dias), o?.id || ''));
  const r2 = x => x == null ? null : Math.round(x * 100) / 100;
  const pack = t => ({ faturamento: r2(t.receita), gasto: r2(t.gasto), lucro: r2(t.lucro), roas: r2(t.roas), vendas: t.vendas, cpa: r2(t.cpa), ticket_medio: r2(t.ticket) });
  const porDia = {}; ls.forEach(l => { const d = porDia[l.data] ||= { faturamento: 0, gasto: 0, vendas: 0 }; d.faturamento += l.receita; d.gasto += l.gasto; d.vendas += l.vendas; });
  const camp = {}; ls.forEach(l => (camp[l.campanha || '(sem campanha)'] ||= []).push(l));
  return {
    periodo: `${ini} a ${fim}`, aviso: 'Lucro = faturamento - gasto em anúncios. Não inclui taxas, impostos nem custo do produto.',
    ultima_data_com_dados: ops.linhas.filter(l => !o || l.op === o.id).reduce((m, l) => l.data > m ? l.data : m, '') || null,
    total: pack(somar(ls)), periodo_anterior: pack(antes),
    por_operacao: (o ? [o] : ops.lista).map(x => ({ nome: x.nome, ...pack(somar(ls.filter(l => l.op === x.id))), links: x.links })),
    campanhas: Object.entries(camp).map(([n, xs]) => ({ campanha: n, ...pack(somar(xs)) })).sort((a, b) => b.gasto - a.gasto).slice(0, 20),
    por_dia: Object.entries(porDia).sort().slice(-31).map(([d, v]) => ({ dia: d, faturamento: r2(v.faturamento), gasto: r2(v.gasto), vendas: v.vendas })),
    origens_importadas: [...new Set(ops.lotes.filter(l => !o || l.op === o.id).map(l => l.fonte))],
  };
}
function criarOperacaoPeloChat(nome, links, topico) {
  let o = ops.lista.find(x => norm(x.nome) === norm(nome));
  const tp = topico ? topics.find(t => norm(t.name) === norm(topico)) : null;
  if (!o) { o = { id: 'op_' + Date.now(), nome: nome.trim(), cor: CORES_OP[ops.lista.length % CORES_OP.length], topico: tp?.id || '', links: [] }; ops.lista.push(o); }
  (links || []).forEach(l => { if (l?.url && !o.links.some(x => x.url === l.url)) o.links.push({ nome: l.nome || l.url, url: l.url }); });
  if (tp) o.topico = tp.id;
  salvarOps();
  return o;
}
function resumoOpsCheckin() {
  if (!ops.linhas.length) return '';
  const ontem = somar(opsLinhas(hojeISO(-1), hojeISO(-1), '')), ult = ops.linhas.reduce((m, l) => l.data > m ? l.data : m, '');
  if (ult < hojeISO(-1)) return `**Operações:** os dados mais novos são de ${dataBR(ult)}. Importe os relatórios de ontem.`;
  return `**Operações ontem:** faturamento ${brl(ontem.receita)}, gasto ${brl(ontem.gasto)}, lucro ${brl(ontem.lucro)}, ROAS ${fmtRoas(ontem.roas)}, ${ontem.vendas} venda(s).`;
}
