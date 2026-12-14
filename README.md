<p align="center">
  <img src="public/logo.png" alt="Chipz.IA Logo" width="140" />
</p>

<h1 align="center">Chipz.IA — Community Edition</h1>

<p align="center">
  <strong>Self-hosted, zero-dependency multi-AI workspace with project isolation, structured memory handoffs, local Work file editing, and official API gateways.</strong>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-blue.svg" alt="License: Apache-2.0" /></a>
  <img src="https://img.shields.io/badge/Node.js-%3E%3D24-339933.svg" alt="Node.js >= 24" />
  <img src="https://img.shields.io/badge/Dependencies-Zero-brightgreen.svg" alt="Zero npm runtime dependencies" />
  <img src="https://img.shields.io/badge/Release-v0.1.0--alpha-orange.svg" alt="Release v0.1.0-alpha" />
</p>

<p align="center">
  <a href="README.pt-BR.md">Português (Brasil)</a> ·
  <a href="ARCHITECTURE.md">Architecture</a> ·
  <a href="docs/INSTALLATION.md">Installation Guide</a> ·
  <a href="docs/ADDING_PROVIDERS.md">Adding Providers</a> ·
  <a href="ROADMAP.md">Roadmap</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

---

## What is Chipz.IA?

**Chipz.IA** is a lightweight, self-hosted web platform that unifies multiple official AI providers inside a single private workspace — without vendor lock-in, without mandatory paid subscriptions, and with **zero npm runtime dependencies** (built purely on Node.js 24+ native APIs and SQLite).

It was designed for individuals, families, educators, and small teams who want:

- **One workspace, multiple AIs:** Switch between Google Gemini, Groq, NVIDIA NIM, and local Ollama models inside the same conversation using deterministic **structured memory handoffs**.
- **Strict project & account isolation:** An administrator creates private accounts and projects (no public self-signup), controlling exactly which APIs, models, modalities, and daily quotas each project can access.
- **Cost & quota visibility by default:** Per-project and global daily limits, explicit consent before external API calls, and **no automatic paid fallback**.
- **Dedicated Work mode:** Separate Work conversations per project with revision-tracked file editing, browser-authorized local PC folder editing (File System Access API), optional sandboxed Docker execution, and document rendering.

> **Status:** `v0.1.0-alpha` is the first public release of **Chipz.IA Community Edition**, derived from the internal `v0.25.5` codebase with personal/experimental consumer-session wrappers removed so that every integration relies strictly on official APIs or local models.

---

## Features (Verified & Implemented)

| Capability | Details |
|---|---|
| **Multi-AI Chat** | Google Gemini API, Groq (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`), NVIDIA NIM (Nemotron / catalog models), Ollama local models, and Manual/Notes mode. |
| **Structured Memory & Handoff** | Deterministic context selection (`memory.mjs`, `continuity.mjs`) that prioritizes recent user facts/corrections over stale AI replies when switching models — without re-sending entire transcripts. |
| **AI Image Generation** | Official NVIDIA FLUX.1-dev (`nvidia-images.mjs`) and Cloudflare Workers AI FLUX.1 Schnell (`cloudflare-images.mjs`), with inline gallery storage and downloads. |
| **Gateway & Specialist Flows** | Per-project modality controls (`chat`, `work`, `images`) and admin-configurable model routing (**Direct Send** vs. **Prepare First**). |
| **Work Mode & File Editing** | Dedicated Work conversation isolated from general Chat; revision-tracked project files; browser-authorized local folder editing (Chrome/Edge); atomic multi-file writes with concurrency checks. |
| **Isolated Execution & Docs (Optional)** | Hardened Docker container runner (`work-runner.mjs` — `--network=none`, `--read-only`, `--cap-drop=ALL`, non-root) and isolated document renderer (`docs-engine/` for DOCX, XLSX, PPTX, PDF). |
| **Security & Multi-Portal Auth** | Separate Admin (`/admin`) and Project (`/`) cookie scopes (`HttpOnly`, `SameSite=Strict`), `scrypt` password hashing, AES-256-GCM encrypted API key vault (`data/provider.key`), CSRF origin checks, strict CSP, and login rate limiting. |
| **Zero-Dependency Core** | Runs directly on **Node.js >= 24** (`node:http`, `node:sqlite`, `node:crypto`, `node:test`) with no bundler and no `node_modules`. |

---

## Architecture Overview

```mermaid
flowchart LR
  Browser["Browser (Admin / Project Portal)"] --> HTTP["Node.js 24 HTTP Server (server.mjs)"]
  HTTP --> Auth["Auth, RBAC, CSRF & Rate Limits"]
  HTTP --> DB[("SQLite WAL + AES-256-GCM Vault")]
  HTTP --> Mem["Memory & Continuity Engine (memory.mjs)"]
  HTTP --> Gateway["Provider & Modality Gateway (gateway.mjs)"]
  Gateway --> Gemini["Google Gemini API"]
  Gateway --> Groq["Groq API"]
  Gateway --> NVIDIA["NVIDIA NIM & FLUX.1-dev"]
  Gateway --> CF["Cloudflare Workers AI (FLUX.1 Schnell)"]
  Gateway --> Ollama["Ollama (Local LLM)"]
  HTTP --> Work["Work Engine (work.mjs / work-runner.mjs)"]
  Work -.-> Docker["Optional Isolated Docker Runner & Docs Engine"]
```

For full technical details, see [ARCHITECTURE.md](ARCHITECTURE.md).

---

## Requirements

- **Node.js 24.0 or higher** (uses built-in `node:sqlite` and `node:test`).
- Modern browser (Chrome or Edge recommended if using local folder authorization in Work mode).
- Optional:
  - **Ollama** running locally on `http://127.0.0.1:11434` for offline/local chat.
  - **Docker** (Linux containers) only if you want to enable the isolated code runner or document renderer.
- Your own API keys for any cloud provider you choose to enable (Google AI Studio, Groq, NVIDIA Build, Cloudflare Workers AI).

---

## Quick Start

1. **Clone the repository:**
   ```bash
   git clone https://github.com/ThiagoFerrigno22/Chipz-IA.git
   cd Chipz-IA
   ```

2. **Start the server (no `npm install` needed!):**
   ```bash
   npm start
   ```
   Or on Windows, double-click `INICIAR.bat`.

3. **Create the initial Admin account:**
   Open `http://127.0.0.1:3434/admin` in your browser and create the administrator account (minimum 12-character password).

4. **Configure your providers:**
   In the local Admin panel → **Integrações** (Integrations), add your own API key(s) for Gemini, Groq, NVIDIA NIM, or Cloudflare Workers AI, set daily limits, and authorize them per project.

5. **Run the automated test suite (uses local mocks, zero API cost):**
   ```bash
   npm test
   ```

See [docs/INSTALLATION.md](docs/INSTALLATION.md) for backup/restore scripts, reverse-proxy self-hosting, and admin password recovery.

---

## Known Limitations & Roadmap

- **UI Language:** The web interface is currently written in Portuguese (`pt-BR`). Internationalization (`i18n`, starting with English) is a top community priority.
- **Video & Audio:** Planned modalities — not yet implemented in this release.
- **Work Local Folder Scope:** Text and code files only (up to 100 files / 24 KB per file / ~56 KB context budget); no binary editing, arbitrary file deletion, or unrestricted shell access.
- **Remote Admin 2FA (TOTP):** Planned for re-introduction on remote deployments; sensitive credential management stays restricted to local loopback access (`127.0.0.1`).

See [ROADMAP.md](ROADMAP.md) for upcoming milestones.

---

## Contributing

Contributions are welcome from developers worldwide! Whether you want to add an OpenAI / Anthropic / OpenRouter provider adapter, build i18n support, strengthen security, or improve tests:

- Read [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/ADDING_PROVIDERS.md](docs/ADDING_PROVIDERS.md).
- Browse curated starter tasks in [docs/COMMUNITY_ISSUES.md](docs/COMMUNITY_ISSUES.md).
- Follow our [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) and report vulnerabilities privately via [SECURITY.md](SECURITY.md).

---

## License

Licensed under the [Apache License 2.0](LICENSE) — Copyright © 2026 Thiago Alves Caratin Ferrigno. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for optional third-party component notices.
