// Local inference only. No prompts are sent to a server.
import {pipeline,env} from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/+esm";
import {litePrompt,cleanReply} from "./loisel-ai-core.js";
env.allowLocalModels=false;
let model=null,active="",busy=false;
const post=(requestId,type,extra={})=>self.postMessage({requestId,type,...extra});
async function load(mode,id){
 if(model&&active===mode)return model;
 if(model){await model.dispose?.();model=null;active="";}
 const lite=mode==="lite",device=mode==="gpu"?"webgpu":"wasm";
 post(id,"stage",{message:"Loading "+(lite?"lightweight CPU model":device==="webgpu"?"Qwen with WebGPU":"Qwen with CPU")+"…"});
 model=await pipeline(lite?"text2text-generation":"text-generation",lite?"Xenova/flan-t5-small":"onnx-community/Qwen2.5-0.5B-Instruct",{device,dtype:lite?"q8":"q4",progress_callback:p=>{if(p.status==="progress"&&Number.isFinite(p.progress))post(id,"progress",{progress:Math.round(p.progress),file:String(p.file||"")});}});
 active=mode;return model;
}
self.onmessage=async({data})=>{
 if(data?.type!=="ask"||busy)return;
 const {requestId:id,messages,mode}=data;busy=true;
 try{
  let engine=mode==="lite"?"lite":mode==="auto"&&self.navigator?.gpu?"gpu":"cpu",pipe;
  try{pipe=await load(engine,id);}catch(e){if(engine!=="gpu")throw e;post(id,"stage",{message:"WebGPU unavailable; trying local CPU instead…"});engine="cpu";pipe=await load(engine,id);}
  post(id,"stage",{message:"Loisel is thinking on your device…"});
  const generate=()=>engine==="lite"?pipe(litePrompt(messages),{max_new_tokens:180,do_sample:false}):pipe(messages,{max_new_tokens:256,do_sample:false});
  let output;try{output=await generate();}catch(e){if(engine!=="gpu")throw e;post(id,"stage",{message:"WebGPU inference failed; trying local CPU…"});engine="cpu";pipe=await load(engine,id);output=await generate();}
  const generated=output?.[0]?.generated_text;
  const answer=cleanReply(Array.isArray(generated)?generated.at(-1)?.content:generated);
  if(!answer)throw Error("The model returned an empty answer.");
  post(id,"answer",{answer,engine});
 }catch(e){post(id,"error",{message:String(e?.message||"Local model unavailable.").slice(0,300)});}
 finally{busy=false;}
};
