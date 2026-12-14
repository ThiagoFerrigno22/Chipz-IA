globalThis.fetch=async(url,opts)=>{
  if(url!=='https://integrate.api.nvidia.com/v1/chat/completions'||opts.redirect!=='error'||opts.headers.Authorization!=='Bearer nvapi_testing_only_123456789')throw Error('Unexpected outbound request');
  const b=JSON.parse(opts.body),prompt=b.messages.at(-1).content;
  if(b.stream!==false||b.tools||b.max_tokens!==4096||!prompt.includes('RUBI-8942')||!prompt.includes('DADOS VIGENTES DECLARADOS PELO USUÁRIO')||/RUBI-8947|ESMERALDA-5721|PROJETO_ALHEIO/.test(prompt)||Buffer.byteLength(prompt)>5600)throw Error('Unsafe request');
  if(prompt.includes('SIMULAR_LIMITES'))return new Response('{}',{status:429});
  if(prompt.includes('SIMULAR_PENDENTE'))return new Response('{}',{status:202});
  return Response.json({choices:[{message:{content:'<think>HIDDEN</think>RUBI-8942',reasoning_content:'INTERNAL_REASONING'},finish_reason:'stop'}],usage:{prompt_tokens:100,completion_tokens:20,total_tokens:120}});
};
