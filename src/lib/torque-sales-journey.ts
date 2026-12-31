/** Customer-controlled, stateless guidance. A shopper's statement is not
 * verified dealership progress, consent, or authorization to act. */
import { resolveSalesProcessQuestion } from "./torque-sales-objections";

type Topic = "DISCOVERY" | "VERIFY_SELECTION" | "TEST_DRIVE" | "TRADE_OR_FIGURES" |
  "TRADE_APPRAISAL" | "REVIEW_FIGURES" | "DECISION" | "DELIVERY" | "OWNERSHIP";
type Basis = "CURRENT_USER_STATEMENT" | "RECENT_USER_STATEMENT" | "RECENT_PROCESS_QUESTION" | "INSUFFICIENT_CONTEXT";
export type TorqueSalesJourney = {
  protocol: "NORAUTO_TORQUE_SALES_JOURNEY_V1";
  state: "PROPOSAL_ONLY";
  topic: Topic;
  basis: Basis;
  dealershipActionConfirmed: false;
  authorityEffect: "NONE";
};
type Proposal = { kind: "JOURNEY_NEXT_STEP"; answer: string; journey: TorqueSalesJourney };

const answers: Record<Topic, string> = {
  DISCOVERY: "Let's start wherever you are. Are you still choosing a vehicle, or have you already selected one and want to review the next step?",
  VERIFY_SELECTION: "If you've narrowed it down, let's confirm the exact vehicle, its must-have equipment, condition and current availability with the dealership. Then decide whether you'd like a test drive. Have you had a chance to see or drive the vehicle yet?",
  TEST_DRIVE: "If you want a test drive, first identify the exact vehicle and ask the dealership to confirm availability and timing. No appointment has been booked here. Would you prefer to review its equipment first or contact the dealership yourself?",
  TRADE_OR_FIGURES: "Based on what you've told me, we can move on at your pace. If you have a trade, request a written appraisal and verify any payoff; otherwise ask for the itemized purchase figures. Do you have a trade to account for?",
  TRADE_APPRAISAL: "If you're considering a trade, ask for a written appraisal of its actual condition and mileage, with any payoff accounted for separately. No value is established here. You can then review how the appraisal changes the written purchase figures.",
  REVIEW_FIGURES: "The next useful step is to review the itemized written total, taxes, fees, optional add-ons, incentives and any lender terms. Nothing here confirms a price, payment or approval. If you want, we can discuss which part of the quote is unclear without sharing personal financial identifiers.",
  DECISION: "Only proceed if the exact vehicle and written terms work for you. You can ask an authorized dealership representative to confirm the paperwork, or take more time. Nothing has been signed, reserved or purchased through this chat.",
  DELIVERY: "Based on your report, check directly with the dealership that paperwork, agreed terms, exact vehicle, keys, insurance and delivery details are in order. This chat does not verify a purchase or schedule delivery.",
  OWNERSHIP: "Based on your report, the useful next step is ownership support: keep your paperwork, review warranty coverage and the maintenance schedule, and use the dealership's confirmed service channel for questions. I can't verify your delivery or warranty status.",
};

function normalized(text: string): string {
  return text.toLowerCase().replace(/[‘’]/g, "'").trim().replace(/[.!?]+$/, "").trim();
}
const nextQuestion = /^(?:what(?:'s| is) (?:the )?next(?: step)?|what (?:should|do) i do next|where do (?:i|we) go from here|what comes next)$/;
const courtesy = /^(?:thanks|thank you|okay|ok|got it)$/;

// Deliberately exact, affirmative self-reports only. Negations, questions,
// hypotheticals, and mixed statements must never advance a stage.
function reportedTopic(text: string): Topic | null {
  if (text.includes("?")) return null;
  const value = normalized(text);
  if (/^(?:i (?:picked|selected|chose|have chosen)|i've (?:picked|selected|chosen)) (?:the|a|this|my) (?:car|vehicle|truck|suv)$/.test(value)) return "VERIFY_SELECTION";
  if (/^(?:i (?:already )?test[- ]drove|i've test[- ]driven|i have test[- ]driven) (?:it|the (?:car|vehicle|truck|suv)|this (?:car|vehicle))$/.test(value)) return "TRADE_OR_FIGURES";
  if (/^(?:i (?:already )?have|i received|i got|i've received) (?:a|the|my|an) (?:written (?:quote|appraisal)|itemized quote|trade appraisal)$/.test(value)) return "REVIEW_FIGURES";
  if (/^(?:i (?:already )?reviewed|i've reviewed|i have reviewed) (?:the|my) (?:written quote|itemized quote|purchase figures)$/.test(value)) return "DECISION";
  if (/^(?:i (?:already )?(?:bought|purchased)|i've purchased|i have purchased) (?:it|the (?:car|vehicle)|this (?:car|vehicle))$/.test(value)) return "DELIVERY";
  if (/^(?:i (?:already )?(?:took delivery|picked up the car)|i've taken delivery)(?: of (?:it|the (?:car|vehicle)))?$/.test(value)) return "OWNERSHIP";
  return null;
}
function topicFromQuestion(text: string): Topic | null {
  const kind = resolveSalesProcessQuestion(normalized(text))?.kind;
  switch (kind) {
    case "PROCESS_OVERVIEW": return "DISCOVERY";
    case "TEST_DRIVE_STEP": return "TEST_DRIVE";
    case "TRADE_APPRAISAL_STEP": return "TRADE_APPRAISAL";
    case "FIGURES_STEP": return "REVIEW_FIGURES";
    case "PURCHASE_STEP": return "DECISION";
    case "DELIVERY_STEP": return "DELIVERY";
    default: return null;
  }
}

export function proposeTorqueSalesJourney(input: {
  message: string;
  recentMessages: string[];
  paused: boolean;
  hasBattle: boolean;
}): Proposal | null {
  if (input.paused || input.hasBattle) return null;
  const current = input.message.trim();
  const parts = current.split(/[,;.]\s+/);
  const currentTopic = reportedTopic(current) ?? (parts.length === 2 && nextQuestion.test(normalized(parts[1]))
    ? reportedTopic(parts[0]) : null);
  let topic: Topic = "DISCOVERY";
  let basis: Basis = "INSUFFICIENT_CONTEXT";
  if (currentTopic) {
    topic = currentTopic;
    basis = "CURRENT_USER_STATEMENT";
  } else if (nextQuestion.test(normalized(current))) {
    // Read only the most recent substantive user turn. Never scan across
    // a changed requirement, new search, correction, or ambiguous assertion.
    const previous = [...input.recentMessages].reverse().find(text => !courtesy.test(normalized(text)));
    if (previous) {
      const report = reportedTopic(previous);
      const question = topicFromQuestion(previous);
      if (report) { topic = report; basis = "RECENT_USER_STATEMENT"; }
      else if (question) { topic = question; basis = "RECENT_PROCESS_QUESTION"; }
    }
  } else return null;
  return {
    kind: "JOURNEY_NEXT_STEP",
    answer: answers[topic],
    journey: { protocol: "NORAUTO_TORQUE_SALES_JOURNEY_V1", state: "PROPOSAL_ONLY", topic, basis,
      dealershipActionConfirmed: false, authorityEffect: "NONE" },
  };
}
