import type { Profile } from "./types";
import { inferSkills } from "./jobs";

// Only allow known titles, technologies and short education/experience
// patterns. No arbitrary lines, names or contact data go to the portal.
const titles =
  /\b(?:(?:full[ -]?stack|front[ -]?end|back[ -]?end|software|web|mobile|android|ios|python|react|java|ai|ml|machine learning|data|devops|cloud|qa|forward deployed) (?:developer|engineer)|data scientist|data analyst|business analyst|product manager|ui\/ux designer|FDE)\b/i;
const degrees =
  /\b(?:[bm]\.?\s?(?:tech|sc|ca|ba)|[bm]\.e|ph\.?d|bachelor(?:'s)? of (?:science|engineering|technology)|master(?:'s)? of (?:science|engineering|technology))\b/i;
const extras = [
  "HTML",
  "CSS",
  "Next.js",
  "Express.js",
  "MongoDB",
  "MySQL",
  "Redis",
  "Kafka",
  "Spring Boot",
  "LangGraph",
  "NumPy",
  "Pandas",
  "scikit-learn",
  "NLP",
  "Computer Vision",
  "Tableau",
  "Linux",
  "GitHub Actions",
  "Figma",
  "Flutter",
  "Kotlin",
  "Go",
  "Swift",
  "Rust",
];
function suggestion(skills: string[]) {
  if (
    skills.some((s) =>
      /^(?:rag|llms?|langchain|langgraph|generative ai|genai)$/i.test(s),
    )
  )
    return "AI Engineer";
  if (
    skills.some((s) =>
      /^(?:machine learning|ml|pytorch|tensorflow|scikit-learn)$/i.test(s),
    )
  )
    return "Machine Learning Engineer";
  if (skills.some((s) => /^(?:power bi|tableau|excel)$/i.test(s)))
    return "Data Analyst";
  if (skills.some((s) => /^react(?:\.?js)?$/i.test(s)))
    return "React Developer";
  if (skills.includes("Python")) return "Python Developer";
  if (skills.includes("Java")) return "Java Developer";
  return skills[0];
}

export function basicProfile(input: string): Profile | null {
  const text = input.replace(/\s+/g, " ");
  if (
    /\b(we are hiring|we.re hiring|job description|apply now|job responsibilities|ideal candidate|we are looking for)\b/i.test(
      text,
    )
  )
    return null;
  const degree = text.match(degrees);
  const title = text.match(titles)?.[0];
  const time = text.match(
    /\b(?:\d{1,2}(?:\.\d+)?\+?|one|two|three|six|twelve)[ -](?:months?|years?|yrs?)\s+(?:(?:of|professional|work|relevant|total|industry)\s+)*(?:experience|internship)\b/i,
  )?.[0];
  const experience =
    time ??
    text.match(
      /\b(?:fresher|internship|no (?:work )?experience|student)\b/i,
    )?.[0];
  const skills = inferSkills(text, extras).filter(
    (s) => s !== "Go" || /\bGo\b/.test(text),
  );
  const sections =
    text.match(
      /\b(?:skills|education|projects|certifications|work experience|employment history|professional summary)\b/gi,
    ) ?? [];
  if (
    !degree &&
    !experience &&
    new Set(sections.map((s) => s.toLowerCase())).size < 2
  )
    return null;
  if (!skills.length || (!title && skills.length < 2)) return null;
  const year =
    degree &&
    text
      .slice(degree.index! + degree[0].length, degree.index! + 65)
      .match(/\b20\d\d\b(?!(?:\s*[-–]\s*20\d\d))/)?.[0];
  return {
    role: title ?? suggestion(skills),
    education: degree ? [degree[0], year].filter(Boolean).join(" ") : "Unknown",
    experience: experience ?? "Unknown",
    skills,
  };
}
