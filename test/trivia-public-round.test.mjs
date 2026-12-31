import test from 'node:test';
import assert from 'node:assert/strict';
import { getRoundStatus } from '../lib/trivia/public-round.ts';

const opens='2027-01-04T15:00:00.000Z', closes='2027-01-11T00:00:00.000Z';
test('scheduled rounds use server time and enforce the final-minute start cutoff',()=>{
  const start=Date.parse(opens), end=Date.parse(closes);
  assert.equal(getRoundStatus(opens,closes,start-1),'upcoming');
  assert.equal(getRoundStatus(opens,closes,start),'open');
  assert.equal(getRoundStatus(opens,closes,end-60000),'open');
  assert.equal(getRoundStatus(opens,closes,end-59999),'ending');
  assert.equal(getRoundStatus(opens,closes,end),null);
  assert.equal(getRoundStatus(opens,closes,end+1),null);
});
test('invalid schedules do not advertise a contest',()=>{
  assert.equal(getRoundStatus('bad',closes,Date.now()),null);
  assert.equal(getRoundStatus(opens,closes,NaN),null);
  assert.equal(getRoundStatus(closes,opens,Date.now()),null);
});
