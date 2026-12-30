import assert from "node:assert/strict";
import { MemoryPublicAbuseCounterStore, evaluatePublicAbuse, PUBLIC_LEAD_ABUSE_BUCKET, hashPublicAbuseSubject, type PublicAbuseCounterStore } from "../src/lib/public-abuse-control";
import { createTorqueSearchAdmissionGate, TORQUE_SEARCH_ABUSE_BUCKET, TORQUE_SEARCH_ABUSE_LIMIT, TORQUE_SEARCH_ABUSE_WINDOW_SECONDS } from "../src/lib/torque-search-abuse";

const secret = "synthetic-test-current-key-1234567890";
const nextSecret = "synthetic-test-rotated-key-1234567890";
const fixtureUrl = "postgres://fixture.invalid/unused";
const production: NodeJS.ProcessEnv = {
  NODE_ENV: "production",
  NORAUTO_TRUST_PROXY_NETWORK_HEADERS: "TRUST_DEPLOYMENT_PROXY_NETWORK_HEADERS",
  NORAUTO_PUBLIC_NETWORK_SUBJECT_HEADER: "x-real-ip",
  NORAUTO_PUBLIC_ABUSE_HMAC_SECRET: secret,
  NORAUTO_CRM_DATABASE_URL: fixtureUrl,
};
const request = (ip?: string, other?: string) => new Request("https://example.test/api/torque/search", {
  method: "POST",
  headers: { ...(ip ? { "x-real-ip": ip } : {}), ...(other ? { "x-forwarded-for": other } : {}) },
});
let clock = new Date("2026-12-30T12:00:00Z");
const now = () => new Date(clock);
const atStart = () => { clock = new Date("2026-12-30T12:00:00Z"); };
function failure(status: 429 | 503, value: Awaited<ReturnType<ReturnType<typeof createTorqueSearchAdmissionGate>>>) {
  assert.equal(value.allowed, false);
  if (value.allowed) throw new Error("Unexpected admission");
  assert.equal(value.status, status);
  assert.equal(value.body.truthState, status === 429 ? "RATE_LIMITED" : "ABUSE_PROTECTION_UNAVAILABLE");
  assert.deepEqual(value.body.matches, []);
  return value;
}

async function main() {
  // Explicitly synthetic, not a PostgreSQL integration test.
  const memory = new MemoryPublicAbuseCounterStore();
  let factoryCalls = 0;
  const factory = (url: string) => { assert.equal(url, fixtureUrl); factoryCalls++; return memory; };
  for (const override of [
    { NORAUTO_TRUST_PROXY_NETWORK_HEADERS: undefined },
    { NORAUTO_PUBLIC_NETWORK_SUBJECT_HEADER: "x-untrusted" },
    { NORAUTO_PUBLIC_ABUSE_HMAC_SECRET: "short" },
    { NORAUTO_PUBLIC_ABUSE_HMAC_PREVIOUS_SECRET: "short" },
    { NORAUTO_PUBLIC_ABUSE_HMAC_PREVIOUS_SECRET: secret },
    { NORAUTO_CRM_DATABASE_URL: undefined },
    { NORAUTO_CRM_DATABASE_URL: undefined, NORAUTO_TORQUE_STANDALONE_DEMO: "1", NORAUTO_INVENTORY_MODE: "demo", NORAUTO_SKIP_CRM_MIGRATIONS: "1" },
  ]) {
    const guard = createTorqueSearchAdmissionGate({ env: { ...production, ...override }, databaseStoreFactory: factory, now });
    failure(503, await guard(request("203.0.113.1")));
  }
  const env = { ...production };
  const guard = createTorqueSearchAdmissionGate({ env, databaseStoreFactory: factory, now });
  for (const invalid of [undefined, "not-an-ip", "203.0.113.1, 203.0.113.2", "fe80::1%eth0"]) {
    failure(503, await guard(request(invalid, "203.0.113.1")));
  }
  assert.equal(factoryCalls, 0, "invalid configuration/subject must not initialize PostgreSQL");
  failure(503, await createTorqueSearchAdmissionGate({ env: {}, databaseStoreFactory: factory, now })(request("203.0.113.1")));
  console.log("PASS production configuration, explicit ingress, and no standalone/unknown-mode bypass");

  const lead = await evaluatePublicAbuse({ store: memory, networkSubject: "203.0.113.1", hmacSecret: secret, now: now(), bucketKey: PUBLIC_LEAD_ABUSE_BUCKET });
  assert.equal(lead.count, 1);
  const concurrent = await Promise.all(Array.from({ length: 25 }, () => guard(request("203.0.113.1"))));
  assert.equal(concurrent.filter(x => x.allowed).length, TORQUE_SEARCH_ABUSE_LIMIT);
  assert.equal(factoryCalls, 1, "one cached store per gate");
  for (const denied of concurrent.filter(x => !x.allowed)) {
    const limited = failure(429, denied);
    assert.equal(limited.headers["Retry-After"], "300");
    assert.equal(limited.headers["X-RateLimit-Limit"], "20");
    assert.equal(limited.headers["X-RateLimit-Remaining"], "0");
  }
  const nextLead = await evaluatePublicAbuse({ store: memory, networkSubject: "203.0.113.1", hmacSecret: secret, now: now() });
  assert.equal(nextLead.count, 2, "lead bucket remains independent");
  assert.equal((await guard(request("203.0.113.2"))).allowed, true);
  failure(429, await guard(request("::ffff:203.0.113.1")));
  clock = new Date(clock.getTime() + 299_500);
  assert.equal(failure(429, await guard(request("203.0.113.1"))).headers["Retry-After"], "1");
  clock = new Date(clock.getTime() + 500);
  assert.equal((await guard(request("203.0.113.1"))).allowed, true);
  console.log("PASS synthetic concurrent threshold, retry/reset, lead isolation, independent subjects and IPv4 mapping");

  atStart();
  for (let i = 0; i < 20; i++) assert.equal((await guard(request("2001:0db8:0:0:0:0:0:1"))).allowed, true);
  failure(429, await guard(request("2001:db8::1")));
  env.NORAUTO_PUBLIC_ABUSE_HMAC_SECRET = nextSecret;
  env.NORAUTO_PUBLIC_ABUSE_HMAC_PREVIOUS_SECRET = secret;
  failure(429, await guard(request("2001:db8::1")));
  env.NORAUTO_CRM_DATABASE_URL = "postgres://other.invalid/unused";
  failure(503, await guard(request("2001:db8::1")));
  console.log("PASS canonical IPv6, HMAC rollover continuity, and database identity change rejection");

  const captured: Parameters<PublicAbuseCounterStore["consume"]>[0][] = [];
  const capturingStore: PublicAbuseCounterStore = { async consume(input) {
    captured.push(input);
    return { count: 1, resetAt: new Date(input.now.getTime() + input.windowSeconds * 1000) };
  }};
  const selected = createTorqueSearchAdmissionGate({ env: { ...production, NORAUTO_PUBLIC_NETWORK_SUBJECT_HEADER: "x-forwarded-for" }, databaseStoreFactory: () => capturingStore, now });
  assert.equal((await selected(request("198.51.100.1", "203.0.113.3, 10.0.0.1"))).allowed, true);
  assert.equal(captured[0].bucketKey, TORQUE_SEARCH_ABUSE_BUCKET);
  assert.equal(captured[0].windowSeconds, TORQUE_SEARCH_ABUSE_WINDOW_SECONDS);
  assert.equal(captured[0].subjectHash, hashPublicAbuseSubject("203.0.113.3", secret));
  assert.ok(!JSON.stringify(captured).includes("203.0.113.3"));
  const storeFailure = new Error("private-fixture-connection-detail");
  for (const databaseStoreFactory of [
    () => { throw storeFailure; },
    () => ({ async consume() { throw storeFailure; } }),
    () => ({ async consume() { return { count: NaN, resetAt: now() }; } }),
  ]) {
    const denial = failure(503, await createTorqueSearchAdmissionGate({ env: production, databaseStoreFactory, now })(request("203.0.113.1")));
    assert.ok(!JSON.stringify(denial).includes(storeFailure.message));
  }
  console.log("PASS selected header, HMAC-only persistence input, fail-closed store errors and invalid counters");

  atStart();
  const bounded = new MemoryPublicAbuseCounterStore(2);
  const dev = createTorqueSearchAdmissionGate({ env: { NODE_ENV: "development" }, developmentStore: bounded, databaseStoreFactory: () => { throw new Error("must not use database"); }, now });
  assert.equal((await dev(request(undefined, "203.0.113.1"))).allowed, true);
  assert.equal((await dev(request())).allowed, true);
  failure(503, await dev(request(undefined, "203.0.113.2")));
  for (let i = 1; i < 20; i++) assert.equal((await dev(request())).allowed, true);
  failure(429, await dev(request()));
  clock = new Date(clock.getTime() + 300_000);
  assert.equal((await dev(request(undefined, "203.0.113.2"))).allowed, true);
  console.log("PASS bounded development memory, no active eviction, and expiry cleanup");
  console.log("Torque public request protection synthetic behavior PASS");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
