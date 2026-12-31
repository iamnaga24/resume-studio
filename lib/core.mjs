import {createHmac,timingSafeEqual} from "node:crypto";
export const PACKS = Object.freeze([
  {id:"starter",name:"Starter",amount:19900,credits:8,days:30},
  {id:"core",name:"Core",amount:29900,credits:20,days:30},
  {id:"intensive",name:"Intensive",amount:54900,credits:50,days:60}
]);
export const SECTIONS=["Education","Projects","Skills","Experience","Certifications","Achievements","Other"];
export function verifySignature(secret,raw,signature){
  if(typeof signature!=="string"||!/^[a-f0-9]{64}$/i.test(signature)||!secret)return false;
  const expected=createHmac("sha256",secret).update(raw).digest();
  return timingSafeEqual(expected,Buffer.from(signature,"hex"));
}
export function evidenceLines(profile){
  let result=[];
  for(const section of SECTIONS){
    const lines=(profile.sections?.[section]||"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    for(const text of lines)result.push({id:String(result.length+1),section,text});
  }
  return result.slice(0,100);
}
// AI controls selection/order only. All displayed claims originate in the student's own input.
export function assembleResume(profile,ids){
  const lines=evidenceLines(profile);
  const index=new Map(lines.map(x=>[x.id,x]));
  if(!Array.isArray(ids)||ids.length<1||ids.length>100||ids.some(id=>typeof id!=="string"||!index.has(id))) throw new Error("Invalid evidence selection");
  const selected=[...new Set(ids)].map(id=>index.get(id));
  const missingEducation=lines.filter(x=>x.section==="Education"&&!selected.includes(x));
  const result=[...selected,...missingEducation];
  const sections={};
  for (const line of result)(sections[line.section]??=[]).push(line.text);
  return {name:profile.name,email:profile.email,phone:profile.phone,location:profile.location,sections};
}
export function sameOrigin(origin,expected){
  try{return new URL(origin).origin===new URL(expected).origin;}catch{return false;}
}
export function estimatePaise(input,output,inputRate,outputRate){
  if([input,output,inputRate,outputRate].some(n=>!Number.isFinite(n)||n<0))throw new Error("Invalid token cost");
  return Math.ceil((input*inputRate+output*outputRate)/1_000_000);
}
