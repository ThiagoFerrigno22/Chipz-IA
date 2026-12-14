# Security Policy

## Supported Versions

Security fixes are applied to the latest Community Edition release on the default branch.

| Version | Supported |
|---|---|
| `0.1.0-alpha` (Community Edition, based on `v0.25.5`) | Yes |
| Earlier private builds | No |

## Security Architecture Highlights

Chipz.IA is designed for private, self-hosted operation with defense in depth:

- **Password storage:** `scrypt` per-user salted hashes verified with `crypto.timingSafeEqual` (12–128 character passwords).
- **API key vault:** Provider secrets are encrypted at rest with **AES-256-GCM** using a locally generated 32-byte key (`data/provider.key`, mode `0600`) and are never returned to the frontend.
- **Portal & session isolation:** Admin (`/admin/api`) and Project (`/api`) portals use separate `HttpOnly; SameSite=Strict` cookies and role-bound session verification.
- **CSRF & origin enforcement:** State-changing requests require `X-Chipz-Request: 1` and exact `Origin` validation.
- **Browser headers:** Strict `Content-Security-Policy` (`default-src 'self'`, `frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and HSTS on remote HTTPS deployments.
- **Local-only sensitive operations:** Initial admin setup and sensitive provider credential writes are blocked on remote connections (`localOnly` in `server-deploy.mjs`).
- **Sandboxed execution (optional):** `work-runner.mjs` runs containers with `--network=none`, `--read-only`, `--cap-drop=ALL`, `--security-opt=no-new-privileges`, non-root `65534:65534`, and strict memory/CPU/PID caps.

## Reporting a Vulnerability

**Please do NOT open a public GitHub issue for security vulnerabilities.**

Instead:
1. Use **GitHub Private Vulnerability Reporting** (Security tab → *Report a vulnerability*) once published on GitHub.
2. Include a clear description, affected file/route, reproduction steps, and potential impact.
3. Do not include real API keys or production user data in your report.

We aim to acknowledge reports within 72 hours and coordinate a fix before public disclosure.

## Operator Security Recommendations

- Keep `data/` (`chipz.sqlite` and `provider.key`) strictly private and excluded from backups shared with third parties.
- Never commit `.env`, `public-access.json`, `remote-origin.txt`, or `data/` to version control.
- Use free-tier or spend-capped API keys when possible, and configure per-project daily quotas in `/admin`.
- When exposing Chipz.IA remotely behind a reverse proxy or tunnel, always use HTTPS and monitor `/admin` audit logs.
