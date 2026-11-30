const DAY=86400000;
const timestamp=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:0;};
export const revisionKey=name=>"notewave-smart-revision-v1:"+encodeURIComponent(name);
export function readReviews(storage,name){try{const data=JSON.parse(storage.getItem(revisionKey(name))||"{}");return data&&typeof data==="object"&&!Array.isArray(data)?data:{};}catch{return {};}}
export function buildRevision(brain,reviews={},now=Date.now()){
 const concepts=new Map();
 const put=(sourceId,title,topic,row,at)=>{if(!topic)return;const key=JSON.stringify([sourceId,topic.toLowerCase()]);const old=concepts.get(key);if(old&&old.at>=at)return;concepts.set(key,{key,topic,title,at,evidence:row?.evidence||old?.evidence||"",state:row?(row.answered?(row.correct?"correct":"missed"):"skipped"):"untested"});};
 for(const a of [...brain.attempts].sort((a,b)=>timestamp(b.at)-timestamp(a.at)))for(const row of a.rows)put(a.sourceId,a.title,row.topic,row,timestamp(a.at));
 for(const s of brain.sources)for(const topic of s.keywords){const key=JSON.stringify([s.id,topic.toLowerCase()]);if(!concepts.has(key))put(s.id,s.title,topic,null,timestamp(s.at));}
 const rank={missed:0,skipped:1,untested:2,correct:3};
 const rows=[...concepts.values()].map(c=>{const last=reviews[c.key];const reviewed=last&&Number.isFinite(last.at)&&last.at>=c.at&&last.at<=now;const count=reviewed?Math.max(1,Math.min(3,Number(last.count)||1)):0;const interval=reviewed?[1,3,7][count-1]:c.state==="correct"?3:0;return {...c,count,due:(reviewed?last.at:c.at)+interval*DAY};});
 rows.sort((a,b)=>rank[a.state]-rank[b.state]||a.due-b.due||a.topic.localeCompare(b.topic));
 return {due:rows.filter(c=>c.due<=now),upcoming:rows.filter(c=>c.due>now).sort((a,b)=>a.due-b.due),total:rows.length,missed:rows.filter(c=>c.state==="missed").length};
}
export function markReviewed(reviews,item,now=Date.now()){return {...reviews,[item.key]:{at:now,count:Math.min(3,item.count+1)}};}
