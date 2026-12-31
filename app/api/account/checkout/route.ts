import {z} from "zod";
import {account} from "@/lib/account";
import {origin,input,json,fail,check,ApiError} from "@/lib/http";
import {razor} from "@/lib/razorpay";
import {env} from "@/lib/supabase";
import {verifySignature} from "@/lib/core.mjs";
import {randomUUID} from "node:crypto";
export const runtime="nodejs";
export async function POST(req:Request){
 try{origin(req);const a=await account();if(!a.student.profile_locked_at)throw new ApiError(409,"Confirm and lock your student profile before buying credits.");const {pack}=z.object({pack:z.string().max(40)}).strict().parse(await input(req));const p=await a.client.from("packs").select("*").eq("id",pack).eq("active",true).maybeSingle();check(p.error);if(!p.data)throw new ApiError(404,"Pack unavailable.");
 const recent=await a.db.from("payments").select("id",{count:"exact",head:true}).eq("user_id",a.id).gte("created_at",new Date(Date.now()-3600000).toISOString());check(recent.error);if((recent.count??0)>=8)throw new ApiError(429,"Too many checkout attempts.");
 const order=await razor("orders",{amount:p.data.amount_paise,currency:"INR",receipt:randomUUID(),partial_payment:false});
 if(order.amount!==p.data.amount_paise||order.currency!=="INR"||typeof order.id!=="string")throw new Error("Order mismatch");
 const saved=await a.db.from("payments").insert({user_id:a.id,order_id:order.id,pack_id:p.data.id,amount_paise:p.data.amount_paise,credits:p.data.credits,days:p.data.days});check(saved.error);
 return json({orderId:order.id,amount:order.amount,currency:"INR",key:env("RAZORPAY_KEY_ID"),name:p.data.name});
 }catch(e){return fail(e);}
}
export async function PUT(req:Request){
 try{origin(req);const a=await account();const b=z.object({razorpay_order_id:z.string().regex(/^order_[A-Za-z0-9]+$/),razorpay_payment_id:z.string().regex(/^pay_[A-Za-z0-9]+$/),razorpay_signature:z.string().length(64)}).parse(await input(req));
 const p=await a.client.from("payments").select("order_id").eq("order_id",b.razorpay_order_id).maybeSingle();check(p.error);if(!p.data)throw new ApiError(404,"Order not found.");
 if(!verifySignature(env("RAZORPAY_KEY_SECRET"),b.razorpay_order_id+"|"+b.razorpay_payment_id,b.razorpay_signature))throw new ApiError(400,"Payment signature invalid.");
 const payment=await razor("payments/"+b.razorpay_payment_id);
 if(payment.status!=="captured")return json({pending:true},202);
 if(payment.order_id!==b.razorpay_order_id||payment.id!==b.razorpay_payment_id)throw new ApiError(400,"Payment mismatch.");
 const r=await a.db.rpc("capture_payment",{p_event:"checkout:"+payment.id,p_order:payment.order_id,p_payment:payment.id,p_amount:payment.amount,p_currency:payment.currency});check(r.error);
 if(!["captured","duplicate"].includes(r.data))throw new ApiError(409,"Payment needs reconciliation.");return json({ok:true});
 }catch(e){return fail(e);}
}
