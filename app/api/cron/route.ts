import {env,service} from "@/lib/supabase";
import {json,fail,check,ApiError} from "@/lib/http";
import {timingSafeEqual} from "node:crypto";
export const runtime="nodejs";export const maxDuration=60;
function equal(a:string,b:string){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
export async function GET(req:Request){
 try{if(!equal(req.headers.get("authorization")||"","Bearer "+env("CRON_SECRET")))throw new ApiError(401,"Unauthorized");
  const db=service();const old=await db.from("generations").select("id,user_id").eq("status","reserved").lt("created_at",new Date(Date.now()-10*60*1000).toISOString()).limit(40);check(old.error);
  for(const g of old.data??[]){const r=await db.rpc("finish_generation",{p_id:g.id,p_user:g.user_id,p_ok:false,p_resume:null,p_model:"recovery",p_in:0,p_out:0,p_cost:0});check(r.error);}
  let sent=0;if(process.env.RESEND_API_KEY&&process.env.REMINDER_FROM){
   const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
   const due=await db.from("applications").select("id,user_id,company,role,followup").lte("followup",today).is("reminder_sent_at",null).in("status",["Saved","Applied","Interview"]).limit(10);check(due.error);
   for(const app of due.data??[]){
    try{const u=await db.auth.admin.getUserById(app.user_id);if(!u.data.user?.email)continue;
    const resp=await fetch("https://api.resend.com/emails",{method:"POST",headers:{authorization:"Bearer "+env("RESEND_API_KEY"),"content-type":"application/json","Idempotency-Key":app.id+"/"+app.followup},body:JSON.stringify({from:env("REMINDER_FROM"),to:u.data.user.email,subject:"Application follow-up reminder",text:"Reminder to follow up on your "+app.role+" application at "+app.company+". Visit your tracker to update it. "+env("APP_ORIGIN")+"/workspace"}),signal:AbortSignal.timeout(5000)});
    if(resp.ok){const r=await db.from("applications").update({reminder_sent_at:new Date().toISOString()}).eq("id",app.id).eq("followup",app.followup).is("reminder_sent_at",null);check(r.error);sent++;}
    }catch{console.error("Reminder delivery failed");}
   }
  }
 return json({recovered:old.data?.length??0,reminders:sent});
 }catch(e){return fail(e);}
}
