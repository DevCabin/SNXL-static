import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { newDraft, centralToISO } from '../lib/trivia/admin-types.ts';
const ddl = name=>readFile(new URL(`../db/${name}`,import.meta.url),'utf8');
test('official rules require five equal questions, record acceptance, and reject no-answer prize ranking', async()=>{
 const db=new PGlite();
 try {
  await db.exec(await ddl('trivia-production.sql'));
  const rules=await ddl('trivia-production-rules.sql');await db.exec(rules);await db.exec(rules);
  const id='contest-00000000-0000-4000-8000-000000000009';
  const questions=Array.from({length:6},(_,i)=>({prompt:`Synthetic prompt ${i}`,options:['One','Two','Three','Four'],correct:0}));
  const dates=newDraft();const future=centralToISO(dates.opens),close=centralToISO(dates.closes);
  const save=async qs=>(await db.query('SELECT snxl_trivia.save_draft($1,$2,$3,$4,$5,$6) AS ok',[id,'Test','test-prize',future,close,JSON.stringify(qs)])).rows[0].ok;
  const schedule=async()=>(await db.query('SELECT snxl_trivia.schedule_official_round($1) AS status',[id])).rows[0].status;
  assert.equal(await save(questions),true); assert.equal(await schedule(),'five_required');
  assert.equal(await save(questions.slice(0,5)),true); assert.equal(await schedule(),'scheduled');
  await db.query("UPDATE snxl_trivia.rounds SET opens_at=clock_timestamp()-interval '1 second' WHERE id=$1",[id]);
  const play=async(u,action,position=null,q=null,opt=null,version=null)=>(await db.query('SELECT snxl_trivia.play_official($1,$2,$3,$4,$5,$6,$7) AS state',[id,u,action,position,q,opt,version])).rows[0].state;
  assert.deepEqual(await play('alice','start'),{status:'eligibility_required'});
  assert.deepEqual(await play('alice','start',null,null,null,'old-version'),{status:'eligibility_required'});
  assert.equal((await db.query('SELECT count(*)::int AS n FROM snxl_trivia.attempts')).rows[0].n,0);
  const version='pilot-2027-v1';let alice=await play('alice','start',null,null,null,version);
  assert.equal(alice.status,'playing');
  const receipt=(await db.query("SELECT rules_version,rules_accepted_at=started_at AS same FROM snxl_trivia.attempts WHERE user_id='alice'")).rows[0];
  assert.deepEqual(receipt,{rules_version:version,same:true});
  await play('bob','start',null,null,null,version); const orders=(await db.query('SELECT question_ids FROM snxl_trivia.attempts ORDER BY user_id')).rows.map(r=>r.question_ids.sort());assert.deepEqual(orders[0],orders[1]);
  await db.query("UPDATE snxl_trivia.attempts SET question_started_at=clock_timestamp()-interval '61 seconds' WHERE user_id='bob'");
  await db.query('SELECT snxl_trivia.settle($1)',[id]); const b=await play('bob','status'); assert.equal(b.eligibleForPrize,false);assert.equal(b.rank,0);
  for(let i=0;i<5;i++)alice=await play('alice','answer',alice.position,alice.question.id,'b');
  assert.equal(alice.status,'finished');assert.equal(alice.score,0);assert.equal(alice.eligibleForPrize,true);assert.equal(alice.rank,1);assert.equal(alice.completed,1);
 }finally{await db.close()}
});
