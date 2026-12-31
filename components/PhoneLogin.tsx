"use client";
import {useEffect,useRef,useState} from "react";
import Script from "next/script";
type Turnstile={render:(element:HTMLElement,options:Record<string,unknown>)=>string;reset:(id:string)=>void;remove:(id:string)=>void};
function getTurnstile(){return (window as unknown as {turnstile?:Turnstile}).turnstile;}
export default function PhoneLogin({siteKey,enabled,google}:{siteKey:string;enabled:boolean;google:boolean}){
 const [phone,setPhone]=useState(""),[code,setCode]=useState(""),[sent,setSent]=useState(false),[captcha,setCaptcha]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[until,setUntil]=useState(0),[now,setNow]=useState(Date.now());
 const widget=useRef<HTMLDivElement>(null),id=useRef<string|null>(null);
 const seconds=Math.max(0,Math.ceil((until-now)/1000));
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>{clearInterval(timer);if(id.current)getTurnstile()?.remove(id.current);};},[]);
 function renderCaptcha(){const t=getTurnstile();if(t&&widget.current&&id.current===null)id.current=t.render(widget.current,{sitekey:siteKey,callback:(token:string)=>setCaptcha(token),"expired-callback":()=>setCaptcha(""),"error-callback":()=>{setCaptcha("");setError("Anti-bot check failed. Refresh and try again.");},theme:"auto"});}
 async function send(){
  setBusy(true);setError("");
  try{const r=await fetch("/auth/otp/send",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({phone,captchaToken:captcha})});const b=await r.json();if(!r.ok)throw new Error(b.error);setSent(true);setUntil(Date.now()+60000);setCode("");}
  catch(e){setError(e instanceof Error?e.message:"Unable to send code.");}
  finally{setBusy(false);setCaptcha("");if(id.current)getTurnstile()?.reset(id.current);}
 }
 async function verify(){
  setBusy(true);setError("");
  try{const r=await fetch("/auth/otp/verify",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({phone,token:code})});const b=await r.json();if(!r.ok)throw new Error(b.error);location.replace("/workspace");}
  catch(e){setError(e instanceof Error?e.message:"Unable to verify code.");}finally{setBusy(false);}
 }
 return <><h2>Continue with mobile number</h2><p className="muted">One verified student per account. We'll send you a six-digit SMS code.</p>
 {!enabled||!siteKey?<div className="notice">Phone sign-in is awaiting SMS and anti-bot configuration.</div>:<><Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={renderCaptcha}/><form onSubmit={e=>{e.preventDefault();if(!sent)void send();else void verify();}}><label>Indian mobile number<span className="phone-input"><span className="country-code">+91</span><input type="tel" autoComplete="tel-national" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} value={phone} disabled={busy||sent} onChange={e=>setPhone(e.target.value.replace(/\D/g,"").slice(0,10))} placeholder="10-digit number" required/></span></label>
 <div ref={widget} className="captcha-box"/>
 {sent&&<label>Six-digit SMS code<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,"").slice(0,6))} placeholder="123456" required/></label>}
 {error&&<p className="notice danger" role="alert">{error}</p>}
 <button className="button primary block" disabled={busy||(!sent?(!captcha||!/^([6-9][0-9]{9})$/.test(phone)):code.length!==6)}>{busy?"Please wait…":sent?"Verify & sign in":"Send OTP"}</button></form>
 {sent&&<div className="inline otp-links"><button className="textbutton" disabled={busy||seconds>0||!captcha} onClick={()=>void send()}>{seconds>0?"Resend in "+seconds+"s":"Resend OTP"}</button><button className="textbutton" disabled={busy} onClick={()=>{setSent(false);setCode("");setError("");}}>Change number</button></div>}</>}
 {google&&<><hr/><form method="post" action="/auth/login"><button className="button outline block">Continue with linked Google account</button></form><small>Only for accounts already linked to a verified mobile number.</small></>}
 <p className="muted tiny">Never share your OTP. A new sign-in replaces the previous active session.</p></>;
}
