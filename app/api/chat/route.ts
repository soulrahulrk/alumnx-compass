import { z } from "zod";
import { answer, profileSchema, redact, sentiment } from "../../../lib/ai";
import { analyze, readResume } from "../../../lib/resume";
import { search } from "../../../lib/jobs";
import { blocked, save } from "../../../lib/events";
import type { Stage, Metric, Reply, Job } from "../../../lib/types";
export const maxDuration = 60;
const input = z.object({
  chat: z.uuid(),
  q: z.string().trim().max(1200),
  history: z.string().max(7000),
  profile: profileSchema.optional(),
  previous: z.string().max(100).optional(),
});
const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });
export async function POST(req: Request) {
  if (blocked(req))
    return error("Please wait a minute before sending more messages.", 429);
  if (Number(req.headers.get("content-length")) > 3300000)
    return error("Choose a file smaller than 3 MB.", 413);
  const time = Date.now(),
    stages: Stage[] = [];
  const data = await req.formData().catch(() => null);
  const parsed = input.safeParse(
    await Promise.resolve()
      .then(() => JSON.parse(String(data?.get("data"))))
      .catch(() => null),
  );
  if (!parsed.success)
    return error("Please shorten your message or start a new conversation.");
  const { chat, q, previous } = parsed.data;
  let { profile, history } = parsed.data;
  history = redact(history);
  const file = data?.get("file");
  if (!q && !file) return error("Enter a message.");
  let category = /price|cost|fee|gst|plan/i.test(q)
    ? "Pricing"
    : /course|accelerator|program|week|placement/i.test(q)
      ? "Programs"
      : /hunt|internship/i.test(q)
        ? "Talent hunt"
        : /career|fde|skill/i.test(q)
          ? "Careers"
          : "General";
  let result: Pick<
    Reply,
    "answer" | "sources" | "mood" | "gap" | "mode" | "jobs" | "query"
  >;
  if (file instanceof File) {
    const text = await readResume(file).catch(() => "");
    if (!text)
      return error(
        "I couldn’t read this résumé. Use a text-based PDF, DOC or DOCX under 3 MB.",
      );
    stages.push({
      name: "Document parsing",
      input: 0,
      output: 0,
      ms: Date.now() - time,
    });
    try {
      profile = await analyze(text, stages);
    } catch {
      return error(
        "Résumé analysis is unavailable. Please retry shortly.",
        503,
      );
    }
  }
  const refine =
    previous &&
    /\b(remote|hybrid|onsite|fresher[s]?|only|instead|similar|in \w+)\b/i.test(
      q,
    ) &&
    !/\b(course|program|accelerator|placement|plan|mentor)\b/i.test(q);
  const jobsIntent =
    /\b(jobs?|openings?|vacancies|hiring|opportunities|positions?)\b/i.test(
      q,
    ) &&
    !/\b(guarantee\w*|placement|board|course|accelerator|program|hunt|promise\w*|support|portal)\b/i.test(
      q,
    );
  const discuss =
    previous &&
    /\b(compare|why|explain|second|first|third|skills?|gap|difference)\b/i.test(
      q,
    );
  if (file || ((jobsIntent || refine) && !discuss)) {
    category = file ? "Résumé" : "Job search";
    const filter =
      q
        .match(
          /\b(remote|hybrid|onsite|freshers?|hyderabad|delhi|pune|mumbai|noida|bengaluru|bangalore|chennai|gurugram|chandigarh)\b/i,
        )?.[0]
        ?.replace(/freshers/i, "fresher") || "";
    const term = redact(q)
      .replace(
        /\b(please|show|me|find|search|for|i|want|jobs?|openings?|vacancies|hiring|opportunities|positions?|remote|hybrid|freshers?|only|my|resume|résumé|matching|in|near|based|on|relevant|some|any|available|the|a|an|as|roles?|suitable|best|match|profile|to|can|you|recommend|similar|instead|which|are|that|skills|fit|give|with|looking|like|more|now)\b/gi,
        " ",
      )
      .replace(filter, "")
      .replace(/[^a-z0-9+#. ]/gi, "")
      .trim()
      .replace(/\s+/g, " ");
    const query =
      (file
        ? profile?.role
        : term || previous || profile?.role || filter || "AI Engineer"
      )?.slice(0, 65) || "AI Engineer";
    let jobs: Job[] = [];
    let message = "";
    const begin = Date.now();
    const inferred = sentiment(
      history.slice(-1600) +
        "\nUser: " +
        (redact(q) || "Uploaded a résumé for review."),
      stages,
    );
    try {
      jobs = await search(
        query,
        profile,
        /bangalore/i.test(filter) ? "Bengaluru" : filter,
        !!profile && !file && query !== profile.role,
      );
      message = jobs.length
        ? "I found " +
          jobs.length +
          " " +
          (profile ? "ranked matches" : "openings") +
          " on Alumnx Jobs" +
          (filter ? " for " + filter : "") +
          ". " +
          (profile
            ? "Scores reflect listed skill and role overlap, with a penalty for senior roles for freshers."
            : "Upload a résumé to rank these against your skills.")
        : "No matches found for " +
          query +
          " " +
          filter +
          ". Try another role or a broader location.";
    } catch {
      message =
        "Alumnx Jobs is temporarily unavailable. Please try your search again.";
    }
    stages.push({
      name: "MCP search + ranking",
      input: 0,
      output: 0,
      ms: Date.now() - begin,
    });
    result = {
      answer: message,
      jobs,
      query,
      sources: [],
      mood: await inferred,
      gap: false,
      mode: "Alumnx Jobs",
    };
  } else {
    result = await answer(redact(q), history, profile, stages);
  }
  const cost =
    stages.reduce(
      (n, s) =>
        n +
        s.input * Number(process.env.INPUT_USD_PER_MILLION || 0.05) +
        s.output * Number(process.env.OUTPUT_USD_PER_MILLION || 0.16),
      0,
    ) / 1e6;
  const metric: Metric = {
    id: crypto.randomUUID(),
    chat,
    time,
    category,
    stages,
    cost,
    ms: Date.now() - time,
    gap: result.gap,
    count: result.jobs?.length || 0,
    mood: result.mood,
    mode: result.mode,
  };
  await save(metric).catch(() => console.warn("Analytics write unavailable"));
  return Response.json({ ...metric, ...result, profile });
}
