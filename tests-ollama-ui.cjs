const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {once}=require('node:events');
const assert=require('node:assert/strict');
(async()=>{
  const dir=mkdtempSync(join(tmpdir(),'chipz-local-ui-')),base='http://127.0.0.1:3444';
  const server=spawn(process.execPath,['--import','./tests-ollama-mock.mjs','server.mjs'],{env:{...process.env,CHIPZ_DB:join(dir,'test.sqlite'),CHIPZ_PORT:'3444'},stdio:['ignore','pipe','pipe']});let browser;
  try{
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Servidor não iniciou')})]);
    browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+'/admin');await page.locator('[name=name]').fill('Admin Teste');await page.locator('[name=email]').fill('admin@example.test');await page.locator('[name=password]').fill('TestingOnly!2026');await page.locator('#authform button').click();
    await page.locator('#local-chat-policy').click();await page.locator('[name=allowed]').check();await page.locator('#dialog-form [type=submit]').click();await page.locator('dialog').waitFor({state:'hidden'});
    await page.locator('#new-chat').click();assert.equal(await page.locator('[name=provider]').inputValue(),'gpt');await page.locator('[name=provider]').selectOption('ollama');await page.locator('[name=title]').fill('Chat local');await page.locator('#dialog-form [type=submit]').click();await page.locator('dialog').waitFor({state:'hidden'});
    await page.locator('#composer textarea').fill('Teste local');await page.locator('#composer textarea').press('Enter');await page.getByText('Resposta local: Teste local',{exact:true}).waitFor();
    assert.match(await page.locator('.topbar .pill').innerText(),/IA local/);assert.equal(await page.locator('#composer textarea').inputValue(),'');
    await page.locator('#composer textarea').fill('FALHA');await page.locator('#composer button[type=submit]').click();await page.getByText('Ollama não conseguiu responder.',{exact:false}).first().waitFor();assert.equal(await page.locator('#composer textarea').inputValue(),'FALHA');
    await page.reload();await page.locator('[data-chat]').filter({hasText:'Chat local'}).click();await page.getByText('Resposta local: Teste local',{exact:true}).waitFor();
    await page.locator('#local-chat-policy').click();await page.locator('[name=allowed]').uncheck();await page.locator('#dialog-form [type=submit]').click();await page.locator('dialog').waitFor({state:'hidden'});assert.equal(await page.locator('#composer textarea').isDisabled(),true);assert.deepEqual(errors,[]);
    console.log('Interface local: configuração, envio por Enter, falha recuperável, histórico, bloqueio: OK');
  } finally {if(browser)await browser.close();server.kill();await once(server,'exit');rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
