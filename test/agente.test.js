'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { carregar } = require('./carregar');

test('dataDoPrazo_: converte prazo com horário (UTC) e sem horário', () => {
  const g = carregar();
  assert.equal(g.dataDoPrazo_(null), null);
  assert.equal(g.dataDoPrazo_({ year: 2026, month: 12, day: 10 }, { hours: 2, minutes: 59 }).toISOString(), '2026-12-10T02:59:00.000Z');
  const semHora = g.dataDoPrazo_({ year: 2026, month: 12, day: 10 });
  assert.equal(semHora.getFullYear(), 2026);
  assert.equal(semHora.getDate(), 10);
});

test('formatarPrazo_: mostra no fuso de São Paulo', () => {
  const g = carregar();
  assert.equal(g.formatarPrazo_(null), 'sem prazo');
  assert.equal(g.formatarPrazo_({ year: 2026, month: 3, day: 5 }), '05/03/2026');
  // 02:59 UTC do dia 10 = 23:59 do dia 9 em São Paulo
  assert.equal(g.formatarPrazo_({ year: 2026, month: 12, day: 10 }, { hours: 2, minutes: 59 }), '09/12/2026 23:59');
});

test('montarPedido_: inclui enunciado, anexos e o texto lido dos anexos', () => {
  const g = carregar();
  const pedido = g.montarPedido_({
    turma: 'Biologia', titulo: 'Fotossíntese', tipo: 'ASSIGNMENT', prazo: '12/12/2026',
    descricao: 'Explique a fotossíntese.', anexos: ['Arquivo: aula.pdf – http://x'],
    textosDosAnexos: [{ nome: 'aula.pdf', texto: 'Clorofila absorve luz.' }],
  });
  for (const trecho of ['Biologia', 'Fotossíntese', '12/12/2026', 'Explique a fotossíntese.', 'aula.pdf', 'Clorofila absorve luz.']) {
    assert.ok(pedido.includes(trecho), `faltou: ${trecho}`);
  }
  assert.ok(pedido.includes('diga o que falta em vez de inventar'));
});

test('montarPedido_: avisa quando não há enunciado', () => {
  const g = carregar();
  const pedido = g.montarPedido_({ turma: 'T', titulo: 'A', tipo: '', prazo: 'sem prazo', descricao: '', anexos: [] });
  assert.ok(pedido.includes('o professor não escreveu enunciado'));
});

test('linkDoClaude_: codifica o pedido no link do Claude', () => {
  const g = carregar();
  assert.equal(g.linkDoClaude_('Olá & tchau'), 'https://claude.ai/new?q=Ol%C3%A1%20%26%20tchau');
});

test('textoDoFormulario_: lê perguntas e alternativas de um formulário público', () => {
  const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'formulario.html'), 'utf8');
  const g = carregar({ UrlFetchApp: { fetch: () => ({ getResponseCode: () => 200, getContentText: () => html }) } });
  const texto = g.textoDoFormulario_('https://docs.google.com/forms/d/e/abc/viewform');
  assert.match(texto, /1\. Quanto é 2 \+ 2\?/);
  assert.match(texto, /b\) 4/);
  assert.match(texto, /## Parte 2/);
  assert.match(texto, /2\. Explique a fotossíntese\.\n {3}Use até 5 linhas\./);
});

test('textoDoFormulario_: avisa quando o formulário pede login', () => {
  const g = carregar({ UrlFetchApp: { fetch: () => ({ getResponseCode: () => 200, getContentText: () => '<html>Fazer login</html>' }) } });
  assert.match(g.textoDoFormulario_('https://forms.gle/x'), /pede login/);
});

test('descreverAnexo_: descreve cada tipo de material do Classroom', () => {
  const g = carregar();
  assert.equal(g.descreverAnexo_({ link: { title: 'Site', url: 'https://a.b' } }), 'Link: Site – https://a.b');
  assert.equal(g.descreverAnexo_({ form: { title: 'Quiz', formUrl: 'https://f' } }), 'Formulário: Quiz – https://f');
  assert.equal(g.descreverAnexo_({}), '');
});

test('configuracoes_: usa os padrões e ignora valores inválidos', () => {
  assert.deepEqual({ ...carregar().configuracoes_() }, { minutos: 30, hora: 8 });
  assert.deepEqual({ ...carregar({ propriedadesUsuario: { CFG_MINUTOS: '15', CFG_HORA: '7' } }).configuracoes_() }, { minutos: 15, hora: 7 });
  assert.equal(carregar({ propriedadesUsuario: { CFG_MINUTOS: '7' } }).configuracoes_().minutos, 30);
});

test('salvarConfiguracoes: recusa frequência ou horário inválidos', () => {
  const g = carregar();
  assert.throws(() => g.salvarConfiguracoes(7, 8), /Frequência inválida/);
  assert.throws(() => g.salvarConfiguracoes(30, 24), /Horário inválido/);
});

test('descreverFrequencia_: texto amigável', () => {
  const g = carregar();
  assert.equal(g.descreverFrequencia_(60), 'a cada 1 hora');
  assert.equal(g.descreverFrequencia_(15), 'a cada 15 minutos');
});
