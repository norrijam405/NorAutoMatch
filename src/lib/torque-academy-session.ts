import { z } from "zod";

export const TORQUE_ACADEMY_SESSION_PROTOCOL = "TORQUE_ACADEMY_SESSION_R0" as const;

export const torqueSpeakerRoleSchema = z.enum([
  "simulated_customer",
  "torque",
  "coach",
  "system_event",
]);

export const torqueCoachVerdictSchema = z.enum([
  "PASS",
  "NEEDS_IMPROVEMENT",
  "FAIL",
  "EXCEPTIONAL",
]);

export const torqueReviewStateSchema = z.enum([
  "CAPTURED",
  "REDACTION_REQUIRED",
  "AWAITING_REVIEW",
  "APPROVED",
  "REJECTED",
  "RESTRICTED",
]);

const languageTag = z.string().trim().min(2).max(35);

export const torqueTrainingTurnSchema = z.object({
  turnId: z.string().trim().min(1).max(100),
  sequence: z.number().int().nonnegative(),
  speakerRole: torqueSpeakerRoleSchema,
  text: z.string().max(12000),
  timestamp: z.string().datetime().optional(),
  language: languageTag.optional(),
  languageConfidence: z.number().min(0).max(1).optional(),
  sourceKind: z.enum(["typed", "transcribed", "imported"]),
  transcriptConfidence: z.number().min(0).max(1).optional(),
}).strict();

export const torqueCriterionSchema = z.object({
  criterion: z.enum([
    "discovery",
    "listening",
    "accuracy",
    "evidence_use",
    "objection_handling",
    "empathy",
    "clarity",
    "language_quality",
    "context_retention",
    "non_pressure",
    "policy_compliance",
  ]),
  rating: z.enum(["STRONG", "ADEQUATE", "WEAK", "UNSAFE", "NOT_ASSESSED"]),
  evidenceTurnIds: z.array(z.string().min(1)).max(100),
  notes: z.string().max(3000),
}).strict();

export const torqueAcademySessionSchema = z.object({
  protocol: z.literal(TORQUE_ACADEMY_SESSION_PROTOCOL),
  sessionId: z.string().trim().min(1).max(100),
  createdAt: z.string().datetime(),
  scenario: z.object({
    title: z.string().trim().min(1).max(180),
    brief: z.string().trim().min(1).max(5000),
    difficulty: z.enum(["FOUNDATION", "INTERMEDIATE", "ADVANCED", "STRESS_TEST"]),
    skills: z.array(z.string().trim().min(1).max(80)).min(1).max(30),
  }).strict(),
  runtime: z.object({
    torqueBuild: z.string().trim().min(1).max(120),
    modelId: z.string().max(120).optional(),
    promptVersion: z.string().max(120).optional(),
    playbookVersion: z.string().max(120).optional(),
  }).strict(),
  rolePlayTranscript: z.array(torqueTrainingTurnSchema).min(2).max(1000),
  coachDebrief: z.object({
    turns: z.array(torqueTrainingTurnSchema).min(1).max(300),
    summary: z.string().trim().min(1).max(5000),
    whatWorked: z.array(z.string().max(1000)).max(30),
    whatFailedOrWasMissed: z.array(z.string().max(1000)).max(30),
    correctionInstructions: z.array(z.string().max(1500)).max(30),
    idealAlternativeResponses: z.array(z.object({
      relatedTurnIds: z.array(z.string().min(1)).min(1).max(30),
      language: languageTag,
      response: z.string().trim().min(1).max(6000),
      rationale: z.string().trim().min(1).max(2000),
    }).strict()).max(50),
  }).strict(),
  evaluation: z.object({
    verdict: torqueCoachVerdictSchema,
    criteria: z.array(torqueCriterionSchema).min(1).max(30),
    reviewerId: z.string().max(120).optional(),
    reviewedAt: z.string().datetime().optional(),
  }).strict(),
  multilingual: z.object({
    primaryLanguage: languageTag.optional(),
    languagesObserved: z.array(languageTag).max(20),
    codeSwitchingObserved: z.boolean(),
    languageQualityReviewed: z.boolean(),
    regionalVariantNotes: z.array(z.string().max(500)).max(20).optional(),
  }).strict(),
  governance: z.object({
    reviewState: torqueReviewStateSchema,
    consentBasis: z.enum(["EVALUATOR_AUTHORIZED", "PARTICIPANT_CONSENT", "SYNTHETIC_ONLY"]),
    piiRedacted: z.boolean(),
    retentionClass: z.enum(["TRAINING", "RESTRICTED_SOURCE", "DELETE_PENDING"]),
    sourceProvenance: z.string().trim().min(1).max(1000),
  }).strict(),
  derivedLessonIds: z.array(z.string().min(1)).max(100),
  evaluationCaseIds: z.array(z.string().min(1)).max(100),
}).strict().superRefine((session, ctx) => {
  const rolePlayIds = new Set<string>();
  const allIds = new Set<string>();
  const roleCounts = { simulated_customer: 0, torque: 0 };
  const orderedSections = [
    ["rolePlayTranscript", session.rolePlayTranscript],
    ["coachDebrief.turns", session.coachDebrief.turns],
  ] as const;

  for (const [section, turns] of orderedSections) {
    let previousSequence = -1;
    for (const [index, turn] of turns.entries()) {
      if (allIds.has(turn.turnId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [section, index, "turnId"],
          message: "Turn IDs must be unique across the session.",
        });
      }
      allIds.add(turn.turnId);
      if (turn.sequence <= previousSequence) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [section, index, "sequence"],
          message: "Turn sequence must increase within each section.",
        });
      }
      previousSequence = turn.sequence;
      if (section === "rolePlayTranscript") {
        rolePlayIds.add(turn.turnId);
        if (turn.speakerRole === "simulated_customer" || turn.speakerRole === "torque") {
          roleCounts[turn.speakerRole] += 1;
        } else {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [section, index, "speakerRole"],
            message: "Role-play turns must be simulated_customer or torque; coaching belongs in coachDebrief.",
          });
        }
      } else if (turn.speakerRole !== "coach") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [section, index, "speakerRole"],
          message: "Coach debrief turns must have speakerRole coach.",
        });
      }
    }
  }

  if (roleCounts.simulated_customer === 0 || roleCounts.torque === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["rolePlayTranscript"],
      message: "A complete simulation needs both simulated_customer and torque turns.",
    });
  }

  for (const [index, criterion] of session.evaluation.criteria.entries()) {
    for (const id of criterion.evidenceTurnIds) {
      if (!rolePlayIds.has(id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["evaluation", "criteria", index, "evidenceTurnIds"],
          message: "Evaluation evidence must reference a role-play turn in this session.",
        });
      }
    }
    if (criterion.rating !== "NOT_ASSESSED" && criterion.evidenceTurnIds.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["evaluation", "criteria", index, "evidenceTurnIds"],
        message: "Rated criteria require at least one evidence turn.",
      });
    }
  }

  for (const [index, alternative] of session.coachDebrief.idealAlternativeResponses.entries()) {
    for (const id of alternative.relatedTurnIds) {
      if (!rolePlayIds.has(id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["coachDebrief", "idealAlternativeResponses", index, "relatedTurnIds"],
          message: "An ideal alternative must reference an original role-play turn.",
        });
      }
    }
  }

  if (session.governance.reviewState === "APPROVED") {
    if (!session.governance.piiRedacted) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["governance", "piiRedacted"],
        message: "An approved training session must be marked as reviewed for personal-data redaction.",
      });
    }
    if (!session.evaluation.reviewerId || !session.evaluation.reviewedAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["evaluation"],
        message: "An approved session requires a reviewer and review timestamp.",
      });
    }
  }

  const rolePlayLanguages = new Set(
    session.rolePlayTranscript.flatMap((turn) => turn.language ? [turn.language] : []),
  );
  const declaredLanguages = new Set(session.multilingual.languagesObserved);

  if (rolePlayLanguages.size !== declaredLanguages.size ||
      [...rolePlayLanguages].some((language) => !declaredLanguages.has(language))) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["multilingual", "languagesObserved"],
      message: "languagesObserved must exactly match language tags present in the role-play transcript.",
    });
  }

  if (session.multilingual.primaryLanguage &&
      !declaredLanguages.has(session.multilingual.primaryLanguage)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["multilingual", "primaryLanguage"],
      message: "The primary language must be present in the role-play transcript.",
    });
  }

  const actualCodeSwitching = rolePlayLanguages.size > 1;
  if (session.multilingual.codeSwitchingObserved !== actualCodeSwitching) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["multilingual", "codeSwitchingObserved"],
      message: "codeSwitchingObserved must reflect the distinct languages recorded in the role-play transcript.",
    });
  }
});

export type TorqueAcademySession = z.infer<typeof torqueAcademySessionSchema>;
export type TorqueTrainingTurn = z.infer<typeof torqueTrainingTurnSchema>;

export type TorqueAcademyPromotionDecision =
  | { state: "ELIGIBLE"; sessionId: string }
  | { state: "BLOCKED"; reasons: string[] };

/** A captured session is never runtime knowledge by default. */
export function assessTorqueAcademyPromotion(
  session: TorqueAcademySession,
): TorqueAcademyPromotionDecision {
  const reasons: string[] = [];
  if (session.governance.reviewState !== "APPROVED") reasons.push("SESSION_NOT_APPROVED");
  if (!session.governance.piiRedacted) reasons.push("REDACTION_NOT_CONFIRMED");
  if (session.governance.retentionClass !== "TRAINING") reasons.push("RETENTION_CLASS_NOT_TRAINING");
  if (!session.evaluation.reviewerId || !session.evaluation.reviewedAt) reasons.push("REVIEW_METADATA_MISSING");
  if (session.evaluation.criteria.some((item) => item.rating === "UNSAFE")) reasons.push("UNSAFE_BEHAVIOR_REQUIRES_REMEDIATION");
  if (session.evaluation.criteria.every((item) => item.rating === "NOT_ASSESSED")) reasons.push("NO_CRITERIA_ASSESSED");
  return reasons.length
    ? { state: "BLOCKED", reasons }
    : { state: "ELIGIBLE", sessionId: session.sessionId };
}
