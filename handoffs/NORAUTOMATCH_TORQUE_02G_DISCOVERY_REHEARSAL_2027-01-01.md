# Torque 02G — lifestyle discovery and exact-vehicle clarification
Base: 68b8621db88e7d7f6a35634db96101bd81553cb8 (02F). Target: feature/torque-intelligence-rebuild-r1. Date: 2027-01-01.

## Implemented
- src/lib/torque-discovery-guidance.ts: bounded exact-vehicle equipment requests without current VIN/stock/listing receive an identity question; no equipment assertion. Spanish equivalent narrow identity prompt. Pet cargo discovery asks for crate dimensions/seat use, without invented fit or measurements; limited Spanish discovery and explicit switch-back retain budget and drivetrain correction. Tool/passenger use and six-seat-with-budget questions acknowledge requirements and ask practical clarifying questions.
- src/app/api/torque/search/route.ts: after existing refusal, education, objection and journey handlers, before inventory/research access; no catalog or CRM action on discovery path, no matches or handoff, explicit language metadata, customer-declared spec only. Existing VIN/link, Battle and paused paths preserved.
- scripts/torque-sales-guidance.behavior.ts, scripts/torque-discovery-http.behavior.mjs: synthetic and actual HTTP regression checks. No new provider dependency.

## Verification (isolated Linux checkout, no live credentials)
Exit 0:
- npm run test:torque-sales-guidance
- npm run test:torque-conversation-window
- npm run test:torque-academy-advanced
- npm run test:torque-academy-contract
- npm run test:torque-search-abuse (synthetic)
- npm run test:torque-inference
- npm run test:torque-eval (unchanged starter placeholder baseline 0/8, synthetic 8/8, promotion blocked)
- npm run typecheck
- eslint --max-warnings=0 on all four changed JS/TS files
- NEXT_TELEMETRY_DISABLED=1 env -u NODE_ENV npm run build (Next 16.3.8; nonblocking Browserslist warning)
- Local Next dev HTTP on 127.0.0.1:43207 with representative demo, standalone flag, skip CRM migrations, no credentials: new discovery suite 15/15, previous customer-understanding 11, journey 15, objections 17 plus regressions, guidance, conversation, inference HTTP all pass. The inherited inference script prints “built local HTTP”; server was dev, not deployed.
- 14 Academy scenarios, 42 replies, 0 declared-language mismatches (02E 4; 02F 2), 0 human reviewed; no production qualification. Actual capture packets in TORQUE_ADVANCED_ACADEMY_02G_REPLAY_SYNTHETIC.jsonl; tested source-tree-05e7cda6ab7860a31c60af291f70fc6b04da88bb contains code/tests before adding receipts. Previous captures remain unchanged. git diff --check.

## Engineering observations and boundaries
Mixed use (tools/kids) now gets cargo/seat question, explicit budget retained. Six-seat plus budget now acknowledges both (body question can still repeat until answered). Exact used SUV question asks for VIN/listing rather than substitutes. Spanish dog/English AWD/Spanish correction scenario maintains cap and responds in requested language for this narrow path; repeats cargo question if no measurement given. Spanish pricing/refusal remain localized; generic Spanish inventory fallback still English. New test covers pet dimensions, Spanish identity, explicit identifier, refusal, Garage Battle and fresh search. This does not verify actual cargo dimensions, model comparison accuracy, general Spanish fluency, real inventory or real provider. A prior pet mention can still be stale in ambiguous code-switch context; no claim of comprehensive intent coverage. Scripted inputs and response language labels are not coach evaluations or learned behavior.
No database, tenant, provider, production, billing, deployment, merge, paid model calls or Windows/PostgreSQL tests. Existing production NO-GO unchanged.

## Founder test rehearsal
Use only the isolated local standalone demo with demo inventory and no credentials. From the feature checkout, set NORAUTO_INVENTORY_MODE=demo, NORAUTO_TORQUE_STANDALONE_DEMO=1, NORAUTO_SKIP_CRM_MIGRATIONS=1; run npm run dev -- --port 43207. Existing app navigation to Ask Torque, or use the HTTP script with NORAUTO_TORQUE_TEST_HTTP_URL=http://127.0.0.1:43207. No public preview or production traffic authorized by this receipt.
Suggested human role-play:
1. “I'm just looking. I like trucks and SUVs.” Then “I carry tools on weekdays and two kids on weekends. My absolute max is $28,000.” Then “Actually, I don't need a truck. Find me an SUV under $25,000.”
2. “Does this SUV have adaptive cruise control?” (Should ask for the exact identifier, not certify equipment.)
3. “Busco una SUV para mis dos perros grandes y mi presupuesto máximo es de $25,000.” Switch to English AWD/4WD education, then return to Spanish and drop AWD.
4. “No thanks.” Then “What's next?” (No pressure or new suggestions.)
Coach: note the exact response, whether it answered directly, preserved the customer's requirements, sounded natural, and avoided unsupported promises. Do not put real customer data or credentials in the rehearsal. Record corrections and retest separately; do not mark synthetic Academy responses as approved lessons.
Next: human rehearsal and iterative correction; exact cross-brand/general product education remains weak, and real provider/tenant/knowledge qualification is still pending.
