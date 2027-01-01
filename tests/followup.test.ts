import { test } from "node:test";
import assert from "node:assert/strict";
import { rank } from "../lib/jobs";
import { listingAnswer, listingSnapshot } from "../lib/listings";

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
