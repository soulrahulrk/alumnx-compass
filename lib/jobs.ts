import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Profile, Job } from "./types";
const allowed = ["search_jobs_by_keyword", "search_jobs_by_resume"];
export async function connect() {
  const url = new URL(process.env.ALUMNX_MCP_URL!.trim());
  if (
    url.origin !== "https://api.alumnx.com" ||
    !url.pathname.startsWith("/mcp/")
  )
    throw Error("Unexpected MCP host");
  const client = new Client({ name: "alumnx-compass", version: "1.0.0" });
  await client.connect(
    new StreamableHTTPClientTransport(url, {
      requestInit: { redirect: "error" },
    }),
    { timeout: 7000 },
  );
  const tools = (await client.listTools({}, { timeout: 6000 })).tools.filter(
    (t) => allowed.includes(t.name),
  );
  return { client, tools };
}
export function objects(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap(objects);
  if (!value || typeof value !== "object") return [];
  const row = value as Record<string, unknown>;
  if (typeof row.text === "string") {
    try {
      return objects(JSON.parse(row.text));
    } catch {
      return row.text
        .split(/^\s*\d+\.\s+\*\*/m)
        .slice(1)
        .map((block) => {
          const [header, ...lines] = block.split("\n");
          const [title, company] = header.split(/\*\*(?: at )?/);
          const details = lines.join("\n");
          return {
            title,
            company,
            location: details.match(/Location:\s*([^|\n]+)/)?.[1].trim(),
            description: details.split("Apply:")[0],
            url: details.match(
              /Apply:\s*(https:\/\/alumnx\.com\/jobs\/[\w-]+)/,
            )?.[1],
          };
        });
    }
  }
  if (row.title || row.job_title || row.jobTitle || row.position) return [row];
  return Object.values(row).flatMap(objects);
}
const skills =
  "Python,JavaScript,TypeScript,React,Node.js,Java,SQL,PostgreSQL,AWS,Azure,GCP,FastAPI,Django,RAG,LangChain,PyTorch,TensorFlow,Docker,Kubernetes,Git,Excel,Power BI,Machine Learning,LLM,Data Science".split(
    ",",
  );
const pattern = (w: string) =>
  new RegExp(
    "(^|[^a-z0-9+#])" +
      w.replace(/[.*+?^$}{()|[\]\\]/g, "\\$&") +
      "s?(?=$|[^a-z0-9+#])",
    "ig",
  );
const has = (s: string, w: string) => pattern(w).test(s);
const aliases = new Map([
  ["llms", "llm"],
  ["large language models", "llm"],
  ["large language model", "llm"],
  ["reactjs", "react"],
  ["react.js", "react"],
  ["react js", "react"],
  ["nodejs", "node.js"],
  ["node js", "node.js"],
  ["js", "javascript"],
  ["c sharp", "c#"],
  ["csharp", "c#"],
  ["postgres", "postgresql"],
  ["ml", "machine learning"],
  ["genai", "generative ai"],
  ["gen ai", "generative ai"],
  ["retrieval augmented generation", "rag"],
  ["retrieval-augmented generation", "rag"],
]);
function skillKey(skill: string) {
  const key = skill.trim().toLowerCase().replace(/\s+/g, " ");
  return aliases.get(key) ?? key;
}
function uniqueSkills(names: string[]) {
  return [
    ...new Map(
      names.filter((s) => s.trim()).map((s) => [skillKey(s), s.trim()]),
    ).values(),
  ];
}
// Reserve longer names first. A standalone mention elsewhere in the listing
// can still count independently, for example "React and React Native".
export function inferSkills(text: string, extra: string[]) {
  const candidates = Array.from(
    new Set([
      ...skills,
      "C++",
      "C#",
      "React Native",
      "SQL Server",
      "Generative AI",
      "Graph RAG",
      "Hybrid RAG",
      ...aliases.keys(),
      ...extra.filter((s) => s.trim()),
    ]),
  ).sort((a, b) => b.length - a.length);
  const found: string[] = [];
  for (const name of candidates) {
    const next = text.replace(pattern(name), "$1 ");
    if (next !== text) found.push(name);
    text = next;
  }
  return uniqueSkills(found);
}
function listedSkills(row: Record<string, unknown>) {
  const structured = Array.isArray(row.skills) ? row.skills : [row.skills];
  const labeled = [
    row.description,
    row.job_description,
    row.requirements,
  ].flatMap((text) =>
    typeof text === "string"
      ? [...text.matchAll(/\bSkills:[ \t]*([^|\r\n]+)/gi)].map((m) => m[1])
      : [],
  );
  return [...structured, ...labeled].flatMap((s) =>
    typeof s === "string" ? s.split(/[,;|\n]/) : [],
  );
}
export function rankWithCounts(
  rows: Record<string, unknown>[],
  profile?: Profile,
  filter: string | string[] = "",
  keyword = "",
  technology?: string,
) {
  const filters = Array.isArray(filter) ? filter : filter ? [filter] : [];
  const candidateSkills = new Set(
    profile?.skills.map(skillKey).filter(Boolean),
  );
  const combined = new Map<
    string,
    Record<string, unknown> & { skills: string[] }
  >();
  const result: Job[] = [];
  const related: Job[] = [];
  let screened = 0;
  for (const r of rows) {
    const url = String(
      r.job_link ||
        r.job_url ||
        r.jobLink ||
        r.jobUrl ||
        r.url ||
        r.link ||
        r.apply_url ||
        "",
    );
    if (!/^https:\/\/alumnx\.com\/jobs\/[\w-]+$/.test(url)) continue;
    const existing = combined.get(url);
    if (!existing) combined.set(url, { ...r, skills: listedSkills(r) });
    else
      combined.set(url, {
        ...r,
        ...existing,
        skills: [...existing.skills, ...listedSkills(r)],
        experience: existing.experience || r.experience,
        mode: existing.mode || r.mode,
        company: existing.company || r.company,
        location: existing.location || r.location,
        description: [existing.description, r.description]
          .filter(Boolean)
          .join("\n"),
      });
  }
  for (const [url, r] of combined) {
    const title = String(
      r.title || r.job_title || r.jobTitle || r.position || "",
    ).trim();
    if (!title) continue;
    screened++;
    const location = String(r.location || r.job_location || "");
    const company = String(r.company_name || r.company || r.companyName || "");
    const body = [
      title,
      r.description,
      r.job_description,
      r.skills,
      r.requirements,
      r.experience,
    ]
      .filter(Boolean)
      .join("\n");
    const experience = String(
      r.experience || body.match(/Experience:\s*([^|\n]+)/i)?.[1] || "",
    ).trim();
    const mode = String(
      r.mode || body.match(/Mode:\s*([^|\n]+)/i)?.[1] || "",
    ).trim();
    const years = Number(
      (experience || body).match(
        /\b(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*\d+)?\+?\s*(?:years?|yrs?)\b/i,
      )?.[1] ?? NaN,
    );
    const juniorRole =
      (Number.isNaN(years) || years === 0) &&
      !/\b(?:no|not (?:open to|for)) freshers?\b/i.test(body) &&
      (/\bfreshers?\b|trainee|\bintern(ship)?\b|entry[- ]level/i.test(body) ||
        /^0\b/.test(experience));
    if (
      !filters.every((f) => {
        if (f === "fresher") return juniorRole;
        if (/^onsite$/i.test(f)) return /office|on[ -]?site/i.test(mode);
        if (/^(?:hybrid|remote)$/i.test(f)) return has(mode || location, f);
        if (/delhi|noida|gurugram|gurgaon/i.test(f) && /ncr/i.test(f))
          return /delhi|noida|gurugram|gurgaon|faridabad|ghaziabad/i.test(
            location,
          );
        if (/gurugram|gurgaon/i.test(f))
          return /gurugram|gurgaon/i.test(location);
        if (/bengaluru|bangalore/i.test(f))
          return /bangalore|bengaluru/i.test(location);
        return has(location, f);
      })
    )
      continue;

    // Explicit portal skills outrank inference from the title. Match whole
    // technologies or known aliases so e.g. C never earns credit for C++.
    const listed = uniqueSkills(r.skills);
    const required = listed.length
      ? listed
      : inferSkills(body, profile?.skills ?? []);
    const matched = (s: string) => candidateSkills.has(skillKey(s));
    const match = profile ? required.filter(matched) : [];
    const missing = profile ? required.filter((s) => !matched(s)) : [];
    const role = [
      ...new Set((keyword || profile?.role || "").toLowerCase().split(/\s+/)),
    ].filter((w) => w && has(title, w)).length;
    const senior =
      years >= 3 ||
      /\bsenior\b|\bsr\.?\s|lead\b|manager|architect|principal|staff engineer/i.test(
        title,
      );
    const tenure = profile?.experience.match(
      /\b(\d+(?:\.\d+)?)\+?\s*(years?|yrs?|months?|mos?)\b/i,
    );
    const candidateYears = tenure
      ? Number(tenure[1]) / (/^m/i.test(tenure[2]) ? 12 : 1)
      : NaN;
    const junior = Number.isFinite(candidateYears)
      ? candidateYears < 2
      : /\bfreshers?\b|\bstudent\b|\bintern(?:ship)?\b|\bentry[- ]level\b|\b(?:no|zero) (?:prior |professional |work )*experience\b|academic project/i.test(
          profile?.experience || "",
        );
    const incompatible =
      (junior && senior) ||
      (Number.isFinite(candidateYears) && years > candidateYears + 1);
    const reason = incompatible
      ? "Experience requirement may exceed the profile"
      : junior && juniorRole
        ? "Entry-level evidence in the listing"
        : !listed.length
          ? "Limited skill details from the portal"
          : "Scored from listed skills and role";
    if (filters.includes("fresher") && senior) continue;
    const points = profile
      ? {
          coverage: Math.round(
            (35 * match.length) / Math.max(1, match.length + missing.length),
          ),
          skills: Math.min(25, Math.round(match.length * 8.5)),
          title: Math.min(20, role * 10),
          experience: incompatible
            ? -45
            : junior && juniorRole
              ? 20
              : !junior &&
                  Number.isFinite(candidateYears) &&
                  experience &&
                  candidateYears >= years
                ? 10
                : 0,
        }
      : undefined;
    const score = points
      ? Math.max(
          0,
          Object.values(points).reduce((sum, n) => sum + n, 0),
        )
      : null;
    if (score === 0) continue;
    const job: Job = {
      url,
      title,
      location,
      company,
      match,
      missing,
      score,
      points,
      experience,
      mode,
      reason,
    };
    if (technology) {
      // Keyword results often contain only a title and location. A hit in
      // the portal is insufficient evidence that a role requires the skill.
      const tech = skillKey(technology);
      const evidence = inferSkills(body, [tech]).some(
        (s) => skillKey(s) === tech,
      );
      if (!evidence) {
        if (
          tech === "react" &&
          /\b(?:react[ -]?native|mobile|ios|android)\b/i.test(body)
        )
          continue;
        const family =
          tech === "react"
            ? /\b(?:front[ -]?end|full[ -]?stack|web|ui|software)\b/i
            : /\b(?:full[ -]?stack|back[ -]?end|software)\b/i;
        if (
          family.test(title) &&
          /\b(?:engineer|developer|development|intern)\b/i.test(title)
        )
          related.push(job);
        continue;
      }
    }
    result.push(job);
  }
  // The portal also matches descriptions. Prefer title hits within the same
  // score, especially for an unranked keyword search.
  const terms = keyword.toLowerCase().split(/\s+/).filter(Boolean);
  const relevance = (title: string) =>
    terms.filter((word) => has(title, word)).length;
  const relatedOnly = !result.length && !!related.length;
  const priority = (title: string) => {
    if (!technology) return 0;
    if (relatedOnly && skillKey(technology) === "react")
      return /\b(?:front[ -]?end|web|ui)\b/i.test(title)
        ? 2
        : /\bfull[ -]?stack\b/i.test(title)
          ? 1
          : 0;
    return +inferSkills(title, [technology]).some(
      (s) => skillKey(s) === skillKey(technology),
    );
  };
  const jobs = (relatedOnly ? related : result)
    .sort(
      (a, b) =>
        (b.score || 0) - (a.score || 0) ||
        priority(b.title) - priority(a.title) ||
        relevance(b.title) - relevance(a.title),
    )
    .slice(0, relatedOnly ? 3 : 6);
  return { jobs, screened, relatedOnly };
}

export function widerSummary(
  query: string,
  tech: string,
  count: number,
  relatedOnly: boolean,
) {
  const n = count === 1 ? "role" : "roles";
  const prefix =
    query.toLowerCase() === tech.toLowerCase()
      ? ""
      : `No exact results for “${query}”. `;
  return (
    prefix +
    (relatedOnly
      ? `${count} related ${n} from the “${tech}” search. Check the listings to confirm ${tech} is required.`
      : `${count} ${n} mentioning ${tech}.`)
  );
}
export function rank(...args: Parameters<typeof rankWithCounts>): Job[] {
  return rankWithCounts(...args).jobs;
}

export function matchAdvice(jobs: Job[]) {
  const [first, second] = jobs;
  if (!first || first.score === null) return "";
  if (first.points && first.points.experience < 0)
    return "Check the experience requirement first. Even the highest-ranked listing may require more experience than your profile shows.";
  if (!first.match.length)
    return "The first listing has no confirmed skill overlap. Check the full requirements before applying.";
  const name = [first.title, first.company].filter(Boolean).join(" · ");
  const count = first.match.length + first.missing.length;
  const paidNote = /\bunpaid\b/i.test(first.title)
    ? " This listing is unpaid."
    : "";
  const tip = new Intl.ListFormat("en", { type: "conjunction" }).format(
    first.match
      .slice(0, 3)
      .map((s) =>
        /^rag$/i.test(s)
          ? "RAG"
          : /^llms?$/i.test(s)
            ? s.length === 4
              ? "LLMs"
              : "LLM"
            : s,
      ),
  );
  return (
    "**" +
    (second?.score === first.score ? "Tied for first" : "Top match") +
    " · " +
    name +
    "**\nYour profile matches " +
    first.match.length +
    " of " +
    count +
    " listed skills." +
    paidNote +
    " Highlight work you’ve done with " +
    tip +
    ". Describe what you tested on the project and what you learned."
  );
}
// Some exact technical titles return nothing even when their technology
// appears in descriptions. Keep the requested title for scoring and filters.
export async function keywordRows(
  keyword: string,
  lookup: (q: string) => Promise<Record<string, unknown>[]>,
) {
  const rows = await lookup(keyword);
  const tech = keyword.match(/^(.+?)\s+(?:developer|engineer)s?$/i)?.[1];
  if (
    !rows.length &&
    tech &&
    skills.some((s) => skillKey(s) === skillKey(tech))
  ) {
    const wider = await lookup(tech);
    if (wider.length) return { rows: wider, broader: tech };
  }
  return { rows, broader: undefined };
}

export async function search(
  keyword: string,
  profile?: Profile,
  filter: string | string[] = "",
  explicitRole = false,
) {
  const { client, tools } = await connect();
  try {
    const calls = tools
      .filter((t) => t.name === allowed[0] || (profile && !explicitRole))
      .reverse()
      .map(async (tool) => {
        const resume = tool.name === allowed[1];
        const key = Object.keys(tool.inputSchema.properties || {}).find((k) =>
          resume ? /resume|cv|text/i.test(k) : /keyword|query|search/i.test(k),
        );
        if (!key) throw Error("schema");
        async function lookup(value: string) {
          const result = await client.callTool(
            {
              name: tool.name,
              arguments: {
                [key!]: value,
                topN: 25,
              },
            },
            undefined,
            { timeout: value === keyword || resume ? 10000 : 4500 },
          );
          if (result.isError) throw Error("portal unavailable");
          const rows = objects(result.structuredContent);
          return rows.length ? rows : objects(result.content);
        }
        if (!resume && (!profile || explicitRole))
          return keywordRows(keyword, lookup);
        return {
          rows: await lookup(resume ? JSON.stringify(profile) : keyword),
          broader: undefined,
        };
      });
    const settled = await Promise.allSettled(calls);
    const completed = settled.flatMap((s) =>
      s.status === "fulfilled" ? s.value : [],
    );
    if (!completed.length) throw Error("search failed");
    const expected = profile && !explicitRole ? 2 : 1;
    const broader = completed.find((r) => r.broader)?.broader;
    const technology =
      broader ??
      ((!profile || explicitRole) && skillKey(keyword) === "react"
        ? keyword
        : undefined);
    return {
      ...rankWithCounts(
        completed.flatMap((r) => r.rows),
        profile,
        filter,
        keyword,
        technology,
      ),
      broader: technology,
      partial: completed.length < expected,
    };
  } finally {
    await client.close();
  }
}
