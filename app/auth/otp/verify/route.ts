import {sessionClient} from "@/lib/supabase";
import {activateCurrentSession} from "@/lib/account";
import {origin,input,json,fail,ApiError} from "@/lib/http";
import {normalizeIndianMobile,verifiedMobile} from "@/lib/student.mjs";
export async function POST(req:Request){
 try{origin(req);if(process.env.PHONE_OTP_ENABLED!=="true")throw new ApiError(503,"Mobile sign-in is not configured yet.");
 const b=await input(req,10000),phone=normalizeIndianMobile(b.phone);
 if(!phone||typeof b.token!=="string"||!/^\d{6}$/.test(b.token))throw new ApiError(400,"Enter the six-digit code.");
 const c=await sessionClient();const {data,error}=await c.auth.verifyOtp({phone,token:b.token,type:"sms"});
 if(error||!data.user||verifiedMobile(data.user)!==phone)throw new ApiError(401,"Invalid or expired code.");
 if(!await activateCurrentSession()){await c.auth.signOut({scope:"local"});throw new ApiError(403,"This mobile is linked to another account or needs support review.");}
 return json({ok:true});
 }catch(e){return fail(e);}
}
