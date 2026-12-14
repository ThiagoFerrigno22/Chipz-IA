import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { existsSync } from 'node:fs';
import { createConnection } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createBackup } from './maintenance.mjs';

const root = dirname(fileURLToPath(import.meta.url));
function assertStopped(port) {
  return new Promise((resolve, reject) => {
    const socket = createConnection({ host: '127.0.0.1', port });
    const fail = () => { socket.destroy(); reject(Error('Feche o servidor Chipz antes da recuperacao.')); };
    socket.once('connect', fail);
    socket.once('error', e => { if (e.code === 'ECONNREFUSED') resolve(); else fail(); });
    socket.setTimeout(1500, fail);
  });
}

export async function recoverAdmin({ dbPath, email, password, confirmed, port }, destination) {
  if (confirmed !== true) throw Error('Recuperacao nao confirmada.');
  if (typeof email !== 'string' || !email.trim()) throw Error('Informe o e-mail do administrador.');
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) throw Error('A senha precisa ter de 12 a 128 caracteres.');
  if (!existsSync(dbPath)) throw Error('Banco nao encontrado. Extraia os arquivos na pasta da instalacao ativa da Chipz.');
  await assertStopped(port);
  const lookup = new DatabaseSync(dbPath, { readOnly: true });
  let target;
  try {
    const rows = lookup.prepare("SELECT id,password FROM users WHERE email=? COLLATE NOCASE AND role='admin' AND active=1").all(email.trim());
    if (rows.length !== 1) throw Error('Conta administrativa ativa nao encontrada para esse e-mail.');
    target = rows[0];
  } finally { lookup.close(); }
  const backupPath = await createBackup(dbPath, destination);
  await assertStopped(port);
  const salt = randomBytes(16).toString('hex');
  const encoded = `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
  const db = new DatabaseSync(dbPath);
  try {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = db.prepare("UPDATE users SET password=? WHERE id=? AND role='admin' AND active=1 AND password=?").run(encoded, target.id, target.password);
      if (result.changes !== 1) throw Error('A conta mudou durante a recuperacao. Tente novamente com o servidor parado.');
      db.prepare('DELETE FROM sessions WHERE user_id=?').run(target.id);
      db.prepare('INSERT INTO audit(id,actor_id,action,target,created) VALUES(?,?,?,?,?)').run(randomUUID(), target.id, 'admin.password.recovered.local', target.id, new Date().toISOString());
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  } finally { db.close(); }
  return backupPath;
}

async function main() {
  // Password arrives through stdin, never a command-line argument or a file.
  let raw = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) {
    raw += chunk;
    if (raw.length > 8192) throw Error('Entrada invalida.');
  }
  const data = JSON.parse(raw.replace(/^\uFEFF/, ''));
  const port = Number(process.env.CHIPZ_PORT || 3434);
  const dbPath = resolve(process.env.CHIPZ_DB || join(root, 'data', 'chipz.sqlite'));
  const result = await recoverAdmin({ dbPath, email: data.email, password: data.password, confirmed: data.confirmed, port }, join(root, 'backups'));
  console.log('Senha administrativa recuperada com sucesso!');
  console.log('Backup privado:', result);
  console.log('Sessoes antigas do administrador encerradas. Reinicie a Chipz.');
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(e => { console.error('Recuperacao nao concluida:', e instanceof SyntaxError ? 'Entrada invalida.' : e.message); process.exitCode = 1; });
}
