import { test } from "node:test";
import assert from "node:assert/strict";
import { jobRequest } from "../lib/intent";
import { rank } from "../lib/jobs";
import { verified } from "../lib/facts";
import { fallback } from "../lib/knowledge";
import { answer } from "../lib/ai";
import { topicFor } from "../lib/review";

test("Dashboard topics separate career planning, payments and personal history", () => {
  assert.equal(topicFor("What’s a good plan for my career?"), "Careers");
  assert.equal(topicFor("What is my employment history?"), "Résumé");
  assert.equal(topicFor("Can I pay in installments?"), "Pricing");
  assert.equal(topicFor("Show a graduate success story"), "Alumni");
  assert.equal(
    topicFor("Compare programs, fees and placement support."),
    "Pricing",
  );
});

test("A personal follow-up cannot justify a fabricated fee or a partial numeric match", async (t) => {
  const original = process.env.NVIDIA_API_KEY;
  process.env.NVIDIA_API_KEY = "mock-provider";
  t.after(() => {
    if (original === undefined) delete process.env.NVIDIA_API_KEY;
    else process.env.NVIDIA_API_KEY = original;
  });
  let value = "₹20";
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      usage: { prompt_tokens: 123, completion_tokens: 25 },
      choices: [
        {
          message: {
            content: JSON.stringify({
              answer: "The fee for you is " + value + ".",
              pages: [5],
              gap: false,
              mood: "Neutral",
            }),
          },
        },
      ],
    }),
  );
  for (const amount of ["₹20", "₹99999", "INR 99,999", "99,999 rupees"]) {
    value = amount;
    const turn = await answer(
      "What would that cost me?",
      "User: Tell me about the accelerator.",
      profile,
      [],
    );
    assert.ok(turn.gap, amount);
    assert.equal(turn.sources.length, 0);
  }
  value = "₹20060";
  const priced = await answer(
    "What would that cost me?",
    "User: Tell me about the accelerator.",
    profile,
    [],
  );
  assert.equal(priced.gap, false);
});

test("Human and machine skill names line up without creating duplicate credit", () => {
  const [job] = rank(
    [{ ...base, skills: ["React.js", "React", "NodeJS", "LLMs", "C++"] }],
    { ...profile, skills: ["React", "Node.js", "LLM", "C"] },
  );
  assert.equal(job.match.length, 3);
  assert.deepEqual(job.missing, ["C++"]);
});

const profile = {
  role: "Python Developer",
  skills: ["Python", "SQL", "React"],
  experience: "Fresher",
  education: "B.Tech",
};
const base = {
  title: "Python Developer",
  url: "https://alumnx.com/jobs/example",
  experience: "0-2 yrs",
};

test("Résumé-only matching uses the extracted role on upload and on later requests", () => {
  const ai = { ...profile, role: "AI Engineer" };
  const q = "Analyze this synthetic resume and match suitable jobs.";
  for (const file of [true, false]) {
    assert.deepEqual(jobRequest(q, "React", ai, file, ["Pune"]), {
      query: ai.role,
      filters: [],
      explicitRole: false,
    });
  }
});

test("A CV description is separate from job filters and a previous search", () => {
  assert.deepEqual(
    jobRequest(
      "Analyse my newly updated CV and recommend suitable remote jobs in Pune.",
      "React",
      profile,
      false,
      ["Mumbai", "hybrid"],
    ),
    { query: profile.role, filters: ["Pune", "remote"], explicitRole: false },
  );
});

test("A document description can start the prompt without an action verb", () => {
  assert.deepEqual(
    jobRequest(
      "Synthetic résumé, please find suitable jobs.",
      undefined,
      profile,
      true,
    ),
    { query: profile.role, filters: [], explicitRole: false },
  );
});

test("A role before or after a described résumé takes precedence, including the word synthetic", () => {
  for (const [q, role] of [
    ["Find React jobs using this fictional résumé.", "React"],
    ["Find jobs for a React Developer matching my profile", "React Developer"],
    [
      "Analyze this synthetic resume and find Synthetic Data Engineer jobs.",
      "Synthetic Data Engineer",
    ],
    ["Find AI Engineer jobs for this profile", "AI Engineer"],
  ]) {
    assert.deepEqual(jobRequest(q, undefined, profile, true), {
      query: role,
      filters: [],
      explicitRole: true,
    });
  }
});

test("Guide sample with links keeps the profile search, including with an attachment", () => {
  const q = "Show me the best matching jobs with their links.";
  for (const file of [true, false]) {
    assert.deepEqual(jobRequest(q, undefined, profile, file), {
      query: profile.role,
      filters: [],
      explicitRole: false,
    });
  }
});
test("The other guide prompts run both searches and a specific role still takes precedence", () => {
  for (const q of [
    "Use my attached resume to find the most relevant jobs on Alumnx Jobs.",
    "Review my resume and find jobs that match my skills and experience.",
    "Find jobs based on my CV",
  ]) {
    assert.equal(jobRequest(q, "React", profile, true)?.query, profile.role);
  }
  assert.equal(
    jobRequest("Use my résumé to find React jobs", undefined, profile, true)
      ?.query,
    "React",
  );
});
test("Explicit return to résumé matching supersedes a different previous keyword", () => {
  const intent = jobRequest(
    "Review my resume and find jobs that match my skills and experience.",
    "React",
    profile,
    false,
    ["Pune"],
  );
  assert.deepEqual(intent, {
    query: profile.role,
    filters: [],
    explicitRole: false,
  });
});
test("Non-search questions after a search never become portal keywords", () => {
  const questions = [
    "How much is the internship stipend?",
    "Where is your Hyderabad office?",
    "Do they teach hybrid RAG?",
    "What role does Deepanshu Sonwane have?",
    "I have no experience. Can I learn RAG?",
  ];
  assert.deepEqual(
    questions.flatMap(
      (q) => jobRequest(q, "Python", profile, false)?.query ?? [],
    ),
    [],
  );
});
test("Common job wording preserves the actual role", () => {
  const checks = [
    "Find programming jobs in Pune",
    "Find AI Engineer jobs on Alumnx Jobs",
    "I am a fresher. Show AI Engineer jobs",
    "Find top 5 AI Engineer jobs",
    "Search again",
  ];
  assert.deepEqual(
    checks.map((q) => jobRequest(q, "Python", profile, false)?.query),
    ["programming", "AI Engineer", "AI Engineer", "AI Engineer", "Python"],
  );
});
test("Missing policy questions take priority over price and eligibility lookups", () => {
  const qs = [
    "Can I pay the mentorship fee in EMIs?",
    "Am I eligible for the course refund?",
    "How much is the mentorship scholarship?",
  ];
  assert.deepEqual(
    qs.map((q) => verified(q)?.page),
    [0, 0, 0],
  );
});
test("Offline answers cannot substitute an unrelated price or founder", () => {
  assert.deepEqual(fallback("What does AgriGPT cost?")[1], []);
  assert.deepEqual(fallback("Tell me about the foundations of RAG")[1], []);
});
test("A general skill does not count as a specific technology", () => {
  const [j] = rank(
    [
      {
        ...base,
        description:
          "Skills: C++, C#, React Native, Generative AI, SQL Server, Python",
      },
    ],
    { ...profile, skills: [...profile.skills, "C", "AI"] },
  );
  assert.deepEqual(j.match, ["Python"]);
});
test("Free-text job descriptions distinguish React Native and SQL Server from generic skills", () => {
  const [j] = rank(
    [
      {
        ...base,
        title: "Mobile Developer",
        description: "React Native, SQL Server and C++ required.",
      },
    ],
    { ...profile, skills: ["C", "React", "SQL"] },
  );
  assert.deepEqual(j.match, []);
  assert.deepEqual(j.missing.sort(), ["C++", "React Native", "SQL Server"]);
});
test("No experience counts as entry level and seniority penalties still apply", () => {
  const [j] = rank(
    [
      {
        ...base,
        title: "Senior Python Developer",
        experience: "4+ years",
        skills: ["Python", "SQL", "React"],
      },
    ],
    { ...profile, experience: "No experience" },
  );
  assert.equal(j.points?.experience, -45);
});
test("Structured skill fields retain uncommon skills and do not include title words", () => {
  const [j] = rank([{ ...base, skills: ["React", "SQL", "Rust"] }], profile);
  assert.deepEqual(j.match, ["React", "SQL"]);
  assert.deepEqual(j.missing, ["Rust"]);
});
test("Merging the two search sources keeps all advertised skills, location and work mode", () => {
  const first = {
    ...base,
    description: "Skills: Python, SQL",
    location: "Hyderabad",
  };
  const other = { ...base, description: "Skills: React, Rust", mode: "remote" };
  for (const rows of [
    [first, other],
    [other, first],
  ]) {
    const [j] = rank(rows, profile, ["remote", "Hyderabad"]);
    assert.ok(j);
    assert.deepEqual(j.match.sort(), ["Python", "React", "SQL"]);
    assert.deepEqual(j.missing, ["Rust"]);
  }
});
