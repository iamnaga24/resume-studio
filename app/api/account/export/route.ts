import {account} from "@/lib/account";
import {origin,input,fail,ApiError,check} from "@/lib/http";
import {profileSchema,resumeSchema} from "@/lib/validation";
import {z} from "zod";
import {exportFromGeneration} from "@/lib/student.mjs";
import {PDFDocument,StandardFonts,rgb} from "pdf-lib";
import {Document,Packer,Paragraph,TextRun,HeadingLevel} from "docx";
export const runtime="nodejs";
function lines(text:string,font:Awaited<ReturnType<PDFDocument["embedFont"]>>,size:number,width:number){
 const chunks:string[]=[];let line="";
 for(const word of text.split(/\s+/)){const candidate=line?line+" "+word:word;if(font.widthOfTextAtSize(candidate,size)<=width)line=candidate;else{if(line)chunks.push(line);line="";for(const char of word){if(font.widthOfTextAtSize(line+char,size)>width){chunks.push(line);line=char;}else line+=char;}}}if(line)chunks.push(line);return chunks;
}
export async function POST(req:Request){
 try{origin(req);const a=await account();if(!a.student.profile_locked_at)throw new ApiError(403,"Lock your student profile first.");
 const b=z.object({id:z.uuid(),format:z.enum(["pdf","docx"]),selection:z.record(z.string(),z.array(z.string().max(1500)).max(100))}).strict().parse(await input(req));
 const [g,p]=await Promise.all([a.client.from("generations").select("resume").eq("id",b.id).eq("user_id",a.id).eq("status","complete").maybeSingle(),a.client.from("profiles").select("data").eq("user_id",a.id).maybeSingle()]);
 check(g.error);check(p.error);if(!g.data||!p.data)throw new ApiError(404,"Resume not found.");
 const profile=profileSchema.parse(p.data.data);if(profile.phone!==a.phone)throw new ApiError(403,"Verified mobile mismatch.");
 let r;try{r=resumeSchema.parse(exportFromGeneration(resumeSchema.parse(g.data.resume),profile,b.selection));}catch{throw new ApiError(400,"Export must use your locked profile and saved generation. Select only existing evidence.");}
 const format=b.format;
 let bytes:Uint8Array;let type:string;let ext:string;
 if(format==="docx"){
  const children=[new Paragraph({text:r.name,heading:HeadingLevel.TITLE}),new Paragraph([r.email,r.phone,r.location].filter(Boolean).join(" | "))];
  for(const [section,items] of Object.entries(r.sections)){if(!items.length)continue;children.push(new Paragraph({text:section,heading:HeadingLevel.HEADING_1}));items.forEach(t=>children.push(new Paragraph({children:[new TextRun(t)],bullet:{level:0}})));}
  bytes=new Uint8Array(await Packer.toBuffer(new Document({sections:[{children}]})));type="application/vnd.openxmlformats-officedocument.wordprocessingml.document";ext="docx";
 }else if(format==="pdf"){
  const doc=await PDFDocument.create(),regular=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
  let page=doc.addPage([595.28,841.89]),y=790;
  function draw(text:string,size=11,isBold=false){
   const font=isBold?bold:regular;
   for(const line of lines(text,font,size,495)){if(y<54){page=doc.addPage([595.28,841.89]);y=790;}page.drawText(line,{x:50,y,size,font,color:rgb(.09,.13,.15)});y-=size+4;}
  }
  try{draw(r.name,22,true);draw([r.email,r.phone,r.location].filter(Boolean).join(" | "),10);for(const [section,items] of Object.entries(r.sections)){if(!items.length)continue;y-=10;draw(section.toUpperCase(),13,true);for(const t of items){draw("- "+t);y-=3;}}}catch{throw new ApiError(400,"Some characters are not supported in PDF. Use Word export or edit those characters.");}
  bytes=await doc.save();type="application/pdf";ext="pdf";
 }else throw new ApiError(400,"Choose PDF or Word.");
 return new Response(new Uint8Array(bytes),{headers:{"content-type":type,"content-disposition":'attachment; filename="resume.'+ext+'"',"Cache-Control":"no-store"}});
 }catch(e){return fail(e);}
}
