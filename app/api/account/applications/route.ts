import {z} from "zod";
import {account} from "@/lib/account";
import {origin,input,json,fail,check} from "@/lib/http";
import {applicationSchema} from "@/lib/validation";
export async function POST(req:Request){try{origin(req);const a=await account();const b=await input(req);const id=b.id?z.uuid().parse(b.id):null;const {company,role,status,followup,notes}=applicationSchema.parse(b.application);const row={company,role,status,followup,notes,reminder_sent_at:null};const r=id?await a.client.from("applications").update(row).eq("id",id).eq("user_id",a.id):await a.client.from("applications").insert({...row,user_id:a.id});check(r.error);return json({ok:true});}catch(e){return fail(e);}}
export async function DELETE(req:Request){try{origin(req);const a=await account();const {id}=z.object({id:z.uuid()}).parse(await input(req));const r=await a.client.from("applications").delete().eq("id",id).eq("user_id",a.id);check(r.error);return json({ok:true});}catch(e){return fail(e);}}
