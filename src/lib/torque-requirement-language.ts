/** Narrow, explicit customer-language rules. Not an open-ended intent model. */
export type TorqueBodyType = "TRUCK" | "SEDAN" | "SUV" | "MINIVAN";
const bodyPatterns: Array<[RegExp, TorqueBodyType]> = [
  [/\b(?:trucks?|pickups?)\b/i, "TRUCK"],
  [/\b(?:sedans?)\b/i, "SEDAN"],
  [/\b(?:suvs?|crossovers?)\b/i, "SUV"],
  [/\b(?:minivans?|mini-vans?|people carrier)\b/i, "MINIVAN"],
];
export function bodyTypesMentioned(text: string): TorqueBodyType[] {
  return bodyPatterns.filter(([pattern]) => pattern.test(text)).map(([, type]) => type);
}
export function bodyWithdrawal(text: string): { affirmativeText: string; removed: TorqueBodyType[] } {
  const removed = new Set<TorqueBodyType>();
  const affirmativeText = text.replace(/[‘’]/g, "'").replace(
    /\b(?:no longer|don'?t|do not|not)\s+(?:need|require|want)\s+(?:(?:a|an|the)\s+)?(?:trucks?|pickups?|sedans?|suvs?|crossovers?|minivans?|mini-vans?|people carrier)\b(?:\s+anymore)?/gi,
    clause => { for (const type of bodyTypesMentioned(clause)) removed.add(type); return " "; },
  );
  return { affirmativeText, removed: [...removed] };
}

/** Narrow education-only phrasing: don't intercept actual vehicle/VIN searches. */
export function isTorqueDrivetrainEducation(message: string): boolean {
  const text = message.trim().toLowerCase().replace(/[‘’]/g, "'");
  return /^(?:(?:actually|okay),?\s+)?(?:please\s+)?(?:(?:can|could|would) you\s+)?(?:explain\s+(?:the difference between\s+)?|what(?:'s| is) the difference between\s+|compare\s+)(?:awd\s+(?:and|versus|vs\.?|or)\s+4wd|4wd\s+(?:and|versus|vs\.?|or)\s+awd)(?:\s+in english)?[?.!\s]*$/.test(text)
    || /^(?:awd\s+(?:vs\.?|versus)\s+4wd|4wd\s+(?:vs\.?|versus)\s+awd)[?.!\s]*$/.test(text);
}

export function withdrawsSpanishDrivetrain(text: string): boolean {
  return /\b(?:ya\s+)?no\s+(?:necesito|requiero|quiero)\s+(?:la\s+)?(?:tracci[oó]n\s+integral|awd|4wd|4x4)\b/i.test(text);
}
