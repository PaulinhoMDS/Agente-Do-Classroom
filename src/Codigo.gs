/**
 * AGENTE DO CLASSROOM (versão 6: rascunho direto na página do pedido)
 * ------------------------------------------------------------
 * O que faz, de tempos em tempos (a cada 30 minutos):
 *   1. Olha suas turmas ativas no Google Classroom.
 *   2. Se aparecer atividade nova, monta a página do pedido: uma página
 *      web só sua, com tudo da atividade e o pedido pronto para o Claude
 *      (os dados ficam num arquivo na pasta "Rascunhos do Classroom").
 *   3. Manda um e-mail SÓ PARA VOCÊ com o aviso e os links.
 *   4. Coloca a atividade na SUA Agenda do Google, no dia e hora do prazo,
 *      com lembretes que aparecem na tela.
 *   5. Lê os anexos da atividade (Documentos, Apresentações, Planilhas,
 *      PDFs, Word, imagens com texto e questões de Formulários Google).
 *   6. Guarda o histórico numa planilha e mostra tudo num painel web,
 *      onde você também muda a frequência e o horário do lembrete.
 *   7. A página do pedido tem um botão "Abrir no Claude" na barra do topo,
 *      que abre o Claude com o pedido completo já escrito (você só revisa e envia).
 *
 * Importante: o painel precisa estar publicado como Aplicativo da Web
 * (Implantar > Nova implantação), porque a página do pedido mora nele.
 *
 * Todo dia, no horário escolhido, cria um lembrete rápido na Agenda com a
 * lista das atividades que você ainda não entregou (aparece como aviso
 * na tela do computador).
 *
 * Roda sozinho nos servidores do Google: depois de executar "instalar"
 * uma vez, você não precisa executar mais nada, e o computador pode
 * ficar desligado.
 *
 * O que NUNCA faz:
 *   - Não entrega nada no Classroom. Ele só tem permissão de LEITURA
 *     do Classroom (veja appsscript.json). Mesmo que quisesse, o Google
 *     não deixaria. A entrega é sempre você que faz, à mão.
 *   - Não manda e-mail para professores nem para ninguém além de você.
 *   - Não convida ninguém para os eventos da Agenda.
 *   - Não compartilha o rascunho com ninguém.
 *
 * Dois modos de rascunho:
 *   - GRATUITO (padrão): a página do pedido traz o enunciado e o pedido pronto
 *     para você colar no Claude e receber o rascunho.
 *   - AUTOMÁTICO: se você guardar uma chave da API do Claude nas
 *     "Propriedades do script" com o nome CLAUDE_API_KEY, o próprio
 *     agente já escreve o rascunho, que aparece na página do pedido. (Custa alguns
 *     centavos por atividade, cobrados pela Anthropic.)
 */

// ===== Ajustes simples =====
var MINUTOS_ENTRE_VERIFICACOES = 30;      // padrão; dá para mudar pelo painel (5, 10, 15, 30 ou 60)
var NOME_DA_PASTA = 'Rascunhos do Classroom';
var MODELO_CLAUDE = 'claude-opus-5-5';
var MAX_CARACTERES_POR_ANEXO = 30000;     // anexos maiores são cortados
var HORA_DO_LEMBRETE_DIARIO = 8;          // padrão; dá para mudar pelo painel (0 a 23)
var LEMBRETES_ANTES_DO_PRAZO = [24 * 60, 3 * 60];  // em minutos: 1 dia e 3 horas antes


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

// ===== Configurações (mudam pelo painel) =====

var FREQUENCIAS_PERMITIDAS = [5, 10, 15, 30, 60];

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

/** Para desligar o agente. */
function desligar() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
}

/** Rode para testar com a atividade mais recente, mesmo que já tenha sido vista. */
function testarComUltimaAtividade() {
  var todas = listarAtividades_();
  if (!todas.length) { Logger.log('Nenhuma atividade encontrada.'); return; }
  todas.sort(function (a, b) { return (b.criadaEm || '').localeCompare(a.criadaEm || ''); });
  processar_(todas[0]);
  Logger.log('Teste feito com: ' + todas[0].titulo + ' — confira seu e-mail.');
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

// ===== Partes internas =====

function listarAtividades_() {
  var lista = [];
  var turmas = (Classroom.Courses.list({ studentId: 'me', courseStates: ['ACTIVE'] }).courses) || [];
  turmas.forEach(function (turma) {
    var resp;
    try {
      resp = Classroom.Courses.CourseWork.list(turma.id, { orderBy: 'updateTime desc', pageSize: 30 });
    } catch (e) { Logger.log('Sem acesso às atividades de ' + turma.name + ': ' + e); return; }
    (resp.courseWork || []).forEach(function (cw) {
      lista.push({
        chave: turma.id + ':' + cw.id,
        turmaId: turma.id,
        id: cw.id,
        prazoData: dataDoPrazo_(cw.dueDate, cw.dueTime),
        temHorario: !!(cw.dueTime && cw.dueTime.hours !== undefined),
        turma: turma.name,
        titulo: cw.title || '(sem título)',
        descricao: cw.description || '',
        tipo: cw.workType || '',
        prazo: formatarPrazo_(cw.dueDate, cw.dueTime),
        link: cw.alternateLink || '',
        criadaEm: cw.creationTime || '',
        materiais: cw.materials || [],
        anexos: (cw.materials || []).map(descreverAnexo_).filter(String)
      });
    });
  });
  return lista;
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

// ===== Agenda do Google =====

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

/** Rode para testar o lembrete diário agora. */
function testarLembreteDiario() { lembreteDiario(); Logger.log('Pronto. Se houver pendências, o lembrete aparece em uns 5 minutos.'); }

function jaEntreguei_(a) {
  try {
    var r = Classroom.Courses.CourseWork.StudentSubmissions.list(a.turmaId, a.id, { userId: 'me' });
    var envio = (r.studentSubmissions || [])[0];
    return !!envio && (envio.state === 'TURNED_IN' || envio.state === 'RETURNED');
  } catch (e) { return false; }
}

function dataDoPrazo_(d, t) {
  if (!d) return null;
  if (t && t.hours !== undefined) return new Date(Date.UTC(d.year, d.month - 1, d.day, t.hours || 0, t.minutes || 0));
  return new Date(d.year, d.month - 1, d.day);
}

// ===== Histórico (planilha) =====

var COLUNAS_HISTORICO = ['Registrado em', 'Turma', 'Atividade', 'Prazo', 'Pedido', 'Classroom', 'PrazoISO', 'Chave'];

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

// ===== Painel web =====
// Publique em Implantar > Nova implantação > Aplicativo da Web
// (Executar como: Eu; Quem pode acessar: Somente eu).

function doGet(e) {
  var docId = e && e.parameter && e.parameter.pedido;
  if (docId) return paginaDoPedido_(docId);
  return HtmlService.createHtmlOutputFromFile('Painel')
    .setTitle('Agente do Classroom')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// ===== Página do pedido (substitui o documento do Google) =====

var LIMITE_PEDIDO_NO_LINK = 12000;   // o Claude aceita uns 14 mil caracteres no link; deixamos folga

function linkDoClaude_(pedido) {
  return 'https://claude.ai/new?q=' + encodeURIComponent(pedido);
}

function urlDoPainel_() {
  try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
}

/**
 * Guarda tudo da atividade num arquivo de dados (JSON) na pasta do agente
 * e devolve o link da página do pedido. Nada de Google Docs.
 */
function salvarPedido_(a, pedido, rascunho, aviso) {
  var dados = {
    versao: 6,
    titulo: a.titulo, turma: a.turma, prazo: a.prazo, tipo: a.tipo,
    linkClassroom: a.link, descricao: a.descricao, anexos: a.anexos,
    pedido: pedido, rascunho: rascunho || '', aviso: aviso || '',
    criadoEm: new Date().toISOString()
  };
  var arquivo = pastaDeRascunhos_().createFile(
    'Pedido – ' + a.titulo + ' (' + a.turma + ').json', JSON.stringify(dados), MimeType.PLAIN_TEXT);
  var painel = urlDoPainel_();
  if (painel) return painel + '?pedido=' + arquivo.getId();
  // Sem painel publicado: o link abre o Claude direto (cortado se for longo demais).
  return linkDoClaude_(pedido.length <= LIMITE_PEDIDO_NO_LINK ? pedido
    : pedido.slice(0, LIMITE_PEDIDO_NO_LINK - 200) + '\n\n[Pedido cortado por ser muito longo.]');
}

function lerPedido_(id) {
  var arquivo = DriveApp.getFileById(id);
  if (!/^Pedido – .*\.json$/.test(arquivo.getName())) throw new Error('não é um arquivo de pedido');
  return JSON.parse(arquivo.getBlob().getDataAsString());
}

function paginaDoPedido_(id) {
  var t = HtmlService.createTemplateFromFile('Pedido');
  var d;
  try { d = lerPedido_(id); }
  catch (err) { d = { titulo: 'Pedido não encontrado', turma: '', prazo: '', linkClassroom: '', descricao: '',
                      anexos: [], pedido: '', rascunho: '', aviso: 'Não encontrei este pedido. Ele pode ter sido apagado.' }; }
  t.d = d;
  t.painel = urlDoPainel_();
  t.limite = LIMITE_PEDIDO_NO_LINK;
  return t.evaluate().setTitle(d.titulo + ' – Agente do Classroom')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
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

// ===== Leitura de anexos =====

function lerAnexos_(materiais) {
  var textos = [];
  (materiais || []).forEach(function (m) {
    if (m.form) {
      textos.push({ nome: 'Formulário: ' + (m.form.title || ''), texto: textoDoFormulario_(m.form.formUrl) });
      return;
    }
    if (!(m.driveFile && m.driveFile.driveFile)) return;   // links e vídeos: só o link
    var f = m.driveFile.driveFile;
    try {
      var texto = textoDoArquivo_(f.id);
      if (texto && texto.trim()) {
        if (texto.length > MAX_CARACTERES_POR_ANEXO) {
          texto = texto.slice(0, MAX_CARACTERES_POR_ANEXO) + '\n[... anexo cortado por ser muito longo ...]';
        }
        textos.push({ nome: f.title, texto: texto.trim() });
      } else {
        textos.push({ nome: f.title, texto: '(não encontrei texto neste arquivo)' });
      }
    } catch (e) {
      textos.push({ nome: f.title, texto: '(não consegui ler este anexo: ' + e.message + ')' });
    }
  });
  return textos;
}

function textoDoArquivo_(id) {
  var arquivo = DriveApp.getFileById(id);
  var tipo = arquivo.getMimeType();
  if (tipo === MimeType.GOOGLE_DOCS || tipo === MimeType.GOOGLE_SLIDES) return exportar_(id, 'text/plain');
  if (tipo === MimeType.GOOGLE_SHEETS) return exportar_(id, 'text/csv');
  if (tipo === MimeType.PLAIN_TEXT || tipo === MimeType.CSV) return arquivo.getBlob().getDataAsString();
  var convertiveis = [MimeType.PDF, MimeType.MICROSOFT_WORD, MimeType.MICROSOFT_WORD_LEGACY,
                      MimeType.MICROSOFT_POWERPOINT, MimeType.MICROSOFT_POWERPOINT_LEGACY,
                      MimeType.JPEG, MimeType.PNG];
  if (convertiveis.indexOf(tipo) === -1) return '(tipo de arquivo que ainda não sei ler: ' + tipo + ')';
  // Cria uma cópia temporária convertida em Documento Google (com leitura de texto em imagens),
  // pega o texto e apaga a cópia.
  var copia = Drive.Files.create(
    { name: 'temp-agente-' + id, mimeType: MimeType.GOOGLE_DOCS },
    arquivo.getBlob(),
    { ocrLanguage: 'pt' });
  try {
    return exportar_(copia.id, 'text/plain');
  } finally {
    Drive.Files.remove(copia.id);
  }
}

/**
 * Lê as perguntas de um Formulário Google pela página pública dele.
 * Funciona com formulários abertos; se o formulário exigir login da escola,
 * o Google não entrega a página para o script e avisamos isso no rascunho.
 */
function textoDoFormulario_(url) {
  if (!url) return '(formulário sem link)';
  var resp;
  try { resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true }); }
  catch (e) { return '(não consegui abrir o formulário: ' + e.message + ')'; }
  var html = resp.getContentText();
  var m = html.match(/FB_PUBLIC_LOAD_DATA_\s*=\s*([\s\S]*?);\s*<\/script>/);
  if (resp.getResponseCode() !== 200 || !m) {
    return '(este formulário pede login, então não consigo ler as perguntas. Abra pelo link: ' + url + ')';
  }
  var dados;
  try { dados = JSON.parse(m[1]); } catch (e) { return '(não entendi o formato do formulário; abra pelo link)'; }
  var corpo = dados[1] || [];
  var linhas = [];
  if (corpo[0]) linhas.push('Descrição do formulário: ' + corpo[0]);
  var n = 0;
  (corpo[1] || []).forEach(function (item) {
    var titulo = item[1];
    var tipo = item[3];
    if (!titulo || tipo === 6 || tipo === 8) {          // 6 = texto/título, 8 = quebra de seção
      if (titulo) linhas.push('\n## ' + titulo + (item[2] ? '\n' + item[2] : ''));
      return;
    }
    n++;
    linhas.push('\n' + n + '. ' + titulo + (item[2] ? '\n   ' + item[2] : ''));
    var campo = item[4] && item[4][0];
    var opcoes = (campo && campo[1]) || [];
    opcoes.forEach(function (o, i) { if (o && o[0]) linhas.push('   ' + String.fromCharCode(97 + i) + ') ' + o[0]); });
  });
  return n ? linhas.join('\n') : '(não encontrei perguntas neste formulário)';
}

function exportar_(id, formato) {
  var resp = UrlFetchApp.fetch(
    'https://www.googleapis.com/drive/v3/files/' + id + '/export?mimeType=' + encodeURIComponent(formato),
    { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (resp.getResponseCode() !== 200) throw new Error('código ' + resp.getResponseCode());
  return resp.getContentText();
}

function montarPedido_(a) {
  return 'Sou estudante e recebi esta atividade no Google Classroom.\n\n' +
    'Turma: ' + a.turma + '\n' +
    'Título: ' + a.titulo + '\n' +
    'Tipo: ' + a.tipo + '\n' +
    'Prazo: ' + a.prazo + '\n' +
    'Enunciado:\n' + (a.descricao || '(o professor não escreveu enunciado; pode estar no anexo)') + '\n' +
    (a.anexos.length ? '\nAnexos:\n- ' + a.anexos.join('\n- ') + '\n' : '') +
    (a.textosDosAnexos || []).map(function (t) {
      return '\n--- Conteúdo do anexo "' + t.nome + '" ---\n' + t.texto + '\n--- fim do anexo ---\n';
    }).join('') +
    '\nPor favor:\n' +
    '1. Diga em uma frase o que a atividade pede.\n' +
    '2. Escreva um rascunho de resposta em português, claro e no nível de um estudante.\n' +
    '3. Explique o raciocínio em poucos passos, para eu entender e conseguir revisar.\n' +
    '4. Liste o que eu preciso conferir ou completar (por exemplo, partes de anexos que não vieram, como imagens, vídeos ou formulários).\n' +
    'Se faltar informação para resolver, diga o que falta em vez de inventar.';
}

function pedirRascunhoAoClaude_(chave, pedido) {
  var resp = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post',
    contentType: 'application/json',
    muteHttpExceptions: true,
    headers: {
      'x-api-key': chave,
      'anthropic-version': '2026-10-21',
      'anthropic-beta': 'server-side-fallback-2026-07-01'
    },
    payload: JSON.stringify({
      model: MODELO_CLAUDE,
      max_tokens: 16000,
      fallbacks: 'default',
      messages: [{ role: 'user', content: pedido }]
    })
  });
  var dados = JSON.parse(resp.getContentText());
  if (resp.getResponseCode() !== 200) {
    throw new Error((dados.error && dados.error.message) || ('código ' + resp.getResponseCode()));
  }
  if (dados.stop_reason === 'refusal') throw new Error('o Claude não quis responder esse pedido');
  var texto = (dados.content || [])
    .filter(function (b) { return b.type === 'text'; })
    .map(function (b) { return b.text; }).join('\n').trim();
  if (!texto) throw new Error('resposta vazia');
  return texto;
}

function pastaDeRascunhos_() {
  var it = DriveApp.getFoldersByName(NOME_DA_PASTA);
  return it.hasNext() ? it.next() : DriveApp.createFolder(NOME_DA_PASTA);
}

function descreverAnexo_(m) {
  if (m.driveFile && m.driveFile.driveFile) return 'Arquivo: ' + m.driveFile.driveFile.title + ' – ' + (m.driveFile.driveFile.alternateLink || '');
  if (m.link) return 'Link: ' + (m.link.title || '') + ' – ' + m.link.url;
  if (m.youtubeVideo) return 'Vídeo: ' + m.youtubeVideo.title + ' – ' + m.youtubeVideo.alternateLink;
  if (m.form) return 'Formulário: ' + m.form.title + ' – ' + m.form.formUrl;
  return '';
}

function formatarPrazo_(d, t) {
  if (!d) return 'sem prazo';
  var p = function (n) { return (n < 10 ? '0' : '') + n; };
  var texto = p(d.day) + '/' + p(d.month) + '/' + d.year;
  if (t && t.hours !== undefined) {
    // O Classroom guarda o horário em UTC; convertemos para o fuso do script.
    var dt = new Date(Date.UTC(d.year, d.month - 1, d.day, t.hours || 0, t.minutes || 0));
    texto = Utilities.formatDate(dt, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
  }
  return texto;
}

function meuEmail_() { return Session.getEffectiveUser().getEmail(); }

function carregarVistas_() {
  var s = PropertiesService.getUserProperties().getProperty('VISTAS');
  return s ? JSON.parse(s) : {};
}
function salvarVistas_(v) {
  PropertiesService.getUserProperties().setProperty('VISTAS', JSON.stringify(v));
}
