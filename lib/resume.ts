import { ai, profileSchema, redact } from "./ai";
import type { Stage } from "./types";
import { extractText } from "unpdf";
import { unzipSync, strFromU8 } from "fflate";
export async function readResume(file: File) {
  if (file.size > 3000000) throw Error("size");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const magic = Buffer.from(bytes.slice(0, 4)).toString("hex");
  let text = "";
  if (/\.pdf$/i.test(file.name) && magic === "25504446") {
    const doc = await extractText(bytes, { mergePages: true });
    text = doc.text;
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
export function analyze(text: string, stages: Stage[]) {
  return ai(
    stages,
    "Résumé extraction",
    'Extract only supported evidence. Exclude contact details, names and addresses. Return {"skills":["up to 24 specific technologies"],"experience":"years and work or projects, under 200 chars","education":"degree and year, under 150 chars","role":"best fit short job title under 60 chars"}. Use Unknown if missing. Do not inflate experience.',
    text,
    profileSchema,
  );
}
