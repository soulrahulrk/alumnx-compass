import { admin, blocked, overview, vote } from "../../../lib/events";
import { z } from "zod";
export async function GET(req: Request) {
  if (!admin(req))
    return Response.json({ error: "Access denied" }, { status: 401 });
  return Response.json(await overview(), {
    headers: { "Cache-Control": "no-store" },
  });
}
export async function POST(req: Request) {
  if (blocked(req)) return new Response(null, { status: 429 });
  const parsed = z
    .object({
      id: z.uuid(),
      time: z.number().int().positive(),
      feedback: z.enum(["Happy", "Neutral", "Not happy"]),
    })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const { time, id, feedback } = parsed.data;
  return Response.json({ saved: await vote(time, id, feedback) });
}
