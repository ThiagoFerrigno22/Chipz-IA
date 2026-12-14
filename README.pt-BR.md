<p align="center">
  <img src="public/logo.png" alt="Logotipo Chipz.IA" width="140" />
</p>

<h1 align="center">Chipz.IA — Community Edition</h1>

<p align="center">
  <strong>Plataforma self-hosted multi-IA com zero dependências npm, isolamento de projetos, memória e handoff estruturados, modo Work com edição autorizada de arquivos e gateway de APIs oficiais.</strong>
</p>

<p align="center">
  <a href="README.md">English</a> ·
  <a href="ARCHITECTURE.md">Arquitetura</a> ·
  <a href="docs/INSTALLATION.md">Guia de Instalação</a> ·
  <a href="docs/ADDING_PROVIDERS.md">Adicionar Provedores</a> ·
  <a href="ROADMAP.md">Roadmap</a> ·
  <a href="CONTRIBUTING.md">Como Contribuir</a>
</p>

---

## O que é a Chipz.IA?

A **Chipz.IA** é uma plataforma web leve e auto-hospedada (self-hosted) que reúne múltiplos provedores oficiais de inteligência artificial em um único espaço privado — sem dependência de um único fornecedor, sem assinaturas obrigatórias e com **zero dependências externas no `package.json`** (construída puramente sobre recursos nativos do Node.js 24+ e SQLite).

Foi projetada para indivíduos, famílias, educadores e pequenas equipes que desejam:

- **Um único ambiente, várias IAs:** Alterne entre Google Gemini, Groq, NVIDIA NIM e modelos locais via Ollama dentro da mesma conversa usando **memória e handoff estruturados**.
- **Isolamento estrito de contas e projetos:** O administrador cria contas e projetos privados (sem cadastro público), decidindo exatamente quais APIs, modelos, modalidades e cotas diárias cada projeto pode utilizar.
- **Visibilidade de limites e controle de custos:** Cotas diárias por projeto e globais, consentimento explícito antes de chamadas externas e **sem fallback pago automático**.
- **Modo Work dedicado:** Conversa Work separada do Chat geral, edição de arquivos com controle de revisões, edição autorizada em pasta local do PC via navegador (File System Access API), além de executor Docker isolado e renderizador de documentos opcionais.

> **Estado:** A versão `v0.1.0-alpha` é a primeira release pública da **Chipz.IA Community Edition**, derivada da base interna `v0.25.5`, com remoção de integrações experimentais ligadas a sessões pessoais de navegador/assinatura para garantir uso estrito de APIs oficiais e modelos locais.

---

## Funcionalidades Reais e Validadas

- **Chat Multi-IA:** Google Gemini API, Groq (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`), NVIDIA NIM, Ollama (IA local) e modo Manual/Notas.
- **Memória e Handoff Estruturado:** Seleção determinística de contexto (`memory.mjs`, `continuity.mjs`) que preserva fatos e correções recentes do usuário ao trocar de IA sem reprocessar todo o histórico.
- **Geração de Imagens:** NVIDIA FLUX.1-dev e Cloudflare Workers AI FLUX.1 Schnell integrados na conversa, com armazenamento local e download.
- **Gateway e Fluxos Especialistas:** Permissões por projeto (`chat`, `work`, `images`) e configuração administrativa de **Envio direto** vs. **Preparar antes**.
- **Modo Work:** Histórico isolado do Chat geral, arquivos versionados, gravação automática em pasta autorizada no Chrome/Edge com verificação de concorrência, exportação ZIP e prévia HTML em sandbox.
- **Segurança:** Cookies separados para `/admin` e `/`, senhas com `scrypt`, cofre de chaves de API com AES-256-GCM (`data/provider.key`), proteção CSRF, CSP estrito e limitação de tentativas de login.

---

## Requisitos e Início Rápido

- **Node.js >= 24** (usa `node:sqlite` e `node:test` nativos).
- Navegador moderno (Chrome ou Edge recomendados para autorização de pasta local no Work).
- Chaves de API próprias dos provedores oficiais que desejar ativar.

```bash
git clone https://github.com/ThiagoFerrigno22/Chipz-IA.git
cd Chipz-IA
npm start
```

No Windows, também é possível iniciar com `INICIAR.bat`. Em seguida, acesse `http://127.0.0.1:3434/admin` para criar a conta administrativa inicial.

Para rodar toda a suíte de testes automatizados (100% local com mocks, sem consumir APIs pagas):

```bash
npm test
```

Consulte [docs/INSTALLATION.md](docs/INSTALLATION.md), [ARCHITECTURE.md](ARCHITECTURE.md) e [CONTRIBUTING.md](CONTRIBUTING.md) para detalhes completos.

---

## Limitações Conhecidas

- A interface web está atualmente em português (`pt-BR`); internacionalização (`i18n` em inglês e outros idiomas) está no roadmap prioritário.
- Modalidades de **Áudio** e **Vídeo** ainda não possuem APIs integradas nesta versão.
- O fluxo de pasta local no Work atua apenas sobre arquivos de texto/código (até 100 arquivos / 24 KB por arquivo).

---

## Licença

Licenciado sob a [Apache License 2.0](LICENSE) — Copyright © 2026 Thiago Alves Caratin Ferrigno. Consulte [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) para avisos de componentes opcionais de terceiros.
