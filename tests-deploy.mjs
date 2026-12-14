import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {request} from 'node:http';
import {mkdtempSync,rmSync,writeFileSync,readFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {validateRemoteOrigin,requestOrigin,allowWrite,localOnly} from './server-deploy.mjs';
import {createBackup,restoreBackup} from './maintenance.mjs';

const remote='https://chipz.test-tailnet.ts.net';
test('Private deployment only permits explicit HTTPS origin, safe writes, local-only sensitive routes',()=>{
  assert.equal(validateRemoteOrigin(remote),remote);for(const x of ['http://chipz.test-tailnet.ts.net','https://example.org','https://chipz.test-tailnet.ts.net/a','https://user@chipz.test-tailnet.ts.net','https://chipz.test-tailnet.ts.net:444'])assert.throws(()=>validateRemoteOrigin(x));
  assert.equal(requestOrigin('evil.test',3434,remote),null);assert.equal(requestOrigin('chipz.test-tailnet.ts.net',3434,'') ,null);assert.equal(requestOrigin('chipz.test-tailnet.ts.net',3434,remote).remote,true);
  const req={chipzRemote:true,chipzOrigin:remote,headers:{'x-chipz-request':'1',origin:remote}};assert.equal(allowWrite(req),true);delete req.headers.origin;assert.equal(allowWrite(req),false);req.headers.origin='https://evil.test';assert.equal(allowWrite(req),false);
  assert.ok(localOnly('/api/setup'));assert.ok(localOnly('/api/projects/x/codex-tasks/run'));assert.ok(localOnly('/api/projects/x/bridge'));assert.equal(localOnly('/api/projects/x/work/runner'),false);
});
test('Remote beta HTTP gateway and local backup preserve data with sessions revoked',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'chipz-deploy-')),data=join(dir,'data');mkdirSync(data);const dbPath=join(data,'chipz.sqlite'),port=3449;
  const p=spawn(process.execPath,['server.mjs'],{env:{...process.env,CHIPZ_DB:dbPath,CHIPZ_PORT:String(port),CHIPZ_REMOTE_ORIGIN:remote},stdio:['ignore','pipe','pipe']});t.after(async()=>{if(p.exitCode===null){p.kill();await once(p,'exit');}rmSync(dir,{recursive:true,force:true});});await Promise.race([once(p.stdout,'data'),once(p,'exit').then(()=>{throw Error('Servidor não iniciou');})]);
  const req=(path,{remoteHost=false,host,origin,method='GET',body,cookie}={})=>new Promise((resolve,reject)=>{const payload=body?JSON.stringify(body):undefined;const q=request({hostname:'127.0.0.1',port,path,method,headers:{host:host||(remoteHost?new URL(remote).host:'127.0.0.1:'+port),...(origin?{origin}:{}),...(cookie?{cookie}:{}),...(payload?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(payload),'X-Chipz-Request':'1'}:{})}},r=>{let s='';r.on('data',b=>s+=b);r.on('end',()=>resolve({status:r.statusCode,headers:r.headers,data:JSON.parse(s)}));});q.on('error',reject);q.end(payload);});
  assert.equal((await req('/admin/api/status',{remoteHost:true})).status,403);assert.equal((await req('/admin/api/status',{host:'evil.test'})).status,403);
  const user={name:'Test',email:'test@example.test',password:'TestingOnly!2026'},setup=await req('/admin/api/setup',{method:'POST',body:user});assert.equal(setup.status,201);
  assert.equal((await req('/admin/api/login',{remoteHost:true,method:'POST',body:user})).status,403);
  const login=await req('/admin/api/login',{remoteHost:true,origin:remote,method:'POST',body:user});assert.equal(login.status,200);assert.match(login.headers['set-cookie'][0],/; Secure$/);const cookie=login.headers['set-cookie'][0].split(';')[0];assert.equal((await req('/admin/api/server',{remoteHost:true,cookie})).data.connection,'remote');assert.equal((await req('/api/server',{remoteHost:true,cookie})).status,401);
  const key='AQ.testing_key_1234567890';assert.equal((await req('/admin/api/integrations/gemini',{method:'POST',cookie,body:{key,enabled:true,model:'gemini-3.5-flash-lite',daily_limit:2,global_limit:2,free_confirmed:true}})).status,200);
  const source=await createBackup(dbPath,join(dir,'backups'));const restored=await restoreBackup(source,join(dir,'restore'));assert.deepEqual(readFileSync(join(restored,'provider.key')),readFileSync(join(data,'provider.key')));const d=new DatabaseSync(join(restored,'chipz.sqlite'));assert.equal(d.prepare('SELECT COUNT(*) n FROM users').get().n,1);assert.equal(d.prepare('SELECT COUNT(*) n FROM sessions').get().n,0);assert.ok(d.prepare('SELECT secret FROM integrations').get().secret);d.close();
  writeFileSync(join(source,'provider.key'),Buffer.alloc(32));await assert.rejects(restoreBackup(source,join(dir,'restore')),/Integridade/);
});
