import { useState } from "react";
import type { Metric } from "../lib/types";
import { ArrowLeft, LockKeyhole, RefreshCw } from "lucide-react";
export function totals(rows: Metric[]) {
  const input = rows.flatMap((r) => r.stages).reduce((n, s) => n + s.input, 0);
  const output = rows
    .flatMap((r) => r.stages)
    .reduce((n, s) => n + s.output, 0);
  const cost = rows.reduce((n, r) => n + (r.cost || 0), 0).toFixed(6);
  return { input, output, cost, tokens: input + output };
}
function Bars({ name, values }: { name: string; values: string[] }) {
  const groups = [...new Set(values)]
    .map((label) => ({ label, n: values.filter((v) => v === label).length }))
    .sort((a, b) => b.n - a.n);
  return (
    <section className="panel">
      <h3>{name}</h3>
      {groups.length ? (
        groups.map((g) => (
          <div className="bar" key={g.label}>
            <span>{g.label}</span>
            <b>{g.n}</b>
            <div>
              <i style={{ width: (g.n / values.length) * 100 + "%" }} />
            </div>
          </div>
        ))
      ) : (
        <small>No responses yet</small>
      )}
    </section>
  );
}
export default function Insights({
  local,
  back,
}: {
  local: Metric[];
  back: () => void;
}) {
  const [data, set] = useState<Metric[]>(),
    [key, password] = useState(""),
    [note, status] = useState(""),
    [selected, pick] = useState("");
  const all = data || local;
  const rows = selected ? all.filter((t) => t.chat === selected) : all;
  const stats = totals(rows),
    votes = rows.filter((t) => t.feedback);
  async function unlock() {
    status("Loading…");
    try {
      const r = await fetch("/api/admin", {
        headers: { Authorization: "Bearer " + key },
      });
      if (!r.ok) throw Error();
      set(await r.json());
      pick("");
      status("");
    } catch {
      status("Could not open team analytics. Check your password.");
    }
  }
  return (
    <div className="insights">
      <div className="wrap">
        <button onClick={back}>
          <ArrowLeft /> Back to chats
        </button>
        <h1>Insights</h1>
        <p>
          {data
            ? "Team activity · latest 100 responses"
            : "Your activity · this browser"}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            unlock();
          }}
        >
          {!data && (
            <input
              type="password"
              placeholder="Admin password"
              aria-label="Admin password"
              required
              value={key}
              onChange={(e) => password(e.target.value)}
            />
          )}
          <button className="primary">
            {data ? <RefreshCw /> : <LockKeyhole />}
            {data ? "Refresh" : "Team insights"}
          </button>
          {data && (
            <button
              type="button"
              onClick={() => {
                set(undefined);
                password("");
                pick("");
              }}
            >
              Lock
            </button>
          )}
        </form>
        <small>{note}</small>
        <select
          aria-label="Filter conversation"
          value={selected}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="">All conversations</option>
          {[...new Set(all.map((t) => t.chat))].map((c) => (
            <option key={c} value={c}>
              Chat {c.slice(0, 8)} ·{" "}
              {new Date(
                all.find((t) => t.chat === c)!.time,
              ).toLocaleDateString()}
            </option>
          ))}
        </select>
        <div className="stats">
          {Object.entries({
            Chats: new Set(rows.map((t) => t.chat)).size,
            Responses: rows.length,
            "Jobs shown": rows.reduce((n, t) => n + t.count, 0),
            "Knowledge gaps": rows.filter((t) => t.gap).length,
            "Happy votes": votes.length
              ? Math.round(
                  (100 * votes.filter((t) => t.feedback === "Happy").length) /
                    votes.length,
                ) + "%"
              : "—",
            Tokens: stats.tokens,
            "Est. cost": "$" + stats.cost,
            "Avg. latency": rows.length
              ? (
                  rows.reduce((n, r) => n + r.ms, 0) /
                  rows.length /
                  1000
                ).toFixed(1) + "s"
              : "—",
          }).map(([label, n]) => (
            <div className="panel" key={label}>
              <small>{label}</small>
              <strong>{n}</strong>
            </div>
          ))}
        </div>
        <div className="charts">
          <Bars name="Question topics" values={rows.map((r) => r.category)} />
          <Bars name="Human feedback" values={votes.map((r) => r.feedback!)} />
          <Bars
            name="AI sentiment"
            values={rows
              .filter((r) => r.stages.some((s) => s.name.includes("entiment")))
              .map((r) => r.mood)}
          />
        </div>
        <section className="panel table">
          <h3>Conversation activity</h3>
          <p>
            {stats.input} input · {stats.output} output tokens
          </p>
          <table>
            <thead>
              <tr>
                {[
                  "Chat",
                  "Topic",
                  "Feedback",
                  "AI mood",
                  "Tokens",
                  "Est. USD",
                  "Time",
                ].map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td>
                    <button onClick={() => pick(t.chat)}>
                      {t.chat.slice(0, 8)}
                    </button>
                  </td>
                  <td>
                    {t.category}
                    {t.gap ? " · gap" : ""}
                  </td>
                  <td>{t.feedback || "—"}</td>
                  <td>
                    {t.stages.some((s) => s.name.includes("entiment"))
                      ? t.mood
                      : "—"}
                  </td>
                  <td>{totals([t]).tokens}</td>
                  <td>{totals([t]).cost}</td>
                  <td>{t.ms} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
