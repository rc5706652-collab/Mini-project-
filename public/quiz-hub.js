// Separate, transcript-grounded lecture quiz workspace.
// No cloud quiz generation or fabricated video results. Questions and weak
// concepts are derived from the actual lecture content only.
import {buildLectureQuiz,diagnoseQuiz} from "./lecture-quiz-core.js";
import {findTopicVideos} from "./quiz-video-core.js";
import {LANGUAGE_LABELS} from "./speech-languages.js";
import {profileHistory,mergeSessions} from "./library-core.js";
import {listSessions} from "./memory.js";
import {extractLecturePdf,pageForEvidence,validateLecturePdf} from "./pdf-lecture.js";
import {planPdfBatches,validatePdfQuestions} from "./pdf-ai-quiz-core.js";
const $=id=>document.getElementById(id);
const create=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x;};
let current=null,quiz=[],answers={},quizNotes=null,sourceTitle="",quizLanguage="en",quizPages=[],quizSource=null;
let pdfLecture=null,pdfReadToken=0,pdfReading=false,quizWorker=null,quizGeneration=0,quizTimer=0;
function stopPdfQuiz(message="Quiz generation cancelled."){quizGeneration++;clearTimeout(quizTimer);quizWorker?.terminate();quizWorker=null;$("quiz-ai-cancel").classList.add("hidden");$("quiz-form").removeAttribute("aria-busy");$("quiz-build").disabled=pdfReading;if(message)notify(message);}
$("quiz-ai-cancel").onclick=()=>stopPdfQuiz();
document.addEventListener("notewave:route-changed",e=>{if(e.detail?.view!=="quiz-studio"&&quizWorker)stopPdfQuiz();});
window.addEventListener("pagehide",()=>{quizWorker?.terminate();});
function notify(text){$("quiz-hub-status").textContent=text;}
function toggleView(showQuiz){
 $("quiz-hub-view").classList.toggle("hidden",!showQuiz);
 if(showQuiz){
  $("main-view").classList.add("hidden");$("saved-panel").classList.add("hidden");
  $("breadcrumb").textContent="Quiz studio";
  $("nav-quiz").classList.add("selected");
  $("nav-new").classList.remove("selected");$("nav-saved").classList.remove("selected");
  document.dispatchEvent(new Event("notewave:quiz-navigation"));
  refreshLectures();
  window.scrollTo({top:0,behavior:"instant"});
 }else{
  $("nav-quiz").classList.remove("selected");
 }
}
$("nav-quiz").addEventListener("click",()=>toggleView(true));
// The workspace router hides quiz after successful navigation.
$("quiz-go-studio").addEventListener("click",()=>{toggleView(false);$("nav-new").click();});
document.addEventListener("notewave:notes-ready",event=>{
 current=event.detail?.notes||null;
 refreshLectures();
});
document.addEventListener("notewave:notes-reset",()=>{current=null;refreshLectures();});
let libraryRows=[],refreshToken=0;
async function refreshLectures(){
 const token=++refreshToken;
 libraryRows=mergeSessions(profileHistory(),await listSessions().catch(()=>[]));
 if(token!==refreshToken)return;
 const dropdown=$("quiz-lecture"),old=dropdown.value;
 dropdown.replaceChildren(new Option("Choose a lecture…",""));
 if(current?.transcript)dropdown.add(new Option("Current recording · "+current.title.slice(0,45),"current"));
 for(const item of libraryRows){
  dropdown.add(new Option("Saved · "+String(item.notes.title||item.source).slice(0,48),"saved:"+item.id));
 }
 dropdown.add(new Option("Paste my own lecture text","paste"));
 dropdown.add(new Option("Upload a lecture PDF","pdf"));
 if([...dropdown.options].some(x=>x.value===old))dropdown.value=old;
 else dropdown.value=current?.transcript?"current":"paste";
 updateSourceMode();
}
function updateSourceMode(){
 const value=$("quiz-lecture").value;
 $("quiz-paste-group").classList.toggle("hidden",value!=="paste");
 $("quiz-pdf-group").classList.toggle("hidden",value!=="pdf");
}
$("quiz-lecture").addEventListener("change",()=>{if(quizWorker)stopPdfQuiz();updateSourceMode();clearQuiz();});
const pdfInput=$("quiz-pdf-file"),pdfInfo=$("quiz-pdf-info"),buildButton=$("quiz-build"),askPdf=$("quiz-pdf-ask");
function publishPdf(source){
 askPdf.disabled=!source;
 document.dispatchEvent(new CustomEvent("notewave:pdf-source",{detail:{source}}));
}
askPdf.addEventListener("click",()=>{if(!pdfLecture)return;document.dispatchEvent(new CustomEvent("notewave:brain-source",{detail:{text:pdfLecture.text,title:pdfLecture.title,kind:"PDF"}}));$("nav-brain").click();});
function resetPdf(){
 if(quizWorker)stopPdfQuiz();
 pdfReadToken++;pdfLecture=null;pdfReading=false;publishPdf(null);
 pdfInput.value="";pdfInfo.textContent="Your PDF stays in this browser for quizzes and Digital Brain.";
 buildButton.disabled=false;
}
$("quiz-pdf-clear").addEventListener("click",()=>{
 resetPdf();clearQuiz();notify("PDF cleared. Choose a new lecture PDF to continue.");
});
pdfInput.addEventListener("change",async()=>{
 if(quizWorker)stopPdfQuiz();
 const file=pdfInput.files?.[0],token=++pdfReadToken;
 pdfLecture=null;publishPdf(null);clearQuiz();
 if(!file){resetPdf();return;}
 try{validateLecturePdf(file);}
 catch(error){pdfReading=false;buildButton.disabled=false;pdfInfo.textContent=error.message;notify(error.message);pdfInput.value="";return;}
 pdfReading=true;buildButton.disabled=true;
 pdfInfo.textContent="Opening "+file.name+"…";notify("Reading PDF locally. No upload is performed.");
 try{
  const result=await extractLecturePdf(file,{onProgress:progress=>{
   if(token!==pdfReadToken)return;
   pdfInfo.textContent="Reading page "+progress.page+" / "+progress.total+" · "+progress.characters.toLocaleString()+" characters";
  }});
  if(token!==pdfReadToken)return;
  pdfLecture=result;publishPdf(result);
  pdfInfo.textContent="✓ "+result.title+" · "+result.pageCount+" page"+(result.pageCount===1?"":"s")+" · "+result.characters.toLocaleString()+" characters extracted locally";
  notify("Lecture PDF ready! Generate questions or add this PDF to Digital Brain.");
 }catch(error){
  if(token===pdfReadToken){
   pdfLecture=null;
   pdfInfo.textContent=error.message||"This PDF couldn't be read.";
   notify(pdfInfo.textContent);
  }
 }finally{
  if(token===pdfReadToken){pdfReading=false;buildButton.disabled=false;}
 }
});
function lecture(){
 const value=$("quiz-lecture").value;
 if(value==="paste"){
  return {text:$("quiz-lecture-text").value.trim(),title:"Pasted lecture",language:"en",pages:[]};
 }
 if(value==="pdf"){
  return {text:pdfLecture?.text||"",title:pdfLecture?.title||"Lecture PDF",language:"en",pages:pdfLecture?.pages||[]};
 }
 if(value==="current"&&current?.transcript){
  return {text:current.transcript,title:current.title,language:current.outputLanguage||"en"};
 }
 if(value.startsWith("saved:")){
  const selected=libraryRows.find(x=>String(x.id)===value.slice(6));
  if(selected?.notes?.transcript){
   return {text:selected.notes.transcript,title:selected.notes.title||selected.source,language:selected.language||"en"};
  }
 }
 return {text:"",title:"",language:"en"};
}
let videoLookup=null;
function cancelVideoLookup(){videoLookup?.abort();videoLookup=null;}
function clearQuiz(){
 cancelVideoLookup();
 quiz=[];answers={};quizNotes=null;quizSource=null;
 $("quiz-hub-questions").replaceChildren();
 $("quiz-hub-results").replaceChildren();
 $("quiz-hub-results").classList.add("hidden");
 $("quiz-submit").classList.add("hidden");
 $("quiz-retry").classList.add("hidden");
}
$("quiz-form").addEventListener("submit",event=>{
 event.preventDefault();if(quizWorker)return;clearQuiz();
 if(pdfReading){notify("The PDF is still being read. Wait until the pages are ready.");return;}
 if($("quiz-lecture").value==="pdf"&&!pdfLecture){notify("Choose a searchable PDF and wait for the lecture text to be extracted.");return;}
 const chosen=lecture();
 if(chosen.text.length<($("quiz-lecture").value==="pdf"?30:80)){notify("Choose a lecture with at least a short paragraph of information. A topic name alone is not a reliable source for a quiz.");return;}
 sourceTitle=chosen.title;quizLanguage=chosen.language;quizPages=chosen.pages||[];
 const focus=$("quiz-topic").value.trim();
 if(chosen.pages?.length){generatePdfQuiz(chosen,focus,Number($("quiz-count").value));return;}
 let attempt;
 try{attempt=buildLectureQuiz(chosen.text,{topic:focus,count:Number($("quiz-count").value),pages:chosen.pages||[]});}
 catch(error){notify("Quiz generation failed: "+(error.message||"Try another lecture."));return;}
 if(attempt.error){notify(attempt.error);return;}
 quiz=attempt.questions;quizNotes=attempt.notes;quizSource=chosen;
 renderQuiz();
 notify("Ready: "+quiz.length+" concept-based questions from "+sourceTitle+". "+(quiz.length<Number($("quiz-count").value)?"Fewer questions were generated to avoid unsupported options. ":"")+"Submit answers to review missed concepts.");
});
function generatePdfQuiz(chosen,focus,count){
 let plan;try{plan=planPdfBatches(chosen.pages,count,focus);}catch(e){notify(e.message);return;}
 const id=++quizGeneration;
 try{
  quizWorker=new Worker("./pdf-ai-quiz-worker.js",{type:"module"});const worker=quizWorker;
  $("quiz-build").disabled=true;$("quiz-ai-cancel").classList.remove("hidden");$("quiz-form").setAttribute("aria-busy","true");
  notify("Preparing local AI. First use requires a large model download (hundreds of MB on CPU; larger on GPU).");
  const fail=reason=>{if(id!==quizGeneration)return;stopPdfQuiz("Could not generate a reliable PDF quiz: "+reason+" Try a shorter PDF or a device with more memory. No template questions were substituted.");};
  quizTimer=setTimeout(()=>fail("The local model timed out."),900000);
  worker.onerror=()=>fail("The local AI could not initialize.");
  worker.onmessage=({data})=>{
   if(id!==quizGeneration||data?.requestId!==id)return;
   if(data.type==="progress")notify("Downloading local model · "+String(data.file||"")+" · "+data.progress+"%");
   else if(data.type==="stage")notify(String(data.message));
   else if(data.type==="error")fail(String(data.message));
   else if(data.type==="result"){
    // Revalidate worker output before exposing it, including source-page identity.
    const accepted=[];
    for(const candidate of data.questions||[]){
     const batch=plan.batches.find(b=>b.page===candidate.page&&b.text.includes(candidate.evidence));if(!batch)continue;
     const raw={question:candidate.question,options:candidate.choices,correctIndex:candidate.choices?.indexOf(candidate.answer),topic:candidate.topic,evidence:candidate.evidence,explanation:candidate.explanation};
     accepted.push(...validatePdfQuestions([raw],batch,accepted,1));if(accepted.length>=plan.target)break;
    }
    if(!accepted.length){fail("No model questions passed source and duplicate validation.");return;}
    stopPdfQuiz("");quiz=accepted;quizSource=chosen;quizNotes=null;renderQuiz();
    notify("Generated "+quiz.length+" unique AI-written questions from "+plan.batches.length+" of "+plan.total+" PDF passages. "+(quiz.length<plan.target?"Some questions were rejected or could not be generated. ":"")+"Review source evidence after submission.");
   }
  };
  worker.postMessage({type:"generate",requestId:id,plan,focus});
 }catch(e){stopPdfQuiz("Could not start PDF AI: "+e.message);}
}
function renderQuiz(){
 answers={};$("quiz-hub-questions").replaceChildren();
 quiz.forEach((q,index)=>{
  const card=create("fieldset","quiz-hub-question");
  const legend=create("legend","",String(index+1)+". "+q.question);
  card.append(legend);
  q.choices.forEach((choice,optionIndex)=>{
   const label=create("label","quiz-hub-option");
   const input=create("input");input.type="radio";input.name="lecture-q-"+index;
   input.value=choice;input.checked=answers[q.id]===choice;
   input.addEventListener("change",()=>{answers[q.id]=choice;notify(Object.keys(answers).length+" / "+quiz.length+" answered");});
   const text=create("span","",""+String.fromCharCode(65+optionIndex)+". "+choice);
   label.append(input,text);card.append(label);
  });
  $("quiz-hub-questions").append(card);
 });
 $("quiz-submit").classList.remove("hidden");$("quiz-retry").classList.remove("hidden");
}
$("quiz-retry").addEventListener("click",()=>{
 if(!quiz.length)return;
 cancelVideoLookup();
 $("quiz-hub-results").classList.add("hidden");
 $("quiz-hub-results").replaceChildren();
 renderQuiz();
 notify("Try again. Review weak topics after submitting your answers.");
});
$("quiz-submit").addEventListener("click",()=>{
 if(!quiz.length)return;
 cancelVideoLookup();
 const grade=diagnoseQuiz(quiz,answers),holder=$("quiz-hub-results");
 document.dispatchEvent(new CustomEvent("notewave:brain-quiz",{detail:{source:quizSource,questions:quiz,answers:{...answers}}}));
 holder.replaceChildren();
 holder.classList.remove("hidden");
 holder.append(create("h3","","Your learning report — "+grade.correct+" / "+grade.total+" ("+grade.score+"%)"));
 const wrongCount=grade.results.filter(r=>!r.correct&&r.selected!=null).length,skippedCount=grade.results.filter(r=>r.selected==null).length;
 holder.append(create("p","muted",wrongCount+" incorrect · "+skippedCount+" unanswered. PDF recommendations use the source section heading when identifiable; otherwise the tested concept. This is a practice result, not a formal assessment."));
 const missedTopics=grade.reviewTopics.filter(t=>t.wrong>0),topics=missedTopics;
 if(topics.length){
  const panel=create("section","quiz-topic-priorities");panel.setAttribute("aria-label","Priority study topics");
  panel.append(create("h4","quiz-topic-heading",wrongCount?"Top topics to improve":"Topics to practise"),create("p","muted","Only headings or concepts with incorrect answers are listed. Questions under the same heading share video recommendations."));
  const videoSlots=[];
  topics.forEach((topic,index)=>{
   const card=create("article","quiz-topic-card");card.append(create("small","quiz-topic-rank",index===0&&topic.wrong?"TOP PRIORITY":(topic.wrong?"PRIORITY "+(index+1):"NOT YET ASSESSED")));
   card.append(create("h5","",topic.topic),create("p","",topic.wrong+" incorrect · "+topic.skipped+" unanswered · "+topic.correct+" correct out of "+topic.total));
   if(topic.evidence.length){const source=create("details","quiz-topic-evidence");source.append(create("summary","","Lecture evidence"));for(const excerpt of topic.evidence.slice(0,3))source.append(create("blockquote","",excerpt));card.append(source);}
   const slot=create("div","quiz-video-results");slot.append(create("p","muted","Video lookup not connected."));videoSlots.push({topic:topic.topic,slot});card.append(slot);panel.append(card);
   const search=create("a","quiz-heading-search","Find lessons on YouTube");search.href="https://www.youtube.com/results?search_query="+encodeURIComponent(topic.topic+" tutorial explanation"+(quizLanguage==="en"?"":" "+(LANGUAGE_LABELS[quizLanguage]||"")));search.target="_blank";search.rel="noopener noreferrer";card.append(search);
  });
  const connect=create("section","quiz-video-connect"),label=create("label","","YouTube Data API key (restricted to this website)"),key=create("input");key.type="password";key.id="quiz-youtube-key";key.autocomplete="off";key.setAttribute("aria-label","YouTube Data API key");label.append(key);const button=create("button","soft-button","Find matching videos");button.type="button";button.id="quiz-youtube-find";const info=create("p","muted","Only weak-topic names are sent to YouTube when you choose Find matching videos. The key is not saved; PDF text and answers stay local.");const setup=create("a","","YouTube API setup guide");setup.href="https://developers.google.com/youtube/v3/getting-started";setup.target="_blank";setup.rel="noopener noreferrer";connect.append(label,button,info,setup);panel.prepend(connect);
  button.onclick=async()=>{const apiKey=key.value.trim();if(!apiKey){info.textContent="Enter a restricted YouTube Data API key first.";return;}cancelVideoLookup();const controller=new AbortController();videoLookup=controller;button.disabled=true;key.value="";const timer=setTimeout(()=>controller.abort(),30000);try{for(const {topic,slot} of videoSlots){if(controller.signal.aborted)break;slot.replaceChildren(create("p","muted","Finding relevant video lessons…"));try{const matches=await findTopicVideos(topic,apiKey,quizLanguage,{signal:controller.signal});if(controller.signal.aborted)break;slot.replaceChildren();if(!matches.length)slot.append(create("p","muted","No sufficiently matching video was found."));for(const video of matches){const link=create("a","quiz-video-link","▶ "+video.title);link.href=video.url;link.target="_blank";link.rel="noopener noreferrer";slot.append(link,create("p","muted",video.channel));}}catch(e){if(controller.signal.aborted)break;slot.replaceChildren(create("p","muted",e.message));}}}finally{clearTimeout(timer);if(videoLookup===controller){videoLookup=null;button.disabled=false;info.textContent=controller.signal.aborted?"Lookup stopped or timed out. Enter your key to retry.":"Lookup complete. Results are matched using titles and descriptions, not watched or independently fact-checked.";}}};
  const brain=create("button","soft-button","Review in Digital Brain");brain.type="button";brain.addEventListener("click",()=>$("nav-brain").click());panel.append(brain);holder.append(panel);
 }else holder.append(create("p","quiz-hub-success",skippedCount?"No incorrect answers among the questions you answered. Answer the skipped questions to assess those concepts.":"Great work! You answered all these questions correctly. Try another lecture to test broader understanding."));
 const details=create("details","quiz-question-review");details.append(create("summary","","Review individual answers ("+grade.total+")"));holder.append(details);
 for(const question of quiz){
  const result=grade.results.find(x=>x.id===question.id),item=create("article","quiz-hub-review "+(result.correct?"review-correct":"review-weak"));
  item.append(create("strong","",result.correct?"✓ Correct: "+question.answer:result.selected==null?"Unanswered: "+question.answer:"Incorrect: "+question.answer));
  item.append(create("p","","Correct answer: "+question.answer+". Your answer: "+(result.selected||"Not answered")+"."));
  item.append(create("blockquote","",question.evidence));
  if(quizPages.length){const page=question.page||pageForEvidence(quizPages,question.evidence);item.append(create("small","quiz-pdf-citation",page?"📄 "+sourceTitle+" · Page "+page:"📄 Extracted from "+sourceTitle));}
  if(!result.correct)item.append(create("p","quiz-hub-explain",question.explanation||("Review the cited lecture passage about "+question.reviewTopic+". The correct answer follows from that source description.")));
  details.append(item);
 }
 $("quiz-submit").classList.add("hidden");
 notify("Quiz completed. Review your priority topics and find topic-based video lessons.");
 holder.scrollIntoView({block:"start",behavior:"smooth"});
});
refreshLectures();
