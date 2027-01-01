import pages from "./overview.json";
const words = (s: string) =>
  s
    .toLowerCase()
    .match(/[a-z0-9]+/g)
    ?.filter(
      (w) =>
        !"the a an i am my we how what is are it do does for about in on me to you which your can and with from this of tell"
          .split(" ")
          .includes(w),
    ) || [];
// Materialize term counts once per worker. History never changes the index.
const documents = new Map<string, number>();
const index = pages.map((text) => {
  const counts = new Map<string, number>();
  for (const w of words(text)) counts.set(w, (counts.get(w) || 0) + 1);
  for (const w of counts.keys()) documents.set(w, (documents.get(w) || 0) + 1);
  return counts;
});
export function retrieve(q: string, history: string) {
  history = history.slice(-1400);
  const terms = new Set(words(q)),
    context = new Set(words(history));
  const all = new Set([...terms, ...context]);
  const boosts: [RegExp, number[]][] = [
    [
      /pric|fees?|cost|plan|timing|schedule|batch|accelerator|eligib|program|course|duration|class|start|gst/i,
      [5, 7],
    ],
    [/mentor|senior|leaders/i, [7, 8]],
    [/placement|guarantee|referral/i, [7, 8]],
    [/found|ceo|vijender|instructor/i, [4]],
    [
      /week|curricul|syllabus|capstone|orchard|skills|missing|gaps|rag|mcp/i,
      [6],
    ],
    [/contact|phone|email|address|office|support number/i, [3]],
    [/talent hunt|internship|competition|prize|submission/i, [16, 17]],
    [/alumni|success|placed|testimonial/i, [14, 15]],
    [/roadmap|career|learn|interview|fresher/i, [9, 10, 11]],
    [/what is (an? )?(ai )?fde|forward deployed|fde stand|fde mean/i, [9]],
    [/demo day|cohort|ta hours|weekday|batch|class timings/i, [5]],
    [/cap[a-z]+tor|trading|research.*pdf/i, [13]],
    [/project|drone|clinic|capacitor|trading/i, [12, 13, 14]],
    [/what is alumnx|about (the )?company|about alumnx/i, [2, 3]],
  ];
  return index
    .map((tokens, i) => {
      let score = 0;
      for (const w of all) {
        const freq = tokens.get(w);
        if (freq)
          score +=
            ((terms.has(w) ? (documents.get(w) === 1 ? 3 : 1) : 0.15) *
              Math.log(18 / (1 + documents.get(w)!)) *
              freq) /
            (freq + 1);
      }
      for (const [pattern, ids] of boosts)
        if (ids.includes(i + 2))
          score += pattern.test(q) ? 5 : pattern.test(history) ? 2 : 0;
      return { page: i + 2, text: pages[i], score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
}
// Use a small window around relevant lines, with a wider budget for comparisons.
export function evidence(q: string, history: string) {
  const ranked = retrieve(q, history);
  const broad =
    /\b(compare|difference|roadmap|all|vs|both|between|list|and|projects|programs|examples)\b/i.test(
      q,
    );
  const terms = new Set(words(q));
  return ranked.slice(0, broad ? 3 : 2).map(({ page, text }, i) => {
    const lines = text
      .split("\n")
      .filter((l) => !l.includes("99490 14298Page"));
    const budget = broad ? 1450 : i ? 830 : 1320;
    let hit = 0,
      best = 0;
    lines.forEach((line, j) => {
      const score = words(line).reduce(
        (s, t) => s + (terms.has(t) ? 1 / (documents.get(t) || 1) : 0),
        0,
      );
      if (score > best) {
        best = score;
        hit = j;
      }
    });
    let start = hit,
      end = hit + 1,
      n = lines[hit].length;
    while (n < budget && (start > 0 || end < lines.length)) {
      if (start > 0) n += lines[--start].length;
      if (end < lines.length) n += lines[end++].length;
    }
    return { page, text: lines.slice(start, end).join("\n") };
  });
}
export function fallback(q: string): [string, number[]] {
  if (/refund|emi\b|scholarship|recording|discount|salary|stipend/i.test(q))
    return [
      "I couldn’t verify that in the Alumnx overview. Please check with support@alumnx.com.",
      [],
    ];
  if (/talent hunt/i.test(q) && /win|top|prize|referral|rank/i.test(q))
    return [
      "The top 2 receive a paid two-month FDE internship. Ranks 3–5 receive a personal referral from Vijender. The top 10 get interview calls.",
      [16],
    ];
  if (/talent hunt/i.test(q))
    return [
      "The solo FDE Talent Hunt closes on 3 January 2027 at 23:59:59 IST. Submit your architecture by 2 January and include a repository, live app and 2–3 minute walkthrough in your final submission.",
      [16, 17],
    ];
  if (/placement|guarantee/i.test(q))
    return [
      "Alumnx doesn’t guarantee a job. The ₹25,000 plan includes placement training and mock interviews. Both Accelerator plans offer personal referrals to the top 10 graduates.",
      [7],
    ];
  if (/\b(founder|founded|ceo|vijender)\b/i.test(q))
    return [
      "Vijender Pochampally, an IIT Guwahati graduate with over 20 years in tech, founded Alumnx AI Labs in 2024. He also teaches the live sessions.",
      [4],
    ];
  if (/curriculum|syllabus/i.test(q))
    return [
      "The six weeks cover LLM foundations, AI agents, production applications, RAG, enterprise knowledge systems and MCP. The Saturday capstone is the AI Orchard Agent.",
      [6],
    ];
  if (
    /\b(accelerator|mentorship|placement support|standard plan|alumnx (?:programs?|courses?))\b/i.test(
      q,
    ) &&
    /\b(fees?|costs?|pricing|prices?|how much)\b/i.test(q)
  )
    return [
      "The six-week AI FDE Accelerator costs ₹20,060 for Standard or ₹25,000 with Placement Support, including GST. Personalised AI Mentorship for senior professionals costs ₹1,25,000.",
      [5, 7],
    ];
  if (/contact|email|phone/i.test(q))
    return ["Reach Alumnx at support@alumnx.com or +91 99490 14298.", [3]];
  return [
    "I couldn’t verify that just now. Try asking about programs, pricing, curriculum or placements, or contact support@alumnx.com.",
    [],
  ];
}
export function source(page: number) {
  return { page, text: pages[page - 2] };
}
