import { z } from "zod";
import {
  assessTorqueAcademyPromotion,
  torqueAcademySessionSchema,
  type TorqueAcademySession,
} from "./torque-academy-session";

const languageTag = z.string().trim().min(2).max(35);

export const torqueAcademyLessonSchema = z.object({
  lessonId: z.string().trim().min(1).max(100),
  status: z.enum(["DRAFT", "IN_REVIEW", "APPROVED", "REJECTED"]),
  title: z.string().trim().min(1).max(180),
  principle: z.string().trim().min(1).max(3000),
  customerIntent: z.string().trim().min(1).max(1500),
  originalBehavior: z.string().trim().min(1).max(4000),
  coachingCorrection: z.string().trim().min(1).max(4000),
  applicability: z.object({
    languages: z.array(languageTag).min(1).max(20),
    skills: z.array(z.string().trim().min(1).max(80)).min(1).max(30),
    useWhen: z.array(z.string().trim().min(1).max(500)).min(1).max(20),
    doNotGeneralizeWhen: z.array(z.string().trim().min(1).max(500)).min(1).max(20),
  }).strict(),
  evidence: z.array(z.object({
    sessionId: z.string().min(1),
    turnIds: z.array(z.string().min(1)).min(1).max(30),
    note: z.string().trim().min(1).max(1000),
  }).strict()).min(1).max(30),
  evaluationCaseIds: z.array(z.string().min(1)).max(50),
  reviewerId: z.string().max(120).optional(),
  reviewedAt: z.string().datetime().optional(),
  createdAt: z.string().datetime(),
}).strict().superRefine((lesson, ctx) => {
  if (lesson.status === "APPROVED" && lesson.evaluationCaseIds.length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["evaluationCaseIds"],
      message: "An approved lesson must link at least one repeatable evaluation case.",
    });
  }
  if (lesson.status === "APPROVED" && (!lesson.reviewerId || !lesson.reviewedAt)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["reviewerId"],
      message: "An approved lesson requires reviewer identity and review timestamp.",
    });
  }
  const sessionIds = lesson.evidence.map((item) => item.sessionId);
  if (new Set(sessionIds).size !== sessionIds.length) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["evidence"],
      message: "Use one evidence entry per source session; combine its turn references.",
    });
  }
});

export const torqueAcademyEvaluationCaseSchema = z.object({
  caseId: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(180),
  scenarioPrompt: z.string().trim().min(1).max(5000),
  language: languageTag,
  skillTags: z.array(z.string().trim().min(1).max(80)).min(1).max(30),
  expectedBehaviors: z.array(z.string().trim().min(1).max(1000)).min(1).max(30),
  prohibitedBehaviors: z.array(z.string().trim().min(1).max(1000)).min(1).max(30),
  passCriteria: z.array(z.object({
    criterion: z.string().trim().min(1).max(80),
    description: z.string().trim().min(1).max(1000),
  }).strict()).min(1).max(30),
  sourceLessonIds: z.array(z.string().min(1)).max(30),
  regressionGroup: z.string().trim().min(1).max(120),
  version: z.string().trim().min(1).max(80),
  active: z.boolean(),
}).strict();

export type TorqueAcademyLesson = z.infer<typeof torqueAcademyLessonSchema>;
export type TorqueAcademyEvaluationCase = z.infer<typeof torqueAcademyEvaluationCaseSchema>;

export type TorqueAcademyLessonDecision =
  | { state: "ELIGIBLE"; lessonId: string }
  | { state: "BLOCKED"; reasons: string[] };

/**
 * Lesson approval is stricter than session capture: every cited source session
 * must independently pass the session promotion gate and every cited turn
 * must exist in that session's original role-play.
 */
export function assessTorqueAcademyLesson(
  lesson: TorqueAcademyLesson,
  sourceSessions: TorqueAcademySession[],
): TorqueAcademyLessonDecision {
  const reasons: string[] = [];
  if (lesson.status !== "APPROVED") reasons.push("LESSON_NOT_APPROVED");

  const sessionsById = new Map(sourceSessions.map((session) => [session.sessionId, session]));
  for (const evidence of lesson.evidence) {
    const session = sessionsById.get(evidence.sessionId);
    if (!session) {
      reasons.push(`SOURCE_SESSION_MISSING:${evidence.sessionId}`);
      continue;
    }
    const sessionDecision = assessTorqueAcademyPromotion(session);
    if (sessionDecision.state !== "ELIGIBLE") {
      reasons.push(`SOURCE_SESSION_NOT_ELIGIBLE:${evidence.sessionId}`);
      continue;
    }
    const validTurnIds = new Set(session.rolePlayTranscript.map((turn) => turn.turnId));
    for (const turnId of evidence.turnIds) {
      if (!validTurnIds.has(turnId)) reasons.push(`EVIDENCE_TURN_MISSING:${turnId}`);
    }
  }

  if (lesson.evaluationCaseIds.length === 0) reasons.push("NO_RETEST_CASE_LINKED");
  if (!lesson.reviewerId || !lesson.reviewedAt) reasons.push("REVIEW_METADATA_MISSING");

  return reasons.length
    ? { state: "BLOCKED", reasons }
    : { state: "ELIGIBLE", lessonId: lesson.lessonId };
}

/** Parse source records through the same canonical schema before approval. */
export function parseTorqueAcademySourceSession(value: unknown): TorqueAcademySession {
  return torqueAcademySessionSchema.parse(value);
}
