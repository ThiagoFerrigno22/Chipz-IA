import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const VERSION='0.1.0-alpha';
export function validateRemoteOrigin(value){
  if(!value||!value.trim())return '';
  const u=new URL(value.trim());
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.pathname!=='/'||u.search||u.hash||!/^([a-z0-9-]+\.){2,}ts\.net$/.test(u.hostname))throw Error('Origem remota inválida. Use somente a URL HTTPS privada do Tailscale Serve (*.ts.net).');
  return u.origin;
}
export function loadRemoteOrigin(root,env=process.env){
  if(env.CHIPZ_REMOTE_ORIGIN!==undefined)return validateRemoteOrigin(env.CHIPZ_REMOTE_ORIGIN);
  try{return validateRemoteOrigin(readFileSync(join(root,'remote-origin.txt'),'utf8'));}catch(e){if(e.code==='ENOENT')return '';throw e;}
}
export function requestOrigin(host,port,remoteOrigin){
  if(host==='127.0.0.1:'+port||host==='localhost:'+port)return {origin:'http://'+host,remote:false};
  if(remoteOrigin&&host===new URL(remoteOrigin).host)return {origin:remoteOrigin,remote:true};
  return null;
}
export function allowWrite(req){return req.headers['x-chipz-request']==='1'&&(!req.chipzRemote||req.headers.origin===req.chipzOrigin)&&(!req.headers.origin||req.headers.origin===req.chipzOrigin);}
export function localOnly(path){return path==='/api/integrations/flux'||path==='/api/integrations/workers-ai'||path==='/auth/callback'||path==='/api/setup'||path.startsWith('/api/integrations/chatgpt-plan/')||/^\/api\/projects\/[^/]+\/(codex-(?:tasks|pilot)(?:\/|$)|bridge(?:\/|$))/.test(path);}
