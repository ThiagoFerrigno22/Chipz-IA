import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

const repoRoot = dirname(fileURLToPath(import.meta.url));

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === '.git' || entry === 'node_modules' || entry === 'data' || entry === 'backups') continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

test('Community Edition: clean boot, admin creation, removed experimental routes & security headers', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'chipz-community-'));
  const port = 3458;
  const base = `http://127.0.0.1:${port}`;
  const proc = spawn(process.execPath, ['server.mjs'], {
    cwd: repoRoot,
    env: { ...process.env, CHIPZ_DB: join(folder, 'chipz.sqlite'), CHIPZ_PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  t.after(async () => {
    if (proc.exitCode === null) {
      proc.kill();
      await once(proc, 'exit');
    }
    rmSync(folder, { recursive: true, force: true });
  });
  await Promise.race([
    once(proc.stdout, 'data'),
    once(proc, 'exit').then(() => { throw Error('Server failed to start cleanly'); }),
  ]);

  const home = await fetch(base + '/');
  assert.equal(home.status, 200);
  assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(home.headers.get('x-frame-options'), 'DENY');
  assert.equal(home.headers.get('referrer-policy'), 'no-referrer');
  assert.match(home.headers.get('content-security-policy') || '', /default-src 'self'/);

  const statusRes = await fetch(base + '/admin/api/status');
  const statusData = await statusRes.json();
  assert.equal(statusRes.status, 200);
  assert.equal(statusData.setup, true);
  assert.equal(statusData.user, null);

  const pw = 'CommunityTest!2026';
  const setupRes = await fetch(base + '/admin/api/setup', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-chipz-request': '1' },
    body: JSON.stringify({ name: 'Community Admin', email: 'admin@example.test', password: pw }),
  });
  assert.equal(setupRes.status, 201);
  const adminCookie = setupRes.headers.get('set-cookie').split(';')[0];

  const projectsRes = await fetch(base + '/admin/api/projects', { headers: { cookie: adminCookie } });
  const projects = await projectsRes.json();
  assert.equal(projects.length, 1);
  const pid = projects[0].id;

  // Experimental consumer-session routes must not exist in Community Edition
  for (const [method, path, expected] of [
    ['GET', '/auth/callback', 401],
    ['POST', '/admin/api/integrations/chatgpt-plan/start', 404],
    ['GET', `/admin/api/projects/${pid}/bridge`, 404],
    ['GET', `/admin/api/projects/${pid}/codex-pilot`, 404],
    ['GET', `/admin/api/projects/${pid}/codex-tasks`, 404],
  ]) {
    const r = await fetch(base + path, {
      method,
      headers: {
        cookie: adminCookie,
        ...(method === 'POST' ? { 'content-type': 'application/json', 'x-chipz-request': '1' } : {}),
      },
      body: method === 'POST' ? '{}' : undefined,
    });
    assert.equal(r.status, expected, `Expected ${expected} for removed route ${method} ${path}, got ${r.status}`);
  }
});

test('Community Edition: zero runtime npm dependencies and repository secret hygiene', () => {
  const pkg = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.private, undefined);

  const forbidden = [
    { name: 'personal Windows path', rx: /C:\\Users\\thiag|Users\/thiag/i },
    { name: 'private domain', rx: /chipzia\.online/i },
    { name: 'private key block', rx: /-----BEGIN [A-Z ]+PRIVATE KEY-----/ },
    { name: 'GitHub PAT', rx: /ghp_[A-Za-z0-9]{20,}/ },
    { name: 'Google AIza key', rx: /AIza[0-9A-Za-z_-]{20,}/ },
  ];

  for (const file of walk(repoRoot)) {
    if (file.endsWith('.png') || file.endsWith('tests-community.mjs')) continue;
    const text = readFileSync(file, 'utf8');
    for (const check of forbidden) {
      assert.equal(check.rx.test(text), false, `Found forbidden ${check.name} in ${file}`);
    }
  }
});
