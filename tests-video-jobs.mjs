import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { videoJobs } from './video-jobs.mjs';

const scope = { projectId: 'project', userId: 'editor', provider: 'mock' };
const input = { model: 'example', prompt: 'a paper boat', duration: 5 };
const confirm = jobId => ({ jobId, consent: true, credits: 3 });
function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), 'video-test-'));
  const file = join(dir, 'jobs.db');
  const connections = new Set();
  t.after(() => { for (const db of connections) if (db.isOpen) db.close(); rmSync(dir, { force: true, recursive: true }); });
  function open(as = scope) {
    const db = new DatabaseSync(file);
    connections.add(db);
    return { db, jobs: videoJobs(db, as) };
  }
  return open;
}

test('no paid operation without affirmative consent, matching inputs and a current quote', async t => {
  const { jobs } = setup(t)();
  const job = jobs.queue('shot-1', input);
  assert.equal(job.status, 'queued');
  assert.equal(jobs.queue('shot-1', input).id, job.id);
  assert.throws(() => jobs.queue('shot-1', { ...input, duration: 6 }));
  let calls = 0;
  const adapter = { quote: async () => 4, create: async () => { calls++; return 'video-1'; } };
  for (const value of [null, { credits: 3 }, { consent: 'true', credits: 3 }, confirm("other"), confirm(job.id)]) {
    await assert.rejects(jobs.submit(job.id, input, value, adapter));
  }
  await assert.rejects(jobs.submit(job.id, { ...input, prompt: 'changed' }, confirm(job.id), adapter));
  assert.equal(calls, 0);
  assert.equal(jobs.get(job.id).status, 'queued');
});

test('two workers can quote the same intent but only one can submit it', async t => {
  const open = setup(t);
  const { jobs, db } = open();
  const second = open().jobs;
  const job = jobs.queue('shot-1', input);
  let creates = 0;
  const adapter = {
    quote: async () => 3,
    async create(body, id) {
      assert.deepEqual(JSON.parse(body), input);
      assert.equal(id, job.id);
      creates++;
      return 'video-1';
    },
  };
  await Promise.all([jobs, second].map(worker => worker.submit(job.id, input, confirm(job.id), adapter)));
  assert.equal(creates, 1);
  assert.equal(second.get(job.id).status, 'running');
  const stored = db.prepare('SELECT * FROM video_jobs').get();
  assert.ok(!JSON.stringify(stored).includes(input.prompt));
  for (const field of Object.keys(scope)) {
    const other = open({ ...scope, [field]: 'other' }).jobs;
    assert.throws(() => other.get(job.id));
    await assert.rejects(other.poll(job.id, { status: async () => 'completed' }));
  }
});

test('resume by ID after a lost reply, restart and failed poll without creating twice', async t => {
  const open = setup(t);
  const { jobs, db } = open();
  const job = jobs.queue('shot-2', input);
  let creates = 0;
  const adapter = {
    quote: async () => 3,
    create: async () => { creates++; throw Error('lost response'); },
    status: async () => { throw Error('temporary'); },
  };
  await assert.rejects(jobs.submit(job.id, input, confirm(job.id), adapter));
  db.close();
  const next = open().jobs;
  const saved = await next.submit(job.id, input, confirm(job.id), adapter);
  assert.equal(creates, 1);
  assert.equal(saved.status, 'running');
  assert.equal(saved.taskId, null);
  await assert.rejects(next.poll(job.id, adapter));
  next.recover(job.id, 'video-2');
  assert.throws(() => next.recover(job.id, 'other'));
  await assert.rejects(next.poll(job.id, adapter));
  assert.equal(next.get(job.id).status, 'running');
  let reads = 0;
  adapter.status = async id => {
    assert.equal(id, 'video-2');
    return ++reads === 1 ? 'running' : 'completed';
  };
  assert.equal((await next.poll(job.id, adapter)).status, 'running');
  assert.equal((await next.poll(job.id, adapter)).status, 'completed');
  assert.equal((await next.poll(job.id, adapter)).status, 'completed');
  assert.equal(reads, 2);
});

test('a late poll cannot undo a terminal failure', async t => {
  const jobs = setup(t)().jobs;
  const { id } = jobs.queue('shot-3', input);
  await jobs.submit(id, input, confirm(id), { quote: async () => 3, create: async () => 'video-3' });
  let finish;
  const stale = jobs.poll(id, { status: () => new Promise(resolve => { finish = resolve; }) });
  assert.equal((await jobs.poll(id, { status: async () => 'failed' })).status, 'failed');
  finish('completed');
  assert.equal((await stale).status, 'failed');
});

test('a caller rollback cannot undo a paid submission claim', async t => {
  const { jobs, db } = setup(t)();
  const { id } = jobs.queue('shot-4', input);
  db.exec('BEGIN');
  await assert.rejects(jobs.submit(id, input, confirm(id), {
    quote: async () => 3,
    create: async () => assert.fail('unexpected creation'),
  }), /transaction/);
  db.exec('ROLLBACK');
  assert.equal(jobs.get(id).status, 'queued');
});
