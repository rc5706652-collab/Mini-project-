// Fast local comprehension questions. No model downloads or external requests.
import {extractConceptFacts} from "./concept-mcq.js";
import {isStudyPage,normalize} from "./pdf-ai-quiz-core.js";
import {indexPdfHeadings,headingForEvidence} from "./pdf-heading-core.js";
import {tokenize} from "./notes.js";
const key=s=>normalize(s).toLowerCase().replace(/[^\p{L}\p{N} ]/gu," ").replace(/\s+/g," ").trim();
const words=s=>new Set(tokenize(s));
const overlap=(a,b)=>{const x=words(a),y=words(b);let n=0;for(const w of x)if(y.has(w))n++;return n/Math.max(1,Math.min(x.size,y.size));};
const admin=/^(?:chapter|unit|section|module)\s+\d+\b|^\d+(?:\.\d+)+\s+|^(?:figure|table)\s+\d|^(?:dept\.|department of|page\s+\d)|^(?:introduction and background|problem definition|theoretical concepts used|methodology\s*\/\s*approach|analysis and discussion|conclusion|abstract)$/i;
function body(text){return String(text||"").split("\n").map(x=>x.trim()).filter(x=>x&&!admin.test(x)&&!/\b\d+\s*\|\s*page$/i.test(x)).join(" ");}
function makeFact(raw){
 const evidence=normalize(raw.evidence),topic=normalize(raw.topic),description=normalize(raw.description);
 if(!topic||description.length<12||description.length>250||evidence.length>400||/\b(?:submitted by|student name|marks allotted|case bank|references)\b/i.test(evidence))return null;
 const type=/\bbecause\b/i.test(description)?"reason":/^(?:is used to|are used to|is used for|are used for)\s/i.test(description)?"purpose":/^(?:is|are)\s/i.test(description)?"property":"function";
 return {topic,description,evidence,type};
}
function prompt(f,index){
 if(f.type==="reason")return "Why does the PDF describe "+f.topic+" in this way?";
 if(f.type==="purpose")return "What is the stated purpose of "+f.topic+"?";
 if(f.type==="property")return "Which statement correctly describes "+f.topic+"?";
 return ["What role does "+f.topic+" play in the material?","Which statement about "+f.topic+" is supported by the PDF?","What does the PDF explain about "+f.topic+"?"][index%3];
}
export function buildFastPdfQuiz(pages,{count=8,focus=""}={}){
 const source=(pages||[]).filter(p=>isStudyPage(p.text)),headings=indexPdfHeadings(source),facts=[],seen=new Set();
 for(const page of source){
  const clean=normalize(page.text);
  for(const raw of extractConceptFacts(body(page.text))){
   const f=makeFact(raw);if(!f||!clean.includes(f.evidence))continue;
   const id=key(f.topic)+"|"+key(f.description);if(seen.has(id))continue;seen.add(id);
   facts.push({...f,page:page.page,reviewTopic:headingForEvidence(page.text,f.evidence,headings.get(page.page))||f.topic});
  }
 }
 const requested=Math.max(1,Math.min(12,Number(count)||8)),terms=tokenize(focus);
 const candidates=facts.filter(f=>!terms.length||terms.every(t=>words(f.evidence+" "+f.reviewTopic).has(t)));
 const groups=new Map();for(const f of candidates){const k=key(f.reviewTopic);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(f);}
 const ordered=[];for(let n=0;n<Math.max(0,...[...groups.values()].map(g=>g.length));n++)for(const g of groups.values())if(g[n])ordered.push(g[n]);
 const questions=[],used=new Set(),usedTopics=new Set();
 for(const f of ordered){
  if(questions.length>=requested)break;
  const k=key(f.topic);if(usedTopics.has(k)||used.has(key(f.evidence)))continue;
  const other=facts.filter(x=>key(x.topic)!==k&&key(x.description)!==key(f.description)&&overlap(x.description,f.description)<.6&&overlap(x.topic,f.topic)<.7&&!facts.some(z=>key(z.topic)===k&&overlap(z.description,x.description)>=.8));
  other.sort((a,b)=>Number(b.type===f.type)-Number(a.type===f.type)||Number(b.reviewTopic===f.reviewTopic)-Number(a.reviewTopic===f.reviewTopic));
  const alternatives=[],distinct=new Set([key(f.description)]);
  for(const x of other){const d=key(x.description);if(distinct.has(d))continue;distinct.add(d);alternatives.push(x.description);if(alternatives.length===3)break;}
  if(alternatives.length!==3)continue;
  const choices=alternatives.slice(),answer=f.description;choices.splice((questions.length+1)%4,0,answer);
  questions.push({id:"pdf-fast-"+(questions.length+1),question:prompt(f,questions.length),choices,answer,topic:f.topic,reviewTopic:f.reviewTopic,evidence:f.evidence,page:f.page,explanation:"The PDF states: "+f.evidence});
  used.add(key(f.evidence));usedTopics.add(k);
 }
 return {questions,error:questions.length?null:"Not enough distinct readable facts to build four-option questions. Try a longer searchable PDF or remove the topic filter.",sourcePages:source.length,requested};
}
