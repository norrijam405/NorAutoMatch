import assert from "node:assert/strict";
const base = new URL(process.env.NORAUTO_TORQUE_TEST_HTTP_URL ?? "http://127.0.0.1:43202");
assert.equal(base.protocol, "http:");
assert.equal(base.hostname, "127.0.0.1");
assert.equal(base.pathname, "/");
assert.equal(base.search + base.hash + base.username + base.password, "");
// Synthetic separate subject in explicit dev mode only, to keep this suite's
// first 19 requests inside the existing 20-request abuse window; a second
// isolated synthetic subject runs the recovered-playbook cases.
let subject = "192.0.2.123";
async function post(message, extra = {}) {
  const response = await fetch(new URL("/api/torque/search", base), {
    method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": subject },
    body: JSON.stringify({ message, ...extra }), redirect: "error", signal: AbortSignal.timeout(20_000),
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  return response.json();
}
async function guidance(message, kind, extra = {}) {
  const data = await post(message, extra);
  assert.equal(data.protocol, "NORAUTO_TORQUE_SEARCH_V1");
  assert.equal(data.truthState, "GENERAL_SALES_GUIDANCE_ONLY");
  assert.equal(data.salesGuidance.kind, kind, message);
  assert.deepEqual(data.matches, []);
  assert.equal(data.handoff.required, false);
  assert.equal(data.canCreateSourcingRequest, false);
  assert.equal(data.nextAction, undefined);
  assert.equal(data.battle, undefined);
  assert.equal(data.torqueRuntime.customerFacingInferenceEnabled, false);
  assert.equal(data.evidenceBoundary.dealershipMatchCount, 0);
  return data;
}
const cases = [
  ["I'm just looking.", "BROWSING"],
  ["I need to think about it.", "DECISION_TIME"],
  ["I need to talk to my wife first.", "OTHER_DECISION_MAKER"],
  ["Another dealership has a better price.", "COMPETING_OFFER"],
  ["My trade-in offer is too low.", "TRADE_VALUE"],
  ["I have bad credit. Can you get me approved?", "CREDIT_CONCERN"],
  ["I don't want to give you my phone number.", "PRIVACY_CONCERN"],
  ["I'm worried about hidden damage in this used car.", "CONDITION_CONCERN"],
  ["The dealership is too far away.", "DISTANCE_OR_TIME"],
  ["The price is too high.", "PRICE_NEGOTIATION"],
  ["How does the car buying process work?", "PROCESS_OVERVIEW"],
  ["Can I schedule a test drive?", "TEST_DRIVE_STEP"],
  ["How does a trade-in work?", "TRADE_APPRAISAL_STEP"],
  ["Can I get an itemized quote?", "FIGURES_STEP"],
  ["I'm ready to buy this car.", "PURCHASE_STEP"],
  ["What should I check at delivery?", "DELIVERY_STEP"],
  ["Thanks.", "COURTESY"],
];
for (const [message, kind] of cases) {
  const extra = kind === "OTHER_DECISION_MAKER"
    ? { battle: { vins: ["1HGCM82633A123456", "1HGCM82633A123457"], priority: "all" } }
    : kind === "TEST_DRIVE_STEP" ? { dealershipId: "irving-hyundai-pending" } : {};
  await guidance(message, kind, extra);
}
const history = ["I need a truck under $40,000", "I need to think about it."];
await guidance("Thanks.", "PAUSED", { recentMessages: history });
const resumed = await post("Find me a sedan under $25,000", { recentMessages: [...history, "What about truck reliability?"] });
assert.equal(resumed.truthState, "REPRESENTATIVE_ONLY");
assert.equal(resumed.salesSpec.bodyType.value, "SEDAN");
assert.equal(resumed.salesSpec.maxPrice.value, 25000);
console.log("PASS 17 actual HTTP objection/process scenarios plus pause/resume; no handoff or inventory claims");

subject = "192.0.2.124";
await guidance("I'm not paying $500 a month for a Nissan. I can get a CR-V for that.", "PAYMENT_EDUCATION");
await guidance("I'm just looking. I like both trucks and sedans and I'm not in a hurry.", "BROWSING");
await guidance("Can I talk to a real person?", "HUMAN_REQUEST", { battle: { vins: ["1HGCM82633A123456", "1HGCM82633A123457"], priority: "all" } });
console.log("PASS recovered Green Room playbook behavior through actual HTTP");
