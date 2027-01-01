import assert from "node:assert/strict";
import { strToU8, zipSync } from "fflate";
import type { Reply, Metric } from "../lib/types";
const url = process.argv[2] || "http://localhost:3217";
const chat = crypto.randomUUID();
async function ask(
  q: string,
  file?: File,
  extra: Record<string, unknown> = {},
) {
  const body = new FormData();
  body.set("data", JSON.stringify({ q, chat, history: "", ...extra }));
  if (file) body.set("file", file);
  return fetch(url + "/api/chat", { method: "POST", body });
}
async function run() {
  const invalid = await ask("", new File(["bad"], "invalid.pdf"));
  assert.equal(invalid.status, 400);
  assert.equal(
    (await ask("Edit profile", undefined, { revised: true })).status,
    400,
  );
  const xml =
    "<w:document><w:p><w:t>Fictional test developer. B.Tech Computer Science graduate 2026. Fresher. Skills: React, JavaScript, SQL, Python, Docker and FastAPI. Built a chatbot project.</w:t></w:p></w:document>";
  const file = new File(
    [new Uint8Array(zipSync({ "word/document.xml": strToU8(xml) }))],
    "sample.docx",
  );
  const r = await ask("Show me the best matching jobs with their links.", file);
  assert.equal(r.status, 200);
  const data: Reply = await r.json();
  assert.ok(data.profile?.skills.length && data.jobs?.length);
  assert.equal(data.query, data.profile.role.slice(0, 65));
  assert.ok(
    data.jobs.every((j) => j.url.startsWith("https://alumnx.com/jobs/")),
  );
  assert.ok(
    data.stages.some((s) => s.name.includes("extraction") && s.input > 0),
  );
  console.log("DOCX + MCP", data.jobs.length, "links");
  const memory = {
    previous: data.query,
    profile: data.profile,
    history: "User: My career goal is becoming an FDE.",
  };
  const resume: Reply = await (
    await ask("What is my career goal?", undefined, memory)
  ).json();
  assert.match(resume.answer, /FDE|Forward Deployed/i);
  const ref: Reply = await (await ask("Remote only", undefined, memory)).json();
  assert.equal(ref.category, "Job search");
  console.log("Follow-up search", ref.jobs?.length);
  const out: Reply = await (
    await ask("Am I eligible for the course refund?", undefined, memory)
  ).json();
  assert.ok(out.gap && !out.sources.length);
  assert.equal(out.issue, "refund");
  const stipend: Reply = await (
    await ask("How much is the internship stipend?", undefined, memory)
  ).json();
  assert.equal(stipend.issue, "stipend");
  assert.equal(stipend.query, undefined);
  assert.equal(stipend.category, "Talent hunt");
  console.log("PASS guide prompt, policy gaps and unrelated follow-ups");
  const wrong = await fetch(url + "/api/admin", {
    headers: { Authorization: "Bearer incorrect" },
  });
  assert.equal(wrong.status, 401);
  const response = await fetch(url + "/api/admin", {
    headers: { Authorization: "Bearer " + process.env.ADMIN_PASSWORD },
  });
  assert.equal(response.status, 200);
  const rows: Metric[] = await response.json();
  assert.ok(rows.some((x) => x.chat === chat && x.count > 0));
  assert.ok(
    rows.every(
      (x) =>
        !("profile" in x || "answer" in x || "history" in x || "question" in x),
    ),
  );
  console.log(
    "PASS invalid upload, Word, memory, filters, gaps, admin authorization, analytics privacy",
  );
}
run();
