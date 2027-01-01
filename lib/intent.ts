import type { Profile } from "./types";
const location =
  /\b(hyderabad|(?:new )?delhi(?: ncr)?|pune|mumbai|noida|bengaluru|bangalore|chennai|gurugram|gurgaon|chandigarh|kolkata|kochi|india|mohali|ahmedabad|jaipur)\b/i;
const mode =
  /\b(remote|hybrid|on[ -]?site|in[ -]?office|work from home|wfh)\b/i;
const junior = /\b(freshers?|entry[ -]?level|zero experience|no experience)\b/i;
const jobNoun =
  /\b(jobs?|openings?|vacancies|hiring|opportunities|positions?|listings?|roles?|internships?)\b/i;
// A document description can start a request or follow a reference like "my".
// Stop at connectors so "a React Developer matching my profile" keeps the role.
const documentPhrase =
  /(?:^|\b(?:analy[sz]e|review|scan|read|parse|check|use|using|my|this|the|an?|attached|uploaded|for|on)\s+)(?:(?!(?:based|using|matching|with|for|on|and|to|that)\b)[\w'-]+\s+)*?(?:resume|résumé|cv|profile)(?!\w)/gi;

export function jobRequest(
  q: string,
  previous: string | undefined,
  profile: Profile | undefined,
  file: boolean,
  prior: string[] = [],
) {
  const asks = jobNoun.test(q);
  const knowledge =
    /\b(guarantee\w*|placement|board|course\w*|accelerator|program(?:me)?s?|hunt|promise\w*|portal|cohort|curriculum|week|classes|fees?|stipends?|refund\w*|emis?|scholarships?|founder|mentor\w*|alumni|what is|what does|what are the differences|what (?:job|role)s? (?:did|does)|which (?:job|role)s? (?:did|does))\b/i.test(
      q,
    );
  const discuss =
    /\b(compare|why|explain|second|first(?!\s+\d)|third|difference|missing|gap|how (do|can)|prepare|improve|what skills|which skills|skills to)\b/i.test(
      q,
    );
  const replace =
    /\b(clear|reset|remove) (all )?filters|all locations|any location|start over/i.test(
      q,
    );
  const context = !!previous && !file;
  const hasFilter = [location, mode, junior].some((r) => r.test(q));
  const repeat = /\b(?:similar|instead|more like|search again)\b/i.test(q);
  if (
    !file &&
    (knowledge ||
      discuss ||
      (!asks && !(context && (hasFilter || replace || repeat))))
  )
    return;
  if (
    !file &&
    /\b(internship|role)\b/i.test(q) &&
    !/\b(find|show|search|looking|open|available|want|hiring|recommend|apply|vacancies)\b/i.test(
      q,
    )
  )
    return;
  const byProfile =
    !!profile &&
    (file ||
      /\b(?:resume|cv|profile|my skills|matching jobs|best matches)\b|résumé/i.test(
        q,
      ));
  // Remove descriptions like "this synthetic resume" before stripping stopwords.
  // Keep job nouns as boundaries so a requested role survives on either side.
  const searchText = byProfile
    ? q
        .split(jobNoun)
        .map((part) => part.replace(documentPhrase, " "))
        .join("")
    : q;
  const raw = searchText
    .replace(
      /\b(?:top|first)\s+\d+\b|\bon (?:the )?alumnx(?: jobs)?\b|\b(?:with )?(?:their |the )?(?:apply |application |job )?(?:links?|urls?)\b/gi,
      " ",
    )
    .replace(
      /\b(?:i am|i['’]m|(?:my )?skills and experience|search again|most relevant|use|cv)\b/gi,
      " ",
    )
    .replace(mode, " ")
    .replace(location, " ")
    .replace(junior, " ")
    .replace(
      /\b(please|show|me|find|search|for|i|want|jobs?|openings?|vacancies|hiring|opportunities|positions?|listings?|only|my|resume|matching|in|near|based|on|relevant|some|any|available|the|a|an|as|roles?|suitable|best|match|profile|to|can|you|recommend|similar|instead|which|are|that|skills|fit|give|with|looking|like|more|now|and|review|analyze|analyse|this|these|attached|just|what|about|please|also|prefer|from|again|them|using|ones|locations?|all|there|do|list|top|work|of|anywhere|actually|but|switch|change)\b/gi,
      " ",
    )
    .replace(/résumé|[^a-z0-9+#. ]/gi, " ")
    .replace(/\.+(?=\s|$)/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  // A city or "hybrid" can be part of a knowledge question. Only inherit
  // the search for a bare refinement or a deliberate new search.
  if (
    !file &&
    !asks &&
    !replace &&
    raw &&
    !/\b(find|show|search|instead|switch to|change to|looking for)\b/i.test(q)
  )
    return;
  const term = replace || (file && !asks) ? "" : raw;
  const query = (
    term ||
    (!file && !byProfile && previous) ||
    profile?.role ||
    "AI Engineer"
  ).slice(0, 65);
  const filters: string[] = [];
  for (const field of [location, mode, junior]) {
    const value =
      q.match(field)?.[0] ||
      (!replace && context && !term && !byProfile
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
