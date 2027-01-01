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
  filter = "",
): Job[] {
  const seen = new Set<string>();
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
    if (!/^https:\/\/alumnx\.com\/jobs\/[\w-]+$/.test(url) || seen.has(url))
      continue;
    seen.add(url);
    const title = String(r.title || r.job_title || r.jobTitle || r.position);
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
    if (
      filter &&
      !(filter.toLowerCase() === "fresher"
        ? /fresher|trainee|intern\b|experience:\s*0/i.test(body)
        : has(location + " " + body, filter))
    )
      continue;
    const match = profile?.skills.filter((s) => has(body, s)) || [];
    const listed = body
      .match(/Skills:\s*([^|\n]+)/i)?.[1]
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
    const missing = (listed || skills.filter((s) => has(body, s))).filter(
      (s) => !profile?.skills.some((v) => has(v, s) || has(s, v)),
    );
    const role =
      profile?.role.split(/\s+/).filter((w) => has(title, w)).length || 0;
    const years = Number(
      body.match(/(\d+)(?:\s*-\s*\d+)?\+?\s*(?:years|yrs)/i)?.[1] || 0,
    );
    const junior =
      /fresher|student|intern|entry|no (work|professional)|0 years|unknown|project/i.test(
        profile?.experience || "",
      ) && !/[3-9]\+? years/i.test(profile?.experience || "");
    const senior =
      years >= 3 ||
      /senior|lead\b|manager|architect|principal|staff engineer/i.test(title);
    const entry = /fresher|intern|trainee|experience:\s*0/i.test(body);
    const score = profile
      ? Math.max(
          0,
          Math.round(
            (35 * match.length) / Math.max(1, match.length + missing.length) +
              Math.min(25, match.length * 8.5) +
              Math.min(20, role * 10) +
              (junior ? (senior ? -45 : entry ? 20 : 0) : 10),
          ),
        )
      : null;
    result.push({ url, title, location, company, match, missing, score });
  }
  return result.sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 6);
}
export async function search(
  keyword: string,
  profile?: Profile,
  filter = "",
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
        return objects(result.structuredContent ?? result.content);
      });
    const settled = await Promise.allSettled(calls);
    const rows = settled.flatMap((s) =>
      s.status === "fulfilled" ? s.value : [],
    );
    if (!settled.some((s) => s.status === "fulfilled"))
      throw Error("search failed");
    return rank(rows, profile, filter);
  } finally {
    await client.close();
  }
}
