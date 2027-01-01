import { test } from "node:test";
import assert from "node:assert/strict";
import { rankWithCounts, widerSummary } from "../lib/jobs";
import { readScan } from "../lib/resume";
import { maxScanText } from "../lib/scan";

const listing = (title: string, id: number, skills: string[] = []) => ({
  title,
  skills,
  url: "https://alumnx.com/jobs/" + id,
});
const keyword = "React Developer";
const rows = [
  listing("Staff ML Scientist", 1),
  listing("Senior React Native & iOS Engineer", 2),
  listing("Software Developer", 3),
  listing("Full Stack Engineer", 4),
  listing("Frontend Developer", 5),
  listing("Applied AI Engineer", 6),
  listing("Software Engineer", 7),
];

test("Sparse React search results label only adjacent roles and prefer frontend", () => {
  const { jobs, relatedOnly } = rankWithCounts(
    rows,
    undefined,
    [],
    keyword,
    "React",
  );
  assert.deepEqual(
    jobs.map((j) => j.title),
    ["Frontend Developer", "Full Stack Engineer", "Software Developer"],
  );
  assert.ok(relatedOnly);
  const heading = widerSummary(keyword, "React", jobs.length, relatedOnly);
  assert.match(heading, /No exact results.*3 related roles/);
  assert.doesNotMatch(heading, /openings for|roles mentioning/);
});

test("A verified React skill or alias displaces all speculative roles", () => {
  const { jobs, relatedOnly } = rankWithCounts(
    [
      ...rows,
      listing("Software Developer", 8, ["React Native"]),
      listing("Frontend Engineer", 9, ["React.js"]),
      listing("ReactJS Engineer", 10),
    ],
    undefined,
    [],
    keyword,
    "React",
  );
  assert.deepEqual(
    jobs.map((j) => j.title),
    ["ReactJS Engineer", "Frontend Engineer"],
  );
  assert.equal(relatedOnly, false);
  assert.match(
    widerSummary(keyword, "React", 2, false),
    /2 roles mentioning React/,
  );
});

test("Broader results retain filters and never pad an empty shortlist", () => {
  const items = [
    { ...listing("React Developer", 1), mode: "office" },
    { ...listing("Machine Learning Scientist", 2), mode: "remote" },
  ];
  assert.equal(
    rankWithCounts(items, undefined, ["remote"], keyword, "React").jobs.length,
    0,
  );
  assert.doesNotMatch(
    widerSummary("React", "React", 1, true),
    /No exact results/,
  );
});

test("OCR validates input bounds and removes common contact info before extraction", () => {
  for (const value of [
    null,
    {},
    true,
    "",
    "too short",
    "a".repeat(maxScanText + 1),
  ])
    assert.equal(readScan(value), "");
  const text = readScan(
    "Fictional AI Engineer, Python, SQL, FastAPI\nExample@example.org\n+91 99999 11111",
  );
  assert.ok(text.includes("Python"));
  assert.doesNotMatch(text, /@|99999/);
});

test("An OCR misread of AI Engineer is repaired without rewriting Al as a name", () => {
  const text = readScan("Al Smith\nAl Engineer\n6 months as an Al Engineering Intern");
  assert.equal(text, "Al Smith\nAI Engineer\n6 months as an AI Engineering Intern");
});
