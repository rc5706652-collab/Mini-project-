import {gradeQuiz} from "./quiz.js";
import {makeConceptMCQs} from "./concept-mcq.js";
import {createNotes,splitSentences,tokenize} from "./notes.js";
import {rankReviewTopics} from "./quiz-topics.js";
export function focusLecture(transcript,topic=""){
 const source=String(transcript||"").trim(),needle=tokenize(topic).slice(0,8);
 if(!needle.length)return source;
 const sentences=splitSentences(source);
 return sentences.filter(s=>{
  const terms=new Set(tokenize(s));return needle.some(t=>terms.has(t));
 }).join(" ");
}
export function buildLectureQuiz(transcript,{topic="",count=6,pages=[]}={}){
 const scoped=focusLecture(transcript,topic);
 if(!scoped)return {error:"No passage matched the selected topic. Try a topic mentioned in the lecture.",notes:null,questions:[]};
 const notes=createNotes(scoped),target=Math.max(3,Math.min(12,Number(count)||6));
 const questions=makeConceptMCQs(transcript,{focus:topic,count:target,pages});
 if(!questions.length)return {error:"Not enough distinct, readable concept descriptions for reliable four-option questions. Choose a longer text-based lecture or remove the topic filter. No random questions were generated.",notes,questions:[]};
 return {error:null,notes,questions};
}
export function diagnoseQuiz(questions,answers){
 const graded=gradeQuiz(questions,answers);
 const weak=graded.results.filter(x=>!x.correct).map(x=>{
  const q=questions.find(p=>p.id===x.id);
  return {id:q.id,topic:q.topic||q.answer,question:q.question,evidence:q.evidence,expected:q.answer,selected:x.selected};
 });
 const mastered=graded.results.filter(x=>x.correct).map(x=>questions.find(q=>q.id===x.id).topic);
 return {...graded,weak,mastered,reviewTopics:rankReviewTopics(questions,graded.results),score:graded.total?Math.round(graded.correct/graded.total*100):0};
}
export function lessonSearchUrl(topic,context="",lang="en"){
 const query=[String(topic).slice(0,75),String(context).slice(0,65),"tutorial explanation",lang==="hi"?"Hindi":lang==="kn"?"Kannada":lang==="te"?"Telugu":lang==="ta"?"Tamil":""].filter(Boolean).join(" ");
 return "https://www.youtube.com/results?search_query="+encodeURIComponent(query);
}
