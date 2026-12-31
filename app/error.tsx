"use client";
export default function ErrorPage({reset}:{error:Error;reset:()=>void}){return <main className="authshell"><h1>Something interrupted your request.</h1><p>Your data is not shown on this error screen. Please try again.</p><button className="button primary" onClick={reset}>Try again</button></main>;}
