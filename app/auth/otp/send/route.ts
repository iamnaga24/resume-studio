import {sessionClient} from "@/lib/supabase";
import {origin,input,json,fail,ApiError} from "@/lib/http";
import {normalizeIndianMobile} from "@/lib/student.mjs";
export async function POST(req:Request){
 try{origin(req);if(process.env.PHONE_OTP_ENABLED!=="true")throw new ApiError(503,"Mobile sign-in is not configured yet.");
 const b=await input(req,10000),phone=normalizeIndianMobile(b.phone);
 if(!phone)throw new ApiError(400,"Enter a valid 10-digit Indian mobile number.");
 const captcha=typeof b.captchaToken==="string"&&b.captchaToken.length<=4096?b.captchaToken:undefined;
 if(!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY||!captcha)throw new ApiError(400,"Complete the anti-bot check before requesting a code.");
 const c=await sessionClient();
 const {error}=await c.auth.signInWithOtp({phone,options:{channel:"sms",shouldCreateUser:true,captchaToken:captcha}});
 if(error)throw new ApiError(429,"Unable to send a code. Wait a moment and try again.");
 return json({ok:true});
 }catch(e){return fail(e);}
}
