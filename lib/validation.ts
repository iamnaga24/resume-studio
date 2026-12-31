import {z} from "zod";
import {SECTIONS} from "./core.mjs";
export const profileSchema=z.object({
 name:z.string().trim().min(2).max(100),email:z.email().max(160),phone:z.string().max(30),location:z.string().max(100),
 sections:z.record(z.string(),z.string().max(4000))
}).strict().refine(p=>Object.keys(p.sections).every(k=>SECTIONS.includes(k))&&Object.values(p.sections).join("").length<=12000&&Object.values(p.sections).some(s=>s.trim())&&Object.values(p.sections).every(s=>s.split(/\r?\n/).every(line=>line.length<=1500)),"Add some education or experience. Keep source text under 12,000 characters.");
export const resumeSchema=z.object({name:z.string().min(2).max(100),email:z.email().max(160),phone:z.string().max(30),location:z.string().max(100),sections:z.record(z.string(),z.array(z.string().max(1500)).max(100))}).strict().refine(r=>Object.keys(r.sections).every(k=>SECTIONS.includes(k))&&JSON.stringify(r).length<=18000,"Resume too long");
export const applicationSchema=z.object({company:z.string().trim().min(1).max(120),role:z.string().trim().min(1).max(120),status:z.enum(["Saved","Applied","Interview","Offer","Rejected"]),followup:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),notes:z.string().max(1000)}).strict();
