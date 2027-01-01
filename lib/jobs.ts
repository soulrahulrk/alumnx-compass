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
const has = (s: string, w: string) =>
  new RegExp(
    "(^|[^a-z0-9])" +
      w.replace(/[.*+?^$}{()|[\]\\]/g, "\\$&") +
      "s?($|[^a-z0-9])",
    "i",
  ).test(s);
export function rank(
  rows: Record<string, unknown>[],
  profile?: Profile,
  filter: string | string[] = "",
): Job[] {
  const filters = Array.isArray(filter) ? filter : filter ? [filter] : [];
  const combined = new Map<string, Record<string, unknown>>();
  const result: Job[] = [];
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
    if (!existing) combined.set(url, r);
    else
      combined.set(url, {
        ...existing,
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
    const location = String(r.location || r.job_location || "");
    const company = String(r.company_name || r.company || r.companyName || "");
    const body = [
      title,
      r.description,
      r.job_description,
      r.skills,
      r.requirements,
      r.experience,
    ].join(" ");
    const experience = String(
      r.experience || body.match(/Experience:\s*([^|\n]+)/i)?.[1] || "",
    ).trim();
    const mode = String(
      r.mode || body.match(/Mode:\s*([^|\n]+)/i)?.[1] || "",
    ).trim();
    const juniorRole =
      /\bfreshers?\b|trainee|intern(ship)?\b|entry[- ]level/i.test(body) ||
      /^0\b/.test(experience);
    if (
      !filters.every((f) => {
        if (f === "fresher") return juniorRole;
        if (f === "onsite") return /office|on[ -]?site/i.test(mode);
        if (/delhi|noida|gurugram|gurgaon/i.test(f) && /ncr/i.test(f))
          return /delhi|noida|gurugram|gurgaon|faridabad|ghaziabad/i.test(
            location,
          );
        if (/gurugram|gurgaon/i.test(f))
          return /gurugram|gurgaon/i.test(location);
        if (/bengaluru|bangalore/i.test(f))
          return /bangalore|bengaluru/i.test(location);
        return has(location + " " + mode, f);
      })
    )
      continue;

    const listed = body
      .match(/Skills:\s*([^|\n]+)/i)?.[1]
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
    const names = (items: string[]) =>
      Array.from(
        new Map(
          items.map((s) => [
            s
              .trim()
              .toLowerCase()
              .replace(/^llms$/, "llm"),
            s.trim(),
          ]),
        ).values(),
      ).filter(Boolean);
    const required = names(listed || skills.filter((s) => has(body, s)));
    const matched = (s: string) =>
      profile?.skills.some((v) => has(v, s) || has(s, v));
    const match = profile
      ? names([
          ...required.filter(matched),
          ...profile.skills.filter((s) => !listed && has(body, s)),
        ])
      : [];
    const missing = profile ? required.filter((s) => !matched(s)) : [];
    const role = [...new Set(profile?.role.toLowerCase().split(/\s+/))].filter(
      (w) => w && has(title, w),
    ).length;
    const years = Number(
      (experience || body).match(
        /\b(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*\d+)?\+?\s*(?:years?|yrs?)\b/i,
      )?.[1] ?? NaN,
    );
    const senior =
      years >= 3 ||
      /\bsenior\b|\bsr\.?\s|lead\b|manager|architect|principal|staff engineer/i.test(
        title,
      );
    const candidateYears = Number(
      profile?.experience.match(
        /\b(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)\b/i,
      )?.[1] ?? NaN,
    );
    const junior = Number.isFinite(candidateYears)
      ? candidateYears < 2
      : /fresher|student|intern|entry|no (work|professional)|academic project/i.test(
          profile?.experience || "",
        );
    const incompatible =
      (junior && senior) ||
      (Number.isFinite(candidateYears) && years > candidateYears + 1);
    const reason = incompatible
      ? "Experience requirement may exceed the profile"
      : junior && juniorRole
        ? "Entry-level evidence in the listing"
        : !listed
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
    result.push({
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
    });
  }
  return result
    .filter((j) => j.score === null || j.score > 0)
    .sort((a, b) => (b.score || 0) - (a.score || 0))
    .slice(0, 6);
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
        const result = await client.callTool(
          {
            name: tool.name,
            arguments: {
              [key]: resume ? JSON.stringify(profile) : keyword,
              topN: 25,
            },
          },
          undefined,
          { timeout: 10000 },
        );
        if (result.isError) throw Error("portal unavailable");
        const rows = objects(result.structuredContent);
        return rows.length ? rows : objects(result.content);
      });
    const settled = await Promise.allSettled(calls);
    const rows = settled.flatMap((s) =>
      s.status === "fulfilled" ? s.value : [],
    );
    if (!settled.some((s) => s.status === "fulfilled"))
      throw Error("search failed");
    const expected = profile && !explicitRole ? 2 : 1;
    return {
      jobs: rank(rows, profile, filter),
      partial:
        settled.filter((s) => s.status === "fulfilled").length < expected,
    };
  } finally {
    await client.close();
  }
}
