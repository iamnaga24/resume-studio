import {createServerClient} from "@supabase/ssr";
import {NextResponse,type NextRequest} from "next/server";
export async function proxy(req:NextRequest){
  let res=NextResponse.next({request:req});
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if(!url||!key)return res;
  const c=createServerClient(url,key,{cookies:{getAll:()=>req.cookies.getAll(),setAll:values=>{
    values.forEach(({name,value})=>req.cookies.set(name,value));
    res=NextResponse.next({request:req});
    values.forEach(({name,value,options})=>res.cookies.set(name,value,options));
  }}});
  await c.auth.getUser();
  res.headers.set("Cache-Control","private, no-store");
  return res;
}
export const config={matcher:["/workspace/:path*","/api/account/:path*","/auth/:path*","/admin/:path*"]};
