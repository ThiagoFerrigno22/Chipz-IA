import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {existsSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {workName,workContent} from './work.mjs';

export const RUN_IMAGES=Object.freeze({node:'docker.io/library/node:24-bookworm-slim',python:'docker.io/library/python:3.12-slim'});
export const DOC_IMAGE='chipz-docs:1';
const fail=(status,message)=>Object.assign(Error(message),{status});
const NODE_BOOT=`const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const input=JSON.parse(fs.readFileSync(0,'utf8'));
for(const f of input.files){fs.mkdirSync(path.dirname(f.name),{recursive:true});fs.writeFileSync(f.name,f.content,{flag:'wx'});}
const r=cp.spawnSync(process.execPath,[...(input.mode==='check'?['--check']:input.mode==='test'?['--test']:[]),'./'+input.entry],{stdio:['ignore','inherit','inherit'],timeout:35000,killSignal:'SIGKILL'});
if(r.error){console.error('Execução interrompida ou indisponível.');process.exit(124);}process.exit(r.status??1);`;
const PY_BOOT=`import json,sys,pathlib,subprocess
data=json.load(sys.stdin)
for f in data['files']:
 p=pathlib.Path(f['name']);p.parent.mkdir(parents=True,exist_ok=True);p.write_text(f['content'],encoding='utf-8')
entry='./'+data['entry']
args=[sys.executable,'-B']+(['-m','py_compile',entry] if data['mode']=='check' else ['-m','unittest','discover','-s',str(pathlib.Path(entry).parent),'-p',pathlib.Path(entry).name] if data['mode']=='test' else [entry])
try:
 sys.exit(subprocess.run(args,stdin=subprocess.DEVNULL,timeout=35).returncode)
except subprocess.TimeoutExpired:
 print('Tempo limite atingido.',file=sys.stderr);sys.exit(124)`;

export function prepareRun(files,body){
  if(!body||Object.keys(body).some(k=>!['entry','files','mode','consent'].includes(k))||body.consent!==true||!['run','check','test'].includes(body.mode)||!Array.isArray(body.files)||body.files.length<1||body.files.length>32)throw fail(400,'Confirme a execução e selecione de 1 a 32 arquivos.');
  const entry=workName(body.entry),names=body.files.map(workName);
  if(new Set(names).size!==names.length||!names.includes(entry))throw fail(400,'Selecione o arquivo de entrada e suas dependências sem duplicatas.');
  const runtime=/\.py$/.test(entry)?'python':/\.(js|mjs|cjs)$/.test(entry)?'node':null;
  if(!runtime)throw fail(400,'Entrada precisa ser Python ou JavaScript Node.js.');
  const map=new Map(files.map(f=>[f.name,f]));
  const selected=names.map(name=>{const f=map.get(name);if(!f)throw fail(404,'Arquivo selecionado não encontrado.');return {name,content:workContent(f.content)};});
  const input=JSON.stringify({entry,mode:body.mode,files:selected});
  if(Buffer.byteLength(input)>500000)throw fail(400,'Seleção muito grande. Reduza os arquivos.');
  return {runtime,entry,mode:body.mode,input,revisions:names.map(name=>({name,revision:map.get(name).revision}))};
}
function executable(){
  if(process.platform!=='win32')return 'docker';
  for(const root of [process.env.LOCALAPPDATA&&join(process.env.LOCALAPPDATA,'Programs','DockerDesktop'),process.env.ProgramFiles&&join(process.env.ProgramFiles,'Docker','Docker')]){
    if(root){const p=join(root,'resources','bin','docker.exe');if(existsSync(p))return p;}
  }
  return 'docker.exe';
}
function localCLI(){
  const config=mkdtempSync(join(tmpdir(),'chipz-docker-')),env={...process.env};
  for(const k of Object.keys(env))if(/^DOCKER_|^BUILDKIT_/i.test(k))delete env[k];
  const host=process.platform==='win32'?'npipe:////./pipe/dockerDesktopLinuxEngine':'unix:///var/run/docker.sock';
  return {close:()=>rmSync(config,{recursive:true,force:true}),call:(args,input='',timeout=8000,maxOutput=65536)=>new Promise(resolve=>{
    const p=spawn(executable(),['--config',config,'--host',host,...args],{env,cwd:config,shell:false,windowsHide:true,stdio:['pipe','pipe','pipe']});
    const chunks={stdout:[],stderr:[]};let size=0,truncated=false,timedOut=false,failed=false;
    function capture(key,b){const left=maxOutput-size;if(left>0){chunks[key].push(b.subarray(0,left));size+=Math.min(left,b.length);}if(b.length>left){truncated=true;p.kill();}}
    p.stdout.on('data',b=>capture('stdout',b));p.stderr.on('data',b=>capture('stderr',b));
    p.on('error',()=>{failed=true;});p.stdin.on('error',()=>{});
    const timer=setTimeout(()=>{timedOut=true;p.kill();},timeout);
    p.on('close',code=>{clearTimeout(timer);resolve({code,failed,timedOut,truncated,stdout:Buffer.concat(chunks.stdout).toString('utf8'),stderr:Buffer.concat(chunks.stderr).toString('utf8')});});
    p.stdin.end(input);
  })};
}
export async function runnerStatus(cli=localCLI()){
  try{
    const info=await cli.call(['info','--format','{{.OSType}}']);
    if(info.code!==0||info.stdout.trim()!=='linux')return {ready:false,images:{},message:'Abra o Docker Desktop com o motor Linux em execução.'};
    const images={};
    for(const [runtime,tag] of Object.entries(RUN_IMAGES)){
      const r=await cli.call(['image','inspect','--format','{{.Id}}',tag]);images[runtime]={tag,ready:r.code===0&&/^sha256:[0-9a-f]{64}$/.test(r.stdout.trim())};
    }
    return {ready:true,images,message:'Motor Docker Linux conectado.'};
  }finally{cli.close();}
}
export function containerArgs(name,image,runtime){
  return ['create','--name',name,'--label','chipz.work.runner=1','--pull=never','--interactive','--network=none','--read-only','--cap-drop=ALL','--security-opt=no-new-privileges','--user','65534:65534','--cpus=1','--memory=512m','--memory-swap=512m','--pids-limit=64','--log-driver=none','--no-healthcheck','--tmpfs','/workspace:rw,noexec,nosuid,nodev,size=48m,mode=1777','--tmpfs','/tmp:rw,noexec,nosuid,nodev,size=16m,mode=1777','--workdir','/workspace','--env','HOME=/tmp','--env','PYTHONDONTWRITEBYTECODE=1','--entrypoint',runtime==='node'?'node':'python',image,runtime==='node'?'-e':'-c',runtime==='node'?NODE_BOOT:PY_BOOT];
}
let running=false;
export async function documentStatus(cli=localCLI()){
  try{
    const info=await cli.call(['info','--format','{{.OSType}}']);
    if(info.code!==0||info.stdout.trim()!=='linux')return {ready:false,message:'Abra o Docker Desktop.'};
    const r=await cli.call(['image','inspect','--format','{{.Id}}',DOC_IMAGE]);
    const ready=r.code===0&&/^sha256:[0-9a-f]{64}$/.test(r.stdout.trim());
    return {ready,message:ready?'Motor de documentos pronto.':'Instale o motor com PREPARAR-DOCUMENTOS.bat (uma vez).'};
  }finally{cli.close();}
}
export const DOC_FORMATS=Object.freeze({pdf:'application/pdf',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'});
export function prepareDocument(files,b){
  if(!b||Object.keys(b).some(k=>!['file','format','revision','consent'].includes(k))||b.consent!==true||!Object.hasOwn(DOC_FORMATS,b.format)||!Number.isInteger(b.revision)||b.revision<1)throw fail(400,'Confirme o arquivo, a revisão e o formato.');
  const source=workName(b.file),file=files.find(f=>f.name===source&&f.revision===b.revision);
  if(!file)throw fail(409,'Arquivo não encontrado ou revisão desatualizada. Reabra o Work.');
  if(b.format==='xlsx'?!source.endsWith('.csv'):!(/\.(md|txt)$/.test(source)))throw fail(400,'Excel exige CSV; PDF, Word e PowerPoint exigem Markdown ou TXT.');
  const content=workContent(file.content);if(!content.trim())throw fail(400,'Arquivo vazio.');
  const title=source.split('/').at(-1).replace(/\.[^.]+$/,'');
  return {input:JSON.stringify({title,content,format:b.format}),filename:title+'.'+b.format,format:b.format};
}
export async function renderDocument(plan,cliFactory=localCLI){
  if(running)throw fail(409,'Já existe uma execução local em andamento.');
  running=true;let cli,created=false;const name='chipz-work-'+randomUUID();
  try{
    cli=cliFactory();
    const info=await cli.call(['info','--format','{{.OSType}}']);
    if(info.code!==0||info.stdout.trim()!=='linux')throw fail(503,'Abra o Docker Desktop.');
    const image=await cli.call(['image','inspect','--format','{{.Id}}',DOC_IMAGE]),imageId=image.stdout.trim();
    if(image.code!==0||!/^sha256:[0-9a-f]{64}$/.test(imageId))throw fail(409,'Instale o motor com PREPARAR-DOCUMENTOS.bat.');
    const base=containerArgs(name,imageId,'python');
    const args=[...base.slice(0,base.indexOf('--entrypoint')),'--entrypoint','python',imageId,'-B','/opt/chipz/render.py'];
    created=true;const c=await cli.call(args,'',12000);
    if(c.code!==0)throw fail(503,'Não foi possível abrir o motor de documentos.');
    const r=await cli.call(['start','--attach','--interactive',name],plan.input,48000,6*1024*1024);
    if(r.code!==0||r.timedOut||r.truncated)throw fail(422,'Não foi possível converter o documento. Confira o formato, tamanho e conteúdo do arquivo.');
    const encoded=r.stdout.trim();
    if(!encoded||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)||encoded.length%4!==0)throw fail(502,'O motor não entregou um documento válido.');
    const data=Buffer.from(encoded,'base64');
    if(data.length>4*1024*1024||!(plan.format==='pdf'?data.subarray(0,5).toString()==='%PDF-':data.subarray(0,4).equals(Buffer.from([80,75,3,4]))))throw fail(502,'Formato ou tamanho de documento inválido.');
    return data;
  }finally{
    try{if(created&&cli){const cleanup=await cli.call(['rm','-f',name],'',10000);if(cleanup.code!==0&&!/No such container/i.test(cleanup.stderr))throw fail(503,'Não foi possível confirmar a limpeza do container '+name+'. Verifique o Docker Desktop.');}}finally{try{cli?.close();}finally{running=false;}}
  }
}
export async function executeIsolated(plan,cliFactory=localCLI){
  if(running)throw fail(409,'Já existe uma execução local em andamento.');
  running=true;let cli,created=false,cleanupFailed=false;const name='chipz-work-'+randomUUID(),start=Date.now();
  let result;
  try{
    cli=cliFactory();
    const info=await cli.call(['info','--format','{{.OSType}}']);
    if(info.code!==0||info.stdout.trim()!=='linux')throw fail(503,'Docker Linux indisponível. Abra o Docker Desktop.');
    const image=await cli.call(['image','inspect','--format','{{.Id}}',RUN_IMAGES[plan.runtime]]);
    const imageId=image.stdout.trim();
    if(image.code!==0||!/^sha256:[0-9a-f]{64}$/.test(imageId))throw fail(409,'Imagem local ausente. Execute docker pull '+RUN_IMAGES[plan.runtime]+' no PowerShell.');
    // Only a fixed, local image ID and fixed command reach the host CLI.
    created=true;
    const c=await cli.call(containerArgs(name,imageId,plan.runtime),'',12000);
    if(c.code!==0)throw fail(503,'Não foi possível criar o container restrito. Confira o Docker Desktop.');
    const r=await cli.call(['start','--attach','--interactive',name],plan.input,48000);
    result={status:r.timedOut||r.code===124?'timeout':r.truncated?'output_limit':r.code===0?'ok':'failed',exit_code:r.code,stdout:r.stdout,stderr:r.stderr,elapsed_ms:Date.now()-start,entry:plan.entry,mode:plan.mode,runtime:plan.runtime,revisions:plan.revisions};
  }finally{
    try{if(created&&cli){const r=await cli.call(['rm','-f',name],'',10000);cleanupFailed=r.code!==0&&!/No such container/i.test(r.stderr);}}finally{try{cli?.close();}finally{running=false;}}
  }
  return {...result,cleanup_failed:cleanupFailed,...(cleanupFailed?{container:name}:{})};
}
