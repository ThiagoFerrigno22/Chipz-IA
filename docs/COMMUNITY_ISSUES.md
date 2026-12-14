# Initial Community Issues (Curated Backlog)

These real, well-scoped tasks are ready to be opened as GitHub Issues upon repository launch. Each issue is categorized by **difficulty**, **area**, and **recommended labels**.

---

### 1. Internationalization (i18n) — Extract UI strings & add English (`en`)
- **Difficulty:** Medium | **Area:** Interface & Accessibility | **Labels:** `enhancement`, `help wanted`
- **Description:** Extract hardcoded Portuguese (`pt-BR`) UI strings from `public/app.js` and `public/index.html` into a lightweight zero-dependency dictionary (`public/i18n/pt-BR.js` and `public/i18n/en.js`) with a language selector stored in `localStorage`.

### 2. Add Official OpenAI API Provider Adapter (`openai.mjs`)
- **Difficulty:** Easy–Medium | **Area:** Provider Integration | **Labels:** `enhancement`, `good first issue`, `help wanted`
- **Description:** Implement an official OpenAI API adapter following `docs/ADDING_PROVIDERS.md`, register it in `cloud-providers.mjs`, and include offline mock tests covering encrypted key storage, project isolation, and quota limits.

### 3. Add Official Anthropic Claude API Provider Adapter (`anthropic.mjs`)
- **Difficulty:** Easy–Medium | **Area:** Provider Integration | **Labels:** `enhancement`, `good first issue`, `help wanted`
- **Description:** Implement an official Anthropic Messages API adapter (`https://api.anthropic.com/v1/messages`) with encrypted key vaulting, per-project permissions, and mock tests.

### 4. Add OpenRouter / OpenAI-Compatible Custom Endpoint Adapter
- **Difficulty:** Medium | **Area:** Provider Integration | **Labels:** `enhancement`, `help wanted`
- **Description:** Support OpenRouter (and optionally allowlisted OpenAI-compatible endpoints) with strict HTTPS/SSRF host validation and dynamic or curated model selection.

### 5. Re-introduce Optional TOTP (2FA) for Remote Admin Logins
- **Difficulty:** Medium–Hard | **Area:** Security | **Labels:** `security`, `enhancement`, `help wanted`
- **Description:** Implement standards-compliant RFC 6238 TOTP two-factor authentication (pure Node `node:crypto`, zero dependencies) for `/admin` and `/dev` remote logins, including fresh secret generation, QR/otpauth URI display, single-use recovery codes, and unit tests.

### 6. Add Official `Dockerfile` and `docker-compose.yml` for Self-Hosting
- **Difficulty:** Easy | **Area:** Documentation & Self-Hosting | **Labels:** `good first issue`, `documentation`, `enhancement`
- **Description:** Provide a production-ready Node 24-slim `Dockerfile` (non-root user, mounted `/app/data` volume, healthcheck) and `docker-compose.yml` for easy Linux/macOS/Windows deployment.

### 7. Improve Keyboard Navigation & ARIA Accessibility in Chat and Work Views
- **Difficulty:** Easy | **Area:** Interface & Accessibility | **Labels:** `good first issue`, `enhancement`
- **Description:** Audit `public/app.js`, `public/style.css`, and `public/v2.css` for keyboard focus traps in modals, ARIA live regions for toast notifications, and screen-reader labels on mode switcher buttons.

### 8. Side-by-Side Diff Preview in Work Mode Before Applying Multi-File Edits
- **Difficulty:** Medium | **Area:** Work & Developer Tools | **Labels:** `enhancement`, `help wanted`
- **Description:** Render a clean line-by-line diff preview of proposed Work edits before writing to internal project revisions or browser-authorized local folders.

### 9. Structured Memory Benchmarks & Multilingual Fact-Extraction Tests
- **Difficulty:** Medium | **Area:** Memory & Context | **Labels:** `enhancement`, `help wanted`, `good first issue`
- **Description:** Expand `tests-memory.mjs` with English and Spanish fact/correction test cases in `continuity.mjs` so deterministic handoffs work equally well across languages.

### 10. Usage & Quota Analytics Summary View in Admin Dashboard
- **Difficulty:** Medium | **Area:** Performance & Operations | **Labels:** `enhancement`, `help wanted`
- **Description:** Add an aggregated Admin view showing daily/weekly request counts and token totals broken down by project, provider, modality, and model.

### 11. Audio Modality (TTS & Transcription) via Official APIs
- **Difficulty:** Hard | **Area:** Audio & Multimodal | **Labels:** `enhancement`, `help wanted`
- **Description:** Design and implement the `audio` modality in `gateway.mjs` and `server.mjs` with explicit project permissions, daily limits, and mock tests.

### 12. Asynchronous Video Generation Pipeline (Status Polling & Idempotency)
- **Difficulty:** Hard | **Area:** Video & Multimodal | **Labels:** `enhancement`, `help wanted`
- **Description:** Implement a provider-agnostic async job state machine (`queued` → `running` → `completed`/`failed`) with resumable polling, duplicate-submission prevention, and explicit credit confirmation before paid API calls.
