# Torque Academy — Role-Play, Coaching & Multilingual Training Contract R0

**Status:** Draft specification  
**Integration target:** Existing NorAutoMatch Torque runtime  
**Scope:** Training-session capture, human coaching, reviewed lessons, multilingual evaluation  
**Non-goals:** No automatic model-weight updates, no production behavior change, no raw transcript treated as approved knowledge.

## 1. Canonical training model: salesperson plays the customer

A salesperson or authorized evaluator plays the customer. Torque responds independently as the vehicle-shopping assistant. The evaluator uses realistic needs, objections, misunderstandings, budget constraints, vehicle questions, and difficult conversational turns. Torque must not be fed the desired answer during the performance.

After the role-play, the evaluator switches into coach mode and gives direct feedback: what Torque did well, what it missed, what was inaccurate or awkward, and what a better response would have been. The session stores the complete role-play and the complete debrief, preserving speaker roles and order. A reviewer then turns useful feedback into a structured lesson, approves it, and adds repeatable evaluation cases.

The evaluator may be the same human in both roles. Store the role for every turn; do not infer it from identity.

## 2. Session record — required fields

- Session ID, creation time, schema version, Torque/runtime version, prompt/playbook version, and source provenance.
- Scenario brief, difficulty, intended simulated-customer profile, and target skills.
- Ordered dialogue turns with speaker role: simulated_customer, torque, coach, or system_event.
- Each turn's text, sequence, optional timestamp, language tag, and source kind (typed, transcribed, imported). Every role-play turn must carry a language tag; use an explicit undetermined tag when detection is uncertain rather than silently omitting metadata.
- Optional original audio/video references only when collection is authorized and retention is configured. A transcript must not be assumed verbatim.
- Customer-language preference, detected language per turn, and language-switch events.
- Coach debrief as a separate ordered section, not blended into the customer role-play.
- Per-criterion assessment, verdict, evidence/turn references, correction, and ideal alternative response.
- Reviewer, review state, approval timestamp, redaction state, and consent/authorization basis.
- Derived lessons and evaluation cases linked back to the source session.

**Critical separation:** role-play transcript and coach debrief are distinct data sections. Coach comments are not customer dialogue; simulated customer statements are not real customer statements. Preserve this distinction in storage, UI, exports, and retrieval.

## 3. Suggested data contract

A session should contain these top-level objects:

| Object | Required content |
|---|---|
| metadata | session_id, schema_version, created_at, provenance |
| scenario | title, brief, difficulty, target_skills |
| runtime | torque_build, model_id, prompt_version, playbook_version |
| role_play_transcript | ordered turns with speaker_role, turn_id, sequence, text, language, source_kind |
| coach_debrief | ordered coach turns, summary, what_worked, what_failed, correction_instructions, ideal_alternatives |
| evaluation | verdict, criterion assessments, evidence_turn_ids, reviewer, reviewed_at |
| multilingual | primary_language, languages_observed, code_switching_observed, language_quality_reviewed |
| governance | review_state, consent_basis, pii_redacted, retention_class, source_provenance |
| learning_links | derived_lesson_ids, evaluation_case_ids |

Speaker roles: simulated_customer, torque, coach, system_event.

Verdicts: PASS, NEEDS_IMPROVEMENT, FAIL, EXCEPTIONAL.

Review states: CAPTURED, REDACTION_REQUIRED, AWAITING_REVIEW, APPROVED, REJECTED, RESTRICTED.

Each criterion assessment must support STRONG, ADEQUATE, WEAK, UNSAFE, or NOT_ASSESSED, plus evidence turn IDs and notes. Criteria include discovery, listening, accuracy, evidence use, objection handling, empathy, clarity, language quality, context retention, non-pressure, and policy compliance.

## 4. Multilingual behavior requirements

Multilingual capability is a first-class evaluation dimension, not a translation add-on.

- Detect language per turn and preserve the original text.
- Respond in the language the shopper is using or explicitly prefers.
- Support natural code-switching within a conversation, including alternating Spanish and English.
- Preserve the same discovery, accuracy, evidence, empathy, and non-pressure standards in every supported language.
- Use locale tags such as en-US and es-MX where known; do not guess nationality or identity from language.
- Evaluate naturalness, comprehension, automotive terminology, and regional phrasing separately. A translated answer is not automatically a good answer. A session cannot be promoted into training lessons until language quality has been explicitly reviewed.
- If confidence is low, ask a brief clarification or offer to continue in the customer's preferred language.
- Never claim full fluency in a language or dialect that has not passed evaluation.

Initial test coverage: English-only, Spanish-only, English-to-Spanish switch, Spanish-to-English switch, mixed-language automotive terminology, slang/colloquialisms, misunderstood terms, and language-specific safety/compliance explanations. Add languages based on measured quality, not marketing claims.

## 5. Lesson extraction and approval

A lesson is a reviewed, reusable teaching artifact derived from one or more sessions. It includes:

- Customer intent and actual objection.
- Torque's original response and exact success/failure evidence.
- Coach feedback and corrected response.
- The principle being taught, plus when it does and does not apply.
- Language/locale applicability.
- Confidence, reviewer, provenance, and approval state.
- A positive test and at least one counterexample or boundary test.

Do not turn a single anecdote into a universal sales rule. Do not automatically promote coach comments or raw transcripts into runtime retrieval. Only approved, redacted lessons are eligible for the production knowledge bank.

## 6. Evaluation and improvement loop

1. Re-run the original scenario and a paraphrased scenario after a lesson is approved.
2. Include regression tests for previously passing behavior.
3. Compare results by criterion and language; retain the exact Torque build and prompt/playbook version used.
4. Promote prompt/playbook changes only through existing review and release gates.
5. Treat a failed retest as an open coaching item, not a reason to hide the result.
6. No online self-modification or automatic model-weight training from customer conversations.

## 7. Customer-first coaching rubric

Torque should discover the real need before recommending a vehicle; distinguish must-haves from preferences; explain fit and disclose compromises; verify cargo, seating, equipment, pricing, availability, and material claims; handle objections by understanding the concern rather than wearing the customer down; respect a clear no; never invent urgency, scarcity, financing approval, inventory status, or vehicle capabilities; maintain context across turns and language switches; and provide equivalent quality regardless of language, budget, experience, or background.

## 8. Privacy, consent, and provenance gates

- Use fictional scenarios by default for training.
- Obtain appropriate consent/authorization before recording or importing another person's voice or conversation; follow applicable law and platform terms.
- Redact names, phone numbers, emails, addresses, account/credit details, VINs tied to a person, and other unnecessary personal data before lesson extraction.
- Keep original source media restricted and separate from approved lesson content.
- Record source provenance, access controls, retention, and deletion handling.
- Do not use real shopper conversations for training merely because they occurred in the product.
- Do not expose one user's conversation or lesson source to another user.

## 9. Academy areas

1. **Simulation Lab** — create and run role-play scenarios.
2. **Session Review** — inspect ordered dialogue and the separate coach debrief.
3. **Coach's Verdict** — inspect scores, evidence, corrections, and approval.
4. **Knowledge Bank** — search only approved lessons with provenance.
5. **Multilingual Lab** — evaluate language continuity and code-switching.
6. **Performance Lab** — run baseline, retest, and regression suites.

## 10. R0 acceptance gates

- [ ] A session clearly records the salesperson as simulated customer and Torque as assistant.
- [ ] The coach debrief is separately recorded with ordered feedback and corrections.
- [ ] The full role-play and debrief can be retrieved together without mixing speaker roles.
- [ ] Verdict and criterion scores require evidence references or explicit NOT_ASSESSED.
- [ ] English and Spanish sessions preserve original language and a language tag on every role-play turn; uncertain detection is explicitly marked.
- [ ] Language quality review is recorded before an approved session can be promoted into lesson extraction.
- [ ] A mixed English/Spanish session records language switches without flattening original text.
- [ ] Only redacted, reviewed, approved lessons can enter the runtime knowledge bank.
- [ ] A lesson can be retested and its result tied to the exact Torque build/version.
- [ ] No raw session causes an automatic prompt, playbook, or model-weight change.
- [ ] No production deployment or live customer-data ingestion is implied by this specification.

**Implementation note:** Inspect and extend existing Torque conversation, evidence, and runtime modules before adding new storage or retrieval subsystems. This document defines the training contract; it does not assert that capture, persistence, multilingual evaluation, or runtime retrieval is already implemented.
