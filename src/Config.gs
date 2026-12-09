/**
 * Agente do Classroom — Configurações
 *
 * Valores padrão do agente. Frequência e horário do lembrete também podem
 * ser alterados pelo painel web (ficam salvos nas Propriedades do usuário).
 *
 * Rascunho automático (opcional): crie a propriedade de script CLAUDE_API_KEY.
 * Sem ela, o agente funciona no modo gratuito (pedido pronto para colar no Claude).
 */

var MINUTOS_ENTRE_VERIFICACOES = 30;      // padrão; dá para mudar pelo painel (5, 10, 15, 30 ou 60)
var NOME_DA_PASTA = 'Rascunhos do Classroom';
var MODELO_CLAUDE = 'claude-opus-5-5';
var MAX_CARACTERES_POR_ANEXO = 30000;     // anexos maiores são cortados
var HORA_DO_LEMBRETE_DIARIO = 8;          // padrão; dá para mudar pelo painel (0 a 23)
var LEMBRETES_ANTES_DO_PRAZO = [24 * 60, 3 * 60];  // em minutos: 1 dia e 3 horas antes
var FREQUENCIAS_PERMITIDAS = [5, 10, 15, 30, 60];
var COLUNAS_HISTORICO = ['Registrado em', 'Turma', 'Atividade', 'Prazo', 'Pedido', 'Classroom', 'PrazoISO', 'Chave'];
var LIMITE_PEDIDO_NO_LINK = 12000;   // o Claude aceita uns 14 mil caracteres no link; deixamos folga

function configuracoes_() {
  var p = PropertiesService.getUserProperties();
  var min = Number(p.getProperty('CFG_MINUTOS'));
  var hora = p.getProperty('CFG_HORA');
  return {
    minutos: FREQUENCIAS_PERMITIDAS.indexOf(min) >= 0 ? min : MINUTOS_ENTRE_VERIFICACOES,
    hora: hora !== null ? Number(hora) : HORA_DO_LEMBRETE_DIARIO
  };
}

function criarGatilhos_(cfg) {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var f = t.getHandlerFunction();
    if (f === 'verificarAtividadesNovas' || f === 'lembreteDiario') ScriptApp.deleteTrigger(t);
  });
  var g = ScriptApp.newTrigger('verificarAtividadesNovas').timeBased();
  (cfg.minutos === 60 ? g.everyHours(1) : g.everyMinutes(cfg.minutos)).create();
  ScriptApp.newTrigger('lembreteDiario').timeBased().everyDays(1).atHour(cfg.hora).create();
}

function descreverFrequencia_(min) { return min === 60 ? 'a cada 1 hora' : 'a cada ' + min + ' minutos'; }
