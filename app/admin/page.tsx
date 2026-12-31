import {account} from "@/lib/account";
import {notFound} from "next/navigation";
import Brand from "@/components/Brand";
export const dynamic="force-dynamic";
export default async function Admin(){
 let a;try{a=await account();}catch{notFound();}const allowed=(process.env.ADMIN_USER_IDS||"").split(",").map(s=>s.trim());
 if(!a||!allowed.includes(a.user.id))notFound();
 const db=a.db,today=new Date().toISOString().slice(0,10);
 const r=await db.rpc("admin_metrics",{p_day:today});if(r.error||!r.data)throw new Error("Admin metrics unavailable");
 const m=r.data;
 const stats=[["Saved profiles",m.profiles],["Captured orders",m.captured_orders],["Captured receipts (not profit)","₹"+(m.captured_paise/100).toFixed(2)],["Refunds requiring review",m.refund_review],["Attempts today",m.attempts],["Successful today",m.complete],["Failed today",m.failed],["Estimated model cost today","₹"+(m.recorded_paise/100).toFixed(2)],["Budget authorized today","₹"+(m.authorized_paise/100).toFixed(2)]];
 return <main className="shell section"><Brand/><h1>Operations overview</h1><p className="muted">Aggregate counters only. UTC day. Authorized budget is a conservative spending ceiling; recorded model cost is not the actual provider invoice.</p><div className="cards">{stats.map(([label,value])=><article key={String(label)}><p>{label}</p><div className="price">{value??0}</div></article>)}</div><p>Review provider dashboards for settlement, refunds, logs and invoice reconciliation.</p></main>;
}
