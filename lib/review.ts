import type { Issue, Metric } from "./types";

// Only the fixed code crosses into analytics. Never persist the question.
export function issueFor(
  q: string,
  result: { mode: string; gap: boolean; jobs?: unknown[] },
  searchIssue?: "portal" | "partial",
): Issue | undefined {
  if (searchIssue) return searchIssue;
  if (result.mode === "Offline guide") return "offline";
  if (result.jobs?.length === 0) return "empty";
  if (!result.gap) return;
  if (/refund/i.test(q)) return "refund";
  if (/\bemi(s)?\b|instalments?|installments?/i.test(q)) return "emi";
  if (/scholarship/i.test(q)) return "scholarship";
  if (/stipend/i.test(q)) return "stipend";
  return "unknown";
}
const actions: Record<Issue | "negative", [string, string]> = {
  emi: [
    "Payment plans",
    "Ask admissions to confirm whether installments are available and publish the terms.",
  ],
  refund: [
    "Refunds",
    "Ask admissions for the cancellation deadline, exceptions and refund timeline.",
  ],
  scholarship: [
    "Scholarships",
    "Verify funding options and eligibility with the program team.",
  ],
  stipend: [
    "Internship stipend",
    "Ask the hiring team which compensation details can be shared.",
  ],
  unknown: [
    "Other unanswered questions",
    "Check coverage of the affected topics in the overview and add test questions.",
  ],
  offline: [
    "Offline replies",
    "Check model availability and retry a question with a known answer.",
  ],
  portal: [
    "Job search unavailable",
    "Check the Alumnx Jobs connection and retry a known role.",
  ],
  partial: [
    "Incomplete searches",
    "Check both keyword and résumé searches. Only some results were available.",
  ],
  empty: [
    "No job matches",
    "Test the role without location or experience filters and check the available listings.",
  ],
  negative: [
    "Negative ratings",
    "Review the topics users rated poorly and retest representative questions.",
  ],
};
export function reviewItems(
  rows: Pick<Metric, "gap" | "feedback" | "issue" | "category">[],
) {
  const groups = new Map<
    keyof typeof actions,
    { count: number; topics: Set<string> }
  >();
  for (const row of rows) {
    const add = (key: keyof typeof actions) => {
      const group = groups.get(key) || { count: 0, topics: new Set<string>() };
      group.count++;
      group.topics.add(row.category);
      groups.set(key, group);
    };
    if (row.issue) add(row.issue);
    else if (row.gap) add("unknown");
    if (row.feedback === "Not happy") add("negative");
  }
  return Array.from(groups, ([key, group]) => ({
    label: actions[key][0],
    action: actions[key][1],
    count: group.count,
    topics: [...group.topics],
  })).sort((a, b) => b.count - a.count);
}
