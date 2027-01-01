import type { Stage, Metric } from "./types";
function rate(s: string | undefined, defaultPrice: number) {
  const value = Number(s);
  return s?.trim() && Number.isFinite(value) && value >= 0
    ? value
    : defaultPrice;
}
export function price(stages: Stage[]) {
  const input = rate(process.env.INPUT_USD_PER_MILLION, 0.05);
  const output = rate(process.env.OUTPUT_USD_PER_MILLION, 0.16);
  for (const s of stages) s.cost = (s.input * input + s.output * output) / 1e6;
  return stages.reduce((n, s) => n + (s.cost || 0), 0);
}
export function byStage(rows: Metric[]) {
  const sums = new Map<string, Stage & { calls: number }>();
  for (const row of rows)
    for (const stage of row.stages) {
      const { name, input, output, ms, cost } = stage;
      const prior = sums.get(name) || {
        name,
        calls: 0,
        input: 0,
        output: 0,
        ms: 0,
        cost: 0,
      };
      prior.calls++;
      prior.input += input;
      prior.output += output;
      prior.ms += ms;
      prior.cost =
        cost === undefined || prior.cost === undefined
          ? undefined
          : prior.cost + cost;
      sums.set(name, prior);
    }
  return [...sums.values()];
}
export function inferred(r: Metric) {
  return r.mode !== "Offline guide" &&
    r.stages.some((s) => /sentiment/i.test(s.name))
    ? r.mood
    : null;
}

// The team API returns newest first, whereas local chats store oldest first.
// Summarize only the selected date range and keep the signal's source visible.
export function byConversation(rows: Metric[]) {
  const groups = new Map<string, Metric[]>();
  for (const row of [...rows].sort((a, b) => b.time - a.time)) {
    const group = groups.get(row.chat) ?? [];
    group.push(row);
    groups.set(row.chat, group);
  }
  return [...groups].map(([chat, items]) => {
    const vote = items.find((r) => r.feedback)?.feedback;
    const estimate = items.map(inferred).find(Boolean);
    return {
      chat,
      responses: items.length,
      latest: items[0].time,
      source: vote ? "Human rating" : estimate ? "AI estimate" : "None",
      sentiment: vote ?? estimate ?? null,
      tokens: items.reduce(
        (sum, r) => sum + r.stages.reduce((n, s) => n + s.input + s.output, 0),
        0,
      ),
      cost: items.reduce((sum, r) => sum + (r.cost ?? 0), 0),
    };
  });
}
