import { z } from "zod";
import { after } from "next/server";
import { answer, profileSchema, redact, sentiment } from "../../../lib/ai";
import { analyze, readResume } from "../../../lib/resume";
import { matchAdvice, search } from "../../../lib/jobs";
import { blocked, save } from "../../../lib/events";
import type { Stage, Metric, Reply, Job } from "../../../lib/types";
import { jobRequest, needsProfile } from "../../../lib/intent";
import {
  learningAnswer,
  listingAnswer,
  listingSnapshot,
} from "../../../lib/listings";
import { price } from "../../../lib/usage";
import { issueFor, topicFor } from "../../../lib/review";
import { validateEdits } from "../../../lib/profile";
export const maxDuration = 60;
const input = z.object({
  chat: z.uuid(),
  q: z.string().trim().max(1200),
  history: z.string().max(7000),
  profile: profileSchema.optional(),
  revised: z.boolean().optional(),
  filters: z.array(z.string().max(32)).max(3).default([]),
  previous: z.string().max(100).optional(),
  listings: listingSnapshot.optional().catch(undefined),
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
  const { chat, q, previous, revised } = parsed.data;
  let { profile, history } = parsed.data;
  let searchIssue: "portal" | "partial" | undefined;
  if (revised) {
    if (!profile || data?.has("file"))
      return error("Update one profile at a time.");
    const edited = validateEdits(profile);
    if ("error" in edited) return error(edited.error);
    profile = edited.profile;
  }
  if (profile)
    profile = {
      role: redact(profile.role),
      education: redact(profile.education),
      experience: redact(profile.experience),
      skills: profile.skills.map(redact),
    };
  history = redact(history);
  const file = data?.get("file");
  if (file !== null && file !== undefined && !(file instanceof File))
    return error("Invalid attachment.");
  if (!q && !file) return error("Enter a message.");
  let category = topicFor(q);
  let result: Pick<
    Reply,
    | "answer"
    | "sources"
    | "mood"
    | "gap"
    | "mode"
    | "jobs"
    | "query"
    | "filters"
  >;
  let unrelatedFile = false;
  if (file instanceof File) {
    const text = await readResume(file).catch(() => "");
    if (!text)
      return Response.json(
        {
          manual: true,
          error:
            "I couldn’t read the text in this file. For a scan or locked PDF, enter your profile below or use a text-based PDF, DOC or DOCX under 3 MB.",
        },
        { status: 400 },
      );
    stages.push({
      name: "Document parsing",
      input: 0,
      output: 0,
      ms: Date.now() - time,
    });
    const extracted = await analyze(text, stages);
    if (extracted) profile = extracted;
    else unrelatedFile = true;
  }
  const basic = stages.some((s) => s.recovery);
  const intent =
    revised && profile
      ? { query: profile.role, filters: [], explicitRole: false }
      : jobRequest(
          redact(q),
          previous ? redact(previous) : undefined,
          profile,
          file instanceof File,
          parsed.data.filters,
        );
  const snapshot =
    !file && !revised && previous ? parsed.data.listings : undefined;
  const lesson = learningAnswer(q, snapshot);
  const explanation = lesson?.answer ?? listingAnswer(q, snapshot);
  if (unrelatedFile) {
    category = "Upload help";
    result = {
      answer: basic
        ? "I couldn’t identify a reliable profile from this file. Choose Enter profile below to find matches without uploading another document."
        : "I couldn’t identify a résumé in that file. I skipped the job search. Try a document with your skills, education and project or work experience.",
      mode: "Document check",
      sources: [],
      gap: false,
      mood: await sentiment(redact(q) || "Uploaded a document.", stages),
    };
  } else if (explanation) {
    category = "Job comparison";
    stages.push({
      name: "Listing review",
      input: 0,
      output: 0,
      ms: Date.now() - time,
    });
    result = {
      answer: explanation,
      mode: lesson?.sources.length
        ? "Job skills and curriculum"
        : "Latest job results",
      sources: lesson?.sources ?? [],
      gap: lesson?.gap ?? false,
      mood: await sentiment(
        history.slice(-1500) + "\nUser: " + redact(q),
        stages,
      ),
    };
  } else if (
    !file &&
    !profile &&
    ((/\b(resume|cv)\b|résumé/i.test(q) &&
      /review|upload|match|analy[sz]e|attached|check|based on/i.test(q)) ||
      (!intent &&
        needsProfile(q) &&
        /\b(jobs?|roles?|matches|openings?)\b/i.test(q)))
  ) {
    category = "Résumé";
    result = {
      mode: "Upload help",
      mood: await sentiment(redact(q), stages),
      answer:
        "Use the paperclip next to the message box to attach your own or a fictional résumé. Choose a text-based PDF, DOCX or DOC up to 3 MB, then press Send. I’ll extract your profile and look for matching roles on Alumnx Jobs.",
      sources: [],
      gap: false,
    };
  } else if (intent) {
    category = file || revised ? "Résumé" : "Job search";
    const { query, filters, explicitRole } = intent;
    const filter = filters.join(" · ");
    let jobs: Job[] = [];
    let message = "";
    const begin = Date.now();
    // Editing a form has no user utterance to classify.
    const inferred = revised
      ? null
      : sentiment(
          history.slice(-1600) +
            "\nUser: " +
            (redact(q) || "Uploaded a résumé for review."),
          stages,
        );
    try {
      const response = await search(query, profile, filters, explicitRole);
      const limit = q.match(/\b(?:top|first)\s+([1-6])\b/i)?.[1];
      jobs = limit ? response.jobs.slice(0, Number(limit)) : response.jobs;
      message = jobs.length
        ? (profile
            ? "I checked " +
              response.screened +
              " distinct " +
              (response.screened === 1 ? "listing" : "listings") +
              " on Alumnx Jobs. Showing "
            : "I found ") +
          jobs.length +
          " " +
          (profile
            ? jobs.length === 1
              ? "ranked match"
              : "ranked matches"
            : jobs.length === 1
              ? "opening"
              : "openings") +
          (profile ? "" : " on Alumnx Jobs") +
          (filter ? " for " + filter : "") +
          ". " +
          (profile
            ? "\n\n" + matchAdvice(jobs)
            : "Upload a résumé to rank these against your skills.")
        : "No matching listings in the returned results for " +
          [query, filter].filter(Boolean).join(" · ") +
          ". Try another role or a broader location.";
      if (response.broader && jobs.length) {
        message =
          "The portal returned no listings for “" +
          query +
          "”. These are related results for “" +
          response.broader +
          "”, which can also match job descriptions.\n\n" +
          message;
      }
      if (response.partial) {
        searchIssue = "partial";
        message +=
          " Only one search method responded. Retry for a fuller search.";
      }
    } catch {
      searchIssue = "portal";
      message =
        "Alumnx Jobs is temporarily unavailable. Please try your search again.";
    }
    stages.push({
      name: "MCP search + ranking",
      input: 0,
      output: 0,
      ms: Date.now() - begin,
    });
    if (basic)
      message =
        "I used basic text matching because AI extraction didn’t finish. Check the suggested role and skills with Edit profile.\n\n" +
        message;
    if (stages.some((s) => s.limited))
      message =
        "Your profile shows the first 35 distinct skills. Use Edit profile to prioritize the most relevant ones.\n\n" +
        message;
    result = {
      answer: message,
      jobs,
      query,
      filters,
      sources: [],
      mood: await inferred,
      gap: false,
      mode: basic ? "Basic résumé match" : "Alumnx Jobs",
    };
  } else {
    result = await answer(redact(q), history, profile, stages);
    if (result.mode === "Verified lookup") {
      const page = result.sources[0]?.page;
      if (page === 16 || page === 17) category = "Talent hunt";
      if (page === 14 || page === 15) category = "Alumni";
    }
  }
  const cost = price(stages);
  const metric: Metric = {
    id: crypto.randomUUID(),
    chat,
    time,
    category,
    stages,
    cost,
    ms: Date.now() - time,
    gap: result.gap,
    issue: issueFor(q, result, searchIssue),
    count: result.jobs?.length || 0,
    mood: result.mood,
    mode: result.mode,
  };
  // Send the user's answer as soon as it is available. The runtime keeps the
  // write alive after the response, and the local dashboard is immediate.
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    after(
      save(metric).catch(() =>
        console.warn("Team event could not be persisted"),
      ),
    );
  } else await save(metric);
  return Response.json(
    { ...metric, ...result, profile },
    { headers: { "Cache-Control": "no-store" } },
  );
}
