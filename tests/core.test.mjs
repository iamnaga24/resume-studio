import test from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {assembleResume,evidenceLines,verifySignature,sameOrigin,estimatePaise,PACKS} from "../lib/core.mjs";
const p={name:"Student",email:"student@example.test",phone:"",location:"Mysuru",sections:{Education:"B.Com 2026",Experience:"Internship at ABC",Skills:"Excel\nTally",Projects:"Budget analysis"}};
test("only supplied evidence can appear in tailored resume",()=>{
 const r=assembleResume(p,["3","2","3"]);const known=new Set(evidenceLines(p).map(x=>x.text));assert.ok(Object.values(r.sections).flat().every(x=>known.has(x)));assert.ok(r.sections.Education.includes("B.Com 2026"));assert.equal(Object.values(r.sections).flat().length,3);
});
test("reject model-invented ID, text, malformed result and empty result",()=>{for(const ids of [["CEO at Google"],["999"],[],{ids:["1"]},[1]])assert.throws(()=>assembleResume(p,ids));});
test("HMAC verifies exact raw payload; tampering fails",()=>{const raw='{"id":"pay_abc"}',secret="test-secret",sig=createHmac("sha256",secret).update(raw).digest("hex");assert.equal(verifySignature(secret,raw,sig),true);assert.equal(verifySignature(secret,raw+" ",sig),false);assert.equal(verifySignature(secret,raw,"x"),false);assert.equal(verifySignature(secret,raw,null),false);});
test("reject cross-origin and missing origin",()=>{assert.ok(sameOrigin("https://test.example","https://test.example"));assert.ok(!sameOrigin("https://test.example.evil","https://test.example"));assert.ok(!sameOrigin(null,"https://test.example"));});
test("token costs round upward in integer paise",()=>{assert.equal(estimatePaise(4000,1800,9200,46000),120);assert.throws(()=>estimatePaise(-1,1,9200,46000));});
test("seed pricing denominated in integer paise, no unlimited credits",()=>{assert.deepEqual(PACKS.map(p=>[p.amount,p.credits,p.days]),[[19900,8,30],[29900,20,30],[54900,50,60]]);});
test("evidence list capped and safe with absent sections",()=>{assert.equal(evidenceLines({...p,sections:{Skills:Array(110).fill("Excel").join("\n")}}).length,100);assert.deepEqual(evidenceLines({...p,sections:{}}),[]);});
