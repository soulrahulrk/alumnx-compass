import { useState } from "react";
import type { Job, Profile } from "../lib/types";
import { JobList, ProfileCard } from "./JobTools";
import { Cloud, ChevronDown, Download, Trash2 } from "lucide-react";

type Copy = {
  id: string;
  format: string;
  created_at: string;
  expires_at: string;
  result: { profile: Profile; jobs: Job[]; summary: string };
};
const date = (s: string) =>
  new Date(s).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
export default function SavedCopies() {
  const [rows, setRows] = useState<Copy[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function load() {
    setBusy(true);
    setError("");
    setRows([]);
    try {
      const r = await fetch("/api/saves", {
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
      if (!r.ok) throw Error();
      setRows(await r.json());
    } catch {
      setError(
        "Couldn’t load your copies. Close and reopen this section to retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function remove(id: string) {
    if (
      !confirm(
        "Delete this résumé and its matches from Supabase? Your chat stays on this device.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/saves?id=" + id, {
        method: "DELETE",
        headers: { "x-compass-save": "1" },
        signal: AbortSignal.timeout(10000),
      });
      if (!r.ok && r.status !== 404) throw Error();
      setRows((list) => list.filter((x) => x.id !== id));
    } catch {
      setError(
        "Couldn’t confirm deletion. Reopen the section to check and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details
      className="savedCopies"
      onToggle={(e) => {
        if (e.currentTarget.open && !busy) void load();
      }}
    >
      <summary>
        <Cloud />
        Saved résumés
        <ChevronDown />
      </summary>
      <p>
        Copies saved from this browser expire after 7 days. Clearing cookies
        removes access. Deleting a chat leaves its cloud copy here.
      </p>
      <div role="status">
        {error ||
          (busy
            ? "Working…"
            : !rows.length
              ? "No saved copies for this browser."
              : "")}
      </div>
      {rows.map((row) => (
        <details key={row.id} className="savedCopy">
          <summary>
            {row.result.profile.role} · {date(row.created_at)}
          </summary>
          <small>Expires {date(row.expires_at)} · Matches as of upload</small>
          <div className="copyActions">
            <a href={"/api/saves?id=" + row.id} download>
              <Download /> Download {row.format.toUpperCase()}
            </a>
            <button disabled={busy} onClick={() => remove(row.id)}>
              <Trash2 /> Delete copy
            </button>
          </div>
          <ProfileCard profile={row.result.profile} disabled />
          <p>{row.result.summary}</p>
          {!!row.result.jobs.length && <JobList jobs={row.result.jobs} />}
        </details>
      ))}
    </details>
  );
}
