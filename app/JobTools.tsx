import { useState } from "react";
import { ArrowUpRight, ChevronDown, PencilLine, RefreshCw } from "lucide-react";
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
        <details>
          <summary>
            <h3>{profile.role}</h3>
            <span>
              {profile.skills.length}{" "}
              {profile.skills.length === 1 ? "skill" : "skills"}
            </span>
            <ChevronDown />
          </summary>
          <div className="profileBody">
            {profile.education && <p>{profile.education}</p>}
            {profile.experience && <p>{profile.experience}</p>}
            <div className="tags">
              {profile.skills.map((s, i) => (
                <span key={i}>{s}</span>
              ))}
            </div>
          </div>
        </details>
        {edit && (
          <button
            className="editLink"
            disabled={disabled}
            onClick={() => toggle(true)}
          >
            <PencilLine /> Edit profile
          </button>
        )}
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

function Score({ job }: { job: Job }) {
  const { points, score } = job;
  return (
    <details className="scoring">
      <summary>
        <b>Fit {score}/100</b>
        <ChevronDown />
      </summary>
      <div className="scoreBody">
        {job.reason && <p>{job.reason}</p>}
        {!!job.match.length && (
          <p>
            <strong>Matched</strong> {job.match.join(", ")}
          </p>
        )}
        {!!job.missing.length && (
          <p>
            <strong>Missing from your profile</strong> {job.missing.join(", ")}
          </p>
        )}
        {points && (
          <>
            <strong>How it adds up</strong>
            <dl>
              <dt>Share of skills matched</dt>
              <dd>{points.coverage} / 35</dd>
              <dt>Number of skills matched</dt>
              <dd>{points.skills} / 25</dd>
              <dt>Target role</dt>
              <dd>{points.title} / 20</dd>
              <dt>Experience</dt>
              <dd>
                {points.experience > 0 ? "+" : ""}
                {points.experience}
              </dd>
            </dl>
          </>
        )}
        <small>
          Fit measures overlap with your profile. It can’t predict hiring.
        </small>
      </div>
    </details>
  );
}

function Listing({
  job,
  index,
  tied,
}: {
  job: Job;
  index: number;
  tied: boolean;
}) {
  const total = job.match.length + job.missing.length;
  const ranked = job.score !== null;
  const place = [job.company, job.location, job.mode, job.experience].filter(
    Boolean,
  );
  return (
    <section className="job listing">
      <h3>
        <span>{index + 1}.</span> {job.title}
      </h3>
      <p className="location">{[...new Set(place)].join(" · ")}</p>
      {ranked && (
        <>
          {tied && <small>Tied for first</small>}
          {(job.points?.experience ?? 0) < 0 && (
            <p className="caution">
              This role may require more experience than your profile shows.
            </p>
          )}
          <p className="skillLine">
            {job.match.length ? (
              <>
                <strong>
                  {job.match.length} of {total} skills
                </strong>{" "}
                · {job.match.slice(0, 3).join(", ")}
                {job.match.length > 3 ? " +" + (job.match.length - 3) : ""}
              </>
            ) : total ? (
              "No confirmed skill matches"
            ) : (
              "Limited skill information"
            )}
          </p>
          <Score job={job} />
        </>
      )}
      <a
        target="_blank"
        rel="noreferrer"
        href={job.url}
        aria-label={"View on Alumnx · " + job.title + " · " + job.company}
      >
        View on Alumnx <ArrowUpRight />
      </a>
    </section>
  );
}

export function JobList({ jobs }: { jobs: Job[] }) {
  const count = jobs[0].score === null ? 3 : 2;
  const render = (job: Job, index: number) => (
    <Listing
      key={job.url}
      index={index}
      job={job}
      tied={
        jobs.length > 1 &&
        jobs[0].score !== null &&
        jobs[0].score === jobs[1].score &&
        job.score === jobs[0].score
      }
    />
  );
  const more = jobs.length - count;
  return (
    <>
      {jobs.slice(0, count).map(render)}
      {more > 0 && (
        <details className="moreJobs">
          <summary>
            <span>
              Show {more} more {more === 1 ? "job" : "jobs"}
            </span>
            <span>Show fewer jobs</span>
            <ChevronDown />
          </summary>
          {jobs.slice(count).map((j, i) => render(j, i + count))}
        </details>
      )}
    </>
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
