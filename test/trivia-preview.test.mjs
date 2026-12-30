import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("private quiz PostgreSQL engine: attempt, deadline, duplicates, scoring and ranking", async () => {
  const db = new PGlite();
  try {
    const migration = await readFile(new URL("../db/trivia-preview.sql", import.meta.url), "utf8");
    await db.exec(migration);
    await db.exec(migration); // idempotency
    const play = async (u, action, position = null, question = null, option = null) =>
      (await db.query("select snxl_trivia_preview.play($1,$2,$3,$4,$5,$6) as state", ["private-preview-001", u, action, position, question, option])).rows[0].state;
    const getCorrect = async id => (await db.query("select correct_option from snxl_trivia_preview.questions where id=$1",[id])).rows[0].correct_option;
    const selectAnswer = async (u, state, correct = true) => {
      const correctId = await getCorrect(state.question.id);
      const option = correct ? correctId : state.question.options.find(o=>o.id!==correctId).id;
      return play(u,"answer",state.position,state.question.id,option);
    };
    assert.equal((await play("alice","status")).status,"ready");
    assert.equal((await db.query("select count(*) as n from snxl_trivia_preview.attempts")).rows[0].n,0);
    const [first, second] = await Promise.all([play("alice","start"),play("alice","start")]);
    assert.equal(first.status,"playing");
    assert.equal(second.position,1);
    assert.equal(first.question.id,second.question.id);
    assert.equal(first.deadlineMs,second.deadlineMs);
    assert.deepEqual(first.question.options,second.question.options);
    assert.equal(first.question.options.length,4);
    assert.deepEqual(Object.keys(first.question).sort(),["id","options","prompt"]);
    assert.equal((await db.query("select count(*) as n from snxl_trivia_preview.attempts")).rows[0].n,1);
    const invalid = await play("alice","answer",1,first.question.id,"invalid");
    assert.equal(invalid.position,1);
    assert.equal(invalid.outcome,"invalid");
    const next = await selectAnswer("alice",first);
    assert.equal(next.position,2);
    const replay = await selectAnswer("alice",first);
    assert.equal(replay.position,2);
    assert.equal(replay.outcome,"stale");
    assert.equal((await play("alice","status")).deadlineMs,next.deadlineMs);
    // Only in this ephemeral test: advance stored timestamps to simulate a timeout.
    await db.query("update snxl_trivia_preview.attempts set question_started_at=clock_timestamp()-interval '13 seconds' where user_id=$1",["alice"]);
    const late=await selectAnswer("alice",next);
    assert.equal(late.position,3);
    assert.equal(late.outcome,"timeout");
    const row= (await db.query("select score,elapsed_ms,responses from snxl_trivia_preview.attempts where user_id='alice'")).rows[0];
    assert.equal(row.score,1);
    assert.equal(row.responses[1].kind,"timeout");
    assert.equal(row.responses[1].ms,12000);
    let state=late;
    for(let i=0;i<3;i++) state=await selectAnswer("alice",state);
    assert.equal(state.status,"finished");
    assert.equal(state.score,4);
    assert.ok(state.elapsedMs>=12000);
    assert.equal(state.rank,1);
    assert.deepEqual(await play("alice","start"),state);
    let b=await play("bob","start");
    for(let i=0;i<5;i++) b=await selectAnswer("bob",b,i!==4);
    assert.equal(b.status,"finished");
    assert.equal(b.score,4);
    assert.ok(b.elapsedMs<state.elapsedMs);
    assert.equal(b.rank,1);
    assert.equal((await play("alice","status")).rank,2);
    let c=await play("carol","start");
    await db.query("update snxl_trivia_preview.attempts set question_started_at=clock_timestamp()-interval '65 seconds' where user_id=$1",["carol"]);
    c=await play("carol","status");
    assert.deepEqual([c.status,c.score,c.elapsedMs],["finished",0,60000]);
    await db.query("update snxl_trivia_preview.rounds set opens_at=clock_timestamp()-interval '2 days',closes_at=clock_timestamp()-interval '1 day'");
    assert.equal((await play("dave","start")).status,"closed");
    assert.equal((await play("alice","status")).status,"finished");
  } finally { await db.close(); }
});
