import {provision} from "@/lib/account";
import {json,fail,check} from "@/lib/http";
export const dynamic="force-dynamic";
export async function GET(){
 try{const a=await provision();const results=await Promise.all([
 a.client.from("profiles").select("data").eq("user_id",a.id).maybeSingle(),
 a.db.rpc("credit_balance",{p_user:a.id}),
 a.client.from("packs").select("id,name,amount_paise,credits,days").eq("active",true).order("amount_paise"),
 a.client.from("generations").select("id,resume,status,created_at").eq("status","complete").order("created_at",{ascending:false}).limit(30),
 a.client.from("applications").select("*").order("created_at",{ascending:false}).limit(100),
 a.client.from("payments").select("order_id,status,amount_paise,created_at").order("created_at",{ascending:false}).limit(20),
 a.db.rpc("credit_summary",{p_user:a.id})
 ]);results.forEach(r=>check(r.error));
 return json({profile:results[0].data?.data??null,profileLocked:!!a.student.profile_locked_at,verifiedPhone:a.phone,balance:results[1].data,packs:results[2].data,generations:results[3].data,applications:results[4].data,payments:results[5].data,grants:results[6].data,email:a.user.email??""});}catch(e){return fail(e);}
}
