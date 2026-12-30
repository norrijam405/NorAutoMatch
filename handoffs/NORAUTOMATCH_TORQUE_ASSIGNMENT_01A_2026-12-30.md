# Torque Assignment 01A — PostgreSQL public admission
Date: 2026-12-30. Review checkpoint only; **not a release**.

## Repository and scope
- Repository: norrijam405/NorAutoMatch.
- Parent: `4aa6b348125d0876bf9c8605a9038203253ba53a` (feature/torque-academy-roleplay-multilingual-r0-2026-11-28, draft PR #86).
- Isolated branch: `feature/torque-intelligence-rebuild-r1`.
- Remote main inspected at `71bdb2640fa2e30b8cd34d32a7cbdcf62f9966fe`. Remote Torque branch inventory and recent PRs (#86 → #85 → #80) inspected; the intended rebuild branch was absent at inspection. No previously lost Studio commits are reconstructed or assumed equivalent.
- New code is scoped to public-request abuse protection and tests. Existing deterministic Torque matching, dealer truth, research gates, CRM intake, Academy and UI remain unchanged. No model provider, Google Search, Redis, new runtime dependency, hosted data operation, deployment or merge.

## Implementation and file manifest
- `src/lib/torque-search-abuse.ts`: server-side admission factory; fixed window **20 per 300 seconds**, independent bucket `public-torque-search`; existing HMAC current/previous rotation and PostgreSQL counter; IP validation, IPv6 normalization, IPv4-mapped IPv6 normalization; reject missing/malformed trusted subject, missing config, changed database identity, counter errors, and malformed count/reset. No raw addresses, secrets, query bodies or database errors in denial payloads.
- `src/app/api/torque/search/route.ts`: call guard before body reads, auth, catalog or EPA research; status 429 with Retry-After and rate-limit headers, 503 on unavailable protection, existing private/no-store and nosniff headers; successful protocol and existing validation details unchanged for admitted requests.
- `src/lib/public-abuse-control.ts`: optional capacity for existing local memory implementation (default unchanged for lead intake); Torque uses 4096 entries, prunes expired counters when capacity is reached, never evicts active counters. Only explicit development/test may use memory; missing dev header shares a local bucket. **Production builds including standalone demo are intentionally fail-closed unless PostgreSQL and trusted ingress are configured.** This is a compatibility decision, not an unnoticed regression.
- `src/lib/crm-postgres-adapter.ts`: optional timeout settings for existing pool factory; Torque only uses 3s statement / 5s client query timeout, existing connection timeout 5s; callers without options unchanged.
- `scripts/torque-search-abuse.behavior.ts`, `scripts/torque-search-abuse-postgres.integration.ts`, `scripts/torque-search-abuse-http.behavior.mjs`: synthetic and real local-provider tests. The HTTP harness only permits direct loopback testing; never use it against hosted services.
- `tsconfig.torque-search-abuse.json`, `package.json`, `.gitignore`: compile/run local tests, ignore new generated output.
- `.env.example`: document the existing runtime variables and proxy obligations.
- This handoff records the evidence and remaining gates.

## Verification evidence
Executed in an isolated Linux workspace, Node v24.24.0, npm 11.21.3, actual dependency install from the repository lockfile. No Windows tests were executed.
- `npm ci --no-audit --no-fund`: exit 0, 517 packages installed. No new dependencies or lockfile changes.
- `npm run test:torque-search-abuse`: exit 0, synthetic config/subject failures, 25 parallel requests (20 admitted), 429/reset, independent lead bucket and subjects, HMAC rollover, canonical IPv6, privacy, store error and memory capacity checks; existing `PASS_PUBLIC_ABUSE_CONTROL_WITH_HMAC_ROLLOVER_CONTINUITY`.
- `npm run test:torque-search-abuse-postgres`: exit 0 on actual PostgreSQL 17.12. Disposable test DB `norautomatch_torque_test` bound to 127.0.0.1; temporary npm-extracted binary outside the repository, no hosted infrastructure or new app dependency. Existing v6 SQL applied to a random isolated schema; test uses independent actual pools. 30 simultaneous requests: 20 admitted/10 denied, persisted counter exactly 30; hashed subject, independent lead and network buckets, rotation, reset, outage. Also held a real exclusive table lock, observed 503 within the bounded timeout, then admission recovered after rollback. Schema removal and server shutdown confirmed.
- Built production standalone server, clean local-only environment, sample inventory and external research disabled; `node scripts/torque-search-abuse-http.behavior.mjs unconfigured`: exit 0, HTTP 503 even for malformed JSON, no-store; `... configured`: exit 0, actual PostgreSQL-backed 200 with existing `NORAUTO_TORQUE_SEARCH_V1` response fields, 400 unknown dealership/malformed JSON, 413 >8 KiB, 429/Retry-After at request 21, independent subject succeeds, missing header 503. No live inventory, customer data, provider or hosted database contacted. Direct synthetic headers are not evidence of deployed proxy security.
- `npm run test:torque-academy-contract`: exit 0, all three synthetic suites reported PASS.
- `npx tsc -p tsconfig.torque-trained-runtime-bridge.json` plus four scripts: trained-runtime-bridge, evidence-and-corrections, knowledge-scout, explicit-link-outage, exit 0; synthetic tests.
- `npm run typecheck`: exit 0 after correction of initial test-only env type error.
- `env -u NODE_ENV NEXT_TELEMETRY_DISABLED=1 npm run build`: exit 0, Next 16.3.8 compiled successfully, TypeScript succeeded, 32/32 static generation tasks.
- Focused ESLint on all 7 changed/new source and test JS/TS files: exit 0.
- Full repo lint: exit 1. Initial run included generated test artifacts (67 errors/21 warnings); excluding generated `.tmp-*/**` gives 28 errors/21 warnings. Independent detached parent checkout clean-source lint: same 28 errors/21 warnings, all in untouched sources.
- `npx tsc -p tsconfig.torque-inventory-r0.json && node .tmp-torque-inventory-r0/scripts/torque-inventory-r0.behavior.js`: exit 1, assertion expected /sample vehicles/i but received "Nothing in the SAMPLE data confirms that fit. Those examples aren't the dealership's inventory." Exact same failure independently reproduced on detached parent 4aa6b34. Not remediated in this scope.
- `git diff --check`: pass. No new workflow or CI dispatch; no GitHub CI pass asserted. Known historical npm advisories not remediated or freshly audited; no production readiness assertion.
- All generated test folders are left outside the staged change set. The founder's Windows checkout was not accessed or modified.

## Repeat safely
Run `npm ci`, `npm run test:torque-search-abuse`, `npm run test:torque-academy-contract`, `npm run typecheck`, `npm run build`.
For the PostgreSQL test, manually prepare a **disposable local** DB named `norautomatch_torque_test` on 127.0.0.1, set `NORAUTO_TORQUE_TEST_DATABASE_URL` to its authorized local connection string (not the actual CRM URL), run `npm run test:torque-search-abuse-postgres`. The integration test refuses other hosts/names and creates/drops only its random schema. It reads the existing v6 migration. No production endpoint should be used. Do not expose the database to the network.
For HTTP, launch a locally built standalone server on 127.0.0.1:43187 with demo inventory + standalone + skip-crm-migrations flags and no verified preview research. Run the `unconfigured` test first. For the `configured` run, use only the disposable DB, apply v6 SQL to its public schema, set existing abuse config with a synthetic test-only HMAC and x-real-ip. Restart local server and run the configured harness. Stop local services. No hosted env/config is implied.

## Remaining release blockers and follow-up
1. Verify deployed ingress strips client-controlled versions of the trusted header and supplies canonical client IP; header selection/activation alone does not prove trust. Verify hosted CRM DB identity and v6 schema, account privilege and v8 cleanup cadence without unauthorized changes. Maintain previous HMAC for at least the longest existing lead/Torque window during planned rotation. Production standalone without config will now return 503.
2. Rate limits are per network subject, not identity, workspace or spend admission. Shared NATs share limits; distributed sources can consume database resources; a fixed window can allow a burst across the boundary. Verify DB resource sizing, synchronized clocks, retention and ingress limits. No budget or provider permission implied.
3. Existing lint errors, inventory test assertion, dependency vulnerabilities, v13 startup parity, inactive/mismatched Supabase evidence and tenant isolation remain separate gates.
4. Assignment 01B next: provider-neutral **disabled** adapter seam with immutable deterministic inventory evidence and versioned evaluation; later atomic per-session/workspace reservations and one-use execution admission, expiration/reconciliation, real IgniAqua Cost Layer 2.0 and Darwin V2 qualification integration. No real-model/customer-facing activation without separate authorization.
