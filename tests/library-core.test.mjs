import test from "node:test";import assert from "node:assert/strict";import {libraryKeys,validSessions,readHistory,mergeSessions} from "../public/library-core.js";
const row=(id,text,created="2026-01-01")=>({id,notes:{transcript:text},created});
test("profile library keys isolate profiles and normalize names",()=>{assert.notDeepEqual(libraryKeys("student-a"),libraryKeys("student-b"));assert.deepEqual(libraryKeys("Student-A"),libraryKeys("student-a"));assert.throws(()=>libraryKeys("../unsafe"));});
test("invalid saved rows and corrupt history are ignored",()=>{assert.deepEqual(validSessions({}),[]);assert.deepEqual(validSessions([null,{id:"bad",notes:{transcript:{}}},row("x"," ")]),[]);assert.deepEqual(readHistory({getItem:()=>"{"},"x"),[]);});
test("archives merge without duplicates or replacing existing records",()=>{assert.deepEqual(mergeSessions([row("x","original")],[row("x","duplicate"),row("y","new","2026-02-01")]).map(r=>r.notes.transcript),["new","original"]);});
