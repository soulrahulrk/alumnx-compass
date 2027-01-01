import type { Job } from "./types";
// Only connect explicit technology names that occur in the curriculum on page 6.
const weeks: Record<string, number> = {
  llm: 1,
  llms: 1,
  "generative ai": 1,
  genai: 1,
  langchain: 2,
  langgraph: 2,
  crewai: 2,
  "google adk": 2,
  agno: 2,
  "agentic ai": 2,
  "agent observability": 2,
  "agent evals": 2,
  "agent memory": 3,
  "spec driven development": 3,
  rag: 4,
  "vector databases": 4,
  "vector embeddings": 4,
  "graph rag": 5,
  "hybrid rag": 5,
  "agentic rag": 5,
  "rag evals": 5,
  "rag observability": 5,
  mcp: 6,
  "model context protocol": 6,
};
export function curriculumWeek(name: string) {
  const key = name.toLowerCase().trim();
  return Object.hasOwn(weeks, key) ? weeks[key] : undefined;
}
export function gaps(jobs: Job[]) {
  const counts = new Map<
    string,
    { name: string; count: number; week?: number }
  >();
  for (const job of jobs)
    for (const name of new Set(job.missing)) {
      const key = name.toLowerCase().replace(/^llms$/, "llm");
      counts.set(key, {
        name: key === "llm" ? "LLMs" : key === "rag" ? "RAG" : name,
        count: (counts.get(key)?.count || 0) + 1,
        week: curriculumWeek(key),
      });
    }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || Number(!!b.week) - Number(!!a.week))
    .slice(0, 4);
}
