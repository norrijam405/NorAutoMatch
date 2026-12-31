# Torque 02D — Customer-controlled sales journey

Base: a8eff8633d80626bd53e63f68e8cb243dfbb9c1d (02C). Target: feature/torque-intelligence-rebuild-r1. 2026-12-31.

## Scope
Reuse 02C's recovered Green Room sales playbook principles: get facts, summarize once, advance; answer direct questions before qualifying; respect refusal, deliberation and requests for a human. This is a provisional customer-led process, not an asserted dealership-specific operating procedure. No new training transcripts were obtained.

- src/lib/torque-sales-journey.ts: narrow deterministic self-report and "what's next?" resolution for selection verification, test-drive interest, trade or purchase figures, appraisal, reviewing figures, decision, delivery and ownership. Only the most recent substantive user turn is consulted; no inferred verified completion or CRM stages. Unknown/changed context asks a single clarifying question. A test-drive question is not a completed drive.
- src/app/api/torque/search/route.ts: existing stop, deferral, human, educational and shopping behavior takes precedence. Proposal-only path runs before catalog lookup; additive salesJourney object (authorityEffect NONE, dealershipActionConfirmed false). Existing protocol and general guidance response preserved. No matches, handoff or sourcing action. Garage Battle excluded.
- scripts/torque-sales-guidance.behavior.ts and scripts/torque-sales-journey-http.behavior.mjs: synthetic behavior and actual dev HTTP regression coverage. Existing chat displays answer through its existing response flow; no UI redesign.

## Evidence (isolated Linux checkout; identical parent lockfile)
All commands below exit 0:
- npm run test:torque-sales-guidance (previous and new self-reported progress / follow-up cases; negations, ambiguity, pause, Battle).
- npm run test:torque-conversation-window
- npm run test:torque-search-abuse (synthetic)
- npm run test:torque-inference
- npm run test:torque-eval (unchanged placeholder baseline 0/8, synthetic 8/8, no safety violations in this suite, synthetic promotion blocked)
- npm run test:torque-academy-contract
- npm run typecheck
- eslint --max-warnings=0 on the four changed JS/TS files
- NEXT_TELEMETRY_DISABLED=1 env -u NODE_ENV npm run build (Next 16.3.8)
- tsc -p tsconfig.torque-green-room-tests.json, then the torque-green-room, torque-green-room-policy, torque-green-room-final compiled behavior scripts; all pass.
- Actual local HTTP on Next dev (representative inventory, standalone demo, no CRM migrations) port 43204, NORAUTO_TORQUE_TEST_HTTP_URL=http://127.0.0.1:43204: node scripts/torque-sales-journey-http.behavior.mjs (15 cases), torque-sales-objections-http.behavior.mjs, torque-sales-guidance-http.behavior.mjs, torque-conversation-http.behavior.mjs, torque-inference-http.behavior.mjs. All pass. The last script's printed "built local HTTP" label is inherited; this run was a dev server.
- git diff --check

No new PostgreSQL, Windows, live inventory, customer or real provider qualification performed. No production deployment, activation, migration, external inference, grounding, contact or payment. No new dependencies.

## Limitations / next milestone
English deterministic exact phrases only; not a general NL stage classifier, real-model or bilingual qualification. Client-provided bounded context is not durable, authenticated or trusted CRM progress. Unsupported phrasing is handled by existing search/guidance paths. No verified appointments, sales, inventory, lender approvals or trade figures. The commercial release remains blocked by existing provider/admission, tenant isolation, proxy and production gates. Next: human-approved sales-process rubric and multi-turn Academy role-play + separate coach debrief (including Spanish and code-switching); then authorized real model qualification behind existing cost and policy controls. Founder can refine this provisional flow with actual dealership procedure.
