import "server-only";
import {env} from "./supabase";
export async function razor(path:string,body?:unknown){
 const response=await fetch("https://api.razorpay.com/v1/"+path,{method:body?"POST":"GET",headers:{authorization:"Basic "+Buffer.from(env("RAZORPAY_KEY_ID")+":"+env("RAZORPAY_KEY_SECRET")).toString("base64"),"content-type":"application/json"},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000),cache:"no-store"});
 if(!response.ok)throw new Error("Payment service unavailable");return response.json();
}
