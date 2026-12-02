// Official YouTube Data API only; never synthesize a video ID.
const words=s=>String(s||"").normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
const stem=s=>s.replace(/ies$/,"y").replace(/(?<!s)s$/,"");
const stop=new Set(["a","an","the","and","of","for","in","to","with","on"]);
const terms=s=>[...new Set(words(s).filter(w=>!stop.has(w)).map(stem))];
export function rankTopicVideos(topic,items){
 const target=terms(topic);if(!target.length)return [];
 const seen=new Set(),matches=[];
 for(const item of items||[]){
  const id=item?.id?.videoId,title=item?.snippet?.title,description=item?.snippet?.description||"",channel=item?.snippet?.channelTitle||"";
  if(typeof id!=="string"||!/^[A-Za-z0-9_-]{11}$/.test(id)||typeof title!=="string"||!title.trim()||seen.has(id))continue;
  const titleTerms=new Set(terms(title)),allTerms=new Set(terms(title+" "+description));
  if(!target.every(t=>allTerms.has(t))||!target.some(t=>titleTerms.has(t)))continue;
  seen.add(id);matches.push({id,title,channel,url:"https://www.youtube.com/watch?v="+id,score:target.filter(t=>titleTerms.has(t)).length});
 }
 return matches.sort((a,b)=>b.score-a.score).slice(0,2);
}
export async function findTopicVideos(topic,key,language="en",{fetcher=fetch,signal}={}){
 if(!String(key||"").trim())throw Error("A YouTube Data API key is required.");
 const params=new URLSearchParams({part:"snippet",type:"video",q:String(topic).slice(0,90)+" tutorial explanation",maxResults:"10",relevanceLanguage:language==="en"?"en":language,safeSearch:"strict",videoEmbeddable:"true",key:String(key).trim()});
 const response=await fetcher("https://www.googleapis.com/youtube/v3/search?"+params,{signal,cache:"no-store",referrerPolicy:"strict-origin-when-cross-origin"});
 if(!response.ok)throw Error(response.status===403?"YouTube API key, access or quota rejected.":response.status===400?"YouTube rejected the API request.":"YouTube video lookup unavailable.");
 const data=await response.json();return rankTopicVideos(topic,data.items);
}
