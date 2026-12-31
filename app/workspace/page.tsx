import {account} from "@/lib/account";
import Brand from "@/components/Brand";
import Workspace from "@/components/Workspace";
import PhoneLogin from "@/components/PhoneLogin";
import Link from "next/link";
export const dynamic="force-dynamic";
export default async function WorkspacePage({searchParams}:{searchParams:Promise<{signin?:string}>}){
 const configured=!!(process.env.NEXT_PUBLIC_SUPABASE_URL&&process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
 const params=await searchParams;let a=null;
 if(configured){try{a=await account();}catch{/* no active verified student session */}}
 const google=process.env.GOOGLE_LINK_ENABLED==="true";
 if(!a)return <main className="authshell"><Brand/><div className="panel"><h1>Welcome to your workspace.</h1>{params.signin==="phone-required"&&<div className="notice">Start with your mobile number. Google works only after it is linked to your student account.</div>}<PhoneLogin enabled={configured&&process.env.PHONE_OTP_ENABLED==="true"} siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY??""} google={configured&&google}/><Link href="/">Back to home</Link></div></main>;
 return <Workspace email={a.user.email??""} phone={a.phone} googleLink={google&&!a.user.identities?.some(i=>i.provider==="google")}/>;
}
