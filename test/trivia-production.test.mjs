import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('production starts empty and accepts only scheduled real rounds', async () => {
  const db = new PGlite();
  try {
    const ddl = await readFile(new URL('../db/trivia-production.sql', import.meta.url), 'utf8');
    await db.exec(ddl);
    await db.exec(ddl);
    for (const table of ['rounds','questions','attempts','generation_quota']) {
      assert.equal((await db.query(`SELECT count(*)::int AS n FROM snxl_trivia.${table}`)).rows[0].n, 0);
    }
    const id = 'contest-00000000-0000-4000-8000-000000000001';
    const questions = Array.from({length:5}, (_, i) => ({prompt:`Test prompt ${i}`, options:['One','Two','Three','Four'],correct:0}));
    const future = new Date(Date.now()+3600000).toISOString(), close = new Date(Date.now()+86400000).toISOString();
    const save = async (id) => (await db.query('SELECT snxl_trivia.save_draft($1,$2,$3,$4,$5,$6) AS ok',[id,'Test round','test-prize',future,close,JSON.stringify(questions)])).rows[0].ok;
    const play = async (id,user,action,position=null,question=null,option=null) => (await db.query('SELECT snxl_trivia.play($1,$2,$3,$4,$5,$6) AS state',[id,user,action,position,question,option])).rows[0].state;
    assert.equal(await save('private-preview-001'),false);
    assert.deepEqual(await play('private-preview-001','tester','start'),{status:'closed'});
    assert.equal(await save(id),true);
    assert.deepEqual(await play(id,'tester','start'),{status:'closed'});
    assert.equal((await db.query('SELECT snxl_trivia.schedule_round($1) AS status',[id])).rows[0].status,'scheduled');
    assert.deepEqual(await play(id,'tester','start'),{status:'closed'});
    await db.query("UPDATE snxl_trivia.rounds SET opens_at=clock_timestamp()-interval '1 second' WHERE id=$1",[id]);
    let state=await play(id,'tester','start');
    assert.equal(state.status,'playing');
    assert.deepEqual(Object.keys(state.question).sort(),['id','options','prompt']);
    const repeated = await play(id,'tester','start');
    assert.equal(repeated.deadlineMs,state.deadlineMs);
    assert.deepEqual(repeated.question,state.question);
    for(let i=0;i<5;i++) state=await play(id,'tester','answer',state.position,state.question.id,'a');
    assert.equal(state.status,'finished');
    assert.equal(state.score,5);
    assert.equal(state.rank,1);
    assert.deepEqual(await play(id,'tester','start'),state);
    assert.equal((await db.query('SELECT COUNT(*)::int AS n FROM snxl_trivia.attempts')).rows[0].n,1);
  } finally { await db.close(); }
});
