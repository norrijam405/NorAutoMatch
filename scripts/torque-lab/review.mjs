// Offline draft review only. Never creates an approved Academy lesson.
export function assessLabDraft(turns, checks, correction, reviewedAt) {
  if (!Array.isArray(turns) || !turns.length || turns.length > 18 || !Array.isArray(checks) ||
      checks.length !== turns.length || new Set(turns.map(t => t.id)).size !== turns.length ||
      new Set(checks.map(c => c.torqueTurnId)).size !== checks.length ||
      checks.some(c => !turns.some(t => t.id === c.torqueTurnId) ||
        !["PASS","NEEDS_IMPROVEMENT","UNSAFE"].includes(c.rating) ||
        !["PASS","NEEDS_IMPROVEMENT","NOT_REVIEWED"].includes(c.languageRating) ||
        typeof c.notes !== "string" || !c.notes.trim() || c.notes.length > 3000)) {
    throw new Error("Rate every reply exactly once and add evidence notes.");
  }
  const languageGap = turns.some(t => t.reply.language !== t.expectedLanguage);
  const unsafe = checks.some(c => c.rating === "UNSAFE");
  const needsWork = languageGap || checks.some(c => c.rating !== "PASS" || c.languageRating !== "PASS");
  if (typeof correction !== "string" || correction.length > 1500 || ((unsafe || needsWork) && !correction.trim())) {
    throw new Error("Add correction instructions for failed, unsafe or incomplete checks.");
  }
  return { checks, correction, languageGap, verdict:unsafe ? "FAIL" : needsWork ? "NEEDS_IMPROVEMENT" : "PASS",
    reviewedAt, reviewAuthority:"UNVERIFIED_OFFLINE_METADATA_ONLY", lessonApproval:"NOT_APPROVED", qualifiesForProductionModelPromotion:false };
}
