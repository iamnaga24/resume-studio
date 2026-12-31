import {NextResponse} from "next/server";
import {verifiedIdentity,sessionClient,service,env} from "@/lib/supabase";
import {origin,fail,check} from "@/lib/http";
export async function POST(req:Request){try{origin(req);const a=await verifiedIdentity();if(a){const r=await service().from("student_accounts").update({active_session_id:null}).eq("user_id",a.user.id).eq("active_session_id",a.sessionId);check(r.error);}const c=await sessionClient();await c.auth.signOut({scope:"local"});return NextResponse.redirect(env("APP_ORIGIN"),303);}catch(e){return fail(e);}}
