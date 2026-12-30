export type Question = { prompt: string; options: [string,string,string,string]; correct: number | null };
export type Draft = { id: string; title: string; prize: string; opens: string; closes: string; questions: Question[] };
export type AdminRound = { id:string; title:string; prize:string; opens:string; closes:string; scheduled:boolean; status:"draft"|"scheduled"|"open"|"closed"; questionCount:number; attempts:number };
export type ResultRow = { rank:number; email:string|null; score:number; finished:string; elapsedMs:number; answered:number };
export const CENTRAL = "America/Chicago";
const formatter = new Intl.DateTimeFormat("en-CA",{timeZone:CENTRAL,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
export function centralInput(date: Date | string) {
  const pieces = Object.fromEntries(formatter.formatToParts(new Date(date)).map(p=>[p.type,p.value]));
  return `${pieces.year}-${pieces.month}-${pieces.day}T${pieces.hour}:${pieces.minute}`;
}
export function centralToISO(input: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input)) return null;
  const nominal=Date.parse(input+"Z"); if(!Number.isFinite(nominal)) return null;
  const candidates=[5,6].map(offset=>new Date(nominal+offset*3600000)).filter(d=>centralInput(d)===input);
  return candidates.length===1?candidates[0].toISOString():null; // Reject ambiguous/nonexistent DST times.
}
export function centralDisplay(date:string) {
  return new Intl.DateTimeFormat("en-US",{timeZone:CENTRAL,dateStyle:"medium",timeStyle:"short"}).format(new Date(date))+" CT";
}
export const emptyQuestion=():Question=>({prompt:"",options:["","","",""],correct:null});
export function newDraft(): Draft {
  const today=centralInput(new Date()).slice(0,10);
  const d=new Date(today+"T00:00:00Z"); const days=(1-d.getUTCDay()+7)%7||7;
  d.setUTCDate(d.getUTCDate()+days);const monday=d.toISOString().slice(0,10);
  d.setUTCDate(d.getUTCDate()+6);const sunday=d.toISOString().slice(0,10);
  return {id:"",title:"",prize:"",opens:monday+"T09:00",closes:sunday+"T18:00",questions:Array.from({length:5},emptyQuestion)};
}
