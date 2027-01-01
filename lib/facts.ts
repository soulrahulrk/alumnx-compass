import { source } from "./knowledge";
import { weekDescription } from "./curriculum";
import { curriculumWeek } from "./gaps";
// High-stakes claims and ordered curriculum rows are deterministic.
function scheduleTopic(text: string) {
  if (/\b(talent hunt|competition|hackathon|hunt)\b/i.test(text)) return "hunt";
  if (
    /\b(accelerator|cohort|demo day|weekday|batch|ta hours|course)\b/i.test(
      text,
    )
  )
    return "accelerator";
  if (/\binternship\b/i.test(text)) return "hunt";
  if (
    /\b(mentorship|jobs?|roles?|projects?|company|founder|founded|ceo|alumni)\b/i.test(
      text,
    )
  )
    return "other";
}

const planComparison =
  "AI FDE Accelerator · 6 weeks\n\n**Standard · ₹20,060 including GST**\nLive classes, TA support, weekly projects, assessments and daily interview prep.\n\n**With Placement Support · ₹25,000 including GST**\nFor ₹4,940 more, you get everything in Standard plus placement training, mock interviews and Vijender’s placement support for deserving candidates.\n\nBoth plans offer a personal referral from Vijender to the top 10 graduates. Neither guarantees a job.";

function acceleratorEntry(q: string) {
  const short =
    /\b(?:(?:[1-9]|10|11|one|two|three|four|five|six|seven|eight|nine|ten|eleven)[ -]months?|less than (?:a|one|1) year)\b/i.test(
      q,
    );
  return (
    "The Accelerator is designed for engineers with 1 to 8 years of experience who are comfortable programming. No prior AI experience is required. " +
    (short && /intern/i.test(q)
      ? "An internship of less than a year alone falls short of that range. The overview doesn’t say how internships count. Check with support@alumnx.com before enrolling."
      : "The overview doesn’t confirm exceptions for freshers. Check with support@alumnx.com if you fall outside that range.")
  );
}

export function verified(q: string, history = "") {
  const recent = history
    .split(/^User: /m)
    .slice(1)
    .reverse()
    .map((turn) => scheduleTopic(turn.split("\n")[0]))
    .find(Boolean);
  const topicNow = scheduleTopic(q) ?? recent;
  const hunt = topicNow === "hunt";
  // Missing policies take priority even if the same question mentions a
  // known fee, course or eligibility rule.
  if (
    /refund|\bemis?\b|instal+ments?|stipend|scholarship|discount|promo code/i.test(
      q,
    )
  )
    return {
      page: 0,
      answer:
        /refund/i.test(q) && /\bemis?\b|instal+ments?/i.test(q)
          ? "The overview doesn’t say whether EMI payments are available or whether you can get a refund after withdrawing. Contact support@alumnx.com to confirm both policies before paying."
          : "The Alumnx overview doesn’t specify that policy or amount. Contact support@alumnx.com for confirmation.",
    };
  const eligibility =
    /eligib|who can (?:join|participate|apply)|can i (?:join|participate|apply|enrol)|graduates? of|qualify/i.test(
      q,
    );
  if (hunt) {
    if (
      /internship|interns?\b/i.test(q) &&
      /start|begin|join(?:ing)? date/i.test(q)
    )
      return {
        page: 0,
        answer:
          "The overview doesn’t specify the internship start date. The 7 January date is the announcement of the winners. Check alumnx.com/fde-talent-hunt or contact support@alumnx.com for the start date.",
      };
    if (
      /sessions?|mentoring|meetings?|timings?/i.test(q) &&
      !/accelerator|fee|cost/i.test(q)
    )
      return {
        page: 17,
        answer:
          "During the FDE Talent Hunt, Vijender hosts live sessions every day from 8:30 to 9 PM IST. The meeting link is shared in the WhatsApp group.",
      };
    const details: string[] = [];
    if (eligibility) {
      const year = q.match(
        /\b(20\d{2}) graduate\b|\bgraduat(?:e|ed|ing)(?: in)? (20\d{2})\b/i,
      );
      const y = Number(year?.[1] ?? year?.[2]);
      details.push(
        "The FDE Talent Hunt is an individual challenge open to graduates of 2026 or earlier." +
          (year
            ? " A " +
              y +
              " graduate " +
              (y <= 2026 ? "meets" : "doesn’t meet") +
              " the graduation cutoff."
            : ""),
      );
      if (/\baccelerator\b/i.test(q)) details.push(acceleratorEntry(q));
    }
    if (
      /deadline|submit|submission|architecture|deliverables?|due date/i.test(q)
    )
      details.push(
        "Submit the agent architecture flowchart by 2 January 2027. The final deadline is 3 January 2027 at 23:59:59 IST. Include a GitHub repository, deployed application and 2–3 minute explanation video.",
      );
    if (
      /\b(win|winners?|prizes?|ranks?|top \d+|top two|rewards?|results?|announce\w*)\b/i.test(
        q,
      )
    )
      details.push(
        "The top 2 receive a paid two-month FDE internship at Alumnx AI Labs and are announced on 7 January. Ranks 3–5 receive a personal referral from Vijender for FDE and AI Engineer roles. The top 10 get interview calls. Every participant gets a certificate.",
      );
    if (details.length)
      return {
        page: 16,
        related: eligibility && /\baccelerator\b/i.test(q) ? [5] : [],
        answer: details.join("\n\n"),
      };
  }
  const asksPrice =
    /\b(?:compare|difference|extra|more|fees?|costs?|how much|price|pricing)\b/i.test(
      q,
    );
  if (
    asksPrice &&
    /\b(?:accelerator|plans?|standard|placement support)\b/i.test(q) &&
    /guarantee\w*|assured|mock interviews?/i.test(q) &&
    !/mentor|talent hunt/i.test(q)
  )
    return { page: 7, related: [5], answer: planComparison };
  if (
    /\bmock interviews?\b/i.test(q) &&
    /\bboth\b|standard|cheaper|less expensive|placement support|plans?|accelerator/i.test(
      q,
    ) &&
    !/fees?|cost|how much/i.test(q)
  )
    return {
      page: 7,
      answer:
        (/\bboth\b|standard|cheaper|less expensive/i.test(q) &&
        /^(?:do|does|are|can|is|will)/i.test(q)
          ? "No. "
          : "") +
        "Only the Accelerator with Placement Support includes mock interviews and placement training. The lower-priced Standard plan includes daily assessment and interview preparation." +
        (/referr/i.test(q)
          ? " Both plans offer a personal referral from Vijender to the top 10 graduates."
          : ""),
    };
  if (
    /^(?:what is an? |what.s an? )?fde and how (?:do|can) i become one/i.test(q)
  )
    return {
      page: 9,
      related: [10],
      answer:
        "A Forward Deployed Engineer (FDE) works with a customer to understand a workflow, build an AI solution and deploy it in their systems.\n\nStart with a small chatbot using an LLM API. Add retrieval from your own documents, then tool calling. Test the answers, set up monitoring and guardrails, and connect a real service with MCP.\n\nDeploy two or three projects. In each README, explain the customer problem, what you built, the trade-offs and how you evaluated it.",
    };
  if (
    /who (is|was)|which company|where (did|does)|(?:what|which) (?:role|job)|salary|package|did .* (?:get|land)|tell me about/i.test(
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
    /\b(?:salar(?:y|ies)|package|ctc|pay rise|how much (?:will|can) i earn)\b/i.test(
      q,
    ) &&
    !/alumni|alumnus|success stor/i.test(q)
  )
    return {
      page: 0,
      answer:
        "The overview doesn’t specify a salary you can expect after the program. Individual alumni outcomes don’t establish a typical salary or a guaranteed placement.",
    };
  if (
    /\b(?:success stor(?:y|ies)|alumni (?:example|outcome|testimonial)s?)\b/i.test(
      q,
    ) &&
    !/salary|package|ctc/i.test(q)
  )
    return {
      page: 14,
      answer:
        "Deepanshu Sonwane became an Artificial Intelligence Engineer at DataBeat. He credits the daily structure and hands-on projects with helping him build real AI systems and move into the role.\n\nSai Santhosh Mandava, an SDE at EPAM, highlights the progression from fundamentals to shipping projects. These are individual outcomes. Alumnx does not guarantee placement.",
    };
  if (
    /\b(?:fresher|fresh graduate|no (?:work |professional )?experience|zero experience)\b/i.test(
      q,
    ) &&
    /program|course|accelerator|where (?:do|should) i start/i.test(q) &&
    !hunt &&
    !/fees?|cost|price|mentor/i.test(q)
  )
    return {
      page: 5,
      related: [11],
      answer:
        "The AI FDE Accelerator is aimed at engineers with 1 to 8 years of experience. It requires programming comfort but no prior AI experience. The overview doesn’t confirm an exception for new graduates. Check with support@alumnx.com before enrolling.\n\nFor freshers, the overview recommends strong programming fundamentals, one or two deployed projects and a visible GitHub profile. Internships and open-source work also count.",
    };
  if (
    topicNow === "accelerator" &&
    /time commitment|hours (?:a|per|each) (?:day|week)|workload|how much time/i.test(
      q,
    )
  )
    return {
      page: 5,
      answer:
        "Plan for about 4 to 5 hours per weekday, including self-paced videos. Saturday project sessions run from 11 AM to 4 PM IST. Together that is about 25 to 30 hours in a typical week.",
    };
  if (/\bpriority support\b/i.test(q) && !/fees?|cost|price/i.test(q))
    return {
      page: 8,
      related: [7],
      answer:
        "Personalised AI Mentorship includes 6 months of priority support over WhatsApp and email.",
    };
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
    topicNow === "accelerator" &&
    /start|end date|timing|schedule|when|demo day|ta hours|how long|duration/i.test(
      q,
    ) &&
    !/fee|refund|emi\b|pric|placement|mentor|rag\b|mcp|langchain|langgraph|crewAI|llms?\b|eligib|weeks?\s*\d|registration|application|alumnx founded/i.test(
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
    (eligibility ||
      /prerequisite|prior ai|experience required|can .*fresher|fresher.*join/i.test(
        q,
      )) &&
    !/mentor|senior/i.test(q)
  ) {
    return {
      page: 5,
      answer: acceleratorEntry(q),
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
    (/\bVijender\b/i.test(q) ||
      (/\bAlumnx\b/i.test(q) && /\b(?:founder|founded|ceo)\b/i.test(q))) &&
    /\b(?:background|career|education|qualifications?|work experience|previous roles?|studied)\b/i.test(
      q,
    ) &&
    !/\b(?:fees?|price|plans?|placements?|courses?|programs?|mentorship|contact|phone|email|address|accelerator|talent hunt|salary|net worth|family|age)\b/i.test(
      q,
    )
  )
    return {
      page: 4,
      answer:
        "Vijender Pochampally founded Alumnx AI Labs in 2024. He is the CEO and primary instructor.\n\nHe earned a B.Tech from IIT Guwahati and an MBA from SIBM Pune. His 20+ years in technology include engineering at TCS and Infosys, consulting at Deloitte, and leading engineering and data science teams at companies including BuzzBoard and HighRadius.",
    };
  if (
    /^(who (is|was|founded)|when was|tell me about|who.s).{0,55}(founder|ceo|vijender|company founded|alumnx( ai labs)?(?: founded| and when)?)[?!. ]*$/i.test(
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
    /placement|job|hired|(?:25,?000|20,?060|standard|accelerator) plan/i.test(
      q,
    ) &&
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
        planComparison +
        (/\b(?:programs|courses|offerings)\b/i.test(q)
          ? "\n\n**Personalised AI Mentorship · ₹1,25,000**\nA separate one-on-one program for senior professionals, limited to 5 leaders per cohort."
          : ""),
    };
  if (/how much|cost|price|fee|admission|eligib/i.test(q)) return;
  const pair = q.match(
    /\bweeks?\s*([1-6])\s*(?:and|vs\.?|versus|&|,)\s*(?:week\s*)?([1-6])\b/i,
  );
  if (pair)
    return {
      page: 6,
      answer: [pair[1], pair[2]]
        .map((n) => weekDescription(Number(n)))
        .join("\n\n"),
    };
  const week = q.match(/\bweek\s*([1-6])\b/i)?.[1];
  const topic =
    /graph rag|hybrid rag|rag eval|agentic rag|advanced rag|rag observability|security in rag/i.test(
      q,
    )
      ? 5
      : /\bmcp\b/i.test(q)
        ? 6
        : /\brag\b|retrieval[ -]augmented generation/i.test(q)
          ? 4
          : (curriculumWeek(
              q.match(
                /\b(?:langgraph|langchain|crewai|google adk|agno|llms?|generative ai|vector databases)\b/i,
              )?.[0] ?? "",
            ) ?? 0);
  const n =
    Number(week) ||
    (/week|teach|cover|curriculum|learn|when|syllabus/i.test(q) &&
    !/(career|roadmap|skills|missing|resume|experience|prerequisite)/i.test(q)
      ? topic
      : 0);
  if (!n || /talent hunt|compare|difference|vs\b|between/i.test(q)) return;
  if (
    !week &&
    n === 4 &&
    /\brag\b|retrieval[ -]augmented generation/i.test(q) &&
    !/embed|chunk|vector|multimodal|multi modal|persistent memory/i.test(q)
  )
    return {
      page: 6,
      answer:
        "RAG starts in Week 4 with retrieval, embeddings and chunking. Week 5 adds evaluation, security and advanced methods including Graph RAG and Hybrid RAG.\n\n" +
        weekDescription(4, true) +
        "\n\n" +
        weekDescription(5, true),
    };
  return { page: 6, answer: weekDescription(n) };
}
