import assert from 'node:assert/strict';
globalThis.fetch=async (url,options)=>{
  assert.equal(url,'http://127.0.0.1:11434/api/chat');
  const b=JSON.parse(options.body);
  assert.equal(b.model,'qwen3:4b-instruct');assert.equal(b.think,undefined);assert.equal(b.stream,false);assert.equal(b.options.num_ctx,4096);assert.equal(options.redirect,'error');assert.equal(b.messages[0].role,'system');
  const prompt=b.messages.at(-1).content;
  if(prompt==='FALHA')return new Response('{}',{status:503});
  if(prompt==='MODELO_TROCADO')return Response.json({model:'outro',done:true,message:{role:'assistant',content:'errado'}});
  if(prompt==='VAZAMENTO')return Response.json({model:b.model,done:true,message:{role:'assistant',content:'PRIVATE_THOUGHT</think>\nOi'}});
  if(prompt==='INCOMPLETO')return Response.json({model:b.model,done:true,message:{role:'assistant',content:'<think>PRIVATE_THOUGHT'}});
  assert.ok(!JSON.stringify(b.messages).includes('PRIVATE_THOUGHT'));
  if(prompt==='CONTEXTO'){assert.ok(b.messages.some(m=>m.role==='user'&&m.content.includes('SEGREDO_JOAO')&&m.content.includes('HANDOFF — RESUMO DE CONTINUIDADE')));assert.ok(!b.messages.some(m=>m.role==='assistant'));assert.ok(!JSON.stringify(b.messages).includes('SEGREDO_MARIA'));}
  if(prompt==='Qual é o identificador ALFABETA?'){assert.ok(b.messages.some(m=>m.content.includes('ALFABETA-7391')));assert.ok(!JSON.stringify(b.messages).includes('SEGREDO_MARIA'));assert.ok(b.messages.reduce((n,m)=>n+m.content.length,0)<=6000);}
  return Response.json({model:b.model,done:true,message:{role:'assistant',content:'Resposta local: '+prompt},prompt_eval_count:20,eval_count:8});
};
