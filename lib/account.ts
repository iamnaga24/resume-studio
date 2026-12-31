import {verifiedIdentity,service} from "./supabase";
import {ApiError,check} from "./http";
import {verifiedMobile,studentSessionMatches} from "./student.mjs";
export async function account(){
 const a=await verifiedIdentity();if(!a)throw new ApiError(401,"Please sign in again.");
 const phone=verifiedMobile(a.user);if(!phone)throw new ApiError(403,"Sign in with your verified mobile number first.");
 const db=service();const student=await db.from("student_accounts").select("phone_e164,active_session_id,profile_locked_at").eq("user_id",a.user.id).maybeSingle();check(student.error);
 if(!studentSessionMatches(student.data,phone,a.sessionId))throw new ApiError(401,"This session is inactive. Sign in again with your mobile number.");
 const active=await a.client.rpc("active_student_session");check(active.error);if(!active.data)throw new ApiError(401,"Sign in again with your mobile number.");
 return {...a,db,id:a.user.id,phone,student:student.data!};
}
export async function provision(){const a=await account();const r=await a.db.rpc("ensure_trial",{p_user:a.id});check(r.error);return a;}
export async function activateCurrentSession(){
 const a=await verifiedIdentity();if(!a||!verifiedMobile(a.user))return false;
 const r=await service().rpc("activate_student_session",{p_user:a.user.id,p_session:a.sessionId});check(r.error);return r.data==="active";
}
