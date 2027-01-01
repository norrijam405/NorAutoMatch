import { isTorqueDrivetrainEducation } from "./torque-requirement-language";
import { deferredSalesGuidance, explicitlyDefersSales, explicitlyRequestsHuman, resolveAdditionalSalesObjection, resolveSalesProcessQuestion, type TorqueObjectionKind } from "./torque-sales-objections";

/** Bounded deterministic conversation support. No inventory, provider calls,
 * financing calculations, customer writes, or dealer-specific claims. */
export type TorqueSalesGuidanceKind =
  | "STOPPED" | "PAUSED" | "PAYMENT_EDUCATION" | "OUT_THE_DOOR_EDUCATION" | "URGENCY_CHECK" | "DRIVETRAIN_EDUCATION"
  | TorqueObjectionKind;

export type TorqueSalesGuidance = {
  kind: TorqueSalesGuidanceKind;
  answer: string;
  responseLanguage?: "es-MX";
};

function normalized(message: string): string {
  return message.toLowerCase().replace(/[‘’]/g, "'").trim();
}

/** Clear consent withdrawals only; "I don't need AWD" is a requirement change. */
export function explicitlyStopsSales(message: string): boolean {
  const text = normalized(message);
  return /^(?:no(?:,?\s+thank(?:s| you))?|not interested|no gracias(?:(?:[,;.!]|\s)\s*no me interesa)?|no me interesa|please stop|stop)[.!\s]*$/.test(text) ||
    /\b(?:please\s+stop\s+(?:trying to sell|selling|pitching|showing me cars)|stop trying to sell me|stop showing me (?:cars|vehicles)|(?:i'm|i am) not interested in (?:that|this|the) (?:vehicle|car|truck|suv)|(?:do not|don't) contact me|i(?:'m| am) done shopping|no me interesa (?:ese|este) (?:auto|carro|veh[ií]culo)|deja de intentar venderme|no quiero seguir buscando|no me (?:contactes|contacten)|dejen de venderme)\b/.test(text);
}

/** Both a hard refusal and an explicit deliberation request clear the
 * recommendation context; a casual browsing objection does not. */
export function explicitlyPausesSales(message: string): boolean {
  return explicitlyStopsSales(message) || explicitlyDefersSales(normalized(message)) || explicitlyRequestsHuman(normalized(message));
}

/** After a pause, only an explicit fresh shopping request resumes search.
 * This is best-effort within the bounded, caller-provided chat history. */
export function explicitlyResumesSales(message: string): boolean {
  const text = normalized(message);
  return !explicitlyPausesSales(text) && /^(?:please\s+|actually,?\s+|okay,?\s+|now\s+)?(?:start (?:a )?new search|start over|resume (?:my |the )?search|(?:find|show|recommend) me\b|(?:find|show|recommend) (?:an?|some|other|another|cars|trucks|suvs|vehicles)\b|(?:i (?:want|need|am looking for)|i'm looking for) (?:an?|some|another|a different)\b|let's (?:keep shopping|start over|look for)\b)/.test(text);
}

export function salesContextAfterStop(history: string[]): { history: string[]; paused: boolean } {
  let lastStop = -1;
  for (let i = 0; i < history.length; i++) {
    if (explicitlyPausesSales(history[i])) lastStop = i;
  }
  if (lastStop < 0) return { history, paused: false };
  const recent = history.slice(lastStop + 1);
  const resumeAt = recent.findIndex(explicitlyResumesSales);
  // Educational questions and acknowledgments made while paused must not
  // become vehicle requirements when a shopper starts a new search.
  return { history: resumeAt < 0 ? [] : recent.slice(resumeAt), paused: resumeAt < 0 };
}

export function resolveTorqueSalesGuidance(input: {
  message: string;
  paused: boolean;
  hasBattle: boolean;
}): TorqueSalesGuidance | null {
  const text = normalized(input.message);
  if (explicitlyStopsSales(text)) {
    if (/^(?:no gracias|no me interesa|no quiero seguir buscando|no me (?:contactes|contacten)|deja de intentar venderme|dejen de venderme)\b/i.test(text)) return {
      kind: "STOPPED", responseLanguage: "es-MX",
      answer: "Entendido. Dejaré de recomendarte vehículos en esta búsqueda. Si más adelante quieres buscar de nuevo, tú decides." + (/no me (?:contactes|contacten)/.test(text) ? " Esto solo detiene esta búsqueda; no cambia tus preferencias de contacto fuera del chat." : ""),
    };
    return {
      kind: "STOPPED",
      answer: "Understood. I'll stop recommending vehicles in this search. If you ever want to start over, it's entirely up to you. You won't need to justify your decision." + (/\b(?:do not|don't) contact me\b/.test(text)
        ? " This pauses this chat search only; it does not change any outside contact preferences or CRM records." : ""),
    };
  }

  if (explicitlyRequestsHuman(text)) return {
    kind: "HUMAN_REQUEST",
    answer: "Absolutely. I'll stop the automated sales questions here. I can't directly transfer this chat or confirm a salesperson has received it. If you choose to continue with a person, use the dealership's confirmed contact channel. No contact request has been sent.",
  };

  const deferral = deferredSalesGuidance(text);
  if (deferral) return deferral;

  if (!input.hasBattle && isTorqueDrivetrainEducation(text)) return {
    kind: "DRIVETRAIN_EDUCATION",
    answer: "AWD and 4WD both can deliver power to all four wheels, but their designs vary. AWD is often automatic and useful for changing road traction. 4WD often offers driver-selectable modes for rough or loose terrain; some systems have low range and some do not. Neither improves braking grip by itself. Check the exact vehicle's drivetrain and owner’s manual; I won't assume a particular model has either system."
  };

  // Preserve exact-VIN comparison and explicit search routes. General education
  // may answer a direct question, but never substitute for a shopping request.
  const activeShopping = /\b(?:find|show|search for|recommend|compare|list)\s+(?:me\s+|us\s+|the\s+|a\s+|an\s+|some\s+|other\s+|another\s+|new\s+|used\s+|available\s+|\d+\s+)*(?:cars?|vehicles?|trucks?|suvs?|sedans?|options|inventory|vins?)\b/.test(text)
    || /\b(?:find me|show me|search (?:the )?inventory|compare)\b/.test(text)
    || /^(?:please\s+)?(?:find|show|search for|recommend|list)\b/.test(text);
  const explicitVinOrLink = /\b[A-HJ-NPR-Z0-9]{17}\b/i.test(input.message) || /https?:\/\//i.test(input.message);
  if (!input.hasBattle && !activeShopping && !explicitVinOrLink && !(input.paused && explicitlyResumesSales(text))) {
    if (/\b(?:qu[eé] incluye|c[oó]mo se calcula) (?:el )?precio final\b/.test(text)) return {
      kind: "OUT_THE_DOOR_EDUCATION", responseLanguage: "es-MX",
      answer: "El precio anunciado no siempre es el total a pagar. Pide una cotización por escrito con el precio del vehículo, impuestos, registro, cargos del concesionario y productos opcionales. No puedo confirmar el total sin una cotización del concesionario. Si tienes un límite de presupuesto, compáralo con el total, no solo con el precio anunciado.",
    };
    const urgency = /\b(?:buy|sign|decide)\s+today\b/.test(text) &&
      /\b(?:deal|offer|price|incentive)\b/.test(text) &&
      /\b(?:disappear|expires?|ends?|lose|gone|last chance|have to|must|only today)\b/.test(text);
    if (urgency) return {
      kind: "URGENCY_CHECK",
      answer: "I can't confirm that deadline from a verbal claim alone. Ask for the written offer, its expiration date, eligibility conditions and what actually changes after the deadline. A genuine deadline can exist, but you decide when you're ready; there's no reason to rush based on an unverified claim.",
    };

    const paymentTopic = /\b(?:monthly payments?|payments? per month|monthly car payment|car payments?|apr|loan term)\b/.test(text) ||
      /\$\s*\d[\d,.]*\s*(?:\/\s*mo(?:nth)?\b|per month\b|a month\b)/.test(text);
    const explicitQuestionOrObjection = /\?|\b(?:how (?:does|do|can|much)|what (?:affects|determines|changes)|explain|(?:don'?t|do not) want|too (?:high|expensive)|(?:i'm|i am) not paying|can'?t afford)\b/.test(text);
    if (paymentTopic && explicitQuestionOrObjection && /\b(?:i can get|i could get|for (?:that|the same))\b/.test(text)) return {
      kind: "PAYMENT_EDUCATION",
      answer: "Fair. We can look at what you're getting for the payment rather than argue brands. A payment depends on the vehicle, trade, down payment, APR and term, so I can't verify that offer or guarantee a payment. Is your monthly ceiling firm, or is the main concern getting enough value for that amount?",
    };
    if (paymentTopic && explicitQuestionOrObjection) return {
      kind: "PAYMENT_EDUCATION",
      answer: "I understand wanting to stay within a comfortable monthly payment. The payment depends on the amount financed (including taxes and fees if financed), down payment or trade-in equity, APR and loan term. A longer term can lower the monthly payment but increase total interest. I can't confirm a payment or lender approval from a listing. If you want to keep shopping, we can compare lower-priced options or review an itemized written quote with the lender's actual terms.",
    };

    const otdTopic = /\b(?:out[- ]the[- ]door|otd|final price|total purchase price|advertised price|hidden fees|dealer fees)\b/.test(text);
    if (otdTopic && /\?|\b(?:explain|what (?:does|should|is)|why|difference between|watch for)\b/.test(text)) return {
      kind: "OUT_THE_DOOR_EDUCATION",
      answer: "An advertised price isn't necessarily the out-the-door total. The total can include applicable taxes, title and registration charges, dealer fees and any selected add-ons; incentives may have eligibility conditions. Ask for an itemized written quote showing the complete total and which charges are optional. I won't treat a listing price as proof that the final amount is within your budget.",
    };
  }

  if (!activeShopping && !explicitVinOrLink && !(input.paused && explicitlyResumesSales(text))) {
    const additional = resolveAdditionalSalesObjection(text);
    // An acknowledgment following a pause still receives the explicit pause response.
    if (additional && !(input.paused && additional.kind === "COURTESY")) return additional;
    const process = resolveSalesProcessQuestion(text);
    if (process) return process;
  }

  if (input.paused && !explicitlyResumesSales(text)) return {
    kind: "PAUSED",
    answer: "No problem. I'll keep the vehicle search paused. If you decide to start a new search, tell me what you'd like to look for.",
  };
  return null;
}
