"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PILOT_RULES_VERSION, PILOT_ELIGIBILITY } from "@/lib/trivia/rules";
import type { RoundAction, RoundState } from "@/lib/trivia/types";

export default function TimedShootout({roundId,isPreview=true}:{roundId:string;isPreview?:boolean}) {
  const [round, setRound] = useState<RoundState | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [rulesAccepted,setRulesAccepted]=useState(false);
  const requestInFlight = useRef(false);
  const estimatedDeadline = useRef(0);
  const expiredRequested = useRef(false);
  const mounted = useRef(false);

  const request = useCallback(async (action: RoundAction) => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const sentAt = performance.now();
      const response = await fetch("/api/trivia-preview", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({...action,roundId}), cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Request failed.");
      if (!mounted.current) return;
      if (data.status === "playing") {
        // Display estimate only. DB clock decides what is accepted and scored.
        const duration = Math.max(0, data.deadlineMs - data.serverNowMs - (performance.now() - sentAt) / 2);
        estimatedDeadline.current = performance.now() + duration;
        expiredRequested.current = false;
        setRemainingMs(duration);
      }
      setRound(data as RoundState);
    } catch {
      if (mounted.current) setError("Could not sync with the server. Your timer keeps running. Reconnect to resume.");
    } finally {
      requestInFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }, [roundId]);

  useEffect(() => {
    mounted.current = true;
    void request({ action: "status" });
    return () => { mounted.current = false; };
  }, [request]);

  useEffect(() => {
    if (round?.status !== "playing") return;
    const tick = () => {
      const ms = Math.max(0, estimatedDeadline.current - performance.now());
      setRemainingMs(ms);
      if (ms === 0 && !expiredRequested.current && !requestInFlight.current) {
        expiredRequested.current = true;
        void request({ action: "status" });
      }
    };
    tick();
    const interval = window.setInterval(tick, 100);
    return () => window.clearInterval(interval);
  }, [round, request]);

  // A second tab or returning focus cannot reset the server's deadline.
  useEffect(() => {
    const sync = () => { if (document.visibilityState === "visible" && !requestInFlight.current) void request({ action: "status" }); };
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [request]);

  return <div className="space-y-5 rounded-xl border border-panel bg-charcoal p-5 sm:p-8">
    {error && <div role="alert" className="rounded border border-red/50 p-3 text-cream">
      <p>{error}</p><button type="button" disabled={busy} className="mt-2 font-bold text-lime underline" onClick={() => void request({ action: "status" })}>Reconnect</button>
    </div>}
    {!round && !error && <p role="status">Connecting to the round…</p>}
    {round?.status === "ready" && <>
      <h2 className="font-display text-2xl uppercase">Ready to play?</h2>
      <ul className="list-disc space-y-2 pl-5 text-silver">
        <li>{isPreview?"Five randomly ordered questions, with shuffled choices.":"The same five questions for every entrant, with shuffled question and answer order."}</li>
        <li>You have up to 12 seconds per question. Answers and timeouts advance the round.</li>
        <li>One attempt for this round. Refreshing or leaving does not stop the clock.</li>
        <li>Highest score ranks first; earliest server-recorded finish breaks ties. Timeouts count as 12 seconds. Exact timestamp ties share rank and require review.</li>
      </ul>
      {!isPreview&&<div className="space-y-3 rounded border border-panel p-4"><Link href="/how-to-win" target="_blank" rel="noopener" className="font-bold text-lime underline">Read the official rules</Link><label className="flex gap-3 text-sm"><input type="checkbox" checked={rulesAccepted} onChange={e=>setRulesAccepted(e.target.checked)}/><span>{PILOT_ELIGIBILITY}</span></label></div>}
      <button type="button" onClick={() => void request(isPreview?{action:"start"}:{action:"start",rulesVersion:PILOT_RULES_VERSION})} disabled={busy || Boolean(error) || (!isPreview&&!rulesAccepted)} className="w-full rounded bg-lime px-6 py-4 text-lg font-bold text-ink disabled:opacity-60">{busy ? "Starting…" : "Start my timed attempt"}</button>
    </>}
    {round?.status === "closed" && <p role="status">This round is not accepting entries right now. You can still play the free practice quiz.</p>}
    {round?.status === "playing" && <>
      <div className="flex items-center justify-between gap-3">
        <span className="font-bold uppercase tracking-wide text-silver">Question {round.position} of 5</span>
        <span className={remainingMs <= 3000 ? "font-display text-3xl text-red" : "font-display text-3xl text-lime"}>{Math.ceil(remainingMs / 1000)}s</span>
      </div>
      <div role="progressbar" aria-label="Time remaining" aria-valuemin={0} aria-valuemax={12} aria-valuenow={Math.ceil(remainingMs / 1000)} className="h-2 overflow-hidden rounded bg-panel">
        <div className="h-full bg-lime transition-[width] duration-100" style={{width: `${Math.min(100, remainingMs / 120)}%`}} />
      </div>
      <h2 aria-live="polite" className="text-xl font-bold sm:text-2xl">{round.question.prompt}</h2>
      <div className="grid gap-3">
        {round.question.options.map(option => <button key={option.id} type="button" disabled={busy || remainingMs <= 0 || Boolean(error)} onClick={() => void request({action:"answer", position:round.position, questionId:round.question.id, optionId:option.id})}
          className="min-h-12 rounded-md border border-panel bg-space p-4 text-left font-bold text-cream hover:border-lime focus-visible:outline-2 focus-visible:outline-lime disabled:opacity-50">{option.text}</button>)}
      </div>
      <p role="status" className="text-sm text-silver">{busy ? "Syncing with server…" : remainingMs <= 0 ? "Time expired. Loading the next question…" : "Choose one answer. No going back."}</p>
    </>}
    {round?.status === "finished" && <div role="status" className="space-y-4">
      <h2 className="font-display text-2xl uppercase text-lime">Shootout complete!</h2>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded border border-panel bg-space p-4"><p className="text-sm text-silver">Score</p><p className="font-display text-3xl">{round.score}/5</p></div>
        <div className="rounded border border-panel bg-space p-4"><p className="text-sm text-silver">Total time</p><p className="font-display text-3xl">{(round.elapsedMs / 1000).toFixed(3)}s</p></div>
      </div>
      {round.eligibleForPrize===false?<p className="font-bold">No answers were submitted, so this attempt is not eligible for prizes.</p>:<p className="font-bold">Current {isPreview?"test ":"provisional "}rank: #{round.rank} of {round.completed} finished {round.completed === 1 ? "attempt" : "attempts"}</p>}
      <p className="text-silver">Your one attempt is saved. There is no replay for this timed round. {isPreview?"This is not an official contest entry and there are no prizes.":"Rankings are provisional until the contest closes and eligibility is confirmed."}</p>
    </div>}
  </div>;
}
