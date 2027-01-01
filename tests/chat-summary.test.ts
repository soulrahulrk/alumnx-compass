import { test } from "node:test";
import assert from "node:assert/strict";
import { byConversation, byStage } from "../lib/usage";
import type { Metric } from "../lib/types";
const reply: Metric = {
  id: "x",
  chat: "a",
  time: 1,
  category: "Programs",
  mood: "Neutral",
  stages: [{ name: "Sentiment", input: 12, output: 15, ms: 42 }],
  mode: "Verified lookup",
  count: 0,
  cost: 0.0001,
  ms: 60,
  gap: false,
};
test("Insights counts each chat once, gives human ratings precedence, and separates missing estimates", () => {
  const rows: Metric[] = [
    { ...reply, time: 3, mood: "Happy" },
    { ...reply, time: 2, feedback: "Not happy" },
    { ...reply, feedback: "Happy" },
    { ...reply, chat: "b", time: 4, mood: "Happy" },
    { ...reply, chat: "c", time: 5, mood: null },
  ];
  const overview = byConversation(rows);
  assert.deepEqual(
    overview.map((r) => [r.chat, r.responses, r.sentiment, r.source]),
    [
      ["c", 1, null, "None"],
      ["b", 1, "Happy", "AI estimate"],
      ["a", 3, "Not happy", "Human rating"],
    ],
  );
  assert.equal(overview[2].tokens, 81);
  assert.equal(byStage(rows)[0].calls, 5);
  assert.equal(byConversation(rows.slice(0, 1))[0].sentiment, "Happy");
});
