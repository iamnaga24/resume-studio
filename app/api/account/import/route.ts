import {account} from "@/lib/account";
import {origin,json,fail,ApiError} from "@/lib/http";
export const runtime="nodejs";export const maxDuration=30;
const MAX=2*1024*1024;
// Reject zip64, encrypted archives and excessive expanded size before DOCX parsing.
function checkZip(b:Buffer){
 let end=-1;for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--){if(b.readUInt32LE(i)===0x06054b50){end=i;break;}}
 if(end<0)throw new ApiError(400,"Invalid Word file");const entries=b.readUInt16LE(end+10),start=b.readUInt32LE(end+16);if(entries>120||start>=end)throw new ApiError(400,"Word document is too complex.");
 let pos=start,total=0;for(let i=0;i<entries;i++){
  if(pos+46>end||b.readUInt32LE(pos)!==0x02014b50)throw new ApiError(400,"Invalid Word file");
  const flags=b.readUInt16LE(pos+8),expanded=b.readUInt32LE(pos+24);
  if((flags&1)||expanded>4*1024*1024)throw new ApiError(400,"Unsupported Word file");
  total+=expanded;if(total>8*1024*1024)throw new ApiError(400,"Word file expands beyond limit");
  pos+=46+b.readUInt16LE(pos+28)+b.readUInt16LE(pos+30)+b.readUInt16LE(pos+32);
 }
}
export async function POST(req:Request){
 try{origin(req);const a=await account();if(a.student.profile_locked_at)throw new ApiError(409,"Your student profile is already locked. Contact support to request a correction.");
 const length=Number(req.headers.get("content-length")||0);if(!length||length>MAX+10000)throw new ApiError(413,"Upload files of 2 MB or less.");
 const form=await req.formData();const file=form.get("file");if(!(file instanceof File)||file.size>MAX||file.size===0)throw new ApiError(400,"Choose a PDF or DOCX (2 MB maximum).");
 const b=Buffer.from(await file.arrayBuffer());let text="";
 if(file.name.toLowerCase().endsWith(".docx")&&b.subarray(0,2).toString()==="PK"){
  checkZip(b);const mammoth=(await import("mammoth")).default;text=(await mammoth.extractRawText({buffer:b})).value;
 }else if(file.name.toLowerCase().endsWith(".pdf")&&b.subarray(0,5).toString()==="%PDF-"){
  const pdfjs=await import("pdfjs-dist/legacy/build/pdf.mjs");
  // Disable evaluation on PDF.js versions that still support this option.
  const pdfOptions={data:new Uint8Array(b),useSystemFonts:true,isEvalSupported:false};
  const doc=await pdfjs.getDocument(pdfOptions).promise;
  try{if(doc.numPages>8)throw new ApiError(400,"Maximum 8 pages.");for(let i=1;i<=doc.numPages;i++){const page=await doc.getPage(i);const content=await page.getTextContent();text+=content.items.map(item=>"str" in item?item.str+(item.hasEOL?"\n":" "):"").join("")+"\n";}}finally{await doc.destroy();}
 }else throw new ApiError(400,"Only PDF and DOCX files are supported.");
 text=text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,"").trim();if(text.length<12)throw new ApiError(400,"No selectable text found. Fill the short form instead.");
 return json({text:text.slice(0,12000)}); // No persistent storage of original upload.
 }catch(e){return fail(e);}
}
