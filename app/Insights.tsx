import { inferred, byStage, byConversation } from "../lib/usage";
import { useRef, useState } from "react";
import type { Metric, Turn } from "../lib/types";
import { ArrowLeft, ArrowUpRight, LockKeyhole, RefreshCw } from "lucide-react";
import { reviewItems } from "../lib/review";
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
      <h2>{name}</h2>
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
  reopen,
}: {
  local: Turn[];
  back: () => void;
  reopen: (id: string) => void;
}) {
  const [data, set] = useState<Metric[]>(),
    [key, password] = useState(""),
    [note, status] = useState(""),
    [selected, pick] = useState("");
  const [login, openLogin] = useState(false);
  const [windowDays, changeWindow] = useState(0);
  const request = useRef<AbortController | null>(null);
  const all = (data || local).filter(
    (r) => !windowDays || r.time >= Date.now() - windowDays * 86400000,
  );
  const rows = selected ? all.filter((t) => t.chat === selected) : all;
  const conversations = byConversation(rows);
  const recoveries = rows.flatMap((row) =>
    row.stages.filter((s) => s.recovery),
  );
  const labels = new Map<string, string>();
  if (!data)
    for (const t of local)
      if (!labels.has(t.chat)) labels.set(t.chat, t.question);
  const items = reviewItems(rows);
  const stats = totals(rows),
    votes = rows.filter((t) => t.feedback);
  const grouped = new Map<string, Metric[]>();
  for (const r of [...rows].sort((a, b) => a.time - b.time)) {
    const day = new Date(r.time).toLocaleDateString();
    if (!grouped.has(day)) grouped.set(day, []);
    grouped.get(day)!.push(r);
  }
  const daily = [...grouped.entries()].slice(-7);
  async function unlock() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    status("Loading…");
    try {
      const r = await fetch("/api/admin", {
        headers: { Authorization: "Bearer " + key },
        signal: controller.signal,
      });
      if (r.status === 429) {
        if (!controller.signal.aborted)
          status("Too many requests. Please try again in a minute.");
        return;
      }
      if (r.status === 401) {
        if (!controller.signal.aborted)
          status("Could not open team analytics. Check your password.");
        return;
      }
      if (!r.ok) throw Error();
      const latest = await r.json();
      if (controller.signal.aborted) return;
      set(latest);
      pick("");
      status("");
    } catch {
      if (!controller.signal.aborted)
        status("Team analytics are unavailable. Please retry.");
    }
  }
  return (
    <div className="insights" role="main">
      <div className="wrap">
        <button onClick={back}>
          <ArrowLeft /> Back to chats
        </button>
        <div className="insightsHead">
          <div>
            <h1>Insights</h1>
            <p>
              {data
                ? "Team activity · latest 100 responses · new entries may take a few seconds"
                : "Your activity · this browser"}
            </p>
          </div>
          <div className="teamAccess">
            {!login && !data ? (
              <button className="signIn" onClick={() => openLogin(true)}>
                <LockKeyhole /> Team insights
              </button>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  unlock();
                }}
              >
                {!data && (
                  <input
                    autoFocus
                    type="password"
                    placeholder="Admin password"
                    aria-label="Admin password"
                    required
                    value={key}
                    onChange={(e) => password(e.target.value)}
                  />
                )}
                <button className="primary" disabled={note === "Loading…"}>
                  {data ? <RefreshCw /> : <LockKeyhole />}
                  {data ? "Refresh" : "Unlock"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    request.current?.abort();
                    status("");
                    set(undefined);
                    openLogin(false);
                    password("");
                    pick("");
                  }}
                >
                  {data ? "Lock" : "Cancel"}
                </button>
              </form>
            )}
            <small role="status">{note}</small>
          </div>
        </div>
        {!local.length && !data ? (
          <section className="emptyActivity">
            <h2>No chats on this device yet</h2>
            <p>
              After your first question, you’ll see your conversations, job
              results and feedback here.
            </p>
            <button className="primary" onClick={back}>
              Start a chat
            </button>
          </section>
        ) : (
          <>
            <div className="filters">
              <select
                aria-label="Period"
                value={windowDays}
                onChange={(e) => {
                  changeWindow(Number(e.target.value));
                  pick("");
                }}
              >
                <option value="0">All available dates</option>
                <option value="1">Last 24 hours</option>
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
              </select>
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
            </div>
            <div className="stats">
              {Object.entries({
                Chats: new Set(rows.map((t) => t.chat)).size,
                Responses: rows.length,
                "Jobs shown": rows.reduce((n, t) => n + t.count, 0),
                "Knowledge gaps": rows.filter((t) => t.gap).length,
                "Happy votes": votes.length
                  ? Math.round(
                      (100 *
                        votes.filter((t) => t.feedback === "Happy").length) /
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
            <section className="summary">
              <strong>
                {votes.length} of {rows.length} responses rated
              </strong>
              <p>
                AI estimate only ·{" "}
                {rows.filter((t) => !t.feedback && inferred(t)).length}  |  No
                vote or estimate ·{" "}
                {rows.filter((t) => !t.feedback && !inferred(t)).length}. Happy
                votes use rated answers only.
              </p>
            </section>
            <div className="charts">
              <Bars
                name="Question topics"
                values={rows.map((r) => r.category)}
              />
              <Bars
                name="Human feedback"
                values={votes.map((r) => r.feedback!)}
              />
              <Bars
                name="AI sentiment · all estimates"
                values={rows.flatMap((r) =>
                  inferred(r) ? [inferred(r)!] : [],
                )}
              />
            </div>
            <section className="panel review">
              <h2>Needs attention</h2>
              {!!recoveries.length && (
                <p>
                  Basic résumé extraction ran {recoveries.length}{" "}
                  {recoveries.length === 1 ? "time" : "times"}.{" "}
                  {recoveries.filter((s) => s.recovery === "timeout").length}{" "}
                  timeouts ·{" "}
                  {recoveries.filter((s) => s.recovery === "format").length}{" "}
                  response format errors ·{" "}
                  {recoveries.filter((s) => s.recovery === "provider").length}{" "}
                  provider issues.
                </p>
              )}
              <small>
                {items.length
                  ? "Grouped by issue in this view. A negative rating can also count toward another issue."
                  : "No issues or negative ratings in this view."}
              </small>
              {items.map((item) => (
                <div key={item.label} className="issue">
                  <b>{item.count}</b>
                  <div>
                    <b>{item.label}</b>
                    <small>{item.topics.join(" · ")}</small>
                    <p>{item.action}</p>
                  </div>
                </div>
              ))}
            </section>
            <div className="detailsGrid">
              <section className="panel table">
                <h2>Usage by stage</h2>
                <table>
                  <thead>
                    <tr>
                      <th>Stage</th>
                      <th>Calls</th>
                      <th>Input</th>
                      <th>Output</th>
                      <th>Est. USD</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byStage(rows).map((s) => (
                      <tr key={s.name}>
                        <td>{s.name}</td>
                        <td data-label="Calls">{s.calls}</td>
                        <td data-label="Input">{s.input}</td>
                        <td data-label="Output">{s.output}</td>
                        <td data-label="Est. USD">
                          {s.cost?.toFixed(6) ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
              <section className="panel">
                <h2>Tokens by day</h2>
                <p>Latest seven active days</p>
                {daily.map(([d, items]) => {
                  const day = totals(items);
                  return (
                    <div key={d} className="bar">
                      <span>{d}</span>
                      <b>
                        {day.tokens} · ${day.cost}
                      </b>
                      <div>
                        <i
                          style={{
                            width:
                              (100 * day.tokens) / Math.max(1, stats.tokens) +
                              "%",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </section>
            </div>
            {!!conversations.length && (
              <section className="panel table chatSummary">
                <h2>Sentiment by conversation</h2>
                <small>
                  Each chat uses its latest rated response in this view. If none
                  was rated, it uses the latest AI estimate.
                </small>
                <div className="tags">
                  {(["Happy", "Neutral", "Not happy", null] as const).map(
                    (m) => (
                      <span key={m ?? "none"}>
                        {m ?? "No signal"} ·{" "}
                        {conversations.filter((c) => c.sentiment === m).length}
                      </span>
                    ),
                  )}
                </div>
                <table>
                  <thead>
                    <tr>
                      {[
                        "Conversation",
                        "Sentiment",
                        "Source",
                        "Responses",
                        "Tokens",
                        "Est. USD",
                        "Last active",
                      ].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {conversations.map((c) => (
                      <tr key={c.chat}>
                        <td>
                          {data ? (
                            <button onClick={() => pick(c.chat)}>
                              Chat {c.chat.slice(0, 8)}
                            </button>
                          ) : (
                            <button
                              onClick={() => reopen(c.chat)}
                              title="Open saved conversation"
                            >
                              <span>{labels.get(c.chat)}</span>{" "}
                              <ArrowUpRight size={16} />
                            </button>
                          )}
                        </td>
                        <td data-label="Sentiment">{c.sentiment ?? "—"}</td>
                        <td data-label="Source">{c.source}</td>
                        <td data-label="Responses">{c.responses}</td>
                        <td data-label="Tokens">{c.tokens}</td>
                        <td data-label="Est. USD">{c.cost.toFixed(6)}</td>
                        <td data-label="Last active">
                          {new Date(c.latest).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
            <section className="panel table">
              <h2>Conversation activity</h2>
              <p>
                {stats.input} input · {stats.output} output tokens
              </p>
              <table>
                <thead>
                  <tr>
                    {[
                      "Chat",
                      "Sent",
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
                      <td data-label="Sent">
                        {new Date(t.time).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td data-label="Topic">
                        {t.category}
                        {t.gap ? " · gap" : ""}
                      </td>
                      <td data-label="Feedback">{t.feedback || "—"}</td>
                      <td data-label="AI mood">{inferred(t) || "—"}</td>
                      <td data-label="Tokens">{totals([t]).tokens}</td>
                      <td data-label="Est. USD">{totals([t]).cost}</td>
                      <td data-label="Time">{t.ms} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
