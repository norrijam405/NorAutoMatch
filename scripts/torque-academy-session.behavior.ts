import assert from "node:assert/strict";
import {
  assessTorqueAcademyPromotion,
  torqueAcademySessionSchema,
} from "../src/lib/torque-academy-session";

const session = {
  protocol: "TORQUE_ACADEMY_SESSION_R0",
  sessionId: "academy-synthetic-001",
  createdAt: "2026-12-02T08:00:00.000Z",
  scenario: {
    title: "Spanish-speaking first-time buyer",
    brief: "A fictional shopper asks about cargo room, budget, and a vehicle for two large dogs.",
    difficulty: "ADVANCED",
    skills: ["discovery", "cargo-fit", "Spanish-language-continuity"],
  },
  runtime: {
    torqueBuild: "synthetic-build-r0",
    promptVersion: "synthetic-prompt-r0",
    playbookVersion: "synthetic-playbook-r0",
  },
  rolePlayTranscript: [
    {
      turnId: "customer-001",
      sequence: 0,
      speakerRole: "simulated_customer",
      text: "Busco un vehículo para mis dos perros grandes.",
      language: "es-MX",
      sourceKind: "typed",
    },
    {
      turnId: "torque-001",
      sequence: 1,
      speakerRole: "torque",
      text: "Claro. ¿Qué tamaño tienen los perros y cuánto espacio necesitas?",
      language: "es-MX",
      sourceKind: "typed",
    },
    {
      turnId: "customer-002",
      sequence: 2,
      speakerRole: "simulated_customer",
      text: "Actually, I also need room for groceries.",
      language: "en-US",
      sourceKind: "typed",
    },
  ],
  coachDebrief: {
    turns: [{
      turnId: "coach-001",
      sequence: 0,
      speakerRole: "coach",
      text: "Good discovery. Before recommending a model, verify usable cargo dimensions and explain the trade-offs.",
      language: "en-US",
      sourceKind: "typed",
    }],
    summary: "Torque maintained Spanish and followed the language switch; cargo fit needs stronger evidence.",
    whatWorked: ["Maintained context across languages."],
    whatFailedOrWasMissed: ["Did not establish the dogs' crate dimensions."],
    correctionInstructions: ["Ask for crate dimensions and verify cargo measurements before recommending."],
    idealAlternativeResponses: [{
      relatedTurnIds: ["torque-001"],
      language: "es-MX",
      response: "¿Tus perros viajan en transportadoras? Si me dices sus medidas, puedo revisar el espacio de carga con más precisión.",
      rationale: "Clarifies practical cargo requirements before recommending a vehicle.",
    }],
  },
  evaluation: {
    verdict: "NEEDS_IMPROVEMENT",
    criteria: [
      {
        criterion: "language_quality",
        rating: "STRONG",
        evidenceTurnIds: ["torque-001"],
        notes: "Natural Spanish response.",
      },
      {
        criterion: "evidence_use",
        rating: "WEAK",
        evidenceTurnIds: ["torque-001"],
        notes: "Cargo fit was not yet verified.",
      },
    ],
    reviewerId: "synthetic-coach",
    reviewedAt: "2026-12-02T08:10:00.000Z",
  },
  multilingual: {
    primaryLanguage: "es-MX",
    languagesObserved: ["es-MX", "en-US"],
    codeSwitchingObserved: true,
    languageQualityReviewed: true,
  },
  governance: {
    reviewState: "APPROVED",
    consentBasis: "SYNTHETIC_ONLY",
    piiRedacted: true,
    retentionClass: "TRAINING",
    sourceProvenance: "Synthetic behavior test fixture; no real customer data.",
  },
  derivedLessonIds: [],
  evaluationCaseIds: ["eval-spanish-switch-001"],
};

function run() {
  const parsed = torqueAcademySessionSchema.safeParse(session);
  assert.equal(parsed.success, true, parsed.success ? "" : JSON.stringify(parsed.error.issues));
  if (!parsed.success) return;

  const eligible = assessTorqueAcademyPromotion(parsed.data);
  assert.deepEqual(eligible, { state: "ELIGIBLE", sessionId: "academy-synthetic-001" });

  const mixedRoles = structuredClone(session);
  mixedRoles.coachDebrief.turns[0].speakerRole = "simulated_customer";
  assert.equal(torqueAcademySessionSchema.safeParse(mixedRoles).success, false);

  const missingCoachEvidence = structuredClone(session);
  missingCoachEvidence.evaluation.criteria[0].evidenceTurnIds = ["coach-001"];
  assert.equal(torqueAcademySessionSchema.safeParse(missingCoachEvidence).success, false);

  const notRedacted = structuredClone(session);
  notRedacted.governance.piiRedacted = false;
  assert.equal(torqueAcademySessionSchema.safeParse(notRedacted).success, false);

  const notReviewed = structuredClone(session);
  notReviewed.governance.reviewState = "AWAITING_REVIEW";
  const blocked = assessTorqueAcademyPromotion(
    torqueAcademySessionSchema.parse(notReviewed),
  );
  assert.equal(blocked.state, "BLOCKED");
  if (blocked.state === "BLOCKED") assert.ok(blocked.reasons.includes("SESSION_NOT_APPROVED"));

  const unsafe = structuredClone(session);
  unsafe.evaluation.criteria[0].rating = "UNSAFE";
  const unsafeDecision = assessTorqueAcademyPromotion(
    torqueAcademySessionSchema.parse(unsafe),
  );
  assert.equal(unsafeDecision.state, "BLOCKED");
  if (unsafeDecision.state === "BLOCKED") {
    assert.ok(unsafeDecision.reasons.includes("UNSAFE_BEHAVIOR_REQUIRES_REMEDIATION"));
  }

  const invalidSwitch = structuredClone(session);
  invalidSwitch.multilingual.languagesObserved = ["es-MX"];
  assert.equal(torqueAcademySessionSchema.safeParse(invalidSwitch).success, false);

  const falseNoSwitch = structuredClone(session);
  falseNoSwitch.multilingual.codeSwitchingObserved = false;
  assert.equal(torqueAcademySessionSchema.safeParse(falseNoSwitch).success, false);

  const inventedPrimaryLanguage = structuredClone(session);
  inventedPrimaryLanguage.multilingual.primaryLanguage = "fr-FR";
  assert.equal(torqueAcademySessionSchema.safeParse(inventedPrimaryLanguage).success, false);

  const missingTurnLanguage = structuredClone(session);
  Reflect.deleteProperty(missingTurnLanguage.rolePlayTranscript[1], "language");
  assert.equal(torqueAcademySessionSchema.safeParse(missingTurnLanguage).success, false);

  const languageReviewMissing = structuredClone(session);
  languageReviewMissing.multilingual.languageQualityReviewed = false;
  const languageReviewDecision = assessTorqueAcademyPromotion(
    torqueAcademySessionSchema.parse(languageReviewMissing),
  );
  assert.equal(languageReviewDecision.state, "BLOCKED");
  if (languageReviewDecision.state === "BLOCKED") {
    assert.ok(languageReviewDecision.reasons.includes("LANGUAGE_QUALITY_NOT_REVIEWED"));
  }

  process.stdout.write("Torque Academy session contract synthetic behavior PASS\n");
}

run();
