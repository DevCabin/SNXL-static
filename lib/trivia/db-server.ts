import 'server-only';
import { neon } from '@neondatabase/serverless';
import { authIsConfigured } from '@/lib/auth/server';
import { triviaMode } from './mode';

export function triviaConfigured() {
  return triviaMode() !== 'disabled' && authIsConfigured() && Boolean(process.env.DATABASE_URL);
}
export function getTriviaDb() {
  if (!triviaConfigured()) throw new Error('Trivia is unavailable.');
  const mode = triviaMode();
  const sql = neon(process.env.DATABASE_URL!);
  // An identifier can only be one of these two compile-time constants. All
  // user-controlled values still use the driver's normal SQL parameters.
  const schema = sql.unsafe(mode === 'production' ? 'snxl_trivia' : 'snxl_trivia_preview');
  return { sql, schema, mode };
}
