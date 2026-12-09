<div align="center">

# 📚 Agente do Classroom

**Assistente de estudos que monitora o Google Classroom, avisa sobre atividades novas, coloca os prazos na Agenda e prepara o pedido pronto para o Claude, sem nunca entregar nada sozinho.**

[![CI](https://github.com/PaulinhoMDS/Agente-Do-Classroom/actions/workflows/ci.yml/badge.svg)](https://github.com/PaulinhoMDS/Agente-Do-Classroom/actions/workflows/ci.yml)
![Google Apps Script](https://img.shields.io/badge/Google%20Apps%20Script-4285F4?logo=google&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-V8-F7DF1E?logo=javascript&logoColor=black)
![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green)

[Funcionalidades](#-funcionalidades) · [Arquitetura](#-arquitetura) · [Como instalar](#-como-instalar) · [Testes](#-qualidade-e-testes) · [English](#-english-summary)

<img src="docs/images/tela-funcionamento.png" alt="Painel web do Agente do Classroom" width="820">

</div>

---

## 🎯 O problema

Quem estuda com o Google Classroom precisa entrar várias vezes por dia para ver se há atividade nova, abrir cada anexo e lembrar de cada prazo. É fácil perder uma entrega.

O **Agente do Classroom** faz essa vigilância sozinho, 24 horas por dia, na nuvem do Google e de graça. Quando chega uma atividade, ele avisa, organiza tudo numa página e deixa o pedido pronto para estudar com IA. **Quem revisa e entrega é sempre o aluno.**

## ✨ Funcionalidades

| | Funcionalidade | Como funciona |
|---|---|---|
| 🔎 | **Monitoramento** | Verifica as turmas ativas na frequência escolhida (de 5 minutos a 1 hora). |
| 📧 | **Aviso por e-mail** | Envia só para o aluno: turma, título, prazo e o link da página do pedido. |
| 📎 | **Leitura de anexos** | Extrai texto de Documentos, Apresentações, Planilhas, PDFs, Word e imagens (OCR). |
| 📋 | **Leitura de Formulários** | Lê perguntas e alternativas de Formulários Google públicos anexados. |
| 📝 | **Página do pedido** | Página web só do aluno com enunciado, anexos, rascunho (opcional) e o pedido pronto. |
| ✨ | **Abrir no Claude** | Um botão abre o Claude com o pedido completo já escrito; o aluno revisa e envia. |
| 📅 | **Agenda do Google** | Evento no dia e hora do prazo, com avisos na tela 1 dia e 3 horas antes. |
| ⏰ | **Lembrete diário** | No horário escolhido, mostra as atividades que ainda não foram entregues. |
| 🖥️ | **Painel web** | Pendentes, atrasadas e entregues, com links e configurações sem editar código. |

<table>
  <tr>
    <td align="center"><img src="docs/images/agenda-computador.png" alt="Aviso da Agenda no computador" width="380"><br><sub>Aviso na tela do computador</sub></td>
    <td align="center"><img src="docs/images/agenda-celular.jpeg" alt="Avisos da Agenda e do e-mail no celular" width="300"><br><sub>Avisos no celular</sub></td>
  </tr>
</table>

## 🛡️ Segurança e privacidade por design

- **Somente leitura no Classroom** (`classroom.coursework.me.readonly`): a própria API do Google impede o agente de entregar atividades.
- **Nada sai da conta do aluno:** e-mails só para o dono, eventos sem convidados, painel publicado como *"Somente eu"*.
- **Segredos fora do código:** a chave opcional da API fica nas Propriedades do script e nunca vai para o repositório.
- **Humano no controle:** a IA prepara, o aluno revisa, reescreve e decide o que entregar.

## 🧱 Arquitetura

```mermaid
flowchart LR
    A[⏱️ Gatilho de tempo<br/>5 min a 1 h] --> B[Classroom API<br/>somente leitura]
    B -->|atividade nova| C[Drive API e Formulários<br/>leitura de anexos / OCR]
    C --> D[Pedido<br/>JSON no Drive]
    D --> E[📧 Gmail<br/>aviso para o aluno]
    D --> F[📅 Google Agenda<br/>evento no prazo]
    D --> H[📊 Google Sheets<br/>histórico]
    G[⏱️ Gatilho diário] --> P[Status de entrega<br/>Classroom API] --> F
    E --> W[🌐 App da Web<br/>página do pedido e painel]
    H --> W
    W -->|botão| CL[✨ Claude<br/>pedido pronto]
    CL --> I((Aluno revisa<br/>e entrega))
```

### Organização do código

```
src/
├── Main.gs          # instalação, verificação periódica e fluxo de cada atividade
├── Config.gs        # valores padrão, configurações do painel e gatilhos
├── Classroom.gs     # turmas, atividades, prazos e status de entrega
├── Anexos.gs        # texto de arquivos do Drive (OCR) e de Formulários
├── Pedido.gs        # montagem do pedido, dados em JSON e página do pedido
├── Agenda.gs        # evento no prazo e lembrete diário
├── Historico.gs     # registro em planilha
├── WebApp.gs        # rotas do app da Web e funções do painel
├── Diagnostico.gs   # verificação de configuração para suporte
├── Util.gs          # utilidades
├── Painel.html      # interface do painel
├── Pedido.html      # página do pedido com o botão "Abrir no Claude"
└── appsscript.json  # manifesto: serviços, permissões e app da Web
test/                # testes automatizados (Node.js) com dublês dos serviços Google
```

## 🛠️ Tecnologias

- **Google Apps Script** (JavaScript V8), **HtmlService** e gatilhos de tempo
- **APIs Google:** Classroom, Drive v3, Calendar, Gmail e Sheets
- **Claude** (link com pedido pré-preenchido; API opcional para rascunho automático)
- **Node.js** (`node:test`), **ESLint**, **clasp** e **GitHub Actions**

## 🚀 Como instalar

### Opção 1: pelo terminal (recomendado)

1. Crie um projeto vazio em [script.google.com](https://script.google.com) e copie o **ID do script** (em *Configurações do projeto*).
2. No terminal:

```bash
npm install
npx clasp login
cp .clasp.json.example .clasp.json   # cole o ID do script no arquivo
npm run push                          # envia a pasta src/ para o Apps Script
```

### Opção 2: pelo navegador

1. Crie um projeto em [script.google.com](https://script.google.com).
2. Crie um arquivo para cada `.gs` e `.html` da pasta [`src/`](src) com o mesmo nome e cole o conteúdo.
3. Em **Configurações do projeto**, ative *Mostrar "appsscript.json"* e cole o conteúdo de [`src/appsscript.json`](src/appsscript.json).

### Depois, nas duas opções

1. Execute a função `instalar` e autorize as permissões.
2. Publique o painel em **Implantar > Nova implantação > Aplicativo da Web** (*Executar como: Eu*, *Acesso: Somente eu*). Esse passo é obrigatório: a página do pedido funciona nessa implantação.
3. Ative as **Notificações da área de trabalho** nas configurações do Google Agenda.

| Função | Para quê |
|---|---|
| `instalar` / `desligar` | Liga ou desliga os gatilhos automáticos. |
| `testarComUltimaAtividade` | Executa o fluxo completo com a atividade mais recente. |
| `testarLembreteDiario` | Gera o lembrete diário na hora. |
| `diagnostico` | Mostra turmas, atividades, pendências e gatilhos, e cria um aviso de teste. |

**Rascunho automático (opcional):** crie a propriedade de script `CLAUDE_API_KEY` com uma chave da API da Anthropic. Sem ela, o agente funciona no modo gratuito.

## ✅ Qualidade e testes

```bash
npm run lint   # ESLint
npm test       # testes com node:test
```

Os testes carregam os arquivos `.gs` num ambiente Node com **dublês dos serviços do Google** (Propriedades, Utilities, UrlFetchApp…), cobrindo prazos e fuso horário, montagem do pedido, leitura de Formulários, link do Claude e validação das configurações. O **GitHub Actions** roda lint e testes a cada envio.

## 🧠 Decisões técnicas

- **Sem avalanche de avisos:** na instalação, as atividades existentes são marcadas como vistas; só as novas geram aviso.
- **OCR sem custo:** PDFs, Word e imagens viram uma cópia temporária convertida pelo Drive, que é lida e apagada em seguida.
- **Formulários sem permissão de edição:** as perguntas são lidas da página pública; formulários que exigem login são sinalizados com o link.
- **Limite do link do Claude:** o link `claude.ai/new?q=` aceita cerca de 14 mil caracteres; pedidos maiores são copiados para a área de transferência.
- **Configuração sem código:** o painel salva as preferências e recria os gatilhos na hora.
- **Fuso horário:** prazos do Classroom chegam em UTC e são convertidos para o fuso do script.

## ⚠️ Limitações conhecidas

- Formulários que exigem login (comuns em contas escolares) não podem ser lidos pelo script.
- Contas Google Workspace de escolas podem bloquear Apps Script ou a API do Classroom.
- O Google pode disparar os gatilhos com até 15 minutos de atraso.

## 🌎 English summary

**Classroom Agent** is a Google Apps Script automation that watches a student's Google Classroom, emails them when a new assignment is posted, reads the attachments (including OCR and public Google Forms), adds the due date to Google Calendar with on-screen reminders, and builds a private web page with a ready-to-send prompt that opens in Claude with one click. It runs serverless on Google's infrastructure at no cost, uses **read-only** Classroom access so it can never submit work, and keeps the student in control of every submission. The codebase is modular, linted with ESLint and covered by Node.js unit tests that run on GitHub Actions.

## 🤝 Créditos

Projeto idealizado e testado por **Paulo Magalhães**, desenvolvido com apoio do assistente de IA Claude, da Anthropic.

## 📄 Licença

Distribuído sob a licença MIT. Veja [LICENSE](LICENSE). Histórico de versões em [CHANGELOG.md](CHANGELOG.md).
