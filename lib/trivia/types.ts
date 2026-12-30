export type RoundState =
  | { status: "ready" | "closed" }
  | { status: "playing"; position: number; question: { id: string; prompt: string; options: { id: string; text: string }[] }; serverNowMs: number; deadlineMs: number; outcome: string }
  | { status: "finished"; score: number; elapsedMs: number; rank: number; completed: number; eligibleForPrize?: boolean };
export type RoundAction =
  | { action: "status" }
  | { action: "start"; rulesVersion?: string }
  | { action: "answer"; position: number; questionId: string; optionId: string };
