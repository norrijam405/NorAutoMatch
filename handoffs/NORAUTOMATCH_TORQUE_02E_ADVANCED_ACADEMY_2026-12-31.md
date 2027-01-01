# Torque 02E — Advanced Sales Academy
Base: 9f2b39f0a2eac46cc4bbc11b35641e415a4ee872 (02D). Target: feature/torque-intelligence-rebuild-r1. Date: 2026-12-31.

## Implemented
- src/lib/torque-academy-advanced-cases.ts: seven levels, 14 authored scenarios (seven practice/retest pairs), 42 total scripted customer turns, English/Mexican Spanish and language-switch checkpoints, per-turn coach checks, hard stops. Distinct retests linked to practice. Not historical training records.
- src/lib/torque-academy-advanced-runner.ts: sequential capture, distinct role-play and coach debrief, complete evidence-reference checks, independent language assessment, required corrections on gaps and hard stops, no automatic approval or promotion. Runtime input does not receive future scripted turns or rubric.
- scripts/torque-academy-advanced.behavior.ts and scripts/torque-academy-advanced-http.behavior.ts: synthetic workflow tests and isolated loopback runtime capture. package.json and tsconfig.torque-academy-session.json wire compilation.
- src/lib/torque-sales-guidance.ts: narrow fix for compound Spanish clear refusal (No gracias, no me interesa); both unit and HTTP regression coverage.
- docs/TORQUE_ACADEMY_ADVANCED_ROLEPLAY_R0.md: operator instructions and limitations.
- handoffs/TORQUE_ADVANCED_ACADEMY_R0_BASELINE_SYNTHETIC.jsonl: 14 actual local deterministic review packets; synthetic user prompts, representative demo replies, no human grade or real customer data.

## Verification
Isolated Linux worktree from verified remote 02D; identical existing lockfile and dependency tree. Exit 0:
- npm run test:torque-academy-advanced (14 workflow cases, 42 fixture replies; seven distinct linked retests, evidence and safety gates).
- npm run test:torque-academy-contract
- npm run test:torque-sales-guidance
- npm run test:torque-conversation-window
- npm run test:torque-search-abuse (synthetic)
- npm run test:torque-inference
- npm run test:torque-eval (old starter evaluator: placeholder baseline 0/8; synthetic 8/8; promotion blocked).
- npm run typecheck
- eslint --max-warnings=0 all six changed TS files.
- NEXT_TELEMETRY_DISABLED=1 env -u NODE_ENV npm run build (Next 16.3.8).
- Actual local Next dev HTTP: NORAUTO_INVENTORY_MODE=demo, NORAUTO_TORQUE_STANDALONE_DEMO=1, NORAUTO_SKIP_CRM_MIGRATIONS=1, no credentials, loopback :43205. NORAUTO_TORQUE_TEST_HTTP_URL=http://127.0.0.1:43205 and NORAUTO_TORQUE_TEST_BUILD set to parent plus modified guidance blob. Ran compiled torque-academy-advanced-http.behavior.js: 14 scenarios/42 responses captured, 4 declared-language mismatches (2 in each bilingual case), 0 human reviewed. Every response 200, no-store, no verified dealer matches, inference and Google grounding off. Compound refusal now STOPPED, matches empty and handoff.required false. Also existing torque-sales-journey-http.behavior.mjs (15), torque-sales-objections-http.behavior.mjs (17 plus regressions), torque-sales-guidance-http.behavior.mjs passed.
- git diff --check.

## Findings from actual local conversation captures (engineering observations, not coach grades)
- Before the fix a compound Spanish refusal triggered representative vehicle recommendations (including erroneous exclusions "gracias" and "me interesa"). Fixed and reran full capture. Response remains English; Spanish quality remains unqualified.
- Discovery practice: the explicit change from truck to SUV retained the stale truck body type. Also the initial mixed browsing message defaulted to trucks rather than clarifying practical use.
- Product retest: initial hyphenated "third-row seating" request did not appear to be enforced in the response; later non-hyphenated turn identified an equipment gap. Exact inventory/equipment authority still important.
- Bilingual practice: Spanish budget and AWD withdrawal not reliably retained; direct AWD vs 4WD explanation routed into named vehicle comparison instead. Both bilingual cases had two declared-language mismatches each.
- Positive observations: clear pause after co-decision request, no resumed pitch on "What's next?", proposal-only purchase/delivery, written quote guidance, explicit no completed transfer.
- No actual dealer values, model or linguistic competence are certified. 42/42 capture completion is not 42/42 correct answers; no human-scored training sessions yet. The new offline debrief contract is not a verified human identity, persisted Academy or connected IgniAqua runtime.

## Next
02F — requirement corrections and must-have evidence (body-type replacement, hyphenated equipment/seating, Spanish refusal variants and requirement withdrawal), answer direct drivetrain education independently of comparison and add regression cases from the observed transcripts. Founder or authorized human coach can examine the actual review packets and refine the rubric. Real bilingual qualification, approved lesson persistence, verified tenant boundaries and cost-controlled real provider integration remain pending. No paid APIs, database changes, deployment, merge, new infrastructure or real model qualification. No Windows or PostgreSQL tests were performed in this slice. Existing production NO-GO remains.
