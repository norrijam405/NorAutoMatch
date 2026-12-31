import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

const base = new URL(process.env.NORAUTO_TORQUE_TEST_HTTP_URL ?? "http://127.0.0.1:43187");
assert.equal(base.protocol, "http:");
assert.equal(base.hostname, "127.0.0.1");
assert.equal(base.pathname, "/");
assert.equal(base.search, "");
assert.equal(base.hash, "");
assert.equal(base.username, "");
assert.equal(base.password, "");
const address = "2001:db8:" + randomBytes(6).toString("hex").match(/.{4}/g).join(":") + "::1";
async function post(payload) {
  const response = await fetch(new URL("/api/torque/search", base), {
    method: "POST", headers: { "Content-Type": "application/json", "x-real-ip": address },
    body: JSON.stringify(payload), redirect: "error", signal: AbortSignal.timeout(15_000),
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  const data = await response.json();
  assert.equal(data.torqueRuntime.state, "DETERMINISTIC_FALLBACK");
  assert.equal(data.torqueRuntime.customerFacingInferenceEnabled, false);
  assert.equal(data.torqueRuntime.googleSearchGroundingEnabled, false);
  assert.equal(data.languageMetadata.responseLanguage, "en-US");
  assert.equal(data.languageMetadata.detectionMethod, "HEURISTIC_ONLY");
  assert.equal(data.evidenceBoundary.externalResearchCanCertifyStock, false);
  assert.equal(data.evidenceBoundary.dealershipMatchCount, 0, "demo must not certify inventory");
  return data;
}
const en = await post({ message: "I need an SUV under $30,000" });
assert.equal(en.protocol, "NORAUTO_TORQUE_SEARCH_V1");
assert.equal(en.truthState, "REPRESENTATIVE_ONLY");
assert.equal(en.languageMetadata.detectedLanguage, "en-US");
const es = await post({ message: "Necesito una camioneta confiable con buena cajuela y mensualidad baja." });
assert.equal(es.languageMetadata.detectedLanguage, "es-MX");
assert.equal(es.languageMetadata.preferredResponseLanguage, "es-MX");
const mixed = await post({ message: "Necesito un carro confiable. Actually, can you explain the difference between AWD and 4WD in English?" });
assert.equal(mixed.languageMetadata.codeSwitched, true);
const unknown = await post({ message: "123" });
assert.equal(unknown.languageMetadata.detectedLanguage, "und");
const battle = await post({ message: "Compare saved vehicles", battle: { vins: ["1HGCM82633A123456", "1HGCM82633A123457"], priority: "all" } });
assert.equal(battle.truthState, "VERIFIED_SOURCE_REQUIRED");
console.log("PASS built local HTTP metadata: English, Spanish preference (not localized reply), mixed, unknown, representative Garage Battle, inference OFF");
