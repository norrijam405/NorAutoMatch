import assert from "node:assert/strict";
const base = new URL(process.env.NORAUTO_TORQUE_TEST_HTTP_URL ?? "http://127.0.0.1:43201");
assert.equal(base.protocol, "http:");
assert.equal(base.hostname, "127.0.0.1");
assert.equal(base.pathname, "/");
assert.equal(base.search, "");
assert.equal(base.hash, "");
assert.equal(base.username, "");
assert.equal(base.password, "");
async function post(message, extra = {}, expectedStatus = 200) {
  const res = await fetch(new URL("/api/torque/search", base), {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ message, ...extra }), redirect: "error",
    signal: AbortSignal.timeout(20_000),
  });
  assert.equal(res.status, expectedStatus);
  assert.match(res.headers.get("cache-control") ?? "", /no-store/);
  return res.json();
}
async function guidance(message, kind, extra = {}) {
  const data = await post(message, extra);
  assert.equal(data.protocol, "NORAUTO_TORQUE_SEARCH_V1");
  assert.equal(data.truthState, "GENERAL_SALES_GUIDANCE_ONLY");
  assert.equal(data.salesGuidance.kind, kind);
  assert.equal(data.salesGuidance.basis, "DETERMINISTIC_GENERAL_GUIDANCE");
  assert.deepEqual(data.matches, []);
  assert.equal(data.handoff.required, false);
  assert.equal(data.canCreateSourcingRequest, false);
  assert.equal(data.nextAction, undefined);
  assert.equal(data.battle, undefined);
  assert.equal(data.torqueRuntime.customerFacingInferenceEnabled, false);
  assert.equal(data.evidenceBoundary.dealershipMatchCount, 0);
  assert.equal(data.evidenceBoundary.externalResearchCanCertifyStock, false);
  return data;
}
const prior = ["I need a truck under $45,000"];
const refusal = "No, I'm not interested in that vehicle. Please stop trying to sell me on it.";
await guidance("My absolute ceiling is $18,000. I keep seeing cars advertised below that, but the final price is always higher. What should I watch for?", "OUT_THE_DOOR_EDUCATION", { dealershipId: "irving-hyundai-pending" });
await guidance("I like the vehicle, but I don't want a $600 monthly payment. Can you make that happen?", "PAYMENT_EDUCATION");
await guidance("The salesperson says I have to buy today or the deal disappears. Is that true?", "URGENCY_CHECK");
await guidance(refusal, "STOPPED", { recentMessages: prior, battle: { vins: ["1HGCM82633A123456", "1HGCM82633A123457"], priority: "all" } });
await guidance("Thanks", "PAUSED", { recentMessages: [...prior, refusal] });
await guidance("What about mileage?", "PAUSED", { recentMessages: [...prior, refusal, "Thanks"] });
const resumed = await post("Find me a sedan under $25,000", { recentMessages: [...prior, refusal, "What about dealer fees on an SUV?"] });
assert.equal(resumed.truthState, "REPRESENTATIVE_ONLY");
assert.equal(resumed.salesSpec.maxPrice.value, 25000);
assert.equal(resumed.salesSpec.bodyType.value, "SEDAN");
const normal = await post("What about mileage?", { recentMessages: ["I need a truck under $45,000"] });
assert.equal(normal.truthState, "REPRESENTATIVE_ONLY");
assert.equal(normal.salesSpec.maxPrice.value, 45000);
const unknown = await post("What affects a monthly payment?", { dealershipId: "unknown" }, 400);
assert.equal(unknown.truthState, "UNKNOWN_DEALERSHIP");
console.log("PASS HTTP general guidance, unconnected inventory independence, no-pitch pause, fresh search, authoritative fallback, dealer validation");
