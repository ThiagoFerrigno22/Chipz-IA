import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { request } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { base32Encode, publicOrigin } from './server-public.mjs';

const secret = base32Encode(Buffer.from('12345678901234567890'));
const origin = 'https://chipz.example.test:8443';
const host = new URL(origin).host;
const localPort = 3471, publicPort = 3472;
const admin = { name:'Administrador', login:'admin@example.test', password:'TestingOnly!2026' };
const member = { name:'Membro', login:'joao', password:'TestingOnly!2027' };

function send(path,{local=false,method='GET',body,cookie,headers={}}={}) {
  const payload=body===undefined?undefined:JSON.stringify(body);
  return new Promise((resolve,reject)=>{
    const req=request({hostname:'127.0.0.1',port:local?localPort:publicPort,path,method,headers:{
      host:local?'127.0.0.1:'+localPort:host,
      ...(cookie?{cookie}:{}),
      ...(payload?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(payload)}:{}),
      ...(method!=='GET'?{'X-Chipz-Request':'1',...(!local?{origin}:{})}:{}),
      ...headers,
    }},res=>{
      const chunks=[];
      res.on('data',chunk=>chunks.push(chunk));
      res.on('end',()=>{
        const bytes=Buffer.concat(chunks);
        const data=res.headers['content-type']?.startsWith('application/json')?JSON.parse(bytes):bytes;
        resolve({status:res.statusCode,headers:res.headers,data});
      });
    });
    req.on('error',reject);
    req.end(payload);
  });
}
const cookieOf=response=>response.headers['set-cookie'][0].split(';')[0];

test('Configuração HTTPS exata e formato da chave de sessão',()=>{
  assert.equal(publicOrigin(origin),origin);
  for(const bad of ['http://chipz.example.test','https://u@chipz.example.test','https://chipz.example.test/api','https://127.0.0.1'])assert.throws(()=>publicOrigin(bad));
  assert.match(secret,/^[A-Z2-7]{32}$/);
});

test('Modo público com contas fechadas, senha, sessões isoladas e limites persistentes',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'chipz-public-'));
  const root=join(dir,'app'),dbPath=join(dir,'data','chipz.sqlite');
  cpSync(new URL('.',import.meta.url),root,{recursive:true,filter:path=>!/(?:public-access\.json|remote-origin\.txt|\/data|\/backups|\/node_modules)$/.test(path)});
  writeFileSync(join(root,'tests-public-mock.mjs'),`import './tests-work-mock.mjs';
const work=globalThis.fetch;
await import('./tests-gemini-mock.mjs');
const gemini=globalThis.fetch;
globalThis.fetch=(url,opts)=>{
  if(String(url).startsWith('https://generativelanguage.googleapis.com/'))return gemini(url,opts);
  if(url==='https://api.groq.com/openai/v1/chat/completions'&&!JSON.parse(opts.body).tools){
    return Promise.resolve(Response.json({choices:[{message:{content:'RUBI-8942'},finish_reason:'stop'}],usage:{total_tokens:12}}));
  }
  if(url==='http://127.0.0.1:11434/api/chat'){
    return Promise.resolve(Response.json({done:true,model:'qwen3:4b-instruct',message:{role:'assistant',content:'Oi'}}));
  }
  return work(url,opts);
};
`);
  const config=join(root,'public-access.json');
  let child;
  const stop=async()=>{if(child?.exitCode===null&&child.signalCode===null){const done=once(child,'exit');child.kill();await done;}};
  t.after(async()=>{await stop();rmSync(dir,{recursive:true,force:true});});
  async function start(publicMode) {
    const env={...process.env,CHIPZ_DB:dbPath,CHIPZ_PORT:String(localPort),CHIPZ_PUBLIC_PORT:String(publicPort),CHIPZ_REMOTE_ORIGIN:''};
    child=spawn(process.execPath,['--import','./tests-public-mock.mjs','server.mjs'],{cwd:root,env,stdio:['ignore','pipe','pipe']});
    await Promise.race([
      (async()=>{let output='';for await(const buffer of child.stdout){output+=buffer;if(output.includes('Chipz.IA v')&&(!publicMode||output.includes('Entrada web:')))return;}})(),
      once(child,'exit').then(()=>{throw Error('Servidor não iniciou');}),
    ]);
  }
  const post=(path,body,extra={})=>send(path,{method:'POST',body,...extra});
  await start(false);
  await assert.rejects(send('/'),{code:'ECONNREFUSED'});
  await stop();
  writeFileSync(config,JSON.stringify({origin,secret}));
  await start(true);
  assert.equal((await post('/admin/api/setup',admin)).status,503);
  const setup=await post('/admin/api/setup',{...admin,email:admin.login},{local:true});
  assert.equal(setup.status,201);
  const localAdmin=cookieOf(setup);
  const created=await post('/admin/api/users',member,{local:true,cookie:localAdmin});
  assert.equal(created.status,201);
  const [project]=(await send('/admin/api/projects',{local:true,cookie:localAdmin})).data;
  const chat=(await post('/admin/api/projects/'+project.id+'/chats',{title:'Histórico existente'},{local:true,cookie:localAdmin})).data;
  assert.equal((await send('/')).status,200);
  assert.equal((await send('/dev')).status,200);
  assert.equal((await send('/admin')).headers.location,'/dev');
  assert.equal((await send('/dev/')).headers.location,'/dev');
  const script=await send('/app.js');
  assert.equal(script.status,200);
  assert.doesNotMatch(script.data.toString(),/name="code"/);
  const anonymous=await send('/api/status');
  assert.equal(anonymous.data.user,null);
  assert.equal(anonymous.data.public,true);
  assert.equal(anonymous.data.setup,false);
  for(const path of ['/api/projects','/admin/api/users','/admin/api/audit','/api/integrations','/admin/api/projects/'+project.id+'/work/export']){
    assert.equal((await send(path)).status,401,path);
  }
  assert.equal((await send('/api/status',{headers:{host:'localhost:'+publicPort,'x-forwarded-host':host}})).status,403);
  assert.equal((await send('/admin/../api/status')).status,400);
  assert.equal((await post('/api/entry',admin,{headers:{origin:'https://outro.example.test','x-forwarded-proto':'https'}})).status,403);
  assert.equal((await post('/admin/api/entry',{...admin,password:'incorreta'})).status,401);
  assert.equal((await post('/api/entry',admin)).status,401);
  assert.equal((await post('/admin/api/entry',member)).status,401);
  const logged=await post('/admin/api/entry',admin);
  assert.equal(logged.status,200);
  assert.equal(logged.data.redirect,'/dev');
  assert.match(logged.headers['set-cookie'][0],/HttpOnly; SameSite=Strict; Path=\/admin\/api; Max-Age=\d+; Secure$/);
  const webAdmin=cookieOf(logged);
  assert.equal((await send('/admin/api/status',{cookie:localAdmin})).data.user,null);
  assert.equal((await send('/admin/api/status',{local:true,cookie:webAdmin})).data.user,null);
  assert.equal((await send('/admin/api/status',{local:true,cookie:webAdmin.replace('chipz_web_','')})).data.user,null);
  for(const path of ['/admin/api/server','/admin/api/projects/'+project.id+'/work/runner','/admin/api/projects/'+project.id+'/work/documents']){
    assert.equal((await send(path,{cookie:webAdmin})).status,404,path);
    assert.equal((await post(path,{}, {cookie:webAdmin})).status,404,path);
  }
  assert.equal((await post('/admin/api/setup',admin,{cookie:webAdmin})).status,403);
  assert.equal((await post('/admin/api/integrations/gemini',{key:'fake'},{cookie:webAdmin})).status,404);
  const loggedMember=await post('/api/entry',member);
  assert.equal(loggedMember.data.redirect,'/');
  const webMember=cookieOf(loggedMember);
  assert.equal((await send('/api/chats/'+chat.id,{cookie:webMember})).status,404);
  assert.equal((await send('/admin/api/audit',{cookie:webMember})).status,401);
  assert.equal((await post('/api/users',member,{cookie:webMember})).status,403);
  assert.equal((await send('/admin/api/chats/'+chat.id,{cookie:webAdmin})).data.chat.title,'Histórico existente');
  const localConfig={local:true,cookie:localAdmin};
  const webConfig={cookie:webAdmin};
  const projectPath='/admin/api/projects/'+project.id;
  const chatPath='/admin/api/chats/'+chat.id;
  const adminPatch=(path,body)=>send(path,{method:'PATCH',body,...webConfig});
  const geminiKey='AQ.fake_test_key_123456789';
  const groqKey='gsk_testing_1234567890';
  const geminiModel='gemini-3.5-flash-lite',groqModel='openai/gpt-oss-20b';
  const settings={enabled:true,free_confirmed:true,daily_limit:10,global_limit:12};
  assert.equal((await post('/admin/api/integrations/gemini',{...settings,key:geminiKey,model:geminiModel},localConfig)).status,200);
  assert.equal((await post('/admin/api/integrations/cloud/groq',{...settings,key:groqKey,model:groqModel},localConfig)).status,200);
  assert.equal((await adminPatch(projectPath+'/cloud/groq',{allowed:true})).status,200);
  assert.equal((await adminPatch(projectPath+'/gateway',{work:true,images:false})).status,200);
  for(const content of ['O código secreto do meu projeto é ESMERALDA-5721.','O novo código secreto do meu projeto é RUBI-8942.']){
    assert.equal((await post(chatPath+'/messages',{role:'user',content},webConfig)).status,201);
  }
  const swapped=await post(chatPath+'/handoffs',{destination:'gemini',automatic:true},webConfig);
  assert.equal(swapped.status,201);
  assert.match(swapped.data.summary,/RUBI-8942/);
  assert.doesNotMatch(swapped.data.summary,/ESMERALDA-5721/);
  assert.equal((await post(chatPath+'/generate',{content:'SIMULAR_429',model:geminiModel,consent:true},webConfig)).status,429);
  assert.equal((await post(chatPath+'/generate',{content:'Oi',model:geminiModel,consent:true},webConfig)).status,201);
  assert.equal((await post(chatPath+'/handoffs',{destination:'groq',automatic:true},webConfig)).status,201);
  const answered=await post(chatPath+'/generate',{content:'Qual é o código?',model:groqModel,consent:true},webConfig);
  assert.equal(answered.status,201);
  assert.equal(answered.data.message.content,'RUBI-8942');
  const work={model:groqModel,consent:true,allow_create:true,allow_update:false};
  const fast=await post(chatPath+'/work',{...work,mode:'fast',content:'FASTCRIAR'},webConfig);
  assert.equal(fast.status,201,JSON.stringify(fast.data));
  assert.equal(fast.data.calls,1);
  const batch=await post(chatPath+'/work',{...work,mode:'project',content:'PROJETO',expected:['index.html','assets/style.css','assets/main.js']},webConfig);
  assert.equal(batch.status,201,JSON.stringify(batch.data));
  const zip=await send(projectPath+'/work/export',webConfig);
  assert.equal(zip.status,200);
  assert.equal(zip.data.readUInt32LE(),0x04034b50);
  const preview=await send(projectPath+'/work/preview?interactive=1',webConfig);
  assert.equal(preview.status,200);
  assert.match(preview.headers['content-security-policy'],/^sandbox allow-scripts;/);
  assert.doesNotMatch(preview.headers['content-security-policy'],/allow-same-origin/);
  const integrations=await send('/admin/api/integrations',webConfig);
  assert.ok(integrations.data.enabled);
  assert.doesNotMatch(JSON.stringify(integrations.data),/fake_test_key|gsk_testing/);
  const temporary=await post('/admin/api/users',{name:'Maria',login:'maria',password:member.password},webConfig);
  assert.equal(temporary.status,201);
  const maria=cookieOf(await post('/api/entry',{login:'maria',password:member.password}));
  assert.equal((await adminPatch('/admin/api/users/'+temporary.data.id,{active:false})).status,200);
  assert.equal((await send('/api/status',{cookie:maria})).data.user,null);

  const memberAccess={cookie:webMember};
  const [joaoProject]=(await send('/api/projects',memberAccess)).data;
  assert.equal(joaoProject.cloud.groq.allowed,false);
  assert.equal((await adminPatch('/admin/api/projects/'+joaoProject.id+'/cloud/groq',{allowed:true})).status,200);
  const joaoProjects=(await send('/api/projects',memberAccess)).data;
  assert.equal(joaoProjects[0].cloud.groq.allowed,true);
  const joaoChat=(await post('/api/projects/'+joaoProject.id+'/chats',{provider:'gemini',title:'Trocar IA'},memberAccess)).data;
  const joaoPath='/api/chats/'+joaoChat.id;
  const invalidUpstream=await post(joaoPath+'/generate',{content:'SIMULAR_HTML',model:geminiModel,consent:true},memberAccess);
  assert.equal(invalidUpstream.status,502);
  assert.match(invalidUpstream.data.error,/Gemini retornou uma resposta inválida/);
  assert.equal((await post(joaoPath+'/generate',{content:'Olá',model:geminiModel,consent:true},memberAccess)).status,201);
  assert.equal((await post(joaoPath+'/handoffs',{destination:'groq',automatic:true},memberAccess)).status,201);
  assert.equal((await post(joaoPath+'/generate',{content:'Oi',model:groqModel,consent:true},memberAccess)).status,201);
  const joaoAdminPath='/admin/api/projects/'+joaoProject.id;
  const joaoWorkPath='/api/projects/'+joaoProject.id+'/work';
  assert.equal((await send(joaoWorkPath,memberAccess)).status,403);
  assert.equal((await send('/api/projects/'+joaoProject.id+'/gateway',{method:'PATCH',body:{work:true,images:false},...memberAccess})).status,403);
  assert.equal((await adminPatch(joaoAdminPath+'/gateway',{work:true,images:false})).status,200);
  assert.equal((await post('/admin/api/integrations/cloud/nvidia',{...settings,key:'nvapi_testing_1234567890',model:'minimaxai/minimax-m3.1-flash'},localConfig)).status,200);
  assert.equal((await adminPatch(joaoAdminPath+'/cloud/nvidia',{allowed:true})).status,200);
  const memberWork=await send(joaoWorkPath,memberAccess);
  assert.equal(memberWork.status,200);
  assert.deepEqual(new Set(memberWork.data.models.map(m=>m.provider)),new Set(['groq','nvidia']));
  const flowPath='/admin/api/specialist-flows';
  const nvidiaWork={...work,model:'minimaxai/minimax-m3.1-flash',mode:'fast',content:'Crie o arquivo teste.md'};
  const flow={model:nvidiaWork.model,flow:'prepared',provider:'gemini',planner_model:geminiModel};
  assert.equal((await send('/api/specialist-flows',{method:'PATCH',body:flow,...memberAccess})).status,403);
  assert.equal((await adminPatch(flowPath,{...flow,planner_model:'desconhecido'})).status,400);
  const saved=await adminPatch(flowPath,flow);
  assert.deepEqual(saved.data,{mode:'prepared',planner:{provider:'gemini',model:geminiModel}});
  const listed=await send(flowPath,webConfig);
  assert.equal(listed.data.models.find(m=>m.id===nvidiaWork.model).mode,'prepared');
  const clarification=await post(joaoPath+'/work',{...nvidiaWork,content:'PEDIDO_VAGO'},memberAccess);
  assert.equal(clarification.status,200);
  assert.equal(clarification.data.question,'Qual arquivo você quer criar?');
  assert.equal((await send(joaoWorkPath+'/files/teste.md',memberAccess)).status,404);
  const generated=await post(joaoPath+'/work',nvidiaWork,memberAccess);
  assert.equal(generated.status,201,JSON.stringify(generated.data));
  const workHistory=(await send(joaoPath,memberAccess)).data;
  assert.equal(workHistory.chat.provider,'groq');
  assert.equal(workHistory.messages.at(-2).content,'Crie o arquivo teste.md');
  assert.equal(workHistory.messages.at(-3).content,'Qual arquivo você quer criar?');
  assert.equal((await send(joaoWorkPath+'/files/teste.md',memberAccess)).data.content,'Versão 1');
  assert.equal((await adminPatch(flowPath,{model:nvidiaWork.model,flow:'direct'})).data.mode,'direct');
  const direct=await post(joaoPath+'/work',{...work,mode:'fast',content:'FASTCRIAR'},memberAccess);
  assert.equal(direct.status,201,JSON.stringify(direct.data));
  assert.equal(direct.data.calls,1);
  assert.deepEqual(direct.data.changes.map(f=>f.name),['rapido.md']);
  assert.equal((await send('/api/projects/'+project.id+'/work',memberAccess)).status,404);
  assert.equal((await send(joaoWorkPath+'/runner',memberAccess)).status,404);
  assert.equal((await adminPatch(joaoAdminPath+'/gateway',{work:false,images:false})).status,200);
  assert.equal((await post(joaoPath+'/work',nvidiaWork,memberAccess)).status,403);
  assert.equal((await send(joaoWorkPath,memberAccess)).status,403);
  assert.equal((await adminPatch(joaoAdminPath+'/local-chat',{allowed:true})).status,200);
  assert.equal((await post(joaoPath+'/handoffs',{destination:'ollama',automatic:true},memberAccess)).status,201);
  assert.equal((await post(joaoPath+'/generate',{content:'Oi'},memberAccess)).data.message.content,'Oi');
  assert.equal((await adminPatch(joaoAdminPath+'/local-chat',{allowed:false})).status,200);
  assert.equal((await post(joaoPath+'/generate',{content:'Oi'},memberAccess)).status,403);
  assert.equal((await send(joaoPath,{method:'DELETE',...memberAccess})).status,200);

  assert.equal((await post('/admin/api/logout',{}, {cookie:webAdmin,headers:{origin:'null'}})).status,403);
  assert.equal((await post('/admin/api/logout',{}, {cookie:webAdmin})).status,200);
  assert.equal((await send('/admin/api/audit',{cookie:webAdmin})).status,401);
  assert.equal((await send('/api/status',{cookie:webMember})).data.user.login,member.login);
  for(let i=0;i<5;i++)assert.equal((await post('/api/entry',{...member,password:'incorreta'},{headers:{'x-forwarded-for':'127.0.0.'+i}})).status,401);
  const memberConfig={cookie:webMember};
  const [memberProject]=(await send('/api/projects',memberConfig)).data;
  const conversations='/api/projects/'+memberProject.id+'/chats';
  const own=await post(conversations,{title:'Conversa antiga',provider:'gpt'},memberConfig);
  assert.equal(own.status,201);
  const ownPath='/api/chats/'+own.data.id;
  assert.equal((await post(ownPath+'/messages',{role:'user',content:'Histórico de João'},memberConfig)).status,201);
  const change=(path,body)=>send(path,{method:'PATCH',body,...memberConfig});
  assert.equal((await change(ownPath,{title:'Conversa renomeada'})).data.title,'Conversa renomeada');
  assert.equal((await change(ownPath,{archived:true})).data.archived,1);
  assert.equal((await send(conversations,memberConfig)).data.length,0);
  assert.equal((await send(conversations+'?archived=1',memberConfig)).data[0].id,own.data.id);
  assert.equal((await change(ownPath,{archived:false})).data.archived,0);
  const disposable=await post(conversations,{title:'Excluir depois',provider:'gpt'},memberConfig);
  assert.equal((await send('/api/chats/'+disposable.data.id,{method:'DELETE',...memberConfig})).status,200);
  assert.equal((await send('/api/chats/'+disposable.data.id,memberConfig)).status,404);

  await stop();
  await start(true);
  assert.equal((await send('/api/status',memberConfig)).data.user.name,'Membro');
  assert.equal((await send('/api/projects',memberConfig)).data[0].name,'Membro');
  assert.equal((await send(ownPath,memberConfig)).data.messages[0].content,'Histórico de João');
  assert.equal((await post('/api/entry',member)).status,429);
  assert.equal((await send('/api/status',{cookie:webMember})).data.user.login,member.login);
  const db=new DatabaseSync(dbPath);
  db.prepare('UPDATE sessions SET expires=0 WHERE user_id=?').run(created.data.id);
  db.close();
  assert.equal((await send('/api/status',{cookie:webMember})).data.user,null);
  let globalLock=false;
  for(let i=0;i<41;i++){
    const response=await post('/api/entry',{login:'inexistente-'+i,password:'incorreta'});
    if(response.status===429){globalLock=true;break;}
    assert.equal(response.status,401);
  }
  assert.ok(globalLock,'Há um limite global mesmo quando o login varia em cada tentativa.');
  const auditRows=new DatabaseSync(dbPath);
  try {
    const log=JSON.stringify(auditRows.prepare('SELECT action,target FROM audit').all());
    assert.doesNotMatch(log,/TestingOnly|fake_test_key|gsk_testing/);
  } finally { auditRows.close(); }
});
