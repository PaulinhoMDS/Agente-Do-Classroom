/**
 * Agente do Classroom — Leitura de anexos
 *
 * Extrai texto de arquivos do Drive (com OCR para PDFs, Word e imagens)
 * e das perguntas de Formulários Google públicos.
 */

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
