import type { Thread } from "./types";
// Keep one copy of each source page per browser, without bundling the KB in client JS.
export function compact(threads: Thread[]) {
  const pages: Record<string, string> = {};
  const chats = threads.map((t) => ({
    ...t,
    turns: t.turns.map((m) => ({
      ...m,
      sources: m.sources.map((s) => {
        const key = String(s.page);
        if (pages[key] && pages[key] !== s.text) return s;
        pages[key] = s.text;
        return { page: s.page };
      }),
    })),
  }));
  return JSON.stringify({ pages, chats });
}
export function restore(raw: string | null): Thread[] {
  if (!raw) return [];
  const data = JSON.parse(raw);
  const chats: Thread[] = Array.isArray(data) ? data : data.chats;
  if (!Array.isArray(chats)) return [];
  return chats
    .filter((c) => c?.id && c.turns?.length)
    .map((c) => ({
      ...c,
      turns: c.turns.map((t) => ({
        ...t,
        sources: t.sources.map((s) => ({
          page: s.page,
          text:
            s.text ?? data.pages?.[s.page] ?? "This excerpt is unavailable.",
        })),
      })),
    }));
}
