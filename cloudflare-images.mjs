export const SCHNELL_MODEL={id:'@cf/black-forest-labs/flux-1-schnell',label:'Cloudflare · FLUX.1 Schnell'};
const fail=(status,message)=>Object.assign(new Error(message),{status});

export async function generateSchnell({account,key,prompt}){
  const endpoint='https://api.cloudflare.com/client/v4/accounts/'+account+'/ai/run/'+SCHNELL_MODEL.id;
  let response;
  try{
    response=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(90_000),
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json',Accept:'application/json'},
      body:JSON.stringify({prompt,steps:4})});
  }catch{throw fail(502,'Falha ao conectar ao Workers AI.');}
  if([401,403].includes(response.status))throw fail(403,'Confira o token, a conta e a permissão de Workers AI.');
  if([402,429].includes(response.status))throw fail(429,'A Cloudflare recusou a geração por cota ou cobrança.');
  if(!response.ok)throw fail(502,'Workers AI recusou o pedido de imagem (HTTP '+response.status+').');
  const data=await response.json().catch(()=>null);
  const encoded=data?.result?.image;
  if(data?.success!==true||typeof encoded!=='string'||encoded.length>12_000_000||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))
    throw fail(502,'Workers AI não retornou uma imagem válida.');
  const bytes=Buffer.from(encoded,'base64');
  if(bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a')return {bytes,mime:'image/png'};
  if(bytes.subarray(0,3).toString('hex')==='ffd8ff')return {bytes,mime:'image/jpeg'};
  throw fail(502,'Formato de imagem Workers AI não suportado.');
}
