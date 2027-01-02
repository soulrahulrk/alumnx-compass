import assert from "node:assert/strict";
import { test } from "node:test";
import { sentiment, redact, answer } from "../lib/ai";
import { price } from "../lib/usage";
import type { Stage } from "../lib/types";
import { complete, mockGemini } from "./mock-gemini";

test("Gemini uses the organizer endpoint, server header and billed thinking tokens", async (t) => {
  let calls = 0;
  mockGemini(t, async (url, options) => {
    calls++;
    assert.equal(
      url,
      "https://fde-talent-hunt-geminikeys.onrender.com/v1beta/models/gemini-3.1-flash-lite:generateContent",
    );
    assert.equal(options?.redirect, "error");
    assert.equal(
      new Headers(options?.headers).get("x-goog-api-key"),
      "mock-provider",
    );
    const body = JSON.parse(String(options?.body));
    assert.equal(body.generationConfig.maxOutputTokens, 64);
    assert.equal(body.generationConfig.responseMimeType, "application/json");
    assert.doesNotMatch(String(options?.body), /mock-provider/);
    return complete('{"mood":"Happy"}', 761, 75, 5);
  });
  const stages: Stage[] = [];
  assert.equal(await sentiment("Thanks!", stages), "Happy");
  assert.equal(calls, 1);
  assert.equal(stages[0].output, 80);
  assert.equal(price(stages), 0.00031025);
});

test("Low, unreadable and unavailable balances fall back without a paid call", async (t) => {
  let calls = 0;
  const balances = [
    Response.json({ remaining_usd: 0.1 }),
    Response.json({}),
    new Response(null, { status: 503 }),
  ];
  mockGemini(
    t,
    async () => {
      calls++;
      return new Response(null, { status: 500 });
    },
    () => balances.shift()!,
  );
  for (let i = 0; i < 3; i++) {
    const stages: Stage[] = [];
    const result = await answer(
      "What problem did the capacitor project solve?",
      "",
      undefined,
      stages,
    );
    assert.equal(result.mode, "Offline guide");
    assert.equal(price(stages), 0);
  }
  assert.equal(balances.length, 0);
  assert.equal(calls, 0);
});

test("A gateway failure does not replay a chargeable POST or switch providers", async (t) => {
  let calls = 0;
  mockGemini(t, async () => {
    calls++;
    return new Response(null, { status: 502 });
  });
  const result = await answer(
    "What problem did the capacitor project solve?",
    "",
    undefined,
    [],
  );
  assert.equal(result.mode, "Offline guide");
  assert.equal(calls, 1);
});

test("Organizer and direct provider keys are removed from prompts", () => {
  for (const prefix of ["sk-_", "AIza", "AQ.", "nvapi-"]) {
    assert.equal(redact(prefix + "x".repeat(30)), "[removed]");
  }
});
