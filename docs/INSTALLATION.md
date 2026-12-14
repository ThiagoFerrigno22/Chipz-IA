# Installation & Self-Hosting Guide

## Prerequisites

- **Node.js 24.0+** (`node -v`) — Chipz.IA uses Node's built-in `node:sqlite` and `node:test` modules and requires **no `npm install`**.
- A modern browser (**Chrome** or **Edge** recommended if you plan to use browser-authorized local PC folders in Work mode).

## 1. Local Installation (Windows, macOS, Linux)

```bash
git clone https://github.com/ThiagoFerrigno22/Chipz-IA.git
cd Chipz-IA
npm start
```

The server binds to loopback by default (`http://127.0.0.1:3434`).
On Windows, you can also start it via `INICIAR.bat`.

## 2. Initial Admin Setup

1. Open `http://127.0.0.1:3434/admin`.
2. Create the single initial **Admin** account (password must be 12–128 characters).
3. Public self-registration is intentionally disabled. Additional user accounts (project portals) are created by the Admin inside `/admin`.

## 3. Configuring Official AI Providers

All API keys are configured locally inside `/admin` → **Integrações** and encrypted at rest using AES-256-GCM (`data/provider.key`):

- **Google Gemini API:** Obtain a key from [Google AI Studio](https://aistudio.google.com/api-keys).
- **Groq API:** Obtain a key from [Groq Console](https://console.groq.com/keys).
- **NVIDIA NIM & FLUX.1-dev:** Obtain keys from [NVIDIA Build](https://build.nvidia.com/models).
- **Cloudflare Workers AI (FLUX.1 Schnell):** Provide your 32-char Cloudflare Account ID and a Workers AI API token.
- **Ollama (Local AI):** Install [Ollama](https://ollama.com/) locally on `http://127.0.0.1:11434` and authorize **IA local** per project.

After configuring a provider, enable it for specific projects under **APIs do projeto** and **Modalidades do projeto** (`chat`, `work`, `images`).

## 4. Environment Variables

See `.env.example` for optional environment variables (`CHIPZ_PORT`, `CHIPZ_DB`, `CHIPZ_PUBLIC_PORT`, `CHIPZ_REMOTE_ORIGIN`, `CHIPZ_OLLAMA_URL`).

## 5. Backups, Restore & Local Admin Recovery

- **Backup:** Run `node maintenance.mjs backup` (or `BACKUP.bat` on Windows). Backups include both `chipz.sqlite` and `provider.key` — **keep backups strictly private and never share them**.
- **Restore:** Run `node maintenance.mjs restore <backup-folder> <target-folder>` (or `RESTAURAR.bat`). Integrity hashes are verified before restoring, and active sessions are revoked.
- **Admin Password Recovery (Local Only):** Stop the server and run `node recover-admin.mjs` (or `RECUPERAR-SENHA-ADM.bat`). It automatically creates a backup, resets only the admin password, and revokes old sessions.

## 6. Optional Remote Self-Hosting

Chipz.IA supports two self-hosting patterns behind HTTPS:

1. **Private Tailnet HTTPS (`CHIPZ_REMOTE_ORIGIN` / `remote-origin.txt`):** Restricts remote access to an explicit `https://*.ts.net` origin with `Strict-Transport-Security` and `localOnly` protection for sensitive setup/key routes.
2. **Reverse-Proxy Public Gateway (`public-access.json`):** Runs a secondary loopback listener (`127.0.0.1:3435`) restricted to the explicit route allowlist in `server-public.mjs`. Run `node configurar-publico.mjs` locally to configure your HTTPS origin and generate the local session scope secret.
