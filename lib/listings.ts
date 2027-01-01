import { z } from "zod";
import { practice } from "./curriculum";
import { curriculumWeek } from "./gaps";
import { source } from "./knowledge";

// A bounded snapshot of the latest result set preserves the user's order even
// after a reload or a portal update. No links or raw document data are needed.
const field = z.string().max(350);
const skills = z.array(field).max(80);
const points = z.number().int().min(-45).max(35);
export const listingSnapshot = z
  .array(
    z.object({
      title: field,
      company: field,
      location: field,
      experience: field.optional(),
      mode: field.optional(),
      match: skills,
      missing: skills,
      score: z.number().int().min(0).max(100).nullable(),
      points: z
        .object({
          coverage: points,
          skills: points,
          title: points,
          experience: points,
        })
        .optional(),
    }),
  )
  .max(6);
type Listing = z.infer<typeof listingSnapshot>[number];

const ordinals = ["first", "second", "third", "fourth", "fifth", "sixth"];
function positions(q: string) {
  const found = [
    ...q.matchAll(
      /\b(first|second|third|fourth|fifth|sixth)\b|#?(\d{1,2})(?:st|nd|rd|th)?\b/gi,
    ),
  ];
  return [
    ...new Set(
      found.map((m) =>
        m[1] ? ordinals.indexOf(m[1].toLowerCase()) + 1 : Number(m[2]),
      ),
    ),
  ];
}

// Cross-reference the visible job order with the curriculum. The listing
// supplies skill names, and only the overview supplies weeks and projects.
export function learningAnswer(q: string, jobs: Listing[] | undefined) {
  if (
    !jobs ||
    !/\b(?:accelerator|curriculum|course|syllabus|weeks?|program|learn|study)\b/i.test(
      q,
    ) ||
    !/\b(?:missing|lack(?:ing)?|gaps?|need to learn|absent)\b/i.test(q) ||
    !/\b(?:skills?|technologies|jobs?|listings?|roles?|matches|profile)\b/i.test(
      q,
    ) ||
    /\b(?:fees?|cost|placements?|refund|talent hunt|salary)\b/i.test(q)
  )
    return;
  const plain = (answer: string) => ({ answer, sources: [], gap: false });
  if (!jobs.length)
    return plain(
      "The latest search returned no listings. Try clearing the filters.",
    );
  const pos = positions(q.replace(/\bweek\s+\d+/gi, ""));
  if (pos.some((i) => i < 1 || i > jobs.length))
    return plain(
      "The latest search has only " +
        jobs.length +
        (jobs.length === 1 ? " listing." : " listings.") +
        " Choose a job number shown there.",
    );
  const selected = pos.length ? pos.map((i) => jobs[i - 1]) : jobs;
  if (selected.some((j) => j.score === null))
    return plain(
      "Upload your résumé or enter your profile so I can compare it with the listed skills.",
    );
  const names = new Map<string, string>();
  for (const j of selected)
    for (const skill of j.missing) names.set(skill.toLowerCase(), skill);
  if (!names.size)
    return plain(
      selected.some((j) => j.match.length)
        ? "I found no missing skills among the listed requirements. Check the full posting for additional requirements."
        : "The listings have too little skill information to identify gaps.",
    );
  const groups = new Map<number, string[]>();
  const unknown: string[] = [];
  for (const skill of names.values()) {
    const week = curriculumWeek(skill);
    if (!week) {
      unknown.push(skill);
      continue;
    }
    const skills = groups.get(week) ?? [];
    skills.push(skill);
    groups.set(week, skills);
  }
  const target = pos.length
    ? pos
        .map((n) =>
          ["Job " + n, jobs[n - 1].title, jobs[n - 1].company]
            .filter(Boolean)
            .join(" · "),
        )
        .join("\n")
    : "Latest job results";
  const lines = [
    target,
    "These skills appear in the listings but are missing from your profile.",
  ];
  for (const [week, skills] of [...groups].sort(([a], [b]) => a - b)) {
    lines.push(
      "Week " +
        week +
        " · " +
        skills.join(", ") +
        "\nTry using " +
        (skills.length === 1 ? "it" : "them") +
        " in the weekly project, " +
        practice(week) +
        ", and document one test case.",
    );
  }
  if (unknown.length)
    lines.push(
      "The week-by-week syllabus doesn’t specify a week for " +
        unknown.join(", ") +
        ". Confirm coverage with support@alumnx.com.",
    );
  return {
    answer: lines.join("\n\n"),
    sources: [source(6)],
    gap: !groups.size,
  };
}

function summary(job: Listing, n: number) {
  const lines = [
    n + ". " + [job.title, job.company].filter(Boolean).join(" · "),
    [job.location, job.mode, job.experience].filter(Boolean).join(" · "),
  ];
  if (job.score !== null) {
    const p = job.points;
    lines.push("Fit score · " + job.score + "/100");
    if (p)
      lines.push(
        "Skill coverage " +
          p.coverage +
          ", matched skills " +
          p.skills +
          ", title " +
          p.title +
          ", experience " +
          p.experience +
          ".",
      );
    if (job.match.length) lines.push("Matched · " + job.match.join(", "));
    if (job.missing.length)
      lines.push("Missing from profile · " + job.missing.join(", "));
    if (!job.match.length && !job.missing.length)
      lines.push("Limited skill information in this listing.");
  }
  return lines.filter(Boolean).join("\n");
}

export function listingAnswer(q: string, jobs: Listing[] | undefined) {
  if (
    !jobs ||
    /\b(?:find|show|search|list)(?: me)? (?:the )?(?:top|first) \d+|\b\d+\+? (?:years?|months?|yrs?)\b/i.test(
      q,
    ) ||
    /\b(?:weeks?|course|accelerator|programs?|talent hunt|plans?|mentorship|interview prep|curriculum|salary|salaries|stipend)\b/i.test(
      q,
    )
  )
    return;
  const gap =
    /\b(?:skills?.{0,30}(?:missing|lack|gaps?|need to learn)|(?:missing|lack|gaps?).{0,25}skills?)\b/i.test(
      q,
    );
  const compare =
    /\b(?:compare|comparison|difference|versus|vs|above|better|higher|between|apply (?:to |for )?first|prioriti[sz]e)\b/i.test(
      q,
    );
  const reference =
    /\b(?:jobs?|roles?|listings?|results?|matches|ones?|positions?|openings?|recommendations?|rank\w*|scores?)\b/i.test(
      q,
    );
  // "Which should I apply to first?" describes priority, not a reference
  // to listing number one when the user just named another pair.
  const priority = /\b(?:apply (?:to |for )?first|prioriti[sz]e)\b/i;
  const pos = positions(
    q.replace(/\bapply (?:to |for )?first\b(?!\s+(?:job|role|listing))/gi, ""),
  );
  if (
    !pos.length &&
    priority.test(q) &&
    /\b(which|what|these|those)\b/i.test(q)
  )
    pos.push(1, 2);
  const details =
    /\b(?:experience|requirements?|where|location|located|company|skills?|explain|why|details?|remote|hybrid|scores?|about|recommended)\b/i.test(
      q,
    );
  if (
    !gap &&
    !(
      compare &&
      (pos.length >= 2 ||
        (reference &&
          /\b(jobs?|listings?|results?|matches|these|those|ones|scores?|ranked|top)\b/i.test(
            q,
          )))
    ) &&
    !(
      details &&
      pos.length &&
      (reference || /\b(first|second|third|fourth|fifth|sixth)\b/i.test(q))
    )
  )
    return;
  if (!jobs.length)
    return "The latest search returned no listings. Try clearing the filters or searching for another role.";
  if (gap && jobs.every((j) => j.score === null))
    return "Attach a résumé to compare your skills with the listings. These results have no profile to compare against.";
  if (compare && !pos.length) pos.push(1);
  if (compare && pos.length === 1 && pos[0] === 1) pos.push(2);
  if (pos.some((n) => n < 1 || n > jobs.length))
    return (
      "The latest search has only " +
      jobs.length +
      (jobs.length === 1 ? " listing." : " listings.") +
      " Choose a job number shown there."
    );
  if (gap && !pos.length) {
    const counts = new Map<string, { skill: string; indices: number[] }>();
    jobs.forEach((j, i) =>
      j.missing.forEach((skill) => {
        const key = skill.toLowerCase();
        const item = counts.get(key) ?? { skill, indices: [] };
        item.indices.push(i + 1);
        counts.set(key, item);
      }),
    );
    if (!counts.size)
      return jobs.some((j) => j.match.length)
        ? "I found no missing skills among the skills listed for these roles. Check the full postings for additional requirements."
        : "The returned listings have too little skill information for a reliable comparison.";
    const ordered = [...counts.values()].sort(
      (a, b) => b.indices.length - a.indices.length,
    );
    return (
      "Skills listed in the latest results but absent from your profile, starting with the most frequent:\n\n" +
      ordered
        .slice(0, 8)
        .map(
          ({ skill, indices }) =>
            "• " +
            skill +
            " · " +
            (indices.length === 1 ? "job " : "jobs ") +
            indices.join(", "),
        )
        .join("\n") +
      "\n\nIf you already have a skill, use Edit profile to add it and refresh your matches."
    );
  }
  const parts = pos.map((n) => summary(jobs[n - 1], n));
  if (pos.length === 2) {
    const [a, b] = pos.map((n) => jobs[n - 1].score);
    if (a !== null && b !== null) {
      const delta = Math.abs(a - b);
      parts.unshift(
        delta === 0
          ? "Both listings have the same fit score."
          : "Job " +
              (a > b ? pos[0] : pos[1]) +
              " leads by " +
              delta +
              (delta === 1 ? " point." : " points."),
      );
      if (
        delta > 0 &&
        /\b(?:apply|prioriti[sz]e|choose|prefer|recommend|better)\b/i.test(q)
      ) {
        const [winner, runner] = a > b ? pos : [pos[1], pos[0]];
        const best = jobs[winner - 1];
        const other = jobs[runner - 1];
        const overlap = (job: Listing) =>
          job.match.length + " of " + (job.match.length + job.missing.length);
        const evidence =
          best.match.length && other.match.length + other.missing.length
            ? " Your profile matches " +
              overlap(best) +
              " listed skills there and " +
              overlap(other) +
              " for job " +
              runner +
              "."
            : "";
        if (best.match.length && (best.points?.experience ?? 0) >= 0)
          parts.unshift(
            "I’d apply to job " +
              winner +
              " first based on the listed requirements." +
              evidence,
          );
        else
          parts.unshift(
            "Check the experience and skill requirements before prioritizing either listing.",
          );
      }
    } else
      parts.push(
        "These are keyword results. Upload a résumé for personalized fit scores.",
      );
  }
  return parts.join("\n\n");
}
