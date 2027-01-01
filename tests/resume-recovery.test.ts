import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../lib/resume";
import { price } from "../lib/usage";
import type { Stage } from "../lib/types";

const cv =
  "Fictional Candidate\nAI Engineer\nB.Tech Computer Science 2026\nTechnical skills: Python, SQL, FastAPI, RAG, Git\nExperience: Six-month internship building an AI assistant. Contact test@example.com or +91 98765 43210.";
function mock(t: TestContext, respond: () => Promise<Response>) {
  const key = process.env.NVIDIA_API_KEY;
  process.env.NVIDIA_API_KEY = "mock-provider";
  t.after(() => {
    if (key === undefined) delete process.env.NVIDIA_API_KEY;
    else process.env.NVIDIA_API_KEY = key;
  });
  t.mock.method(globalThis, "fetch", respond);
}
function complete(content: string) {
  return Response.json({
    usage: { prompt_tokens: 310, completion_tokens: 45 },
    choices: [{ message: { content } }],
  });
}
test("A provider rate limit recovers an editable profile from supported résumé evidence", async (t) => {
  mock(t, async () => new Response(null, { status: 429 }));
  const stages: Stage[] = [];
  const result = await analyze(cv, stages);
  assert.equal(result?.role, "AI Engineer");
  assert.match(result!.education, /B\.?Tech/i);
  assert.match(result!.experience, /internship/i);
  assert.ok(result?.skills.includes("Python") && result.skills.includes("RAG"));
  assert.doesNotMatch(JSON.stringify(result), /@|98765|Candidate/);
  assert.ok(stages.some((s) => s.name === "Basic résumé extraction"));
  assert.equal(price(stages), 0);
});
test("Malformed or truncated model output retains reported tokens and uses a safe fallback", async (t) => {
  mock(t, async () => complete('{"isResume":true,'));
  const stages: Stage[] = [];
  const result = await analyze(cv, stages);
  assert.equal(result?.role, "AI Engineer");
  assert.ok(price(stages) > 0);
  assert.equal(
    stages.reduce((n, s) => n + s.input, 0),
    310,
  );
});
test("An oversized skill list or summary is normalized before strict profile validation", async (t) => {
  const out = {
    isResume: true,
    role: "Data Engineer",
    education: 2026,
    experience: "Data experience. ".repeat(30),
    skills: [
      "SQL",
      "sql",
      "Python",
      ...Array.from({ length: 42 }, (_, i) => "Skill " + i),
    ],
  };
  mock(t, async () => complete(JSON.stringify(out)));
  const stages: Stage[] = [];
  const result = await analyze(cv, stages);
  assert.equal(result?.role, "Data Engineer");
  assert.equal(result?.education, "2026");
  assert.ok(result!.skills.length <= 35 && result!.experience.length <= 300);
  assert.deepEqual(result!.skills.slice(0, 2), ["SQL", "Python"]);
  assert.equal(stages.length, 1);
  assert.equal(stages[0].limited, true);
});
test("The backup extractor also reports the 35-skill limit", async (t) => {
  mock(t, async () => new Response(null, { status: 429 }));
  const stages: Stage[] = [];
  const result = await analyze(
    cv +
      " React, JavaScript, Node.js, Java, TypeScript, PostgreSQL, AWS, Azure, GCP, Django, LangChain, PyTorch, TensorFlow, Docker, Kubernetes, Excel, Power BI, Machine Learning, LLM, Data Science, C++, C#, HTML, CSS, Next.js, MongoDB, Kafka, MySQL, Redis, LangGraph, NumPy, Pandas, Kotlin, Linux, Rust, Flutter, NLP.",
    stages,
  );
  assert.equal(result?.skills.length, 35);
  assert.equal(stages.at(-1)?.limited, true);
});
test("An unavailable model cannot turn unrelated text or a job ad into a candidate", async (t) => {
  mock(t, async () => new Response(null, { status: 401 }));
  for (const text of [
    "A recipe for bread with three ingredients, water, salt and flour.",
    "We are hiring a Python Developer. Required skills: Python, SQL, Git. Qualifications: B.Tech. Experience: 3 years. Apply now.",
  ])
    assert.equal(await analyze(text, []), null);
});
test("A valid negative classification is respected without a second guess", async (t) => {
  mock(t, async () => complete('{"isResume":false}'));
  const stages: Stage[] = [];
  assert.equal(await analyze(cv, stages), null);
  assert.equal(stages.length, 1);
});
test("A failed AI call on a student CV avoids guessing years from dates", async (t) => {
  mock(t, async () => {
    throw new DOMException("request timed out", "TimeoutError");
  });
  const result = await analyze(
    "Education: B.Tech Computer Science 2022 - 2026. Technical Skills: JavaScript, HTML, React, CSS, TypeScript. Projects: Built a storefront. ",
    [],
  );
  assert.ok(result?.skills.includes("React"));
  assert.match(result!.role, /React|Frontend/i);
  assert.doesNotMatch(result!.experience, /years|fresher/i);
});
