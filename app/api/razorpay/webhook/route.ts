import {env,service} from "@/lib/supabase";
import {verifySignature} from "@/lib/core.mjs";
import {json,fail,check,ApiError} from "@/lib/http";
import {razor} from "@/lib/razorpay";
import {createHash} from "node:crypto";
export const runtime="nodejs";
export async function POST(req:Request){
 try{
  const reader=req.body?.getReader();if(!reader)throw new ApiError(400,"Missing body");const chunks:Uint8Array[]=[];let size=0;
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>128000){await reader.cancel();throw new ApiError(413,"Body too large");}chunks.push(value);}
  const raw=Buffer.concat(chunks).toString("utf8");
  if(!verifySignature(env("RAZORPAY_WEBHOOK_SECRET"),raw,req.headers.get("x-razorpay-signature")))throw new ApiError(401,"Invalid signature");
  const event=JSON.parse(raw),id=req.headers.get("x-razorpay-event-id")||createHash("sha256").update(raw).digest("hex"),db=service();
  if(event.event==="payment.captured"){
   const payment=event.payload?.payment?.entity;if(payment?.status!=="captured"||!payment?.order_id||!payment?.id||!Number.isInteger(payment.amount))throw new ApiError(400,"Invalid event");
   const r=await db.rpc("capture_payment",{p_event:id,p_order:payment.order_id,p_payment:payment.id,p_amount:payment.amount,p_currency:payment.currency});check(r.error);
   if(!["captured","duplicate"].includes(r.data))throw new ApiError(409,"Order requires reconciliation");
  }else if(event.event==="refund.processed"){
   const refund=event.payload?.refund?.entity;
   if(!/^pay_[A-Za-z0-9]+$/.test(refund?.payment_id||""))throw new ApiError(400,"Invalid refund");
   const payment=await razor("payments/"+refund.payment_id);
   const r=await db.rpc("record_refund",{p_event:id,p_payment:refund.payment_id,p_full:payment.amount_refunded>=payment.amount});check(r.error);
   if(!["recorded","duplicate"].includes(r.data))throw new ApiError(409,"Refund requires reconciliation");
  }
  return json({ok:true});
 }catch(e){return fail(e);}
}
