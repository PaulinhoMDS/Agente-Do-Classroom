/**
 * Agente do Classroom — Aplicativo da Web
 *
 * Rotas do painel (Painel.html) e da página do pedido (Pedido.html),
 * e as funções chamadas pelo painel com google.script.run.
 * Publicar com "Executar como: Eu" e "Quem pode acessar: Somente eu".
 */

// Publique em Implantar > Nova implantação > Aplicativo da Web
// (Executar como: Eu; Quem pode acessar: Somente eu).
function doGet(e) {
  var docId = e && e.parameter && e.parameter.pedido;
  if (docId) return paginaDoPedido_(docId);
  return HtmlService.createHtmlOutputFromFile('Painel')
    .setTitle('Agente do Classroom')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function urlDoPainel_() {
  try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
}

/** Chamado pelo painel: configurações e as últimas 50 atividades com status. */
function dadosDoPainel() {
  var cfg = configuracoes_();
  var aba = planilhaHistorico_().getSheetByName('Histórico');
  var valores = aba.getLastRow() > 1 ? aba.getRange(2, 1, aba.getLastRow() - 1, COLUNAS_HISTORICO.length).getValues() : [];
  var agora = new Date();
  var linhas = valores.slice(-50).reverse().map(function (v) {
    var partes = String(v[7]).split(':');
    var entregue = jaEntreguei_({ turmaId: partes[0], id: partes[1] });
    var prazo = v[6] ? new Date(v[6]) : null;
    return {
      registrado: Utilities.formatDate(new Date(v[0]), Session.getScriptTimeZone(), 'dd/MM HH:mm'),
      turma: v[1], atividade: v[2], prazo: v[3], rascunho: v[4], classroom: v[5],
      status: entregue ? 'Entregue' : (prazo && prazo < agora ? 'Atrasada' : 'Pendente')
    };
  });
  return {
    minutos: cfg.minutos, hora: cfg.hora, frequencias: FREQUENCIAS_PERMITIDAS,
    ligado: ScriptApp.getProjectTriggers().length > 0,
    planilha: planilhaHistorico_().getUrl(),
    linhas: linhas
  };
}

/** Chamado pelo painel: salva frequência e horário e refaz os gatilhos. */
function salvarConfiguracoes(minutos, hora) {
  minutos = Number(minutos); hora = Number(hora);
  if (FREQUENCIAS_PERMITIDAS.indexOf(minutos) < 0) throw new Error('Frequência inválida.');
  if (!(hora >= 0 && hora <= 23)) throw new Error('Horário inválido.');
  var p = PropertiesService.getUserProperties();
  p.setProperty('CFG_MINUTOS', String(minutos));
  p.setProperty('CFG_HORA', String(hora));
  criarGatilhos_({ minutos: minutos, hora: hora });
  return 'Salvo! Verificando ' + descreverFrequencia_(minutos) + ' e lembrete diário às ' + hora + 'h.';
}

/** Chamado pelo painel: verifica agora, sem esperar o gatilho. */
function verificarAgora() {
  verificarAtividadesNovas();
  return 'Verificação feita.';
}
