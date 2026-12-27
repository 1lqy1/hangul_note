const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
 const browser = await chromium.launch({headless:true});
 try {
  const errors=[];
  const a=await browser.newContext(), b=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  for (const c of [a,b]) await c.route('**/*', async route => {
   const u=route.request().url();
   if(u.startsWith('http://localhost:8080/')) return route.continue();
   if(u.includes('cdn.tailwindcss.com')) return route.fulfill({contentType:'application/javascript',body:'window.tailwind={};'});
   return route.abort();
  });
  const p=await a.newPage(), q=await b.newPage();
  for(const page of [p,q]) page.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://localhost:8080/');
  await p.waitForFunction(()=>document.getElementById('nas-status').textContent.includes('NAS 已保存'));
  await q.goto('http://localhost:8080/');
  await q.waitForFunction(()=>document.getElementById('nas-status').textContent.includes('NAS 已'));
  const original=await p.evaluate(()=>state.words.length);
  await p.evaluate(()=>{openAddModal();document.getElementById('in-ko').value='동기화시험';document.getElementById('in-zh').value='同步测试';submitCustomWord({preventDefault(){}});});
  await q.waitForFunction(()=>state.words.some(w=>w.ko==='동기화시험'),{},{timeout:15000});
  assert.equal(await q.evaluate(()=>state.words.length),original+1);
  await q.evaluate(()=>{const w=state.words.find(w=>w.ko==='동기화시험');toggleWordStar(w.id);});
  await p.waitForFunction(()=>state.words.some(w=>w.ko==='동기화시험'&&w.starred),{},{timeout:15000});
  assert.equal(await p.locator('#app-version').textContent(),'V3.0.0');
  assert.equal(await q.locator('#app-version').textContent(),'V3.0.0');
  await p.reload();
  await p.waitForFunction(()=>state.words.some(w=>w.ko==='동기화시험'&&w.starred));
  assert.equal(await p.evaluate(()=>localStorage.length),0);
  assert.deepEqual(errors,[]);
  console.log('PASS: two independent browser contexts, add word, reverse star sync, reload, version, no browser persistence');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
