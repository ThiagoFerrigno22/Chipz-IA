# Chipz.IA Public Roadmap

This roadmap reflects real, planned priorities for **Chipz.IA Community Edition**. Items are not committed to fixed release dates and welcome community contributions.

## Near-Term Priorities

1. **Internationalization (i18n):**
   - Extract UI strings from `public/app.js` and add full English (`en`) alongside Portuguese (`pt-BR`), plus community translation support.
2. **Additional Official AI Providers:**
   - OpenAI API (official API key adapter, chat + image models).
   - Anthropic Claude API (official Messages API adapter).
   - OpenRouter / OpenAI-compatible custom base URL adapter (with strict SSRF/origin validation).
3. **Security Hardening:**
   - Re-introduce optional **TOTP (2FA)** for remote Admin logins with clean secret generation and recovery codes.
   - Expand automated security regression tests and CI checks.

## Mid-Term Priorities

4. **Audio Modality:**
   - Text-to-Speech (TTS) and Speech-to-Text (transcription) through official APIs or local engines, integrated into the existing per-project permission and quota gateway.
5. **Video Modality:**
   - Asynchronous video generation workflow (status polling, resumable job tracking without duplicate submissions, explicit balance/credit checks, and per-project limits).
6. **Work Mode Evolution:**
   - Richer diff previews before applying file edits.
   - Safer isolated test-running workflows and optional official API connectors.

## Long-Term Priorities

7. **Cost & Usage Analytics Dashboard:**
   - Per-project, per-provider, per-modality, and per-model breakdown of requests, tokens, and estimated usage.
8. **Modular Frontend & Mobile Experience:**
   - Improved responsive mobile UI / PWA support while preserving the zero-build simplicity of the core project.
9. **Self-Hosting Packaging:**
   - Official `Dockerfile` and `docker-compose.yml` for one-command Linux/macOS/Windows self-hosting.
