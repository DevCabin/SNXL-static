-- Initial production schema: empty, with no seeded rounds, questions, or attempts.
-- Run only against the separate SNXL production database.
BEGIN;
CREATE SCHEMA IF NOT EXISTS snxl_trivia;
REVOKE ALL ON SCHEMA snxl_trivia FROM PUBLIC;
CREATE TABLE IF NOT EXISTS snxl_trivia.rounds (
  id text PRIMARY KEY, opens_at timestamptz NOT NULL, closes_at timestamptz NOT NULL,
  CHECK (closes_at > opens_at)
);
CREATE TABLE IF NOT EXISTS snxl_trivia.questions (
  round_id text NOT NULL REFERENCES snxl_trivia.rounds(id),
  id text NOT NULL, prompt text NOT NULL, options jsonb NOT NULL, correct_option text NOT NULL,
  PRIMARY KEY (round_id, id),
  CHECK (jsonb_typeof(options) = 'object' AND options ? correct_option)
);
CREATE TABLE IF NOT EXISTS snxl_trivia.attempts (
  round_id text NOT NULL REFERENCES snxl_trivia.rounds(id),
  user_id text NOT NULL,
  started_at timestamptz NOT NULL,
  question_started_at timestamptz NOT NULL,
  question_ids text[] NOT NULL CHECK (cardinality(question_ids) = 5),
  option_orders jsonb NOT NULL,
  position integer NOT NULL DEFAULT 1 CHECK (position BETWEEN 1 AND 6),
  score integer NOT NULL DEFAULT 0 CHECK (score BETWEEN 0 AND 5),
  elapsed_ms integer NOT NULL DEFAULT 0 CHECK (elapsed_ms BETWEEN 0 AND 60000),
  responses jsonb NOT NULL DEFAULT '[]'::jsonb,
  finished_at timestamptz,
  PRIMARY KEY (round_id, user_id),
  CHECK ((position = 6) = (finished_at IS NOT NULL)),
  CHECK (jsonb_array_length(responses) = position - 1)
);
CREATE INDEX IF NOT EXISTS trivia_rank_idx ON snxl_trivia.attempts
  (round_id, score DESC, elapsed_ms ASC) WHERE finished_at IS NOT NULL;
CREATE OR REPLACE FUNCTION snxl_trivia.play(
  p_round text, p_user text, p_action text, p_position integer DEFAULT NULL,
  p_question text DEFAULT NULL, p_option text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, snxl_trivia AS $$
DECLARE
  r rounds%ROWTYPE;
  a attempts%ROWTYPE;
  q questions%ROWTYPE;
  v_now timestamptz;
  v_deadline timestamptz;
  v_ms integer;
  v_outcome text := 'state';
  v_ids text[];
  v_orders jsonb;
  v_choices jsonb;
  v_correct boolean;
  v_rank integer;
  v_total integer;
BEGIN
  IF p_user IS NULL OR p_user = '' OR p_action IS NULL OR p_action NOT IN ('status','start','answer') THEN
    RAISE EXCEPTION 'Invalid contest request';
  END IF;
  SELECT * INTO r FROM rounds WHERE id = p_round;
  IF NOT FOUND THEN RETURN jsonb_build_object('status','closed'); END IF;
  v_now := clock_timestamp();
  IF p_action = 'start' AND v_now >= r.opens_at AND v_now + interval '60 seconds' <= r.closes_at THEN
    SELECT array_agg(id ORDER BY random_order) INTO v_ids
      FROM (SELECT id, random() AS random_order FROM questions WHERE round_id = r.id ORDER BY random_order LIMIT 5) picked;
    IF cardinality(v_ids) = 5 THEN
      SELECT jsonb_object_agg(qs.id, (SELECT jsonb_agg(k ORDER BY random()) FROM jsonb_object_keys(qs.options) k))
      INTO v_orders FROM questions qs WHERE qs.round_id = r.id AND qs.id = ANY(v_ids);
      -- Only the first request can insert, including simultaneous tabs.
      INSERT INTO attempts (round_id,user_id,started_at,question_started_at,question_ids,option_orders)
      VALUES (r.id,p_user,clock_timestamp(),clock_timestamp(),v_ids,v_orders)
      ON CONFLICT (round_id,user_id) DO NOTHING;
    END IF;
  END IF;
  SELECT * INTO a FROM attempts WHERE round_id = r.id AND user_id = p_user FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', CASE WHEN v_now >= r.opens_at AND v_now + interval '60 seconds' <= r.closes_at THEN 'ready' ELSE 'closed' END);
  END IF;
  -- Advance all expired slots based on their original deadlines, never on a refresh.
  v_now := clock_timestamp();
  WHILE a.position <= 5 AND v_now >= a.question_started_at + interval '12 seconds' LOOP
    a.responses := a.responses || jsonb_build_array(jsonb_build_object('question',a.question_ids[a.position],'kind','timeout','ms',12000));
    a.elapsed_ms := a.elapsed_ms + 12000;
    a.question_started_at := a.question_started_at + interval '12 seconds';
    a.position := a.position + 1;
    v_outcome := 'timeout';
    IF a.position = 6 THEN a.finished_at := a.question_started_at; END IF;
  END LOOP;
  IF p_action = 'answer' AND a.position <= 5
       AND p_position = a.position AND p_question = a.question_ids[a.position] THEN
    SELECT * INTO q FROM questions WHERE round_id = r.id AND id = a.question_ids[a.position];
    IF q.options ? p_option THEN
      v_now := clock_timestamp();
      v_deadline := a.question_started_at + interval '12 seconds';
      IF v_now < v_deadline THEN
        v_ms := greatest(0, least(12000, floor(extract(epoch FROM (v_now - a.question_started_at))*1000)::integer));
        v_correct := q.correct_option = p_option;
        a.responses := a.responses || jsonb_build_array(jsonb_build_object('question',q.id,'kind','answer','option',p_option,'ms',v_ms));
        a.score := a.score + CASE WHEN v_correct THEN 1 ELSE 0 END;
        a.elapsed_ms := a.elapsed_ms + v_ms;
        a.question_started_at := v_now;
        a.position := a.position + 1;
        v_outcome := 'accepted';
        IF a.position = 6 THEN a.finished_at := v_now; END IF;
      ELSE v_outcome := 'stale'; END IF;
    ELSE v_outcome := 'invalid'; END IF;
  ELSIF p_action = 'answer' AND v_outcome <> 'timeout' THEN v_outcome := 'stale';
  END IF;
  UPDATE attempts SET position=a.position,score=a.score,elapsed_ms=a.elapsed_ms,
    responses=a.responses,question_started_at=a.question_started_at,finished_at=a.finished_at
  WHERE round_id=r.id AND user_id=p_user;
  IF a.position = 6 THEN
    -- Equal scores and times share a rank. No names/emails exposed.
    SELECT 1+count(*) INTO v_rank FROM attempts WHERE round_id=r.id AND finished_at IS NOT NULL
      AND (score > a.score OR (score = a.score AND elapsed_ms < a.elapsed_ms));
    SELECT count(*) INTO v_total FROM attempts WHERE round_id=r.id AND finished_at IS NOT NULL;
    RETURN jsonb_build_object('status','finished','score',a.score,'elapsedMs',a.elapsed_ms,'rank',v_rank,'completed',v_total);
  END IF;
  SELECT * INTO q FROM questions WHERE round_id=r.id AND id=a.question_ids[a.position];
  SELECT jsonb_agg(jsonb_build_object('id',choice,'text',q.options->>choice) ORDER BY ord)
    INTO v_choices FROM jsonb_array_elements_text(a.option_orders->q.id) WITH ORDINALITY AS choices(choice,ord);
  RETURN jsonb_build_object('status','playing','position',a.position,'question',jsonb_build_object('id',q.id,'prompt',q.prompt,'options',v_choices),
    'serverNowMs',floor(extract(epoch FROM clock_timestamp())*1000)::bigint,
    'deadlineMs',floor(extract(epoch FROM (a.question_started_at + interval '12 seconds'))*1000)::bigint,'outcome',v_outcome);
END;
$$;
REVOKE ALL ON ALL TABLES IN SCHEMA snxl_trivia FROM PUBLIC;
REVOKE ALL ON FUNCTION snxl_trivia.play(text,text,text,integer,text,text) FROM PUBLIC;
ALTER TABLE snxl_trivia.rounds ADD COLUMN IF NOT EXISTS title text NOT NULL DEFAULT '';
ALTER TABLE snxl_trivia.rounds ADD COLUMN IF NOT EXISTS prize_handle text NOT NULL DEFAULT '';
ALTER TABLE snxl_trivia.rounds ADD COLUMN IF NOT EXISTS scheduled boolean NOT NULL DEFAULT false;
ALTER TABLE snxl_trivia.rounds ADD COLUMN IF NOT EXISTS draft_questions jsonb NOT NULL DEFAULT '[]'::jsonb;
CREATE INDEX IF NOT EXISTS trivia_completion_rank_idx ON snxl_trivia.attempts
  (round_id, score DESC, finished_at ASC) WHERE finished_at IS NOT NULL;
CREATE TABLE IF NOT EXISTS snxl_trivia.generation_quota (
  day date PRIMARY KEY, calls integer NOT NULL CHECK (calls BETWEEN 1 AND 5)
);
REVOKE ALL ON snxl_trivia.generation_quota FROM PUBLIC;
-- Update the existing tested function without changing its timer logic.
DO $upgrade$
DECLARE def text;
BEGIN
  def := pg_get_functiondef('snxl_trivia.play(text,text,text,integer,text,text)'::regprocedure);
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
REVOKE ALL ON FUNCTION snxl_trivia.play(text,text,text,integer,text,text) FROM PUBLIC;
-- Settle abandoned attempts only after their remaining 12-second slots expired.
CREATE OR REPLACE FUNCTION snxl_trivia.settle(p_round text) RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,snxl_trivia AS $$
  UPDATE attempts a SET
    responses = a.responses || (SELECT jsonb_agg(jsonb_build_object('question', a.question_ids[i], 'kind','timeout','ms',12000) ORDER BY i) FROM generate_series(a.position,5) AS i),
    elapsed_ms = a.elapsed_ms + (6-a.position)*12000,
    finished_at = a.question_started_at + (6-a.position)*interval '12 seconds',
    question_started_at = a.question_started_at + (6-a.position)*interval '12 seconds',
    position = 6
  WHERE a.round_id=p_round AND a.finished_at IS NULL
    AND a.question_started_at + (6-a.position)*interval '12 seconds' <= clock_timestamp();
$$;
REVOKE ALL ON FUNCTION snxl_trivia.settle(text) FROM PUBLIC;
-- Save is allowed on a draft only; generated content remains private.
CREATE OR REPLACE FUNCTION snxl_trivia.save_draft(p_id text,p_title text,p_prize text,p_open timestamptz,p_close timestamptz,p_questions jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,snxl_trivia AS $$
BEGIN
  IF p_id !~ '^contest-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' OR jsonb_typeof(p_questions)<>'array'
    OR jsonb_array_length(p_questions)>30 OR p_close <= p_open OR char_length(p_title)>160 OR char_length(p_prize)>160 THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock(281204123);
  INSERT INTO rounds(id,title,prize_handle,opens_at,closes_at,scheduled,draft_questions)
    VALUES (p_id,p_title,p_prize,p_open,p_close,false,p_questions)
  ON CONFLICT(id) DO UPDATE SET title=excluded.title,prize_handle=excluded.prize_handle,
    opens_at=excluded.opens_at,closes_at=excluded.closes_at,draft_questions=excluded.draft_questions
    WHERE NOT rounds.scheduled AND NOT EXISTS (SELECT 1 FROM attempts a WHERE a.round_id=p_id);
  RETURN FOUND;
END $$;
CREATE OR REPLACE FUNCTION snxl_trivia.schedule_round(p_id text) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,snxl_trivia AS $$
DECLARE r rounds%ROWTYPE; q jsonb; i integer := 0; opts jsonb; opt text;
BEGIN
  PERFORM pg_advisory_xact_lock(281204123);
  SELECT * INTO r FROM rounds WHERE id=p_id FOR UPDATE;
  IF NOT FOUND OR r.scheduled THEN RETURN 'locked'; END IF;
  IF r.opens_at<=clock_timestamp() OR r.closes_at-r.opens_at<interval '60 seconds' OR r.closes_at-r.opens_at>interval '7 days' THEN RETURN 'dates'; END IF;
  IF btrim(r.title)='' OR btrim(r.prize_handle)='' OR jsonb_array_length(r.draft_questions)<5 OR jsonb_array_length(r.draft_questions)>30 THEN RETURN 'incomplete'; END IF;
  IF EXISTS (SELECT 1 FROM rounds other WHERE other.scheduled AND other.opens_at<r.closes_at AND other.closes_at>r.opens_at) THEN RETURN 'overlap'; END IF;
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
CREATE OR REPLACE FUNCTION snxl_trivia.unschedule_round(p_id text) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,snxl_trivia AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(281204123);
  UPDATE rounds SET scheduled=false WHERE id=p_id
    AND scheduled AND opens_at>clock_timestamp() AND NOT EXISTS (SELECT 1 FROM attempts a WHERE a.round_id=p_id);
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION snxl_trivia.save_draft(text,text,text,timestamptz,timestamptz,jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION snxl_trivia.schedule_round(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION snxl_trivia.unschedule_round(text) FROM PUBLIC;
COMMIT;
