import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

// Run only against an explicitly launched disposable local Next server.
// This test sends synthetic addresses; it must not be used against a hosted site.
const base = new URL(process.env.NORAUTO_TORQUE_TEST_HTTP_URL ?? "http://127.0.0.1:43187");
assert.equal(base.protocol, "http:");
assert.equal(base.hostname, "127.0.0.1");
assert.equal(base.pathname, "/");
assert.equal(base.search, "");
assert.equal(base.hash, "");
assert.equal(base.username, "");
assert.equal(base.password, "");
const mode = process.argv[2];
assert.ok(["unconfigured", "configured"].includes(mode));
const id = randomBytes(6).toString("hex").match(/.{4}/g).join(":");
const subject = "2001:db8:" + id + "::1";
const other = "2001:db8:" + id + "::2";
const valid = JSON.stringify({ message: "I need an SUV under $30,000" });
async function post(body, expected, address = subject) {
  const response = await fetch(new URL("/api/torque/search", base), {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(address ? { "x-real-ip": address } : {}) },
    body,
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  assert.equal(response.status, expected);
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  return { response, body: await response.json() };
}
if (mode === "unconfigured") {
  const denied = await post(valid, 503);
  assert.equal(denied.body.truthState, "ABUSE_PROTECTION_UNAVAILABLE");
  assert.deepEqual(denied.body.matches, []);
  const malformed = await post("{", 503);
  assert.equal(malformed.body.truthState, "ABUSE_PROTECTION_UNAVAILABLE", "admission must precede parsing");
  console.log("PASS HTTP production fail-closed before request parsing");
} else {
  assert.equal((await post(valid, 503, "")).body.truthState, "ABUSE_PROTECTION_UNAVAILABLE");
  const success = await post(valid, 200);
  assert.equal(success.body.protocol, "NORAUTO_TORQUE_SEARCH_V1");
  assert.equal(success.body.truthState, "REPRESENTATIVE_ONLY");
  assert.equal(success.body.mode, "representative-demo");
  assert.equal(typeof success.body.answer, "string");
  for (const key of ["matches", "salesSpec", "customerRequirements", "vehicleEvidence", "nextAction", "choiceGuide", "handoff"]) {
    assert.ok(key in success.body, "Missing existing contract field: " + key);
  }
  assert.equal((await post(JSON.stringify({ message: "SUV", dealershipId: "unknown" }), 400)).body.truthState, "UNKNOWN_DEALERSHIP");
  await post("{", 400);
  await post(JSON.stringify({ message: "x".repeat(9_000) }), 413);
  for (let i = 4; i < 20; i++) await post(valid, 200);
  const limited = await post(valid, 429);
  assert.equal(limited.body.truthState, "RATE_LIMITED");
  assert.equal(limited.response.headers.get("x-ratelimit-limit"), "20");
  assert.equal(limited.response.headers.get("x-ratelimit-remaining"), "0");
  const retry = Number(limited.response.headers.get("retry-after"));
  assert.ok(Number.isInteger(retry) && retry >= 1 && retry <= 300);
  assert.deepEqual(limited.body.matches, []);
  await post(valid, 200, other);
  console.log("PASS HTTP production + disposable PostgreSQL: existing 200 contract, 400/413, 429/Retry-After, independent subject, missing subject 503");
}
