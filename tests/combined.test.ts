import { test } from "node:test";
import assert from "node:assert/strict";
import { verified } from "../lib/facts";
import { passage } from "../lib/excerpts";
import { source } from "../lib/knowledge";
import { jobRequest } from "../lib/intent";

test("Founder background and date are available directly from the overview", () => {
  for (const q of [
    "Who founded Alumnx AI Labs, when was it founded, and what is his background?",
    "What is Vijender Pochampally's educational background and work experience?",
    "Tell me about the career of the founder of Alumnx.",
  ]) {
    const fact = verified(q)!;
    assert.equal(fact.page, 4);
    for (const name of [
      "2024",
      "Vijender Pochampally",
      "B.Tech",
      "IIT Guwahati",
      "SIBM Pune",
      "Deloitte",
      "HighRadius",
    ]) {
      assert.ok(source(4).text.includes(name));
      assert.ok(fact.answer.includes(name));
    }
    assert.match(
      passage(source(4).text, q, fact.answer),
      /IIT Guwahati[\s\S]*Deloitte[\s\S]*2024/,
    );
  }
  assert.notEqual(
    verified("What is the background of the founder of Acme?")?.page,
    4,
  );
  assert.notEqual(
    verified("What is Vijender’s salary and work background?")?.page,
    4,
  );
});

test("Price and placement questions retain the cost difference and evidence for both claims", () => {
  for (const q of [
    "Compare the two AI FDE Accelerator plans. How much extra do I pay, and does either guarantee a job?",
    "Is placement guaranteed if I pay more for the Accelerator?",
  ]) {
    const fact = verified(q)!;
    assert.equal(fact.page, 7);
    for (const fragment of [
      /₹20,060/,
      /₹25,000/,
      /₹4,940/,
      /guarantee/i,
      /mock interviews/i,
      /top 10/i,
    ])
      assert.match(fact.answer, fragment);
    const clip = passage(source(7).text, q, fact.answer);
    assert.match(clip, /₹20,060[\s\S]*₹25,000[\s\S]*do not guarantee/);
    assert.doesNotMatch(fact.answer, /Mentorship/);
  }
});
test("The cheaper plan follow-up answers both mock interviews and referral", () => {
  const q =
    "Does the cheaper one include mock interviews? Who gets a referral?";
  const fact = verified(q, "User: Compare Accelerator plans")!;
  assert.match(fact.answer, /Standard/);
  assert.match(fact.answer, /top 10/i);
  assert.match(fact.answer, /both/i);
  assert.match(fact.answer, /mock interviews/);
});
test("Hunt and course eligibility use different requirements in the same answer", () => {
  const q =
    "I'm a 2026 graduate with a six-month internship. Am I eligible for the Accelerator and the FDE Talent Hunt?";
  const a = verified(q)!;
  assert.deepEqual(
    [a.page, ...(a.related ?? [])].sort((a, b) => a - b),
    [5, 16],
  );
  assert.match(a.answer, /1 to 8 years/);
  assert.match(a.answer, /2026 or earlier/);
  assert.match(a.answer, /internship|6 months/i);
  assert.match(a.answer, /support@alumnx.com/);
  assert.match(
    verified(
      "I have a six-month internship. Am I eligible for the Accelerator?",
    )!.answer,
    /1 to 8 years/,
  );
  assert.match(
    verified("I'm a 2027 graduate. Can I join the FDE Talent Hunt?")!.answer,
    /2026 or earlier/,
  );
  assert.equal(jobRequest(q, undefined, undefined, false), undefined);
});
test("Weekly project and Saturday capstone are separate, including the RAG week", () => {
  for (let i = 1; i <= 6; i++) {
    const week = verified("What happens in week " + i + "?")!;
    assert.match(week.answer, /\nWeekly project · The /);
    assert.match(week.answer, /\nSaturday · /);
  }
  const rag = verified(
    "Which week covers RAG and what project do we build that Saturday?",
  )!;
  assert.match(
    rag.answer,
    /Weekly project · The RAG Chatbot[\s\S]*Saturday · AI Orchard Agent/,
  );
  assert.match(rag.answer, /Week 5 · [\s\S]*The Knowledge Base/);
  assert.doesNotMatch(
    verified("When do we learn Graph RAG?")!.answer,
    /Week 4/,
  );
  assert.doesNotMatch(
    verified("What does week 4 teach about RAG?")!.answer,
    /Week 5/,
  );
  assert.match(
    verified("When do we learn LangChain and LangGraph in the Accelerator?")!
      .answer,
    /Week 2 ·/,
  );
});
test("A combined EMI and refund question names both missing policies", () => {
  const answer = verified(
    "Can I pay in EMIs, and is there a refund if I drop out?",
  )!;
  assert.equal(answer.page, 0);
  assert.match(answer.answer, /EMI/i);
  assert.match(answer.answer, /refund/i);
});
