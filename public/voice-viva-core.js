import {buildLectureQuiz} from "./lecture-quiz-core.js";
export function buildViva(text,{topic="",count=5}={}){
 const q=buildLectureQuiz(String(text||""),{topic,count});if(q.error)return q;
 return {...q,questions:q.questions.map(({choices,...item})=>({...item,spoken:"Fill in the missing term. "+item.question.replace(/_{2,}/g," blank ")}))};
}
// Strict key-term recall, not semantic grading. Never infer correctness from a
// substring, a negated answer, or an unverified ASR transcript.
export function normalizeRecall(value){return String(value??"").normalize("NFKC").toLowerCase().trim().replace(/^[\s\p{P}]+|[\s\p{P}]+$/gu,"").replace(/\s+/g," ");}
export function assessRecall(question,answer){
 const raw=String(answer??"").trim(),actual=normalizeRecall(raw),expected=normalizeRecall(question.answer);
 if(!actual)return {status:"skipped",correct:false,answer:raw};
 if(actual===expected)return {status:"matched",correct:true,answer:raw};
 const prefix=actual.replace(/^(?:the answer is|my answer is|it is)\s+/,"").replace(/^(?:a|an|the)\s+/,"");
 if(prefix===expected)return {status:"matched",correct:true,answer:raw};
 return {status:"review",correct:false,answer:raw};
}
export function vivaReport(questions,results){
 const rows=questions.map(q=>({...q,...(results[q.id]||{status:"skipped",correct:false,answer:""}),expected:q.answer}));
 const answered=rows.filter(r=>r.status!=="skipped"),matched=answered.filter(r=>r.correct).length;
 return {rows,matched,answered:answered.length,skipped:rows.length-answered.length,review:rows.filter(r=>!r.correct),accuracy:answered.length?Math.round(100*matched/answered.length):null};
}
