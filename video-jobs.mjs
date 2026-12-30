import { createHash, randomUUID } from 'node:crypto';

function nonempty(value) {
  if (typeof value !== 'string' || !value.trim()) throw Error('Missing video identifier');
  return value;
}

// Server-side primitive. The caller authenticates the user, authorizes the
// project and resolves one trusted adapter before constructing this scope.
export function videoJobs(db, { projectId, userId, provider }) {
  const scope = [projectId, userId, provider].map(nonempty);
  db.exec(`CREATE TABLE IF NOT EXISTS video_jobs (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL, user_id TEXT NOT NULL,
    provider TEXT NOT NULL, intent TEXT NOT NULL, digest TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('queued','running','completed','failed')),
    credits REAL, task_id TEXT,
    UNIQUE(project_id,user_id,provider,intent)
  )`);
  const owner = 'project_id=? AND user_id=? AND provider=?';
  const columns = 'id,status,credits,task_id AS taskId';
  const hash = body => createHash('sha256').update(body).digest('hex');

  function get(id) {
    const job = db.prepare(`SELECT ${columns} FROM video_jobs WHERE ${owner} AND id=?`).get(...scope, id);
    if (!job) throw Error('Unknown video job');
    return job;
  }

  // Reuse the same intent for duplicate clicks. A new shot needs a new intent.
  function queue(intent, input) {
    const digest = hash(JSON.stringify(input));
    db.prepare(`INSERT INTO video_jobs (id,project_id,user_id,provider,intent,digest,status)
      VALUES (?,?,?,?,?,?,'queued') ON CONFLICT(project_id,user_id,provider,intent) DO NOTHING`)
      .run(randomUUID(), ...scope, nonempty(intent), digest);
    const row = db.prepare(`SELECT id,digest FROM video_jobs WHERE ${owner} AND intent=?`).get(...scope, intent);
    if (row.digest !== digest) throw Error('Video input changed. Start a new intent.');
    return get(row.id);
  }

  function recover(id, taskId) {
    if (!/^[a-zA-Z0-9_-]+$/.test(nonempty(taskId))) throw Error('Invalid video task ID');
    const result = db.prepare(`UPDATE video_jobs SET task_id=? WHERE ${owner} AND id=?
      AND status='running' AND task_id IS NULL`).run(taskId, ...scope, id);
    if (!result.changes) throw Error('Cannot replace a video task');
    return get(id);
  }

  async function submit(id, input, confirmation, adapter) {
    const job = get(id);
    if (job.status !== 'queued') return job;
    const credits = confirmation?.credits;
    if (confirmation?.consent !== true || confirmation.jobId !== id || !Number.isFinite(credits) || credits <= 0)
      throw Error('Confirm the credit amount before submitting');
    const body = JSON.stringify(input);
    const digest = hash(body);
    const row = db.prepare(`SELECT digest FROM video_jobs WHERE ${owner} AND id=?`).get(...scope, id);
    if (row.digest !== digest) throw Error('Input differs from the queued video');
    if (await adapter.quote(body) !== credits) throw Error('Quote changed. Confirm the new amount.');

    // Commit the claim before any billable call. A crash must never roll this back.
    if (db.isTransaction) throw Error('Submit outside the caller transaction');
    const claim = db.prepare(`UPDATE video_jobs SET status='running',credits=?
      WHERE ${owner} AND id=? AND status='queued' AND digest=?`).run(credits, ...scope, id, digest);
    if (!claim.changes) return get(id);
    // A lost response leaves a running job without an ID. Reconcile it with
    // the provider using the same request ID. Never replay create on a timeout.
    return recover(id, await adapter.create(body, id));
  }

  async function poll(id, adapter) {
    const job = get(id);
    if (job.status !== 'running') return job;
    if (!job.taskId) throw Error('Recover the original video task ID before polling');
    const status = await adapter.status(job.taskId);
    if (status === 'completed' || status === 'failed') {
      db.prepare(`UPDATE video_jobs SET status=? WHERE ${owner} AND id=? AND status='running'`)
        .run(status, ...scope, id);
    } else if (status !== 'running' && status !== 'queued') {
      throw Error('Unexpected video status');
    }
    return get(id);
  }

  return { queue, submit, get, recover, poll };
}
