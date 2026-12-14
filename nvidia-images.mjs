export const FLUX_MODEL={id:'black-forest-labs/flux.1-dev',label:'NVIDIA · FLUX.1-dev'};
const endpoint='https://ai.api.nvidia.com/v1/genai/'+FLUX_MODEL.id;
const fail=(status,message)=>Object.assign(new Error(message),{status});

export async function generateFlux(key,prompt){
  let response;
  try{
    response=await fetch(endpoint,{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(100_000),
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json',Accept:'application/json'},
      body:JSON.stringify({prompt,width:1024,height:1024})
    });
  }catch{throw fail(502,'Falha ao conectar ao FLUX.1-dev da NVIDIA.');}
  if([401,403].includes(response.status))throw fail(403,'A chave NVIDIA não tem acesso ao FLUX.1-dev.');
  if([402,429].includes(response.status))throw fail(429,'Cota NVIDIA indisponível para gerar imagens.');
  if(response.status===202)throw fail(503,'A NVIDIA ainda está processando a imagem. Nenhuma imagem foi salva.');
  if(!response.ok)throw fail(502,'A NVIDIA recusou a geração da imagem.');
  const data=await response.json().catch(()=>null);
  const value=data?.artifacts?.[0]?.base64;
  if(typeof value!=='string'||value.length>12_000_000||!(/^[A-Za-z0-9+/]+={0,2}$/).test(value))throw fail(502,'A NVIDIA não retornou uma imagem válida.');
  const bytes=Buffer.from(value,'base64');
  const mime=bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))?'image/png':
    bytes.subarray(0,3).equals(Buffer.from('ffd8ff','hex'))?'image/jpeg':null;
  if(!mime)throw fail(502,'Formato de imagem NVIDIA não suportado.');
  return {bytes,mime};
}
