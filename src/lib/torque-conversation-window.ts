// Shared client/server limits. This is transient conversation context, not
// durable customer memory or permission to forward a transcript to a provider.
export const MAX_TORQUE_REQUEST_BYTES = 8 * 1024;
export const MAX_TORQUE_MESSAGE_CHARS = 1200;
export const MAX_TORQUE_HISTORY_TURNS = 10;

export function readRecentCustomerMessages(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.slice(-MAX_TORQUE_HISTORY_TURNS).filter(
    (entry): entry is string =>
      typeof entry === "string" && entry.trim().length > 0 &&
      entry.length <= MAX_TORQUE_MESSAGE_CHARS,
  );
}

type TorqueSearchEnvelope = {
  message: string;
  dealershipId: string;
  catalogScope?: string;
};

/** Keep a contiguous suffix of complete eligible turns; never truncate a
 * customer's sentence (which could remove a negation or a mandatory limit).
 * Measure the actual JSON bytes including escaping and Unicode. */
export function buildTorqueConversationRequest(
  envelope: TorqueSearchEnvelope,
  history: string[],
): { body: string; historyLimited: boolean } {
  const eligible = readRecentCustomerMessages(history);
  let recentMessages = eligible;
  let body = JSON.stringify({ ...envelope, recentMessages });
  while (recentMessages.length && new TextEncoder().encode(body).length > MAX_TORQUE_REQUEST_BYTES) {
    recentMessages = recentMessages.slice(1);
    body = JSON.stringify({ ...envelope, recentMessages });
  }
  return { body, historyLimited: recentMessages.length !== history.length };
}
