import { test } from "node:test";
import assert from "node:assert/strict";
import { practiceQuestions, scorePractice } from "../data/challenges.ts";

test("practice contains five unique, valid questions across both universes", () => {
  assert.equal(practiceQuestions.length, 5);
  assert.equal(new Set(practiceQuestions.map(question => question.id)).size, 5);
  assert.equal(new Set(practiceQuestions.map(question => question.universe)).size, 2);
  for (const question of practiceQuestions) {
    assert.equal(question.options.length, 4);
    assert.ok(question.answer >= 0 && question.answer < question.options.length);
    assert.equal(new Set(question.options).size, 4);
  }
});

test("practice score counts correct answers and no unanswered questions", () => {
  const correct = practiceQuestions.map(question => question.answer);
  assert.equal(scorePractice(correct), 5);
  assert.equal(scorePractice([]), 0);
  assert.equal(scorePractice(correct.map(answer => (answer + 1) % 4)), 0);
  assert.equal(scorePractice(correct.slice(0, 3)), 3);
});
