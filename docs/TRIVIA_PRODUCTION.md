# Production trivia rollout (locked by default)

Preview and production use separate Neon projects and separate session keys.
- Preview: `snxl_trivia_preview` schema; sample-only fallback; `preview-` round IDs.
- Production: `snxl_trivia` schema; no sample data, `contest-` round IDs. Apply `db/trivia-production.sql`, then `db/trivia-production-rules.sql`, to the dedicated production database only. Do not apply or copy preview migrations or player data to production. The migration is transactional and creates empty tables, with schema/table/function privileges revoked from PUBLIC.
- Configure `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, `SNXL_TRIVIA_ADMIN_EMAIL` in Vercel's production scope only. Do not commit their values. Use only the canonical trusted origin in Neon and production Google OAuth credentials. Keep OAuth testing restricted until the brand/privacy requirements are met.
- Production sign-in is disabled unless `SNXL_TRIVIA_AUTH_ENABLED=1`. That flag opens sign-in and permits the verified Google owner to create draft rounds; it does not accept entries or allow scheduling.
- Separately, `SNXL_TRIVIA_CONTEST_ENABLED=1` permits official scheduled rounds and timed entries. Keep it unset until the owner approves rules, eligibility, prize fulfillment, privacy and production checks; do not promote a stage with this flag on before then. Preview protection remains mandatory.
- Official entries record the accepted pilot rules version and server timestamp; each official round must use exactly five reviewed questions. The approved-prize allowlist (`SNXL_TRIVIA_APPROVED_PRIZES`, comma-separated handles, production only) defaults empty; do not add a product before verifying fulfillment and commercial rights. No automatic winner notification or prize fulfillment. Rankings are highest score then earliest server finish; review eligibility, exact ties and zero-answer attempts manually.

## Verification

`npm run test:trivia` exercises launch gates, request sizes, preview timers/ranks, and the empty production schema with synthetic in-memory test rounds only. `npm run build` and TypeScript must pass. Verify production off-state endpoints fail closed, protected preview still works, then test the branded Google session and owner-only admin before accepting entries.

## Still required before accepting real entries

The owner approved the pilot eligibility, scoring, timing and prize/coupon structure. Review the drafted rules and self-attestation flow, verify sponsor identification and applicable state promotion requirements, confirm prize/coupon fulfillment and rights, data retention/deletion workflow, rate/spend controls, branded Google approval, and the reviewed real question bank. No real entries or prizes should be enabled until these are signed off.
