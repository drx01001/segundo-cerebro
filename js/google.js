/* ═══════════════════════════════════════════════
   Google Agenda com VÁRIAS contas (Google Identity Services + Calendar API).
   - Cada tópico pode usar uma conta (ex.: Consórcio na conta de trabalho).
   - Tokens ficam só nesta aba (sessionStorage) e duram ~1 h; a lista de
     contas (só os e-mails) fica no localStorage.
   - Cobrança diária: um evento recorrente "Check-in" na conta principal.
═══════════════════════════════════════════════ */
(function () {
  'use strict';
  const API = 'https://www.googleapis.com/calendar/v3';
  const ESCOPOS = 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/gmail.readonly';
  const COR_URG = { urg: '11', high: '6', med: '5', low: '10' };
  const CORES_CONTA = ['#4285f4', '#e26d8a', '#3fa37a', '#e8913a', '#9c8cff'];

  let contas = JSON.parse(localStorage.getItem('sc_gcontas') || '[]');          // [{email, cor}]
  let tokens = JSON.parse(sessionStorage.getItem('sc_gtokens') || '{}');        // email -> {token, exp}
  let eventosHoje = [], eventosMes = {}, mesCarregado = '';
  let cliente = null, clienteDe = '', aguardando = null;

  // migração da versão de uma conta só
  try { const v = JSON.parse(sessionStorage.getItem('sc_gtoken') || 'null'); if (v?.email && v.exp > Date.now()) { tokens[v.email] = { token: v.token, exp: v.exp }; if (!contas.some(c => c.email === v.email)) contas.push({ email: v.email, cor: CORES_CONTA[0] }); } sessionStorage.removeItem('sc_gtoken'); } catch {}

  const guardar = () => { localStorage.setItem('sc_gcontas', JSON.stringify(contas)); sessionStorage.setItem('sc_gtokens', JSON.stringify(tokens)); };
  const ativa = e => !!tokens[e] && tokens[e].exp > Date.now();
  const conectadas = () => contas.filter(c => ativa(c.email));
  const padrao = () => (contas.find(c => c.email === ajustes.gcontaPadrao) || contas[0])?.email || '';
  const contaDaTarefa = t => topicoDe(t.topic)?.gconta || padrao();

  window.gEstado = () => ({ conectado: conectadas().length > 0, auto: ajustes.autoSync !== false, eventosHoje, eventosMes, contas: contas.map(c => ({ ...c, ativa: ativa(c.email) })), padrao: padrao() });
  window.gContas = () => contas.map(c => ({ ...c, ativa: ativa(c.email) }));

  function pegarCliente() {
    if (!window.google?.accounts?.oauth2) { showToast('O Google ainda está carregando. Tente de novo em instantes.'); return null; }
    if (!cliente || clienteDe !== ajustes.clientId) {
      clienteDe = ajustes.clientId;
      cliente = google.accounts.oauth2.initTokenClient({
        client_id: ajustes.clientId, scope: ESCOPOS,
        callback: async r => {
          if (r.error) { showToast('Google: ' + (r.error_description || r.error)); return; }
          const tk = { token: r.access_token, exp: Date.now() + (Number(r.expires_in || 3600) - 60) * 1000 };
          let email = '';
          try { const res = await fetch(API + '/calendars/primary', { headers: { Authorization: 'Bearer ' + tk.token } }); email = (await res.json()).id || ''; } catch {}
          if (!email) { showToast('Não consegui identificar a conta'); return; }
          tokens[email] = tk;
          if (!contas.some(c => c.email === email)) contas.push({ email, cor: CORES_CONTA[contas.length % CORES_CONTA.length] });
          if (!ajustes.gcontaPadrao) { ajustes.gcontaPadrao = email; salvarAjustesLocal(); }
          guardar();
          showToast('Conectada: ' + email);
          await aoConectar(email);
        },
        error_callback: e => showToast('Google: ' + (e?.message || 'janela fechada')),
      });
    }
    return cliente;
  }
  // conta nova (escolhe qual) ou reconectar uma conta já conhecida
  window.gConectar = function (email) {
    if (!ajustes.clientId) { abrirAjustes(); showToast('Cole o ID do cliente do Google para conectar'); return; }
    const c = pegarCliente(); if (!c) return;
    if (email) c.requestAccessToken({ prompt: '', hint: email, login_hint: email });
    else c.requestAccessToken({ prompt: 'select_account consent' });
  };
  window.gReconectarTodas = function () {
    const fora = contas.filter(c => !ativa(c.email));
    if (!fora.length) return gConectar();
    gConectar(fora[0].email);
  };
  window.gRemoverConta = function (email) {
    if (!confirm(`Desligar a conta ${email} deste app?\n\nOs eventos que já estão na agenda dela continuam lá.`)) return;
    if (ativa(email) && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(tokens[email].token, () => {});
    delete tokens[email]; contas = contas.filter(c => c.email !== email);
    topics.forEach(t => { if (t.gconta === email) delete t.gconta; });
    if (ajustes.gcontaPadrao === email) { ajustes.gcontaPadrao = contas[0]?.email || ''; salvarAjustesLocal(); }
    guardar(); saveData(); mesCarregado = ''; gAtualizarUI(); rerender();
  };
  window.desconectarGoogle = () => contas.slice().forEach(c => gRemoverConta(c.email));
  window.gDefinirPadrao = function (email) { ajustes.gcontaPadrao = email; salvarAjustesLocal(); gAtualizarUI(); showToast('Conta principal: ' + email); };

  async function api(email, metodo, caminho, corpo) {
    if (!ativa(email)) throw new Error('conta ' + email + ' desconectada');
    const r = await fetch(API + caminho, { method: metodo, headers: { Authorization: 'Bearer ' + tokens[email].token, 'Content-Type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined });
    if (r.status === 401) { delete tokens[email]; guardar(); gAtualizarUI(); throw new Error('a sessão da conta ' + email + ' expirou'); }
    if (r.status === 204) return null;
    const j = await r.json();
    if (!r.ok) throw new Error(j?.error?.message || r.status);
    return j;
  }

  // Gmail só leitura: usado pelas tarefas que esperam um e-mail (js/email.js)
  window.gGmail = async function (email, caminho) {
    if (!ativa(email)) throw new Error('conta ' + email + ' desconectada');
    const r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me' + caminho, { headers: { Authorization: 'Bearer ' + tokens[email].token } });
    if (r.status === 401) { delete tokens[email]; guardar(); gAtualizarUI(); throw new Error('a sessão da conta ' + email + ' expirou'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((r.status === 403 ? '403 permission ' : '') + (j?.error?.message || r.status));
    return j;
  };

  async function aoConectar(email) {
    gAtualizarUI();
    await carregarHoje();
    mesCarregado = '';
    if (ajustes.autoSync !== false) {
      for (const t of tasks.filter(t => t.due && contaDaTarefa(t) === email && (t.gPendente || (!t.gcalId && t.status !== 'finalizada' && t.due >= hojeISO())))) await enviar(t, true);
    }
    if (ajustes.checkin && email === padrao()) await garantirCheckin();
    rerender();
    window.verificarEmails?.();
  }

  const doApp = it => it.extendedProperties?.private?.sc === '1';
  const hora = it => it.start?.dateTime ? new Date(it.start.dateTime).toTimeString().slice(0, 5) : '';
  async function listar(email, ini, fim) {
    const q = new URLSearchParams({ timeMin: ini.toISOString(), timeMax: fim.toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '250' });
    const j = await api(email, 'GET', '/calendars/primary/events?' + q);
    return (j.items || []).filter(it => !doApp(it) && it.status !== 'cancelled');
  }
  async function carregarHoje() {
    const ini = new Date(); ini.setHours(0, 0, 0, 0);
    const fim = new Date(); fim.setHours(23, 59, 59, 999);
    const todos = [];
    for (const c of conectadas()) {
      try { (await listar(c.email, ini, fim)).forEach(it => todos.push({ titulo: it.summary || '(sem título)', hora: hora(it), local: it.location || '', conta: c.email, cor: c.cor })); }
      catch (e) { console.warn('agenda', c.email, e); }
    }
    eventosHoje = todos.sort((a, b) => (a.hora || '00').localeCompare(b.hora || '00'));
    if (currentView === 'hoje') renderHoje();
  }
  window.gCarregarMes = async function (ano, mes) {
    const chave = ano + '-' + mes + '-' + conectadas().map(c => c.email).join(',');
    if (!conectadas().length || mesCarregado === chave) return;
    mesCarregado = chave;
    const novo = {};
    for (const c of conectadas()) {
      try {
        (await listar(c.email, new Date(ano, mes, 1), new Date(ano, mes + 1, 1))).forEach(it => {
          const d = (it.start?.dateTime ? new Date(it.start.dateTime).toLocaleDateString('sv-SE') : (it.start?.date || ''));
          (novo[d] = novo[d] || []).push({ titulo: it.summary || '(sem título)', hora: hora(it), cor: c.cor });
        });
      } catch (e) { console.warn('agenda', e); }
    }
    eventosMes = novo;
    if (currentView === 'calendar') renderCalendar();
  };

  function corpo(t) {
    const tp = topicoDe(t.topic);
    let start, end;
    if (t.time) {
      const [h, m] = t.time.split(':').map(Number);
      const fimMin = Math.min(h * 60 + m + 60, 23 * 60 + 59);
      start = { dateTime: `${t.due}T${t.time}:00`, timeZone: 'America/Sao_Paulo' };
      end = { dateTime: `${t.due}T${String(Math.floor(fimMin / 60)).padStart(2, '0')}:${String(fimMin % 60).padStart(2, '0')}:00`, timeZone: 'America/Sao_Paulo' };
    } else {
      const p = new Date(t.due + 'T12:00'); p.setDate(p.getDate() + 1);
      start = { date: t.due }; end = { date: p.toLocaleDateString('sv-SE') };
    }
    return {
      summary: (t.status === 'finalizada' ? '✓ ' : '') + t.name + (tp ? ` · ${tp.name}` : ''),
      description: descricaoTarefa(t) + '\n' + location.origin + location.pathname,
      start, end, colorId: COR_URG[t.priority] || '5',
      reminders: { useDefault: true },
      extendedProperties: { private: { sc: '1', scId: String(t.id) } },
    };
  }
  async function enviar(t, quieto) {
    const email = contaDaTarefa(t);
    if (!email || !ativa(email)) { t.gPendente = !!t.due; saveData(); if (!quieto) showToast(email ? `Reconecte a conta ${email} para enviar` : 'Conecte uma conta Google'); return; }
    try {
      // tarefa mudou de conta (tópico trocou): apaga na conta antiga
      if (t.gcalId && t.gcalConta && t.gcalConta !== email && ativa(t.gcalConta)) { await api(t.gcalConta, 'DELETE', '/calendars/primary/events/' + t.gcalId).catch(() => {}); delete t.gcalId; }
      if (!t.due) {
        if (t.gcalId) await api(email, 'DELETE', '/calendars/primary/events/' + t.gcalId).catch(() => {});
        delete t.gcalId; delete t.gcalLink; delete t.gcalConta; delete t.gPendente; saveData(); return;
      }
      const ev = t.gcalId ? await api(email, 'PATCH', '/calendars/primary/events/' + t.gcalId, corpo(t)).catch(e => {
        if (/not found|404|410|deleted/i.test(e.message)) return api(email, 'POST', '/calendars/primary/events', corpo(t));
        throw e;
      }) : await api(email, 'POST', '/calendars/primary/events', corpo(t));
      Object.assign(t, { gcalId: ev.id, gcalLink: ev.htmlLink, gcalConta: email }); delete t.gPendente;
      saveData();
      if (!quieto) showToast('Na agenda de ' + email);
    } catch (e) { t.gPendente = true; saveData(); if (!quieto) showToast('Não consegui enviar: ' + e.message); }
  }
  window.gAoSalvarTarefa = async function (t) {
    if (!contas.length || ajustes.autoSync === false) return;
    if (!t.due && !t.gcalId) return;
    await enviar(t, true); rerender();
  };
  window.gEnviarTarefa = function (id, ev) {
    if (!conectadas().length) return true;
    ev?.preventDefault(); ev?.stopPropagation();
    const t = tasks.find(x => x.id === id);
    if (t) enviar(t).then(rerender);
    return false;
  };
  window.gAoApagarTarefa = function (t) {
    if (t.gcalId && ativa(t.gcalConta || padrao())) api(t.gcalConta || padrao(), 'DELETE', '/calendars/primary/events/' + t.gcalId).catch(() => {});
  };

  // ── cobrança diária: evento recorrente na conta principal ──
  async function garantirCheckin() {
    const email = padrao(); if (!ativa(email)) return;
    const horaC = ajustes.checkinHora || '08:00';
    const corpoC = {
      summary: '🧠 Check-in do Segundo Cérebro',
      description: 'Abra o Hoje, veja o que está atrasado e o que é para hoje. Atualize a esteira e converse com o chat de ideias sobre o que travou.\n\n' + location.origin + location.pathname,
      start: { dateTime: `${hojeISO()}T${horaC}:00`, timeZone: 'America/Sao_Paulo' },
      end: { dateTime: `${hojeISO()}T${horaC.slice(0, 3)}${String(Math.min(59, +horaC.slice(3) + 15)).padStart(2, '0')}:00`, timeZone: 'America/Sao_Paulo' },
      recurrence: ['RRULE:FREQ=DAILY'],
      colorId: '5',
      reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 0 }] },
      extendedProperties: { private: { sc: '1', scCheckin: '1' } },
    };
    try {
      if (ajustes.checkinId && ajustes.checkinConta === email) await api(email, 'PATCH', '/calendars/primary/events/' + ajustes.checkinId, corpoC);
      else { const ev = await api(email, 'POST', '/calendars/primary/events', corpoC); ajustes.checkinId = ev.id; ajustes.checkinConta = email; salvarAjustesLocal(); }
    } catch (e) { if (/not found|404|410/i.test(e.message)) { ajustes.checkinId = ''; salvarAjustesLocal(); return garantirCheckin(); } showToast('Check-in: ' + e.message); }
  }
  async function removerCheckin() {
    if (!ajustes.checkinId) return;
    const email = ajustes.checkinConta || padrao();
    if (ativa(email)) await api(email, 'DELETE', '/calendars/primary/events/' + ajustes.checkinId).catch(() => {});
    ajustes.checkinId = ''; salvarAjustesLocal();
  }
  window.gAplicarCheckin = async function () {
    if (!conectadas().length) return;
    if (ajustes.checkin) { await garantirCheckin(); showToast(`Cobrança diária às ${ajustes.checkinHora || '08:00'} na sua agenda`); }
    else await removerCheckin();
  };

  // ── interface ──
  window.gAtualizarUI = function () {
    const lig = conectadas(), todas = contas.length;
    const card = document.getElementById('sb-google');
    if (card) {
      card.classList.toggle('on', lig.length > 0);
      document.getElementById('g-titulo').textContent = !todas ? 'Conectar Google Agenda' : lig.length === todas ? (todas > 1 ? `${todas} contas Google conectadas` : 'Google Agenda conectada') : 'Reconectar Google Agenda';
      document.getElementById('g-sub').textContent = !todas ? 'Tarefas viram eventos e lembretes' : lig.length ? lig.map(c => c.email).join(', ') : `${todas} conta(s) aguardando`;
    }
    const pill = document.getElementById('aj-g-status');
    if (pill) { pill.textContent = lig.length ? `${lig.length} de ${todas} conectada(s)` : 'Desconectado'; pill.classList.toggle('on', lig.length > 0); }
    const lista = document.getElementById('aj-contas');
    if (lista) {
      lista.innerHTML = contas.map(c => `<div class="conta"><span class="conta-dot" style="background:${c.cor}"></span>
        <div class="conta-txt"><b>${esc(c.email)}</b><small>${ativa(c.email) ? 'conectada' : 'sessão expirada'}${c.email === padrao() ? ' · principal' : ''}</small></div>
        ${ativa(c.email) ? '' : `<button class="btn btn-ghost mini-btn" onclick="gConectar('${c.email}')">Reconectar</button>`}
        ${c.email === padrao() ? '' : `<button class="btn btn-ghost mini-btn" onclick="gDefinirPadrao('${c.email}')">Tornar principal</button>`}
        <button class="mini" title="Remover" onclick="gRemoverConta('${c.email}')"><i data-lucide="x" class="ic"></i></button></div>`).join('') || '<div class="dep-vazio">Nenhuma conta ainda.</div>';
      icones();
    }
  };

  // gancho de teste: só existe rodando no próprio computador (localhost)
  if (location.hostname === 'localhost') window.__gTeste = { token: (email, tk) => { tokens[email] = { token: tk, exp: Date.now() + 36e5 }; } };

  window.addEventListener('load', () => {
    gAtualizarUI();
    if (conectadas().length) carregarHoje();
    setInterval(() => { gAtualizarUI(); if (conectadas().length) carregarHoje(); }, 10 * 60 * 1000);
  });
})();
