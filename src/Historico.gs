/**
 * Agente do Classroom — Histórico
 *
 * Registra cada atividade numa planilha do Google Sheets.
 */

function planilhaHistorico_() {
  var p = PropertiesService.getUserProperties();
  var id = p.getProperty('PLANILHA_ID');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) { /* foi apagada: cria outra */ } }
  var ss = SpreadsheetApp.create('Histórico do Agente do Classroom');
  ss.getSheets()[0].setName('Histórico').appendRow(COLUNAS_HISTORICO).setFrozenRows(1);
  DriveApp.getFileById(ss.getId()).moveTo(pastaDeRascunhos_());
  p.setProperty('PLANILHA_ID', ss.getId());
  return ss;
}

function registrarHistorico_(a, linkDoRascunho) {
  try {
    planilhaHistorico_().getSheetByName('Histórico').appendRow([
      new Date(), a.turma, a.titulo, a.prazo, linkDoRascunho, a.link,
      a.prazoData ? a.prazoData.toISOString() : '', a.chave]);
  } catch (e) { Logger.log('Não consegui registrar no histórico: ' + e); }
}
