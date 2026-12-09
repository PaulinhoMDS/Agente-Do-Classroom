// Regras de qualidade de código. Os arquivos .gs são JavaScript do Apps Script:
// as funções de um arquivo são vistas pelos outros, por isso desligamos as
// regras de "não definido" e "não usado" entre arquivos e declaramos os serviços do Google.
'use strict';

const servicosDoGoogle = Object.fromEntries([
  'CalendarApp', 'Classroom', 'Drive', 'DriveApp', 'HtmlService', 'Logger', 'MailApp',
  'MimeType', 'PropertiesService', 'ScriptApp', 'Session', 'SpreadsheetApp', 'UrlFetchApp', 'Utilities',
].map((nome) => [nome, 'readonly']));

module.exports = [
  { ignores: ['node_modules/**'] },
  {
    files: ['src/**/*.gs'],
    languageOptions: { ecmaVersion: 2020, sourceType: 'script', globals: servicosDoGoogle },
    rules: {
      'no-undef': 'off',
      'no-unused-vars': 'off',
      'eqeqeq': ['error', 'always'],
      'no-var': 'off',
      'no-redeclare': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
      'no-empty': ['error', { allowEmptyCatch: true }],
      'curly': ['error', 'multi-line'],
    },
  },
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'commonjs',
      globals: { require: 'readonly', module: 'writable', __dirname: 'readonly', console: 'readonly' },
    },
  },
];
