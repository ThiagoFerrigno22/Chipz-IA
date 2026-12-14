# Contributing to Chipz.IA

Thank you for your interest in contributing to **Chipz.IA Community Edition**! We welcome bug reports, documentation improvements, security reviews, tests, UI enhancements, and new official AI provider adapters.

## Guiding Principles

1. **Zero runtime dependencies in core:** Keep the Node.js server and vanilla frontend free of unnecessary npm packages and build chains unless a strong, approved architectural need arises.
2. **Official APIs & local models only:** Do not submit integrations that scrape consumer web UIs, hijack personal browser sessions, or violate provider Terms of Service.
3. **Privacy & security first:** Never log secrets, never relax project/user isolation, never weaken CSP/CSRF/cookie boundaries, and never enable automatic paid fallbacks without explicit user consent.
4. **Small, testable, verifiable changes:** Every feature or bug fix should come with automated tests using `node:test` and local mocks (zero real API charges in CI).

## Getting Started

1. Ensure you have **Node.js >= 24** installed (`node -v`).
2. Fork the repository and clone your fork locally.
3. Run the test suite to verify your baseline:
   ```bash
   npm test
   ```
4. Create a feature branch:
   ```bash
   git checkout -b feat/your-feature-name
   ```

## How to Add a New AI Provider

See [docs/ADDING_PROVIDERS.md](docs/ADDING_PROVIDERS.md) for a step-by-step guide on implementing a new chat, work, or image provider adapter with encrypted key storage, daily quotas, and mock tests.

## Pull Request Checklist

Before opening a Pull Request, please verify:

- [ ] `npm test` passes completely with zero failures and zero skipped tests.
- [ ] No real API keys, tokens, personal paths, or SQLite files are included (`git status` is clean of `data/` and `.env`).
- [ ] New routes enforce authentication, role checks (`admin` vs. `member`), project ownership, and CSRF headers (`X-Chipz-Request`).
- [ ] Documentation (`README.md`, `ARCHITECTURE.md`, or `docs/`) is updated if behavior changed.
- [ ] Tests use local mocks and do not make live network calls to external APIs.

## Code of Conduct

All participants must abide by our [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
