// Text inference through the Ollama instance on the server.
export const LOCAL_MODEL='qwen3:4b-instruct';
const BASE='http://127.0.0.1:11434';
function failure(status,message){return Object.assign(new Error(message),{status});}
// Some reasoning models emit a closing tag without an opening tag. Never
// display or send the prefix back as conversation context.
export function finalLocalText(content){
  const end=[...content.matchAll(/<\/think\s*>/gi)].at(-1);
  const answer=(end?content.slice(end.index+end[0].length):content).trim();
  return /<\/?think(?:\s|>|$)/i.test(answer)?'':answer;
}
export async function generateLocal(messages,timeoutMs=180000){
  let response;
  try{
    response=await fetch(BASE+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(timeoutMs),body:JSON.stringify({model:LOCAL_MODEL,messages,stream:false,options:{num_ctx:4096,num_predict:768},keep_alive:'5m'})});
  }catch(e){throw failure(503,e.name==='TimeoutError'?'A IA local demorou demais. Tente uma pergunta menor.':'Ollama indisponível. Abra o Ollama neste computador e confira o modelo instalado.');}
  if(!response.ok)throw failure(503,response.status===404?'Modelo local não instalado. Execute ollama pull qwen3:4b-instruct.':'Ollama não conseguiu responder. Confira o serviço e a memória disponível.');
  let data;try{data=await response.json();}catch{throw failure(502,'Resposta inválida do Ollama.');}
  if(data.done!==true||data.model!==LOCAL_MODEL||data.message?.role!=='assistant'||typeof data.message.content!=='string'||!data.message.content.trim()||data.message.content.length>200000||data.message.tool_calls?.length)throw failure(502,'Ollama não retornou uma resposta de texto válida.');
  const count=v=>Number.isSafeInteger(v)&&v>=0?v:0;
  const answer=finalLocalText(data.message.content);
  if(!answer)throw failure(502,'O modelo não devolveu uma resposta final. Tente novamente.');
  return {answer,input:count(data.prompt_eval_count),output:count(data.eval_count),truncated:data.done_reason==='length'};
}
