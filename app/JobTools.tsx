import { useState } from "react";
import { ArrowUpRight, PencilLine, RefreshCw } from "lucide-react";
import type { Job, Profile } from "../lib/types";
import { validateEdits } from "../lib/profile";

export function ProfileCard({
  profile,
  edit,
  disabled,
}: {
  profile: Profile;
  edit?: (profile: Profile) => void;
  disabled: boolean;
}) {
  const [editing, toggle] = useState(false);
  if (!edit || !editing)
    return (
      <section className="job profile">
        <div className="profileHeading">
          <small>Résumé profile</small>
          {edit && (
            <button disabled={disabled} onClick={() => toggle(true)}>
              <PencilLine /> Edit profile
            </button>
          )}
        </div>
        <h3>{profile.role}</h3>
        <p>{profile.education}</p>
        <p>{profile.experience}</p>
        <div className="tags">
          {profile.skills.map((s, i) => (
            <span key={i}>{s}</span>
          ))}
        </div>
      </section>
    );
  return (
    <ProfileForm
      profile={profile}
      disabled={disabled}
      save={edit}
      cancel={() => toggle(false)}
    />
  );
}

export function ProfileForm({
  profile,
  disabled,
  save,
  cancel,
  serverError,
}: {
  profile?: Profile;
  disabled: boolean;
  save: (profile: Profile) => void;
  cancel: () => void;
  serverError?: string;
}) {
  const [error, warn] = useState("");
  return (
    <form
      className="job editProfile"
      onInput={() => warn("")}
      onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const read = (key: string) => String(fields.get(key) ?? "");
        const result = validateEdits({
          role: read("role"),
          education: read("education"),
          experience: read("experience"),
          skills: read("skills").split(/[,\n]/),
        });
        if ("error" in result) return warn(result.error);
        warn("");
        save(result.profile);
      }}
    >
      <h3>{profile ? "Edit profile" : "Find jobs without a résumé"}</h3>
      {!profile && (
        <p>
          Enter your target role and skills. Compass will search Alumnx Jobs
          using these details only.
        </p>
      )}
      <label>
        Target role
        <input
          required
          autoFocus
          name="role"
          maxLength={65}
          placeholder="AI Engineer"
          defaultValue={profile?.role}
        />
      </label>
      <label>
        Education
        <input
          name="education"
          maxLength={300}
          placeholder="B.Tech, 2026"
          defaultValue={profile?.education}
        />
      </label>
      <label>
        Experience
        <textarea
          name="experience"
          rows={2}
          maxLength={300}
          placeholder="6 months as a software intern"
          defaultValue={profile?.experience}
        />
      </label>
      <label>
        Skills, separated by commas
        <textarea
          name="skills"
          rows={3}
          maxLength={1800}
          placeholder="Python, SQL, FastAPI"
          defaultValue={profile?.skills.join(", ")}
        />
      </label>
      <small>
        Leave out names and contact details.{" "}
        {profile
          ? "Refresh sends this profile to Alumnx Jobs, clears filters and keeps earlier results in this chat."
          : "Your profile stays in this browser and is sent to Alumnx Jobs. Any attached file will be skipped."}
      </small>
      {(error || serverError) && <p role="alert">{error || serverError}</p>}
      <div className="tags">
        <button type="submit" disabled={disabled}>
          <RefreshCw />{" "}
          {profile
            ? "Refresh matches"
            : disabled
              ? "Finding jobs…"
              : "Find matches"}
        </button>
        <button type="button" disabled={disabled} onClick={cancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function Score({ job }: { job: Job }) {
  const { points, score } = job;
  if (!points) return <b>Fit score · {score}/100</b>;
  return (
    <details className="scoring">
      <summary>
        <b>Fit score · {score}/100</b> · How it adds up
      </summary>
      <dl>
        <dt>Share of skills matched</dt>
        <dd>{points.coverage} / 35</dd>
        <dt>Number of skills matched</dt>
        <dd>{points.skills} / 25</dd>
        <dt>Target title overlap</dt>
        <dd>{points.title} / 20</dd>
        <dt>Experience adjustment</dt>
        <dd>
          {points.experience > 0 ? "+" : ""}
          {points.experience}
        </dd>
      </dl>
      <small>
        Experience adds 20 for entry-level alignment or 10 for meeting a stated
        minimum. A likely seniority mismatch costs 45 points. Otherwise it adds
        zero. This score measures overlap with the listing. Hiring odds are
        unknown.
      </small>
    </details>
  );
}

export function CompareJobs({ jobs }: { jobs: Job[] }) {
  const [pair, choose] = useState([0, 1]);
  const selected = pair.map((i) => jobs[i]);
  const ranked = selected.every((j) => j.score !== null);
  function row(label: string, value: (j: Job) => string) {
    return (
      <>
        <small>{label}</small>
        {selected.map((j) => (
          <div key={j.url}>{value(j) || "Not listed"}</div>
        ))}
      </>
    );
  }
  return (
    <details className="compare">
      <summary>Compare jobs</summary>
      <div className="pair">
        {pair.map((index, side) => (
          <select
            key={side}
            value={index}
            aria-label={side === 0 ? "First job" : "Second job"}
            onChange={(event) => {
              const next = Number(event.target.value);
              choose(
                pair.map((p, i) =>
                  i === side ? next : p === next ? index : p,
                ),
              );
            }}
          >
            {jobs.map((job, i) => (
              <option key={job.url} value={i}>
                {i + 1}. {job.title} · {job.company}
              </option>
            ))}
          </select>
        ))}
        {selected.map((j) => (
          <div key={j.url}>
            <b>{j.title}</b>
            <br />
            {j.company}
          </div>
        ))}
        {ranked && row("Fit score", (j) => j.score + "/100")}
        {row("Location and work mode", (j) =>
          [j.location, j.mode].filter(Boolean).join(" · "),
        )}
        {row("Experience", (j) => j.experience || "")}
        {ranked &&
          row(
            "Matched skills",
            (j) =>
              j.match.join(", ") ||
              (j.missing.length ? "No matches" : "Limited data"),
          )}
        {ranked &&
          row(
            "Missing from profile",
            (j) =>
              j.missing.join(", ") ||
              (j.match.length ? "None identified" : "Limited data"),
          )}
        {ranked && row("Ranking notes", (j) => j.reason || "")}
        {selected.map((j) => (
          <a key={j.url} href={j.url} target="_blank" rel="noreferrer">
            View job <ArrowUpRight />
          </a>
        ))}
      </div>
    </details>
  );
}
