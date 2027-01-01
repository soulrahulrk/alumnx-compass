import type { Profile } from "./types";
const location =
  /\b(hyderabad|(?:new )?delhi(?: ncr)?|pune|mumbai|noida|bengaluru|bangalore|chennai|gurugram|gurgaon|chandigarh|kolkata|kochi|india|mohali|ahmedabad|jaipur)\b/i;
const mode =
  /\b(remote|hybrid|on[ -]?site|in[ -]?office|work from home|wfh)\b/i;
const junior = /\b(freshers?|entry[ -]?level|zero experience|no experience)\b/i;
export function jobRequest(
  q: string,
  previous: string | undefined,
  profile: Profile | undefined,
  file: boolean,
  prior: string[] = [],
) {
  const asks =
    /\b(jobs?|openings?|vacancies|hiring|opportunities|positions?|listings?|roles?|internships?)\b/i.test(
      q,
    );
  const knowledge =
    /\b(guarantee\w*|placement|board|course\w*|accelerator|program\w*|hunt|promise\w*|portal|cohort|curriculum|week|classes|fees?|founder|mentor\w*|alumni|what is|what does|what are the differences)\b/i.test(
      q,
    );
  const discuss =
    /\b(compare|why|explain|second|first|third|difference|missing|gap|how (do|can)|prepare|improve|what skills|which skills|skills to)\b/i.test(
      q,
    );
  const replace =
    /\b(clear|reset|remove) (all )?filters|all locations|any location|start over/i.test(
      q,
    );
  const context = !!previous && !file;
  const hasFilter = [location, mode, junior].some((r) => r.test(q));
  const refine =
    context &&
    (hasFilter ||
      replace ||
      /\b(similar|instead|more like|search again)\b/i.test(q));
  if (!file && (knowledge || discuss || (!asks && !refine))) return;
  if (
    !file &&
    !context &&
    /\b(internship|role)\b/i.test(q) &&
    !/\b(find|show|search|looking|open|available|want|hiring|recommend)\b/i.test(
      q,
    )
  )
    return;
  const raw = q
    .replace(mode, " ")
    .replace(location, " ")
    .replace(junior, " ")
    .replace(
      /\b(please|show|me|find|search|for|i|want|jobs?|openings?|vacancies|hiring|opportunities|positions?|listings?|only|my|resume|matching|in|near|based|on|relevant|some|any|available|the|a|an|as|roles?|suitable|best|match|profile|to|can|you|recommend|similar|instead|which|are|that|skills|fit|give|with|looking|like|more|now|and|review|analyze|analyse|this|these|attached|just|what|about|please|also|prefer|from|again|them|using|ones|locations?|all|there|do|list|top|work|of|anywhere|actually|but|switch|change)\b/gi,
      " ",
    )
    .replace(/résumé|[^a-z0-9+#. ]/gi, " ")
    .replace(/\.+$/, "")
    .trim()
    .replace(/\s+/g, " ");
  const term =
    replace ||
    (file && !asks) ||
    (/resume|résumé/i.test(q) && /my|attached|based on/i.test(q))
      ? ""
      : raw;
  const query = (
    term ||
    (!file && previous) ||
    profile?.role ||
    "AI Engineer"
  ).slice(0, 65);
  const filters: string[] = [];
  for (const field of [location, mode, junior]) {
    const value =
      q.match(field)?.[0] ||
      (!replace && context && !term
        ? prior.find((f) => field.test(f))
        : undefined);
    if (value)
      filters.push(
        junior.test(value)
          ? "fresher"
          : /bangalore/i.test(value)
            ? "Bengaluru"
            : /wfh|work from home/i.test(value)
              ? "remote"
              : /office|site/i.test(value)
                ? "onsite"
                : value,
      );
  }
  return {
    query,
    filters,
    explicitRole:
      !!profile &&
      query.toLowerCase() !== profile.role.slice(0, 65).toLowerCase(),
  };
}
