# Histórico de versões

## v6.1 – Organização profissional do repositório
- Código dividido em módulos por responsabilidade (Classroom, Anexos, Pedido, Agenda, Histórico, App da Web).
- Testes automatizados com `node:test` e dublês dos serviços do Google.
- ESLint e GitHub Actions rodando lint e testes a cada envio.
- Envio pelo terminal com `clasp` (`npm run push`).
- README reescrito com selos, prints, arquitetura, decisões técnicas e resumo em inglês.

## v6.0 – Rascunho direto na página do pedido
- O rascunho deixa de ser um Google Doc: cada atividade ganha uma página web própria, com enunciado, anexos, rascunho e o pedido.
- O e-mail, a Agenda e o painel levam direto a essa página, com o botão "Abrir no Claude" na barra do topo.
- Dados de cada atividade guardados em JSON na pasta do agente; permissão do Google Docs removida.

## v5.0 – Botão "Abrir no Claude"
- Botão no topo de cada rascunho que abre o Claude com o pedido completo já escrito.
- Página do pedido (no painel) para pedidos longos: copia o texto e abre o Claude.
- O pedido agora fica sempre no fim do rascunho, também no modo automático.

## v4.0 – Painel e Formulários
- Painel web (somente o dono acessa) com atividades pendentes, atrasadas e entregues.
- Histórico de atividades numa planilha do Google Sheets.
- Frequência de verificação e horário do lembrete configuráveis pelo painel.
- Leitura das perguntas de Formulários Google anexados.

## v3.0 – Agenda do Google
- Evento na Agenda no dia e hora do prazo, com avisos na tela antes da entrega.
- Lembrete diário com as atividades ainda não entregues.
- Função `diagnostico` para encontrar problemas de configuração.

## v2.0 – Leitura de anexos
- Extração de texto de Documentos, Apresentações, Planilhas, PDFs, Word e imagens (OCR).

## v1.0 – Primeira versão
- Monitoramento do Classroom a cada 30 minutos.
- Aviso por e-mail e rascunho em Google Docs para revisão.
- Acesso somente leitura ao Classroom: o agente nunca entrega atividades.
