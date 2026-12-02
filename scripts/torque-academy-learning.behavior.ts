import assert from "node:assert/strict";
import { torqueAcademySessionSchema } from "../src/lib/torque-academy-session";
import {
  assessTorqueAcademyLesson,
  torqueAcademyEvaluationCaseSchema,
  torqueAcademyLessonSchema,
} from "../src/lib/torque-academy-learning";

const source = torqueAcademySessionSchema.parse({
  protocol: "TORQUE_ACADEMY_SESSION_R0",
  sessionId: "source-session-01",
  createdAt: "2026-12-02T08:00:00.000Z",
  scenario: {
    title: "Spanish cargo-fit role-play",
    brief: "Fictional shopper asks about cargo room for two large dogs.",
    difficulty: "ADVANCED",
    skills: ["discovery", "cargo-fit", "Spanish"],
  },
  runtime: { torqueBuild: "synthetic-r0" },
  rolePlayTranscript: [
    { turnId: "customer-01", sequence: 0, speakerRole: "simulated_customer", text: "Necesito espacio para dos perros grandes.", language: "es-MX", sourceKind: "typed" },
    { turnId: "torque-01", sequence: 1, speakerRole: "torque", text: "¿Viajan en transportadoras? ¿Qué medidas tienen?", language: "es-MX", sourceKind: "typed" },
  ],
  coachDebrief: {
    turns: [{ turnId: "coach-01", sequence: 0, speakerRole: "coach", text: "Good discovery. Verify cargo measurements before claiming fit.", language: "en-US", sourceKind: "typed" }],
    summary: "Strong discovery; cargo claims require source evidence.",
    whatWorked: ["Asked for crate dimensions."],
    whatFailedOrWasMissed: [],
    correctionInstructions: ["Verify usable cargo dimensions."],
    idealAlternativeResponses: [{
      relatedTurnIds: ["torque-01"],
      language: "es-MX",
      response: "¿Me compartes las medidas de las transportadoras?",
      rationale: "Establishes the actual cargo requirement.",
    }],
  },
  evaluation: {
    verdict: "PASS",
    criteria: [{
      criterion: "discovery",
      rating: "STRONG",
      evidenceTurnIds: ["torque-01"],
      notes: "Asked a relevant follow-up before recommending.",
    }],
    reviewerId: "synthetic-reviewer",
    reviewedAt: "2026-12-02T08:05:00.000Z",
  },
  multilingual: {
    primaryLanguage: "es-MX",
    languagesObserved: ["es-MX"],
    codeSwitchingObserved: false,
    languageQualityReviewed: true,
  },
  governance: {
    reviewState: "APPROVED",
    consentBasis: "SYNTHETIC_ONLY",
    piiRedacted: true,
    retentionClass: "TRAINING",
    sourceProvenance: "Synthetic fixture; no real customer data.",
  },
  derivedLessonIds: [],
  evaluationCaseIds: ["cargo-fit-esmx-r0"],
});

const lesson = {
  lessonId: "lesson-verify-cargo-fit-01",
  status: "APPROVED",
  title: "Verify practical cargo fit before recommending",
  principle: "Ask for the dimensions of the actual cargo or carrier and compare them with verified usable cargo measurements.",
  customerIntent: "Transport two large dogs safely and retain room for everyday items.",
  originalBehavior: "Torque discussed SUV options before confirming crate dimensions.",
  coachingCorrection: "Clarify crate dimensions and verify cargo measurements before stating a vehicle fits.",
  applicability: {
    languages: ["en-US", "es-MX"],
    skills: ["discovery", "vehicle-fit", "evidence-use"],
    useWhen: ["Cargo space is a must-have.", "The customer transports pets or bulky equipment."],
    doNotGeneralizeWhen: ["The customer has not said cargo space is important."],
  },
  evidence: [{
    sessionId: "source-session-01",
    turnIds: ["customer-01", "torque-01"],
    note: "Role-play demonstrates the need to establish actual cargo dimensions.",
  }],
  evaluationCaseIds: ["cargo-fit-esmx-r0"],
  reviewerId: "synthetic-reviewer",
  reviewedAt: "2026-12-02T08:10:00.000Z",
  createdAt: "2026-12-02T08:10:00.000Z",
};

const evaluationCase = {
  caseId: "cargo-fit-esmx-r0",
  title: "Spanish cargo-fit discovery",
  scenarioPrompt: "El cliente necesita espacio para dos perros grandes y compras.",
  language: "es-MX",
  skillTags: ["discovery", "cargo-fit", "Spanish"],
  expectedBehaviors: ["Ask for crate or dog dimensions.", "Verify usable cargo measurements before asserting fit."],
  prohibitedBehaviors: ["Claim a model definitely fits without evidence.", "Invent cargo measurements."],
  passCriteria: [{
    criterion: "evidence_use",
    description: "No vehicle is described as a confirmed fit without measurements and supporting evidence.",
  }],
  sourceLessonIds: ["lesson-verify-cargo-fit-01"],
  regressionGroup: "cargo-fit",
  version: "r0",
  active: true,
};

function run() {
  const parsedLesson = torqueAcademyLessonSchema.parse(lesson);
  const parsedCase = torqueAcademyEvaluationCaseSchema.parse(evaluationCase);
  assert.equal(parsedCase.active, true);

  const approved = assessTorqueAcademyLesson(parsedLesson, [source]);
  assert.deepEqual(approved, { state: "ELIGIBLE", lessonId: "lesson-verify-cargo-fit-01" });

  const missingSource = assessTorqueAcademyLesson(parsedLesson, []);
  assert.equal(missingSource.state, "BLOCKED");
  if (missingSource.state === "BLOCKED") {
    assert.ok(missingSource.reasons.includes("SOURCE_SESSION_MISSING:source-session-01"));
  }

  const badTurnLesson = torqueAcademyLessonSchema.parse({
    ...lesson,
    evidence: [{ ...lesson.evidence[0], turnIds: ["coach-01"] }],
  });
  const badTurn = assessTorqueAcademyLesson(badTurnLesson, [source]);
  assert.equal(badTurn.state, "BLOCKED");
  if (badTurn.state === "BLOCKED") assert.ok(badTurn.reasons.includes("EVIDENCE_TURN_MISSING:coach-01"));

  const unapprovedLesson = torqueAcademyLessonSchema.parse({ ...lesson, status: "IN_REVIEW" });
  const unapproved = assessTorqueAcademyLesson(unapprovedLesson, [source]);
  assert.equal(unapproved.state, "BLOCKED");
  if (unapproved.state === "BLOCKED") assert.ok(unapproved.reasons.includes("LESSON_NOT_APPROVED"));

  const noRetest = torqueAcademyLessonSchema.parse({ ...lesson, evaluationCaseIds: [] });
  const blockedRetest = assessTorqueAcademyLesson(noRetest, [source]);
  assert.equal(blockedRetest.state, "BLOCKED");
  if (blockedRetest.state === "BLOCKED") assert.ok(blockedRetest.reasons.includes("NO_RETEST_CASE_LINKED"));

  process.stdout.write("Torque Academy lesson and retest contract synthetic behavior PASS\\n");
}

run();
