# Private timed quiz reference

The private round is enabled only on Vercel Preview with Neon Auth and a DATABASE_URL; production routes return 404. Keep the free, untimed practice quiz separate. This prototype is not a prize contest.

- Open `/challenge/shootout` from the protected preview, log in with Google and choose Start. Start creates one record keyed by round and authenticated user. A verified Google-linked account is required on the API.
- Migrate the dedicated **preview** database via `db/trivia-preview.sql`; do not run against a production storefront database. Migration is idempotent. The opening sample round lasts seven days from creation and stops accepting new attempts one minute before closing.
- Server/DB alone determine question assignment, options, deadlines and correctness. Each answer or timeout advances to the next question; previous question IDs/positions cannot submit again. Closing/refreshing/tabs do not reset question deadlines. Timeout contributes 12,000 ms, answers use DB elapsed time. No answer key is returned.
- Completed attempts rank by score descending then earliest server completion timestamp ascending. Exact timestamps share rank. Results show only the authenticated user's score, time, rank and finished count. No personal information appears on the leaderboard.
- Start/status/answer are same-origin JSON POST requests, and session checks happen server-side.
- Run `npm run test:trivia` for the PostgreSQL-compatible local engine regression suite. It uses disposable PGlite data only, including simulated timeout timestamps. `npm run build` type-checks and builds the app.
- Before public launch: use brand-owned Google OAuth credentials, a production-specific round and data store/permissions, official rules and exact-tie prize policy, eligibility and fulfillment, verified question bank, abuse controls and determine abandoned-entry prize eligibility. The operator results view settles expired attempts before ranking. Server timing still includes network/server delay; cannot guarantee against second-device lookups or multiple accounts. Do not use the preview question set as an official contest.

## Owner control panel

Migrate the existing preview DB with `db/trivia-admin.sql`. Configure `SNXL_TRIVIA_ADMIN_EMAIL` as a sensitive Preview-only owner email, never commit it. Use `/challenge/admin` to create and save a draft, choose a product and Central opening/closing time, then review and schedule a protected test round. The default entrant route selects an open scheduled round (sample fallback); each round also has a fixed preview link. Scheduled rounds cannot be edited; unopened no-entry rounds may return to draft. No prize is awarded or email sent.

The optional AI button uses Gemini 2.5 Flash Lite via Vercel OIDC and request-level zero-data-retention/no-training restrictions. Its only inputs are theme, difficulty and count, never player identity or existing answer bank. Maximum five calls per day, at most 3,000 output tokens per call, no retry or fallback to a different model. Estimated per-call input/output cost is negligible but provider availability and credits apply. AI output is a suggestion until reviewed; never put official question banks in the public repository.
