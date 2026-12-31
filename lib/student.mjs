// Pure validation helpers shared by server and dependency-free tests.
export function normalizeIndianMobile(input){
 if(typeof input!=="string")return null;
 const clean=input.trim().replace(/[\s()-]/g,"");
 if(/^[6-9][0-9]{9}$/.test(clean))return "+91"+clean;
 if(/^\+?91[6-9][0-9]{9}$/.test(clean))return "+"+clean.replace(/^\+/,"");
 return null;
}
export function verifiedMobile(user){
 if(!user?.phone_confirmed_at)return null;
 return normalizeIndianMobile(user.phone);
}
export function studentSessionMatches(record,phone,session){
 return !!record&&!!phone&&!!session&&record.phone_e164===phone&&record.active_session_id===session;
}
export function sameMasterProfile(a,b){
 if(!a||!b)return false;
 const keys=["name","email","phone","location"];
 if(keys.some(k=>a[k]!==b[k]))return false;
 const sections=Object.keys({...a.sections,...b.sections});
 return sections.every(k=>(a.sections?.[k]||"")===(b.sections?.[k]||""));
}
export function exportFromGeneration(generated,master,selection){
 if(!generated||!master||!selection||typeof selection!=="object"||Array.isArray(selection))throw new Error("Invalid selection");
 for(const k of ["name","email","phone","location"])if(generated[k]!==master[k])throw new Error("Identity mismatch");
 const sections={};
 for(const [section,items] of Object.entries(selection)){
  const source=generated.sections?.[section];
  const evidence=(master.sections?.[section]||"").split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
  if(!Array.isArray(source)||!Array.isArray(items)||items.length>100||items.some(v=>typeof v!=="string"||!source.includes(v)||!evidence.includes(v)))throw new Error("Invalid evidence");
  const distinct=[...new Set(items)];if(distinct.length)sections[section]=distinct;
 }
 const education=generated.sections?.Education||[];
 if(!education.length||education.some(line=>!sections.Education?.includes(line)))throw new Error("Education must remain");
 return {name:master.name,email:master.email,phone:master.phone,location:master.location,sections};
}
export function maskMobile(phone){return phone?.length>=4?"•••• "+phone.slice(-4):"••••";}
export function hasEmbeddedContact(sections){
 const text=Object.values(sections||{}).join("\n");
 return /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text)||/(?:^|[^0-9])(?:\+?91[\s-]?)?[6-9][0-9]{4}[\s-]?[0-9]{5}(?:$|[^0-9])/.test(text);
}
