// Retired Viva route: the existing CI entry point now validates Smart Revision.
import assert from "node:assert/strict";
import {chromium,webkit} from "playwright";
import {startStaticServer} from "./static-server.mjs";
import {seedProfile} from "./profile-fixture.mjs";
const port=8782,url="http://127.0.0.1:"+port,server=await startStaticServer(port);
let chrome,safari;
async function flow(browser,mobile){const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},reducedMotion:"reduce",isMobile:mobile,hasTouch:mobile});const errors=[];page.on("pageerror",e=>errors.push(e.message));try{await seedProfile(page);await page.goto(url,{waitUntil:"domcontentloaded"});
 await page.evaluate(()=>document.dispatchEvent(new CustomEvent("notewave:brain-quiz",{detail:{source:{text:"Solar panels convert sunlight to electricity. Energy storage preserves electrical power.",title:"Solar lecture"},questions:[{id:"q",topic:"Solar panels",answer:"sunlight",evidence:"Solar panels convert sunlight to electricity."}],answers:{q:"water"}}})));
 await page.locator("#workspace-menu").click();await page.locator("#nav-revision").click();await page.locator("#revision-view").waitFor({state:"visible"});
 assert.equal(await page.locator("#nav-viva").count(),0);assert.match(await page.locator("#revision-due").innerText(),/Solar panels/);
 const row=page.locator("#revision-due .revision-row").filter({hasText:"Solar panels"}).first();await row.locator("summary").click();assert.match(await row.locator("blockquote").innerText(),/convert sunlight/);await row.getByRole("button",{name:"Mark reviewed"}).click();
 assert.match(await page.locator("#revision-upcoming").innerText(),/Solar panels/);await page.reload({waitUntil:"domcontentloaded"});await page.locator("#revision-view").waitFor({state:"visible"});assert.match(await page.locator("#revision-upcoming").innerText(),/Solar panels/);
 await page.locator("#revision-brain").click();assert.match(await page.locator("#brain-attempts").innerText(),/0\/1 correct/);assert.deepEqual(errors,[]);
 }finally{await page.close();}}
try{chrome=await chromium.launch({headless:true,args:["--no-sandbox"]});safari=await webkit.launch({headless:true});await flow(chrome,false);await flow(safari,true);}finally{await chrome?.close();await safari?.close();await new Promise(r=>server.close(r));}
