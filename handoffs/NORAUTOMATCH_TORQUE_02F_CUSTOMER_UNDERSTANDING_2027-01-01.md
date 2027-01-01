# Torque 02F — Customer understanding and correction
Base: c0429f47f303a39e49a56713ccbe86b60568caf7 (02E). Target: feature/torque-intelligence-rebuild-r1. Date: 2027-01-01.

## Implemented
- New bounded requirement-language helpers distinguish withdrawals from affirmative body styles and pure AWD/4WD education from shopping. Multiple incompatible body mentions no longer pick a body type by regex precedence. An explicit correction preserves unrelated requirements.
- Numeric or spelled-out seat counts, third-row / 3rd-row equipment, adaptive cruise control, directly attached optional feature language, and withdrawn equipment. Matcher recognizes affirmative VIN-linked aliases; excludes negative/optional/preparation labels for third row and adaptive cruise. No trim inference or physical certification.
- Limited Spanish US-market dollar-budget patterns (explicit maximum or total, not monthly), drivetrain withdrawal, compound and additional clear refusal variants; localized deterministic Spanish refusal and final-price education. Actual response-language metadata follows these localized branches; other fallback replies remain English.
- General AWD/4WD education handles direct questions without inventing a vehicle or modifying retained requirements; Garage Battle and actual search paths retained. Mixed truck/SUV browsing receives a practical-use question without inventory pitches.

## Verification (isolated Linux checkout, no credentials)
All exit 0:
- npm run test:torque-conversation-window (including new explicit correction and fixture evidence cases)
- npm run test:torque-sales-guidance
- npm run test:torque-academy-advanced
- npm run test:torque-academy-contract
- npm run test:torque-search-abuse (synthetic)
- npm run test:torque-inference
- npm run test:torque-eval (unchanged starter placeholder baseline 0/8; synthetic 8/8, promotion blocked)
- npm run typecheck
- eslint --max-warnings=0 on all ten changed JS/TS files
- NEXT_TELEMETRY_DISABLED=1 env -u NODE_ENV npm run build (Next 16.3.8; nonblocking Browserslist data-age warning)
- Actual local Next dev HTTP, representative inventory/standalone demo, no CRM migrations, loopback :43206, no credentials. node scripts/torque-customer-understanding-http.behavior.mjs (11 new cases); existing sales journey, objections, guidance, conversation and inference HTTP scripts (last script's printed “built local HTTP” label is inherited; actual server was dev).
- Replay 14 advanced Academy cases, 42 responses, 2 declared-language mismatches (was 4 in 02E). 0 human-reviewed. Explicit Spanish refusal still stops with no recommendations/handoff. Repeated new HTTP suite and capture after staging source/tests, source-tree-5ad9c4e3c6ae6ca4fec0488050b68f833505f002. Actual reply/rubric packets archived in TORQUE_ADVANCED_ACADEMY_02F_REPLAY_SYNTHETIC.jsonl; prior baseline preserved.
- git diff --check.

## Improvement evidence / residual gaps
Academy foundation: mixed browsing no longer locks in truck; revised turn returns SUV and $25,000 cap. Six-passenger request now captured, but repeated clarifying question and insufficient practical cargo discovery remain. Product: hyphenated third-row request now identifies missing feature evidence instead of counting exact; adaptive-cruise requirement captured. Near demo matches are explicitly not confirmed. Bilingual practice: $25,000 cap retained, direct drivetrain answer in English without mutating saved requirements, Spanish withdrawal handled, but both Spanish shopping turns still answered in English. Bilingual retest: Spanish price/refusal both localized; English payment turn retained. These are engineering observations, NOT human grades or language fluency evidence. Exact-vehicle question without exact identity still needs better clarification; no live model, dealer source or language qualification.
Rules handle limited explicit phrasing, not arbitrary multilingual intent. Some mixed or conflicting requirements remain ambiguous. No tenant, CRM, provider, production configuration, database, billing, deployment, merge or paid calls. No Windows/PostgreSQL tests in this slice. Existing production NO-GO unchanged. Next: 02G clarify product identity and practical lifestyle fit without inventing measurements; targeted Spanish shopping clarification and language switching, repeat same and held-out Academy paths. Reviewers remain necessary before lesson approval or promotion.
