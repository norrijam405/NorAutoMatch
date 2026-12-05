# Torque Academy Storage & Authorization Plan R0

**Status:** Design only — not an applied database change  
**Parent:** Torque Academy role-play / coaching / multilingual contract R0  
**Target:** Existing NorAutoMatch Supabase project and membership model

## 1. Existing architecture to reuse

Repository inspection found:

- Supabase SSR client in `src/lib/supabase/server.ts`.
- Server-side identity and app-role checks in `src/lib/supabase/authz.ts`.
- `public.app_memberships` already carries NorAutoMatch roles: member, operator, admin, founder.
- Existing conversation evidence storage is separate (`crm_conversation_events` and its response-preparation store). It represents CRM/customer conversation events and must not be repurposed as the Academy training-session store.

Torque Academy should use the existing NorAutoMatch membership boundary and Supabase RLS. Do not create a second identity system, a new workspace abstraction, or a duplicate conversation event pipeline.

## 2. Supabase environment verification

The intended project is now confirmed by the owner as the project named **NorAutoMatch**, ref `peyrnfeytjgsuxqxloxt`, under the connected Supabase account link `IgniSHit`. Its current status is **INACTIVE**.

The repository's existing schema receipt instead names project ref `xiqfmaibhhtffrxibiov` as the project where the September 2026 schema was applied. That older ref does not appear in any currently linked Supabase account, and read-only access checks could not resolve it.

This leaves two distinct tasks before database work:

1. Review the Supabase dashboard's restore/pricing terms for `peyrnfeytjgsuxqxloxt`. The available project-creation cost estimator does not estimate restoration, so no reliable restore price has been established here.
2. After the project is restored with explicit owner approval, inspect its migration history and schema read-only. Reconcile the older receipt ref before applying any DDL.

No restore, project creation, database write, or migration has been attempted. Do not use the active IgniAqua project for NorAutoMatch.

## 3. Proposed data objects

| Table | Purpose | Mutability |
|---|---|---|
| `torque_academy_sessions` | Full role-play transcript, separate coach debrief, runtime version, review/governance metadata | Draft/edit until review; reviewed record is versioned |
| `torque_academy_lessons` | Curated coaching principle with source session/turn evidence and scope boundaries | Draft/review; approved lesson versions immutable |
| `torque_academy_evaluation_cases` | Repeatable scenario prompt, language, expected/prohibited behavior, pass criteria | Versioned |
| `torque_academy_evaluation_runs` | Append-only result for a case against a specific Torque build/prompt/playbook | Append-only |

Use UUID primary keys, `created_by`, `created_at`, `updated_at`, explicit schema/version fields, and JSONB payloads validated by the TypeScript Zod contracts. Keep indexed columns for review state, language, created time, source session IDs, and case/version identity; do not build a general-purpose vector database as part of R0.

## 4. Authorization model

Use `public.app_memberships` as the role source of truth. Do not authorize from user-editable profile metadata or JWT user_metadata.

- **member:** no Academy table access.
- **operator:** create and read training sessions; edit only their own pre-review sessions; submit sessions for review; read approved lessons and evaluation results.
- **admin:** operator capabilities plus review/approval, lesson and case management.
- **founder:** admin capabilities plus governance and retention oversight.

RLS policies should require an active membership for `app_id = 'norautomatch'` and the permitted role. A role check alone is insufficient; the active app membership must be verified for each row access.

For sessions:
- SELECT: active operator/admin/founder membership.
- INSERT: active operator/admin/founder membership and `created_by = auth.uid()`.
- UPDATE: creator may edit only pre-approval states; admin/founder may perform review transitions.
- DELETE: do not grant routine client-side delete. Use a reviewed retention/deletion workflow.

For lessons and evaluation cases:
- SELECT: active operator/admin/founder membership.
- INSERT/UPDATE: admin/founder only.
- Approved lesson versions and evaluation runs should be immutable from the application path.

For evaluation runs:
- INSERT: admin/founder or a server-authorized evaluation runner with a narrowly scoped permission path.
- SELECT: active operator/admin/founder membership.
- No UPDATE/DELETE from ordinary application roles.

RLS UPDATE policies must include both USING and WITH CHECK. UPDATE also requires an applicable SELECT policy. No SECURITY DEFINER helper should be introduced merely to bypass RLS.

## 5. Data lifecycle and trust boundaries

1. Capture into `CAPTURED`; no retrieval eligibility.
2. Redact unnecessary personal information and mark `REDACTION_REQUIRED` until reviewed.
3. Submit to `AWAITING_REVIEW`.
4. Admin/founder reviews role separation, consent basis, provenance, redaction, feedback, and evaluation evidence.
5. Approved session remains a restricted source record. It is not automatically inserted into runtime context.
6. A separate lesson is drafted with exact source session and turn references.
7. Admin/founder approves the lesson only when its source sessions are eligible, cited turns exist, applicability boundaries are explicit, and at least one retest case is linked.
8. Evaluation runs append results tied to exact Torque, prompt, and playbook versions.
9. Only approved lessons are eligible for the runtime retrieval layer; runtime retrieval must return provenance and respect language/applicability scope.

Original audio/video should not be stored in the initial release. If later required, use private storage with explicit consent, retention, access, and deletion rules. Do not place source media in a public bucket.

## 6. Implementation sequence

- [x] Confirm the intended project identity: `peyrnfeytjgsuxqxloxt` (currently inactive).
- [ ] Review restore terms/cost and obtain explicit owner approval before restoration.
- [ ] Restore the intended project only after approval; verify its status.
- [ ] Inspect live migration history/schema and reconcile the old receipt ref.
- [ ] Produce a Supabase migration using the repository's established migration workflow; do not hand-invent a migration filename.
- [ ] Add RLS policies and grants for the role matrix above.
- [ ] Run Supabase security advisors and inspect the resulting policies.
- [ ] Add database types and a server-only repository adapter using the authenticated Supabase SSR client.
- [ ] Add integration tests for member denial, operator capture, creator-only draft edits, admin/founder approval, cross-user denial, and immutable evaluation runs.
- [ ] Keep runtime lesson retrieval disabled until approval, RLS, and provenance tests pass.

## 7. Explicit non-goals

- No database mutation is authorized by this design document.
- No service-role key in browser code.
- No customer conversations silently enrolled into training.
- No public Academy endpoints.
- No raw transcript automatically becomes a lesson.
- No online model self-modification.
- No production route, UI, or runtime retrieval wiring in this phase.

**Decision principle:** reuse existing NorAutoMatch identity, Supabase SSR, and conversation infrastructure where appropriate; keep Academy records separate because simulated customer dialogue, coach feedback, and CRM customer events have different meaning and access requirements.
