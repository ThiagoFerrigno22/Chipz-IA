const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const {mkdtempSync,rmSync,readFileSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {once}=require('node:events');
const assert=require('node:assert/strict');
(async()=>{
  const dir=mkdtempSync(join(tmpdir(),'chipz-work-ui-')),base='http://127.0.0.1:3462';
  const server=spawn(process.execPath,['--import','./tests-work-mock.mjs','server.mjs'],{env:{...process.env,CHIPZ_DB:join(dir,'test.sqlite'),CHIPZ_PORT:'3462'},stdio:['ignore','pipe','pipe']});let browser;
  try{
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Servidor não iniciou')})]);
    browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
    const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+'/admin?plan=1');
    await page.locator('[name=name]').fill('Admin Teste');await page.locator('[name=email]').fill('admin@example.test');await page.locator('[name=password]').fill('TestingOnly!2026');await page.locator('#authform button').click();
    await page.locator('#configure-nvidia').click();
    await page.locator('[name=key]').fill('nvapi_testing_1234567890');await page.locator('[name=enabled]').selectOption('true');await page.locator('[name=free_confirmed]').check();await page.locator('#dialog-form [type=submit]').click();await page.locator('dialog').waitFor({state:'hidden'});
    await page.locator('#cloud-chat-policy').click();await page.locator('[name=nvidia]').check();await page.locator('#dialog-form [type=submit]').click();await page.locator('dialog').waitFor({state:'hidden'});
    await page.locator('#new-chat').click();await page.locator('[name=provider]').selectOption('gpt');await page.locator('[name=title]').fill('Work UI');await page.locator('#dialog-form [type=submit]').click();await page.locator('dialog').waitFor({state:'hidden'});
    await page.locator('#gateway-mode').selectOption('work');await page.getByRole('heading',{name:'Modo Work'}).waitFor();await page.locator('#gateway-configure').click();await page.locator('[name=work]').check();await page.locator('#dialog-form [type=submit]').click();await page.locator('dialog').waitFor({state:'hidden'});
    await page.locator('#gateway-mode').selectOption('work');await page.getByRole('heading',{name:'Work · Chipz',exact:true}).waitFor();
    assert.equal(await page.locator('[name=allow_create]').isChecked(),false);
    await page.locator('#work-task textarea').fill('CRIAR');await page.locator('[name=allow_create]').check();await page.locator('[name=consent]').check();await page.locator('#work-task [type=submit]').click();await page.locator('dialog').waitFor({state:'hidden'});
    await page.getByText('Work · arquivos efetivamente salvos: teste.md (v1).',{exact:false}).waitFor();
    await page.locator('#gateway-mode').selectOption('work');await page.getByRole('heading',{name:'Work · Chipz',exact:true}).waitFor();
    const downloadPromise=page.waitForEvent('download');await page.locator('.work-download').click();const download=await downloadPromise;assert.equal(download.suggestedFilename(),'teste.md');assert.equal(readFileSync(await download.path(),'utf8'),'Versão 1');
    await page.locator('#work-task textarea').fill('ALTERAR');await page.locator('[name=file]').selectOption('teste.md');await page.locator('[name=allow_update]').check();await page.locator('[name=consent]').check();await page.locator('#work-task [type=submit]').click();await page.locator('dialog').waitFor({state:'hidden'});
    await page.getByText('Work · arquivos efetivamente salvos: teste.md (v2).',{exact:false}).waitFor();
    await page.locator('#gateway-mode').selectOption('work');await page.getByRole('heading',{name:'Work · Chipz',exact:true}).waitFor();
    assert.equal(await page.getByLabel('Revisão de teste.md').locator('option').count(),2);
    await page.getByLabel('Revisão de teste.md').selectOption('1');
    const oldPromise=page.waitForEvent('download');await page.locator('.work-download').click();assert.equal(readFileSync(await (await oldPromise).path(),'utf8'),'Versão 1');
    assert.deepEqual(errors,[]);
    console.log('Interface Work: autorização, criação, alteração e download da revisão anterior OK.');
  }finally{if(browser)await browser.close();server.kill();await once(server,'exit');rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
