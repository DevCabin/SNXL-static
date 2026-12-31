// A production deployment must opt in twice: account sign-in, then accepting entries.
// Preview deployments keep their existing isolated sample/draft database.
export type TriviaMode = 'preview' | 'production' | 'disabled';
export function triviaMode(env: Record<string,string|undefined> = process.env): TriviaMode {
  if (env.VERCEL_ENV === 'preview') return 'preview';
  if (env.VERCEL_ENV === 'production' && env.SNXL_TRIVIA_AUTH_ENABLED === '1') return 'production';
  return 'disabled';
}
export function contestEntryEnabled(env: Record<string,string|undefined> = process.env): boolean {
  const mode=triviaMode(env);
  return mode === 'preview' || (mode === 'production' && env.SNXL_TRIVIA_CONTEST_ENABLED === '1');
}
const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const previewId = new RegExp(`^preview-${uuid}$`);
const contestId = new RegExp(`^contest-${uuid}$`);
export function validRoundId(value: unknown, mode: TriviaMode): value is string {
  if (typeof value !== 'string') return false;
  if (mode === 'production') return contestId.test(value);
  return mode === 'preview' && (value === 'private-preview-001' || previewId.test(value));
}
