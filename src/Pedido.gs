/**
 * Agente do Classroom — Pedido e página de rascunho
 *
 * Monta o pedido para o Claude, guarda os dados da atividade em JSON no Drive
 * e gera a página do pedido (Pedido.html). Rascunho automático via API é opcional.
 */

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

function linkDoClaude_(pedido) {
  return 'https://claude.ai/new?q=' + encodeURIComponent(pedido);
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
