import assert from "node:assert/strict";

const base = new URL(process.env.NORAUTO_TORQUE_TEST_HTTP_URL ?? "http://127.0.0.1:43200");
assert.equal(base.protocol, "http:");
assert.equal(base.hostname, "127.0.0.1");
assert.equal(base.pathname, "/");
assert.equal(base.search, "");
assert.equal(base.hash, "");
assert.equal(base.username, "");
assert.equal(base.password, "");
const earlier = "I need an SUV with 7 seats. My max is $45,000. " + "Please check carefully. ".repeat(22);
assert.ok(earlier.length > 400 && earlier.length < 1200);
async function post(message) {
  const response = await fetch(new URL("/api/torque/search", base), {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ message, recentMessages: [earlier] }),
    redirect: "error", signal: AbortSignal.timeout(20_000),
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.protocol, "NORAUTO_TORQUE_SEARCH_V1");
  assert.equal(data.truthState, "REPRESENTATIVE_ONLY");
  assert.equal(data.torqueRuntime.customerFacingInferenceEnabled, false);
  return data;
}
const retained = await post("What about the mileage?");
assert.equal(retained.salesSpec.seatingCapacity.value, 7);
assert.equal(retained.salesSpec.maxPrice.value, 45000);
const updated = await post("Actually, SUV under $35,000");
assert.equal(updated.salesSpec.maxPrice.value, 35000);
assert.equal(updated.salesSpec.seatingCapacity.value, 7);
const dropped = await post("I don't need 7 seats anymore");
assert.equal(dropped.salesSpec.seatingCapacity, undefined);
const monthly = await post("My max is $500/month");
assert.equal(monthly.salesSpec.maxPrice.value, 45000);
console.log("PASS local HTTP full turn retention, correction, withdrawal, monthly-vs-price, disabled inference");
