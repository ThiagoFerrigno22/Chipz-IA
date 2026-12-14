const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {once}=require('node:events');
const assert=require('node:assert/strict');
(async()=>{
  const dir=mkdtempSync(join(tmpdir(),'chipz-cloud-ui-')),base='http://127.0.0.1:3449';
  const server=spawn(process.execPath,['--import','./tests-cloud-mock.mjs','server.mjs'],{env:{...process.env,CHIPZ_DB:join(dir,'test.sqlite'),CHIPZ_PORT:'3449'},stdio:['ignore','pipe','pipe']});let browser;
  try{
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Servidor não iniciou')})]);
    browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+'/admin?plan=1');await page.locator('[name=name]').fill('Admin Teste');await page.locator('[name=email]').fill('admin@example.test');await page.locator('[name=password]').fill('TestingOnly!2026');await page.locator('#authform button').click();
    await page.locator('#configure-groq').click();await page.locator('[name=key]').fill('gsk_test_only_123456789');await page.locator('[name=enabled]').selectOption('true');await page.locator('[name=free_confirmed]').check();await page.locator('#dialog-form [type=submit]').click();await page.locator('dialog').waitFor({state:'hidden'});
    await page.locator('#cloud-chat-policy').click();await page.locator('[name=groq]').check();await page.locator('#dialog-form [type=submit]').click();await page.locator('dialog').waitFor({state:'hidden'});
    await page.locator('#new-chat').click();await page.locator('[name=provider]').selectOption('groq');await page.locator('[name=title]').fill('Chat Groq');await page.locator('#dialog-form [type=submit]').click();await page.locator('dialog').waitFor({state:'hidden'});
    assert.equal(await page.locator('.topbar #handoff').count(),0);assert.equal(await page.locator('#composer .composer-tools #handoff').count(),1);assert.equal(await page.locator('#handoff').getAttribute('type'),'button');assert.equal(await page.locator('#composer [name=model] + #handoff').count(),1);
    await page.locator('#gateway-mode').selectOption('images');await page.getByRole('heading',{name:'Modo Imagens'}).waitFor();
    assert.equal(await page.locator('#gateway-mode').inputValue(),'chat');
    await page.locator('#gateway-configure').click();await page.locator('[name=images]').check();await page.locator('#dialog-form [type=submit]').click();await page.locator('dialog').waitFor({state:'hidden'});
    await page.locator('#gateway-mode').selectOption('images');await page.getByText('Imagens ainda aguarda um adaptador verificado.',{exact:false}).waitFor();await page.locator('#gateway-close').click();
    await page.locator('#gateway-mode').selectOption('work');await page.getByRole('heading',{name:'Modo Work'}).waitFor();await page.locator('#gateway-close').click();
    await page.locator('#composer [name=model]').selectOption('openai/gpt-oss-20b');await page.locator('#composer textarea').fill('Teste Groq');await page.locator('#composer textarea').press('Enter');await page.getByText('Resposta de teste Groq',{exact:true}).waitFor();assert.equal(await page.locator('#composer [name=model]').inputValue(),'openai/gpt-oss-20b');
    await page.locator('#composer textarea').fill('SIMULAR_LIMITE');await page.locator('#composer button[type=submit]').click();await page.locator('#sending').getByText('Cota da Groq atingida.',{exact:false}).waitFor();assert.equal(await page.locator('#composer textarea').inputValue(),'SIMULAR_LIMITE');
    await page.reload();await page.getByText('Resposta de teste Groq',{exact:true}).waitFor();
    await page.locator('#cloud-chat-policy').click();await page.locator('[name=groq]').uncheck();await page.locator('#dialog-form [type=submit]').click();await page.locator('dialog').waitFor({state:'hidden'});assert.equal(await page.locator('#composer textarea').isDisabled(),true);
    await page.locator('#handoff').click();await page.locator('[name=destination]').selectOption('gemini');await page.locator('#dialog-form [type=submit]').click();await page.locator('dialog').waitFor({state:'hidden'});await page.getByText('Resposta de teste Groq',{exact:true}).waitFor();assert.deepEqual(errors,[]);
    assert.equal(await page.locator('#composer .composer-tools #handoff').count(),1);
    console.log('Interface Groq: chave, autorização, modelo, envio, falha, histórico e handoff OK.');
  }finally{if(browser)await browser.close();server.kill();await once(server,'exit');rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
