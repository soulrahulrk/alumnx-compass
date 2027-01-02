# Compass · Alumnx career assistant

[Try Compass](https://alumnx-compass-two.vercel.app) · [Architecture PDF](docs/architecture.pdf) · [Previous evaluation before Gemini](docs/evaluation.txt)

Compass answers questions from the Alumnx overview, extracts a candidate profile from a résumé, and ranks real opportunities retrieved through Alumnx Jobs MCP. Open **Insights** for this browser’s activity or visit `/admin` for the public team dashboard. Neither page asks visitors to sign in.

## Two-minute walkthrough

To test without personal data, choose **Attach sample PDF** on the home screen, then press **Share & match**. The [fictional sample résumé](public/sample-resume.pdf) uses the regular parsing, extraction and job search path. You can also choose **Enter profile** to skip the file entirely.

1. Select **Explore programs**. Open the page 7 excerpt, then the full page. Ask “Does that guarantee a job?” and “Can I pay by EMI?”.
2. Upload a fictional PDF, DOCX or DOC up to 3 MB. Clear, image-only English PDFs of up to three pages support automatic OCR. Click the profile heading to check the extracted qualifications and skills. Choose **Edit profile** and correct a skill or target role. **Refresh matches** starts a new search without re-uploading the document. This clears search filters and preserves previous results.
3. The first two ranked matches appear immediately. Use **Show more jobs** to reveal the remaining listings. Select **Compare jobs** when two or more roles are available. Change either selection, expand **Fit** to review matched skills, gaps and points, and check a listing on Alumnx. Try “Remote only” or “Which skills am I missing?”. Reload to resume the conversation.
4. Rate one response. In **Insights**, filter by chat and inspect **Needs attention** for the EMI question. Compare explicit feedback to inferred sentiment and check the cost per interaction. Open **Details** below an answer for its token usage and cost. **Usage** at the top of the chat shows conversation totals. Public team analytics are available at `/admin`.

## How a request moves through Compass

[01 · Agent architecture](docs/Compass-Architecture.png) · [02 · Job matching and a worked score](docs/Job-Matching.png) · [03 · Answer checks and feedback](docs/Answers-and-Feedback.png)

![Compass agent routing, document handling, MCP tools and private analytics](docs/Compass-Architecture.png)

## Local setup

Use Node.js 24 and npm. Run these commands from the project root.

```sh
npm ci
node -e "require('fs').copyFileSync('.env.example','.env.local',1)"
```

Populate the local environment file. Never commit this file. The npm postinstall step copies the locked PDF and English OCR assets into `public/ocr`. If install scripts are disabled, run `node scripts/ocr-assets.mjs` before starting or building the app.

| Variable                                      | Purpose                                                                                                                                          |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| GEMINI_FDE_TALENT_HUNT_KEY                    | Server-only organizer key for Gemini 3.1 Flash-Lite via the [Alumnx gateway](https://github.com/alumnx-ai-labs/fde-talent-hunt-key-instructions) |
| ALUMNX_MCP_URL                                | Personal URL from Alumnx Jobs → Connect through MCP                                                                                              |
| BLOB_READ_WRITE_TOKEN                         | Private Vercel Blob storage. Optional in local development                                                                                       |
| INPUT_USD_PER_MILLION, OUTPUT_USD_PER_MILLION | Optional rate overrides                                                                                                                          |

```sh
npm run dev
```

Open http://localhost:3000. For production use `npm run build` followed by `npm start`. On Vercel choose Next.js, set production secrets, connect a private Blob store and deploy. Do not give untrusted preview branches production credentials.

## Résumés shared for testing

Attaching a file prepares it locally. **Share & match** sends it for matching and shares a copy of a recognized résumé with the project team for seven days. **Enter profile** works without sharing a file. Use fictional résumés only. On the same browser, use **Insights → Saved résumés** to download or delete your copy. The browser cookie controls access. Clearing cookies loses access, and removing a chat is separate from deleting a file. A storage failure does not prevent matching.

The private Supabase Storage bucket `testing-resumes` uses random filenames. Its database index stores an ID, browser token hash, file format and timestamps. Extracted profiles, job matches and chat text stay out of that archive. A server-authenticated Edge Function checks ownership and expiry on reads. Access ends after seven days. Cleanup runs every five minutes with retries on the next run. Project operators can download files from Supabase Storage. Team Insights contains no file access.

For a dedicated test deployment, configure server-only `COMPASS_SAVE_URL`, `COMPASS_SAVE_PUBLISHABLE_KEY` and a fresh `COMPASS_SAVE_SECRET` (32 random bytes encoded as hex). Run [setup SQL](scripts/compass-saves.sql) once with the project reference and use its returned digest for CLEANUP_DIGEST in a private deployment copy of [the function](supabase/functions/compass-files/index.js). Replace SERVER_DIGEST with the SHA-256 hex digest of the secret string. Deploy as `compass-files` with custom header authentication and JWT verification off. Keep both raw secrets and project-specific values out of Git. Run `python scripts/save_checks.py http://127.0.0.1:3279` against your own configured app to check mobile layout, browser isolation, downloads, deletion and fallback with a fictional PDF.

## Design decisions

- **One Next.js service** keeps credentials and tool execution server-side. The router limits access to two read-only functions. The model never selects arbitrary endpoints. Only links returned by the portal under its job path appear on cards.
- **Small, auditable knowledge index.** The supplied overview's content pages 2–17 are indexed by page in lib/overview.json. Weighted keyword scores, topic boosts and conversation context select two or three relevant excerpts from the indexed pages. Common policy questions and curriculum rows have deterministic paths. This avoids a separate vector service for 16 pages. Paraphrases and multilingual queries may retrieve weaker evidence. A cited page still needs human verification.
- **Memory.** Browser local storage holds conversations and extracted profiles. Repeated source pages are stored once. The server sees bounded conversation context, including the start and most recent turns, plus structured profile data. History persists in the same browser, without cross-device sync. Delete chats before leaving a shared device.
- **Documents.** The server parses the uploaded file in memory, removes common emails, phone numbers and URLs and sends redacted text to Gemini via Alumnx. The organizers log model requests and replies. Redaction cannot remove every identifier. Use fictional data only and keep confidential information out of chat. Original files are never placed in the analytics store.
- **Scanned PDFs.** When a valid PDF has fewer than 35 characters of embedded text, Compass can run PDF.js and Tesseract.js in the browser. The app serves the worker and language data itself. The second request sends extracted text and, for sharing, the original file for validation. The scan runs on demand, one page at a time, with a 60-second timeout. The English reader supports up to three pages. Check the extracted profile before relying on it. Mixed text/image files with enough embedded text skip OCR. For a locked file or a poor scan, choose **Enter profile**.
- **Matching.** A résumé search and a keyword search run concurrently. Explicit role changes use keyword results to avoid mixing unrelated recommendations. Merge duplicate listings by portal URL and combine supported location, entry-level eligibility and work-mode filters before ranking up to six jobs. The heuristic awards up to 35 points for coverage, 25 for skill evidence, 20 for title overlap and 20 for entry-level compatibility. Senior roles receive a 45-point penalty for junior profiles. Scores describe observed overlap and cannot predict hiring. Sparse listings can distort scores. Skill gaps refer only to the extracted profile.
- **Search follow-ups.** “Remove the remote filter” keeps the city and experience filters. “Clear filters” removes all three. For an empty keyword search like “React developer,” Compass retries once using the recognized technology. It checks titles and available skill evidence before ranking. If no listing confirms React, it shows at most three related development roles with an explicit warning. React Native alone does not qualify as web React.
- **Explaining results.** The browser sends the latest six or fewer job summaries in their displayed order. A bounded, validated snapshot lets Compass answer common questions about specific listings, scores and skill gaps without re-running the search. These explanations use the saved results, which may change on the portal. The only model call for this path is sentiment classification.
- **Analytics.** Private Blob stores pseudonymous response metrics, feedback and stage timings without raw questions, chat text or files. The public admin view is limited to the latest 100 responses. Without Blob, local metrics are process-local. Message ratings and model sentiment are independent. A response without a vote is excluded from the satisfaction denominator. If sentiment inference fails, no inferred vote is counted. Per-stage costs are unavailable for older stored events.
- **Cost.** Each new model stage records the Gemini token counts, including thinking tokens in output. The estimate uses [Google’s standard text rates](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.1-flash-lite) of $0.25 per million input tokens and $1.50 per million output tokens. Local retrieval and parsing use zero model tokens. Hosting and any portal costs are excluded. A test asking what the capacitor project solved used 761 input and 80 output tokens ($0.00031025 estimated, $0.000311 reported by Alumnx).
- **Credit protection.** Before each generation the server checks the organizer’s `/v1/usage` balance. At $0.10 remaining or below, or when the check fails, Compass uses local fallbacks and skips model sentiment. This is a soft reserve because concurrent requests may see the same balance. The server caps generation at 64 tokens for sentiment and 850 otherwise. There are no automatic paid retries or alternate model providers. Live evaluations use credit. The automated test suite uses mocks.
- **Boundaries.** Team metrics are intentionally public and contain pseudonymous chat IDs, feedback, categories, token counts, timings, and estimated costs. Raw chat text, profiles and uploaded files are not included in the metrics API. The dashboard is intended for this challenge demo. For wider rollout, add distributed quotas, account authentication and monitoring if team metrics become private.

## Verification

[GitHub Actions](https://github.com/soulrahulrk/alumnx-compass/actions/workflows/ci.yml) runs a clean install, tests, type checking and a production build on pushes and pull requests. The workflow uses a standard Linux runner with read-only repository access and no application secrets. Run the tests that use real services separately.

Vercel Speed Insights measures page performance in production. The app restricts the reported route to the home page and removes URL queries and fragments. These measurements are independent of the chat and model usage reports in Insights.

The browser selects exact passages from the stored overview pages. Excerpts use section boundaries where possible and word overlap otherwise. Always check the full page for context. Comparison runs locally. Profile corrections repeat the Alumnx searches without running extraction or inferring sentiment from a button click. Job score components are rounded individually. A candidate with unreported experience receives no experience bonus.

Explicit skill lists from overlapping listings are merged before ranking. Matching uses full skill names and a small alias list. For example, React.js and React count once, while React Native stays separate. A fallback scans free text when no skill list is supplied. Generated rupee amounts are checked against complete amounts in the retrieved excerpts. A matching amount alone cannot establish that the answer associated it with the correct program.

Try “What is the fee difference between the two Accelerator plans?” followed by “Do both include mock interviews?” Then ask “Compare week 4 and week 5” and open the page 6 citation. For job search, upload a fictional résumé, ask “Which skills am I missing?” and “Why did you rank the first job above the second?” Check the numbers against the fit scores on the two cards. An unrelated document should receive upload guidance and skip the portal search.

Reloading restores the selected conversation in each tab. Tabs sharing browser storage listen for updates, and writes use the Web Locks API where available. Quick filters apply to the latest search only. Feedback is saved locally before syncing. If the team sync fails, selecting the same rating again retries it.

Each new response can include one predefined issue code. This distinguishes missing policies, empty results, incomplete searches, portal failures and offline replies. Explicit negative ratings are counted independently. Older gaps without codes appear under other unanswered questions. The grouped actions are review suggestions for the team.

```sh
npm test
npm run check
npm run build
npm audit
npm run evaluate
node --env-file=.env.local --import tsx scripts/check-mcp.ts
```

The evaluation uses live inference and can consume credits. The 30 cases check expected answer fragments and source pages or explicit gaps. They are regression examples used during development, not a held-out benchmark. They do not grade every claim. Provider availability and model variability affect results. The MCP check lists only allowed tool schemas.

For optional Python tools install dependencies with `python -m pip install -r scripts/requirements.txt` and use a local Chrome installation. Run `python scripts/history_checks.py http://localhost:3217` against a local server to test reloads, tabs, stale controls and failed feedback requests with simulated replies. Run `python scripts/smoke.py https://alumnx-compass-two.vercel.app` for a live browser test that creates synthetic interactions and votes. On Windows with Segoe UI, Georgia and Consolas fonts, use `python scripts/diagram.py` to render the architecture and `python scripts/ingest.py` to rebuild the index from the original overview in Downloads.

### Additional acceptance checks

Run `python scripts/layout_checks.py http://localhost:3217` to check the welcome screen, keyboard controls and Insights at 12 desktop and mobile sizes. The fonts ship with the application. No external font request or model call is needed for this check.

Run `python scripts/guide_checks.py http://localhost:3217` to test the guide’s keyword search, a contextual filter after restoring saved browser state, costs and AI sentiment for an unrated conversation. This test uses live services and creates synthetic activity.

With the sample PDF, ask “Compare the first two jobs. Which should I apply to first and why?” Reload, then ask “Which skills am I missing for the first job and how can I learn them in the Accelerator?” The answer uses the last displayed listings in their original order. It maps known skill names to the weekly projects on page 6 and flags skills without a confirmed week. Suggested practice tasks are guidance. The number of postings checked counts distinct portal URLs with a title before filtering and ranking.

Run `python scripts/upload_checks.py http://localhost:3217` to exercise unreadable scans, the manual profile path, feedback, reopening a saved chat and the sample PDF. It checks that the first link is visible at four sizes and that expanding the list preserves every original job URL. This creates synthetic activity. If AI extraction times out or returns unusable data, Compass tries a basic text match from recognizable titles, skills, education and experience. It labels that result for review and skips the search when evidence is insufficient. Profiles hold up to 35 distinct skills. The user can edit the list before refreshing the results. Run `python scripts/scan_checks.py http://localhost:3217` to verify a two-page, image-only résumé, cancellation, and the page limit. This uses the real services with fictional data.

The conversation summary uses the most recently rated response in each chat within the selected time range. Where there is no rating it shows the most recent available AI estimate. Stage calls count recorded stage executions. Only this browser's own Insights view can reopen saved conversations. Team Insights uses anonymous chat identifiers and cannot display chat content.

Run `node --env-file=.env.local --import tsx scripts/live.ts http://localhost:3217` against your own server running on port 3217. This test uses a fictional profile, exercises Word parsing and filters, and checks the public metrics endpoint. Only target a server you control. Run `npm start -- -p 3217` after the production build.

### Known limitations

Recent history and the start of the conversation are sent on long chats. Search covers the returned candidate pool (up to 25 listings per tool) and supports a finite location vocabulary. The dashboard shows response-stage costs at the configured model rates, excluding unreported usage from interrupted requests. Analytics include test activity. A printed score measures observed overlap, not a calibrated outcome. No feature posts jobs or applies on the user's behalf.
Team analytics writes run in the background after the chat reply. A fast rating retries briefly if the event has not yet become available. The local dashboard updates immediately. Failed team writes can leave a gap in team reporting.
