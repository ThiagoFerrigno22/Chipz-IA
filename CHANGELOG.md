# Changelog

All notable changes to **Chipz.IA** are documented in this file.

## [0.1.0-alpha] — 2026-12-14 (First Public Release — based on internal v0.25.5)

### Changed
- First public open-source release of **Chipz.IA Community Edition** under the **Apache License 2.0**, derived from the internal `v0.25.5` codebase.
- Removed experimental personal-session integrations (`bridge-extension`, `bridge.mjs`, `chatgpt-plan.mjs`, `codex-local.mjs`) so that all public integrations rely strictly on official APIs or local models.
- Removed private deployment notes, personal migration hooks, and personal placeholder names.
- Added comprehensive open-source documentation (`README.md`, `README.pt-BR.md`, `ARCHITECTURE.md`, `CONTRIBUTING.md`, `SECURITY.md`, `ROADMAP.md`, `THIRD_PARTY_NOTICES.md`, `SUPPORT.md`, `docs/`), GitHub Issue/PR templates, and GitHub Actions CI.
- Added dedicated Community Edition validation tests (`tests-community.mjs`).

## [0.25.5] — 2026-11-23

### Added
- **Cloudflare Workers AI (`@cf/black-forest-labs/flux-1-schnell`)** as a second official image generation provider alongside NVIDIA FLUX.1-dev, with per-project and global daily quotas.

## [0.25.4] — 2026-11-23

### Added
- Dedicated **Work conversation** per project, isolated from general Chat history.
- Browser-persisted local folder authorization for Work mode (File System Access API).

## [0.25.1 – 0.25.3] — 2026-11-23

### Added
- Browser-authorized local PC folder editing in Work mode, proposal review, revision conflict protection, and automatic multi-file writes.

## [0.24.6 – 0.25.0] — 2026-11-23

### Added
- Top-bar modality selector (`chat`, `work`, `images`), Direct Send vs. Prepare First specialist model flows, NVIDIA **FLUX.1-dev** image generation, and dedicated FLUX API key configuration.

## [0.24.0 – 0.24.5] — 2026-11-22 to 2026-11-23

### Added
- Public reverse-proxy web gateway (`server-public.mjs`), `/dev` remote admin entry, project-level AI model selection, and explicit per-project authorization.

## [0.15.0 – 0.23.0] — 2026-11-21 to 2026-11-22

### Added
- Official cloud providers (**Groq**, **NVIDIA NIM**), structured memory and handoff engine (`memory.mjs`, `continuity.mjs`), Work engine (`work.mjs`, `work-assets.mjs`), isolated Docker runner (`work-runner.mjs`), document renderer (`docs-engine/`), and backup/restore/recovery tooling (`maintenance.mjs`, `recover-admin.mjs`).

## [0.3.1 – 0.14.0] — 2026-11-19 to 2026-11-21

### Added
- Core Node.js + SQLite platform, separate Admin/Project session cookies, Google Gemini API integration, Ollama local LLM integration, and audit logging.
