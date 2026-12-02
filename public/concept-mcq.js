// Deterministic, extractive concept MCQs. All four options are named concepts
// from the selected source; no generated claims, grammar blanks or random words.
import {tokenize} from "./notes.js";
const norm=s=>String(s||"").normalize("NFKC").replace(/\s+/gu," ").trim();
const key=s=>norm(s).toLocaleLowerCase().replace(/[^\p{L}\p{M}\p{N} ]/gu,"").replace(/\b([a-z]{3,})ies\b/g,"$1y").replace(/\b([a-z]{4,})(?<![su])s\b/g,"$1");
const relation=/\s+(is defined as|are defined as|refers to|refer to|is used to|are used to|is used for|are used for|consists of|consist of|is responsible for|are responsible for|is a|is an|is the|are a|are the|is|are|converts?|stores?|changes?|generates?|produces?|reduces?|increases?|decreases?|contains?|includes?|helps?|allows?|enables?|provides?|represents?|defines?|transfers?|creates?|performs?|processes?|sorts?|searches?|operates?|requires?|depends on|depend on|supports?|maintains?|manages?|controls?|calculates?|determines?|prevents?|protects?|connects?|removes?|returns?|compares?|splits?|divides?|selects?|executes?|runs?|schedules?|delivers?|saves?|regulates?|measures?|measured|uses?|used|works?|moves?|flows?|occurs?|follows?|applies?|forwards?|allocates?|assigns?|detects?|identifies?|encrypts?|decrypts?|organizes?|organises?|accesses?|retrieves?|indexes?|maps?|computes?|handles?|holds?|keeps?|takes?|gives?|receives?|sends?|separates?|combines?|releases?|absorbs?|transmits?|repeats?|records?|describes?)\s+/i;
const nonConcept=/^(?:i|we|you|he|she|they|it|this|that|these|those|there|students?|teachers?|engineers?|scientists?|researchers?|users?|people|note|example|figure|table|page|chapter|unit|introduction|overview|summary|conclusion|objectives?|references?)\b/i;
const administration=/\b(?:submit|deadline|homework|assignment|attendance|by friday|by monday|by tomorrow|marks allotted)\b/i;
const words=s=>new Set(tokenize(s));
function similarity(a,b){const x=words(a),y=words(b);let n=0;for(const w of x)if(y.has(w))n++;return n/Math.max(1,Math.min(x.size,y.size));}
function fragments(source){const lines=String(source||"").replace(/\r/g,"").split(/\n+/);const out=[];let carry="";for(const raw of lines){const line=raw.trim();if(!line)continue;if(carry&&/^[a-z]/.test(line)&&!/[.!?]$/.test(carry)&&carry.length+line.length<480)carry+=" "+line;else{if(carry)out.push(carry);carry=line;}}if(carry)out.push(carry);return out.flatMap(s=>s.split(/(?<=[.!?])\s+/)).map(norm).filter(Boolean);}
export function extractConceptFacts(source){
 const facts=[],seen=new Set();
 for(const raw of fragments(source)){
  if(raw.length<12||raw.length>480||/[?]$/.test(raw)||administration.test(raw))continue;
  const sentence=raw.replace(/^(?:[-*•]\s+|\d+(?:\.\d+)*[.)]\s+)/,"");
  const match=relation.exec(sentence);if(!match)continue;
  const subject=sentence.slice(0,match.index).replace(/^(?:the|a|an)\s+/i,"").trim(),description=sentence.slice(match.index+1).replace(/[.!;]+$/,"").trim();
  if(!subject||nonConcept.test(subject)||subject.split(/\s+/).length>8||subject.length>90||!tokenize(subject).length||!tokenize(description).length||description.length>350||/[:;!?]/.test(subject)||/\b(?:and|or)\b/i.test(subject))continue;
  const topic=subject.charAt(0).toUpperCase()+subject.slice(1),id=key(topic)+"|"+key(description);if(seen.has(id))continue;seen.add(id);
  facts.push({topic,description,evidence:raw});
 }
 return facts;
}
export function makeConceptMCQs(source,{focus="",count=6,pages=[]}={}){
 const normalized=norm(source),facts=extractConceptFacts(source).filter(f=>normalized.includes(norm(f.evidence))),terms=tokenize(focus),groups=new Map();
 for(const f of facts){const k=key(f.topic);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(f);}
 const pool=[...groups.values()],scoped=pool.map(g=>g.filter(f=>!terms.length||terms.every(t=>words(f.evidence).has(t)))).filter(g=>g.length),ordered=[];
 // Interleave concepts before asking additional questions on the same concept.
 for(let depth=0;depth<Math.max(0,...scoped.map(g=>g.length));depth++)for(const g of scoped)if(g[depth])ordered.push(g[depth]);
 const questions=[],usedDescriptions=new Set();
 for(const fact of ordered){
  if(questions.length>=count)break;
  const k=key(fact.topic),desc=key(fact.description);if(usedDescriptions.has(desc))continue;
  const others=pool.filter(g=>key(g[0].topic)!==k&&!g.some(x=>key(x.description)===desc||similarity(x.description,fact.description)>=.75)&&similarity(g[0].topic,fact.topic)<.75).map(g=>g[0]);
  // Similar topics are excluded if their source descriptions might also fit.
  // A question is not emitted unless four distinct source concepts remain.
  if(others.length<3)continue;
  const start=questions.length%others.length,wrong=Array.from({length:3},(_,i)=>others[(start+i)%others.length].topic);
  const choices=[...wrong];choices.splice((questions.length+3)%4,0,fact.topic);
  const page=pages.find(p=>norm(p.text).includes(norm(fact.evidence)))?.page??null;
  if(pages.length&&!page)continue;
  const description=fact.description.replace(/^(?:is defined as|are defined as|refers to|refer to|is an?|is the|are the)\s+/i,"");
  const definition=description!==fact.description;
  const question=definition?"According to the lecture, which concept is defined as “"+description+"”?":"Which concept matches this description from the lecture: “"+description+"”?";
  questions.push({id:"q"+(questions.length+1),question,answer:fact.topic,choices,evidence:fact.evidence,topic:fact.topic,reviewTopic:fact.topic,page});
  usedDescriptions.add(desc);
 }
 return questions;
}
