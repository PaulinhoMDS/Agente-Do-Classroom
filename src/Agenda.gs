/**
 * Agente do Classroom — Google Agenda
 *
 * Evento no prazo de cada atividade e lembrete diário das pendências.
 */

function criarEventoDePrazo_(a, linkDoRascunho) {
  if (!a.prazoData) return false;
  var agenda = CalendarApp.getDefaultCalendar();
  var titulo = '📌 Entregar: ' + a.titulo + ' (' + a.turma + ')';
  var descricao = 'Atividade no Classroom: ' + a.link + '\nPedido e rascunho: ' + linkDoRascunho +
    '\n\nCriado pelo seu Agente do Classroom. Quem entrega é você.';
  var evento;
  if (a.temHorario) {
    var inicio = new Date(a.prazoData.getTime() - 30 * 60 * 1000);
    evento = agenda.createEvent(titulo, inicio, a.prazoData, { description: descricao });
    evento.removeAllReminders();
    LEMBRETES_ANTES_DO_PRAZO.forEach(function (m) { evento.addPopupReminder(m); });
  } else {
    evento = agenda.createAllDayEvent(titulo, a.prazoData, { description: descricao });
    evento.removeAllReminders();
    evento.addPopupReminder(15 * 60);   // 9h do dia anterior
  }
  return true;
}

/** Roda sozinho todo dia: lembrete na tela com o que falta entregar. */
function lembreteDiario() {
  var agora = new Date();
  var pendentes = listarAtividades_().filter(function (a) {
    if (a.prazoData && a.prazoData < agora) return false;               // prazo já passou
    if (!a.prazoData && agora - new Date(a.criadaEm) > 14 * 864e5) return false; // sem prazo e antiga
    return !jaEntreguei_(a);
  });
  if (!pendentes.length) return;
  pendentes.sort(function (x, y) { return (x.prazoData || 8.64e15) - (y.prazoData || 8.64e15); });

  var linhas = pendentes.map(function (a) {
    return '• ' + a.titulo + ' (' + a.turma + ') – prazo: ' + a.prazo + '\n  ' + a.link;
  });
  var inicio = new Date(agora.getTime() + 10 * 60 * 1000);
  var fim = new Date(inicio.getTime() + 15 * 60 * 1000);
  var evento = CalendarApp.getDefaultCalendar().createEvent(
    '📚 ' + pendentes.length + (pendentes.length === 1 ? ' atividade pendente' : ' atividades pendentes') + ' no Classroom',
    inicio, fim, { description: linhas.join('\n\n') + '\n\nLembrete diário do seu Agente do Classroom.' });
  evento.removeAllReminders();
  evento.addPopupReminder(5);
}

/** Rode para testar o lembrete diário agora. */
function testarLembreteDiario() { lembreteDiario(); Logger.log('Pronto. Se houver pendências, o lembrete aparece em uns 5 minutos.'); }
