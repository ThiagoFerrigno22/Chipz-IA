import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {DatabaseSync} from 'node:sqlite';
import {NVIDIA_MODELS,generateNvidia} from './nvidia.mjs';

test('NVIDIA adapter: model list, parameters, response and safe errors',async t=>{
  let response,body;
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    assert.equal(url,'https://integrate.api.nvidia.com/v1/chat/completions');
    assert.equal(opts.redirect,'error');assert.equal(opts.headers.Authorization,'Bearer fake');
    body=JSON.parse(opts.body);return response;
  });
  for(const model of NVIDIA_MODELS){
    response=Response.json({choices:[{message:{content:'<think>hidden</think>Oi',reasoning_content:'hidden'},finish_reason:'length'}],usage:{prompt_tokens:2,completion_tokens:1,total_tokens:3}});
    assert.deepEqual(await generateNvidia({key:'fake',model,prompt:'test'}),{answer:'Oi',input:2,output:1,total:3,truncated:true});
    assert.equal(body.model,model);assert.equal(body.stream,false);assert.equal(body.tools,undefined);
  }
  await assert.rejects(generateNvidia({key:'fake',model:'unknown',prompt:'test'}),{status:400});
  for(const [status,expected] of [[401,502],[403,502],[402,429],[429,429],[202,503],[500,502]]){
    response=new Response('SECRET ERROR',{status});
    await assert.rejects(generateNvidia({key:'fake',model:NVIDIA_MODELS[0],prompt:'test'}),e=>e.status===expected&&!e.message.includes('SECRET'));
  }
  response=Response.json({choices:[{message:{content:'<think>partial'},finish_reason:'length'}]});
  await assert.rejects(generateNvidia({key:'fake',model:NVIDIA_MODELS[0],prompt:'test'}),{status:502});
  response=Response.json({choices:[{message:{content:'test',tool_calls:[{}]},finish_reason:'tool_calls'}]});
  await assert.rejects(generateNvidia({key:'fake',model:NVIDIA_MODELS[0],prompt:'test'}),{status:502});
});

test('NVIDIA API: project permissions, handoff, quota and encrypted key',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'chipz-nvidia-')),dbPath=join(dir,'test.sqlite'),port=3459,base='http://127.0.0.1:'+port;
  const proc=spawn(process.execPath,['--import','./tests-nvidia-mock.mjs','server.mjs'],{env:{...process.env,CHIPZ_DB:dbPath,CHIPZ_PORT:String(port)},stdio:['ignore','pipe','pipe']});
  t.after(async()=>{if(proc.exitCode===null){proc.kill();await once(proc,'exit');}rmSync(dir,{recursive:true,force:true});});
  await Promise.race([once(proc.stdout,'data'),once(proc,'exit').then(()=>{throw Error('Servidor não iniciou')})]);
  const pw='TestingOnly!2026';
  async function req(path,method='GET',body,cookie,portal='admin'){
    const r=await fetch(base+(portal==='admin'?'/admin/api':'/api')+path,{method,headers:{...(cookie?{cookie}:{}),...(method==='GET'?{}:{'content-type':'application/json','x-chipz-request':'1'})},body:body===undefined?undefined:JSON.stringify(body)});
    return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};
  }
  const admin=(await req('/setup','POST',{name:'Admin',email:'admin@example.test',password:pw})).cookie;
  const a=(path,method='GET',body)=>req(path,method,body,admin);
  const u=await a('/users','POST',{name:'Maria',login:'maria',password:pw});assert.equal(u.status,201);
  const member=(await req('/login','POST',{login:'maria',password:pw},undefined,'project')).cookie;
  const m=(path,method='GET',body)=>req(path,method,body,member,'project');
  const p=(await a('/projects')).data[0],other=(await m('/projects')).data[0];
  const cfg={key:'nvapi_testing_only_123456789',model:NVIDIA_MODELS[0],daily_limit:2,global_limit:4,enabled:true,free_confirmed:true};
  assert.equal((await m('/integrations/cloud/nvidia','POST',cfg)).status,403);
  assert.equal((await a('/integrations/cloud/nvidia','POST',{...cfg,free_confirmed:false})).status,400);
  const saved=await a('/integrations/cloud/nvidia','POST',cfg);assert.equal(saved.status,200);assert.equal(saved.data.cloud.nvidia.enabled,true);assert.equal(saved.data.cloud.nvidia.prototype_only,true);assert.ok(!JSON.stringify(saved.data).includes(cfg.key));
  const db=new DatabaseSync(dbPath);assert.notEqual(db.prepare("SELECT secret FROM integrations WHERE provider='nvidia'").get().secret,cfg.key);db.close();
  assert.equal((await m('/integrations')).data.cloud.nvidia.enabled,true);
  assert.equal((await m('/projects/'+other.id+'/chats','POST',{title:'Blocked',provider:'nvidia'})).status,403);
  assert.equal((await a('/projects/'+p.id+'/chats','POST',{title:'Blocked',provider:'nvidia'})).status,403);
  assert.equal((await a('/projects/'+p.id+'/cloud/nvidia','PATCH',{allowed:true})).status,200);
  const otherChat=(await m('/projects/'+other.id+'/chats','POST',{title:'Other',provider:'gpt'})).data;
  await m('/chats/'+otherChat.id+'/messages','POST',{role:'user',content:'PROJETO_ALHEIO'});
  assert.equal((await m('/projects/'+other.id+'/cloud/nvidia','PATCH',{allowed:true})).status,403);
  assert.equal((await a('/projects/'+other.id+'/cloud/nvidia','PATCH',{allowed:true})).status,200);
  const personal=await m('/projects/'+other.id+'/chats','POST',{title:'NVIDIA disponível',provider:'gpt'});
  assert.equal(personal.status,201);
  const memberPath='/chats/'+personal.data.id;
  assert.equal((await m(memberPath+'/messages','POST',{role:'user',content:'O código secreto do meu projeto é RUBI-8942.'})).status,201);
  assert.equal((await m(memberPath+'/handoffs','POST',{destination:'nvidia',automatic:true})).status,201);
  const memberReply=await m(memberPath+'/generate','POST',{content:'Qual é o código do projeto?',consent:true});
  assert.equal(memberReply.status,201,JSON.stringify(memberReply.data));
  const c=(await a('/projects/'+p.id+'/chats','POST',{title:'NVIDIA',provider:'gpt'})).data,path='/chats/'+c.id;
  await a(path+'/messages','POST',{role:'user',content:'O código secreto do meu projeto é ESMERALDA-5721.'});
  await a(path+'/messages','POST',{role:'user',content:'O novo código do projeto é RUBI-8942.'});
  await a(path+'/messages','POST',{role:'user',content:'Qual é o código atual do projeto?'});
  await a(path+'/messages','POST',{role:'assistant',content:'O código atual do projeto é RUBI-8947.'});
  const preview=await a(path+'/memory');assert.match(preview.data.summary,/RUBI-8942/);assert.doesNotMatch(preview.data.summary,/ESMERALDA-5721|RUBI-8947/);
  assert.equal((await a(path+'/handoffs','POST',{destination:'nvidia',automatic:true})).status,201);
  assert.equal((await a(path+'/generate','POST',{content:'Qual?',consent:false})).status,400);
  assert.equal((await a(path+'/generate','POST',{content:'Imagem',mode:'images',consent:true})).status,403);
  const sent=await a(path+'/generate','POST',{content:'Qual o código?',consent:true,model:NVIDIA_MODELS[1]});
  assert.equal(sent.status,201);assert.equal(sent.data.message.content,'RUBI-8942');assert.equal(sent.data.usage.tokens,120);
  assert.equal((await a(path)).data.chat.preferred_cloud_model,NVIDIA_MODELS[1]);
  assert.equal((await a(path+'/generate','POST',{content:'SIMULAR_LIMITES',consent:true})).status,429);
  assert.equal((await a(path+'/generate','POST',{content:'Novo',consent:true})).status,429);
  assert.equal((await a(path)).data.messages.length,6);
  assert.equal((await a('/projects/'+p.id+'/cloud/nvidia','PATCH',{allowed:false})).status,200);
  assert.equal((await a(path+'/generate','POST',{content:'Bloqueado',consent:true})).status,403);
  assert.equal((await a(path+'/handoffs','POST',{destination:'gemini',automatic:true})).status,201);
});
