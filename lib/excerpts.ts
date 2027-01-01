// Every displayed excerpt is an unmodified substring of its cited page.
// Prefer section boundaries for tables where the PDF puts values on their own lines.
const words = (s: string) =>
  s.toLowerCase().match(/₹?[\d,]*\d+|[a-z]{3,}/g) ?? [];
const ignore = new Set(
  words(
    "what why when who how are for about the that and with from this alumnx overview can does have you which",
  ),
);
export function passage(text: string, question: string, answer: string) {
  const weeks = [...answer.matchAll(/^Week ([1-6]) ·/gm)].map((m) =>
    Number(m[1]),
  );
  if (weeks.length) {
    const start = text.indexOf("Week\n" + Math.min(...weeks) + "\n");
    const last = Math.max(...weeks);
    const end = text.indexOf(
      last === 6 ? "\nThe weekly projects" : "\nWeek\n" + (last + 1) + "\n",
    );
    if (start >= 0 && end > start) return text.slice(start, end);
  }
  const sections: [boolean, RegExp][] = [
    [
      /Vijender Pochampally/.test(answer) && /Deloitte/.test(answer),
      /2\.  About Vijender Pochampally\n[\s\S]*?(?=\nHe teaches what)/,
    ],
    [
      /guarantee|assured/i.test(question) && /₹4,940/.test(answer),
      /The two plans\n[\s\S]*?(?=\n3\.2)/,
    ],
    [
      /1 to 8 years/.test(answer),
      /3\.1  AI FDE Accelerator\n[\s\S]*?(?=\n18 Jan to)/,
    ],
    [
      /graduates of 2026 or earlier/i.test(answer),
      /Eligibility: Open to graduates of 2026 or earlier\./,
    ],
    [
      /mock interviews?/i.test(question),
      /The two plans\n[\s\S]*?(?=\nAn honest note)/,
    ],
    [
      /8:30 to 9 PM IST/.test(answer),
      /Mentoring during the hunt\n[\s\S]*?(?=\nWhy join)/,
    ],
    [
      /final deadline/i.test(answer) && /paid two-month/i.test(answer),
      /3 Jan 2027\n[\s\S]*?All three are mandatory\./,
    ],
    [
      /guarantee|assured/i.test(question),
      /An honest note on jobs\n[\s\S]*?(?=\n3\.2)/,
    ],
    [
      /₹20,060|₹25,000/.test(answer),
      /The two plans\n[\s\S]*?(?=\nFull 6-week)/,
    ],
    [
      /₹1,25,000/.test(answer),
      /3\.2  Personalised AI Mentorship[\s\S]*?(?=\nWhat is included)/,
    ],
    [
      /talent hunt/i.test(question) && /prize|rank|winner|top /i.test(question),
      /Prizes\n[\s\S]*?(?=\nEligibility)/,
    ],
    [
      /talent hunt/i.test(question) &&
        /submit|deadline|architecture/i.test(question),
      /2\. Submit your Agent\n[\s\S]*?All three are mandatory\./,
    ],
  ];
  for (const [applies, pattern] of sections) {
    const excerpt = applies && text.match(pattern)?.[0];
    if (excerpt) return excerpt;
  }
  const lines = text.split("\n");
  const asked = new Set(words(question));
  const said = new Set(words(answer));
  let score = 0,
    best = -1;
  for (let i = 0; i < lines.length; i++) {
    if (/Page \d+$/.test(lines[i])) continue;
    let n = 0;
    for (const word of new Set(words(lines[i]))) {
      if (ignore.has(word)) continue;
      if (asked.has(word)) n += 6;
      if (said.has(word)) n += word.startsWith("₹") ? 10 : 1;
    }
    if (n > score) {
      score = n;
      best = i;
    }
  }
  if (best < 0) return "";
  let start = best,
    end = best;
  const length = () => lines.slice(start, end + 1).join("\n").length;
  while (start > 0 && best - start < 2 && length() < 130) start--;
  while (
    end + 1 < lines.length &&
    length() < 230 &&
    !/Page \d+$/.test(lines[end + 1])
  )
    end++;
  return lines.slice(start, end + 1).join("\n");
}
