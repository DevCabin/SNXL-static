"use client";
import { useCallback, useEffect, useState } from "react";
import { centralDisplay, centralInput, emptyQuestion, newDraft, type AdminRound, type Draft, type Question, type ResultRow } from "@/lib/trivia/admin-types";

const btn="rounded bg-lime px-4 py-2 font-bold text-ink disabled:opacity-50";
const secondary="rounded border border-panel bg-space px-4 py-2 font-bold text-cream hover:border-lime disabled:opacity-50";
const field="w-full rounded border border-panel bg-space px-3 py-2 text-cream";
type Results={round:{id:string;title:string;closed:boolean;closes:string};rows:ResultRow[];counts:{started:number;finished:number};page:number};
const errors=(error:unknown)=>error instanceof Error?error.message:"Something went wrong.";

async function call(payload:Record<string,unknown>){
  const res=await fetch("/api/trivia-admin",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),cache:"no-store"});
  const data=await res.json();if(!res.ok)throw new Error(data.error||"Request failed.");return data;
}
function complete(q:Question){return !!q.prompt.trim()&&q.correct!==null&&q.options.every(o=>o.trim())&&new Set(q.options.map(o=>o.trim().toLowerCase())).size===4;}

export default function ContestAdmin({products,isPreview=true,canSchedule=true}:{products:{handle:string;title:string}[];isPreview?:boolean;canSchedule?:boolean}){
  const [rounds,setRounds]=useState<AdminRound[]>([]);
  const [view,setView]=useState<"overview"|"editor"|"results">("overview");
  const [draft,setDraft]=useState<Draft>(()=>newDraft());
  const [dirty,setDirty]=useState(false);
  const [reviewed,setReviewed]=useState(false);
  const [results,setResults]=useState<Results|null>(null);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const [theme,setTheme]=useState("mixed");const [difficulty,setDifficulty]=useState("medium");const [count,setCount]=useState(5);
  const [generated,setGenerated]=useState<Question[]|null>(null);
  const list=useCallback(async()=>{const d=await call({action:"list"});setRounds(d.rounds);},[]);
  const run=useCallback(async(fn:()=>Promise<void>)=>{setBusy(true);setError("");setNotice("");try{await fn();}catch(e){setError(errors(e));}finally{setBusy(false);}},[]);
  useEffect(()=>{void run(list)},[run,list]);
  function edit(patch:Partial<Draft>){setDraft(d=>({...d,...patch}));setDirty(true);setReviewed(false);}
  function question(index:number,patch:Partial<Question>){edit({questions:draft.questions.map((q,i)=>i===index?{...q,...patch}:q)});}
  function openNew(){if(dirty&&!window.confirm("Discard unsaved draft changes?"))return;setDraft(newDraft());setDirty(false);setReviewed(false);setGenerated(null);setView("editor");}
  function overview(){if(dirty&&!window.confirm("Discard unsaved draft changes?"))return;setDirty(false);setGenerated(null);setView("overview");void run(list);}
  const save=async()=>{const data=await call({action:"save",draft});setDraft(d=>({...d,id:data.id}));setDirty(false);setNotice("Draft saved privately.");await list();return data.id as string;};
  const schedule=()=>void run(async()=>{if(!reviewed||!canSchedule)return;const id=await save();await call({action:"schedule",id,reviewed:true});setDirty(false);setReviewed(false);setView("overview");await list();setNotice(isPreview?"Private preview round scheduled. The live site is unchanged.":"Official round scheduled.");});
  const resultView=(id:string,page=0)=>void run(async()=>{const d=await call({action:"results",id,page});setResults(d as Results);setView("results");});
  const completed=draft.questions.filter(complete).length;
  const distinct=new Set(draft.questions.map(q=>q.prompt.trim().toLowerCase())).size===draft.questions.length;
  const allComplete=completed===draft.questions.length&&(isPreview?completed>=5:completed===5)&&distinct&&!!draft.title.trim()&&!!draft.prize;
  return <div className="space-y-5">
    <nav aria-label="Admin views" className="flex flex-wrap gap-2">
      <button className={view==="overview"?btn:secondary} disabled={busy} onClick={overview}>Overview</button>
      <button className={view==="editor"?btn:secondary} disabled={busy} onClick={openNew}>+ New round</button>
      {view==="results"&&<span className={btn}>Results</span>}
    </nav>
    {!canSchedule&&<p role="status" className="rounded border border-lime p-3 text-lime">Launch is locked. You can save and review drafts, but cannot schedule official rounds yet.</p>}
    {error&&<p role="alert" className="rounded border border-red p-3">{error}</p>}
    {notice&&<p role="status" className="rounded border border-lime p-3 text-lime">{notice}</p>}
    {view==="overview"&&<section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-2xl uppercase">Your rounds</h2><button className={secondary} disabled={busy} onClick={()=>void run(list)}>Refresh</button></div>
      {!rounds.length&&<p>{busy?"Loading…":"No rounds yet. Create your first draft."}</p>}
      {rounds.map(r=><article key={r.id} className="rounded-lg border border-panel bg-charcoal p-5">
        <div className="flex flex-wrap items-center gap-2"><h3 className="text-xl font-bold">{r.title||"Untitled round"}</h3><span className="rounded bg-space px-2 py-1 text-xs font-bold uppercase text-lime">{r.status}</span>{r.id==="private-preview-001"&&<span className="text-xs text-silver">Sample round</span>}</div>
        <p className="mt-2 text-sm text-silver">{centralDisplay(r.opens)} to {centralDisplay(r.closes)}</p>
        <p className="text-sm text-silver">{r.questionCount} questions · {r.attempts} started{r.prize? " · "+(products.find(p=>p.handle===r.prize)?.title||"Prize selected"):""}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {r.status==="draft"?<button className={btn} disabled={busy} onClick={()=>void run(async()=>{const d=await call({action:"load",id:r.id});setDraft({...d.draft,opens:centralInput(d.draft.opens),closes:centralInput(d.draft.closes)});setDirty(false);setReviewed(false);setGenerated(null);setView("editor");})}>Edit draft</button>:<>
            <button className={btn} disabled={busy} onClick={()=>resultView(r.id)}>View results</button>
            <a className={secondary} href={`/challenge/shootout?round=${encodeURIComponent(r.id)}`}>Player preview</a>
            {r.status==="scheduled"&&<button className={secondary} disabled={busy} onClick={()=>{if(window.confirm("Return this unopened round to draft?"))void run(async()=>{await call({action:"unschedule",id:r.id});await list();setNotice("Round returned to draft.");});}}>Return to draft</button>}
          </>}
        </div>
      </article>)}
    </section>}
    {view==="editor"&&<section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-2xl uppercase">{draft.id?"Edit draft":"New weekly round"}</h2><span className="text-sm text-silver">{dirty?"Unsaved changes":"Private draft"}</span></div>
      <div className="grid gap-4 rounded-lg border border-panel bg-charcoal p-5 sm:grid-cols-2">
        <label className="space-y-1 sm:col-span-2"><span>Round title</span><input className={field} value={draft.title} maxLength={160} onChange={e=>edit({title:e.target.value})} placeholder="e.g. Team Trek vs Team Wars"/></label>
        <label className="space-y-1 sm:col-span-2"><span>Featured prize shirt {isPreview?"(preview only)":""}</span><select className={field} value={draft.prize} onChange={e=>edit({prize:e.target.value})}><option value="">Choose a shirt</option>{products.map(p=><option key={p.handle} value={p.handle}>{p.title}</option>)}</select></label>
        <label className="space-y-1"><span>Opens (Central time)</span><input className={field} type="datetime-local" value={draft.opens} onChange={e=>edit({opens:e.target.value})}/></label>
        <label className="space-y-1"><span>Closes (Central time)</span><input className={field} type="datetime-local" value={draft.closes} onChange={e=>edit({closes:e.target.value})}/></label>
        <p className="text-sm text-silver sm:col-span-2">Defaults to next Monday 9 AM through Sunday 6 PM Central. You can change these before scheduling.</p>
      </div>
      <div className="rounded-lg border border-panel bg-charcoal p-5">
        <h3 className="text-xl font-bold">AI question generator</h3>
        <p className="mt-1 text-sm text-silver">Generate suggested questions with four choices. Review every answer before scheduling. Only these settings are sent to the AI provider; five requests per day.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label>Theme<select className={field} value={theme} onChange={e=>setTheme(e.target.value)}><option value="mixed">Trek + Wars</option><option value="trek">Star Trek</option><option value="wars">Star Wars</option></select></label>
          <label>Difficulty<select className={field} value={difficulty} onChange={e=>setDifficulty(e.target.value)}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label>
          <label>Questions<select className={field} value={count} onChange={e=>setCount(Number(e.target.value))}>{[5,10,15].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
        </div>
        <button className={btn+" mt-3"} disabled={busy} onClick={()=>void run(async()=>{const data=await call({action:"generate",theme,difficulty,count});setGenerated(data.questions);setNotice(`${data.questions.length} suggested questions ready. ${data.remaining} generations left today.`);})}>{busy?"Working…":"Generate questions"}</button>
        {generated&&<div className="mt-4 space-y-3 rounded border border-panel bg-space p-3">
          <h4 className="font-bold">Review generated set ({generated.length})</h4>
          <ol className="list-decimal space-y-2 pl-5 text-sm">{generated.map((q,i)=><li key={i}>{q.prompt} <span className="font-bold text-lime">Suggested answer: {q.correct===null?"None":q.options[q.correct]}</span></li>)}</ol>
          <div className="flex flex-wrap gap-2"><button className={btn} disabled={busy} onClick={()=>{if(draft.questions.some(q=>q.prompt.trim()||q.options.some(o=>o.trim()))&&!window.confirm("Replace the questions currently in the draft?"))return;edit({questions:generated});setGenerated(null);}}>Populate editor</button><button className={secondary} disabled={busy||draft.questions.length+generated.length>30} onClick={()=>{edit({questions:[...draft.questions.filter(q=>q.prompt||q.options.some(Boolean)),...generated]});setGenerated(null);}}>Append questions</button><button className={secondary} onClick={()=>setGenerated(null)}>Discard</button></div>
        </div>}
      </div>
      <div className="flex items-center justify-between gap-3"><h3 className="text-xl font-bold">Question bank</h3><span className="text-sm text-silver">{completed}/{draft.questions.length} complete · {isPreview?"at least 5":"exactly 5 to schedule"}</span></div>
      {draft.questions.map((q,i)=><fieldset key={i} className="space-y-3 rounded-lg border border-panel bg-charcoal p-4"><legend className="px-2 font-bold">Question {i+1} {complete(q)?"✓":""}</legend>
        <label className="block"><span className="sr-only">Question {i+1} prompt</span><input aria-label={`Question ${i+1} prompt`} className={field} placeholder="Question text" value={q.prompt} maxLength={250} onChange={e=>question(i,{prompt:e.target.value})}/></label>
        <p className="text-sm text-silver">Select the correct answer.</p>
        <div className="grid gap-2 sm:grid-cols-2">{q.options.map((option,j)=><div className="flex items-center gap-2" key={j}><input type="radio" aria-label={`Question ${i+1} correct option ${j+1}`} name={`correct-${i}`} checked={q.correct===j} onChange={()=>question(i,{correct:j})}/><input className={field} aria-label={`Question ${i+1} option ${j+1}`} placeholder={`Option ${j+1}`} value={option} maxLength={140} onChange={e=>question(i,{options:q.options.map((o,k)=>k===j?e.target.value:o) as Question["options"]})}/></div>)}</div>
        {draft.questions.length>1&&<button type="button" className="text-sm text-silver underline" onClick={()=>{if(q.prompt&&!window.confirm("Remove this question from the draft?"))return;edit({questions:draft.questions.filter((_,j)=>j!==i)});}}>Remove question</button>}
      </fieldset>)}
      <button className={secondary} disabled={draft.questions.length>=30} onClick={()=>edit({questions:[...draft.questions,emptyQuestion()]})}>+ Add question</button>
      <div className="sticky bottom-0 z-10 space-y-3 rounded-lg border border-panel bg-charcoal p-4 shadow-lg">
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={reviewed} disabled={!allComplete} onChange={e=>setReviewed(e.target.checked)}/>I reviewed every question, correct answer, prize and schedule. {isPreview?"This is a private test only.":"Scheduling will make the round available when it opens. Use exactly five verified questions and a fulfillment-approved prize."}</label>
        <div className="flex flex-wrap gap-2"><button className={secondary} disabled={busy} onClick={()=>void run(async()=>{await save();})}>Save draft</button><button className={btn} disabled={busy||!allComplete||!reviewed||!canSchedule} onClick={schedule}>{isPreview?"Schedule private test":"Schedule official round"}</button></div>
      </div>
    </section>}
    {view==="results"&&results&&<section className="space-y-4 rounded-lg border border-panel bg-charcoal p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-2xl uppercase">{results.round.title}</h2><button className={secondary} disabled={busy} onClick={()=>resultView(results.round.id,results.page)}>Refresh results</button></div>
      <p className="text-silver">{results.counts.started} started · {results.counts.finished} finished · {results.counts.started-results.counts.finished} still active</p>
      <p className="rounded border border-panel bg-space p-3 text-sm">{results.round.closed?"Round closed: review final candidate order.":"Provisional rankings: the round has not closed."} Rank by highest score, then earliest server finish. Exact timestamp ties share rank and require review. No prizes are automatically awarded. Entries with no answers also require review.</p>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th className="p-2">Rank</th><th className="p-2">Account</th><th className="p-2">Score</th><th className="p-2">Finished (CT)</th><th className="p-2">Time</th></tr></thead><tbody>
      {results.rows.map((r,i)=><tr key={i} className="border-t border-panel"><td className="p-2"><strong>{r.rank>0?`#${r.rank}`:"—"}</strong>{r.answered>0?(r.rank===1?" · Shirt candidate":r.rank>0&&r.rank<=4?" · Coupon candidate":""):""}{r.answered===0?" · Ineligible: no answers":""}</td><td className="break-all p-2">{r.email||"Account unavailable"}</td><td className="p-2">{r.score}/5</td><td className="p-2">{centralDisplay(r.finished)}</td><td className="p-2">{(r.elapsedMs/1000).toFixed(3)}s</td></tr>)}
      </tbody></table></div>
      {!results.rows.length&&<p>No completed attempts yet.</p>}
      <div className="flex flex-wrap gap-2"><button className={secondary} disabled={busy||results.page===0} onClick={()=>resultView(results.round.id,results.page-1)}>Previous</button><button className={secondary} disabled={busy||(results.page+1)*25>=results.counts.finished} onClick={()=>resultView(results.round.id,results.page+1)}>Next</button></div>
    </section>}
  </div>;
}
