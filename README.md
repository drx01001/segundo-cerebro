# 🧠 Segundo Cérebro

Organização pessoal que abre no navegador, no PC e no celular, sem instalar nada e sem conta.

- **Tópicos** na barra lateral (Consórcio, Pessoal, Digital…). Dá para criar, renomear e apagar.
- **Esteira** por tópico, com 5 colunas: 💡 Ideias → 📌 Falta fazer → ⚙️ Em processo → ⏸️ Pausadas → ✅ Finalizadas.
  Arraste os cartões com o mouse ou com o dedo (no celular, segure e arraste).
- **Urgência** (🔴 Urgente, 🟠 Alta, 🟡 Média, 🟢 Baixa): em cada coluna, os mais urgentes ficam no topo.
- **Hoje**: tarefas atrasadas, do dia, urgentes sem data e dos próximos 7 dias. O título da aba mostra quantas há para hoje. No primeiro clique, o navegador pede permissão para avisar das tarefas do dia.
- **Calendário** do mês. Clique num dia para criar uma tarefa e arraste a tarefa para trocar a data.
- **Google Agenda**: em Ajustes, cole o ID do cliente OAuth (o passo a passo está na própria tela) e conecte sua conta. A partir daí, cada tarefa com data vira um evento na sua agenda, com o lembrete do celular e a cor da urgência, e seus compromissos aparecem no Hoje e no Calendário. Sem conta ligada, o botão de agenda abre o evento pronto para você salvar.
- **Visual**: identidade "Ônix & Ouro", com títulos em Fraunces, texto em Inter e ícones Lucide. As 8 capas motivacionais foram desenhadas por `ferramentas/gerar_capas.py`, sem imagens de terceiros.
- **Cérebro**: páginas de anotação por tópico, com editor rico (digite `/` para inserir blocos), capa e ícone.
- **Backup**: o botão Backup baixa um arquivo `.json`, e o botão Restaurar backup traz tudo de volta.

Os dados ficam guardados **só no navegador** em que você usa (localStorage). Para levar para outro aparelho, faça o backup lá e restaure aqui.

## Como foi feito

Baseado no [Luminary](https://github.com/Gokul-S-2509/luminary-workspace), de Gokul S, com licença MIT (veja `LICENSE`).

- `luminary.html`: o original, sem alterações.
- `js/cerebro.js`: a camada própria (tópicos, esteira, urgência, Hoje, calendário, arraste por toque, menu no celular).
- `js/google.js`: a ligação com o Google Agenda (Google Identity Services e Calendar API). O token fica só na aba aberta.
- `css/tema.css`: a identidade visual.
- `capas/`: as capas motivacionais. Para recriar, rode `python ferramentas/gerar_capas.py`.
- `montar.py`: gera o `index.html` a partir do original, traduz a tela e liga a camada própria. Rode `python montar.py` depois de mexer no `luminary.html`.
