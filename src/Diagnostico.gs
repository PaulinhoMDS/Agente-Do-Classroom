/**
 * Agente do Classroom — Diagnóstico
 *
 * Ajuda a descobrir por que um aviso não chegou.
 */

/**
 * DIAGNÓSTICO: rode esta função se algo não estiver chegando.
 * Ela escreve no "Registro de execução" (embaixo do editor) o que encontrou
 * e cria um evento de teste daqui a 3 minutos, com aviso na tela em 1 minuto.
 */
function diagnostico() {
  var turmas = (Classroom.Courses.list({ studentId: 'me', courseStates: ['ACTIVE'] }).courses) || [];
  Logger.log('1) Turmas ativas encontradas: ' + turmas.length + (turmas.length ? ' (' + turmas.map(function (t) { return t.name; }).join(', ') + ')' : ''));
  var todas = listarAtividades_();
  Logger.log('2) Atividades encontradas: ' + todas.length);
  var vistas = carregarVistas_();
  var novas = todas.filter(function (a) { return !vistas[a.chave]; });
  Logger.log('3) Atividades novas ainda não avisadas: ' + novas.length +
    ' (as que já existiam quando você rodou "instalar" não geram aviso)');
  var agora = new Date();
  var pendentes = todas.filter(function (a) {
    if (a.prazoData && a.prazoData < agora) return false;
    if (!a.prazoData && agora - new Date(a.criadaEm) > 14 * 864e5) return false;
    return !jaEntreguei_(a);
  });
  Logger.log('4) Atividades pendentes para o lembrete diário: ' + pendentes.length +
    (pendentes.length ? '' : ' (por isso o lembrete diário não aparece: só aparece quando há pendências)'));
  var gatilhos = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
  Logger.log('5) Gatilhos automáticos ligados: ' + (gatilhos.join(', ') || 'NENHUM, rode "instalar"'));

  var inicio = new Date(agora.getTime() + 3 * 60 * 1000);
  var ev = CalendarApp.getDefaultCalendar().createEvent('🔔 Teste do Agente do Classroom', inicio,
    new Date(inicio.getTime() + 10 * 60 * 1000), { description: 'Se este aviso apareceu na sua tela, as notificações estão funcionando. Pode apagar este evento.' });
  ev.removeAllReminders();
  ev.addPopupReminder(2);
  Logger.log('6) Criei o evento "Teste do Agente do Classroom" para ' +
    Utilities.formatDate(inicio, Session.getScriptTimeZone(), 'HH:mm') + '. O aviso deve aparecer na tela em cerca de 1 minuto.');
}
