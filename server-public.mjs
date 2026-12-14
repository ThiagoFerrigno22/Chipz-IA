import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PUBLIC_PORT = 3435;

export function publicOrigin(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash ||
      !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/.test(url.hostname)) {
    throw Error('Informe somente a origem HTTPS do site, sem caminho.');
  }
  return url.origin;
}

export function loadPublicConfig(root) {
  if (root instanceof URL) root = fileURLToPath(root);
  let raw;
  try { raw = readFileSync(join(root, 'public-access.json'), 'utf8'); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
  let config;
  try { config = JSON.parse(raw); }
  catch { throw Error('Configuração pública inválida.'); }
  if (typeof config?.secret !== 'string' || !/^[A-Z2-7]{32}$/.test(config.secret)) throw Error('Chave local de sessão pública inválida.');
  return { origin: publicOrigin(config.origin), secret: config.secret };
}

export function base32Encode(bytes) {
  const bits = Array.from(bytes, byte => byte.toString(2).padStart(8, '0')).join('');
  return bits.match(/.{1,5}/g).map(chunk => alphabet[parseInt(chunk.padEnd(5, '0'), 2)]).join('');
}
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

// Exact methods and paths. Authorization and ownership checks still run in the handler.
const routes = [
  [/^\/api\/specialist-flows$/, 'GET PATCH'],
  [/^\/api\/(status|integrations)$/, 'GET'],
  [/^\/api\/entry$/, 'POST'],
  [/^\/api\/logout$/, 'POST'],
  [/^\/api\/(audit|project-control)$/, 'GET'],
  [/^\/api\/(users|projects)$/, 'GET POST'],
  [/^\/api\/users\/[a-f0-9-]+$/, 'PATCH'],
  [/^\/api\/projects\/[a-f0-9-]+\/(gateway|policy|control|local-chat|cloud\/(groq|nvidia))$/, 'GET PATCH'],
  [/^\/api\/projects\/[a-f0-9-]+\/chats$/, 'GET POST'],
  [/^\/api\/projects\/[a-f0-9-]+\/work(\/(export|inspect|preview))?$/, 'GET'],
  [/^\/api\/projects\/[a-f0-9-]+\/work\/files$/, 'POST'],
  [/^\/api\/projects\/[a-f0-9-]+\/work\/files\/[^/]+$/, 'GET PATCH'],
  [/^\/api\/chats\/[a-f0-9-]+$/, 'GET PATCH DELETE'],
  [/^\/api\/chats\/[a-f0-9-]+\/memory$/, 'GET POST'],
  [/^\/api\/chats\/[a-f0-9-]+\/images\/[a-f0-9-]+$/, 'GET'],
  [/^\/api\/chats\/[a-f0-9-]+\/(messages|handoffs|generate|handoff-preview|work)$/, 'POST'],
];

export function publicRoute(path, method) {
  return routes.some(([pattern, methods]) => pattern.test(path) && methods.split(' ').includes(method));
}
