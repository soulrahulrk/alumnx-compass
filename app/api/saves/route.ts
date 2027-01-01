import { z } from "zod";
import { prepareSave, files, saveOwner } from "../../../lib/saves";
const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
const fail = (status: number) =>
  Response.json({ error: "Unable to access saved copy." }, { status, headers });
const idFrom = (req: Request) =>
  z.uuid().safeParse(new URL(req.url).searchParams.get("id"));
export async function POST(req: Request) {
  if (req.headers.get("x-compass-save") !== "1") return fail(403);
  try {
    await prepareSave();
    return Response.json({ ready: true }, { headers });
  } catch {
    return fail(503);
  }
}
export async function GET(req: Request) {
  const owner = await saveOwner();
  const id = idFrom(req);
  try {
    if (!new URL(req.url).searchParams.has("id")) {
      if (!owner) return Response.json([], { headers });
      const response = await files(owner, "list");
      if (!response.ok) return fail(503);
      return Response.json(await response.json(), { headers });
    }
    if (!id.success || !owner) return fail(404);
    const file = await files(owner, "download", id.data);
    if (!file.ok) return fail(file.status === 404 ? 404 : 503);
    const format = z
      .enum(["pdf", "doc", "docx"])
      .parse(file.headers.get("x-compass-format"));
    return new Response(file.body, {
      headers: {
        ...headers,
        "Content-Type": "application/octet-stream",
        "Content-Disposition": 'attachment; filename="resume.' + format + '"',
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return fail(503);
  }
}
export async function DELETE(req: Request) {
  if (req.headers.get("x-compass-save") !== "1") return fail(403);
  const id = idFrom(req),
    owner = await saveOwner();
  if (!owner || !id.success) return fail(404);
  try {
    const response = await files(owner, "delete", id.data);
    if (!response.ok) return fail(response.status === 404 ? 404 : 503);
    return Response.json({ deleted: true }, { headers });
  } catch {
    return fail(503);
  }
}
