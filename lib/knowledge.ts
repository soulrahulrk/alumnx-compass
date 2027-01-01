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
const index = pages.map((p) => words(p));
export function retrieve(q: string, history: string) {
  const terms = new Set(words(q)),
    context = new Set(words(history));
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
    [/what is (an? )?(ai )?fde|forward deployed/i, [9]],
    [/project|drone|clinic|capacitor|trading/i, [12, 13, 14]],
    [/what is alumnx|company|about alumnx/i, [2, 3]],
  ];
  return index
    .map((tokens, i) => {
      let score = 0;
      for (const w of new Set([...terms, ...context])) {
        const freq = tokens.filter((t) => t === w).length;
        if (freq)
          score +=
            ((terms.has(w) ? 1 : 0.25) *
              Math.log(18 / (1 + index.filter((a) => a.includes(w)).length)) *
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
  if (/found|ceo|vijender/i.test(q))
    return [
      "Vijender Pochampally, an IIT Guwahati graduate with over 20 years in tech, founded Alumnx AI Labs in 2024. He also teaches the live sessions.",
      [4],
    ];
  if (/curriculum|syllabus/i.test(q))
    return [
      "The six weeks cover LLM foundations, AI agents, production applications, RAG, enterprise knowledge systems and MCP. The Saturday capstone is the AI Orchard Agent.",
      [6],
    ];
  if (/fee|cost|pric|course|program|plan|accelerator/i.test(q))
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
