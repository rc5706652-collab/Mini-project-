// Source-derived, deterministic topic labels. No external inference or invented video IDs.
import {tokenize} from "./notes.js";
const keyOf=value=>String(value||"").normalize("NFKC").toLocaleLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu," ").trim();
const canonical=value=>keyOf(value).split(" ").map(w=>/^[a-z]{3,}ies$/.test(w)?w.slice(0,-3)+"y":/^[a-z]{5,}s$/.test(w)&&!/(ss|us|is|ics)$/.test(w)?w.slice(0,-1):w).join(" ");
const generic=new Set(["introduction","overview","summary","conclusion","notes","lecture","chapter","unit","example","examples","definition","definitions"]);
function label(value){return String(value||"").replace(/^\s*(?:#{1,6}\s+|[-*•]\s+|\d+(?:\.\d+)*[.)]\s*)/u,"").replace(/[\s:;.!?]+$/u,"").replace(/\s+/gu," ").trim().slice(0,100);}
const verbs=/\b(?:is|are|was|were|has|have|can|could|may|might|will|would|should|must|uses?|used|works?|converts?|stores?|generates?|produces?|reduces?|increases?|decreases?|changes?|helps?|allows?|enables?|provides?|contains?|consists?|includes?|represents?|defines?|describes?|measures?|measured|transfers?|creates?|performs?|processes?|sorts?|searches?|operates?|requires?|depends?|applies?|moves?|flows?|occurs?|follows?|supports?|maintains?|manages?|controls?|calculates?|determines?|prevents?|protects?|connects?|removes?|returns?|compares?|splits?|divides?|selects?|executes?|runs?|schedules?|refers?)\b/i;
function meaningful(s){const k=keyOf(s);return Boolean(k&&tokenize(k).length&&!generic.has(k)&&!/^\d+$/u.test(k));}
function findHeadings(source){const out=[];let offset=0;for(const line of String(source||"").split(/\n/)){const text=line.trim(),marked=/^(?:#{1,6}\s+|\d+(?:\.\d+)*[.)]\s+|(?:chapter|unit|section)\s+\d+\s*[:.-])/i.test(text),colon=/:$/.test(text);if((marked||colon)&&text.length<=110&&text.split(/\s+/).length<=12){const name=label(text);if(meaningful(name)&&!verbs.test(name))out.push({name,offset});}offset+=line.length+1;}return out;}
function evidenceTopic(evidence){const raw=label(evidence),withoutArticle=raw.replace(/^(?:the|a|an)\s+/i,"");const match=verbs.exec(withoutArticle);let subject=match?withoutArticle.slice(0,match.index).trim():"";if(!subject||!meaningful(subject)||subject.split(/\s+/).length>7)subject=withoutArticle.split(/\s+/).slice(0,5).join(" ");return label(subject)||"Lecture passage";}
export function assignReviewTopics(questions,source,{focus=""}={}){
 const headings=findHeadings(source),normalizedSource=String(source||"").replace(/\s+/gu," "),focusLabel=label(focus),focusKey=keyOf(focusLabel);
 return questions.map(q=>{const evidence=String(q.evidence||""),at=String(source||"").indexOf(evidence),heading=at>=0?headings.filter(h=>h.offset<=at).at(-1):null;
  // An explicitly chosen focus is a valid common topic only when it appears in the source.
  const explicit=meaningful(focusLabel)&&focusKey&&(" "+keyOf(normalizedSource)+" ").includes(" "+focusKey+" ");
  const reviewTopic=explicit?focusLabel:heading?.name||evidenceTopic(evidence);
  return {...q,reviewTopic};
 });
}
export function rankReviewTopics(questions,results){
 const groups=new Map(),byId=new Map(results.map(r=>[r.id,r]));
 for(const q of questions){const result=byId.get(q.id);if(!result)continue;const topic=label(q.reviewTopic||q.topic||q.answer)||"Lecture passage",key=canonical(topic);let group=groups.get(key);if(!group){group={topic,total:0,correct:0,wrong:0,skipped:0,evidence:[]};groups.set(key,group);}group.total++;if(result.correct)group.correct++;else{if(result.selected==null||result.selected==="")group.skipped++;else group.wrong++;if(q.evidence&&!group.evidence.includes(q.evidence))group.evidence.push(q.evidence);}}
 return [...groups.values()].filter(g=>g.wrong+g.skipped>0).map(g=>({...g,accuracy:g.total-g.skipped?Math.round(100*g.correct/(g.total-g.skipped)):null})).sort((a,b)=>Number(b.wrong>0)-Number(a.wrong>0)||b.wrong-a.wrong||(a.accuracy??100)-(b.accuracy??100)||b.skipped-a.skipped||b.total-a.total||a.topic.localeCompare(b.topic));
}
