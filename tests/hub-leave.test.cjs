const assert=require('node:assert/strict');
const {test}=require('node:test');
const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const path=require('node:path');
const http=require('node:http');

test('shared phone clears HR data and retries an unconfirmed leave with the original key',async t=>{
  const server=http.createServer(async(req,res)=>{
    const file=path.join(__dirname,'../hub',new URL(req.url,'http://localhost').pathname);
    try{
      const body=await fs.readFile(file);
      res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html');
      res.end(body);
    }catch{res.writeHead(404);res.end()}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const browser=await chromium.launch(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});
  let attempts=[],signed=false;
  const employee={id:'fixture',name:'Example Employee',code:'QA-1',position:'Kitchen',today:'2026-11-27'};
  await page.route('**/functions/v1/employee-hr',async route=>{
    const {action,data}=route.request().postDataJSON();
    let response;
    if(action==='login'){signed=true;response={token:'fixture-session',employee}}
    else if(action==='logout'){signed=false;response={signedOut:true}}
    else{
      assert(signed);assert.equal(route.request().headers().authorization,'Bearer fixture-session');
      if(action==='dashboard'||action==='me')response=employee;
      else if(action==='leave')response={balances:{vacation:3}};
      else if(action==='submit'){
        attempts.push(data);if(attempts.length===1)return route.abort();response={receipt:data.key};
      }else throw Error('Unexpected request '+action);
    }
    await route.fulfill({json:response});
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/hr.html');
  await page.locator('[name=email]').fill('fixture@example.test');await page.locator('[name=password]').fill('local fixture password');
  await page.getByRole('button',{name:'Sign In',exact:true}).click();
  await page.getByRole('button',{name:'Leave Request',exact:true}).click();
  assert.equal(await page.locator('[name=code]').inputValue(),'QA-1');
  await page.locator('[name=from]').fill('2026-11-29');await page.locator('[name=to]').fill('2026-12-02');
  assert.equal(await page.locator('#days').textContent(),'4');
  await page.locator('[name=reason]').fill('Family visit');await page.locator('[name=coverage]').selectOption('yes');await page.locator('[name=enoughTime]').selectOption('yes');
  await page.locator('#leave .primary').click();await page.getByText(/Could not confirm/).waitFor();
  assert.equal(await page.locator('[name=reason]').inputValue(),'Family visit');
  await page.locator('#leave .primary').dblclick();await page.getByText('Submitted for HR review.').waitFor();
  assert.equal(attempts.length,2);assert.deepEqual(attempts[1],attempts[0]);
  assert.deepEqual(Object.keys(attempts[0]).sort(),['details','from','key','kind','reason','to']);
  await page.locator('#switch').click();await page.locator('[name=email]').waitFor();
  assert.equal(await page.locator('[name=email]').inputValue(),'');
  assert(!signed);assert(!(await page.locator('body').innerText()).includes(employee.name));
});
