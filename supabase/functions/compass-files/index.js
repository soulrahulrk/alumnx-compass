// Deploy with the two SHA-256 digests filled in outside Git. Requests are
// authenticated here. The server credential never goes to a browser.
const serverHash = "SERVER_DIGEST";
const cleanupHash = "CLEANUP_DIGEST";
const root = Deno.env.get("SUPABASE_URL");
const key =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
  JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default;
const base = "/storage/v1/object/testing-resumes";
const table = "/rest/v1/compass_saves";
const formats = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};
const fail = (status = 503) => new Response(null, { status });
async function call(
  path,
  method = "GET",
  body = undefined,
  type = "application/json",
) {
  return fetch(root + path, {
    method,
    redirect: "error",
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": type,
      Prefer: "return=representation",
    },
    body,
  });
}
async function remove(names) {
  if (!names.length) return true;
  return (await call(base, "DELETE", JSON.stringify({ prefixes: names }))).ok;
}
async function run(req) {
  if (req.method !== "POST") return fail(405);
  const token = req.headers.get("x-compass-server") || "";
  const digest = Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)),
    ),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
  const action = new URL(req.url).searchParams.get("action");
  if (
    action === "cleanup" &&
    (digest === cleanupHash || digest === serverHash)
  ) {
    const expired = await call(
      "/rest/v1/compass_expired_files?select=name&limit=100",
    );
    if (!expired.ok) return fail();
    const names = (await expired.json()).map((row) => row.name);
    if (!(await remove(names))) return fail();
    return Response.json({ removed: names.length });
  }
  if (digest !== serverHash) return fail(403);
  const owner = req.headers.get("x-compass-owner");
  if (!/^[a-f0-9]{64}$/.test(owner || "")) return fail(403);
  const scoped =
    table +
    "?owner_hash=eq." +
    owner +
    "&expires_at=gt." +
    encodeURIComponent(new Date().toISOString());
  if (action === "list") {
    const rows = await call(
      scoped + "&select=id,format,created_at,expires_at&order=created_at.desc",
    );
    return rows.ok ? Response.json(await rows.json()) : fail();
  }
  if (action === "save") {
    const format = req.headers.get("x-compass-format");
    if (!Object.hasOwn(formats, format)) return fail(400);
    const bytes = await req.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength > 3000000) return fail(413);
    const id = crypto.randomUUID(),
      name = id + "." + format;
    const upload = await call(
      base + "/" + name,
      "POST",
      bytes,
      formats[format],
    );
    if (!upload.ok) return fail();
    const saved = await call(
      table + "?select=id",
      "POST",
      JSON.stringify({ id, owner_hash: owner, format }),
    );
    if (!saved.ok) {
      await remove([name]);
      return fail();
    }
    return Response.json({ saved: true });
  }
  const id = req.headers.get("x-compass-id");
  if (!/^[0-9a-f-]{36}$/.test(id || "")) return fail(400);
  const filter = scoped + "&id=eq." + id;
  const rows = await call(filter + "&select=format");
  if (!rows.ok) return fail();
  const [row] = await rows.json();
  if (!row) return fail(404);
  const name = id + "." + row.format;
  if (action === "download") {
    const file = await call(
      "/storage/v1/object/authenticated/testing-resumes/" + name,
    );
    return file.ok
      ? new Response(file.body, {
          headers: {
            "Content-Type": "application/octet-stream",
            "x-compass-format": row.format,
            "Cache-Control": "no-store",
          },
        })
      : fail(file.status === 404 ? 404 : 503);
  }
  if (action === "delete") {
    if (!(await remove([name]))) return fail();
    const deleted = await call(filter + "&select=id", "DELETE");
    return deleted.ok ? Response.json({ deleted: true }) : fail();
  }
  return fail(400);
}
Deno.serve((req) => run(req).catch(() => fail()));
