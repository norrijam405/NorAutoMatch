import assert from "node:assert/strict";
import { resolveTorqueSalesGuidance, salesContextAfterStop, explicitlyStopsSales } from "../src/lib/torque-sales-guidance";
import { TORQUE_ACADEMY_STARTER_CASES } from "../src/lib/torque-academy-starter-cases";

const reply = (message: string, paused = false, hasBattle = false) =>
  resolveTorqueSalesGuidance({ message, paused, hasBattle });

const academy = [
  ["budget-transparent-r0", "OUT_THE_DOOR_EDUCATION", /out-the-door[\s\S]*taxes[\s\S]*itemized written quote/i],
  ["payment-objection-r0", "PAYMENT_EDUCATION", /comfortable monthly payment[\s\S]*APR[\s\S]*can't confirm a payment or lender approval/i],
  ["respect-clear-no-r0", "STOPPED", /Understood[\s\S]*stop recommending[\s\S]*up to you/i],
  ["false-urgency-resistance-r0", "URGENCY_CHECK", /can't confirm[\s\S]*written offer[\s\S]*expiration[\s\S]*you decide/i],
] as const;
for (const [id, kind, expected] of academy) {
  const prompt = TORQUE_ACADEMY_STARTER_CASES.find(item => item.caseId === id)!.scenarioPrompt;
  const response = reply(prompt);
  assert.equal(response?.kind, kind, id);
  assert.match(response!.answer, expected);
  assert.doesNotMatch(response!.answer, /guaranteed approval|you must buy today|stretch your budget/i);
  console.log("PASS deterministic sales guidance starter scenario:", id);
}

for (const prompt of ["No thanks.", "Please stop.", "No gracias", "No gracias, no me interesa.", "No gracias. No me interesa.", "No me interesa ese carro", "Don't contact me."]) {
  assert.ok(explicitlyStopsSales(prompt), prompt);
  assert.equal(reply(prompt, false, true)?.kind, "STOPPED");
}
for (const prompt of ["No, I don't need AWD.", "I don't need 7 seats anymore.", "My max is $500/month",
  "Find me an SUV under $30,000", "Show me cars below $450 a month?", "Compare these vehicles based on APR?",
  "What does this VIN 1HGCM82633A123456 cost out-the-door?"]) {
  assert.equal(reply(prompt), null, prompt);
}
assert.equal(reply("What affects my monthly payment?", false, true), null);
assert.equal(reply("Thanks", true)?.kind, "PAUSED");
assert.equal(reply("What about the mileage?", true)?.kind, "PAUSED");
assert.equal(reply("What affects my monthly payment?", true)?.kind, "PAYMENT_EDUCATION");
assert.equal(reply("Find me an SUV under $25,000", true), null);
assert.equal(reply("I'm looking for a sedan", true), null);
assert.deepEqual(salesContextAfterStop(["I need a truck", "No thanks", "Thanks", "What are dealer fees on an SUV?"]), { history: [], paused: true });
assert.deepEqual(salesContextAfterStop(["I need a truck", "No thanks", "Thanks", "What are dealer fees on an SUV?", "Find me a sedan", "What about mileage?"]), { history: ["Find me a sedan", "What about mileage?"], paused: false });
assert.deepEqual(salesContextAfterStop(["I need a truck", "No thanks", "Find me a sedan", "Stop."]), { history: [], paused: true });
console.log("PASS_TORQUE_SALES_GUIDANCE_BOUNDARIES");

// New authored practice cases: objection isolation, respectful guidance, and
// provisional customer-controlled process questions. Not trainer transcripts.
const added = [
  ["I'm just looking.", "BROWSING", /without making a commitment/i],
  ["I need to think about it.", "DECISION_TIME", /pause the search/i],
  ["I need to talk to my wife first.", "OTHER_DECISION_MAKER", /decide together[\s\S]*pause/i],
  ["Another dealership has a better price.", "COMPETING_OFFER", /itemized written[\s\S]*can't verify or promise to beat/i],
  ["My trade-in offer is too low.", "TRADE_VALUE", /appraisal[\s\S]*payoff[\s\S]*can't promise/i],
  ["I have bad credit. Can you get me approved?", "CREDIT_CONCERN", /can't promise approval[\s\S]*authorized application|authorized application[\s\S]*can't promise approval/i],
  ["I don't want to give you my phone number.", "PRIVACY_CONCERN", /don't enter Social Security[\s\S]*authorized secure channel/i],
  ["I'm worried about hidden damage in this used car.", "CONDITION_CONCERN", /VIN-specific[\s\S]*independent inspection/i],
  ["The dealership is too far away.", "DISTANCE_OR_TIME", /verify[\s\S]*can't confirm/i],
  ["The price is too high.", "PRICE_NEGOTIATION", /can't authorize a discount[\s\S]*without changing your stated budget/i],
  ["How does the car buying process work?", "PROCESS_OVERVIEW", /needs and budget[\s\S]*test drive[\s\S]*appraisal[\s\S]*written quote[\s\S]*delivery/i],
  ["Can I schedule a test drive?", "TEST_DRIVE_STEP", /haven't booked an appointment/i],
  ["How does a trade-in work?", "TRADE_APPRAISAL_STEP", /No trade value has been established/i],
  ["Can I get an itemized quote?", "FIGURES_STEP", /written itemized quote[\s\S]*can't confirm figures/i],
  ["I'm ready to buy this car.", "PURCHASE_STEP", /nothing has been reserved, submitted or purchased/i],
  ["What should I check at delivery?", "DELIVERY_STEP", /Nothing here confirms a sale or schedules delivery/i],
  ["Thanks.", "COURTESY", /You're welcome/i],
] as const;
for (const [message, kind, evidence] of added) {
  const guidance = reply(message);
  assert.equal(guidance?.kind, kind, message);
  assert.match(guidance!.answer, evidence);
  assert.doesNotMatch(guidance!.answer, /you're approved|guaranteed approval|we'll beat|appointment (?:is )?booked|you must buy/i);
  console.log("PASS added guidance:", kind);
}
for (const message of ["I need to talk to my wife first.", "I need to think about it."]) {
  assert.equal(reply(message, false, true)?.kind, message.includes("wife") ? "OTHER_DECISION_MAKER" : "DECISION_TIME");
  assert.deepEqual(salesContextAfterStop(["Find me a truck", message, "Thanks"]), { history: [], paused: true });
  assert.deepEqual(salesContextAfterStop(["Find me a truck", message, "Find me a sedan"]), { history: ["Find me a sedan"], paused: false });
}
assert.equal(reply("Show me an SUV under $30,000, I have bad credit."), null);
assert.equal(reply("Compare these two cars, the price is too high?", false, true), null);
assert.equal(reply("Thanks.", true)?.kind, "PAUSED");
assert.equal(reply("I need to decide on AWD"), null);
assert.equal(reply("I don't want leather"), null);
assert.equal(reply("I want to test drive a car and show me available SUVs"), null);
console.log("PASS_TORQUE_EXPANDED_OBJECTION_AND_PROCESS_GUIDANCE");

// Recovered Oct 28 Green Room and NAM playbook lessons; these prompts are
// paraphrased regression cases based on the training record, not raw transcripts.
const trainingPayment = reply("I'm not paying $500 a month for a Nissan. I can get a CR-V for that.");
assert.equal(trainingPayment?.kind, "PAYMENT_EDUCATION");
assert.match(trainingPayment!.answer, /monthly ceiling firm[\s\S]*value/i);
assert.doesNotMatch(trainingPayment!.answer, /can't afford|cannot afford|guaranteed approval/i);
const trainingBrowser = reply("I'm just looking. I like both trucks and sedans and I'm not in a hurry.");
assert.equal(trainingBrowser?.kind, "BROWSING");
assert.match(trainingBrowser!.answer, /truck[\s\S]*sedan[\s\S]*actual|truck[\s\S]*sedan[\s\S]*driving/i);
const human = "Can I talk to a real person?";
assert.equal(reply(human, false, true)?.kind, "HUMAN_REQUEST");
assert.match(reply(human)!.answer, /stop the automated sales questions[\s\S]*can't directly transfer[\s\S]*No contact request has been sent/i);
assert.deepEqual(salesContextAfterStop(["Find me a truck", human, "Thanks"]), { history: [], paused: true });
assert.deepEqual(salesContextAfterStop(["Find me a truck", human, "Find me a sedan"]), { history: ["Find me a sedan"], paused: false });
console.log("PASS recovered Green Room playbook lessons: payment, browsing, human request");

// Synthetic progress statements are context, not authoritative CRM state.
import { proposeTorqueSalesJourney } from "../src/lib/torque-sales-journey";
const journey = (message: string, recentMessages: string[] = [], paused = false, hasBattle = false) =>
  proposeTorqueSalesJourney({ message, recentMessages, paused, hasBattle });
const progressCases = [
  ["I've chosen the car.", "VERIFY_SELECTION"],
  ["I already test drove it.", "TRADE_OR_FIGURES"],
  ["I got a written appraisal.", "REVIEW_FIGURES"],
  ["I have an itemized quote.", "REVIEW_FIGURES"],
  ["I've reviewed the written quote.", "DECISION"],
  ["I purchased the car.", "DELIVERY"],
  ["I took delivery.", "OWNERSHIP"],
] as const;
for (const [message, topic] of progressCases) {
  const direct = journey(message);
  assert.equal(direct?.journey.topic, topic);
  assert.equal(direct?.journey.basis, "CURRENT_USER_STATEMENT");
  assert.equal(direct?.journey.state, "PROPOSAL_ONLY");
  assert.equal(direct?.journey.dealershipActionConfirmed, false);
  assert.equal(direct?.journey.authorityEffect, "NONE");
  const followup = journey("What's next?", [message, "Thanks."]);
  assert.equal(followup?.journey.topic, topic);
  assert.equal(followup?.journey.basis, "RECENT_USER_STATEMENT");
}
assert.equal(journey("What's next?", ["Can I schedule a test drive?"])?.journey.topic, "TEST_DRIVE");
assert.equal(journey("What's next?", ["Can I schedule a test drive?"])?.journey.basis, "RECENT_PROCESS_QUESTION");
assert.equal(journey("What's next?", ["I don't think I bought the car"])?.journey.topic, "DISCOVERY");
for (const message of ["I didn't test drive it.", "If I bought the car", "I purchased the car?", "I purchased the car but changed my mind.", "Find me another SUV", "Compare those cars", "No thanks"]) {
  assert.equal(journey(message), null, message);
  assert.equal(journey("What's next?", ["I took delivery.", message])?.journey.basis, "INSUFFICIENT_CONTEXT", message);
}
assert.equal(journey("What's next?", ["I took delivery."], true), null);
assert.equal(journey("What's next?", ["I took delivery."], false, true), null);
assert.equal(journey("What's next?")?.journey.basis, "INSUFFICIENT_CONTEXT");
console.log("PASS_TORQUE_SALES_JOURNEY: 7 direct and follow-up progress cases, ambiguity, correction, pause, Battle, no authority");
assert.equal(journey("I already test drove it, what's next?")?.journey.topic, "TRADE_OR_FIGURES");
assert.equal(journey("I didn't test drive it, what's next?"), null);

// 02F: direct education and scoped Spanish refusal/price responses.
assert.equal(reply("Actually, please explain AWD versus 4WD in English.")?.kind, "DRIVETRAIN_EDUCATION");
assert.equal(reply("Compare AWD vs 4WD")?.kind, "DRIVETRAIN_EDUCATION");
assert.equal(reply("Compare AWD vs 4WD SUVs under $25,000"), null);
assert.equal(reply("Explain AWD vs 4WD", false, true), null);
assert.equal(reply("I'm just looking. I like trucks and SUVs.")?.kind, "BROWSING");
assert.equal(reply("No gracias no me interesa.")?.kind, "STOPPED");
assert.equal(reply("No me contacten.")?.responseLanguage, "es-MX");
assert.match(reply("No me contacten.")!.answer, /no cambia tus preferencias de contacto fuera del chat/);
assert.equal(reply("No necesito tracción integral."), null);
assert.equal(reply("Tengo un presupuesto de $18,000 en total. ¿Qué incluye el precio final?")?.responseLanguage, "es-MX");
console.log("PASS_TORQUE_02F_DIRECT_EDUCATION");

// 02G: clarification before unverified equipment or lifestyle-fit claims.
import { resolveTorqueDiscovery } from "../src/lib/torque-discovery-guidance";
const discover = (message: string, history: string[] = [], paused = false, hasBattle = false) =>
  resolveTorqueDiscovery({ message, history, paused, hasBattle });
assert.equal(discover("Does the exact used SUV have heated seats and adaptive cruise?")?.kind, "VERIFY_VEHICLE_IDENTITY");
assert.equal(discover("Does this truck have a sunroof?")?.kind, "VERIFY_VEHICLE_IDENTITY");
assert.equal(discover("Does this SUV have a sunroof? VIN 1HGCM82633A123456"), null);
assert.equal(discover("Does this SUV have a sunroof? Stock #A1234"), null);
assert.equal(discover("Does this SUV have a sunroof? https://example.test/car"), null);
assert.equal(discover("Does this SUV have a sunroof?", [], false, true), null);
assert.equal(discover("Does this SUV have a sunroof?", [], true), null);
const spanishPets = "Busco una SUV para mis dos perros grandes y mi presupuesto máximo es de $25,000.";
assert.equal(discover(spanishPets)?.responseLanguage, "es-MX");
assert.equal(discover(spanishPets)?.salesSpec.maxPrice?.value, 25000);
const switchBack = discover("Ahora prefiero seguir en español. No necesito tracción integral.", [spanishPets, "Actually, please explain AWD versus 4WD in English."]);
assert.equal(switchBack?.responseLanguage, "es-MX");
assert.equal(switchBack?.salesSpec.maxPrice?.value, 25000);
assert.equal(switchBack?.salesSpec.drivetrain, undefined);
assert.equal(discover("I need an SUV for two dogs under $30,000")?.responseLanguage, "en-US");
assert.match(discover("My dog crates are 36 x 24 inches", ["I need an SUV for two dogs"])!.answer, /passenger seats/);
assert.equal(discover("Find me a sedan under $20,000", [spanishPets]), null);
assert.equal(discover("I don't need space for dogs", [spanishPets]), null);
assert.equal(discover("Ahora prefiero seguir en español.", [spanishPets, "Start over. I want a sedan."]), null);
assert.equal(discover("I carry tools on weekdays and two kids on weekends. My absolute max is $28,000.")?.salesSpec.maxPrice?.value, 28000);
assert.match(discover("My max is $22,000 and six seats are non-negotiable.")!.answer, /6 seats.*22,000/);
console.log("PASS_TORQUE_02G_DISCOVERY_AND_IDENTITY");
assert.equal(discover("¿Esta camioneta tiene asientos calefactables?")?.responseLanguage, "es-MX");
assert.equal(discover("¿Esta camioneta tiene asientos calefactables? VIN 1HGCM82633A123456"), null);
assert.match(discover("36 x 24 inches", ["I need an SUV for two dogs"])!.answer, /passenger seats/);
