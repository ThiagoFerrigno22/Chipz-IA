import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareRun,containerArgs,executeIsolated,runnerStatus,RUN_IMAGES,prepareDocument,renderDocument,documentStatus,DOC_IMAGE} from './work-runner.mjs';
const files=[{name:'main.py',revision:2,content:'print("OK")'},{name:'helper.py',revision:1,content:'x=1'},{name:'private.txt',revision:1,content:'UNSELECTED'}];
const selection={entry:'main.py',files:['main.py','helper.py'],mode:'run',consent:true};
const sha='sha256:'+'a'.repeat(64);
const ok=(stdout='')=>({code:0,stdout,stderr:'',timedOut:false,truncated:false});
test('Runner validates explicit file selection, entry, consent and program mode',()=>{
  const p=prepareRun(files,selection);
  assert.equal(p.runtime,'python');assert.equal(p.revisions[0].revision,2);assert.ok(!p.input.includes('UNSELECTED'));
  for(const b of [{consent:false},{entry:'../main.py'},{files:['helper.py']},{files:['main.py','main.py']},{files:['main.py','missing.py']},{mode:'shell'},{command:'cmd.exe'},{entry:'private.txt',files:['private.txt']}])assert.throws(()=>prepareRun(files,{...selection,...b}));
});
test('Container has fixed isolation restrictions; no host mounts or socket',()=>{
  const a=containerArgs('chipz-work-test',sha,'node');
  for(const v of ['--network=none','--read-only','--cap-drop=ALL','--security-opt=no-new-privileges','--pull=never','--pids-limit=64','--memory=512m','--memory-swap=512m','--cpus=1','65534:65534','--log-driver=none',sha])assert.ok(a.includes(v),v);
  for(const v of ['--privileged','--mount','-v','--publish','--volume','--env-file','--pid=host'])assert.ok(!a.includes(v));
});
test('Runner starts fixed local image and cleans up even on timeout',async()=>{
  for(const timedOut of [false,true]){
    const calls=[];let closed=false;
    const cli={close(){closed=true;},async call(a,input){calls.push([a,input]);if(a[0]==='info')return ok('linux');if(a[0]==='image')return ok(sha);if(a[0]==='start')return {...ok('test output'),timedOut,code:timedOut?null:0};return ok();}};
    const r=await executeIsolated(prepareRun(files,selection),()=>cli);
    assert.equal(r.status,timedOut?'timeout':'ok');assert.equal(r.cleanup_failed,false);assert.ok(closed);
    assert.equal(calls[1][0].at(-1),RUN_IMAGES.python);
    assert.ok(calls[2][0].includes(sha));assert.equal(calls[3][0][0],'start');assert.ok(calls[3][1].includes('print'));assert.equal(calls[4][0][0],'rm');assert.equal(calls[4][0][2],calls[2][0][2]);
  }
});
test('Runner refuses missing image and non-Linux engine; no implicit download',async()=>{
  for(const linux of [true,false]){
    let closed=false;const calls=[];const cli={close(){closed=true;},async call(a){calls.push(a);return a[0]==='info'?ok(linux?'linux':'windows'):{...ok(),code:1};}};
    await assert.rejects(executeIsolated(prepareRun(files,selection),()=>cli),{status:linux?409:503});
    assert.ok(closed);assert.ok(!calls.some(a=>['create','pull','start'].includes(a[0])));
  }
});
test('Status reports which approved images are installed',async()=>{
  const cli={close(){},async call(a){return a[0]==='info'?ok('linux'):a.at(-1)===RUN_IMAGES.node?ok(sha):{...ok(),code:1};}};
  const r=await runnerStatus(cli);assert.ok(r.ready);assert.ok(r.images.node.ready);assert.equal(r.images.python.ready,false);
});
test('Document conversion requires consent, matching revision and source format',()=>{
  const source=[{name:'report.md',revision:2,content:'# Relatório'},{name:'data.csv',revision:1,content:'a,b\n1,2'},{name:'private.txt',revision:1,content:'UNSELECTED'}],b={file:'report.md',revision:2,format:'pdf',consent:true};
  const p=prepareDocument(source,b);assert.equal(p.filename,'report.pdf');assert.ok(!p.input.includes('UNSELECTED'));
  for(const change of [{consent:false},{revision:1},{format:'exe'},{file:'../report.md'},{format:'xlsx'},{command:'ls'}])assert.throws(()=>prepareDocument(source,{...b,...change}));
  assert.equal(prepareDocument(source,{file:'data.csv',revision:1,format:'xlsx',consent:true}).filename,'data.xlsx');
});
test('Document renderer uses fixed local image, isolated command and validates output',async()=>{
  const p=prepareDocument([{name:'a.md',revision:1,content:'# Teste'}],{file:'a.md',revision:1,consent:true,format:'pdf'});
  for(const valid of [true,false]){const calls=[];let closed=false;const cli={close(){closed=true;},async call(a,input){calls.push([a,input]);if(a[0]==='info')return ok('linux');if(a[0]==='image')return ok(sha);if(a[0]==='start')return ok(Buffer.from(valid?'%PDF-1.4\n':'bad').toString('base64'));return ok();}};
    if(valid)assert.equal((await renderDocument(p,()=>cli)).toString(),'%PDF-1.4\n');else await assert.rejects(renderDocument(p,()=>cli),{status:502});
    assert.equal(calls[1][0].at(-1),DOC_IMAGE);assert.ok(calls[2][0].includes('--network=none'));assert.ok(calls[2][0].includes('--pull=never'));assert.equal(calls[2][0].at(-1),'/opt/chipz/render.py');assert.equal(calls[3][1],p.input);assert.equal(calls.at(-1)[0][0],'rm');assert.ok(closed);
  }
});
test('Document status identifies an absent local image',async()=>{const cli={close(){},async call(a){return a[0]==='info'?ok('linux'):{...ok(),code:1};}};assert.equal((await documentStatus(cli)).ready,false);});
