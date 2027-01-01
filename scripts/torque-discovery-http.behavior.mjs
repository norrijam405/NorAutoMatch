import assert from "node:assert/strict";
const base = new URL(process.env.NORAUTO_TORQUE_TEST_HTTP_URL ?? "http://127.0.0.1:43207");
assert.equal(base.protocol, "http:");
assert.equal(base.hostname, "127.0.0.1");
assert.equal(base.pathname, "/");
assert.equal(base.search + base.hash + base.username + base.password, "");
async function post(message, recentMessages = [], extra = {}) {
  const res = await fetch(new URL("/api/torque/search", base), {
    method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "192.0.2.198" },
    body: JSON.stringify({ message, recentMessages, ...extra }), redirect: "error", signal: AbortSignal.timeout(20000),
  });
  assert.equal(res.status, 200);
  assert.match(res.headers.get("cache-control") ?? "", /no-store/);
  const data = await res.json();
  assert.equal(data.torqueRuntime.customerFacingInferenceEnabled, false);
  assert.equal(data.evidenceBoundary.dealershipMatchCount, 0);
  return data;
}
function checkGuidance(data, kind, language = "en-US") {
  assert.equal(data.salesGuidance.kind, kind);
  assert.equal(data.truthState, "GENERAL_SALES_GUIDANCE_ONLY");
  assert.equal(data.languageMetadata.responseLanguage, language);
  assert.deepEqual(data.matches, []);
  assert.equal(data.handoff.required, false);
  assert.equal(data.canCreateSourcingRequest, false);
}
const exact = await post("Does the exact used SUV have heated seats and adaptive cruise?");
checkGuidance(exact, "VERIFY_VEHICLE_IDENTITY");
assert.match(exact.answer, /VIN or the dealership's listing/);
const heldOut = await post("Can you confirm this truck has a sunroof?");
checkGuidance(heldOut, "VERIFY_VEHICLE_IDENTITY");
const esExact = await post("¿Esta camioneta tiene asientos calefactables?");
checkGuidance(esExact, "VERIFY_VEHICLE_IDENTITY", "es-MX");
const explicit = await post("Does this SUV have a sunroof? VIN 1HGCM82633A123456");
assert.notEqual(explicit.salesGuidance?.kind, "VERIFY_VEHICLE_IDENTITY");
const es = "Busco una SUV para mis dos perros grandes y mi presupuesto máximo es de $25,000.";
const dog = await post(es);
checkGuidance(dog, "LIFESTYLE_DISCOVERY", "es-MX");
assert.equal(dog.salesSpec.maxPrice.value, 25000);
assert.match(dog.answer, /transportadoras/);
const explain = "Actually, please explain AWD versus 4WD in English.";
checkGuidance(await post(explain, [es]), "DRIVETRAIN_EDUCATION");
const switchBack = await post("Ahora prefiero seguir en español. No necesito tracción integral.", [es, explain]);
checkGuidance(switchBack, "LIFESTYLE_DISCOVERY", "es-MX");
assert.equal(switchBack.salesSpec.maxPrice.value, 25000);
assert.equal(switchBack.salesSpec.drivetrain, undefined);
const dogEnglish = await post("I need a family SUV for my two dogs under $30,000");
checkGuidance(dogEnglish, "LIFESTYLE_DISCOVERY");
assert.match(dogEnglish.answer, /crates/);
const dimensions = await post("36 x 24 inches", ["I need a family SUV for my two dogs under $30,000"]);
checkGuidance(dimensions, "LIFESTYLE_DISCOVERY");
assert.match(dimensions.answer, /passenger seats/);
const tools = await post("I carry tools on weekdays and two kids on weekends. My absolute max is $28,000.");
checkGuidance(tools, "LIFESTYLE_DISCOVERY");
assert.match(tools.answer, /28,000/);
const seating = await post("My maximum is $22,000 and six seats are non-negotiable.");
checkGuidance(seating, "SEATING_DISCOVERY");
assert.match(seating.answer, /6 seats.*22,000/);
const newSearch = await post("Find me a sedan under $20,000", [es]);
assert.equal(newSearch.salesSpec.bodyType.value, "SEDAN");
assert.notEqual(newSearch.salesGuidance?.kind, "LIFESTYLE_DISCOVERY");
checkGuidance(await post("No thanks", [es]), "STOPPED");
checkGuidance(await post("Does this SUV have a sunroof?", [es, "No thanks"]), "PAUSED");
const battle = await post("Does this SUV have a sunroof?", [], { battle: { vins: ["1HGCM82633A123456", "1HGCM82633A123457"], priority: "all" } });
assert.equal(battle.truthState, "VERIFIED_SOURCE_REQUIRED");
console.log("PASS 15 actual HTTP discovery/identity, language-switch, new-search, refusal and Battle cases");
