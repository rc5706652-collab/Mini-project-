// All PDF content and inference remain in the user's browser.
import {quizMessages,parseQuizResponse,validatePdfQuestions} from "./pdf-ai-quiz-core.js";

const GPU_MODEL="onnx-community/Qwen2.5-1.5B-Instruct",CPU_MODEL="onnx-community/Qwen2.5-0.5B-Instruct";
let busy=false;
self.onmessage=async({data})=>{
 if(data?.type!=="generate"||busy)return;busy=true;
 const {requestId,plan,focus}=data;const post=(type,extra={})=>self.postMessage({requestId,type,...extra});let model,pipeline,device="wasm";
 try{if(data.device!=="cpu"&&await self.navigator?.gpu?.requestAdapter())device="webgpu";}catch{}
 async function load(){post("stage",{message:"Loading the local quiz AI ("+device+"). First use downloads model files."});return pipeline("text-generation",device==="webgpu"?GPU_MODEL:CPU_MODEL,{device,dtype:"q4",progress_callback:p=>{if(p.status==="progress"&&Number.isFinite(p.progress))post("progress",{progress:Math.round(p.progress),file:String(p.file||"")});}});}
 try{
  post("stage",{message:"Initializing local AI runtime…"});
  const runtime=await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js");pipeline=runtime.pipeline;const env=runtime.env;env.allowLocalModels=false;
  if(env.backends?.onnx?.wasm){env.backends.onnx.wasm.numThreads=1;env.backends.onnx.wasm.proxy=false;env.backends.onnx.wasm.wasmPaths="https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/";}
  try{model=await load();}catch(e){if(device!=="webgpu")throw e;device="wasm";model=await load();}
  const questions=[];
  for(let i=0;i<plan.batches.length;i++){
   const batch=plan.batches[i];let remaining=batch.count;
   for(let attempt=0;attempt<Math.ceil(batch.count/3)+2&&remaining>0;attempt++){
    post("stage",{message:"Writing questions from PDF page "+batch.page+" · passage "+(i+1)+"/"+plan.batches.length+" · "+questions.length+" accepted"});
    const current={...batch,count:Math.min(remaining,3)};
    const messages=quizMessages(current,focus,questions.map(q=>q.question));
    let out;const generate=()=>model(messages,{max_new_tokens:Math.min(1100,350*current.count+100),do_sample:attempt>0,...(attempt>0?{temperature:.5,top_p:.9}:{}),repetition_penalty:1.08});
    try{out=await generate();}catch(e){if(device!=="webgpu")throw e;await model.dispose?.();device="wasm";model=await load();out=await generate();}
    const generated=out?.[0]?.generated_text,raw=Array.isArray(generated)?generated.at(-1)?.content:generated;
    const accepted=validatePdfQuestions(parseQuizResponse(raw),current,questions,current.count);
    questions.push(...accepted);remaining-=accepted.length;
   }
  }
  post("result",{questions,coverage:{processed:plan.batches.length,total:plan.total}});
 }catch(e){post("error",{message:("Local model failed: "+String(e?.message||e)).slice(0,300)});}
 finally{try{await model?.dispose?.();}catch{}busy=false;}
};
