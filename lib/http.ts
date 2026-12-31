import {NextResponse} from "next/server";
import {sameOrigin} from "./core.mjs";
import {env} from "./supabase";
export class ApiError extends Error { status:number;constructor(status:number,message:string){super(message);this.status=status;} }
export function json(data:unknown,status=200){return NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});}
export function origin(req:Request){if(!sameOrigin(req.headers.get("origin"),env("APP_ORIGIN")))throw new ApiError(403,"Invalid request origin.");}
export async function input(req:Request,max=48000){
 if(!req.headers.get("content-type")?.includes("application/json"))throw new ApiError(415,"JSON required.");
 const reader=req.body?.getReader();if(!reader)throw new ApiError(400,"Missing request.");
 let size=0;const chunks:Uint8Array[]=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw new ApiError(413,"Request too large.");}chunks.push(value);}}
 finally{reader.releaseLock();}
 try{return JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{throw new ApiError(400,"Invalid JSON.");}
}
export function fail(e:unknown){if(e instanceof ApiError)return json({error:e.message},e.status);if(e&&typeof e==="object"&&"name" in e&&e.name==="ZodError")return json({error:"Please check the input fields."},400);console.error("Request failed",e instanceof Error?e.name:"unknown");return json({error:"Something went wrong. Please try again."},500);}
export function check(error:unknown){if(error)throw new Error("Database operation failed");}
