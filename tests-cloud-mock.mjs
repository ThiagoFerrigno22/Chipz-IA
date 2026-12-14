// Only the expected NVIDIA and Groq endpoints are emulated.
globalThis.fetch=async (url,opts)=>{
  if(url==='https://api.cloudflare.com/client/v4/accounts/'+'a'.repeat(32)+'/ai/run/@cf/black-forest-labs/flux-1-schnell'){
    const b=JSON.parse(opts.body);
    if(opts.headers.Authorization!=='Bearer cf_test_image_token'||b.prompt!=='Desenhe um gato'||
      b.steps!==4||opts.redirect!=='error')throw Error('Unexpected Workers AI request');
    return Response.json({success:true,result:{image:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l1sAAAAASUVORK5CYII='}});
  }
  if(url==='https://integrate.api.nvidia.com/v1/chat/completions'){
    if(opts.headers.Authorization!=='Bearer nvapi_testing_only_123456789')return new Response('{}',{status:401});
    return Response.json({choices:[{message:{content:'Nemotron manteve a chave original.'},finish_reason:'stop'}]});
  }
  if(url==='https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux.1-dev'){
    const body=JSON.parse(opts.body);
    const expectedKey=body.prompt==='Gere um gato'?'nvapi_testing_only_123456789':'mock_flux_key_0000000000';
    if(opts.headers.Authorization!=='Bearer '+expectedKey||opts.redirect!=='error'||body.width!==1024||body.height!==1024)throw Error('Invalid image request');
    if(!['Gere um gato','Um gato azul em fundo amarelo'].includes(body.prompt))return new Response('{}',{status:400});
    return Response.json({artifacts:[{base64:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l1sAAAAASUVORK5CYII='}]});
  }
  if(url!=='https://api.groq.com/openai/v1/chat/completions')throw Error('Unexpected outbound request');
  if(opts.headers.Authorization!=='Bearer gsk_test_only_123456789'||opts.redirect!=='error')throw Error('Invalid request');
  const b=JSON.parse(opts.body),prompt=b.messages.at(-1).content;
  if(!['openai/gpt-oss-120b','openai/gpt-oss-20b'].includes(b.model)||b.tools||b.max_completion_tokens!==1200||Buffer.byteLength(prompt)>5600||prompt.includes('PROJETO_ALHEIO'))throw Error('Unsafe request');
  if(prompt.includes('SIMULAR_LIMITE'))return new Response('{}',{status:429});
  if(prompt.includes('Prepare um prompt de geração de imagem')){
    const content=prompt.endsWith('Pedir esclarecimento')?JSON.stringify({question:'Qual cor?'}) : JSON.stringify({task:'Um gato azul em fundo amarelo'});
    return Response.json({choices:[{message:{content},finish_reason:'stop'}]});
  }
  return Response.json({choices:[{message:{content:prompt.includes('RUBI-8942')?'RUBI-8942':'Resposta de teste Groq',reasoning:'INTERNAL_REASONING'},finish_reason:'stop'}],usage:{prompt_tokens:100,completion_tokens:20,total_tokens:120}});
};
