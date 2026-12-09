# 📚 Agente do Classroom

Assistente pessoal de estudos que monitora o **Google Classroom**, avisa quando um professor posta uma atividade nova, lê os anexos, coloca o prazo na **Agenda do Google**, prepara uma **página de rascunho** com o pedido pronto para o Claude e mostra tudo num **painel web**, sem nunca entregar nada sozinho.

> Feito com Google Apps Script. Roda 100% na nuvem do Google, de graça, sem servidor próprio e sem precisar deixar o computador ligado.

---

## 📸 Funcionando

| Tela do agente | Aviso na Agenda (computador) | Aviso na Agenda (celular) |
|---|---|---|
| ![Tela de funcionamento](PrintsDoFuncionamento/Tela%20Funcionamento.png) | ![Notificação da Agenda no computador](PrintsDoFuncionamento/Notifica%C3%A7%C3%A3o%20da%20agenda%20no%20computador.png) | ![Notificação da Agenda no celular](PrintsDoFuncionamento/Notifica%C3%A7%C3%A3o%20da%20Agenda%20do%20Celular.jpeg) |

## ✨ Funcionalidades

| | Funcionalidade | Como funciona |
|---|---|---|
| 🔎 | **Monitoramento** | Verifica as turmas ativas do Classroom na frequência escolhida (5 min a 1 hora). |
| 📧 | **Aviso por e-mail** | Quando chega atividade nova, envia um e-mail só para o aluno com turma, título, prazo e links. |
| 📎 | **Leitura de anexos** | Extrai o texto de Documentos, Apresentações, Planilhas, PDFs, Word e imagens (OCR). |
| 📋 | **Leitura de Formulários** | Lê as perguntas e alternativas de Formulários Google abertos anexados à atividade. |
| 📝 | **Página de rascunho** | Uma página web só do aluno com enunciado, anexos e o pedido pronto para IA (ou o rascunho gerado via API do Claude, opcional). |
| ✨ | **Botão "Abrir no Claude"** | Na barra do topo da página, abre o Claude com o pedido completo já escrito; o aluno só revisa e envia. |
| 📅 | **Agenda do Google** | Cria um evento no dia e hora do prazo, com avisos na tela 1 dia e 3 horas antes. |
| ⏰ | **Lembrete diário** | No horário escolhido, mostra na tela as atividades ainda não entregues. |
| 🗂️ | **Histórico** | Registra cada atividade numa planilha do Google Sheets. |
| 🖥️ | **Painel web** | Mostra pendentes, atrasadas e entregues, com links, e permite mudar frequência e horário sem editar código. |

## 🛡️ Princípio de design: o humano decide

O agente **nunca entrega atividades** e **nunca fala com professores**:

- Usa apenas permissões de **leitura** do Classroom (`classroom.coursework.me.readonly`). A própria API do Google impede qualquer entrega.
- E-mails vão somente para o dono da conta; eventos da Agenda não têm convidados.
- O painel é publicado com acesso **"Somente eu"**.
- O rascunho é um ponto de partida para estudo: o aluno revisa, reescreve com suas palavras e entrega manualmente.

## 🧱 Arquitetura

```mermaid
flowchart LR
    A[Gatilho de tempo<br/>5 min a 1 h] --> B[Classroom API<br/>somente leitura]
    B -->|atividade nova| C[Drive API e Formulários<br/>lê anexos / OCR]
    C --> D[Página do pedido<br/>dados em JSON no Drive]
    D --> E[Gmail<br/>aviso para o aluno]
    D --> F[Google Agenda<br/>evento no prazo]
    D --> H[Google Sheets<br/>histórico]
    G[Gatilho diário] --> P[Verifica entregas<br/>pendentes] --> F
    H --> W[Painel web<br/>status e configurações]
    W -.->|salva| A
    E --> I((Aluno revisa<br/>e entrega))
    F --> I
```

## 🛠️ Tecnologias

- **Google Apps Script** (JavaScript V8) e **HtmlService** (painel web)
- **Google Classroom API** (cursos, atividades e status de entrega)
- **Google Drive API v3** (exportação de arquivos e OCR)
- **Google Calendar, Gmail e Sheets** (serviços nativos do Apps Script)
- **Claude API** (opcional, para geração automática de rascunhos)

## 📁 Estrutura

```
src/
├── Codigo.gs         # lógica do agente, gatilhos, histórico e funções do painel
├── Painel.html       # interface do painel web
├── Pedido.html       # página de rascunho da atividade, com botão para abrir o Claude
└── appsscript.json   # manifesto: serviços avançados, permissões e app da Web
```

## 🚀 Como instalar

1. Acesse [script.google.com](https://script.google.com) e crie um **Novo projeto**.
2. Copie o conteúdo de [`src/Codigo.gs`](src/Codigo.gs) para o arquivo `Código.gs`.
3. Clique em **+ > HTML**, dê o nome `Painel` e cole o conteúdo de [`src/Painel.html`](src/Painel.html). Repita para `Pedido`, com o conteúdo de [`src/Pedido.html`](src/Pedido.html).
4. Em **Configurações do projeto**, marque *Mostrar arquivo de manifesto "appsscript.json"* e cole o conteúdo de [`src/appsscript.json`](src/appsscript.json).
5. Salve, escolha a função `instalar` e clique em **Executar**. Autorize as permissões na sua conta Google.
6. Para o painel: **Implantar > Nova implantação > Aplicativo da Web**, com *Executar como: Eu* e *Quem pode acessar: Somente eu*. Guarde o link gerado nos favoritos. **Este passo é obrigatório:** a página de rascunho de cada atividade mora nessa implantação.

Para os avisos aparecerem na tela, ative **Notificações da área de trabalho** nas configurações do Google Agenda.

### Funções úteis

| Função | Para quê |
|---|---|
| `instalar` | Liga o agente (gatilhos de verificação e lembrete diário) e cria a planilha de histórico. |
| `desligar` | Remove todos os gatilhos. |
| `testarComUltimaAtividade` | Executa o fluxo completo com a atividade mais recente. |
| `testarLembreteDiario` | Gera o lembrete diário na hora. |
| `diagnostico` | Mostra turmas, atividades, pendências e gatilhos, e cria um evento de teste. |

### Configurações

Frequência e horário do lembrete mudam pelo **painel**. Os valores padrão ficam no topo do código:

| Variável | Padrão | Descrição |
|---|---|---|
| `MINUTOS_ENTRE_VERIFICACOES` | `30` | Frequência padrão (5, 10, 15, 30 ou 60). |
| `HORA_DO_LEMBRETE_DIARIO` | `8` | Hora padrão do lembrete diário (0 a 23). |
| `LEMBRETES_ANTES_DO_PRAZO` | `[1440, 180]` | Avisos antes do prazo, em minutos. |

**Rascunho automático (opcional):** em *Configurações do projeto > Propriedades do script*, crie `CLAUDE_API_KEY` com uma chave da API da Anthropic. Sem ela, o agente funciona no modo gratuito, gerando um pedido pronto para colar no Claude. A chave fica só no seu projeto e nunca vai para o código.

## 🧠 Decisões técnicas

- **Sem avalanche de avisos:** na instalação, as atividades existentes são marcadas como "vistas"; só as novas geram aviso.
- **Anexos de qualquer formato:** arquivos Google são exportados como texto; PDFs, Word e imagens são convertidos temporariamente em Google Docs com OCR e apagados logo depois.
- **Formulários sem permissão de edição:** como o aluno não é dono do formulário, as perguntas são lidas da página pública. Formulários que exigem login da escola são sinalizados no rascunho, com o link.
- **Status em tempo real:** o painel e o lembrete diário consultam o status de entrega de cada atividade na API do Classroom (pendente, atrasada ou entregue).
- **Rascunho sem Google Docs:** os dados de cada atividade ficam num arquivo JSON na pasta do agente, e a página de rascunho é gerada pelo próprio app da Web. O e-mail, a Agenda e o painel levam direto a ela.
- **Pedido pronto no Claude:** o botão usa o link `claude.ai/new?q=`, que preenche o pedido sem enviar. Como o link aceita cerca de 14 mil caracteres, pedidos maiores são copiados para a área de transferência e o Claude abre para colar.
- **Configuração sem código:** o painel salva as preferências nas Propriedades do usuário e recria os gatilhos na hora.
- **Fuso horário:** os prazos do Classroom vêm em UTC e são convertidos para o fuso do script.
- **Privilégio mínimo:** Classroom somente leitura, painel restrito ao dono e segredos fora do repositório.

## ⚠️ Limitações conhecidas

- Formulários que exigem login (comuns em contas escolares) não podem ser lidos pelo script.
- Contas Google Workspace de escolas podem bloquear Apps Script ou o acesso à API do Classroom.
- O Google pode disparar os gatilhos com até 15 minutos de atraso.

## 🤝 Créditos

Projeto idealizado e testado por **Paulo Magalhães**, desenvolvido com apoio do assistente de IA Claude, da Anthropic.

## 📄 Licença

Distribuído sob a licença MIT. Veja [LICENSE](LICENSE).
