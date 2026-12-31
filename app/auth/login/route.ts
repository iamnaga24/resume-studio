import {NextResponse} from "next/server";
import {sessionClient,env} from "@/lib/supabase";
import {origin,fail} from "@/lib/http";
export async function POST(req:Request){
 try{origin(req);if(process.env.GOOGLE_LINK_ENABLED!=="true")return NextResponse.redirect(env("APP_ORIGIN")+"/workspace",303);const c=await sessionClient();const {data,error}=await c.auth.signInWithOAuth({provider:"google",options:{redirectTo:env("APP_ORIGIN")+"/auth/callback"}});
 if(error||!data.url)throw new Error("Could not sign in");return NextResponse.redirect(data.url,303);}catch(e){return fail(e);}
}
