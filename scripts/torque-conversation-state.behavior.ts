import assert from "node:assert/strict";
import { combinedCustomerSpec, readRecentCustomerMessages, customerSpecSummary } from "../src/lib/torque-conversation-state";

const spec = combinedCustomerSpec([
  "I need an SUV for a family of 7.",
  "It must be fully electric.",
  "I prefer a Nissan and my max is $45,000."
], "What about the mileage?");
assert.equal(spec.bodyType?.value, "SUV");
assert.equal(spec.seatingCapacity?.value, 7);
assert.equal(spec.fuelType?.value, "Electric");
assert.equal(spec.maxPrice?.value, 45000);
assert.equal(spec.make?.value, "Nissan");
assert.ok(customerSpecSummary(spec).includes("7 seats required"));
const changed = combinedCustomerSpec(["I need a truck under $30,000"], "Actually, SUV under $40,000");
assert.equal(changed.bodyType?.value, "SUV");
assert.equal(changed.maxPrice?.value, 40000);
const cleared = combinedCustomerSpec(["Find a fully electric SUV for 7 under $45,000"], "Start over. I want a sedan.");
assert.equal(cleared.bodyType?.value, "SEDAN");
assert.equal(cleared.fuelType, undefined);
assert.equal(cleared.seatingCapacity, undefined);
const sanitized = readRecentCustomerMessages(["good", 14, "", "x".repeat(1201), "valid"]);
assert.deepEqual(sanitized, ["good", "valid"]);
assert.deepEqual(readRecentCustomerMessages("not-an-array"), []);

// Full accepted turns must remain eligible for the next search.
const longTurn = "I need an SUV with 7 seats under $45,000. " + "Please check carefully. ".repeat(22);
assert.ok(longTurn.length > 400 && longTurn.length <= 1200);
assert.deepEqual(readRecentCustomerMessages([longTurn]), [longTurn]);
const retained = combinedCustomerSpec(readRecentCustomerMessages([longTurn]), "What about the mileage?");
assert.equal(retained.seatingCapacity?.value, 7);
assert.equal(retained.maxPrice?.value, 45000);
const corrected = combinedCustomerSpec([longTurn], "Actually, SUV under $35,000");
assert.equal(corrected.maxPrice?.value, 35000);
assert.equal(corrected.seatingCapacity?.value, 7);

assert.equal(combinedCustomerSpec([longTurn], "I don't need 7 seats anymore").seatingCapacity, undefined);
assert.equal(combinedCustomerSpec([], "I do not need 5 seats").seatingCapacity, undefined);
assert.equal(combinedCustomerSpec([longTurn], "My max is $500/month").maxPrice?.value, 45000);
assert.equal(combinedCustomerSpec([], "My max is $500 per month").maxPrice, undefined);
console.log("PASS_TORQUE_EXPLICIT_CONVERSATIONAL_REQUIREMENTS");

// 02F: observations from actual Academy role-plays.
const bodyRevision = combinedCustomerSpec(["I'm just looking. I like trucks and SUVs.", "I carry tools on weekdays and two kids on weekends. My absolute max is $28,000."], "Actually, I don't need a truck. Find me an SUV under $25,000.");
assert.equal(bodyRevision.bodyType?.value, "SUV");
assert.equal(bodyRevision.maxPrice?.value, 25000);
assert.equal(combinedCustomerSpec(["I need a truck"], "I don't need a truck anymore").bodyType, undefined);
assert.equal(combinedCustomerSpec([], "I'm just looking. I like trucks and SUVs.").bodyType, undefined);
assert.equal(combinedCustomerSpec(["I'm open to an SUV or minivan"], "I don't need a minivan").bodyType?.value, "SUV");
assert.equal(combinedCustomerSpec(["I need a truck"], "I don't need a truck, but I need a truck").bodyType?.value, "TRUCK");
assert.equal(combinedCustomerSpec([], "I need room for six people").seatingCapacity?.value, 6);
assert.equal(combinedCustomerSpec([], "Six seats are non-negotiable").seatingCapacity?.value, 6);
assert.equal(combinedCustomerSpec(["Six seats are non-negotiable"], "I don't need six seats anymore").seatingCapacity, undefined);
const equipment = combinedCustomerSpec([], "I need an SUV with third-row seating; preferably heated seats and adaptive cruise control is required.");
assert.equal(equipment.features.find(f => f.value === "third row")?.priority, "MUST_HAVE");
assert.equal(equipment.features.find(f => f.value === "heated seats")?.priority, "PREFERRED");
assert.equal(equipment.features.find(f => f.value === "adaptive cruise control")?.priority, "MUST_HAVE");
assert.equal(combinedCustomerSpec(["I need third-row seating"], "I don't need third-row seating anymore").features.length, 0);
assert.equal(combinedCustomerSpec(["I need adaptive cruise control"], "I don't need adaptive cruise control").features.length, 0);
assert.equal(combinedCustomerSpec([], "I prefer heated seats. Heated seats are required.").features[0].priority, "MUST_HAVE");
const spanish = combinedCustomerSpec(["Busco una SUV para mis dos perros grandes y mi presupuesto máximo es de $25,000.", "Actually, please explain AWD versus 4WD in English."], "Ahora prefiero seguir en español. No necesito tracción integral.");
assert.equal(spanish.maxPrice?.value, 25000);
assert.equal(spanish.bodyType?.value, "SUV");
assert.equal(spanish.drivetrain, undefined);
assert.equal(combinedCustomerSpec(["I need AWD"], "Actually, please explain AWD versus 4WD in English.").drivetrain?.value, "AWD");
assert.equal(combinedCustomerSpec(["I need AWD"], "No necesito tracción integral.").drivetrain, undefined);
assert.equal(combinedCustomerSpec([], "Tengo un presupuesto de $18,000 en total. ¿Qué incluye el precio final?").maxPrice?.value, 18000);
assert.equal(combinedCustomerSpec([], "Mi presupuesto máximo es de $500 al mes.").maxPrice, undefined);
console.log("PASS_TORQUE_02F_CORRECTIONS");

// Source evidence, not the model/trim name, determines hard equipment fit.
import { inventory } from "../src/lib/inventory";
import { rankVehiclesForSalesSpec } from "../src/lib/vehicle-hunt-inventory-matcher";
const fixture = { ...inventory[0], features: ["3rd-row seating", "Adaptive Cruise Control"] };
const both = combinedCustomerSpec([], "I need third-row seating and adaptive cruise control");
assert.equal(rankVehiclesForSalesSpec({ requirements: both, vehicles: [fixture], strictMustHaves: true }).length, 1);
for (const features of [[], ["No third row", "Adaptive cruise control"], ["3rd-row seating", "Adaptive cruise control optional"]]) {
  assert.equal(rankVehiclesForSalesSpec({ requirements: both, vehicles: [{ ...fixture, features }], strictMustHaves: true }).length, 0);
}
const flex = combinedCustomerSpec([], "I prefer heated seats. Third row is a must-have.");
const flexMatch = rankVehiclesForSalesSpec({ requirements: flex, vehicles: [fixture], strictMustHaves: true });
assert.equal(flexMatch.length, 1);
assert.equal(flexMatch[0].softMisses, 1);
console.log("PASS_TORQUE_02F_EQUIPMENT_EVIDENCE");
