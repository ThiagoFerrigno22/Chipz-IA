import { DatabaseSync,backup } from 'node:sqlite';
import { mkdirSync,mkdtempSync,readFileSync,writeFileSync,copyFileSync,existsSync,statSync,createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname,join,resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { VERSION,validateRemoteOrigin } from './server-deploy.mjs';

const root=dirname(fileURLToPath(import.meta.url));
const sha=async path=>{const h=createHash('sha256');for await(const b of createReadStream(path))h.update(b);return h.digest('hex');};
function checkDB(path,clearSessions=false){const db=new DatabaseSync(path,{readOnly:!clearSessions});try{if(db.prepare('PRAGMA quick_check').get()?.quick_check!=='ok')throw Error('Banco inconsistente.');for(const table of ['users','projects','sessions','messages','integrations','plan_settings'])if(!db.prepare('SELECT name FROM sqlite_master WHERE type=\'table\' AND name=?').get(table))throw Error('Banco Chipz inválido.');const needsKey=!!db.prepare("SELECT 1 FROM integrations WHERE secret<>'' LIMIT 1").get()||!!db.prepare("SELECT 1 FROM plan_settings WHERE credential<>'' LIMIT 1").get();if(clearSessions){db.exec('DELETE FROM sessions; PRAGMA wal_checkpoint(TRUNCATE); PRAGMA journal_mode=DELETE;');}return needsKey;}finally{db.close();}}
export async function createBackup(dbPath,destination){
  if(!existsSync(dbPath))throw Error('Banco não encontrado. Inicie a Chipz primeiro.');
  mkdirSync(destination,{recursive:true,mode:0o700});const dir=mkdtempSync(join(destination,'chipz-backup-'));const source=new DatabaseSync(dbPath,{readOnly:true}),out=join(dir,'chipz.sqlite');
  try{await backup(source,out);}finally{source.close();}
  const needsKey=checkDB(out,true),key=join(dirname(dbPath),'provider.key'),names=['chipz.sqlite'];
  if(existsSync(key)){if(statSync(key).size!==32)throw Error('Chave de criptografia inválida.');copyFileSync(key,join(dir,'provider.key'));names.push('provider.key');}else if(needsKey)throw Error('Chave de criptografia ausente; backup não concluído.');
  const files={};for(const name of names)files[name]=await sha(join(dir,name));writeFileSync(join(dir,'manifest.json'),JSON.stringify({format:1,version:VERSION,created:new Date().toISOString(),files},null,2),{flag:'wx',mode:0o600});return dir;
}
export async function restoreBackup(source,destination){
  const m=JSON.parse(readFileSync(join(source,'manifest.json'),'utf8')),names=Object.keys(m.files??{});
  if(m.format!==1||!names.includes('chipz.sqlite')||names.some(n=>!['chipz.sqlite','provider.key'].includes(n)))throw Error('Manifesto inválido.');
  for(const name of names){if(!/^[a-f0-9]{64}$/.test(m.files[name])||await sha(join(source,name))!==m.files[name])throw Error('Integridade inválida: '+name);}
  if(names.includes('provider.key')&&statSync(join(source,'provider.key')).size!==32)throw Error('Chave inválida.');
  if(checkDB(join(source,'chipz.sqlite'))&&!names.includes('provider.key'))throw Error('Chave ausente.');
  mkdirSync(destination,{recursive:true,mode:0o700});const out=mkdtempSync(join(destination,'restaurado-'));for(const name of names){copyFileSync(join(source,name),join(out,name));if(await sha(join(out,name))!==m.files[name])throw Error('Falha na cópia.');}checkDB(join(out,'chipz.sqlite'),true);return out;
}
async function main(){const cmd=process.argv[2];if(cmd==='backup'){const dir=await createBackup(resolve(process.env.CHIPZ_DB||join(root,'data','chipz.sqlite')),join(root,'backups'));console.log('Backup concluído:',dir,'\nGuarde esta pasta em local privado. NÃO envie a terceiros.');}else if(cmd==='restore'){const rl=createInterface({input:process.stdin,output:process.stdout});let source;try{source=(await rl.question('Caminho da pasta do backup: ')).trim().replace(/^"|"$/g,'');}finally{rl.close();}if(!source)throw Error('Caminho obrigatório.');const dir=await restoreBackup(resolve(source),join(root,'restauracoes'));console.log('Dados verificados e preparados:',dir,'\nNenhum dado ativo alterado. Com o servidor parado, copie esta pasta para uma instalação nova como data.');}else if(cmd==='remote'){const rl=createInterface({input:process.stdin,output:process.stdout});let value;try{value=(await rl.question('URL HTTPS privada do Tailscale Serve (Enter vazio desativa): ')).trim();}finally{rl.close();}const url=validateRemoteOrigin(value);writeFileSync(join(root,'remote-origin.txt'),url+'\n',{mode:0o600});console.log(url?'Origem privada salva. Reinicie a Chipz para aplicar.':'Acesso remoto será desativado após reiniciar.');}else throw Error('Use backup, restore ou remote.');}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error('Operação não concluída:',e.message);process.exitCode=1;});
