/**
 * Agente do Classroom — Leitura do Google Classroom
 *
 * Turmas, atividades, prazos e status de entrega (somente leitura).
 */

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

function descreverAnexo_(m) {
  if (m.driveFile && m.driveFile.driveFile) return 'Arquivo: ' + m.driveFile.driveFile.title + ' – ' + (m.driveFile.driveFile.alternateLink || '');
  if (m.link) return 'Link: ' + (m.link.title || '') + ' – ' + m.link.url;
  if (m.youtubeVideo) return 'Vídeo: ' + m.youtubeVideo.title + ' – ' + m.youtubeVideo.alternateLink;
  if (m.form) return 'Formulário: ' + m.form.title + ' – ' + m.form.formUrl;
  return '';
}
