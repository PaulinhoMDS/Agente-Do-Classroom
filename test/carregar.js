// Carrega os arquivos .gs num ambiente Node com "dublês" dos serviços do Google,
// para testar a lógica do agente sem precisar do Apps Script.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function criarPropriedades(inicial = {}) {
  const dados = { ...inicial };
  return {
    getProperty: (k) => (k in dados ? dados[k] : null),
    setProperty: (k, v) => { dados[k] = String(v); },
    _dados: dados,
  };
}

function carregar(dubles = {}) {
  const props = criarPropriedades(dubles.propriedadesUsuario);
  const contexto = {
    console,
    Logger: { log: () => {} },
    PropertiesService: {
      getUserProperties: () => props,
      getScriptProperties: () => criarPropriedades(dubles.propriedadesScript),
    },
    Session: { getScriptTimeZone: () => 'America/Sao_Paulo', getEffectiveUser: () => ({ getEmail: () => 'aluno@exemplo.com' }) },
    Utilities: {
      formatDate: (data, _tz, _fmt) => {
        // Formata em America/Sao_Paulo (UTC-3) no padrão dd/MM/yyyy HH:mm
        const d = new Date(data.getTime() - 3 * 3600 * 1000);
        const p = (n) => String(n).padStart(2, '0');
        return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
      },
    },
    UrlFetchApp: dubles.UrlFetchApp || { fetch: () => { throw new Error('sem rede nos testes'); } },
    ScriptApp: dubles.ScriptApp || { getProjectTriggers: () => [], getService: () => ({ getUrl: () => '' }) },
    ...dubles.extras,
  };
  vm.createContext(contexto);
  const pasta = path.join(__dirname, '..', 'src');
  for (const arquivo of fs.readdirSync(pasta).filter((f) => f.endsWith('.gs')).sort()) {
    vm.runInContext(fs.readFileSync(path.join(pasta, arquivo), 'utf8'), contexto, { filename: arquivo });
  }
  contexto._props = props;
  return contexto;
}

module.exports = { carregar };
