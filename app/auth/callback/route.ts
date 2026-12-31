import {NextResponse} from "next/server";
import {sessionClient,env} from "@/lib/supabase";
import {activateCurrentSession} from "@/lib/account";
export async function GET(req:Request){
 const code=new URL(req.url).searchParams.get("code");
 if(code){
  const c=await sessionClient();const {error}=await c.auth.exchangeCodeForSession(code);
  if(!error){try{if(await activateCurrentSession())return NextResponse.redirect(env("APP_ORIGIN")+"/workspace");}catch{/* Fail closed */}await c.auth.signOut({scope:"local"});}
 }
 return NextResponse.redirect(env("APP_ORIGIN")+"/workspace?signin=phone-required");
}
