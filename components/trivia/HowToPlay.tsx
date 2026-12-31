export default function HowToPlay({ official = false }: { official?: boolean }) {
  return (
    <ol className="grid gap-4 md:grid-cols-3">
      {(official ? [
        ["01", "Sign in", "Use your Google account and confirm eligibility. One attempt per person."],
        ["02", "Play", "Answer five questions with twelve seconds per question. No outside help."],
        ["03", "See your score", "Highest score, then earliest server-recorded completion. Eligibility is reviewed after the round closes."],
      ] : [
        ["01", "Play", "Answer five questions drawn from Star Trek and Star Wars. No timer, no sign-up for practice."],
        ["02", "See your score", "Find out how you did and learn the answer to every question."],
        ["03", "Return for more", "Official weekly rounds award a free featured shirt and runner-up coupons once scheduled."],
      ]).map(([number,title,body]) => <li key={number} className="rounded border border-panel bg-charcoal p-6 text-cream">
        <span className="font-display text-4xl text-cyan">{number}</span>
        <h3 className="mt-5 font-display text-xl uppercase">{title}</h3>
        <p className="mt-3 leading-relaxed text-silver">{body}</p>
      </li>)}
    </ol>
  );
}
