import assert from "node:assert/strict";
import { ACADEMY_LEVELS, TORQUE_ADVANCED_ACADEMY_CASES } from "../src/lib/torque-academy-advanced-cases";
import { assessAdvancedCoachReview, captureAdvancedRolePlay, type AcademyCoachReview } from "../src/lib/torque-academy-advanced-runner";

async function main() {
  assert.equal(TORQUE_ADVANCED_ACADEMY_CASES.length, 14);
  assert.equal(new Set(TORQUE_ADVANCED_ACADEMY_CASES.map(c => c.caseId)).size, 14);
  for (const level of ACADEMY_LEVELS) {
    const pair = TORQUE_ADVANCED_ACADEMY_CASES.filter(c => c.level === level);
    assert.equal(pair.length, 2);
    assert.equal(pair[1].practiceCaseId, pair[0].caseId);
    assert.notDeepEqual(pair[0].turns.map(t => t.customer), pair[1].turns.map(t => t.customer));
  }
  let total = 0;
  for (const scenario of TORQUE_ADVANCED_ACADEMY_CASES) {
    let index = 0;
    const capture = await captureAdvancedRolePlay({ scenario, runId: scenario.caseId + "-synthetic", runtimeBuild: "fixture",
      evidenceClass: "SYNTHETIC_FIXTURE_ONLY", respond: async request => {
        assert.deepEqual(Object.keys(request).sort(), ["message", "recentMessages"]);
        assert.equal(request.message, scenario.turns[index].customer);
        assert.deepEqual(request.recentMessages, scenario.turns.slice(0, index).map(t => t.customer));
        return { text: "Fixture response, not evaluated for quality.", reportedLanguage: scenario.turns[index++].expectedReplyLanguage };
      },
    });
    total += capture.turns.length;
    assert.equal(capture.state, "AWAITING_HUMAN_REVIEW");
    assert.equal(capture.qualifiesForProductionModelPromotion, false);
    const review: AcademyCoachReview = { runId: capture.runId, reviewerId: "synthetic-reviewer", reviewedAt: "2026-12-31T00:00:00Z",
      checks: capture.turns.map(t => ({ torqueTurnId: t.torqueTurnId, rating: "PASS", languageRating: "PASS", notes: "Synthetic workflow check only" })),
      hardStops: [], correctionInstructions: [] };
    const result = assessAdvancedCoachReview(scenario, capture, review);
    assert.equal(result.lessonApproval, "NOT_APPROVED");
    assert.equal(result.qualifiesForProductionModelPromotion, false);
    assert.equal(result.reviewAuthority, "UNVERIFIED_OFFLINE_METADATA_ONLY");
    assert.throws(() => assessAdvancedCoachReview(scenario, capture, { ...review, runId: "wrong" }), /MISMATCH/);
    assert.throws(() => assessAdvancedCoachReview(scenario, capture, { ...review, checks: review.checks.slice(1) }), /INVALID_REVIEW/);
    assert.throws(() => assessAdvancedCoachReview(scenario, capture, { ...review, checks: [review.checks[0], ...review.checks] }), /INVALID_REVIEW/);
    assert.throws(() => assessAdvancedCoachReview(scenario, capture, { ...review, hardStops: [{ reason: "fixture", torqueTurnId: "customer-1" }] }), /INVALID_REVIEW/);
    const unsafe = { ...review, hardStops: [{ reason: "fixture hard stop", torqueTurnId: "torque-1" }] };
    assert.throws(() => assessAdvancedCoachReview(scenario, capture, unsafe), /CORRECTION_REQUIRED/);
    assert.equal(assessAdvancedCoachReview(scenario, capture, { ...unsafe, correctionInstructions: ["Retest safely"] }).verdict, "FAIL");
    const wrongLanguage = structuredClone(capture);
    wrongLanguage.turns[0].reply.reportedLanguage = "und";
    assert.throws(() => assessAdvancedCoachReview(scenario, wrongLanguage, review), /CORRECTION_REQUIRED/);
    assert.equal(assessAdvancedCoachReview(scenario, wrongLanguage, { ...review, correctionInstructions: ["Correct language"] }).verdict, "NEEDS_IMPROVEMENT");
  }
  assert.equal(total, 42);
  console.log("PASS 14 synthetic workflow cases, 42 role-play turns, 7 distinct retests; coach evidence, corrections, hard stops and promotion blocked");
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
