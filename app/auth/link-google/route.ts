import {NextResponse} from "next/server";
import {account} from "@/lib/account";
import {env} from "@/lib/supabase";
import {origin,fail,ApiError} from "@/lib/http";
export async function POST(req:Request){
 try{origin(req);const a=await account();if(process.env.GOOGLE_LINK_ENABLED!=="true")throw new ApiError(503,"Google account linking is not configured.");
 const {data,error}=await a.client.auth.linkIdentity({provider:"google",options:{redirectTo:env("APP_ORIGIN")+"/auth/callback"}});
 if(error||!data.url)throw new ApiError(400,"Unable to link Google. It may already belong to another account.");
 return NextResponse.redirect(data.url,303);
 }catch(e){return fail(e);}
}
