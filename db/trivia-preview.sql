-- Private, no-prize prototype. Never run automatically on production.
BEGIN;
CREATE SCHEMA IF NOT EXISTS snxl_trivia_preview;
REVOKE ALL ON SCHEMA snxl_trivia_preview FROM PUBLIC;
CREATE TABLE IF NOT EXISTS snxl_trivia_preview.rounds (
  id text PRIMARY KEY, opens_at timestamptz NOT NULL, closes_at timestamptz NOT NULL,
  CHECK (closes_at > opens_at)
);
CREATE TABLE IF NOT EXISTS snxl_trivia_preview.questions (
  round_id text NOT NULL REFERENCES snxl_trivia_preview.rounds(id),
  id text NOT NULL, prompt text NOT NULL, options jsonb NOT NULL, correct_option text NOT NULL,
  PRIMARY KEY (round_id, id),
  CHECK (jsonb_typeof(options) = 'object' AND options ? correct_option)
);
CREATE TABLE IF NOT EXISTS snxl_trivia_preview.attempts (
  round_id text NOT NULL REFERENCES snxl_trivia_preview.rounds(id),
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
CREATE INDEX IF NOT EXISTS preview_rank_idx ON snxl_trivia_preview.attempts
  (round_id, score DESC, elapsed_ms ASC) WHERE finished_at IS NOT NULL;
INSERT INTO snxl_trivia_preview.rounds (id, opens_at, closes_at)
VALUES ('private-preview-001', clock_timestamp(), clock_timestamp() + interval '7 days')
ON CONFLICT DO NOTHING;
-- Synthetic warm-up bank. Not the official contest questions.
INSERT INTO snxl_trivia_preview.questions (round_id, id, prompt, options, correct_option) VALUES
('private-preview-001','p01','Which planet is known as the Red Planet?','{"a":"Earth","b":"Mars","c":"Venus","d":"Neptune"}','b'),
('private-preview-001','p02','What is Earth’s natural satellite?','{"a":"The Moon","b":"Titan","c":"Europa","d":"Phobos"}','a'),
('private-preview-001','p03','Which object is at the center of our solar system?','{"a":"Jupiter","b":"The Moon","c":"The Sun","d":"Saturn"}','c'),
('private-preview-001','p04','Which of these is a gas giant?','{"a":"Mercury","b":"Earth","c":"Mars","d":"Jupiter"}','d'),
('private-preview-001','p05','Which direction is opposite to north?','{"a":"East","b":"South","c":"West","d":"Up"}','b'),
('private-preview-001','p06','Which of these is a unit of distance?','{"a":"Kelvin","b":"Watt","c":"Light-year","d":"Second"}','c'),
('private-preview-001','p07','Which telescope was launched before the James Webb Space Telescope?','{"a":"Hubble","b":"James Webb","c":"None of these","d":"Both at once"}','a'),
('private-preview-001','p08','How many legs does an ordinary spider have?','{"a":"Four","b":"Six","c":"Ten","d":"Eight"}','d')
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION snxl_trivia_preview.play(
  p_round text, p_user text, p_action text, p_position integer DEFAULT NULL,
  p_question text DEFAULT NULL, p_option text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, snxl_trivia_preview AS $$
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
    RAISE EXCEPTION 'Invalid preview request';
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
REVOKE ALL ON ALL TABLES IN SCHEMA snxl_trivia_preview FROM PUBLIC;
REVOKE ALL ON FUNCTION snxl_trivia_preview.play(text,text,text,integer,text,text) FROM PUBLIC;
COMMIT;
