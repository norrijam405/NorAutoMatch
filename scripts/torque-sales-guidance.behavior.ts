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

for (const prompt of ["No thanks.", "Please stop.", "No gracias", "No me interesa ese carro", "Don't contact me."]) {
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
