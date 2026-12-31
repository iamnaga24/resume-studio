import type {NextConfig} from "next";
const config:NextConfig={
 poweredByHeader:false,
 serverExternalPackages:["pdfjs-dist","mammoth"],
 async headers(){return [{source:"/:path*",headers:[
  {key:"X-Content-Type-Options",value:"nosniff"},
  {key:"X-Frame-Options",value:"DENY"},
  {key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},
  {key:"Permissions-Policy",value:"camera=(), microphone=(), geolocation=()"},
  {key:"Content-Security-Policy-Report-Only",value:"default-src 'self'; script-src 'self' 'unsafe-inline' https://checkout.razorpay.com https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https://*.razorpay.com https://*.supabase.co https://challenges.cloudflare.com; frame-src https://*.razorpay.com https://challenges.cloudflare.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"}
 ]}];}
};
export default config;
