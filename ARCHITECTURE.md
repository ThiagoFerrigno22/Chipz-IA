# Chipz.IA Architecture

Chipz.IA is intentionally built with **zero npm runtime dependencies**, running directly on **Node.js >= 24** (`node:http`, `node:sqlite`, `node:crypto`, `node:fs`, `node:child_process`, `node:test`) and a vanilla HTML/CSS/JavaScript frontend.

## Module Map

| File / Directory | Responsibility |
|---|---|
| `server.mjs` | Core HTTP server, SQLite schema/migrations, authentication, RBAC, CSRF, encrypted secret vault, chat/work/image endpoints, and audit logging. |
| `server-deploy.mjs` | Version constant, remote HTTPS origin validation, CSRF write checks (`allowWrite`), and `localOnly` route restrictions. |
| `server-public.mjs` | Optional secondary reverse-proxy listener (`127.0.0.1:3435`) with an explicit allowlist of public-safe routes (`publicRoute`). |
| `gateway.mjs` | Modality catalog (`chat`, `work`, `images`) and specialist policy validation. |
| `memory.mjs` & `continuity.mjs` | Deterministic conversation memory selection and structured handoff generation (prioritizing recent user facts/corrections over stale AI output within a strict byte budget). |
| `gemini.mjs` | Google Gemini API adapter (`generativelanguage.googleapis.com`). |
| `cloud-providers.mjs` | Registry of official cloud chat/work providers (**Groq** and **NVIDIA NIM**). |
| `nvidia.mjs` | NVIDIA NIM chat/work API adapter. |
| `nvidia-images.mjs` | NVIDIA FLUX.1-dev image generation adapter. |
| `cloudflare-images.mjs` | Cloudflare Workers AI FLUX.1 Schnell image generation adapter. |
| `ollama.mjs` | Local Ollama HTTP API adapter (`127.0.0.1:11434`) with reasoning-tag stripping. |
| `work.mjs` | Work mode planner, fast single-file and multi-file project editing, static validation, and revision checks. |
| `work-assets.mjs` | Pure-Node ZIP exporter, project inspector, and sandboxed HTML preview builder. |
| `work-runner.mjs` | Optional isolated Docker container runner and document renderer coordinator. |
| `docs-engine/` | Optional Python container (`Dockerfile` + `render.py`) for converting Markdown/CSV/JSON data into DOCX, XLSX, PPTX, and PDF without executing user code. |
| `maintenance.mjs` | Atomic SQLite + `provider.key` backup creation and integrity-verified restore. |
| `recover-admin.mjs` | Local CLI utility for resetting a locked-out admin password with automatic pre-recovery backup. |
| `public/` | Vanilla SPA frontend (`index.html`, `app.js`, `style.css`, `v2.css`, `logo.png`). |

## Structured memory corrections

For example, after `The port for Atlas is 3001.` and `Correction: the port for Atlas is 3002.`, the handoff keeps 3002 as the current user fact. The Spanish pair `El puerto de Atlas es 3001.` and `Corrección: el puerto de Atlas es 3002.` works the same way.

The English and Spanish rules cover explicit `is` / `es` statements with numeric ports or digit-bearing codes, identifiers and endpoint IDs. Repeat the same field and project label when correcting a value. The matcher keeps different projects separate and does not translate labels across languages. Questions and assistant suggestions cannot replace user facts.

## Data & Persistence

- **Database:** SQLite (`data/chipz.sqlite`) in WAL mode with `PRAGMA foreign_keys = ON`.
- **Key Vault:** On first encrypted write, a 32-byte random key is created at `data/provider.key` (`0o600`). All provider API keys are encrypted with AES-256-GCM (`iv:ciphertext:tag`) before storage in the `integrations`, `flux_credentials`, and `workers_ai` tables.
- **Sessions:** Stored as SHA-256 hashes in the `sessions` table, scoped separately for Admin (`/admin/api`) and Project (`/api`) portals, and further domain-scoped when served through `server-public.mjs`.

## Request Lifecycle & Isolation

1. **Origin & Security Headers:** Every response sets strict CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy: no-referrer`.
2. **Route Filtering:** On the optional public listener (`server-public.mjs`), only allowlisted paths/methods are reachable; sensitive admin configuration routes are blocked via `localOnly()`.
3. **CSRF Guard:** All non-GET/HEAD requests must pass `allowWrite()` (`X-Chipz-Request: 1` and exact `Origin` match).
4. **RBAC & Project Isolation:** Members can only read/write their own `primary_project` and its chats/files. Cross-project access returns `404` or `403`.
5. **Quota & Consent:** External cloud API calls verify project permission, provider enablement, explicit user consent, and per-project + global daily limits before making outbound HTTP requests.
