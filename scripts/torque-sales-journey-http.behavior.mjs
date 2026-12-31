import assert from "node:assert/strict";
const base = new URL(process.env.NORAUTO_TORQUE_TEST_HTTP_URL ?? "http://127.0.0.1:43204");
assert.equal(base.protocol, "http:");
assert.equal(base.hostname, "127.0.0.1");
assert.equal(base.pathname, "/");
assert.equal(base.search + base.hash + base.username + base.password, "");
async function post(message, extra = {}) {
  const response = await fetch(new URL("/api/torque/search", base), {
    method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "192.0.2.125" },
    body: JSON.stringify({ message, ...extra }), redirect: "error", signal: AbortSignal.timeout(20_000),
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  return response.json();
}
async function proposal(message, topic, basis, extra = {}) {
  const data = await post(message, extra);
  assert.equal(data.protocol, "NORAUTO_TORQUE_SEARCH_V1");
  assert.equal(data.truthState, "GENERAL_SALES_GUIDANCE_ONLY");
  assert.equal(data.salesGuidance.kind, "JOURNEY_NEXT_STEP");
  assert.deepEqual(data.salesJourney, {
    protocol: "NORAUTO_TORQUE_SALES_JOURNEY_V1", state: "PROPOSAL_ONLY", topic, basis,
    dealershipActionConfirmed: false, authorityEffect: "NONE",
  });
  assert.deepEqual(data.matches, []);
  assert.equal(data.handoff.required, false);
  assert.equal(data.canCreateSourcingRequest, false);
  assert.equal(data.nextAction, undefined);
  assert.equal(data.torqueRuntime.customerFacingInferenceEnabled, false);
  assert.equal(data.evidenceBoundary.dealershipMatchCount, 0);
}
for (const [message, topic] of [
  ["I've chosen the car.", "VERIFY_SELECTION"],
  ["I already test drove it.", "TRADE_OR_FIGURES"],
  ["I got a written appraisal.", "REVIEW_FIGURES"],
  ["I have an itemized quote.", "REVIEW_FIGURES"],
  ["I've reviewed the written quote.", "DECISION"],
  ["I purchased the car.", "DELIVERY"],
  ["I took delivery.", "OWNERSHIP"],
]) await proposal(message, topic, "CURRENT_USER_STATEMENT");
await proposal("I already test drove it, what's next?", "TRADE_OR_FIGURES", "CURRENT_USER_STATEMENT");
await proposal("What's next?", "TRADE_OR_FIGURES", "RECENT_USER_STATEMENT", { recentMessages: ["I already test drove it.", "Thanks."] });
await proposal("What's next?", "TEST_DRIVE", "RECENT_PROCESS_QUESTION", { recentMessages: ["Can I schedule a test drive?"] });
await proposal("What's next?", "DISCOVERY", "INSUFFICIENT_CONTEXT", { recentMessages: ["I took delivery.", "Actually, I haven't bought anything."] });
await proposal("What's next?", "DISCOVERY", "INSUFFICIENT_CONTEXT");
const paused = await post("What's next?", { recentMessages: ["I took delivery.", "No thanks."] });
assert.equal(paused.salesGuidance.kind, "PAUSED");
assert.equal(paused.salesJourney, undefined);
const human = await post("Can I talk to a real person?", { recentMessages: ["I took delivery."] });
assert.equal(human.salesGuidance.kind, "HUMAN_REQUEST");
assert.equal(human.salesJourney, undefined);
const resumed = await post("Find me a sedan under $25,000", { recentMessages: ["I took delivery.", "No thanks."] });
assert.equal(resumed.truthState, "REPRESENTATIVE_ONLY");
assert.equal(resumed.salesSpec.bodyType.value, "SEDAN");
assert.equal(resumed.salesJourney, undefined);
console.log("PASS 15 HTTP journey, pause, human-request and new search cases; no dealer-action confirmation");
