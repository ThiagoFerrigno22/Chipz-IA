// Carregado somente pelo subprocesso de npm test. Nunca utilizado pelo servidor normal.
const nativeFetch=globalThis.fetch;
globalThis.fetch=async (url,options)=>{
  if(!String(url).startsWith('https://generativelanguage.googleapis.com/'))return nativeFetch(url,options);
  if(options.headers['x-goog-api-key']!=='AQ.fake_test_key_123456789')return new Response('{}',{status:403});
  const payload=JSON.parse(options.body),prompt=payload.contents[0].parts[0].text;
  if(prompt.includes('Planeje uma tarefa de arquivos')){
    const answer=prompt.endsWith('PEDIDO_VAGO')?{question:'Qual arquivo você quer criar?'}:{task:'CRIAR'};
    return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(answer)}]},finishReason:'STOP'}]});
  }
  if(prompt.includes('SIMULAR_HTML'))return new Response('<!DOCTYPE html><title>Indisponível</title>',{headers:{'Content-Type':'text/html'}});
  if(prompt.includes('SIMULAR_429'))return new Response('{}',{status:String(url).includes('/gemini-3.5-flash-lite:')?429:500});
  if(prompt.includes('SEGREDO_MARIA'))return new Response('{}',{status:500});
  const isHandoff=payload.systemInstruction.parts[0].text.startsWith('Crie um handoff');
  const answer=isHandoff?'Objetivo preservado, decisões e próximos passos registrados.':`Resposta simulada: ${prompt.includes('CHECKPOINT_UNICO')?'checkpoint recebido':'contexto recebido'}`;
  return Response.json({candidates:[{content:{parts:[{text:answer}]},finishReason:'STOP'}],usageMetadata:{promptTokenCount:40,candidatesTokenCount:10,totalTokenCount:50}});
};
