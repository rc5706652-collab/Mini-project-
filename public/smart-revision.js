import {readProfile} from "./account-core.js";
import {readBrain,storageKey,emptyBrain} from "./digital-brain-core.js";
import {buildRevision,readReviews,revisionKey,markReviewed} from "./smart-revision-core.js";
const $=id=>document.getElementById(id),profile=readProfile();
const el=(tag,text,cls)=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
const labels={missed:"Needs review",skipped:"Skipped in practice",untested:"Not tested",correct:"Previously correct"};
function render(){const brain=profile?readBrain(localStorage,profile.name):emptyBrain(),reviews=profile?readReviews(localStorage,profile.name):{},plan=buildRevision(brain,reviews);
 const stats=$("revision-stats");stats.replaceChildren();
 for(const [label,value] of [["Due now",plan.due.length],["Upcoming",plan.upcoming.length],["Concepts",plan.total],["Last attempt missed",plan.missed]]){const card=el("article","","glass brain-stat");card.append(el("strong",String(value)),el("span",label));stats.append(card);}
 function rows(id,items,empty,due){const root=$(id);root.replaceChildren();if(!items.length)root.append(el("p",empty,"muted"));
 for(const c of items){const row=el("article","","brain-row revision-row");row.append(el("strong",c.topic),el("p",labels[c.state]+" · "+c.title),el("small",(due?"Due":"Next review")+": "+new Date(c.due).toLocaleDateString()));
 if(c.evidence){const details=el("details","");details.append(el("summary","Review source evidence"),el("blockquote",c.evidence));row.append(details);}else row.append(el("p","Open your original notes or PDF to review this concept.","muted"));
 if(due){const actions=el("div","","revision-actions"),review=el("button","Mark reviewed","soft-button");review.type="button";review.disabled=!profile;review.onclick=()=>{try{const current=readReviews(localStorage,profile.name);localStorage.setItem(revisionKey(profile.name),JSON.stringify(markReviewed(current,c)));render();$("revision-status").textContent="Review recorded. Next review scheduled; quiz accuracy unchanged.";}catch{$("revision-status").textContent="Unable to save review. Try again.";}};actions.append(review);row.append(actions);}root.append(row);}}
 rows("revision-due",plan.due,plan.total?"You're caught up for today.":"No revision topics yet. Add notes or complete a quiz.",true);
 rows("revision-upcoming",plan.upcoming,"No upcoming reviews yet.",false);
}
for(const id of ["brain-revision","quiz-revision"])$(id).onclick=()=>$("nav-revision").click();
$("revision-quiz").onclick=()=>$("nav-quiz").click();$("revision-brain").onclick=()=>$("nav-brain").click();
document.addEventListener("notewave:brain-updated",render);
document.addEventListener("notewave:route-changed",e=>{if(e.detail?.view==="revision")render();});
window.addEventListener("storage",e=>{if(profile&&(e.key===storageKey(profile.name)||e.key===revisionKey(profile.name)))render();});render();
