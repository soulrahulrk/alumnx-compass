import { source } from "./knowledge";

// In the PDF's reading order the project occupies its own line between
// Friday's last bullet and the Saturday capstone. Keep these fields separate.
const weeks = source(6)
  .text.split(/\nWeek\n[1-6]\n/)
  .slice(1)
  .map((section) => {
    const [weekday, saturday] = section.split("Sat:");
    const lines = weekday.trim().split("\n");
    const project = lines.pop()!.trim();
    const [head, ...topics] = lines.join("\n").split("•").map(clean);
    return {
      head,
      topics,
      project,
      saturday: clean(saturday.split("The weekly projects")[0])
        .replace("AI Orchard Agent. ", "AI Orchard Agent · ")
        .replace("Demo day: ", "Demo day · "),
    };
  });
function clean(s: string) {
  return s.trim().replace(/\s+/g, " ");
}
export function weekDescription(n: number, overview = false) {
  const week = weeks[n - 1];
  const lines = [
    "Week " + n + " · " + week.head,
    "Weekly project · " + week.project + "\nSaturday · " + week.saturday,
  ];
  if (!overview) lines.push(week.topics.map((t) => "• " + t).join("\n"));
  return lines.join("\n\n");
}
export function practice(n: number) {
  return weeks[n - 1].project;
}
