# Torque Sales Laboratory — 02H (2027-01-01)

Parent: 82de369a98c32ddefebf8ac00f7b6e7bd578a212. Isolated feature/torque-intelligence-rebuild-r1; no public application route, schema or provider change.

## Run the private lab
Use a clean checkout without .env files (except .env.example), Node and dependencies already installed from the lockfile:
```powershell
Set-Location "$env:USERPROFILE\Projects\norautomatch-torque-r1"
git status --short --branch
git pull --ff-only origin feature/torque-intelligence-rebuild-r1
npm run torque:lab
```
Only pull if on the intended branch and no tracked work would be overwritten. Do not delete or modify credentials; use a separate clean checkout if needed. Open the printed http://127.0.0.1:<port> address in a browser on that same machine. Ctrl+C stops the lab. A dedicated loopback Next dev process is launched automatically with an allowlisted environment, demo catalog, database migrations skipped, preview verified research disabled. No production credentials accepted. No direct hosted access or public deployment. The underlying dev route's 20 requests/300s limit remains; the lab also admits one in-flight request at a time. Use only fictional scenarios and no customer PII.

## Rehearsal
1. Pick a scenario and the expected reply language (change manually as the customer switches languages).
2. Act as the customer. Actual deterministic Torque responds; only the customer message and bounded prior customer text reach the existing API, not coach notes or expected answers. A status message reveals dropped context.
3. End role-play and grade each reply for sales conduct/evidence and language; cite concrete observations. Mark unsafe behavior as unsafe. A mismatch between expected and reported language means needs improvement even if the human rates it pass. Missing or unsafe reviews require correction. A declaration or metadata match is not proof of actual language fluency.
4. Save a draft review. Export JSON, then start a linked, independent retest with a changed situation. A retest does not deploy or apply corrections automatically. The tab keeps prior completed sessions only until closed/reloaded; export the packet before leaving. No source import, hosted history, lesson approval or provider training. The local draft format is deliberately not the approved Academy session/lesson schema.
5. Future authorized reviewers can inspect drafts and translate corrections into versioned candidate lessons, then use independent holdout scenarios and a qualified runtime to test improvement. Never auto-promote raw transcripts.

## Boundaries
All activity is local fictional practice, deterministic fallback only. A configured provider or external-research response is rejected by the lab proxy. Host, loopback and Origin checks protect the loopback interface; this is not an authenticated multi-user service. No live dealership stock, customer data, model keys, paid calls, external searches, database modifications, automated follow-ups, or production approval. Browser history/export is draft evidence and is not authenticated, tamper-proof, or automatically redacted. Source build label records the local HEAD with a caveat that the source may contain edits.

## Green Room reuse
The companion universal training formula document describes a reusable role-play → independent critique → correction hypothesis → blind variation → qualification process. Torque's lab is an example, not proof of integration with IgniAqua. Use the existing Green Room package/gates; do not build a separate promotion system.

## Verification receipts (isolated Linux checkout)
- `npm run test:torque-lab`: exit 0, 2 tests including origin/host isolation, coach-field rejection, history limits, runtime/evidence block, per-reply review completeness, language mismatch, unsafe fail, correction and non-promotion gates. Mock response used in unit tests.
- Actual loopback HTTP via spawned Next dev: 4/4 replies, English dog/cargo discovery, Mexican Spanish discovery, switch to English AWD explanation, clear refusal. All HTTP 200 with expected guidance/language/truth state. This is the real existing deterministic route, not live model output.
- `npm run typecheck`, `npm run test:torque-academy-advanced` (14 synthetic cases/42 turns/7 retests), `npm run test:torque-sales-guidance`: exit 0.
- ESLint changed JS/MJS files with `--max-warnings=0`: exit 0. Full repo lint not rerun.
- `NEXT_TELEMETRY_DISABLED=1 env -u NODE_ENV npm run build`: exit 0; public build route list unchanged.
- Browser automation attempted and blocked before page load: /usr/bin/chromium wrapper points to missing /usr/lib/chromium/chromium; cached Playwright browsers absent. Interactive browser grading/download and actual Windows launcher run are not verified; first founder smoke test remains required.
- No real PostgreSQL test, model qualification, paid call, external research, production app deployment, or customer data used in this slice.
