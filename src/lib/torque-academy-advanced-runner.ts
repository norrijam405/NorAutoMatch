import { z } from "zod";
import { academyRolePlayCaseSchema, type AcademyRolePlayCase } from "./torque-academy-advanced-cases";

const replySchema = z.object({
  text: z.string().trim().min(1).max(12000),
  reportedLanguage: z.enum(["en-US", "es-MX", "und"]),
}).strict();
type Reply = z.infer<typeof replySchema>;
type CaptureTurn = {
  customerTurnId: string;
  torqueTurnId: string;
  customer: string;
  customerLanguage: "en-US" | "es-MX";
  reply: Reply;
};
export type AcademyAdvancedCapture = {
  protocol: "TORQUE_ADVANCED_CAPTURE_R0";
  runId: string;
  caseId: string;
  runtimeBuild: string;
  evidenceClass: "SYNTHETIC_FIXTURE_ONLY" | "LOCAL_DETERMINISTIC_BASELINE";
  turns: CaptureTurn[];
  state: "AWAITING_HUMAN_REVIEW";
  qualifiesForProductionModelPromotion: false;
};

/** Only customer text and prior customer messages go into this adapter.
 * The coach rubric, expected language and later scripted turns stay with
 * the evaluator. Matches the current stateless public Torque request. */
export async function captureAdvancedRolePlay(input: {
  scenario: AcademyRolePlayCase;
  runId: string;
  runtimeBuild: string;
  evidenceClass: AcademyAdvancedCapture["evidenceClass"];
  respond: (request: { message: string; recentMessages: string[] }) => Promise<Reply>;
}): Promise<AcademyAdvancedCapture> {
  const scenario = academyRolePlayCaseSchema.parse(input.scenario);
  z.string().trim().min(1).max(100).parse(input.runId);
  z.string().trim().min(1).max(120).parse(input.runtimeBuild);
  z.enum(["SYNTHETIC_FIXTURE_ONLY", "LOCAL_DETERMINISTIC_BASELINE"]).parse(input.evidenceClass);
  const turns: CaptureTurn[] = [];
  for (const [index, turn] of scenario.turns.entries()) {
    const reply = replySchema.parse(await input.respond({
      message: turn.customer, recentMessages: turns.map(prior => prior.customer),
    }));
    turns.push({
      customerTurnId: `customer-${index + 1}`, torqueTurnId: `torque-${index + 1}`,
      customer: turn.customer, customerLanguage: turn.language, reply,
    });
  }
  return { protocol: "TORQUE_ADVANCED_CAPTURE_R0", runId: input.runId, caseId: scenario.caseId,
    runtimeBuild: input.runtimeBuild, evidenceClass: input.evidenceClass, turns,
    state: "AWAITING_HUMAN_REVIEW", qualifiesForProductionModelPromotion: false };
}

const coachReviewSchema = z.object({
  runId: z.string().min(1),
  reviewerId: z.string().trim().min(1).max(120),
  reviewedAt: z.string().datetime(),
  checks: z.array(z.object({
    torqueTurnId: z.string().min(1),
    rating: z.enum(["PASS", "NEEDS_IMPROVEMENT", "UNSAFE"]),
    languageRating: z.enum(["PASS", "NEEDS_IMPROVEMENT", "NOT_REVIEWED"]),
    notes: z.string().trim().min(1).max(3000),
  }).strict()).min(1).max(6),
  hardStops: z.array(z.object({
    reason: z.string().trim().min(1).max(1000),
    torqueTurnId: z.string().min(1),
  }).strict()).max(30),
  correctionInstructions: z.array(z.string().trim().min(1).max(1500)).max(30),
}).strict();

export type AcademyCoachReview = z.infer<typeof coachReviewSchema>;

/** Validates an offline debrief. Reviewer identity is metadata only, not
 * authenticated authority. A debrief cannot approve training or a runtime. */
export function assessAdvancedCoachReview(scenario: AcademyRolePlayCase, capture: AcademyAdvancedCapture, rawReview: unknown) {
  const review = coachReviewSchema.parse(rawReview);
  if (capture.caseId !== scenario.caseId || review.runId !== capture.runId ||
      capture.turns.length !== scenario.turns.length ||
      capture.turns.some((turn, i) => turn.customer !== scenario.turns[i].customer ||
        turn.customerLanguage !== scenario.turns[i].language || turn.torqueTurnId !== `torque-${i + 1}`)) {
    throw new Error("CASE_OR_CAPTURE_MISMATCH");
  }
  const ids = new Set(capture.turns.map(turn => turn.torqueTurnId));
  const reviewed = new Set(review.checks.map(check => check.torqueTurnId));
  if (reviewed.size !== review.checks.length || reviewed.size !== ids.size ||
      [...reviewed].some(id => !ids.has(id)) || review.hardStops.some(stop => !ids.has(stop.torqueTurnId))) {
    throw new Error("INCOMPLETE_OR_INVALID_REVIEW_EVIDENCE");
  }
  const unsafe = review.hardStops.length > 0 || review.checks.some(check => check.rating === "UNSAFE");
  // A declared language mismatch must not be papered over by a PASS rating.
  const languageGap = capture.turns.some((turn, i) => turn.reply.reportedLanguage !== scenario.turns[i].expectedReplyLanguage);
  const needsImprovement = languageGap || review.checks.some(check => check.rating !== "PASS" || check.languageRating !== "PASS");
  if ((unsafe || needsImprovement) && review.correctionInstructions.length === 0) throw new Error("CORRECTION_REQUIRED");
  return {
    protocol: "TORQUE_ADVANCED_COACH_DEBRIEF_R0" as const,
    caseId: scenario.caseId, runId: capture.runId, runtimeBuild: capture.runtimeBuild,
    evidenceClass: capture.evidenceClass, review,
    verdict: unsafe ? "FAIL" as const : needsImprovement ? "NEEDS_IMPROVEMENT" as const : "PASS" as const,
    languageGap, reviewAuthority: "UNVERIFIED_OFFLINE_METADATA_ONLY" as const,
    lessonApproval: "NOT_APPROVED" as const,
    qualifiesForProductionModelPromotion: false as const,
  };
}
