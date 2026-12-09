/**
 * Agente do Classroom — Ponto de entrada
 *
 * Fluxo principal: instalar os gatilhos, verificar atividades novas e
 * processar cada uma (anexos -> pedido -> página -> Agenda -> histórico -> e-mail).
 *
 * Garantias de segurança:
 *   - Classroom só com permissão de LEITURA: o agente nunca entrega atividades.
 *   - E-mails só para o dono da conta; eventos da Agenda sem convidados.
 */

/** Rode esta função UMA vez para ligar o agente. */
function instalar() {
  // Marca as atividades que já existem como "vistas", para não receber
  // dezenas de avisos de coisas antigas no primeiro dia.
  var vistas = carregarVistas_();
  listarAtividades_().forEach(function (a) { vistas[a.chave] = true; });
  salvarVistas_(vistas);
  planilhaHistorico_();          // cria a planilha de histórico, se ainda não existir

  var cfg = configuracoes_();
  criarGatilhos_(cfg);

  MailApp.sendEmail(meuEmail_(), '✅ Agente do Classroom ligado',
    'Pronto! A partir de agora vou olhar suas turmas ' + descreverFrequencia_(cfg.minutos) +
    ', te avisar por aqui quando chegar atividade nova e colocar o prazo na sua Agenda.\n' +
    'Todo dia por volta das ' + cfg.hora + 'h aparece um lembrete na Agenda com o que falta entregar.\n\n' +
    'Atividades que já existiam: ' + Object.keys(vistas).length + ' (não vou avisar sobre elas).');
}

/** Para desligar o agente. */
function desligar() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
}

/** Roda sozinho, pelo gatilho. */
function verificarAtividadesNovas() {
  var vistas = carregarVistas_();
  listarAtividades_().forEach(function (a) {
    if (vistas[a.chave]) return;
    try {
      processar_(a);
      vistas[a.chave] = true;
    } catch (e) {
      Logger.log('Erro em "' + a.titulo + '": ' + e);
    }
  });
  salvarVistas_(vistas);
}

function processar_(a) {
  a.textosDosAnexos = lerAnexos_(a.materiais);
  var pedido = montarPedido_(a);
  var rascunho = null, aviso = '';
  var chave = PropertiesService.getScriptProperties().getProperty('CLAUDE_API_KEY');
  if (chave) {
    try { rascunho = pedirRascunhoAoClaude_(chave, pedido); }
    catch (e) { aviso = 'Não consegui gerar o rascunho automático (' + e.message + '). Use o pedido pronto abaixo.'; }
  }
  var linkDoPedido = salvarPedido_(a, pedido, rascunho, aviso);
  var naAgenda = criarEventoDePrazo_(a, linkDoPedido);
  registrarHistorico_(a, linkDoPedido);

  var corpo =
    '📚 Nova atividade em ' + a.turma + '\n\n' +
    'Título: ' + a.titulo + '\n' +
    'Prazo: ' + a.prazo + '\n\n' +
    (rascunho ? '📝 Já deixei um RASCUNHO para você revisar, com o botão "Abrir no Claude":\n'
              : '📝 Enunciado e pedido pronto, com o botão "Abrir no Claude":\n') +
    linkDoPedido + '\n\n' +
    (urlDoPainel_() ? '' : '⚠️ O painel ainda não foi publicado como Aplicativo da Web, então o link acima abre o Claude direto. ' +
      'Publique o painel (Implantar > Nova implantação) para ter a página do pedido completa.\n\n') +
    'Abrir a atividade no Classroom:\n' + a.link + '\n\n' +
    (naAgenda ? '📅 Coloquei o prazo na sua Agenda do Google, com lembretes.\n\n' : '📅 Essa atividade não tem prazo, então não entrou na Agenda.\n\n') +
    'Lembrete: eu não entrego nada. Revise, ajuste com suas palavras e, se estiver tudo certo, entregue você mesma no Classroom.';
  MailApp.sendEmail(meuEmail_(), '📚 Nova atividade: ' + a.titulo + ' (' + a.turma + ')', corpo);

}

/** Rode para testar com a atividade mais recente, mesmo que já tenha sido vista. */
function testarComUltimaAtividade() {
  var todas = listarAtividades_();
  if (!todas.length) { Logger.log('Nenhuma atividade encontrada.'); return; }
  todas.sort(function (a, b) { return (b.criadaEm || '').localeCompare(a.criadaEm || ''); });
  processar_(todas[0]);
  Logger.log('Teste feito com: ' + todas[0].titulo + ' — confira seu e-mail.');
}

function carregarVistas_() {
  var s = PropertiesService.getUserProperties().getProperty('VISTAS');
  return s ? JSON.parse(s) : {};
}

function salvarVistas_(v) {
  PropertiesService.getUserProperties().setProperty('VISTAS', JSON.stringify(v));
}
