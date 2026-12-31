export const PACKS: readonly {id:string;name:string;amount:number;credits:number;days:number}[];
export const SECTIONS: readonly string[];
export type Profile={name:string;email:string;phone:string;location:string;sections:Record<string,string>};
export type Resume={name:string;email:string;phone:string;location:string;sections:Record<string,string[]>};
export function verifySignature(secret:string,raw:string,signature:string|null):boolean;
export function evidenceLines(profile:Profile):{id:string;section:string;text:string}[];
export function assembleResume(profile:Profile,ids:unknown):Resume;
export function sameOrigin(origin:string|null,expected:string):boolean;
export function estimatePaise(input:number,output:number,inputRate:number,outputRate:number):number;
