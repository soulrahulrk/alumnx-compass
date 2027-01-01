import { z } from "zod";
import { ai, profileSchema, redact } from "./ai";
import type { Profile, Stage } from "./types";
import { extractText } from "unpdf";
import { unzipSync, strFromU8 } from "fflate";
import { basicProfile } from "./basic-profile";
import { maxScanPages, maxScanText } from "./scan";
export class ScanRequired extends Error {}

export function readScan(value: unknown) {
  if (typeof value !== "string" || value.length > maxScanText) return "";
  // Some typefaces make the capital I in AI look like a lowercase L.
  // Only repair the scan before role words, never a person's first name.
  const text = redact(value.replace(/\0/g, "").trim()).replace(
    /\bAl(?=[ -]+(?:[Ee]ngineer(?:ing|s)?|[Dd]eveloper[s]?|[Rr]esearcher|[Ss]pecialist|[Ss]cientist)\b)/g,
    "AI",
  );
  return text.length >= 35 ? text : "";
}

export async function readResume(file: File) {
  if (file.size > 3000000) throw Error("size");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const magic = Buffer.from(bytes.slice(0, 4)).toString("hex");
  let text = "";
  if (/\.pdf$/i.test(file.name) && magic === "25504446") {
    const doc = await extractText(bytes, { mergePages: true });
    text = doc.text;
    // Only a successfully parsed, text-poor PDF can trigger OCR. A damaged
    // or password-protected file should go straight to the manual option.
    if (text.trim().length < 35 && doc.totalPages <= maxScanPages)
      throw new ScanRequired();
  } else if (/\.docx$/i.test(file.name) && magic === "504b0304") {
    const xml = unzipSync(bytes, {
      filter: (f) => f.name === "word/document.xml" && f.originalSize < 4000000,
    })["word/document.xml"];
    if (xml)
      text = strFromU8(xml)
        .replace(/<\/w:p>/g, "\n")
        .replace(/<[^>]+>/g, " ")
        .replace(/&amp;/g, "&");
  } else if (/\.doc$/i.test(file.name) && magic === "d0cf11e0") {
    const Extractor = require("word-extractor");
    text = (await new Extractor().extract(Buffer.from(bytes))).getBody();
  }
  if (text.trim().length < 35) throw Error("empty");
  return redact(text.slice(0, 13000));
}
// Accept provider variation here. Browser input still has to satisfy the
// original strict profileSchema. A lengthy AI answer must not lose the file.
const description = z
  .union([z.string(), z.number()])
  .nullish()
  .transform(
    (value) =>
      redact(String(value ?? ""))
        .trim()
        .slice(0, 300) || "Unknown",
  );
const extraction = z.discriminatedUnion("isResume", [
  z.object({ isResume: z.literal(false) }),
  z.object({
    isResume: z.literal(true),
    role: z
      .string()
      .trim()
      .min(1)
      .transform((s) => redact(s).slice(0, 65)),
    experience: description,
    education: description,
    skills: z.union([
      z.array(z.string()),
      z.string().transform((v) => v.split(/[,;\n]/)),
    ]),
  }),
]);

function limitProfile(profile: Profile, stage?: Stage) {
  if (stage && profile.skills.length > 35) stage.limited = true;
  return profileSchema.parse({
    ...profile,
    skills: profile.skills.slice(0, 35),
  });
}

export async function analyze(text: string, stages: Stage[]) {
  const started = Date.now();
  try {
    const result = await ai(
      stages,
      "Résumé extraction",
      'First decide if the text describes a candidate and their qualifications, career, studies or projects. Accept short, fictional and student resumes. For unrelated documents, instructions or job ads return only {"isResume":false}. Do not invent a candidate from the topic. For a resume, extract only supported evidence. Exclude contact details, names and addresses. Return {"isResume":true,"skills":["up to 24 specific technologies"],"experience":"years and work or projects, under 200 chars","education":"degree and year, under 150 chars","role":"best fit short job title under 60 chars"}. Use Unknown if missing. Do not inflate experience.',
      redact(text),
      extraction,
    );
    if (!result.isResume) return null;
    if (/^(?:unknown|n\/a|not specified)$|\[removed\]/i.test(result.role))
      throw Error("missing role");
    const seen = new Set<string>();
    const skills = result.skills
      .map((s) => s.trim())
      .filter((skill) => {
        const key = skill.toLowerCase();
        if (
          !key ||
          seen.has(key) ||
          redact(skill) !== skill ||
          skill.length > 50
        )
          return false;
        seen.add(key);
        return true;
      });
    return limitProfile({ ...result, skills }, stages.at(-1));
  } catch (error) {
    // Keep diagnostics bounded. Provider errors can contain raw document data.
    const reason =
      error instanceof z.ZodError || error instanceof SyntaxError
        ? "format"
        : error instanceof Error && /timeout|abort/i.test(error.name)
          ? "timeout"
          : "provider";
    const profile = basicProfile(redact(text));
    const prior = stages.at(-1);
    const elapsed = prior?.name === "Résumé extraction" ? prior.ms : 0;
    stages.push({
      name: "Basic résumé extraction",
      input: 0,
      output: 0,
      ms: Math.max(0, Date.now() - started - elapsed),
      recovery: reason,
    });
    return profile && limitProfile(profile, stages.at(-1));
  }
}
