# Adding a New Official AI Provider

Chipz.IA is designed so that adding a new official AI provider (such as OpenAI API, Anthropic Claude API, OpenRouter, Mistral, or DeepSeek) requires minimal, self-contained code and zero external npm packages.

## Design Rules

1. **Official APIs only:** Use documented, official HTTP endpoints with standard `fetch()` and user-supplied API keys.
2. **No secret leaks:** Never return raw API keys in responses, logs, or error messages. Use `encrypt()` / `decrypt()` in `server.mjs`.
3. **Explicit quotas & consent:** Enforce per-project and global daily limits, and require explicit user consent (`consent: true`) before sending context to external APIs.
4. **No automatic paid fallback:** If a provider returns 429/5xx or quota is exceeded, return a safe diagnostic error rather than silently routing to another provider.
5. **100% mockable tests:** Every provider must include a `node:test` suite using a local mock server or `--import` mock hook so `npm test` runs offline at zero cost.

## Step-by-Step: Adding a Cloud Chat Provider

### 1. Create the Adapter Module (e.g. `openai.mjs` or `anthropic.mjs`)

Follow the pattern in `nvidia.mjs` or `cloud-providers.mjs`:

```js
export const OPENAI_MODELS = ['gpt-4.1-mini', 'gpt-4.1'];

export async function generateOpenAI({ key, model, prompt, timeoutMs = 45000 }) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    const err = new Error(`Provider returned HTTP ${res.status}.`);
    err.status = res.status === 429 ? 429 : 502;
    throw err;
  }
  const data = await res.json();
  const answer = data?.choices?.[0]?.message?.content?.trim();
  if (!answer) {
    const err = new Error('Empty response from provider.');
    err.status = 502;
    throw err;
  }
  return {
    answer,
    input: data.usage?.prompt_tokens || 0,
    output: data.usage?.completion_tokens || 0,
    total: data.usage?.total_tokens || 0,
    truncated: data.choices?.[0]?.finish_reason === 'length',
  };
}
```

### 2. Register the Provider in `cloud-providers.mjs`

Add an entry to `CLOUD_PROVIDERS` with:
- `label`: Display name in the UI.
- `models`: Allowlisted model IDs.
- `defaultDaily`, `defaultGlobal`, `maxDaily`, `maxGlobal`: Quota bounds.
- `generate`: Your adapter function.

`server.mjs` automatically picks up `Object.keys(CLOUD_PROVIDERS)` for:
- `POST /admin/api/integrations/cloud/:provider` (encrypted key storage & limits)
- `GET/PATCH /admin/api/projects/:id/cloud/:provider` (per-project authorization)
- `POST /api/chats/:id/generate` (chat generation with memory handoff & quota accounting)

### 3. Allowlist the Public Route (if applicable)

Update the project cloud route regex in `server-public.mjs` (`cloud\/(groq|nvidia|...)`) if the provider should be configurable/readable via the public gateway.

### 4. Add Automated Mock Tests

Create `tests-<provider>.mjs` and `tests-<provider>-mock.mjs` (following `tests-nvidia.mjs` and `tests-nvidia-mock.mjs`) testing:
- Admin-only configuration and encrypted storage in SQLite.
- Key never exposed in API responses.
- Per-project authorization & isolation.
- Quota enforcement and safe error handling on 401/429/500.

Add your test file to `scripts.test` in `package.json` and run `npm test`.
