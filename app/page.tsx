"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  Plus,
  Search,
  ChartNoAxesCombined,
  MessageSquare,
  Trash2,
  Menu,
  Paperclip,
  ArrowUp,
  BookOpen,
  BriefcaseBusiness,
  FileText,
  ArrowUpRight,
  Activity,
  Smile,
  Meh,
  Frown,
  X,
  ShieldCheck,
  ChevronRight,
  GraduationCap,
} from "lucide-react";
import type { Turn, Mood, Profile } from "../lib/types";
import { CompareJobs, ProfileCard, ProfileForm, Score } from "./JobTools";
import { passage } from "../lib/excerpts";
import Insights, { totals } from "./Insights";
import { byStage } from "../lib/usage";
import { useChats } from "./useChats";
import Scene, { CompassMark, Contours } from "./Scene";
import { gaps } from "../lib/gaps";
const prompts = [
  {
    title: "Explore programs",
    hint: "Compare courses, fees and schedules",
    icon: BookOpen,
    q: "Compare the Alumnx programs, fees and placement support.",
  },
  {
    title: "Review my résumé",
    hint: "Upload a PDF or Word résumé",
    icon: FileText,
    q: "",
  },
  {
    title: "Find open jobs",
    hint: "See current AI engineering roles",
    icon: BriefcaseBusiness,
    q: "Find AI Engineer jobs",
  },
  {
    title: "Plan my career",
    hint: "Learn what it takes to become an FDE",
    icon: GraduationCap,
    q: "What is an FDE and how do I become one?",
  },
];
const clock = (time: number) =>
  new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
function Message({
  t,
  vote,
  send,
  currentProfile,
  latestSearch,
  disabled,
}: {
  t: Turn;
  vote: (m: Mood) => void;
  send: (q: string, profile?: Profile) => void;
  currentProfile: boolean;
  latestSearch: boolean;
  disabled: boolean;
}) {
  const usage = totals([t]);
  const skills = t.profile && t.jobs ? gaps(t.jobs) : [];
  const excerpts = useMemo(
    () => t.sources.map((s) => passage(s.text, t.question, t.answer)),
    [t.sources, t.question, t.answer],
  );
  return (
    <article>
      <div className="user bubble">
        <h2>{t.question}</h2>
        <time>{clock(t.time)}</time>
      </div>
      <div className="bot bubble">
        {t.profile && t.category === "Résumé" && (
          <ProfileCard
            profile={t.profile}
            disabled={disabled}
            edit={
              currentProfile
                ? (profile) =>
                    send("Updated profile · refresh job matches", profile)
                : undefined
            }
          />
        )}
        <div className="copy">
          {t.answer
            .split("**")
            .map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))}
        </div>
        {t.jobs && t.jobs.length >= 2 && <CompareJobs jobs={t.jobs} />}
        {!!skills.length && (
          <section className="job gapList">
            <h3>Skills to explore</h3>
            <small>Listed in these jobs and absent from this profile</small>
            {skills.map((s) => (
              <p key={s.name}>
                <b>{s.name}</b>{" "}
                <span>
                  {s.count} of {t.jobs?.length}{" "}
                  {t.jobs?.length === 1 ? "role" : "roles"}{" "}
                  {s.week ? " · Accelerator week " + s.week : ""}
                </span>
              </p>
            ))}
            {skills.some((s) => s.week) && (
              <small>Week references from the Alumnx overview, page 6.</small>
            )}
          </section>
        )}
        {t.jobs?.map((job, i) => (
          <section className="job listing" key={job.url}>
            <small>
              {[job.company, job.location, job.mode, job.experience]
                .filter(Boolean)
                .join(" · ")}
            </small>
            <h3>
              {i + 1}. {job.title}
            </h3>
            {job.score !== null && (
              <>
                <Score job={job} />
                <small>{job.reason}</small>
                <p>
                  <strong>Matched</strong>{" "}
                  {job.match.join(", ") ||
                    (job.missing.length ? "No matches" : "Limited skill data")}
                </p>
                {!!job.missing.length && (
                  <p>
                    <strong>Not on profile</strong> {job.missing.join(", ")}
                  </p>
                )}
              </>
            )}
            <a target="_blank" rel="noreferrer" href={job.url}>
              View on Alumnx <ArrowUpRight />
            </a>
          </section>
        ))}
        {latestSearch && (!!t.jobs?.length || !!t.filters?.length) && (
          <div className="tags">
            {[
              "Remote only",
              "Fresher only",
              ...(t.filters?.length ? ["Clear filters"] : []),
              ...(t.profile && t.jobs?.length
                ? ["Which skills am I missing?"]
                : []),
              ...(t.profile && t.jobs?.[0]?.missing.length
                ? ["How do I learn the missing skills for job 1?"]
                : []),
            ].map((p) => (
              <button key={p} disabled={disabled} onClick={() => send(p)}>
                {p}
              </button>
            ))}
          </div>
        )}
        {t.sources.map((s, i) => (
          <details key={s.page} className="evidence">
            <summary>Alumnx overview · page {s.page}</summary>
            {excerpts[i] && excerpts[i] !== s.text ? (
              <>
                <blockquote>{excerpts[i]}</blockquote>
                <details>
                  <summary>Read full page {s.page}</summary>
                  <div className="excerpt">{s.text}</div>
                </details>
              </>
            ) : (
              <div className="excerpt">{s.text}</div>
            )}
          </details>
        ))}
        <div className="reactions" role="group" aria-label="Rate this response">
          <small>Helpful?</small>
          {(["Happy", "Neutral", "Not happy"] as Mood[]).map((label, i) => {
            const Icon = [Smile, Meh, Frown][i];
            return (
              <button
                key={label}
                title={label}
                aria-label={label}
                aria-pressed={t.feedback === label}
                onClick={() => vote(label)}
              >
                <Icon />
              </button>
            );
          })}
          <time>{clock(t.time)}</time>
        </div>
        <details className="turnUsage">
          <summary>
            {t.mode} · {usage.tokens} tokens · ${usage.cost}
          </summary>
          {t.stages.map((s) => (
            <p key={s.name}>
              {s.name} · {s.input} in / {s.output} out · {s.ms} ms{" "}
              {s.cost !== undefined && " · $" + s.cost.toFixed(6)}
            </p>
          ))}
          <small>Estimated USD using NVIDIA serverless rates.</small>
        </details>
      </div>
    </article>
  );
}
export default function Home() {
  const [q, type] = useState(""),
    [query, filter] = useState(""),
    [pending, wait] = useState(""),
    [error, warn] = useState("");
  const { threads, active, select, update, temporary } = useChats(warn);
  const [panel, toggle] = useState(false),
    [dash, view] = useState(false),
    [file, attach] = useState<File>();
  const [info, show] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [manual, setManual] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (manual) dialog.current?.showModal();
  }, [manual]);
  const votes = useRef(new Map<string, Promise<void>>());
  const upload = useRef<HTMLInputElement>(null),
    composer = useRef<HTMLTextAreaElement>(null),
    menu = useRef<HTMLButtonElement>(null),
    scroll = useRef<HTMLDivElement>(null);
  const returnFocus = useRef(false);
  const matches = threads.filter((t) =>
    t.turns.some((m) =>
      (m.question + " " + m.answer)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    ),
  );
  const turns = threads.find((t) => t.id === active)?.turns || [],
    usage = totals(turns);
  const latestProfile = turns.findLast(
    (t) => t.category === "Résumé" && t.profile,
  )?.id;
  const latestSearch = turns.findLast((t) => t.query);
  async function loadSample() {
    setLoadingSample(true);
    warn("");
    try {
      const response = await fetch("/sample-resume.pdf", {
        signal: AbortSignal.timeout(8000),
      });
      if (
        !response.ok ||
        !response.headers.get("content-type")?.includes("application/pdf")
      )
        throw Error();
      const blob = await response.blob();
      attach(
        (current) =>
          current ??
          new File([blob], "sample-resume.pdf", { type: "application/pdf" }),
      );
    } catch {
      warn("Couldn’t load the sample. Attach a résumé or enter your profile.");
    } finally {
      setLoadingSample(false);
    }
  }
  useEffect(() => {
    if (!pending && returnFocus.current) {
      returnFocus.current = false;
      if (!panel && !dash) composer.current?.focus({ preventScroll: true });
    }
  }, [pending, panel, dash]);
  useEffect(() => {
    const box = scroll.current;
    if (!box) return;
    const last = box.querySelector("article:last-child");
    if (last && !pending) last.scrollIntoView({ block: "start" });
    else box.scrollTop = box.scrollHeight;
  }, [active, turns.length, pending, dash]);
  function open(id: string) {
    select(id);
    toggle(false);
    type("");
    filter("");
    attach(undefined);
    warn("");
    show(false);
  }
  async function send(question: string, updated?: Profile) {
    if (pending || loadingSample || (!question.trim() && !file)) return;
    if (/api\.alumnx\.com\/mcp\/|nvapi-[\w-]{12,}/i.test(question)) {
      warn("Remove private keys or MCP links before sending.");
      return;
    }
    const id = active || crypto.randomUUID();
    const form = new FormData();
    const label =
      file && !updated
        ? "Résumé review" + (question ? " · " + question : "")
        : question.trim();
    const context = (t: Turn) =>
      "User: " +
      t.question +
      "\nCompass: " +
      t.answer +
      " " +
      (t.jobs
        ?.map((j, i) =>
          [
            i + 1,
            j.title,
            j.company,
            j.experience,
            j.location,
            j.mode,
            "matched",
            ...j.match,
            "missing",
            ...j.missing,
          ].join(" "),
        )
        .join("; ") || "");
    const history = updated || file ? "" : turns.map(context).join("\n");
    form.set(
      "data",
      JSON.stringify({
        q: question.trim(),
        chat: id,
        history:
          history.length > 6500
            ? history.slice(0, 900) + "\n…" + history.slice(-5500)
            : history,
        profile: updated ?? turns.at(-1)?.profile,
        revised: !!updated,
        previous: updated ? undefined : latestSearch?.query,
        listings:
          updated || file
            ? undefined
            : latestSearch?.jobs?.map(({ url, reason, ...listing }) => listing),
        filters: updated ? undefined : latestSearch?.filters,
      }),
    );
    if (file && !updated) form.set("file", file);
    returnFocus.current =
      !updated && !window.matchMedia("(pointer: coarse)").matches;
    wait(label);
    warn("");
    if (!updated) type("");
    try {
      const res = await fetch("/api/chat", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw Error(data.error || "Please retry.");
      const saved = await update((old) => {
        const current = old.find((t) => t.id === id)?.turns;
        if (active && !current) return old;
        return [
          { id, turns: [...(current ?? []), { ...data, question: label }] },
          ...old.filter((t) => t.id !== id),
        ];
      });
      if (saved.some((t) => t.id === id)) select(id);
      else
        warn(
          "This chat was deleted in another tab. Start a new chat to continue.",
        );
      attach(undefined);
      setManual(false);
    } catch (e) {
      warn(
        e instanceof SyntaxError
          ? "Could not reach Compass. Please retry."
          : (e as Error).message,
      );
      if (!updated) type(question);
    } finally {
      wait("");
    }
  }
  async function rate(turn: Turn, feedback: Mood) {
    warn("");
    await update((old) =>
      old.map((t) =>
        t.id !== turn.chat
          ? t
          : {
              ...t,
              turns: t.turns.map((m) =>
                m.id === turn.id ? { ...m, feedback } : m,
              ),
            },
      ),
    );
    // Keep rapid changes in order so the last selection also wins on the server.
    const queue = votes.current;
    const post = async () => {
      try {
        const response = await fetch("/api/admin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: turn.id, time: turn.time, feedback }),
          keepalive: true,
          signal: AbortSignal.timeout(12000),
        });
        if (!response.ok || !(await response.json()).saved) throw Error();
      } catch {
        if (queue.get(turn.id) === saving)
          warn(
            "Rating kept locally. Select it again to retry syncing with team Insights.",
          );
      }
    };
    const saving: Promise<void> = (
      queue.get(turn.id) ?? Promise.resolve()
    ).then(post);
    queue.set(turn.id, saving);
    await saving;
    if (queue.get(turn.id) === saving) queue.delete(turn.id);
  }
  if (dash)
    return (
      <Insights
        local={threads.flatMap((t) => t.turns)}
        reopen={(id) => {
          open(id);
          view(false);
        }}
        back={() => view(false)}
      />
    );
  return (
    <main
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          show(false);
          if (panel) {
            toggle(false);
            menu.current?.focus();
          }
        }
      }}
    >
      {panel && (
        <button
          className="shade"
          aria-label="Close menu"
          onClick={() => toggle(false)}
        />
      )}
      <aside className={panel ? "open" : ""}>
        <div className="brand">
          <CompassMark /> Compass
        </div>
        <button
          className="primary"
          disabled={!!pending || loadingSample}
          onClick={() => open("")}
        >
          <Plus /> New chat
        </button>
        <label className="search">
          <Search />
          <input
            value={query}
            placeholder="Search chats"
            onChange={(e) => filter(e.target.value)}
          />
        </label>
        <div className="recentLabel">Recent chats</div>
        <nav aria-label="Recent chats">
          {!matches.length && (
            <p role="status">
              {query.trim()
                ? "No chats match your search."
                : "Your first chat will appear here."}
            </p>
          )}
          {matches.map((t) => (
            <div
              className={t.id === active ? "thread current" : "thread"}
              key={t.id}
            >
              <button
                disabled={!!pending || loadingSample}
                aria-current={t.id === active ? "true" : undefined}
                title={t.turns[0].question}
                onClick={() => open(t.id)}
              >
                <MessageSquare />
                <span>{t.turns[0].question}</span>
              </button>
              <button
                disabled={!!pending}
                title="Delete chat"
                onClick={() => {
                  if (
                    confirm("Remove this chat and profile from this browser?")
                  ) {
                    void update((old) => old.filter((x) => x.id !== t.id));
                    if (active === t.id) open("");
                  }
                }}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </nav>
        {!threads.length && <Contours />}
        <button
          className="side"
          onClick={() => {
            view(true);
            toggle(false);
          }}
        >
          <ChartNoAxesCombined /> Insights <ChevronRight />
        </button>
        <div className="foot">
          <ShieldCheck />{" "}
          {temporary
            ? "History currently in memory only"
            : "History saved on this device"}
        </div>
      </aside>
      <div className="workspace">
        <header>
          <button
            className="mobile"
            ref={menu}
            aria-label="Open menu"
            aria-expanded={panel}
            onClick={() => toggle(true)}
          >
            <Menu />
          </button>
          <div className="assistantName">
            <CompassMark />
            <strong>Alumnx AI</strong>
            <small>Career assistant</small>
          </div>
          <button
            className="usage"
            aria-expanded={info}
            onClick={() => show(!info)}
          >
            <Activity /> {usage.tokens.toLocaleString()} tokens <ChevronDown />
          </button>
        </header>
        {info && (
          <div className="popover">
            <b>Conversation usage</b>
            <p>
              {usage.input} input · {usage.output} output
            </p>
            <p>Estimated cost · ${usage.cost}</p>
            {byStage(turns).map((s) => (
              <p className="mini" key={s.name}>
                {s.name}
                <br />
                {s.input} in · {s.output} out{" "}
                {s.cost !== undefined && " · $" + s.cost.toFixed(6)}
              </p>
            ))}{" "}
            <small>Chat {active.slice(0, 8) || "not started"}</small>
          </div>
        )}
        <div className="stream" ref={scroll} onClick={() => show(false)}>
          {!turns.length && !pending ? (
            <div className="welcome">
              <div className="intro">
                <div>
                  <h1>Where to next?</h1>
                  <p>
                    Ask about an Alumnx program or find a job that fits your
                    skills.
                  </p>
                </div>
                <Scene />
              </div>
              <div className="grid">
                {prompts.map(({ title, hint, icon: Icon, q }) => (
                  <button
                    key={title}
                    disabled={loadingSample || (!!q && !!file)}
                    onClick={() => (q ? send(q) : upload.current?.click())}
                  >
                    <Icon />
                    <b>{title}</b>
                    <small>{hint}</small>
                    <ArrowRight />
                  </button>
                ))}
              </div>
              {!file && (
                <div className="sampleEntry">
                  <FileText />
                  <span>Try a fictional résumé</span>
                  <button
                    className="manualLink"
                    disabled={loadingSample}
                    onClick={loadSample}
                  >
                    {loadingSample ? "Loading sample…" : "Attach sample PDF"}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="messages">
              <h1 className="visuallyHidden">Conversation with Alumnx AI</h1>
              {turns.map((t) => (
                <Message
                  t={t}
                  vote={(v) => rate(t, v)}
                  send={send}
                  currentProfile={latestProfile === t.id}
                  latestSearch={latestSearch?.id === t.id}
                  disabled={!!pending || !!file}
                  key={t.id}
                />
              ))}
              {pending && (
                <>
                  <div className="bubble user">{pending}</div>
                  <div role="status" className="bubble bot pulse">
                    {file
                      ? "Reviewing your résumé and searching Alumnx Jobs…"
                      : "Working on your question…"}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
        <footer>
          {error && !manual && <p role="alert">{error}</p>}
          {manual && (
            <dialog
              className="manual"
              ref={dialog}
              aria-label="Enter profile"
              onCancel={(e) => {
                if (pending) e.preventDefault();
                else setManual(false);
              }}
            >
              <ProfileForm
                disabled={!!pending}
                cancel={() => setManual(false)}
                save={(p) => send("Entered profile · find job matches", p)}
                serverError={error}
              />
            </dialog>
          )}
          {file && (
            <div className="attachment">
              <FileText />
              {file.name}
              <button
                aria-label="Remove upload"
                disabled={!!pending}
                onClick={() => {
                  attach(undefined);
                  warn("");
                }}
              >
                <X />
              </button>
            </div>
          )}
          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault();
              send(q);
            }}
          >
            <input
              hidden
              type="file"
              accept=".pdf,.doc,.docx"
              ref={upload}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                if (f.size > 3000000 || !/\.(pdf|docx?)$/i.test(f.name)) {
                  attach(undefined);
                  warn("Choose a PDF, DOC or DOCX under 3 MB.");
                  return;
                }
                warn("");
                attach(f);
              }}
            />
            <button
              type="button"
              title="Attach résumé"
              disabled={!!pending}
              onClick={() => upload.current?.click()}
            >
              <Paperclip />
            </button>
            <textarea
              ref={composer}
              aria-label="Message"
              rows={1}
              maxLength={1200}
              placeholder={
                file ? "Send for résumé analysis…" : "Message Alumnx AI…"
              }
              value={q}
              disabled={!!pending}
              onChange={(e) => type(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  send(q);
                }
              }}
            />
            <button
              className="send"
              aria-label="Send"
              disabled={!!pending || loadingSample || (!q.trim() && !file)}
            >
              <ArrowUp />
            </button>
          </form>
          <small>
            {file
              ? "Use your own or a fictional résumé. Text goes to NVIDIA and your profile to Alumnx Jobs."
              : "Check cited sources and job listings."}{" "}
            <button
              className="manualLink"
              disabled={!!pending}
              onClick={() => {
                warn("");
                setManual(true);
              }}
            >
              Enter profile
            </button>
          </small>
        </footer>
      </div>
    </main>
  );
}
