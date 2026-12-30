-- Add official pilot eligibility receipt and equal question bank constraints.
-- Only on the dedicated production database. No sample data or entries inserted.
BEGIN;
ALTER TABLE snxl_trivia.rounds ADD COLUMN IF NOT EXISTS rules_version text NOT NULL DEFAULT 'pilot-2027-v1';
ALTER TABLE snxl_trivia.attempts ADD COLUMN IF NOT EXISTS rules_version text;
ALTER TABLE snxl_trivia.attempts ADD COLUMN IF NOT EXISTS rules_accepted_at timestamptz;
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='snxl_trivia.rounds'::regclass AND conname='official_five_questions') THEN
  ALTER TABLE snxl_trivia.rounds ADD CONSTRAINT official_five_questions CHECK (NOT scheduled OR jsonb_array_length(draft_questions)=5);
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='snxl_trivia.attempts'::regclass AND conname='eligibility_receipt_complete') THEN
  ALTER TABLE snxl_trivia.attempts ADD CONSTRAINT eligibility_receipt_complete CHECK ((rules_version IS NULL)=(rules_accepted_at IS NULL));
 END IF;
END $$;
-- Exact-five enforced before the underlying schedule operation; the table
-- constraint independently enforces it even with simultaneous updates.
CREATE OR REPLACE FUNCTION snxl_trivia.schedule_official_round(p_id text) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,snxl_trivia AS $$
DECLARE r rounds%ROWTYPE;
BEGIN
 PERFORM pg_advisory_xact_lock(281204123);
 SELECT * INTO r FROM rounds WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR r.scheduled THEN RETURN 'locked'; END IF;
 IF jsonb_array_length(r.draft_questions)<>5 OR r.rules_version<>'pilot-2027-v1' THEN RETURN 'five_required'; END IF;
 IF extract(isodow FROM r.opens_at AT TIME ZONE 'America/Chicago')<>1 OR (r.opens_at AT TIME ZONE 'America/Chicago')::time<>time '09:00' OR (r.closes_at AT TIME ZONE 'America/Chicago')<>(r.opens_at AT TIME ZONE 'America/Chicago')+interval '6 days 9 hours' THEN RETURN 'weekly_dates'; END IF;
 RETURN schedule_round(p_id);
END $$;
REVOKE ALL ON FUNCTION snxl_trivia.schedule_official_round(text) FROM PUBLIC;
-- The same transaction creates the attempt and records the exact eligibility
-- self-attestation/version. Requests that do not accept the rules cannot start.
CREATE OR REPLACE FUNCTION snxl_trivia.play_official(p_round text,p_user text,p_action text,p_position integer,p_question text,p_option text,p_accepted_version text) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,snxl_trivia AS $$
DECLARE r rounds%ROWTYPE; a attempts%ROWTYPE; v_state jsonb; v_rank integer; v_total integer; v_answered boolean;
BEGIN
 SELECT * INTO r FROM rounds WHERE id=p_round AND scheduled;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','closed'); END IF;
 IF p_action='start' AND (p_accepted_version IS NULL OR p_accepted_version<>r.rules_version) THEN
   RETURN jsonb_build_object('status','eligibility_required');
 END IF;
 IF p_action<>'start' AND EXISTS (SELECT 1 FROM attempts WHERE round_id=p_round AND user_id=p_user AND (rules_version IS NULL OR rules_version<>r.rules_version OR rules_accepted_at IS NULL)) THEN
   RETURN jsonb_build_object('status','eligibility_required');
 END IF;
 v_state:=play(p_round,p_user,p_action,p_position,p_question,p_option);
 IF p_action='start' AND v_state->>'status' IN ('playing','finished') THEN
   UPDATE attempts SET rules_version=r.rules_version,rules_accepted_at=started_at
    WHERE round_id=p_round AND user_id=p_user AND rules_version IS NULL AND rules_accepted_at IS NULL;
 END IF;
 IF v_state->>'status'='finished' THEN
   SELECT * INTO a FROM attempts WHERE round_id=p_round AND user_id=p_user;
   v_answered:=EXISTS (SELECT 1 FROM jsonb_array_elements(a.responses) v WHERE v->>'kind'='answer');
   SELECT count(*)::integer INTO v_total FROM attempts x WHERE x.round_id=p_round AND x.finished_at IS NOT NULL AND x.rules_version=r.rules_version AND x.rules_accepted_at IS NOT NULL AND EXISTS(SELECT 1 FROM jsonb_array_elements(x.responses) v WHERE v->>'kind'='answer');
   IF v_answered THEN
     SELECT 1+count(*) INTO v_rank FROM attempts x WHERE x.round_id=p_round AND x.finished_at IS NOT NULL AND x.rules_version=r.rules_version AND x.rules_accepted_at IS NOT NULL AND EXISTS(SELECT 1 FROM jsonb_array_elements(x.responses) v WHERE v->>'kind'='answer') AND (x.score>a.score OR (x.score=a.score AND x.finished_at<a.finished_at));
   ELSE v_rank:=0; END IF;
   v_state:=v_state||jsonb_build_object('eligibleForPrize',v_answered,'rank',v_rank,'completed',v_total);
 END IF;
 RETURN v_state;
END $$;
REVOKE ALL ON FUNCTION snxl_trivia.play_official(text,text,text,integer,text,text,text) FROM PUBLIC;
COMMIT;
