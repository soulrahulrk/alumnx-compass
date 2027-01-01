import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { readResume, ScanRequired } from "./resume";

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

export async function files(
  owner: string,
  action: "save" | "list" | "download" | "delete",
  id?: string,
  file?: File,
) {
  const { url, key, secret } = api();
  return fetch(url + "/functions/v1/compass-files?action=" + action, {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(9500),
    headers: {
      apikey: key,
      "x-compass-server": secret,
      "x-compass-owner": owner,
      "x-compass-id": id ?? "",
      "x-compass-format": file?.name.split(".").pop()?.toLowerCase() ?? "",
      "Content-Type": "application/octet-stream",
    },
    body: file,
  });
}

export async function archive(file: File, scan: boolean) {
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
  const result = await files(owner, "save", undefined, file);
  if (!result.ok) throw Error("Cloud storage unavailable");
  return (await result.json()).saved === true;
}
