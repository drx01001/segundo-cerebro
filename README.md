# 🧠 Segundo Cérebro

Organização pessoal que abre no navegador, no PC e no celular, sem instalar nada e sem conta.

- **Tópicos** na barra lateral (Consórcio, Pessoal, Digital…). Dá para criar, renomear e apagar.
- **Esteira** por tópico, com 5 colunas: 💡 Ideias → 📌 Falta fazer → ⚙️ Em processo → ⏸️ Pausadas → ✅ Finalizadas.
  Arraste os cartões com o mouse ou com o dedo (no celular, segure e arraste).
- **Urgência** (🔴 Urgente, 🟠 Alta, 🟡 Média, 🟢 Baixa): em cada coluna, os mais urgentes ficam no topo.
- **Hoje**: tarefas atrasadas, do dia, urgentes sem data e dos próximos 7 dias. O título da aba mostra quantas há para hoje, e o botão "Ativar avisos" liga a notificação do navegador.
- **Calendário** do mês. Clique num dia para criar uma tarefa e arraste a tarefa para trocar a data.
- **📅 Google Agenda**: cada tarefa com data tem um botão que abre o evento pronto no Google Agenda. É só salvar, e o celular avisa no horário.
- **Cérebro**: páginas de anotação por tópico, com editor rico (digite `/` para inserir blocos), capa e ícone.
- **Backup**: o botão Backup baixa um arquivo `.json`, e o botão Restaurar backup traz tudo de volta.

Os dados ficam guardados **só no navegador** em que você usa (localStorage). Para levar para outro aparelho, faça o backup lá e restaure aqui.

## Como foi feito

Baseado no [Luminary](https://github.com/Gokul-S-2509/luminary-workspace), de Gokul S, com licença MIT (veja `LICENSE`).

- `luminary.html`: o original, sem alterações.
- `js/cerebro.js` e `css/cerebro.css`: a camada própria (tópicos, esteira, urgência, Hoje, Google Agenda, arraste por toque, menu no celular).
- `montar.py`: gera o `index.html` a partir do original, traduz a tela e liga a camada própria. Rode `python montar.py` depois de mexer no `luminary.html`.
