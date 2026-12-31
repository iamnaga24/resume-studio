import {account} from "@/lib/account";
import {origin,input,json,fail,check,ApiError} from "@/lib/http";
import {hasEmbeddedContact} from "@/lib/student.mjs";
import {profileSchema} from "@/lib/validation";
export async function POST(req:Request){try{
 origin(req);const a=await account();const b=await input(req);
 if(b.confirmed!==true)throw new ApiError(400,"Review and confirm your permanent student profile first.");
 const data=profileSchema.parse({...b.profile,phone:a.phone});
 if(hasEmbeddedContact(data.sections))throw new ApiError(400,"Remove phone numbers and email addresses from evidence fields. Your verified mobile and resume email belong in the identity fields.");
 if(!data.sections.Education?.trim())throw new ApiError(400,"Enter your own degree, college and graduation year in Education.");
 const canonical={...data,sections:Object.fromEntries(Object.entries(data.sections).map(([k,v])=>[k,v.trim()]))};
 const r=await a.db.rpc("lock_student_profile",{p_user:a.id,p_session:a.sessionId,p_data:canonical});check(r.error);
 if(r.data==="locked")throw new ApiError(409,"Your one-student profile is locked. Contact support for a legitimate correction.");
 if(r.data==="legacy_review")throw new ApiError(409,"An existing profile needs support review before locking.");
 if(r.data==="inactive")throw new ApiError(401,"This session is inactive. Sign in again.");
 if(!["locked_now","unchanged"].includes(r.data))throw new ApiError(400,"Profile details are invalid.");
 return json({ok:true,profile:canonical,locked:true});
 }catch(e){return fail(e);}}
