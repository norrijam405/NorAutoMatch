import assert from "node:assert/strict";
const base = new URL(process.env.NORAUTO_TORQUE_TEST_HTTP_URL ?? "http://127.0.0.1:43206");
assert.equal(base.protocol, "http:");
assert.equal(base.hostname, "127.0.0.1");
assert.equal(base.pathname, "/");
assert.equal(base.search + base.hash + base.username + base.password, "");
async function post(message, recentMessages = [], extra = {}) {
  const res = await fetch(new URL("/api/torque/search", base), {
    method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "192.0.2.199" },
    body: JSON.stringify({ message, recentMessages, ...extra }), redirect: "error", signal: AbortSignal.timeout(20000),
  });
  assert.equal(res.status, 200);
  assert.match(res.headers.get("cache-control") ?? "", /no-store/);
  const data = await res.json();
  assert.equal(data.torqueRuntime.customerFacingInferenceEnabled, false);
  assert.equal(data.evidenceBoundary.dealershipMatchCount, 0);
  return data;
}
const browsing = await post("I'm just looking. I like trucks and SUVs.");
assert.equal(browsing.salesGuidance.kind, "BROWSING");
assert.deepEqual(browsing.matches, []);
const revision = await post("Actually, I don't need a truck. Find me an SUV under $25,000.", ["I'm just looking. I like trucks and SUVs.", "I carry tools on weekdays and two kids on weekends. My absolute max is $28,000."]);
assert.equal(revision.salesSpec.bodyType.value, "SUV");
assert.equal(revision.salesSpec.maxPrice.value, 25000);
const equipment = await post("I need an SUV with third-row seating; the listing is vague.");
assert.equal(equipment.salesSpec.features.find(f => f.value === "third row").priority, "MUST_HAVE");
assert.equal(equipment.exactCount, 0);
const adaptive = await post("I need an SUV with adaptive cruise control. I prefer heated seats.");
assert.equal(adaptive.salesSpec.features.find(f => f.value === "adaptive cruise control").priority, "MUST_HAVE");
assert.equal(adaptive.salesSpec.features.find(f => f.value === "heated seats").priority, "PREFERRED");
const explanation = await post("Actually, please explain AWD versus 4WD in English.", ["I need AWD and an SUV under $25,000"]);
assert.equal(explanation.salesGuidance.kind, "DRIVETRAIN_EDUCATION");
assert.match(explanation.answer, /AWD.*4WD/);
assert.deepEqual(explanation.matches, []);
const continuity = await post("Now find me an SUV", ["I need AWD and an SUV under $25,000", "Actually, please explain AWD versus 4WD in English."]);
assert.equal(continuity.salesSpec.drivetrain.value, "AWD");
assert.equal(continuity.salesSpec.maxPrice.value, 25000);
const spanish = await post("Ahora prefiero seguir en español. No necesito tracción integral.", ["Busco una SUV para mis dos perros grandes y mi presupuesto máximo es de $25,000.", "Actually, please explain AWD versus 4WD in English."]);
assert.equal(spanish.salesSpec.maxPrice.value, 25000);
assert.equal(spanish.salesSpec.drivetrain, undefined);
const price = await post("Tengo un presupuesto de $18,000 en total. ¿Qué incluye el precio final?");
assert.equal(price.salesGuidance.kind, "OUT_THE_DOOR_EDUCATION");
assert.equal(price.languageMetadata.responseLanguage, "es-MX");
assert.deepEqual(price.matches, []);
const refusal = await post("No gracias no me interesa.");
assert.equal(refusal.salesGuidance.kind, "STOPPED");
assert.equal(refusal.languageMetadata.responseLanguage, "es-MX");
assert.deepEqual(refusal.matches, []);
assert.equal(refusal.handoff.required, false);
const stillPaused = await post("What's next?", ["I need an SUV", "No gracias no me interesa."]);
assert.equal(stillPaused.salesGuidance.kind, "PAUSED");
assert.deepEqual(stillPaused.matches, []);
const battle = await post("Explain AWD vs 4WD", [], { battle: { vins: ["1HGCM82633A123456", "1HGCM82633A123457"], priority: "all" } });
assert.equal(battle.truthState, "VERIFIED_SOURCE_REQUIRED");
console.log("PASS 11 actual HTTP customer-understanding cases; no live inventory or model inference");
