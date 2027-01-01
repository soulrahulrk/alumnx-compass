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
  const sums = new Map<string, Stage>();
  for (const row of rows)
    for (const stage of row.stages) {
      const { name, input, output, ms, cost } = stage;
      const prior = sums.get(name) || {
        name,
        input: 0,
        output: 0,
        ms: 0,
        cost: 0,
      };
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
