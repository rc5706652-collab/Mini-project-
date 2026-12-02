// Explicit live-inference smoke test. No mocked AI, no user documents.
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {startStaticServer} from "./static-server.mjs";
const port=8797,server=await startStaticServer(port);let browser;
try{
 browser=await chromium.launch({headless:true,args:["--no-sandbox","--disable-gpu"]});
 const page=await browser.newPage();
 await page.goto("http://127.0.0.1:"+port+"/account.html",{waitUntil:"domcontentloaded"});
 page.on("console",m=>console.log(m.text().slice(0,500)));
 const result=await page.evaluate(async()=>{
  const {planPdfBatches}=await import("./pdf-ai-quiz-core.js");
  const pages=[{page:1,text:"Round robin is a CPU scheduling algorithm. Each process receives a fixed time quantum. If a process is not finished when its time quantum expires, it returns to the ready queue. The algorithm allows other ready processes to use the CPU."},{page:2,text:"Paging divides virtual memory into fixed-size pages. Physical memory is divided into frames of the same size. The page table maps virtual pages to physical frames. Paging allows noncontiguous physical allocation."}];
  const plan=planPdfBatches(pages,2),worker=new Worker("./pdf-ai-quiz-worker.js",{type:"module"});
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{worker.terminate();reject(Error("Real AI generation timed out"));},720000);
   worker.onerror=e=>{clearTimeout(timer);worker.terminate();reject(Error(e.message||"Worker initialization failed"));};
   worker.onmessage=({data})=>{if(data.type==="stage")console.log(data.message);if(data.type==="error"){clearTimeout(timer);worker.terminate();reject(Error(data.message));}if(data.type==="result"){clearTimeout(timer);worker.terminate();resolve(data);}};
   worker.postMessage({type:"generate",requestId:1,plan,focus:""});
  });
 });
 console.log("Actual model questions:",JSON.stringify(result.questions,null,2));
 assert.equal(result.questions.length,2,"The real model must produce two accepted questions");
 assert.deepEqual(result.questions.map(q=>q.page),[1,2]);
 for(const q of result.questions){assert.equal(q.choices.length,4);assert.ok(q.choices.includes(q.answer));assert.doesNotMatch(q.question,/which concept matches|fill in the blank|_{2,}/i);}
 console.log("PASS actual browser model generation on two distinct source pages");
}finally{await browser?.close();await new Promise(r=>server.close(r));}
