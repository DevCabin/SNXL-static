"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { practiceQuestions, scorePractice } from "@/data/challenges";

export default function QuizPlayer() {
  const [answers, setAnswers] = useState<number[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const complete = answers.length === practiceQuestions.length;
  const question = practiceQuestions[answers.length];

  function advance() {
    if (selected === null || complete) return;
    setAnswers(previous => [...previous, selected]);
    setSelected(null);
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  function reset() {
    setAnswers([]);
    setSelected(null);
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  if (complete) return (
    <div className="rounded-lg border border-panel bg-charcoal p-5 text-cream sm:p-9">
      <p className="eyebrow text-cyan">Mission complete · Practice only</p>
      <h2 tabIndex={-1} ref={headingRef} className="mt-3 font-display text-4xl uppercase sm:text-5xl">Score: <span className="text-lime">{scorePractice(answers)}/5</span></h2>
      <p className="mt-3 text-silver">No entry was submitted. Here's your answer breakdown.</p>
      <ol className="mt-6 space-y-3">
        {practiceQuestions.map((q, i) => <li key={q.id} className="rounded border border-panel bg-space p-4">
          <p className="font-mono text-xs uppercase tracking-wider text-silver">{i + 1} · {q.universe} · <span className={answers[i] === q.answer ? "text-lime" : "text-cyan"}>{answers[i] === q.answer ? "Correct" : "Incorrect"}</span></p>
          <p className="mt-2 font-bold">{q.prompt}</p>
          {answers[i] !== q.answer && <p className="mt-1 text-sm text-silver">Your answer: {q.options[answers[i]]}</p>}
          <p className="mt-2 text-sm text-cream">Correct answer: {q.options[q.answer]}</p>
          <p className="mt-1 text-sm leading-relaxed text-silver">{q.explanation}</p>
        </li>)}
      </ol>
      <div className="mt-8 flex flex-wrap gap-4">
        <button type="button" onClick={reset} className="arcade-button bg-lime text-ink hover:bg-lime-dark">Play again</button>
        <Link href="/designs" className="arcade-button border border-silver text-cream hover:border-lime hover:text-lime">Browse nerd shirts →</Link>
      </div>
    </div>
  );

  return (
    <div className="rounded-lg border border-panel bg-charcoal p-5 text-cream sm:p-9">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="eyebrow text-cyan">{question.universe}</p>
        <p className="font-mono text-xs uppercase tracking-wider text-silver" aria-live="polite">Question {answers.length + 1} of {practiceQuestions.length}</p>
      </div>
      <div className="mt-4 flex gap-2" aria-hidden="true">
        {practiceQuestions.map((q,index) => <span key={q.id} className={`h-2 flex-1 rounded-sm ${index < answers.length ? "bg-lime" : index === answers.length ? "bg-cyan" : "bg-panel"}`} />)}
      </div>
      <h2 tabIndex={-1} ref={headingRef} className="mt-8 font-display text-2xl leading-tight sm:text-3xl">{question.prompt}</h2>
      <fieldset className="mt-6 space-y-3">
        <legend className="sr-only">Choose an answer</legend>
        {question.options.map((option,index) => <label key={option} className={`flex min-h-14 cursor-pointer items-center gap-3 rounded border p-3.5 transition-colors sm:p-4 ${selected === index ? "border-lime bg-lime text-ink" : "border-panel bg-space text-cream hover:border-cyan"}`}>
          <input type="radio" name={question.id} value={index} checked={selected === index} onChange={() => setSelected(index)} className="h-5 w-5 shrink-0 accent-ink" />
          <span className="font-medium">{option}</span>
        </label>)}
      </fieldset>
      <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
        <Link href="/" className="text-sm text-silver underline underline-offset-4 hover:text-cream">Exit practice</Link>
        <button type="button" disabled={selected === null} onClick={advance} className="arcade-button bg-lime text-ink hover:bg-lime-dark disabled:cursor-not-allowed disabled:opacity-50">{answers.length === 4 ? "See score" : "Next question"} <span aria-hidden="true">→</span></button>
      </div>
    </div>
  );
}
