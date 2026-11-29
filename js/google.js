/* ═══════════════════════════════════════════════
   Ligação com o Google Agenda (Google Identity Services + Calendar API).
   Precisa de um "ID do cliente OAuth" do próprio usuário (Ajustes).
   O token fica só nesta aba (sessionStorage) e dura cerca de 1 hora.
═══════════════════════════════════════════════ */
(function () {
  'use strict';
  const API = 'https://www.googleapis.com/calendar/v3';
  const ESCOPOS = 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.readonly';
  const COR_URG = { urg: '11', high: '6', med: '5', low: '10' };   // tomate, tangerina, banana, manjericão
  let token = null, expira = 0, cliente = null, clienteDe = '';
  let email = '', eventosHoje = [], eventosMes = {}, mesCarregado = '';

  try { const s = JSON.parse(sessionStorage.getItem('sc_gtoken') || 'null'); if (s && s.exp > Date.now()) { token = s.token; expira = s.exp; email = s.email || ''; } } catch {}

  const conectado = () => !!token && Date.now() < expira;
  window.gEstado = () => ({ conectado: conectado(), auto: ajustes.autoSync !== false, eventosHoje, eventosMes, email });

  function pegarCliente() {
    if (!window.google?.accounts?.oauth2) { showToast('O Google ainda está carregando. Tente de novo em instantes.'); return null; }
    if (!cliente || clienteDe !== ajustes.clientId) {
      clienteDe = ajustes.clientId;
      cliente = google.accounts.oauth2.initTokenClient({
        client_id: ajustes.clientId,
        scope: ESCOPOS,
        callback: r => {
          if (r.error) { showToast('Google: ' + (r.error_description || r.error)); return; }
          token = r.access_token;
          expira = Date.now() + (Number(r.expires_in || 3600) - 60) * 1000;
          guardar();
          localStorage.setItem('sc_gligado', '1');
          aoConectar();
        },
        error_callback: e => showToast('Google: ' + (e?.message || 'janela fechada')),
      });
    }
    return cliente;
  }
  function guardar() { sessionStorage.setItem('sc_gtoken', JSON.stringify({ token, exp: expira, email })); }

  window.gConectar = function () {
    if (!ajustes.clientId) { abrirAjustes(); showToast('Cole o ID do cliente do Google para conectar'); return; }
    const c = pegarCliente();
    if (c) c.requestAccessToken({ prompt: localStorage.getItem('sc_gligado') ? '' : 'consent' });
  };
  window.desconectarGoogle = function () {
    if (token && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(token, () => {});
    token = null; expira = 0; email = ''; eventosHoje = []; eventosMes = {}; mesCarregado = '';
    sessionStorage.removeItem('sc_gtoken'); localStorage.removeItem('sc_gligado');
    gAtualizarUI(); rerender(); showToast('Google desconectado');
  };

  async function api(metodo, caminho, corpo) {
    if (!conectado()) throw new Error('desconectado');
    const r = await fetch(API + caminho, { method: metodo, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined });
    if (r.status === 401) { token = null; sessionStorage.removeItem('sc_gtoken'); gAtualizarUI(); throw new Error('sessão expirou'); }
    if (r.status === 204) return null;
    const j = await r.json();
    if (!r.ok) throw new Error(j?.error?.message || r.status);
    return j;
  }

  async function aoConectar() {
    try { const cal = await api('GET', '/calendars/primary'); email = cal.id || ''; guardar(); } catch {}
    gAtualizarUI();
    showToast('Google Agenda conectada');
    await carregarHoje();
    mesCarregado = '';
    // manda para a agenda as tarefas com data que ainda não estão lá
    if (ajustes.autoSync !== false) for (const t of tasks.filter(t => t.due && !t.gcalId && t.status !== 'finalizada' && t.due >= hojeISO())) await enviar(t, true);
    rerender();
  }

  const doGoogle = it => it.extendedProperties?.private?.sc === '1';
  const hora = it => it.start?.dateTime ? it.start.dateTime.slice(11, 16) : '';
  async function listar(ini, fim) {
    const q = new URLSearchParams({ timeMin: ini.toISOString(), timeMax: fim.toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '250' });
    const j = await api('GET', '/calendars/primary/events?' + q);
    return (j.items || []).filter(it => !doGoogle(it) && it.status !== 'cancelled');
  }
  async function carregarHoje() {
    if (!conectado()) return;
    try {
      const ini = new Date(); ini.setHours(0, 0, 0, 0);
      const fim = new Date(); fim.setHours(23, 59, 59, 999);
      eventosHoje = (await listar(ini, fim)).map(it => ({ titulo: it.summary || '(sem título)', hora: hora(it), local: it.location || '' }));
      if (currentView === 'hoje') renderHoje();
    } catch (e) { console.warn('agenda', e); }
  }
  window.gCarregarMes = async function (ano, mes) {
    const chave = ano + '-' + mes;
    if (!conectado() || mesCarregado === chave) return;
    mesCarregado = chave;
    try {
      const itens = await listar(new Date(ano, mes, 1), new Date(ano, mes + 1, 1));
      eventosMes = {};
      itens.forEach(it => {
        const d = (it.start?.dateTime || it.start?.date || '').slice(0, 10);
        (eventosMes[d] = eventosMes[d] || []).push({ titulo: it.summary || '(sem título)', hora: hora(it) });
      });
      if (currentView === 'calendar') renderCalendar();
    } catch (e) { mesCarregado = ''; console.warn('agenda', e); }
  };

  function corpo(t) {
    const tp = topicoDe(t.topic);
    let start, end;
    if (t.time) {
      const [h, m] = t.time.split(':').map(Number);
      const f = new Date(2000, 0, 1, h, m + 60);
      const fimDia = f.getDate() !== 1 ? t.due : t.due;
      start = { dateTime: `${t.due}T${t.time}:00`, timeZone: 'America/Sao_Paulo' };
      end = { dateTime: `${fimDia}T${String(f.getHours()).padStart(2, '0')}:${String(f.getMinutes()).padStart(2, '0')}:00`, timeZone: 'America/Sao_Paulo' };
      if (f.getDate() !== 1) end = { dateTime: `${t.due}T23:59:00`, timeZone: 'America/Sao_Paulo' };
    } else {
      const p = new Date(t.due + 'T12:00'); p.setDate(p.getDate() + 1);
      start = { date: t.due };
      end = { date: `${p.getFullYear()}-${String(p.getMonth() + 1).padStart(2, '0')}-${String(p.getDate()).padStart(2, '0')}` };
    }
    return {
      summary: (t.status === 'finalizada' ? '✓ ' : '') + t.name + (tp ? ` · ${tp.name}` : ''),
      description: descricaoTarefa(t),
      start, end,
      colorId: COR_URG[t.priority] || '5',
      reminders: { useDefault: true },
      extendedProperties: { private: { sc: '1', scId: String(t.id) } },
    };
  }
  async function enviar(t, quieto) {
    try {
      if (!t.due) {
        if (t.gcalId) { await api('DELETE', '/calendars/primary/events/' + t.gcalId).catch(() => {}); delete t.gcalId; delete t.gcalLink; saveData(); }
        return;
      }
      const ev = t.gcalId ? await api('PATCH', '/calendars/primary/events/' + t.gcalId, corpo(t)).catch(async e => {
        if (/not found|404|410|deleted/i.test(e.message)) return api('POST', '/calendars/primary/events', corpo(t));
        throw e;
      }) : await api('POST', '/calendars/primary/events', corpo(t));
      t.gcalId = ev.id; t.gcalLink = ev.htmlLink;
      saveData();
      if (!quieto) showToast('Na sua agenda do Google');
    } catch (e) { if (!quieto) showToast('Não consegui enviar ao Google: ' + e.message); }
  }
  window.gAoSalvarTarefa = async function (t) {
    if (!conectado() || ajustes.autoSync === false) return;
    if (!t.due && !t.gcalId) return;
    await enviar(t, true);
    rerender();
  };
  window.gEnviarTarefa = function (id, ev) {
    if (!conectado()) return true;              // sem conta: segue o link de modelo
    ev?.preventDefault(); ev?.stopPropagation();
    const t = tasks.find(x => x.id === id);
    if (t) enviar(t).then(rerender);
    return false;
  };
  window.gAoApagarTarefa = function (t) {
    if (conectado() && t.gcalId) api('DELETE', '/calendars/primary/events/' + t.gcalId).catch(() => {});
  };

  window.gAtualizarUI = function () {
    const ok = conectado();
    const card = document.getElementById('sb-google');
    if (card) {
      card.classList.toggle('on', ok);
      document.getElementById('g-titulo').textContent = ok ? 'Google Agenda conectada' : localStorage.getItem('sc_gligado') ? 'Reconectar Google Agenda' : 'Conectar Google Agenda';
      document.getElementById('g-sub').textContent = ok ? (email || 'Sincronizando suas tarefas') : 'Tarefas viram eventos e lembretes';
    }
    const pill = document.getElementById('aj-g-status');
    if (pill) { pill.textContent = ok ? 'Conectado' : 'Desconectado'; pill.classList.toggle('on', ok); }
    const des = document.getElementById('aj-desconectar');
    if (des) des.style.display = ok ? '' : 'none';
  };

  window.addEventListener('load', () => {
    gAtualizarUI();
    if (conectado()) { carregarHoje(); }
    setInterval(() => { gAtualizarUI(); if (conectado()) carregarHoje(); }, 10 * 60 * 1000);
  });
})();
