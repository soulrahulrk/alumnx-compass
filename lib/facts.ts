import { source } from "./knowledge";
// High-stakes claims and ordered curriculum rows are deterministic.
export function verified(q: string) {
  const hunt = /talent hunt|competition|internship|hackathon/i.test(q);
  // Missing policies take priority even if the same question mentions a
  // known fee, course or eligibility rule.
  if (/refund|\bemis?\b|instal+ments?|stipend|scholarship/i.test(q))
    return {
      page: 0,
      answer:
        "The Alumnx overview doesn’t specify that policy or amount. Contact support@alumnx.com for confirmation.",
    };
  if (
    /who (is|was)|which company|where (did|does)|(?:what|which) (?:role|job)/i.test(
      q,
    )
  ) {
    for (const page of [14, 15]) {
      const records = source(page)
        .text.split("\n")
        .map((l) => l.split(/ {3,}/));
      for (const [name, role] of records)
        if (
          role &&
          name.length > 5 &&
          q.toLowerCase().includes(name.toLowerCase())
        )
          return {
            page,
            answer:
              name +
              " is listed in the alumni stories as " +
              role +
              ". This is an individual outcome, not a placement guarantee.",
          };
    }
  }
  if (
    /mentor/i.test(q) &&
    /fee|cost|price|how much|how many|cohort size/i.test(q) &&
    !/accelerator|compare|refund|discount/i.test(q)
  )
    return {
      page: 7,
      related: [8],
      answer:
        "Personalised AI Mentorship costs ₹1,25,000 per participant including GST. Admission is by application, with 5 senior leaders per cohort. It includes individual sessions with Vijender, an AI implementation roadmap and six months of priority support.",
    };
  if (
    !hunt &&
    /accelerator|cohort|demo day|weekday|batch|ta hours/i.test(q) &&
    /start|end date|timing|schedule|when|demo day|ta hours|how long|duration/i.test(
      q,
    ) &&
    !/fee|refund|emi\b|pric|placement|mentor|rag\b|mcp|eligib|week \d|registration|application/i.test(
      q,
    )
  ) {
    return {
      page: 5,
      answer:
        "The listed AI FDE Accelerator runs from 18 Jan to 26 Feb 2027. Demo day is Saturday 27 Feb 2027.\n\nMonday–Friday (IST)\n• Live class with Vijender, 9 to 10 PM\n• Assessment and interview prep, 7:30 to 8 PM\n• TA support, 11 AM to 1 PM and 5 to 7 PM\n\nSaturday project sessions run from 11 AM to 4 PM IST.",
    };
  }
  if (
    !hunt &&
    /accelerator|program|course/i.test(q) &&
    /eligib|prerequisite|prior ai|experience required|can .*fresher|fresher.*join/i.test(
      q,
    ) &&
    !/mentor|senior/i.test(q)
  ) {
    return {
      page: 5,
      answer:
        "The Accelerator is designed for engineers with 1 to 8 years of experience who are comfortable programming. No prior AI experience is required. The overview doesn’t confirm exceptions for freshers. Check with support@alumnx.com if you fall outside that range.",
    };
  }
  if (
    /^(?:please )?(?:what (?:is|does)|define) (?:an? )?(?:ai )?fde(?: mean| stand for)?[.?! ]*$/i.test(
      q,
    )
  )
    return {
      page: 9,
      answer:
        "A Forward Deployed Engineer (FDE) works directly with a customer to understand a workflow, build an AI solution using their systems and data, and deploy and maintain it. The role combines engineering, evaluation and customer communication.",
    };
  if (
    /^(who (is|was|founded)|when was|tell me about|who.s).{0,55}(founder|ceo|vijender|company founded|alumnx( ai labs)?)[?!. ]*$/i.test(
      q,
    ) &&
    !/course|program/i.test(q)
  )
    return {
      page: 4,
      answer:
        "Vijender Pochampally founded Alumnx AI Labs in 2024. He is its CEO and primary instructor. He studied at IIT Guwahati and SIBM Pune and has over 20 years of technology experience.",
    };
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
