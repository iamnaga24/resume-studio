import type {Metadata} from "next";
import "./globals.css";
export const metadata:Metadata={title:"Resume Studio | Apply with confidence",description:"Build a resume tailored to every job. Designed for students and freshers."};
export default function Root({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>;}
