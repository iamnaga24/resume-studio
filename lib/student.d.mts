import type {Profile,Resume} from "./core.mjs";
export function normalizeIndianMobile(input:unknown):string|null;
export function verifiedMobile(user:{phone?:string|null;phone_confirmed_at?:string|null}|null|undefined):string|null;
export function studentSessionMatches(record:{phone_e164:string;active_session_id:string|null}|null|undefined,phone:string|null,session:string|null):boolean;
export function sameMasterProfile(a:Profile|null,b:Profile|null):boolean;
export function exportFromGeneration(generated:Resume,master:Profile,selection:unknown):Resume;
export function maskMobile(phone:string):string;
export function hasEmbeddedContact(sections:Record<string,string>):boolean;
