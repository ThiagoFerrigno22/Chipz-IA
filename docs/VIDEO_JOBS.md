# Video job lifecycle

`video-jobs.mjs` is a server-side module for the planned video modality. It adds no HTTP endpoints or UI. Test it without an account with `node --test tests-video-jobs.mjs` on Node 24.

Construct `videoJobs(db, {projectId, userId, provider})` after authenticating and checking project membership. Resolve the provider on the server. The caller still owns permissions, per-project and global quotas, encrypted credentials, and checking consent before sending any data outside the project.

1. Call `queue(intent, input)` with a stable opaque intent ID for the shot. Duplicate clicks must send the same intent and identical JSON, including property order. Only a deliberate new shot should get a new intent.
2. Show the user the provider, shot and current credit cost. Pass their explicit confirmation as `{jobId: job.id, consent: true, credits}` to `submit(job.id, input, confirmation, adapter)`. A changed quote requires fresh confirmation. Submit outside any database transaction.
3. The SQLite claim moves one queued job to running before the paid call. A running job with no task ID means the submission outcome is uncertain. Look up the provider record using the request ID and verify ownership before calling `recover(job.id, taskId)`. Never automatically submit a replacement.
4. Call `poll(job.id, adapter)` once per scheduled check. Bound the number of checks and honor provider intervals. Transient errors leave the job resumable. Completed and failed jobs are terminal. Retrieve media separately using the saved task ID.

The database stores a digest of the request, IDs, credits and status. Keep prompts, secrets and expiring result URLs out of identifiers. Do not expose raw adapter errors to clients.

## Mapping a provider

For example, the [Deftrouter video API](https://deftrouter.com/help) uses a quote and create pair with identical bodies. The example assumes `request` is a server-owned, authenticated transport pinned to the provider origin. It must reject redirects and non-success responses, apply timeouts, and never automatically retry creation. Check quotas immediately before creation.

```js
function videoAdapter(request) {
  return {
    async quote(body) {
      return (await request('POST', '/v1/videos/quote', { body })).credits;
    },
    async create(body, id) {
      return (await request('POST', '/v1/videos', {
        body, headers: { 'Idempotency-Key': id },
      })).id;
    },
    async status(taskId) {
      const { status } = await request('GET', '/v1/videos/' + encodeURIComponent(taskId));
      return status === 'in_progress' ? 'running' : status;
    },
  };
}
```

Use ten-second polling intervals for this API. One credit amount applies to one confirmed job. The quote comparison is a client-side check and cannot lock a provider's final charge.
