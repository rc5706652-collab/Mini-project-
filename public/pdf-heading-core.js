// Resolve a recommendation heading from actual PDF text, never from invented labels.
const clean=s=>String(s||"").normalize("NFKC").replace(/\s+/gu," ").trim();
const generic=/^(?:chapter|unit|section|module|part|lesson)\s+[\dIVX]+$|^(?:introduction|overview|summary|conclusion|abstract|references|bibliography|contents|acknowledg(?:e)?ments?|certificate)$/i;
function heading(line){
 const s=clean(line);
 const numbered=s.match(/^\d+(?:\.\d+){1,4}\.?\s+(.+)$/),markdown=s.match(/^#{1,6}\s+(.+)$/),chapter=s.match(/^(?:chapter|unit|module|section|lesson)\s+[\dIVX]+\s*[:–—.-]\s*(.+)$/i);
 const candidate=clean(numbered?.[1]||markdown?.[1]||chapter?.[1]||"").replace(/[:;]$/,"");
 if(!candidate||candidate.length>140||candidate.split(" ").length>18||/[.!?]$/.test(candidate)||generic.test(candidate))return "";
 return candidate;
}
export function indexPdfHeadings(pages){
 let active="",pending=false;const result=new Map();
 for(const page of pages||[]){
  const marks=[];let offset=0;
  for(const raw of String(page.text||"").split("\n")){
   const line=clean(raw);
   let name=heading(line);
   if(pending&&line){if(!name&&line.length<=140&&line.split(" ").length<=18&&!/[.!?]$/.test(line)&&!generic.test(line))name=line;pending=false;}
   if(/^(?:chapter|unit|module|section|lesson)\s+[\dIVX]+$/i.test(line)){active="";pending=true;}
   if(name){active=name;marks.push({offset,name});}
   else if(!marks.length&&offset===0&&active)marks.push({offset:0,name:active});
   offset+=line.length+(line?1:0);
  }
  result.set(page.page,marks);
 }
 return result;
}
export function headingForEvidence(pageText,evidence,marks=[]){
 const source=clean(pageText),at=source.indexOf(clean(evidence));
 if(at<0)return "";
 return marks.filter(m=>m.offset<=at).at(-1)?.name||"";
}
