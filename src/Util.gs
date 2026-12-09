/**
 * Agente do Classroom — Utilidades
 */

function pastaDeRascunhos_() {
  var it = DriveApp.getFoldersByName(NOME_DA_PASTA);
  return it.hasNext() ? it.next() : DriveApp.createFolder(NOME_DA_PASTA);
}

function meuEmail_() { return Session.getEffectiveUser().getEmail(); }
