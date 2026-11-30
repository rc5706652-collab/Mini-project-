// Legacy CI entry point: Loisel AI conversation and Studio footer regression.
import assert from "node:assert/strict";
import {chromium,webkit} from "playwright";
import {startStaticServer} from "./static-server.mjs";
import {seedProfile} from "./profile-fixture.mjs";
const port=8782,url="http://127.0.0.1:"+port,server=await startStaticServer(port);
let chrome,safari;
async function flow(browser,mobile){const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},reducedMotion:"reduce",isMobile:mobile,hasTouch:mobile});const errors=[];page.on("pageerror",e=>errors.push(e.message));try{await seedProfile(page);await page.addInitScript(()=>{const Real=window.Worker;window.Worker=class{constructor(path,options){if(!String(path).endsWith("loisel-ai-worker.js"))return new Real(path,options);this.stopped=false;}postMessage(data){window.__loiselRequest=data;if(data.messages.at(-1).content==="Cancel this request")return;setTimeout(()=>{if(!this.stopped)this.onmessage?.({data:{requestId:data.requestId,type:"answer",engine:"cpu",answer:"A simulated local AI reply."}});},180);}terminate(){this.stopped=true;}};});await page.goto(url,{waitUntil:"domcontentloaded"});
 await page.evaluate(()=>document.dispatchEvent(new CustomEvent("notewave:brain-quiz",{detail:{source:{text:"Solar panels convert sunlight to electricity. Energy storage preserves electrical power.",title:"Solar lecture"},questions:[{id:"q",topic:"Solar panels",answer:"sunlight",evidence:"Solar panels convert sunlight to electricity."}],answers:{q:"water"}}})));
 await page.locator("#workspace-menu").click();await page.locator("#nav-chat").click();await page.locator("#chat-view").waitFor({state:"visible"});assert.equal(await page.locator("#nav-simulations").count(),0);assert.equal(await page.locator("#nav-revision").count(),0);
 await page.locator("#loisel-question").fill("What is machine learning?");await page.locator("#loisel-send").click();await page.getByText("A simulated local AI reply.",{exact:true}).waitFor();
 await page.locator("#loisel-question").fill("Give me an example.");await page.locator("#loisel-send").click();await page.waitForFunction(()=>window.__loiselRequest?.messages?.at(-1)?.content==="Give me an example.");assert.equal(await page.evaluate(()=>window.__loiselRequest.messages[1].content),"What is machine learning?");await page.waitForFunction(()=>!document.querySelector("#loisel-send").disabled);
 await page.locator("#loisel-question").fill("Cancel this request");await page.locator("#loisel-send").click();await page.locator("#loisel-stop").click();assert.equal(await page.locator("#loisel-question").inputValue(),"Cancel this request");assert.equal(await page.locator("#loisel-send").isEnabled(),true);
 await page.locator("#loisel-clear").click();assert.equal(await page.locator(".loisel-message.loisel-user").count(),0);
 await page.locator("#workspace-menu").click();await page.locator("#nav-brain").click();assert.ok((await page.locator("#brain-attempts").innerText()).includes("0/1 correct"));
 await page.locator("#workspace-menu").click();
 await page.locator("#nav-new").click();await page.locator("#main-view").waitFor({state:"visible"});
 await page.locator("#text-tab").click();await page.locator("#pasted").fill("Solar panels convert sunlight into electricity. Renewable energy reduces fossil fuel dependence. Batteries store electricity for later use. Wind turbines generate electricity from moving air.");
 await page.locator("#generate").click();await page.locator("#results").waitFor({state:"visible",timeout:20000});
 await page.locator("#galaxy-tab").click();await page.locator("#editor").waitFor({state:"visible"});
 const geometry=await page.evaluate(()=>({tail:document.documentElement.scrollHeight-(document.querySelector("footer").getBoundingClientRect().bottom+window.scrollY),overlay:getComputedStyle(document.querySelector("#studio-cinematic")).display}));
 assert.equal(geometry.overlay,"none");assert.ok(geometry.tail<=(mobile?115:30),"Excess scroll after footer: "+JSON.stringify(geometry));assert.deepEqual(errors,[]);
 }finally{await page.close();}}
try{chrome=await chromium.launch({headless:true,args:["--no-sandbox"]});safari=await webkit.launch({headless:true});await flow(chrome,false);await flow(safari,true);}finally{await chrome?.close();await safari?.close();await new Promise(r=>server.close(r));}
