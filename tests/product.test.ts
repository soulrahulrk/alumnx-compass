import test from "node:test";
import assert from "node:assert/strict";
import { source } from "../lib/knowledge";
import { verified } from "../lib/facts";
import { passage } from "../lib/excerpts";
import { validateEdits } from "../lib/profile";
import { rank } from "../lib/jobs";
import { issueFor, reviewItems } from "../lib/review";

const profile = {
  role: "AI Engineer",
  skills: ["Python", "SQL"],
  experience: "Unknown",
  education: "B.Tech",
};

test("Passages are literal quotes and keep similarly priced programs separate", () => {
  const cases: [string, RegExp][] = [
    [
      "Compare the Alumnx programs, fees and placement support.",
      /₹20,060[\s\S]+₹25,000/,
    ],
    ["How much does mentorship cost?", /₹1,25,000/],
    ["Does this guarantee a job?", /do not guarantee a job/],
    ["Who is the founder?", /Vijender/],
    ["What is the talent hunt deadline?", /3 Jan/],
    ["What are the talent hunt prizes?", /Ranks 1 and 2/],
  ];
  for (let week = 1; week <= 6; week++)
    cases.push([
      "What happens in week " + week + "?",
      new RegExp("^Week\\n" + week + "\\n"),
    ]);
  for (const [q, match] of cases) {
    const fact = verified(q)!;
    const text = source(fact.page).text;
    const clip = passage(text, q, fact.answer);
    assert.ok(text.includes(clip), q);
    assert.match(clip, match, q);
  }
  assert.equal(passage("No relevant content", "hours", "schedule"), "");
});

test("Edits deduplicate skills and reject contact details, excessive skills and empty roles", () => {
  const clean = validateEdits({
    ...profile,
    skills: ["Python", "SQL", "  Python ", ""],
  });
  assert.deepEqual(clean, { profile });
  for (const update of [
    { role: " " },
    { skills: Array.from({ length: 36 }, (_, i) => "skill" + i) },
    { education: "abc@example.com" },
    { skills: ["https://example.org"] },
    { role: "x".repeat(66) },
  ]) {
    assert.ok("error" in validateEdits({ ...profile, ...update }));
  }
});

test("Breakdown adds up including penalties, and unknown experience earns zero", () => {
  const rows = [
    {
      title: "AI Engineer",
      description: "Skills: Python, SQL, RAG",
      experience: "3-5 years",
      url: "https://alumnx.com/jobs/1",
    },
  ];
  for (const [experience, points] of [
    ["Unknown", 0],
    ["Fresher", -45],
    ["1 year", -45],
    ["3 years", 10],
  ] as const) {
    const [job] = rank(rows, { ...profile, experience });
    assert.equal(job.points!.experience, points);
    assert.equal(
      job.score,
      Object.values(job.points!).reduce((n, x) => n + x, 0),
    );
  }
  assert.equal(rank(rows)[0].points, undefined);
  assert.equal(
    rank(
      [{ ...rows[0], experience: "0-2 years" }],
      { ...profile, experience: "Fresher" },
      "fresher",
    )[0].points!.experience,
    20,
  );
});

test("Analytics separates failed searches, empty searches and missing policy answers", () => {
  const none = { mode: "Alumnx Jobs", gap: false, jobs: [] };
  assert.equal(issueFor("jobs", none, "portal"), "portal");
  assert.equal(issueFor("jobs", none, "partial"), "partial");
  assert.equal(issueFor("jobs", none), "empty");
  assert.equal(
    issueFor("hello", { mode: "Offline guide", gap: true }),
    "offline",
  );
  const gap = { mode: "Verified lookup", gap: true, category: "Pricing" };
  const issue = issueFor("test@example.com asks about EMI", gap);
  assert.equal(issue, "emi");
  assert.equal(issueFor("refund", { ...gap, gap: false }), undefined);
  const items = reviewItems([
    { ...gap, issue, feedback: "Not happy" },
    { ...gap, issue },
    { ...gap },
  ]);
  assert.deepEqual(
    items.map((i) => i.count),
    [2, 1, 1],
  );
  assert.equal(items[0].label, "Payment plans");
  assert.doesNotMatch(JSON.stringify(items), /example\.com/);
});
