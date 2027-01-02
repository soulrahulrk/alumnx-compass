import type { TestContext } from "node:test";

export function mockGemini(
  t: TestContext,
  respond: (url: string, options?: RequestInit) => Promise<Response>,
  balance: () => Response = () => Response.json({ remaining_usd: 0.55 }),
) {
  const key = process.env.GEMINI_FDE_TALENT_HUNT_KEY;
  process.env.GEMINI_FDE_TALENT_HUNT_KEY = "mock-provider";
  t.after(() => {
    if (key === undefined) delete process.env.GEMINI_FDE_TALENT_HUNT_KEY;
    else process.env.GEMINI_FDE_TALENT_HUNT_KEY = key;
  });
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string, options?: RequestInit) =>
      url === "https://fde-talent-hunt-geminikeys.onrender.com/v1/usage"
        ? balance()
        : respond(url, options),
  );
}

export function complete(text: string, input = 310, output = 45, thinking = 0) {
  return Response.json({
    usageMetadata: {
      promptTokenCount: input,
      candidatesTokenCount: output,
      thoughtsTokenCount: thinking,
      totalTokenCount: input + output + thinking,
    },
    candidates: [{ finishReason: "STOP", content: { parts: [{ text }] } }],
  });
}
