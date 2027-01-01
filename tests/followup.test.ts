import { test } from "node:test";
import assert from "node:assert/strict";
import { rank, rankWithCounts, matchAdvice } from "../lib/jobs";
import {
  learningAnswer,
  listingAnswer,
  listingSnapshot,
} from "../lib/listings";
import { passage } from "../lib/excerpts";

const profile = {
  role: "AI Engineer",
  skills: ["Python", "SQL", "FastAPI", "Git", "Machine Learning", "RAG"],
  experience: "Fresher",
  education: "B.Tech 2026",
};
const rows = [
  {
    title: "AI Automation Engineer",
    company: "First",
    location: "Hyderabad",
    experience: "0-3 yrs",
    skills: ["Python", "SQL", "FastAPI", "LangChain", "LangGraph"],
    url: "https://alumnx.com/jobs/one",
  },
  {
    title: "AI Engineer",
    company: "Second",
    location: "India",
    experience: "Fresher",
    skills: [
      "Python",
      "Machine Learning",
      "Generative AI",
      "Agentic AI",
      "Deep Learning",
    ],
    url: "https://alumnx.com/jobs/two",
  },
];
const jobs = rank(rows, profile);
test("The search summary counts unique usable postings before filters and gives a grounded application tip", () => {
  const candidates = rankWithCounts(
    [...rows, rows[0], { ...rows[0], url: "https://example.com/posting" }],
    profile,
    ["Hyderabad"],
  );
  assert.equal(candidates.screened, 2);
  assert.equal(candidates.jobs.length, 1);
  const advice = matchAdvice(candidates.jobs);
  assert.match(advice, /First/);
  assert.match(advice, /3 of 5/);
  assert.match(advice, /Python, SQL, and FastAPI/);
  assert.match(advice, /project/i);
  assert.doesNotMatch(advice, /LangChain|guarantee|95%/);
  assert.equal(matchAdvice(rank(rows)), "");
  assert.equal(matchAdvice([]), "");
  assert.match(
    matchAdvice([{ ...jobs[0], title: "AI Intern (Unpaid)" }]),
    /unpaid/i,
  );
  assert.match(matchAdvice([jobs[0], jobs[0]]), /Tied for first/);
});
test("Job-specific learning plans use the same gaps as the cards and cite only confirmed weeks", () => {
  const q =
    "Which skills am I missing for the first job and how can I learn them in the Accelerator?";
  const lesson = learningAnswer(q, jobs)!;
  assert.match(lesson.answer, /Data|First/);
  assert.match(lesson.answer, /Week 2 · LangChain, LangGraph/);
  assert.match(lesson.answer, /Pet Store WhatsApp Agent/);
  assert.doesNotMatch(lesson.answer, /Week 4|Deep Learning|[₹]/);
  assert.equal(lesson.sources[0].page, 6);
  assert.match(
    passage(lesson.sources[0].text, q, lesson.answer),
    /LangChain, LangGraph/,
  );
  const second = learningAnswer(
    "Does the course cover the skills missing for job 2?",
    jobs,
  )!;
  assert.match(second.answer, /Week 1 · Generative AI/);
  assert.match(
    second.answer,
    /doesn.t (?:list|specify|name)[^\n]*Deep Learning/,
  );
  assert.doesNotMatch(second.answer, /LangGraph/);
  assert.equal(
    learningAnswer("Compare the Accelerator plans", jobs),
    undefined,
  );
  assert.equal(learningAnswer(q, undefined), undefined);
  assert.match(learningAnswer(q, rank(rows))!.answer, /profile|résumé/);
  assert.match(learningAnswer(q, [])!.answer, /no listings/i);
  assert.match(
    learningAnswer(q.replace("first", "third"), jobs)!.answer,
    /only 2/,
  );
});
test("A recommendation explains the advantage and can handle ties", () => {
  const q =
    "Compare the first two jobs. Which should I apply to first and why?";
  assert.match(listingAnswer(q, jobs)!, /apply to job 1 first/i);
  assert.match(listingAnswer(q, jobs)!, /3 of 5[\s\S]*2 of 5/);
  assert.match(listingAnswer(q, jobs.toReversed())!, /apply to job 2 first/i);
  assert.match(
    listingAnswer("Which should I apply to first?", jobs)!,
    /apply to job 1 first/i,
  );
  assert.doesNotMatch(
    listingAnswer("Compare jobs 2 and 3. Which should I apply to first?", [
      jobs[1],
      ...jobs,
    ])!,
    /job 1\b/i,
  );
  assert.match(listingAnswer(q, [jobs[0], jobs[0]])!, /same fit score/);
  assert.doesNotMatch(listingAnswer(q, rank(rows))!, /apply to job 1 first/i);
});
test("Match explanations use the same scores and listed skills as the cards", () => {
  const data = listingSnapshot.parse(jobs);
  assert.ok(!("url" in data[0]));
  const message = listingAnswer(
    "Why did you rank the first job above the second?",
    data,
  )!;
  assert.match(message, /86\/100[\s\S]+71\/100/);
  assert.match(message, /Python, SQL, FastAPI/);
  assert.doesNotMatch(message, /\bRAG\b/);
  assert.match(message, /15 points/);
  assert.match(
    listingAnswer("Compare jobs 1 and 2", data)!,
    /First[\s\S]*Second/,
  );
  assert.match(listingAnswer("Which skills am I missing?", data)!, /LangChain/);
  assert.doesNotMatch(
    listingAnswer("Which skills am I missing for the second job?", data)!,
    /LangChain/,
  );
});
test("Listing details work without a profile, and never invent a missing job", () => {
  const plain = rank(rows);
  assert.match(
    listingAnswer("What is the experience required for the first job?", plain)!,
    /0-3 yrs/,
  );
  assert.match(listingAnswer("Where is job #1 located?", plain)!, /Hyderabad/);
  assert.match(
    listingAnswer("Which skills am I missing?", plain)!,
    /attach|upload/i,
  );
  assert.match(
    listingAnswer("Compare the first two jobs", plain)!,
    /Hyderabad[\s\S]*India/,
  );
  assert.match(
    listingAnswer("Why was the third job recommended?", plain)!,
    /only 2/i,
  );
  assert.match(
    listingAnswer("Which skills am I missing?", [])!,
    /no listings/i,
  );
  for (const q of [
    "Compare the Accelerator plans",
    "Compare weeks 1 and 2",
    "What is an AI Engineer?",
    "Show me React jobs",
    "How do I get my first job?",
    "Find the first 3 AI Engineer jobs",
    "Show top 3 remote jobs",
    "I have 5 years of experience, show AI Engineer jobs",
    "What is the difference between AI Engineer and Data Scientist roles?",
  ])
    assert.equal(listingAnswer(q, jobs), undefined, q);
});
