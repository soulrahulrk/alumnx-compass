import test from "node:test";
import assert from "node:assert/strict";
import { retrieve, source } from "../lib/knowledge";
import { rank, objects } from "../lib/jobs";
import { verified } from "../lib/facts";
import { redact } from "../lib/ai";
import { readResume } from "../lib/resume";
import { gaps } from "../lib/gaps";
import { strToU8, zipSync } from "fflate";

test("Citations point to original pages", () => {
  assert.match(source(4).text, /2024/);
  assert.match(source(5).text, /20,060/);
  assert.equal(retrieve("Who is the CEO?", "")[0].page, 4);
});
test("Curriculum and unsupported facts", () => {
  for (const [i, topic] of [
    /Foundations/,
    /Agent Frameworks/,
    /Agent Memory/,
    /Retrieval/,
    /Graph RAG/,
    /MCP Toolbox/,
  ].entries())
    assert.match(verified("What happens in Week " + (i + 1))!.answer, topic);
  assert.match(verified("When is MCP covered?")!.answer, /Week 6/);
  assert.equal(verified("Is EMI available?")!.page, 0);
  assert.match(verified("Guarantee a job")!.answer, /does not guarantee/);
});
test("Reads actual multiline MCP shape and preserves links", () => {
  const rows = objects([
    {
      text: "Jobs\n\n1. **AI Developer** at Example\n   Experience: 0-2 yrs | Location: Hyderabad | Skills: SQL, Python\n   Apply: https://alumnx.com/jobs/1234\n\n2. **Senior Engineer**\n Mode: hybrid | Location: Delhi | Experience: 7+ yrs\n Apply: https://alumnx.com/jobs/42",
    },
  ]);
  assert.equal(rows.length, 2);
  assert.equal(
    rank(rows, undefined, "hybrid")[0].url,
    "https://alumnx.com/jobs/42",
  );
  assert.equal(rank(rows, undefined, "fresher")[0].company, "Example");
});
test("Rejects unsafe links and duplicates, penalizes seniority", () => {
  const rows = [
    {
      title: "AI Engineer Manager",
      description: "Skills: Python",
      url: "https://alumnx.com/jobs/abc",
    },
    {
      title: "AI Automation Engineer",
      description: "Experience: 0-3 yrs | Skills: Python, SQL, RAG",
      url: "https://alumnx.com/jobs/def",
    },
  ];
  const ranked = rank(
    [...rows, ...rows, { title: "Bad", url: "https://example.com/jobs/1" }],
    {
      role: "AI Engineer",
      skills: ["Python", "SQL"],
      education: "B.Tech",
      experience: "Fresher",
    },
  );
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].url, rows[1].url);
  assert.deepEqual(ranked[0].missing, ["RAG"]);
  assert.deepEqual(gaps(ranked), [{ name: "RAG", count: 1, week: 4 }]);
});
test("Removes common direct identifiers", () => {
  assert.doesNotMatch(
    redact("x@example.com +91 98765 43210 https://example.com"),
    /example|98765/,
  );
});
test("DOCX parsing accepts text, rejects renamed files", async () => {
  const xml =
    "<w:document><w:p><w:t>Fresher developer. Skills include Python, SQL and FastAPI. a@example.com</w:t></w:p></w:document>";
  const doc = new File(
    [new Uint8Array(zipSync({ "word/document.xml": strToU8(xml) }))],
    "profile.docx",
  );
  const text = await readResume(doc);
  assert.match(text, /FastAPI/);
  assert.doesNotMatch(text, /@/);
  await assert.rejects(readResume(new File([xml], "fake.pdf")));
  await assert.rejects(readResume(new File(["x".repeat(3000001)], "big.doc")));
});
