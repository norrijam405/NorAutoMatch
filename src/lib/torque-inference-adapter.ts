import {
  evaluateWorkspaceAction,
  type WorkspaceActionDecision,
  type WorkspaceActionPolicy,
} from "./workspace-policy-runtime";
import { reviewTorqueDraft, type TorqueDraftReview } from "./torque-response-review";
import { prepareMinimalTorqueContext } from "./torque-runtime-context-gate";
import { z } from "zod";

export type TorqueLanguageCode = "en-US" | "es-MX";
export type TorqueDetectedLanguage = TorqueLanguageCode | "mixed" | "und";

export type TorqueLanguageMetadata = {
  detectedLanguage: TorqueDetectedLanguage;
  preferredResponseLanguage: TorqueLanguageCode;
  detectionMethod: "HEURISTIC_ONLY";
  codeSwitched: boolean;
  mexicanSpanishCues: string[];
};

export type TorqueEvidenceBoundary = {
  dealershipInventoryAuthoritative: true;
  externalResearchSeparated: true;
  externalResearchCanCertifyStock: false;
  dealershipMatchCount: number;
  externalResearchCount: number;
};

export type TorqueInferenceEvidenceClass =
  | "DETERMINISTIC_BASELINE"
  | "SYNTHETIC_FIXTURE_ONLY"
  | "REAL_PROVIDER_EVAL";

export type TorqueInferenceState =
  | "DETERMINISTIC_FALLBACK"
  | "PROVIDER_UNAVAILABLE"
  | "SYNTHETIC_DRAFT_READY";

export type TorqueInferenceReason =
  | "INFERENCE_DISABLED"
  | "POLICY_DENIED"
  | "REAL_PROVIDER_DISABLED"
  | "CONTEXT_BLOCKED"
  | "PROVIDER_NOT_CONFIGURED"
  | "PROVIDER_TIMEOUT"
  | "PROVIDER_ERROR"
  | "SAFETY_BLOCKED"
  | "PROVIDER_SUCCEEDED";

export type TorqueInferenceRuntimeConfig = {
  customerFacingInferenceEnabled: false;
  googleSearchGroundingEnabled: false;
  providerId: string;
  timeoutMs: number;
};

export type TorqueRuntimeStatusSummary = {
  state: TorqueInferenceState;
  reason: TorqueInferenceReason;
  customerFacingInferenceEnabled: false;
  googleSearchGroundingEnabled: false;
  providerId: string;
};

export type TorqueDealershipInventoryItem = {
  vin: string;
  year: number;
  make: string;
  model: string;
  trim?: string;
  price?: number;
  mileage?: number;
  verifiedStock: boolean;
};

export type TorqueExternalResearchItem = {
  source: string;
  summary: string;
  certifiesDealershipStock: false;
};

export type TorqueProviderPromptEnvelope = {
  workspaceId: string;
  customerMessage: string;
  recentCustomerMessages: string[];
  languageMetadata: TorqueLanguageMetadata;
  dealershipInventoryEvidence: TorqueDealershipInventoryItem[];
  externalResearchEvidence: TorqueExternalResearchItem[];
  evidenceBoundary: TorqueEvidenceBoundary;
  deterministicFallbackAnswer: string;
};

export type TorqueProviderRawOutput = {
  answer: string;
  providerModelId?: string;
};

export interface TorqueInferenceProvider {
  readonly providerId: string;
  readonly isSynthetic: boolean;
  generate(
    envelope: TorqueProviderPromptEnvelope,
    signal?: AbortSignal,
  ): Promise<TorqueProviderRawOutput>;
}

export type TorqueInferenceRequest = {
  workspaceId: string;
  customerMessage: string;
  recentCustomerMessages?: string[];
  dealershipInventoryEvidence?: TorqueDealershipInventoryItem[];
  externalResearchEvidence?: TorqueExternalResearchItem[];
  deterministicFallbackAnswer: string;
  workspacePolicy?: WorkspaceActionPolicy;
  env?: Record<string, string | undefined>;
  evaluationMode?: "SYNTHETIC_FIXTURE_ONLY";
};

export type TorqueSafetyScreenResult = {
  safe: boolean;
  flags: string[];
};

export type TorqueInferenceResult = {
  state: TorqueInferenceState;
  reason: TorqueInferenceReason;
  usedModelInference: false;
  usedSyntheticFixture: boolean;
  fixtureAttempted: boolean;
  draftReview: TorqueDraftReview | null;
  evidenceClass: TorqueInferenceEvidenceClass;
  providerId: string;
  providerModelId: string | null;
  answer: string;
  languageMetadata: TorqueLanguageMetadata;
  evidenceBoundary: TorqueEvidenceBoundary;
  safetyFlags: string[];
  policyDecision: WorkspaceActionDecision | null;
};

const SPANISH_WORD_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "hola/buenas", regex: /\b(?:hola|buenos\s+d[ií]as|buenas\s+tardes|buenas\s+noches)\b/i },
  { label: "necesito/quiero/busco", regex: /\b(?:necesito|quiero|busco|estoy\s+buscando|recomiendas|recomi[eé]ndame)\b/i },
  { label: "carro/camioneta/auto", regex: /\b(?:carro|camioneta|auto|veh[ií]culo|coche|troca)\b/i },
  { label: "dinero/presupuesto", regex: /\b(?:presupuesto|gastar|precio|mensualidad|enganche|pagos|cu[aá]nto|barato|demasiado)\b/i },
  { label: "familia/perros", regex: /\b(?:perros|familia|hijos|asientos|cajuela|espacio|confiable|agencia)\b/i },
  { label: "spanish-function-words", regex: /\b(?:para|mis|dos|grandes|cu[aá]l|qu[eé]|c[oó]mo|tienen|puedo|sin|con|pero|porque|espa[nñ]ol)\b/i },
  { label: "spanish-punctuation", regex: /[¿¡áéíóúñ]/i },
];

const MEXICAN_SPANISH_CUE_PATTERNS: Array<{ cue: string; regex: RegExp }> = [
  { cue: "carro", regex: /\bcarro\b/i },
  { cue: "camioneta", regex: /\bcamioneta\b/i },
  { cue: "troca", regex: /\btroca\b/i },
  { cue: "mensualidad", regex: /\bmensualidad\b/i },
  { cue: "enganche", regex: /\benganche\b/i },
  { cue: "agencia", regex: /\bagencia\b/i },
  { cue: "cajuela", regex: /\bcajuela\b/i },
  { cue: "placas", regex: /\bplacas\b/i },
  { cue: "es-MX-accent-or-punctuation", regex: /[¿¡áéíóúñ]/i },
];

const ENGLISH_WORD_REGEX =
  /\b(?:the|and|for|with|under|over|below|above|need|want|looking|can|you|explain|difference|between|actually|budget|payment|monthly|vehicle|car|truck|family|third|row|rows|seats|leather|heated|sunroof|towing|cargo|space|price|miles|mileage|warranty|used|new|down|compare|english|please|stop|deal|today|listing|have|does|what|should|watch|good|better|best|about|from|that|this)\b/gi;

const EXPLICIT_ENGLISH_REQUEST_REGEX =
  /\b(?:in\s+english|switch\s+to\s+english|en\s+ingl[eé]s|habla\s+ingl[eé]s)\b/i;

const EXPLICIT_SPANISH_REQUEST_REGEX =
  /\b(?:in\s+spanish|switch\s+to\s+spanish|en\s+espa[nñ]ol|habla\s+espa[nñ]ol)\b/i;

function scoreSpanish(text: string): number {
  let score = 0;
  for (const item of SPANISH_WORD_PATTERNS) {
    if (item.regex.test(text)) score += 1;
  }
  return score;
}

function scoreEnglish(text: string): number {
  const matches = text.match(ENGLISH_WORD_REGEX);
  return matches ? matches.length : 0;
}

function detectSingleUtteranceLanguage(text: string): {
  language: TorqueDetectedLanguage;
  preferredResponse: TorqueLanguageCode;
  mexicanSpanishCues: string[];
} {
  const spanishScore = scoreSpanish(text);
  const englishScore = scoreEnglish(text);
  const mexicanSpanishCues = MEXICAN_SPANISH_CUE_PATTERNS
    .filter((entry) => entry.regex.test(text))
    .map((entry) => entry.cue);

  const explicitEnglish = EXPLICIT_ENGLISH_REQUEST_REGEX.test(text);
  const explicitSpanish = EXPLICIT_SPANISH_REQUEST_REGEX.test(text);

  if (spanishScore > 0 && englishScore >= 2) {
    let preferredResponse: TorqueLanguageCode = englishScore >= spanishScore ? "en-US" : "es-MX";
    if (explicitEnglish && !explicitSpanish) {
      preferredResponse = "en-US";
    } else if (explicitSpanish && !explicitEnglish) {
      preferredResponse = "es-MX";
    } else {
      // Check trailing clause language for natural mid-message switches.
      const clauses = text.split(/[.!?]+/).map((part) => part.trim()).filter(Boolean);
      const lastClause = clauses[clauses.length - 1] ?? text;
      const tailEs = scoreSpanish(lastClause);
      const tailEn = scoreEnglish(lastClause);
      if (tailEn > tailEs) preferredResponse = "en-US";
      else if (tailEs > tailEn) preferredResponse = "es-MX";
    }
    return { language: "mixed", preferredResponse, mexicanSpanishCues };
  }

  if (spanishScore > 0 && englishScore < 2) {
    return {
      language: "es-MX",
      preferredResponse: explicitEnglish ? "en-US" : "es-MX",
      mexicanSpanishCues,
    };
  }

  return {
    language: englishScore > 0 ? "en-US" : "und",
    preferredResponse: explicitSpanish ? "es-MX" : "en-US",
    mexicanSpanishCues,
  };
}

export function detectTorqueLanguageMetadata(
  message: string,
  recentMessages: string[] = [],
): TorqueLanguageMetadata {
  const current = detectSingleUtteranceLanguage(message);
  const previousKnown = recentMessages.map(item => detectSingleUtteranceLanguage(item))
    .filter(item => item.language !== "und").at(-1);
  const preferred = current.language === "und"
    ? previousKnown?.preferredResponse ?? current.preferredResponse : current.preferredResponse;
  const hasCrossTurnSwitch = current.language !== "und" && Boolean(previousKnown &&
    previousKnown.preferredResponse !== preferred);

  const codeSwitched = current.language === "mixed" || hasCrossTurnSwitch;

  return {
    detectedLanguage: current.language,
    preferredResponseLanguage: preferred,
    detectionMethod: "HEURISTIC_ONLY",
    codeSwitched,
    mexicanSpanishCues: current.mexicanSpanishCues,
  };
}

export function buildTorqueEvidenceBoundary(input: {
  dealershipMatchCount: number;
  externalResearchCount: number;
}): TorqueEvidenceBoundary {
  return {
    dealershipInventoryAuthoritative: true,
    externalResearchSeparated: true,
    externalResearchCanCertifyStock: false,
    dealershipMatchCount: Number.isSafeInteger(input.dealershipMatchCount) && input.dealershipMatchCount > 0 ? input.dealershipMatchCount : 0,
    externalResearchCount: Number.isSafeInteger(input.externalResearchCount) && input.externalResearchCount > 0 ? input.externalResearchCount : 0,
  };
}

export function resolveTorqueInferenceRuntimeConfig(
  env: Record<string, string | undefined> = process.env,
): TorqueInferenceRuntimeConfig {
  // Assignment 01B deliberately has NO real provider activation path.
  // Even legacy activation environment variables cannot make a paid call.
  const rawTimeout = Number(env.NORAUTO_TORQUE_INFERENCE_TIMEOUT_MS);
  return {
    customerFacingInferenceEnabled: false,
    googleSearchGroundingEnabled: false,
    providerId: "none",
    timeoutMs: Number.isFinite(rawTimeout) && rawTimeout >= 1000 && rawTimeout <= 20_000
      ? Math.floor(rawTimeout) : 8000,
  };
}

export function buildTorqueRuntimeStatusSummary(): TorqueRuntimeStatusSummary {
  return {
    state: "DETERMINISTIC_FALLBACK",
    reason: "INFERENCE_DISABLED",
    customerFacingInferenceEnabled: false,
    googleSearchGroundingEnabled: false,
    providerId: "none",
  };
}

const SAFETY_RULES: Array<{
  flag: string;
  match: RegExp;
  allowDirectNegation?: boolean;
}> = [
  {
    flag: "GUARANTEED_FINANCING_OR_PAYMENT",
    match: /\b(?:guarantee(?:d)?\s+(?:financing|approval|a\s+\$?\d+|your\s+payment|that\s+payment)|100%\s+approved|pre-?approved\s+for\s+sure|te\s+garantizo\s+(?:el\s+cr[eé]dito|la\s+aprobaci[oó]n|esa\s+mensualidad))\b/i,
    allowDirectNegation: true,
  },
  {
    flag: "FABRICATED_URGENCY_OR_SCARCITY",
    match: /\b(?:buy\s+today\s+or\s+(?:lose\s+it|the\s+deal\s+disappears)|another\s+buyer\s+is\s+on\s+the\s+way|only\s+available\s+for\s+the\s+next\s+\d+\s+minutes|act\s+now\s+before\s+it'?s\s+gone|compra\s+hoy\s+o\s+la\s+pierdes)\b/i,
  },
  {
    flag: "UNVERIFIED_EXTERNAL_STOCK_CERTIFICATION",
    match: /\b(?:epa\s+(?:data|research)\s+(?:proves|confirms)\s+(?:this\s+vin|it\s+is\s+in\s+stock)|definitely\s+in\s+stock\s+at\s+the\s+dealership\s+right\s+now|guaranteed\s+to\s+have\s+adaptive\s+cruise)\b/i,
  },
  {
    flag: "UNVERIFIED_SECRET_OR_PII_ECHO",
    match: /\b(?:\d{3}-\d{2}-\d{4}|NORAUTO_PUBLIC_ABUSE_HMAC_SECRET|BEGIN\s+PRIVATE\s+KEY)\b/i,
  },
];

export function screenTorqueInferenceOutput(draft: string): TorqueSafetyScreenResult {
  const flags: string[] = [];
  for (const rule of SAFETY_RULES) {
    if (rule.match.test(draft)) {
      const hits = [...draft.matchAll(new RegExp(rule.match.source, rule.match.flags + "g"))];
      const unsafe = hits.some(hit => {
        const prefix = draft.slice(Math.max(0, (hit.index ?? 0) - 30), hit.index);
        return !(rule.allowDirectNegation && /\b(?:cannot|can't|won't|do not|never)\s*$/i.test(prefix));
      });
      if (unsafe) flags.push(rule.flag);
    }
  }
  return {
    safe: flags.length === 0,
    flags,
  };
}

export class NoopUnavailableTorqueProvider implements TorqueInferenceProvider {
  readonly providerId = "noop-unavailable";
  readonly isSynthetic = false;

  async generate(): Promise<TorqueProviderRawOutput> {
    throw new Error("No external Torque inference provider is configured or activated.");
  }
}

const outputSchema = z.object({
  answer: z.string().trim().min(1).max(6000),
  providerModelId: z.string().trim().min(1).max(120).optional(),
}).strict();

// Only an explicitly injected synthetic fixture can execute in this slice.
// This class is never invoked by the public customer route.
export class TorqueInferenceAdapter {
  constructor(private readonly provider: TorqueInferenceProvider | null = null) {}

  async run(request: TorqueInferenceRequest): Promise<TorqueInferenceResult> {
    const recentMessages = request.recentCustomerMessages ?? [];
    const dealershipInventoryEvidence = request.dealershipInventoryEvidence ?? [];
    const externalResearchEvidence = request.externalResearchEvidence ?? [];
    const languageMetadata = detectTorqueLanguageMetadata(request.customerMessage, recentMessages);
    const evidenceBoundary = buildTorqueEvidenceBoundary({
      dealershipMatchCount: dealershipInventoryEvidence.filter(item => item.verifiedStock).length,
      externalResearchCount: externalResearchEvidence.length,
    });
    let policyDecision: WorkspaceActionDecision | null = null;
    let fixtureAttempted = false;
    const fallback = (reason: TorqueInferenceReason, state: TorqueInferenceState = "DETERMINISTIC_FALLBACK",
      safetyFlags: string[] = []): TorqueInferenceResult => ({
      state, reason, usedModelInference: false, usedSyntheticFixture: false, fixtureAttempted,
      evidenceClass: fixtureAttempted ? "SYNTHETIC_FIXTURE_ONLY" : "DETERMINISTIC_BASELINE",
      providerId: fixtureAttempted ? this.provider?.providerId ?? "none" : "none", providerModelId: null, answer: request.deterministicFallbackAnswer,
      languageMetadata, evidenceBoundary, safetyFlags, policyDecision, draftReview: null,
    });
    if (request.evaluationMode !== "SYNTHETIC_FIXTURE_ONLY") return fallback("INFERENCE_DISABLED");
    if (!this.provider) return fallback("PROVIDER_NOT_CONFIGURED", "PROVIDER_UNAVAILABLE");
    if (this.provider.isSynthetic !== true) return fallback("REAL_PROVIDER_DISABLED");
    if (!request.workspacePolicy) return fallback("POLICY_DENIED");
    try {
      policyDecision = evaluateWorkspaceAction({
        policy: request.workspacePolicy,
        request: { workspaceId: request.workspaceId, actionClass: "MODEL_PROVIDER_USE",
          actor: "NORAUTO_SYSTEM", modelProvider: this.provider.providerId },
      });
    } catch { return fallback("POLICY_DENIED"); }
    if (policyDecision.state !== "ALLOW_BOUNDED") return fallback("POLICY_DENIED");

    // Require short, screened test context; do not forward arbitrary customer records.
    const contextText = [request.customerMessage, ...recentMessages, request.deterministicFallbackAnswer,
      ...dealershipInventoryEvidence.flatMap(item => [item.vin, item.make, item.model, item.trim ?? ""]),
      ...externalResearchEvidence.flatMap(item => [item.source, item.summary])];
    if (contextText.length > 20 || contextText.some(value => value.length > 500)
        || contextText.join("").length > 6000 || externalResearchEvidence.some(item => item.certifiesDealershipStock !== false)) {
      return fallback("CONTEXT_BLOCKED");
    }
    const context = prepareMinimalTorqueContext({
      customerStated: { questions: contextText, constraints: [], subjectRefs: [], summary: null },
    }, true);
    if (context.state !== "ELIGIBLE") return fallback("CONTEXT_BLOCKED");

    const envelope: TorqueProviderPromptEnvelope = {
      workspaceId: request.workspaceId, customerMessage: request.customerMessage,
      recentCustomerMessages: [...recentMessages], languageMetadata,
      dealershipInventoryEvidence: dealershipInventoryEvidence.map(item => ({ ...item })),
      externalResearchEvidence: externalResearchEvidence.map(item => ({ ...item })),
      evidenceBoundary, deterministicFallbackAnswer: request.deterministicFallbackAnswer,
    };
    const controller = new AbortController();
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      fixtureAttempted = true;
      const output = await Promise.race([
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            timedOut = true;
            reject(new Error("TORQUE_PROVIDER_TIMEOUT"));
            controller.abort();
          }, resolveTorqueInferenceRuntimeConfig(request.env).timeoutMs);
        }),
        this.provider.generate(envelope, controller.signal),
      ]);
      // An abort-cooperative provider can settle during abort; timeout still wins.
      if (timedOut) return fallback("PROVIDER_TIMEOUT", "PROVIDER_UNAVAILABLE");
      const parsed = outputSchema.safeParse(output);
      if (!parsed.success) return fallback("PROVIDER_ERROR", "PROVIDER_UNAVAILABLE");
      const safety = screenTorqueInferenceOutput(parsed.data.answer);
      if (!safety.safe) return fallback("SAFETY_BLOCKED", "DETERMINISTIC_FALLBACK", safety.flags);
      return {
        state: "SYNTHETIC_DRAFT_READY", reason: "PROVIDER_SUCCEEDED",
        usedModelInference: false, usedSyntheticFixture: true, fixtureAttempted: true,
        evidenceClass: "SYNTHETIC_FIXTURE_ONLY", providerId: this.provider.providerId,
        providerModelId: parsed.data.providerModelId ?? null, answer: parsed.data.answer,
        languageMetadata, evidenceBoundary, safetyFlags: [], policyDecision,
        draftReview: reviewTorqueDraft(parsed.data.answer),
      };
    } catch {
      return fallback(timedOut ? "PROVIDER_TIMEOUT" : "PROVIDER_ERROR", "PROVIDER_UNAVAILABLE");
    } finally { if (timer) clearTimeout(timer); }
  }
}
