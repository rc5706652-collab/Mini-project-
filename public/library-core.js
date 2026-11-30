// Profile names provide UI-level separation, not encryption or server authorization.
import {normalizeUsername,readProfile} from "./account-core.js";
export const LEGACY_HISTORY="notewave-history-v1",LEGACY_DB="notewave-knowledge-v1";
export function libraryKeys(name){const n=normalizeUsername(name);return {history:"notewave-history-v2:"+n,db:"notewave-knowledge-v2:"+n};}
export function currentLibraryKeys(){const profile=readProfile();return profile?libraryKeys(profile.name):null;}
export function validSessions(rows){return Array.isArray(rows)?rows.filter(x=>typeof x?.id==="string"&&typeof x?.notes?.transcript==="string"&&x.notes.transcript.trim()):[];}
export function readHistory(storage,key){try{return key?validSessions(JSON.parse(storage.getItem(key)||"[]")):[];}catch{return [];}}
export function profileHistory(){try{return readHistory(localStorage,currentLibraryKeys()?.history);}catch{return [];}}
export function mergeSessions(...groups){const rows=new Map();for(const group of groups)for(const row of validSessions(group)){if(!rows.has(row.id))rows.set(row.id,row);}return [...rows.values()].sort((a,b)=>String(b.created||"").localeCompare(String(a.created||"")));}
