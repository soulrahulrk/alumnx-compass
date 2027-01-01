import { z } from "zod";
import { after } from "next/server";
import { answer, profileSchema, redact, sentiment } from "../../../lib/ai";
import {
  analyze,
  readResume,
  readScan,
  ScanRequired,
} from "../../../lib/resume";
import { scanHelp } from "../../../lib/scan";
import { matchAdvice, search, widerSummary } from "../../../lib/jobs";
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
import { archive } from "../../../lib/saves";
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
  const scan = data?.get("scanText") ?? null;
  if (scan !== null && (revised || data?.has("file")))
    return error("Send one résumé at a time.");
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
  const attachment = file instanceof File || scan !== null;
  if (!q && !attachment) return error("Enter a message.");
  let category = topicFor(q);
  let result: Pick<
    Reply,
    | "answer"
    | "sources"
    | "mood"
    | "gap"
    | "mode"
    | "jobs"
    | "searchSummary"
    | "query"
    | "filters"
  >;
  let unrelatedFile = false;
  if (attachment) {
    let text;
    try {
      text = file instanceof File ? await readResume(file) : readScan(scan);
    } catch (reason) {
      if (reason instanceof ScanRequired && data?.get("canScan") === "1")
        return Response.json({ scan: true }, { status: 202 });
      return Response.json(
        {
          manual: true,
          error:
            "Use an unlocked PDF or Word file under 3 MB, a clear English scan of up to 3 pages, or choose Enter profile.",
        },
        { status: 400 },
      );
    }
    if (!text) return error(scanHelp);
    stages.push({
      name: scan === null ? "Document parsing" : "OCR text validation",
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
          attachment,
          parsed.data.filters,
        );
  const snapshot =
    !attachment && !revised && previous ? parsed.data.listings : undefined;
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
    !attachment &&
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
        "Use the paperclip to attach your own or a fictional résumé (PDF, DOCX or DOC up to 3 MB), then press Find jobs. I can also read clear English scans of up to 3 PDF pages.",
      sources: [],
      gap: false,
    };
  } else if (intent) {
    category = attachment || revised ? "Résumé" : "Job search";
    const { query, filters, explicitRole } = intent;
    const filter = filters.join(" · ");
    let jobs: Job[] = [];
    let message = "";
    let searchSummary: string | undefined;
    const notices: string[] = [];
    if (scan !== null)
      notices.push("Scanned PDF. Check your role and skills in Edit profile.");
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
      if (response.partial) {
        searchIssue = "partial";
        notices.push(
          "Partial results. Only one search method responded. Try again for a fuller search.",
        );
      }
      if (jobs.length) {
        const noun = profile
          ? jobs.length === 1
            ? "match"
            : "matches"
          : jobs.length === 1
            ? "opening"
            : "openings";
        const count = profile
          ? ` from ${response.screened} ${response.screened === 1 ? "listing" : "listings"}`
          : "";
        const term =
          profile && !explicitRole && category === "Résumé"
            ? ""
            : ` for ${query}`;
        searchSummary =
          (response.broader
            ? widerSummary(
                query,
                response.broader,
                jobs.length,
                response.relatedOnly,
              )
            : `${jobs.length} ${noun}${term}${count}`) +
          (filter ? " · " + filter : "");
        message =
          searchSummary +
          "\n\n" +
          (profile
            ? matchAdvice(jobs)
            : "Attach a résumé to see which jobs match your skills.");
      } else {
        message =
          "No matches for " +
          [query, filter].filter(Boolean).join(" · ") +
          (filter
            ? ". Clear filters or try another role."
            : ". Try a related role or a broader location.");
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
      notices.push(
        "AI extraction didn’t finish. I used basic text matching. Check your role and skills in Edit profile.",
      );
    if (stages.some((s) => s.limited))
      notices.push(
        "Only the first 35 skills were used. Edit your profile to prioritize others.",
      );
    const withNotices = (text: string) => [text, ...notices].join("\n");
    result = {
      answer: withNotices(message),
      searchSummary: searchSummary && withNotices(searchSummary),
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
  let cloudSave: "saved" | "unconfirmed" | "skipped" | undefined;
  if (attachment && req.headers.get("x-compass-save") === "1") {
    const original = scan === null ? file : data?.get("scanOriginal");
    cloudSave = "skipped";
    if (
      !unrelatedFile &&
      profile &&
      original instanceof File &&
      category === "Résumé"
    ) {
      try {
        const saved = await archive(original, scan !== null, {
          profile,
          jobs: result.jobs ?? [],
          summary: result.searchSummary ?? result.answer,
        });
        if (saved) cloudSave = "saved";
      } catch {
        cloudSave = "unconfirmed";
      }
    }
  }
  return Response.json(
    { ...metric, ...result, profile, cloudSave },
    { headers: { "Cache-Control": "no-store" } },
  );
}
