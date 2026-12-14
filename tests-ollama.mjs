import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {finalLocalText} from './ollama.mjs';

test('Oculta raciocínio e preserva texto final',()=>{
  assert.equal(finalLocalText('Oi'),'Oi');
  assert.equal(finalLocalText('<think>interno</think>\nOi'),'Oi');
  assert.equal(finalLocalText('interno</think>\nOi'),'Oi');
  assert.equal(finalLocalText('<think>interno'),'');
});

test('IA local: autorização, contexto isolado, persistência, sem fallback',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'chipz-ollama-test-')),port=3443,base=`http://127.0.0.1:${port}`;
  let proc;
  async function start(){proc=spawn(process.execPath,['--import','./tests-ollama-mock.mjs','server.mjs'],{env:{...process.env,CHIPZ_DB:join(dir,'test.sqlite'),CHIPZ_PORT:String(port)},stdio:['ignore','pipe','pipe']});await Promise.race([once(proc.stdout,'data'),once(proc,'exit').then(()=>{throw Error('Servidor não iniciou')})]);}
  async function stop(){if(proc&&!proc.killed){proc.kill();await once(proc,'exit');}}
  t.after(async()=>{await stop();rmSync(dir,{recursive:true,force:true});});await start();
  async function req(path,cookie,method='GET',body){const r=await fetch(base+(path==='/setup'||cookie?.startsWith('chipz_admin_session=')?'/admin/api':'/api')+path,{method,headers:{...(cookie?{cookie}:{}),...(method==='GET'?{}:{'content-type':'application/json','x-chipz-request':'1'})},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};}
  const pw='TestingOnly!2026',admin=(await req('/setup',null,'POST',{name:'Admin',email:'admin@example.test',password:pw})).cookie;
  async function member(name){const made=await req('/users',admin,'POST',{name,login:name.toLowerCase(),password:pw});assert.equal(made.status,201);const cookie=(await req('/login',null,'POST',{login:name.toLowerCase(),password:pw})).cookie;return {cookie,p:(await req('/projects',cookie)).data[0]};}
  const j=await member('Joao'),m=await member('Maria'),route=p=>'/projects/'+p.id+'/local-chat',create=p=>'/projects/'+p.id+'/chats';
  assert.equal((await req(create(j.p),j.cookie,'POST',{title:'bloqueado',provider:'ollama'})).status,403);
  assert.equal((await req(route(j.p),j.cookie,'PATCH',{allowed:true})).status,403);
  assert.equal((await req(route(j.p),m.cookie)).status,404);
  for(const p of [j.p,m.p])assert.equal((await req(route(p),admin,'PATCH',{allowed:true})).status,200);
  const jc=(await req(create(j.p),j.cookie,'POST',{title:'João'})).data,mc=(await req(create(m.p),m.cookie,'POST',{title:'Maria'})).data;
  assert.equal(jc.provider,'ollama');const gen=c=>'/chats/'+c.id+'/generate';
  assert.equal((await req(gen(mc),j.cookie,'POST',{content:'intrusão'})).status,404);
  assert.equal((await req(gen(mc),m.cookie,'POST',{content:'SEGREDO_MARIA'})).status,201);
  assert.equal((await req(gen(jc),j.cookie,'POST',{content:'SEGREDO_JOAO'})).status,201);
  const result=await req(gen(jc),j.cookie,'POST',{content:'CONTEXTO'});assert.equal(result.status,201);assert.equal(result.data.message.model,'qwen3:4b-instruct');assert.equal(result.data.output_tokens,8);
  assert.equal((await req(gen(jc),j.cookie,'POST',{content:'FALHA'})).status,503);
  assert.equal((await req(gen(jc),j.cookie,'POST',{content:'MODELO_TROCADO'})).status,502);
  assert.equal((await req(gen(jc),j.cookie,'POST',{content:'VAZAMENTO'})).data.message.content,'Oi');
  assert.equal((await req(gen(jc),j.cookie,'POST',{content:'INCOMPLETO'})).status,502);
  assert.equal((await req(gen(jc),j.cookie,'POST',{content:'modelo',model:'cloud'})).status,400);
  assert.equal((await req(gen(jc),j.cookie,'POST',{content:'tool',tools:[]})).status,400);
  assert.equal((await req('/chats/'+jc.id+'/messages',j.cookie,'POST',{role:'assistant',content:'fake'})).status,400);
  assert.equal((await req('/chats/'+jc.id,j.cookie)).data.messages.length,6);
  const hroute=c=>'/chats/'+c.id+'/handoffs',preview=c=>'/chats/'+c.id+'/memory';
  const long=(await req(create(j.p),j.cookie,'POST',{title:'Projeto ALFABETA',provider:'gpt'})).data;
  assert.equal((await req('/chats/'+long.id+'/messages',j.cookie,'POST',{role:'user',content:'O identificador do projeto é ALFABETA-7391.'})).status,201);
  for(let i=0;i<35;i++)assert.equal((await req('/chats/'+long.id+'/messages',j.cookie,'POST',{role:'user',content:'Texto de teste número '+i+' '+('material genérico '.repeat(40))})).status,201);
  assert.equal((await req(preview(long),m.cookie)).status,404);
  const mem=await req(preview(long),j.cookie);assert.equal(mem.status,200);assert.equal(mem.data.total,36);assert.equal(mem.data.limited,true);assert.match(mem.data.summary,/ALFABETA-7391/);assert.ok(!mem.data.summary.includes('SEGREDO_MARIA'));
  assert.equal((await req(hroute(long),j.cookie,'POST',{destination:'gpt-plan',automatic:true})).status,400);
  const switched=await req(hroute(long),j.cookie,'POST',{destination:'ollama',automatic:true});assert.equal(switched.status,201);assert.equal(switched.data.automatic,1);assert.ok(JSON.parse(switched.data.sources).length>0);assert.match(switched.data.summary,/ALFABETA-7391/);
  assert.equal((await req(gen(long),j.cookie,'POST',{content:'Qual é o identificador ALFABETA?'})).status,201);
  assert.equal((await req(hroute(long),j.cookie,'POST',{destination:'ollama',checkpoint:true,automatic:true})).status,201);
  const after=await req(preview(long),j.cookie);assert.equal(after.data.total,38); // snapshots don't recursively grow memory
  assert.equal((await req('/chats/'+long.id,j.cookie)).data.messages.length,38);
  await stop();await start();assert.equal((await req('/chats/'+jc.id,j.cookie)).data.messages.length,6);
  const restored=await req('/chats/'+long.id,j.cookie);assert.equal(restored.data.messages.length,38);assert.equal(restored.data.handoffs.length,2);assert.equal(restored.data.chat.provider,'ollama');assert.match(restored.data.handoffs[0].summary,/ALFABETA-7391/);
  assert.equal((await req(route(j.p),admin,'PATCH',{allowed:false})).status,200);
  assert.equal((await req(gen(jc),j.cookie,'POST',{content:'bloqueado'})).status,403);
});
