import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { readResume, ScanRequired } from "./resume";
import type { Profile, Job } from "./types";

const secure = process.env.NODE_ENV === "production";
const cookieName = secure ? "__Host-compass-saves" : "compass-saves";
const api = () => {
  const url = process.env.COMPASS_SAVE_URL?.trim();
  const key = process.env.COMPASS_SAVE_PUBLISHABLE_KEY?.trim();
  const secret = process.env.COMPASS_SAVE_SECRET?.trim();
  if (
    !url ||
    !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) ||
    !key ||
    !secret ||
    secret.length < 32
  )
    throw Error("Cloud storage unavailable");
  return { url, key, secret };
};
export async function prepareSave() {
  api();
  const jar = await cookies();
  const current = jar.get(cookieName)?.value;
  const token =
    current && /^[a-f0-9]{64}$/.test(current)
      ? current
      : randomBytes(32).toString("hex");
  jar.set(cookieName, token, {
    httpOnly: true,
    secure,
    sameSite: "strict",
    path: "/",
    maxAge: 8 * 86400,
  });
}
export async function saveOwner() {
  const token = (await cookies()).get(cookieName)?.value;
  return token && /^[a-f0-9]{64}$/.test(token)
    ? createHash("sha256").update(token).digest("hex")
    : null;
}

export async function records(
  owner: string,
  query: string,
  method = "GET",
  body?: unknown,
) {
  const { url, key, secret } = api();
  const result = await fetch(
    url + "/rest/v1/compass_saves?owner_hash=eq." + owner + "&" + query,
    {
      method,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(7000),
      headers: {
        apikey: key,
        "x-compass-owner": owner,
        "x-compass-server": secret,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  if (!result.ok) throw Error("Cloud storage unavailable");
  const rows = await result.json();
  if (!Array.isArray(rows)) throw Error("Invalid response");
  return rows;
}

export async function archive(
  file: File,
  scan: boolean,
  result: { profile: Profile; jobs: Job[]; summary: string },
) {
  const owner = await saveOwner();
  if (!owner) return false;
  const format = file.name.split(".").pop()?.toLowerCase();
  if (
    !format ||
    !["pdf", "doc", "docx"].includes(format) ||
    file.size > 3000000
  )
    return false;
  // The ordinary file already passed readResume. Recheck the original carried
  // by the second OCR request so arbitrary attachments cannot be archived.
  if (scan) {
    try {
      await readResume(file);
      return false;
    } catch (e) {
      if (!(e instanceof ScanRequired)) return false;
    }
  }
  const rows = await records(owner, "select=id", "POST", {
    owner_hash: owner,
    format,
    file_base64: Buffer.from(await file.arrayBuffer()).toString("base64"),
    result,
  });
  return rows.length === 1;
}
