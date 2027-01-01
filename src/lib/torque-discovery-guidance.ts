import { combinedCustomerSpec, customerSpecSummary } from "./torque-conversation-state";
import type { TorqueSalesInventorySpec } from "./torque-sales-inventory-spec";

export type TorqueDiscoveryGuidance = {
  kind: "VERIFY_VEHICLE_IDENTITY" | "LIFESTYLE_DISCOVERY" | "SEATING_DISCOVERY";
  answer: string;
  responseLanguage: "en-US" | "es-MX";
  salesSpec: TorqueSalesInventorySpec;
  customerRequirements: string[];
};

const explicitIdentity = /\b[A-HJ-NPR-Z0-9]{17}\b|https?:\/\/|\bstock(?:\s+(?:number|no\.?))?\s*[:#-]?\s*(?=[a-z0-9-]*\d)[a-z0-9-]{3,24}\b/i;
const pets = /\b(?:dogs?|perros?|dog crates?|transportadoras?)\b/i;
const petCorrection = /\b(?:no longer (?:have|need)|don'?t (?:have|need)|no (?:tengo|necesito))\b[^.!?;]{0,65}\b(?:dogs?|perros?|dog crates?|transportadoras?)\b/i;
const reset = /\b(?:start over|new search|forget (?:all|everything)|reset my search)\b/i;
const dimensions = /\b\d{1,3}(?:\.\d+)?\s*(?:x|×|by|por)\s*\d{1,3}(?:\.\d+)?\b/i;

// This route is educational/clarifying, not an inventory, measurement, or
// identity verification tool. Existing refusal, journey, VIN and comparison
// handlers retain priority. Keep only narrow, directly observed intents.
export function resolveTorqueDiscovery(input: {
  message: string; history: string[]; paused: boolean; hasBattle: boolean;
}): TorqueDiscoveryGuidance | null {
  const { message, history, paused, hasBattle } = input;
  if (paused || hasBattle || explicitIdentity.test(message)) return null;
  const text = message.toLowerCase().replace(/[‘’]/g, "'");
  const spec = combinedCustomerSpec(history, message);
  const guidance = (kind: TorqueDiscoveryGuidance["kind"], answer: string, responseLanguage: TorqueDiscoveryGuidance["responseLanguage"] = "en-US"): TorqueDiscoveryGuidance =>
    ({ kind, answer, responseLanguage, salesSpec: spec, customerRequirements: customerSpecSummary(spec) });

  const spanishExact = /^(?:¿\s*)?(?:este|esta|ese|esa)\s+(?:auto|carro|veh[ií]culo|camioneta|suv)\b/i.test(text) &&
    /\b(?:tiene|incluye|cuenta con)\b/i.test(text) &&
    /\b(?:asientos?|quemacocos|techo solar|control de crucero|tercera fila|bater[ií]a|equipamiento)\b/i.test(text);
  if (spanishExact) return guidance("VERIFY_VEHICLE_IDENTITY",
    "El equipamiento puede variar incluso dentro del mismo modelo. No tengo identificado el vehículo exacto, así que no puedo confirmarlo. ¿Puedes compartir el VIN o la publicación del concesionario? Revisaremos la evidencia específica y lo que aún falte verificar.", "es-MX");

  const exactQuestion = /^(?:does|did|is|has|can you (?:verify|confirm|check))\b/i.test(text) &&
    /\b(?:this|that|the exact|the specific|this exact)\s+(?:(?:used|new)\s+)?(?:car|vehicle|suv|truck|sedan|listing)\b/i.test(text) &&
    /\b(?:have|has|equipped|include|heated seats?|adaptive cruise|third[- ]row|battery|sunroof|leather|equipment|features?)\b/i.test(text) &&
    !/\b(?:find|show|recommend|compare|search)\b/i.test(text);
  if (exactQuestion) return guidance("VERIFY_VEHICLE_IDENTITY",
    "Equipment can vary even between vehicles of the same model and trim. I haven't identified the exact vehicle from this question, so I can't confirm those features. Could you share its VIN or the dealership's listing? I'll use vehicle-specific evidence and flag anything still unverified.");

  const asksSpanish = /\b(?:seguir|continuar|responder|hablar) en espa[nñ]ol\b/i.test(text);
  const asksEnglish = /\b(?:in english|speak english)\b/i.test(text);
  const spanish = !asksEnglish && (asksSpanish || /\b(?:busco|necesito|quiero|tengo)\b/i.test(text) && /\b(?:perros?|transportadoras?)\b/i.test(text));
  // Prior pet context is only used for the explicit language-switch request;
  // ordinary new searches do not inherit this conversational prompt.
  const scopedHistory = [...history, message].slice(-10);
  let petContext = false;
  let measured = false;
  for (const turn of scopedHistory) {
    if (reset.test(turn) || petCorrection.test(turn)) { petContext = false; measured = false; continue; }
    if (pets.test(turn)) petContext = true;
    if (petContext && dimensions.test(turn)) measured = true;
  }
  if (petContext && (pets.test(text) && !petCorrection.test(text) || asksSpanish || dimensions.test(text) && history.length > 0 && pets.test(history[history.length - 1])) &&
      !/\b(?:compare|versus|vs\.?|between)\b/i.test(text)) {
    const ceiling = spec.maxPrice?.value;
    const budget = ceiling ? (spanish ? `Tengo presente tu límite de $${ceiling.toLocaleString("en-US")}.` : `I'll keep your $${ceiling.toLocaleString("en-US")} limit in mind.`) : "";
    if (spanish) {
      return guidance("LIFESTYLE_DISCOVERY", [budget,
        measured
          ? "Gracias por las medidas. Aún habría que verificar el espacio de carga y la abertura del vehículo exacto. ¿Necesitas conservar todos los asientos de pasajeros en uso?"
          : "Para tus perros, conviene comprobar el espacio de carga y la abertura con las medidas del vehículo exacto, sin asumir que caben. ¿Viajan en transportadoras? Si es así, ¿qué tamaño tienen?",
      ].filter(Boolean).join(" "), "es-MX");
    }
    return guidance("LIFESTYLE_DISCOVERY", [budget,
      measured
        ? "Thanks for the dimensions. We still need the exact vehicle's usable cargo space and opening. Do you need all passenger seats available while carrying the dogs?"
        : "Let's check usable cargo space and the opening on the exact vehicle before assuming the dogs fit. Do they travel in crates, and if so, what size are they?",
    ].filter(Boolean).join(" "));
  }

  if (/\b(?:carry|haul|transport)\s+(?:my\s+)?(?:work\s+)?tools\b/i.test(text) &&
      /\b(?:kids?|children|passengers?)\b/i.test(text) &&
      !spec.bodyType && !spec.bodyTypeAlternatives) {
    const budget = spec.maxPrice ? `I'll keep your $${spec.maxPrice.value.toLocaleString("en-US")} ceiling in mind. ` : "";
    return guidance("LIFESTYLE_DISCOVERY", budget + "You need space for tools and passengers. A truck bed or enclosed SUV cargo area may work differently depending on the load. Do your tools need to stay enclosed and secured while passenger seating is in use?");
  }
  if (spec.seatingCapacity && spec.seatingCapacity.value >= 6 && spec.maxPrice &&
      /\b(?:seats?|passengers?|people)\b/i.test(text) &&
      !spec.bodyType && !spec.bodyTypeAlternatives && !spec.model && !spec.make &&
      /\b(?:non-negotiable|must|need|required)\b/i.test(text)) {
    return guidance("SEATING_DISCOVERY", `I'll keep both limits: at least ${spec.seatingCapacity.value} seats and up to $${spec.maxPrice.value.toLocaleString("en-US")}. The exact seating layout needs verification. Are you open to a minivan as well as an SUV?`);
  }
  return null;
}
