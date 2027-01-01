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
import { CompareJobs, ProfileCard, ProfileForm, JobList } from "./JobTools";
import { passage } from "../lib/excerpts";
import Insights, { totals } from "./Insights";
import { byStage } from "../lib/usage";
import { useChats } from "./useChats";
import { scanHelp } from "../lib/scan";
import Scene, { CompassMark, Contours } from "./Scene";
import { gaps } from "../lib/gaps";
const prompts = [
  {
    title: "Match my résumé",
    hint: "PDF or Word, up to 3 MB",
    icon: FileText,
    q: "",
  },
  {
    title: "Find AI jobs",
    hint: "Browse AI engineering roles",
    icon: BriefcaseBusiness,
    q: "Find AI Engineer jobs",
  },
  {
    title: "Explore programs",
    hint: "Compare fees and placement support",
    icon: BookOpen,
    q: "Compare the Alumnx programs, fees and placement support.",
  },
  {
    title: "What is an FDE?",
    hint: "See what the role involves",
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
  const jobs = t.jobs ?? [];
  const hasResults = jobs.length > 0;
  const summary = hasResults ? t.searchSummary : undefined;
  const skills = t.profile ? gaps(jobs) : [];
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
        <div className={summary ? "copy searchSummary" : "copy"}>
          {(summary ?? t.answer)
            .split("**")
            .map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))}
        </div>
        {t.cloudSave && (
          <small className="saveReceipt" role="status">
            {t.cloudSave === "saved"
              ? "Saved for 7 days at upload. Manage copies in Insights → Saved résumés."
              : t.cloudSave === "skipped"
                ? "No cloud copy saved. Saving requires cookies and a readable résumé."
                : "Cloud save unconfirmed. Check Insights → Saved résumés before retrying."}
          </small>
        )}
        {hasResults && <JobList jobs={jobs} />}
        {latestSearch &&
          (hasResults ||
            !!t.filters?.length ||
            t.issue === "portal" ||
            t.issue === "partial") && (
            <div className="tags jobFilters">
              {[
                ...(t.issue === "portal" || t.issue === "partial"
                  ? ["Search again"]
                  : []),
                ...(t.filters?.length ? ["Clear filters"] : []),
                ...(hasResults && !t.filters?.some((f) => /^remote$/i.test(f))
                  ? ["Remote only"]
                  : []),
                ...(hasResults && !t.filters?.includes("fresher")
                  ? ["Fresher only"]
                  : []),
              ].map((p) => (
                <button key={p} disabled={disabled} onClick={() => send(p)}>
                  {p}
                </button>
              ))}
            </div>
          )}
        {jobs.length >= 2 && <CompareJobs jobs={jobs} />}
        {!!skills.length && (
          <details className="job gapList">
            <summary>Skills to explore</summary>
            <small>Skills in these roles that aren’t on your profile</small>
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
            {latestSearch && (
              <div className="tags">
                {[
                  "Which skills am I missing?",
                  ...(t.jobs?.[0]?.missing.length
                    ? ["How do I learn the missing skills for job 1?"]
                    : []),
                ].map((p) => (
                  <button key={p} disabled={disabled} onClick={() => send(p)}>
                    {p}
                  </button>
                ))}
              </div>
            )}
          </details>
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
        <div className="replyMeta">
          <div
            className="reactions"
            role="group"
            aria-label="Rate this response"
          >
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
          </div>
          <details className="turnUsage">
            <summary>Details</summary>
            {summary && (
              <div className="searchNotes">
                {t.answer
                  .split("**")
                  .map((part, i) =>
                    i % 2 ? <strong key={i}>{part}</strong> : part,
                  )}
              </div>
            )}
            <strong>
              {t.mode} · {usage.tokens} tokens · ${usage.cost}
            </strong>
            {t.stages.map((s) => (
              <p key={s.name}>
                {s.name} · {s.input} in / {s.output} out · {s.ms} ms{" "}
                {s.cost !== undefined && " · $" + s.cost.toFixed(6)}
              </p>
            ))}
            <small>Estimated USD using NVIDIA serverless rates.</small>
          </details>
        </div>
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
  const [consentedFile, consent] = useState<File>();
  const [manual, setManual] = useState(false);
  const [scanProgress, setScanProgress] = useState("");
  const scanController = useRef<AbortController | null>(null);
  useEffect(() => () => scanController.current?.abort(), []);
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
  }, [active, turns.length, pending, dash, scanProgress]);
  function open(id: string) {
    consent(undefined);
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
    if (file && !updated) {
      form.set("file", file);
      if (/\.pdf$/i.test(file.name)) form.set("canScan", "1");
    }
    returnFocus.current =
      !updated && !window.matchMedia("(pointer: coarse)").matches;
    wait(label);
    warn("");
    if (!updated) type("");
    try {
      const wantsSave = !!file && !updated && consentedFile === file;
      const ready =
        wantsSave &&
        (await fetch("/api/saves", {
          method: "POST",
          headers: { "x-compass-save": "1" },
          signal: AbortSignal.timeout(5000),
        })
          .then((r) => r.ok)
          .catch(() => false));
      const submit = () =>
        fetch("/api/chat", {
          method: "POST",
          body: form,
          headers: ready ? { "x-compass-save": "1" } : undefined,
        });
      let res = await submit();
      let data = await res.json();
      if (res.status === 202 && data.scan === true && file && !updated) {
        const controller = new AbortController();
        scanController.current = controller;
        const timeout = window.setTimeout(
          () => controller.abort("timeout"),
          60000,
        );
        setScanProgress("Loading the scan reader…");
        try {
          const { scanPdf } = await import("./readScan");
          const text = await scanPdf(file, setScanProgress, controller.signal);
          controller.signal.throwIfAborted();
          form.delete("file");
          form.delete("canScan");
          if (ready) form.set("scanOriginal", file);
          form.set("scanText", text);
        } catch {
          throw Error(
            controller.signal.reason === "cancel"
              ? "Scan cancelled. Choose Enter profile to search without a file."
              : scanHelp,
          );
        } finally {
          window.clearTimeout(timeout);
          scanController.current = null;
          setScanProgress("");
        }
        res = await submit();
        data = await res.json();
      }
      if (!res.ok) throw Error(data.error || "Please retry.");
      if (wantsSave && !ready) data.cloudSave = "unconfirmed";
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
      consent(undefined);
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
  const welcome = !turns.length && !pending;
  const firstVisit = !threads.length;
  const enterProfile = (
    <button
      className="manualLink"
      disabled={!!pending || loadingSample}
      onClick={() => {
        warn("");
        setManual(true);
      }}
    >
      Enter profile
    </button>
  );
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
      className={firstVisit ? "firstVisit" : undefined}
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
      {!firstVisit && panel && (
        <button
          className="shade"
          aria-label="Close menu"
          onClick={() => toggle(false)}
        />
      )}
      {!firstVisit && (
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
          {threads.length < 4 && <Contours />}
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
      )}
      <div className={welcome ? "workspace start" : "workspace"}>
        <header>
          {firstVisit ? (
            <>
              <div className="brand">
                <CompassMark />
                Compass
              </div>
              <small className="byline">Alumnx AI</small>
              <button className="firstInsights" onClick={() => view(true)}>
                <ChartNoAxesCombined /> Insights
              </button>
            </>
          ) : (
            <>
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
              {!!turns.length && (
                <button
                  className="usage"
                  aria-expanded={info}
                  onClick={() => show(!info)}
                >
                  <Activity /> Usage <ChevronDown />
                </button>
              )}
            </>
          )}
        </header>
        {info && (
          <div className="popover">
            <b>Conversation usage · {usage.tokens.toLocaleString()} tokens</b>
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
          {welcome ? (
            <div className="welcome">
              <div className="intro">
                <div>
                  <h1>{file ? "Ready to match" : "Where to next?"}</h1>
                  <p>
                    {file
                      ? "Search with your résumé, or add a preference like “Remote only”."
                      : "Find jobs, check your fit or compare Alumnx programs."}
                  </p>
                </div>
                <Scene />
              </div>
              {!file && (
                <>
                  <div className="grid">
                    {prompts.map(({ title, hint, icon: Icon, q }) => (
                      <button
                        key={title}
                        disabled={loadingSample}
                        onClick={() => (q ? send(q) : upload.current?.click())}
                      >
                        <Icon />
                        <b>{title}</b>
                        <small>{hint}</small>
                        <ArrowRight />
                      </button>
                    ))}
                  </div>
                  <div className="sampleEntry">
                    <span>No résumé handy?</span>
                    {enterProfile}
                    <span aria-hidden="true">·</span>
                    <button
                      className="manualLink"
                      disabled={loadingSample}
                      onClick={loadSample}
                    >
                      {loadingSample ? "Loading sample…" : "Attach sample PDF"}
                    </button>
                  </div>
                </>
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
                    {scanProgress ? (
                      <>
                        {scanProgress}{" "}
                        <button
                          type="button"
                          className="manualLink"
                          onClick={() =>
                            scanController.current?.abort("cancel")
                          }
                        >
                          Cancel scan
                        </button>
                      </>
                    ) : file ? (
                      "Reviewing your résumé and searching Alumnx Jobs…"
                    ) : (
                      "Working on your question…"
                    )}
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
            <label className="saveConsent">
              <input
                type="checkbox"
                disabled={!!pending}
                checked={consentedFile === file}
                onChange={(e) => consent(e.target.checked ? file : undefined)}
              />
              <span>
                Save this résumé and matches for 7 days in Supabase.
                <small>
                  Optional. The project owner can review them. Delete in
                  Insights on this browser.
                </small>
              </span>
            </label>
          )}
          {file && (
            <div className="attachment">
              <FileText />
              <span title={file.name}>{file.name}</span>
              <button
                aria-label="Remove upload"
                disabled={!!pending}
                onClick={() => {
                  attach(undefined);
                  consent(undefined);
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
                consent(undefined);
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
                file
                  ? "Add a preference…"
                  : welcome
                    ? "Ask about jobs or programs…"
                    : "Ask a follow-up…"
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
              aria-label={file && !pending ? "Find jobs" : "Send"}
              disabled={!!pending || loadingSample || (!q.trim() && !file)}
            >
              {file && !pending ? (
                <>
                  <span>Find jobs</span>
                  <ArrowRight />
                </>
              ) : (
                <ArrowUp />
              )}
            </button>
          </form>
          {file ? (
            <small>
              Use your own or a fictional résumé.{" "}
              {file.name.toLowerCase().endsWith(".pdf") &&
                "English scans up to 3 pages. "}
              NVIDIA receives the text and Alumnx Jobs receives your profile.{" "}
              {enterProfile}
            </small>
          ) : !welcome &&
            !turns.at(-1)?.profile &&
            !pending &&
            (turns.at(-1)?.query ||
              turns.at(-1)?.mode === "Upload help" ||
              turns.at(-1)?.mode === "Document check") ? (
            <small>Want matches without a file? {enterProfile}</small>
          ) : null}
          {temporary && firstVisit && (
            <small>History temporarily saved in memory only</small>
          )}
        </footer>
      </div>
    </main>
  );
}
