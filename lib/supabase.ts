import "server-only";
import {createServerClient} from "@supabase/ssr";
import {createClient} from "@supabase/supabase-js";
import {cookies} from "next/headers";
export function env(k:string){const v=process.env[k];if(!v) throw new Error("Service configuration missing: "+k);return v;}
export async function sessionClient(){
  const jar=await cookies();
  return createServerClient(env("NEXT_PUBLIC_SUPABASE_URL"),env("NEXT_PUBLIC_SUPABASE_ANON_KEY"),{
    cookies:{getAll:()=>jar.getAll(),setAll:values=>{try{values.forEach(({name,value,options})=>jar.set(name,value,options));}catch{/* proxy handles refresh for Server Components */}}}
  });
}
export function service(){
  return createClient(env("NEXT_PUBLIC_SUPABASE_URL"),env("SUPABASE_SERVICE_ROLE_KEY"),{auth:{persistSession:false,autoRefreshToken:false}});
}
export async function identity(){
  const client=await sessionClient();
  // Authoritative, server-verified current user, not cookie session contents.
  const {data,error}=await client.auth.getUser();
  if(error||!data.user)return null;
  return {client,user:data.user};
}
export async function verifiedIdentity(){
 const a=await identity();if(!a)return null;
 const {data,error}=await a.client.auth.getClaims();
 const sid=data?.claims?.session_id;
 if(error||data?.claims?.sub!==a.user.id||typeof sid!=="string"||!/^([0-9a-f]{8}-){1}[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sid))return null;
 return {...a,sessionId:sid};
}
