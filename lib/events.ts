import { put, get, list } from "@vercel/blob";
import type { Metric, Mood } from "./types";
import { timingSafeEqual } from "node:crypto";
const local = new Map<string, Metric>();
const cloud = () => !!process.env.BLOB_READ_WRITE_TOKEN;
export function admin(request: Request) {
  if (!request.headers.get("authorization")?.startsWith("Bearer "))
    return false;
  const expected = Buffer.from(process.env.ADMIN_PASSWORD?.trim() || "");
  const actual = Buffer.from(
    request.headers.get("authorization")?.slice(7) || "",
  );
  return (
    expected.length >= 16 &&
    expected.length === actual.length &&
    timingSafeEqual(expected, actual)
  );
}
const limits = new Map<string, { start: number; n: number }>();
export function blocked(req: Request) {
  const ip =
    req.headers.get("x-real-ip") ||
    req.headers.get("x-forwarded-for") ||
    "local";
  const key =
    (new URL(req.url).pathname === "/api/admin" ? "rating:" : "chat:") + ip;
  const now = Date.now();
  if (limits.size > 5000)
    for (const [k, v] of limits) if (now - v.start > 60000) limits.delete(k);
  let entry = limits.get(key);
  if (!entry || now - entry.start > 60000) {
    entry = { start: now, n: 0 };
    limits.set(key, entry);
  }
  return ++entry.n > 25;
}
function path(time: number, id: string) {
  return "events/" + (9999999999999 - time) + "-" + id + ".json";
}
async function read(name: string): Promise<Metric | undefined> {
  if (!cloud()) return local.get(name);
  const data = await get(name, { access: "private", useCache: false });
  if (data?.statusCode === 200) return new Response(data.stream).json();
}
export async function save(metric: Metric) {
  const name = path(metric.time, metric.id);
  if (!cloud()) {
    local.set(name, metric);
    return;
  }
  await put(name, JSON.stringify(metric), {
    access: "private",
    allowOverwrite: true,
    contentType: "application/json",
  });
}
export async function vote(time: number, id: string, feedback: Mood) {
  let metric = await read(path(time, id));
  // A fast click can arrive during the originating request's background save.
  for (const delay of [250, 650, 1200]) {
    if (metric || !cloud()) break;
    await new Promise((resolve) => setTimeout(resolve, delay));
    metric = await read(path(time, id));
  }
  if (!metric) return false;
  await save({ ...metric, feedback });
  return true;
}
export async function overview() {
  if (!cloud()) return [...local.values()].reverse().slice(0, 100);
  const { blobs } = await list({ prefix: "events/", limit: 100 });
  const rows: Metric[] = [];
  for (let i = 0; i < blobs.length; i += 15) {
    const batch = await Promise.all(
      blobs.slice(i, i + 15).map((b) => read(b.pathname)),
    );
    for (const row of batch) if (row) rows.push(row);
  }
  return rows;
}
