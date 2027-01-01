import { z } from "zod";
import { prepareSave, records, saveOwner } from "../../../lib/saves";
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
      const rows = owner
        ? await records(
            owner,
            "select=id,created_at,expires_at,format,result&order=created_at.desc",
          )
        : [];
      return Response.json(rows, { headers });
    }
    if (!id.success || !owner) return fail(404);
    const [row] = await records(
      owner,
      "select=file_base64,format&id=eq." + id.data,
    );
    if (!row) return fail(404);
    return new Response(
      new Uint8Array(Buffer.from(row.file_base64, "base64")),
      {
        headers: {
          ...headers,
          "Content-Type": "application/octet-stream",
          "Content-Disposition":
            'attachment; filename="resume.' + row.format + '"',
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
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
    const rows = await records(owner, "select=id&id=eq." + id.data, "DELETE");
    return rows.length === 1
      ? Response.json({ deleted: true }, { headers })
      : fail(404);
  } catch {
    return fail(503);
  }
}
