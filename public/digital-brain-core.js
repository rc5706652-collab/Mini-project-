// Local learning intelligence. No invented mastery scores.
const clean=(v,max=180)=>String(v??"").trim().slice(0,max);
export const emptyBrain=()=>({version:1,sources:[],attempts:[]});
export function sourceId(text){let h=2166136261;const v=String(text??"").trim().replace(/\s+/g," ");for(const ch of v)h=Math.imul(h^ch.codePointAt(0),16777619);return (h>>>0).toString(36)+":"+v.length;}
export function addSource(b,{text,title,keywords=[],kind="Lecture"}={},at=new Date().toISOString()){
 if(!String(text??"").trim())return b;const id=sourceId(text);if(b.sources.some(s=>s.id===id))return b;
 return {...b,sources:[{id,title:clean(title)||"Untitled lecture",kind:clean(kind,30),keywords:[...new Set(keywords.map(k=>clean(k,80)).filter(Boolean))].slice(0,12),at},...b.sources].slice(0,200)};
}
export function addAttempt(b,{source,questions=[],answers={},mode="quiz"}={},at=new Date().toISOString()){
 if(!source?.text||!questions.length)return b;
 const updated=addSource(b,{...source,kind:source.pages?.length?"PDF":"Lecture"},at);
 const rows=questions.map(q=>({topic:clean(q.topic||q.answer,100),correct:answers[q.id]===q.answer,answered:Object.hasOwn(answers,q.id)&&String(answers[q.id]??"").trim()!=="",evidence:clean(q.evidence,450)})).filter(q=>q.topic);
 if(!rows.length)return updated;
 return {...updated,attempts:[{sourceId:sourceId(source.text),title:clean(source.title)||"Lecture",mode:mode==="viva"?"viva":"quiz",at,rows},...updated.attempts].slice(0,200)};
}
export function summarizeBrain(b){
 const concepts=new Map();let correct=0,answered=0,skipped=0;
 function get(topic,source){const key=topic.toLowerCase();if(!concepts.has(key))concepts.set(key,{topic,correct:0,answered:0,skipped:0,evidence:"",source});return concepts.get(key);}
 for(const s of b.sources)for(const k of s.keywords)get(k,s.title);
 for(const a of b.attempts)for(const row of a.rows){const c=get(row.topic,a.title);if(!c.evidence){c.evidence=row.evidence;c.source=a.title;}if(row.answered){c.answered++;answered++;if(row.correct){c.correct++;correct++;}}else{c.skipped++;skipped++;}}
 const all=[...concepts.values()].map(c=>({...c,accuracy:c.answered?Math.round(100*c.correct/c.answered):null}));
 const weak=all.filter(c=>c.answered&&c.correct<c.answered).sort((a,b)=>a.accuracy-b.accuracy||b.answered-a.answered),untested=all.filter(c=>!c.answered);
 return {sources:b.sources.length,attempts:b.attempts.length,correct,answered,skipped,accuracy:answered?Math.round(100*correct/answered):null,concepts:all,weak,untested,mission:(weak.length?weak:untested).slice(0,3)};
}
export const storageKey=name=>"notewave-digital-brain-v1:"+encodeURIComponent(name);
export function readBrain(storage,name){try{const x=JSON.parse(storage.getItem(storageKey(name))||"null");if(x?.version===1&&Array.isArray(x.sources)&&Array.isArray(x.attempts)&&x.sources.every(s=>Array.isArray(s.keywords))&&x.attempts.every(a=>Array.isArray(a.rows)))return x;}catch{}return emptyBrain();}
