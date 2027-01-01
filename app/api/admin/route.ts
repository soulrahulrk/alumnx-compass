import { admin, rateLimit, overview, vote } from "../../../lib/events";
import { z } from "zod";
export async function GET(req: Request) {
  const limited = rateLimit(req);
  if (limited) return limited;
  if (!admin(req))
    return Response.json({ error: "Access denied" }, { status: 401 });
  const data = await overview().catch(() => null);
  if (!data)
    return Response.json({ error: "Analytics unavailable" }, { status: 503 });
  return Response.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
export async function POST(req: Request) {
  const limited = rateLimit(req);
  if (limited) return limited;
  const parsed = z
    .object({
      id: z.uuid(),
      time: z.number().int().positive(),
      feedback: z.enum(["Happy", "Neutral", "Not happy"]),
    })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const { time, id, feedback } = parsed.data;
  return Response.json({
    saved: await vote(time, id, feedback).catch(() => false),
  });
}
