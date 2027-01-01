import { test } from "node:test";
import assert from "node:assert/strict";
import { jobRequest } from "../lib/intent";
import { rank } from "../lib/jobs";
import { compact, restore } from "../lib/history";
import { source, evidence } from "../lib/knowledge";
import { price, byStage, inferred } from "../lib/usage";
import { verified } from "../lib/facts";
import type { Thread, Stage } from "../lib/types";
const profile = {
  role: "AI Engineer",
  experience: "Fresher",
  skills: ["Python", "SQL"],
  education: "B.Tech",
};
test("Refinements stack, replace within a dimension and reset", () => {
  const a = jobRequest(
    "Find remote Python jobs in Hyderabad for freshers",
    undefined,
    undefined,
    false,
  )!;
  assert.equal(a.query, "Python");
  assert.deepEqual(a.filters, ["Hyderabad", "remote", "fresher"]);
  assert.deepEqual(
    jobRequest("Hybrid instead", a.query, undefined, false, a.filters)?.filters,
    ["Hyderabad", "Hybrid", "fresher"],
  );
  assert.deepEqual(
    jobRequest("Clear filters", a.query, undefined, false, a.filters)?.filters,
    [],
  );
  assert.equal(
    jobRequest("Show React jobs", a.query, profile, false, a.filters)
      ?.explicitRole,
    true,
  );
});
test("No live search on a follow-up question about a course or job skills", () => {
  for (const q of [
    "Which skills am I missing?",
    "Compare the first and second job",
    "What happens in week 4?",
    "Does the Standard plan guarantee a job?",
    "What is an FDE?",
  ])
    assert.equal(jobRequest(q, "Python", profile, false), undefined);
});
test("Location and mode are preserved when portal results overlap", () => {
  const base = {
    title: "Engineer",
    location: "Hyderabad",
    url: "https://alumnx.com/jobs/a",
  };
  const rows = [
    { ...base, description: "Experience: 0-3 yrs | Skills: Python, SQL, AWS" },
    {
      ...base,
      description: "Mode: remote | Location: Hyderabad | Experience: 0-3 yrs",
    },
  ];
  for (const set of [rows, rows.toReversed()]) {
    const [j] = rank(set, profile, ["remote", "Hyderabad", "fresher"]);
    assert.deepEqual(j.match, ["Python", "SQL"]);
    assert.deepEqual(j.missing, ["AWS"]);
    assert.equal(j.mode, "remote");
    assert.equal(rank(set, profile, ["Pune", "remote"]).length, 0);
  }
});
test("An experienced candidate and a fresher get different seniority evidence", () => {
  const roles = [
    {
      title: "Senior AI Engineer",
      description: "Experience: 5+ yrs | Skills: Python, SQL",
      url: "https://alumnx.com/jobs/abc",
    },
  ];
  const experienced = rank(roles, {
    ...profile,
    experience: "10 years experience",
  })[0];
  const junior = rank(roles, profile)[0];
  assert.ok(experienced.score! > junior.score!);
  assert.equal(rank(roles, profile, "fresher").length, 0);
});
test("An alumni name has priority over a generic company keyword", () => {
  assert.match(
    evidence("Which company hired Vishal Pund?", "")[0].text,
    /Pi-Labs/,
  );
  assert.match(verified("Which company hired Vishal Pund?")!.answer, /Pi-Labs/);
  assert.equal(
    verified("What are the accelerator cohort dates?")?.page ??
      evidence("What are the accelerator cohort dates?", "")[0].page,
    5,
  );
});
test("Stage cost rolls up without rounding and older messages are readable", () => {
  const stages: Stage[] = [
    { name: "Sentiment", ms: 90, input: 1000, output: 100 },
    { name: "Search", ms: 11, input: 0, output: 0 },
  ];
  const cost = price(stages);
  assert.ok(Math.abs(cost - 0.000066) < 1e-10);
  const thread: Thread = {
    id: "chat",
    turns: Array.from({ length: 16 }, (_, i) => ({
      id: String(i),
      chat: "chat",
      time: i,
      mode: "test",
      ms: 100,
      mood: null,
      question: "Hi",
      answer: "Hello",
      cost,
      stages,
      gap: false,
      category: "general",
      count: 0,
      sources: [source(5), source(7)],
    })),
  };
  assert.equal(inferred(thread.turns[0]), null);
  assert.equal(byStage(thread.turns)[0].input, 16000);
  const old = JSON.stringify([thread]);
  assert.deepEqual(restore(old), [thread]);
  assert.deepEqual(restore(compact([thread])), [thread]);
  assert.ok(compact([thread]).length < old.length / 3);
});
