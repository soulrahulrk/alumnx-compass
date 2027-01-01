import { source } from "./knowledge";
// High-stakes claims and ordered curriculum rows are deterministic.
export function verified(q: string) {
  if (
    /\b(contact (details|email|number)|support email|phone number|contact alumnx|office address)\b/i.test(
      q,
    ) &&
    !/refund|placement|job|mentor|fee/i.test(q)
  )
    return {
      page: 3,
      answer:
        "Email support@alumnx.com or call / WhatsApp +91 99490 14298.\n\nOffice: 5th Floor, CS Coworking Spaces, Whitefields, Kondapur, Hyderabad, Telangana 500084.",
    };
  if (
    /\bguarantee\w*|assured/i.test(q) &&
    /placement|job|hired/i.test(q) &&
    !/internship|talent hunt/i.test(q)
  )
    return {
      page: 7,
      answer:
        "Alumnx does not guarantee a job. Both Accelerator plans include daily interview preparation and a personal referral for the top 10 graduates. The ₹25,000 plan adds placement training, mock interviews and placement support for deserving candidates.",
    };
  if (/refund|\bemi(s)?\b|stipend|scholarship/i.test(q))
    return {
      page: 0,
      answer:
        "The Alumnx overview doesn’t specify that. Contact support@alumnx.com for confirmation.",
    };
  if (
    /referrals?|compare|difference|pricing|cost|fees?|price|how much|list.*programs|what.*(?:plans|programs|courses).*offer/i.test(
      q,
    ) &&
    /standard|accelerator|placement|plans?|courses|programs/i.test(q) &&
    !/talent hunt|internship|eligib|who|when|time|schedule|duration|curriculum|syllabus|career|recommend|best for|suit|senior|mentor|project|week|which.*for me/i.test(
      q,
    )
  )
    return {
      page: 7,
      related: [5],
      answer:
        "AI FDE Accelerator · 6 weeks\n\n**Standard · ₹20,060 including GST**\nLive classes, TA support, weekly projects, assessments and daily interview prep.\n\n**With Placement Support · ₹25,000 including GST**\nEverything in Standard plus placement training, mock interviews and Vijender’s placement support for deserving candidates.\n\nBoth plans offer a personal referral from Vijender to the top 10 graduates. Neither guarantees a job.\n\n**Personalised AI Mentorship · ₹1,25,000**\nA separate one-on-one program for senior professionals, limited to 5 leaders per cohort.",
    };
  if (
    /talent hunt/i.test(q) &&
    /winner|prize|rank|top \d|top two/i.test(q) &&
    !/when|date|announce/i.test(q)
  )
    return {
      page: 16,
      answer:
        "The top 2 receive a paid two-month FDE internship at Alumnx AI Labs. Ranks 3–5 receive a personal referral from Vijender for FDE and AI Engineer roles. The top 10 get interview calls. Every participant gets a certificate.",
    };
  if (
    /talent hunt/i.test(q) &&
    /deadline|submit|submission|architecture/i.test(q)
  )
    return {
      page: 16,
      answer:
        "Submit the agent architecture flowchart by 2 January 2027. The final deadline is 3 January 2027 at 23:59:59 IST. Include a GitHub repository, deployed application and 2–3 minute explanation video.",
    };
  if (/how much|cost|price|fee|admission|eligib|when does .*start/i.test(q))
    return;
  const week = q.match(/\bweek\s*([1-6])\b/i)?.[1];
  const topic = /graph rag|hybrid rag|rag eval|agentic rag/i.test(q)
    ? 5
    : /\bmcp\b/i.test(q)
      ? 6
      : /\brag\b/i.test(q)
        ? 4
        : 0;
  const n =
    Number(week) ||
    (/week|teach|cover|curriculum|learn|when|syllabus/i.test(q) &&
    !/(career|roadmap|skills|missing|resume|experience|prerequisite)/i.test(q)
      ? topic
      : 0);
  if (!n || /talent hunt|compare|difference|vs\b|between/i.test(q)) return;
  const section = source(6).text.split(/\nWeek\n[1-6]\n/)[n];
  if (!section) return;
  const [weekday, saturday] = section.split("Sat:");
  const [head, ...items] = weekday.split("•");
  return {
    page: 6,
    answer:
      "Week " +
      n +
      " · " +
      head.replace(/\s+/g, " ").trim() +
      "\n\n" +
      items.map((t) => "• " + t.trim().replace(/\s+/g, " ")).join("\n") +
      "\n\nSaturday · " +
      saturday.split("The weekly projects")[0].trim().replace(/\s+/g, " "),
  };
}
