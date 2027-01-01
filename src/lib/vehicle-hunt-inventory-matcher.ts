import type { Vehicle } from "./inventory";
import type { TorqueRequirementPriority, TorqueSalesInventorySpec } from "./torque-sales-inventory-spec";
import type { VehicleHuntCandidate } from "./vehicle-hunt";
import { isSuvCandidate, suvCategoryEvidence } from "./torque-suv-model-knowledge";

export type SalesSpecVehicleEvaluation = {
  vehicle: Vehicle;
  fit: "EXACT" | "STRONG" | "NEAR";
  reasons: string[];
  compromises: string[];
  hardMisses: number;
  softMisses: number;
};

export function rankVehiclesForSalesSpec(input: {
  requirements: TorqueSalesInventorySpec;
  vehicles: Vehicle[];
  limit?: number;
  strictMustHaves?: boolean;
}): SalesSpecVehicleEvaluation[] {
  // Search the entire verified dealer catalog before returning the requested top matches.
  const limit = Math.max(1, Math.min(input.limit ?? 12, 2_000));
  const fitRank = { EXACT: 0, STRONG: 1, NEAR: 2 };

  return input.vehicles
    .filter((vehicle) => identityRequirementsMatch(input.requirements, vehicle))
    .map((vehicle) => {
      const evaluation = evaluateVehicle(input.requirements, vehicle);
      return {
        vehicle,
        fit: classifyFit(evaluation),
        reasons: evaluation.reasons,
        compromises: evaluation.compromises,
        hardMisses: evaluation.hardMisses,
        softMisses: evaluation.softMisses,
      };
    })
    .filter((entry) => input.strictMustHaves ? entry.hardMisses === 0 : entry.hardMisses <= 2)
    .sort((a, b) => {
      const fitDelta = fitRank[a.fit] - fitRank[b.fit];
      if (fitDelta !== 0) return fitDelta;
      const hardDelta = a.hardMisses - b.hardMisses;
      if (hardDelta !== 0) return hardDelta;
      const softDelta = a.softMisses - b.softMisses;
      if (softDelta !== 0) return softDelta;
      return a.vehicle.price - b.vehicle.price;
    })
    .slice(0, limit);
}

export function matchVehicleHuntToLocalInventory(input: {
  requirements: TorqueSalesInventorySpec;
  vehicles: Vehicle[];
  observedAt?: string;
  sourceLabel?: string;
}): VehicleHuntCandidate[] {
  const observedAt = input.observedAt ?? new Date().toISOString();
  const sourceLabel = input.sourceLabel ?? "Orr Nissan West";
  if (Number.isNaN(Date.parse(observedAt))) throw new Error("Hunt inventory match requires a valid observation time.");

  return rankVehiclesForSalesSpec({
    requirements: input.requirements,
    vehicles: input.vehicles.filter((vehicle) => /^[A-HJ-NPR-Z0-9]{17}$/i.test(vehicle.id)),
    limit: 12,
  }).map((entry) => ({
    vin: entry.vehicle.id.toUpperCase(),
    sourceScope: "LOCAL_STORE",
    sourceLabel,
    observedAt,
    fit: entry.fit,
    verified: true,
    reasons: entry.reasons,
    compromises: entry.compromises,
  }));
}

function classifyFit(evaluation: Omit<SalesSpecVehicleEvaluation, "vehicle" | "fit">): VehicleHuntCandidate["fit"] {
  if (evaluation.hardMisses === 0 && evaluation.softMisses === 0) return "EXACT";
  if (evaluation.hardMisses === 0 && evaluation.softMisses <= 2) return "STRONG";
  return "NEAR";
}

function evaluateVehicle(
  spec: TorqueSalesInventorySpec,
  vehicle: Vehicle,
): Omit<SalesSpecVehicleEvaluation, "vehicle" | "fit"> {
  const result: Omit<SalesSpecVehicleEvaluation, "vehicle" | "fit"> = { reasons: [], compromises: [], hardMisses: 0, softMisses: 0 };

  compareText(result, spec.make, vehicle.make, "make");
  compareText(result, spec.model, vehicle.model, "model");
  compareYear(result, spec.modelYear, vehicle.year);
  compareText(result, spec.trim, vehicle.trim, "trim", true);
  compareText(result, spec.condition, vehicle.condition ?? "", "condition");
  if (spec.bodyTypeAlternatives) {
    const type = vehicle.type.toLowerCase();
    if (/suv|crossover|cross-over|sport\s*utility|minivan|mini-van|van/.test(type)) {
      result.reasons.push("customer accepts SUV or minivan");
    } else {
      priorityMiss(result, spec.bodyTypeAlternatives.priority, "neither SUV nor minivan");
    }
  }
  if (spec.bodyType) {
    const type = vehicle.type.toLowerCase();
    const match = spec.bodyType.value === "TRUCK" ? /truck|pickup/.test(type)
      : spec.bodyType.value === "SEDAN" ? /sedan/.test(type)
      : spec.bodyType.value === "MINIVAN" ? /minivan|mini-van|van/.test(type)
      : isSuvCandidate(vehicle);
    if (match) result.reasons.push(spec.bodyType.value === "SUV" ? suvCategoryEvidence(vehicle) : "body style: " + spec.bodyType.value.toLowerCase());
    else priorityMiss(result, spec.bodyType.priority, "body style mismatch");
  }
  compareMax(result, spec.maxPrice, vehicle.price, "price");
  if (spec.maxMileage && vehicle.mileageVerified === false) {
    priorityMiss(result, spec.maxMileage.priority, "mileage not verified by source");
  } else {
    compareMax(result, spec.maxMileage, vehicle.mileage, "mileage");
  }
  compareText(result, spec.exteriorColor, vehicle.exteriorColor ?? vehicle.accent ?? "", "exterior color", true);
  compareText(result, spec.interiorColor, vehicle.interiorColor ?? "", "interior color", true);
  compareText(result, spec.drivetrain, vehicle.drivetrain, "drivetrain", true);
  if (spec.engine?.value === "V6") {
    // Never infer cylinders from model/trim; require engine data on this VIN.
    const evidence = (vehicle.engine ?? "").toLowerCase();
    if (/\bv\s*[- ]?6\b|\b6\s*cyl(?:inder)?s?\b/.test(evidence)) result.reasons.push("verified V6 engine");
    else priorityMiss(result, spec.engine.priority, "V6 engine not verified by source");
  } else compareText(result, spec.engine, vehicle.engine ?? "", "engine", true);
  compareText(result, spec.transmission, vehicle.transmission ?? "", "transmission", true);
  compareText(result, spec.fuelType, vehicle.fuelType ?? "", "fuel type", true);

  const searchable = [
    vehicle.trim,
    vehicle.type,
    vehicle.drivetrain,
    vehicle.exteriorColor,
    vehicle.interiorColor,
    vehicle.engine,
    vehicle.transmission,
    ...(vehicle.features ?? []),
  ].filter((value): value is string => Boolean(value)).join(" ").toLowerCase();

  // A trim or model name is NOT evidence of fitted seat material. Only
  // features explicitly reported against this dealer VIN may satisfy
  // an equipment MUST_HAVE. Descriptive marketing text is not a spec.
  compareListedEquipment(result, spec.interiorMaterial, vehicle.features ?? [], "interior material");
  compareSearchable(result, spec.cabStyle, searchable, "cab style", true);
  compareSearchable(result, spec.bedLength, searchable, "bed length", true);
  compareSearchable(result, spec.seatingLayout, searchable, "seating layout", true);

  for (const requirement of spec.packages) compareSearchable(result, requirement, searchable, "package", true);
  for (const requirement of spec.features) compareListedEquipment(result, requirement, vehicle.features ?? [], "feature");
  for (const exclusion of spec.exclusions) compareExclusion(result, exclusion.priority, exclusion.value, searchable);

  return result;
}

function priorityMiss(result: Omit<SalesSpecVehicleEvaluation, "vehicle" | "fit">, priority: TorqueRequirementPriority, label: string) {
  result.compromises.push(label);
  if (priority === "MUST_HAVE") result.hardMisses += 1;
  else result.softMisses += 1;
}

function compareText(
  result: Omit<SalesSpecVehicleEvaluation, "vehicle" | "fit">,
  requirement: { value: unknown; priority: TorqueRequirementPriority } | undefined,
  actual: string,
  label: string,
  fuzzy = false,
) {
  if (!requirement) return;
  const expected = normalize(String(requirement.value));
  const actualNormalized = normalize(actual);
  const matches = fuzzy
    ? Boolean(actualNormalized && expected) && (actualNormalized.includes(expected) || expected.includes(actualNormalized))
    : actualNormalized === expected;
  if (matches) result.reasons.push(label + ": " + String(requirement.value));
  else priorityMiss(result, requirement.priority, label + " mismatch");
}

function compareYear(
  result: Omit<SalesSpecVehicleEvaluation, "vehicle" | "fit">,
  requirement: { value: number | { min?: number; max?: number }; priority: TorqueRequirementPriority } | undefined,
  actual: number,
) {
  if (!requirement) return;
  const value = requirement.value;
  const matches = typeof value === "number"
    ? actual === value
    : (value.min === undefined || actual >= value.min) && (value.max === undefined || actual <= value.max);
  if (matches) result.reasons.push("model year: " + actual);
  else priorityMiss(result, requirement.priority, "model year mismatch");
}

function compareMax(
  result: Omit<SalesSpecVehicleEvaluation, "vehicle" | "fit">,
  requirement: { value: number; priority: TorqueRequirementPriority } | undefined,
  actual: number,
  label: string,
) {
  if (!requirement) return;
  if (actual <= requirement.value) result.reasons.push(label + " within limit");
  else priorityMiss(result, requirement.priority, label + " exceeds limit");
}

function compareSearchable(
  result: Omit<SalesSpecVehicleEvaluation, "vehicle" | "fit">,
  requirement: { value: unknown; priority: TorqueRequirementPriority } | undefined,
  searchable: string,
  label: string,
  fuzzy = false,
) {
  if (!requirement) return;
  const raw = String(requirement.value);
  const needles = aliases(raw);
  const matches = needles.some((needle) => {
    const normalizedNeedle = normalize(needle);
    const normalizedHaystack = normalize(searchable);
    return fuzzy
      ? Boolean(normalizedNeedle && normalizedHaystack) && (normalizedHaystack.includes(normalizedNeedle) || normalizedNeedle.includes(normalizedHaystack))
      : Boolean(normalizedNeedle) && normalizedHaystack.includes(normalizedNeedle);
  });
  if (matches) result.reasons.push(label + ": " + raw);
  else priorityMiss(result, requirement.priority, "no source evidence for " + label + ": " + raw);
}

/**
 * VIN-associated dealer feature labels can establish that a feature is LISTED,
 * not physically certified. Never infer equipment from a trim name or model.
 * Distinguish genuine leather from leatherette/synthetic/vegan seating.
 */
function compareListedEquipment(
  result: Omit<SalesSpecVehicleEvaluation, "vehicle" | "fit">,
  requirement: { value: unknown; priority: TorqueRequirementPriority } | undefined,
  listedFeatures: string[],
  label: string,
) {
  if (!requirement) return;
  const requested = normalize(String(requirement.value));
  const listed = listedFeatures.filter((item): item is string => typeof item === "string");
  const matches = listed.some(item => {
    const name = normalize(item);
    if (requested === "leather" || requested === "leatherseating") {
      // Synthetic leather and explicitly partial materials must not be
      // presented as proof of genuine leather seats.
      return /\bleather\b/i.test(item) &&
        !/leatherette|synthetic|vegan|artificial|faux|leather[- ]?appointed|leather[- ]?trimmed|leather[- ]?wrapped/i.test(item) &&
        /seat|upholstery|interior/i.test(item);
    }
    if (requested === "thirdrow" || requested === "adaptivecruisecontrol") {
      // A listed feature must be affirmative, not an unavailable/optional
      // equipment label. This does not certify physical installation.
      if (/\b(?:no|not|without|delete[ds]?|unavailable|optional|preparation|prep|ready|capable)\b/i.test(item)) return false;
    }
    const alternatives = aliases(String(requirement.value));
    return alternatives.some(term => {
      const needle = normalize(term);
      return needle.length > 0 && name.includes(needle);
    });
  });
  if (matches) result.reasons.push("dealer-listed " + label + ": " + String(requirement.value));
  else priorityMiss(result, requirement.priority, "no VIN-listed equipment evidence for " + label + ": " + String(requirement.value));
}

function compareExclusion(
  result: Omit<SalesSpecVehicleEvaluation, "vehicle" | "fit">,
  priority: TorqueRequirementPriority,
  value: unknown,
  searchable: string,
) {
  const raw = String(value);
  if (aliases(raw).some((needle) => normalize(searchable).includes(normalize(needle)))) {
    priorityMiss(result, priority, "excluded item present: " + raw);
  } else {
    result.reasons.push("exclusion clear: " + raw);
  }
}

function aliases(value: string) {
  const normalized = normalize(value);
  const map: Record<string, string[]> = {
    thirdrow: ["third row", "3rd row"],
    adaptivecruisecontrol: ["adaptive cruise control", "adaptive cruise"],
    kingcab: ["king cab"],
    crewcab: ["crew cab"],
    long: ["6 foot", "6-foot", "long bed", "extended bed"],
    short: ["5 foot", "5-foot", "short bed"],
    chestnut: ["chestnut", "brown"],
    baltictealpearl: ["baltic teal pearl", "baltic teal", "baltic green"],
    "4wd": ["4wd", "4x4"],
    "4x4": ["4x4", "4wd"],
  };
  return map[normalized] ?? [value];
}

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}


function identityRequirementsMatch(spec: TorqueSalesInventorySpec, vehicle: Vehicle) {
  if (spec.vin && spec.vin.value.toUpperCase() !== vehicle.id.toUpperCase()) return false;
  if (spec.stockNumber && (!vehicle.stockNumber || spec.stockNumber.value.toUpperCase() !== vehicle.stockNumber.toUpperCase())) return false;
  if (spec.make?.priority === "MUST_HAVE" && normalize(String(spec.make.value)) !== normalize(vehicle.make)) return false;
  if (spec.model?.priority === "MUST_HAVE" && normalize(String(spec.model.value)) !== normalize(vehicle.model)) return false;
  // Hard identity and capacity constraints cannot be loosened into random near-fit cars.
  if (spec.bodyTypeAlternatives?.priority === "MUST_HAVE") {
    if (!/suv|crossover|cross-over|sport\s*utility|minivan|mini-van|van/.test(vehicle.type.toLowerCase())) return false;
  }
  if (spec.bodyType?.priority === "MUST_HAVE") {
    const type = vehicle.type.toLowerCase();
    const matches = spec.bodyType.value === "TRUCK" ? /truck|pickup/.test(type)
      : spec.bodyType.value === "SEDAN" ? /sedan/.test(type)
      : spec.bodyType.value === "MINIVAN" ? /minivan|mini-van|van/.test(type)
      : isSuvCandidate(vehicle);
    if (!matches) return false;
  }
  if (spec.fuelType?.priority === "MUST_HAVE") {
    const fuel = (vehicle.fuelType ?? "").toLowerCase().trim();
    if (normalize(fuel) !== normalize(String(spec.fuelType.value))) return false;
  }
  // No VIN-scoped verified seat-capacity field exists in this inventory contract.
  // Refuse to label ANY model a seating-capacity match until the data is present.
  if (spec.seatingCapacity?.priority === "MUST_HAVE") return false;

  return true;
}
