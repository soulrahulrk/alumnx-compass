import { test } from "node:test";
import assert from "node:assert/strict";
import { verified } from "../lib/facts";
import { jobRequest } from "../lib/intent";
import { topicFor } from "../lib/review";
import { passage } from "../lib/excerpts";
import { source } from "../lib/knowledge";
import { rank, keywordRows } from "../lib/jobs";
import { rateLimit, retryAfter } from "../lib/events";
import { analyze } from "../lib/resume";
import type { Stage } from "../lib/types";

test("Mentorship priority support gets a direct answer including both contact channels", () => {
  const fact = verified(
    "How long does the priority support last?",
    "User: What is the fee for senior mentorship?",
  )!;
  assert.equal(fact.page, 8);
  assert.match(fact.answer, /6 months/);
  assert.match(fact.answer, /WhatsApp and email/);
});

test("A top-three request is a live search and the requested title is the scoring target", () => {
  const request = jobRequest(
    "Show top 3 remote jobs",
    "Data Scientist",
    undefined,
    false,
  )!;
  assert.equal(request.query, "Data Scientist");
  assert.deepEqual(request.filters, ["remote"]);
  const profile = {
    role: "AI Engineer",
    skills: ["Python"],
    experience: "3 years",
    education: "B.Tech",
  };
  const jobs = rank(
    [
      {
        title: "Data Scientist",
        skills: ["Python"],
        url: "https://alumnx.com/jobs/abc",
      },
    ],
    profile,
    [],
    "Data Scientist",
  );
  assert.equal(jobs[0].points?.title, 20);
});

test("Broaden an empty technical title once and label the wider keyword", async () => {
  const calls: string[] = [];
  const lookup = async (q: string) => {
    calls.push(q);
    return q === "React" ? [{ title: "Web developer" }] : [];
  };
  const wider = await keywordRows("React developer", lookup);
  assert.deepEqual(calls, ["React developer", "React"]);
  assert.equal(wider.broader, "React");
  assert.equal(wider.rows.length, 1);
  calls.length = 0;
  await keywordRows("AI Engineer", lookup);
  assert.deepEqual(calls, ["AI Engineer"]);
  const exact = await keywordRows("Python developer", async () => [
    { title: "Python developer" },
  ]);
  assert.equal(exact.broader, undefined);
});

test("An alumni outcome is a cited example and never a projected salary", () => {
  const q = "Did Naveen Hemanth get a job? Where and at what salary?";
  assert.equal(jobRequest(q, undefined, undefined, false), undefined);
  assert.match(verified(q)!.answer, /Tradl AI \(7.2 LPA\)/);
  assert.equal(verified("Tell me about an alumni success story.")!.page, 14);
  assert.equal(verified("What salary will I get after this course?")!.page, 0);
  assert.equal(
    verified("Is there a discount on the Accelerator fee?")!.page,
    0,
  );
});
test("Week-specific dates, time commitments and fresh graduate guidance are grounded", () => {
  const q =
    "I'm a 2026 graduate with no experience. Which program would suit me?";
  assert.match(verified(q)!.answer, /1 to 8 years/);
  assert.equal(topicFor(q), "Programs");
  assert.match(
    verified("What is the weekly time commitment for the Accelerator?")!.answer,
    /4 to 5 hours per weekday/,
  );
  const h = "User: What is the weekly time commitment for the Accelerator?";
  const week = verified("When does Week 6 start?", h)!;
  assert.equal(week.page, 6);
  assert.match(week.answer, /Feb 22/);
  assert.equal(verified("When was Alumnx founded?", h)?.page, 4);
});

test("A feedback vote does not consume a chat request", () => {
  const chat = new Request("http://localhost/api/chat", { method: "POST" });
  const rating = new Request("http://localhost/api/admin", { method: "POST" });
  for (let i = 0; i < 25; i++) assert.equal(rateLimit(chat), undefined);
  assert.equal(rateLimit(chat)?.status, 429);
  assert.equal(rateLimit(rating), undefined);
});

test("Team reads have their own window, retry header and exact reset", () => {
  const read = new Request("http://localhost/api/admin", {
    headers: { "x-real-ip": "192.0.2.1" },
  });
  const start = Date.now();
  for (let i = 0; i < 10; i++) assert.equal(retryAfter(read, start), 0);
  const response = rateLimit(read)!;
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("Retry-After"), "60");
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.equal(retryAfter(new Request(read, { method: "POST" }), start), 0);
  assert.equal(
    retryAfter(
      new Request(read, { headers: { "x-real-ip": "192.0.2.2" } }),
      start,
    ),
    0,
  );
  assert.equal(retryAfter(read, start + 59999), 1);
  assert.equal(retryAfter(read, start + 60000), 0);
});

test("Extraction declines unrelated documents and redacts contact details in the returned profile", async (t) => {
  const original = process.env.NVIDIA_API_KEY;
  process.env.NVIDIA_API_KEY = "mock-provider";
  t.after(() => {
    if (original === undefined) delete process.env.NVIDIA_API_KEY;
    else process.env.NVIDIA_API_KEY = original;
  });
  let data: unknown = { isResume: false };
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      usage: { prompt_tokens: 80, completion_tokens: 12 },
      choices: [{ message: { content: JSON.stringify(data) } }],
    }),
  );
  const stages: Stage[] = [];
  assert.equal(await analyze("This document is a recipe.", stages), null);
  assert.equal(stages[0].input, 80);
  data = {
    isResume: true,
    role: "Data Scientist",
    education: "2026",
    experience: "contact test@example.org",
    skills: ["Python", "SQL"],
  };
  const result = await analyze("Sample résumé", stages);
  assert.equal(result?.role, "Data Scientist");
  assert.doesNotMatch(JSON.stringify(result), /example.org/);
});

test("Plan comparisons answer the price difference and the mock interview question directly", () => {
  const price = verified(
    "What is the fee difference between the two Accelerator plans?",
  )!;
  assert.match(price.answer, /4,940/);
  const mock = verified(
    "Do both include mock interviews?",
    "User: Compare Accelerator plans",
  )!;
  assert.match(mock.answer, /^No\b/);
  assert.match(mock.answer, /Placement Support/);
  assert.match(
    passage(source(7).text, "Do both include mock interviews?", mock.answer),
    /mock interviews\nNo\nYes/,
  );
});
test("An explicit comparison uses both requested curriculum rows and their evidence", () => {
  const q = "What’s the difference between Week 4 and Week 5?";
  const pair = verified(q, "User: Compare Accelerator plans")!;
  assert.equal(pair.page, 6);
  assert.match(
    pair.answer,
    /Week 4[\s\S]*RAG Chatbot[\s\S]*Week 5[\s\S]*Graph RAG/,
  );
  assert.doesNotMatch(pair.answer, /MCP Toolbox/);
  const clip = passage(source(6).text, q, pair.answer);
  assert.ok(source(6).text.includes(clip));
  assert.match(clip, /Week\n4\n[\s\S]*Week\n5\n/);
  assert.match(
    verified("Compare weeks 2 and 6")!.answer,
    /LangGraph[\s\S]*MCP/,
  );
});
test("The Talent Hunt schedule follows the latest subject and distinguishes results from the start date", () => {
  const h =
    "User: Who is eligible for the FDE Talent Hunt?\nCompass: Open to graduates of 2026 or earlier.";
  const sessions = verified("When are its daily sessions?", h)!;
  assert.equal(sessions.page, 17);
  assert.match(sessions.answer, /8:30 to 9 PM IST/);
  assert.match(
    verified("When are the Accelerator classes?", h)!.answer,
    /9 to 10 PM/,
  );
  assert.match(
    verified(
      "When are its daily sessions?",
      h + "\nUser: Tell me about the Accelerator",
    )!.answer,
    /9 to 10 PM/,
  );
  const start = verified("When does the internship start?", h)!;
  assert.equal(start.page, 0);
  assert.match(start.answer, /doesn.t specify|does not specify/i);
  const both = verified("What is the deadline and what do the top 2 win?", h)!;
  assert.match(both.answer, /3 January 2027/);
  assert.match(both.answer, /paid two-month/);
});
test("Follow-ups can remove one filter without discarding the other two", () => {
  const current = ["Hyderabad", "remote", "fresher"];
  for (const [q, filters] of [
    ["Remove the remote filter", ["Hyderabad", "fresher"]],
    ["Clear the location filter", ["remote", "fresher"]],
    ["Any location", ["remote", "fresher"]],
    ["Remove the experience filter", ["Hyderabad", "remote"]],
    ["Clear all filters", []],
  ] as const)
    assert.deepEqual(
      jobRequest(q, "AI Engineer", undefined, false, current),
      { query: "AI Engineer", filters, explicitRole: false },
      q,
    );
});
test("Role-free searches do not silently pick AI Engineer for a new user", () => {
  for (const q of [
    "Find jobs for my skills",
    "Show me matching jobs",
    "Find jobs for my profile",
  ])
    assert.equal(jobRequest(q, undefined, undefined, false), undefined);
});
test("Topic labels reflect founder, plan, and interview questions", () => {
  assert.equal(topicFor("Who founded Alumnx AI Labs and when?"), "Company");
  assert.equal(topicFor("Do both include mock interviews?"), "Programs");
  assert.equal(topicFor("What does the 25000 plan guarantee?"), "Programs");
});
test("A job title match precedes description-only hits and remote mode respects a structured field", () => {
  const rows = [
    {
      title: "Backend Engineer",
      url: "https://alumnx.com/jobs/b",
      location: "Remote, India",
      mode: "office",
    },
    {
      title: "Data Scientist",
      url: "https://alumnx.com/jobs/d",
      location: "India",
      mode: "Remote",
    },
  ];
  assert.equal(
    rank(rows, undefined, [], "Data Scientist")[0].title,
    "Data Scientist",
  );
  assert.deepEqual(
    rank(rows, undefined, "remote").map((j) => j.title),
    ["Data Scientist"],
  );
});
test("Six months experience counts as junior, and a 2+ year role cannot pass a fresher-only filter", () => {
  const profile = {
    role: "AI Engineer",
    skills: ["Python", "SQL", "Git"],
    experience: "6 months of experience",
    education: "BTech",
  };
  const row = {
    title: "AI Engineer",
    skills: profile.skills,
    experience: "2+ years",
    url: "https://alumnx.com/jobs/x",
    description: "Not open to freshers",
  };
  assert.equal(rank([row], profile, "fresher").length, 0);
  assert.equal(
    rank([{ ...row, experience: "5+ years" }], profile)[0].points!.experience,
    -45,
  );
});
