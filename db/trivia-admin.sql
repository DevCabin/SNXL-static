-- Additive migration for dedicated private Neon preview, never live production.
BEGIN;
ALTER TABLE snxl_trivia_preview.rounds ADD COLUMN IF NOT EXISTS title text NOT NULL DEFAULT 'Sample shootout';
ALTER TABLE snxl_trivia_preview.rounds ADD COLUMN IF NOT EXISTS prize_handle text NOT NULL DEFAULT '';
ALTER TABLE snxl_trivia_preview.rounds ADD COLUMN IF NOT EXISTS scheduled boolean NOT NULL DEFAULT true;
ALTER TABLE snxl_trivia_preview.rounds ADD COLUMN IF NOT EXISTS draft_questions jsonb NOT NULL DEFAULT '[]'::jsonb;
CREATE INDEX IF NOT EXISTS preview_completion_rank_idx ON snxl_trivia_preview.attempts
  (round_id, score DESC, finished_at ASC) WHERE finished_at IS NOT NULL;
CREATE TABLE IF NOT EXISTS snxl_trivia_preview.generation_quota (
  day date PRIMARY KEY, calls integer NOT NULL CHECK (calls BETWEEN 1 AND 5)
);
REVOKE ALL ON snxl_trivia_preview.generation_quota FROM PUBLIC;
-- Update the existing tested function without changing its timer logic.
DO $upgrade$
DECLARE def text;
BEGIN
  def := pg_get_functiondef('snxl_trivia_preview.play(text,text,text,integer,text,text)'::regprocedure);
  IF strpos(def, 'elapsed_ms < a.elapsed_ms') > 0 THEN
    def := replace(def, 'elapsed_ms < a.elapsed_ms', 'finished_at < a.finished_at');
  ELSIF strpos(def, 'finished_at < a.finished_at') = 0 THEN
    RAISE EXCEPTION 'Unexpected play ranking definition';
  END IF;
  IF strpos(def, 'WHERE id = p_round AND scheduled') = 0 THEN
    IF strpos(def, 'WHERE id = p_round;') = 0 THEN RAISE EXCEPTION 'Unexpected round guard'; END IF;
    def := replace(def, 'WHERE id = p_round;', 'WHERE id = p_round AND scheduled;');
  END IF;
  EXECUTE def;
END $upgrade$;
REVOKE ALL ON FUNCTION snxl_trivia_preview.play(text,text,text,integer,text,text) FROM PUBLIC;
-- Settle abandoned attempts only after their remaining 12-second slots expired.
CREATE OR REPLACE FUNCTION snxl_trivia_preview.settle(p_round text) RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,snxl_trivia_preview AS $$
  UPDATE attempts a SET
    responses = a.responses || (SELECT jsonb_agg(jsonb_build_object('question', a.question_ids[i], 'kind','timeout','ms',12000) ORDER BY i) FROM generate_series(a.position,5) AS i),
    elapsed_ms = a.elapsed_ms + (6-a.position)*12000,
    finished_at = a.question_started_at + (6-a.position)*interval '12 seconds',
    question_started_at = a.question_started_at + (6-a.position)*interval '12 seconds',
    position = 6
  WHERE a.round_id=p_round AND a.finished_at IS NULL
    AND a.question_started_at + (6-a.position)*interval '12 seconds' <= clock_timestamp();
$$;
REVOKE ALL ON FUNCTION snxl_trivia_preview.settle(text) FROM PUBLIC;
-- Save is allowed on a draft only; generated content remains private.
CREATE OR REPLACE FUNCTION snxl_trivia_preview.save_draft(p_id text,p_title text,p_prize text,p_open timestamptz,p_close timestamptz,p_questions jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,snxl_trivia_preview AS $$
BEGIN
  IF p_id !~ '^preview-[0-9a-f-]{36}$' OR jsonb_typeof(p_questions)<>'array'
    OR jsonb_array_length(p_questions)>30 OR p_close <= p_open OR char_length(p_title)>160 OR char_length(p_prize)>160 THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock(281204123);
  INSERT INTO rounds(id,title,prize_handle,opens_at,closes_at,scheduled,draft_questions)
    VALUES (p_id,p_title,p_prize,p_open,p_close,false,p_questions)
  ON CONFLICT(id) DO UPDATE SET title=excluded.title,prize_handle=excluded.prize_handle,
    opens_at=excluded.opens_at,closes_at=excluded.closes_at,draft_questions=excluded.draft_questions
    WHERE NOT rounds.scheduled AND NOT EXISTS (SELECT 1 FROM attempts a WHERE a.round_id=p_id);
  RETURN FOUND;
END $$;
CREATE OR REPLACE FUNCTION snxl_trivia_preview.schedule_round(p_id text) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,snxl_trivia_preview AS $$
DECLARE r rounds%ROWTYPE; q jsonb; i integer := 0; opts jsonb; opt text;
BEGIN
  PERFORM pg_advisory_xact_lock(281204123);
  SELECT * INTO r FROM rounds WHERE id=p_id AND id<>'private-preview-001' FOR UPDATE;
  IF NOT FOUND OR r.scheduled THEN RETURN 'locked'; END IF;
  IF r.opens_at<=clock_timestamp() OR r.closes_at-r.opens_at<interval '60 seconds' OR r.closes_at-r.opens_at>interval '7 days' THEN RETURN 'dates'; END IF;
  IF btrim(r.title)='' OR btrim(r.prize_handle)='' OR jsonb_array_length(r.draft_questions)<5 OR jsonb_array_length(r.draft_questions)>30 THEN RETURN 'incomplete'; END IF;
  IF EXISTS (SELECT 1 FROM rounds other WHERE other.scheduled AND other.id<>'private-preview-001' AND other.opens_at<r.closes_at AND other.closes_at>r.opens_at) THEN RETURN 'overlap'; END IF;
  -- Every question needs one unambiguous selected option and four different choices.
  FOR q IN SELECT value FROM jsonb_array_elements(r.draft_questions) LOOP
    opts:=q->'options';
    IF coalesce(btrim(q->>'prompt'),'')='' OR jsonb_typeof(opts)<>'array' OR jsonb_array_length(opts)<>4 OR coalesce(q->>'correct','') !~ '^[0-3]$' THEN RETURN 'incomplete'; END IF;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements_text(opts) o WHERE btrim(o)='') OR (SELECT count(DISTINCT lower(btrim(o))) FROM jsonb_array_elements_text(opts) o)<>4 THEN RETURN 'incomplete'; END IF;
  END LOOP;
  IF (SELECT count(DISTINCT lower(btrim(value->>'prompt'))) FROM jsonb_array_elements(r.draft_questions))<>jsonb_array_length(r.draft_questions) THEN RETURN 'duplicate'; END IF;
  IF EXISTS (SELECT 1 FROM attempts WHERE round_id=p_id) THEN RETURN 'locked'; END IF;
  DELETE FROM questions WHERE round_id=p_id;
  FOR q IN SELECT value FROM jsonb_array_elements(r.draft_questions) LOOP
    i:=i+1; opts:=q->'options'; opt:=chr(97+(q->>'correct')::integer);
    INSERT INTO questions(round_id,id,prompt,options,correct_option)
    VALUES (p_id,'q'||i,q->>'prompt',jsonb_build_object('a',opts->>0,'b',opts->>1,'c',opts->>2,'d',opts->>3),opt);
  END LOOP;
  UPDATE rounds SET scheduled=true WHERE id=p_id;
  RETURN 'scheduled';
END $$;
CREATE OR REPLACE FUNCTION snxl_trivia_preview.unschedule_round(p_id text) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,snxl_trivia_preview AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(281204123);
  UPDATE rounds SET scheduled=false WHERE id=p_id AND id<>'private-preview-001'
    AND scheduled AND opens_at>clock_timestamp() AND NOT EXISTS (SELECT 1 FROM attempts a WHERE a.round_id=p_id);
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION snxl_trivia_preview.save_draft(text,text,text,timestamptz,timestamptz,jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION snxl_trivia_preview.schedule_round(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION snxl_trivia_preview.unschedule_round(text) FROM PUBLIC;
COMMIT;
