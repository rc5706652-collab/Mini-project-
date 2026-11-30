import {readProfile} from "./account-core.js";
import {createNotes} from "./notes.js";
import {profileHistory,mergeSessions} from "./library-core.js";
import {listSessions} from "./memory.js";
import {addSource,addAttempt,summarizeBrain,readBrain,storageKey,emptyBrain} from "./digital-brain-core.js";
const $=id=>document.getElementById(id),profile=readProfile();
let brain=profile?readBrain(localStorage,profile.name):emptyBrain();
const node=(tag,text,cls)=>{const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el;};
function persist(next){if(!profile){$("brain-status").textContent="Sign in to keep your learning record.";return;}try{localStorage.setItem(storageKey(profile.name),JSON.stringify(next));brain=next;$("brain-status").textContent="Learning memory saved on this browser.";}catch{$("brain-status").textContent="Storage unavailable. Previous learning record retained.";}render();document.dispatchEvent(new Event("notewave:brain-updated"));}
function source(d){const text=d?.text||d?.notes?.transcript;if(!text)return;const n=d.notes||createNotes(text);persist(addSource(brain,{text,title:d.title||n?.title,keywords:n?.keywords||[],kind:d.kind||"Lecture"}));}
document.addEventListener("notewave:notes-ready",e=>source({notes:e.detail?.notes}));
document.addEventListener("notewave:brain-source",e=>source(e.detail));
document.addEventListener("notewave:brain-quiz",e=>{const d=e.detail;if(!d?.source?.text)return;const n=createNotes(d.source.text);persist(addAttempt(brain,{...d,source:{...d.source,keywords:n?.keywords||[]}}));});
$("brain-import").onclick=async()=>{if(!confirm("Import notes from your current local profile library?"))return;try{const rows=mergeSessions(profileHistory(),await listSessions().catch(()=>[]));let next=brain;for(const item of rows){const n=item?.notes;if(n?.transcript)next=addSource(next,{text:n.transcript,title:n.title,keywords:n.keywords||[],kind:"Library"});}persist(next);}catch{$("brain-status").textContent="Unable to read existing library.";}};
$("brain-reset").onclick=()=>{if(confirm("Reset this profile’s learning history? Your saved notes will remain."))persist(emptyBrain());};
$("brain-practise").onclick=()=>$("nav-quiz").click();
function list(id,rows,empty,fn){const el=$(id);el.replaceChildren();if(!rows.length)el.append(node("p",empty,"muted"));else rows.forEach(r=>el.append(fn(r)));}
function render(){const s=summarizeBrain(brain),stats=$("brain-stats");stats.replaceChildren();for(const [label,value] of [["Lecture sources",s.sources],["Concepts tracked",s.concepts.length],["Practice attempts",s.attempts],["Practice accuracy",s.accuracy===null?"—":s.accuracy+"%"]]){const el=node("article","","glass brain-stat");el.append(node("strong",String(value)),node("span",label));stats.append(el);}
 list("brain-mission",s.mission,"Generate notes or complete a quiz to unlock your first revision mission.",c=>{const el=node("article","","brain-row");el.append(node("strong",c.topic),node("p",c.answered?"Review this concept, then practise again.":"Test your understanding with a lecture quiz."));if(c.evidence)el.append(node("blockquote",c.evidence));return el;});
 list("brain-concepts",[...s.weak,...s.concepts.filter(c=>!s.weak.includes(c))].slice(0,100),"No concepts yet. Create a lecture or import your library.",c=>{const el=node("article","","brain-row");el.append(node("strong",c.topic),node("p",c.accuracy===null?"Not tested · "+c.skipped+" skipped":c.accuracy+"% · "+c.correct+"/"+c.answered+" answered correctly"));if(c.accuracy!==null){const bar=node("progress","");bar.max=100;bar.value=c.accuracy;bar.setAttribute("aria-label",c.topic+" practice accuracy");el.append(bar);}if(c.evidence)el.append(node("small","Source: "+c.source));return el;});
 list("brain-sources",brain.sources.slice(0,20),"No lectures captured yet.",r=>{const el=node("article","","brain-row");el.append(node("strong",r.title),node("p",r.kind+" · "+r.keywords.join(" · ")));return el;});
 list("brain-attempts",brain.attempts.slice(0,10),"No completed quiz or viva attempts yet.",a=>{const el=node("article","","brain-row"),answered=a.rows.filter(r=>r.answered);el.append(node("strong",(a.mode==="viva"?"Voice Viva · ":"Quiz · ")+a.title),node("p",answered.filter(r=>r.correct).length+"/"+answered.length+" correct among answered · "+(a.rows.length-answered.length)+" skipped · "+new Date(a.at).toLocaleDateString()));return el;});}
window.addEventListener("storage",e=>{if(profile&&e.key===storageKey(profile.name)){brain=readBrain(localStorage,profile.name);render();}});render();
