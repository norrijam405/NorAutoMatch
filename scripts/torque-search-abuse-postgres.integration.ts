import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { Pool } from "pg";
import { createTorqueSearchAdmissionGate, TORQUE_SEARCH_ABUSE_BUCKET } from "../src/lib/torque-search-abuse";
import { createPostgresCrmPool } from "../src/lib/crm-postgres-adapter";
import { PostgresPublicAbuseCounterStore } from "../src/lib/public-abuse-postgres";
import { evaluatePublicAbuse, hashPublicAbuseSubject } from "../src/lib/public-abuse-control";

async function main() {
  // Explicit disposable LOCAL database only. Never read the runtime CRM URL.
  const connectionString = process.env.NORAUTO_TORQUE_TEST_DATABASE_URL;
  assert.ok(connectionString, "Set NORAUTO_TORQUE_TEST_DATABASE_URL for a disposable local norautomatch_torque_test database.");
  const url = new URL(connectionString);
  assert.ok(["postgres:", "postgresql:"].includes(url.protocol));
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.pathname, "/norautomatch_torque_test");
  assert.equal(url.search, "");
  assert.equal(url.hash, "");
  const schema = "torque_test_" + randomUUID().replace(/-/g, "");
  const admin = new Pool({ connectionString, connectionTimeoutMillis: 5000 });
  const pools: Pool[] = [];
  let created = false;
  try {
    await admin.query("CREATE SCHEMA " + schema);
    created = true;
    const options = "-c search_path=" + schema;
    const a = new Pool({ connectionString, options, max: 5, connectionTimeoutMillis: 5000 });
    const b = new Pool({ connectionString, options, max: 5, connectionTimeoutMillis: 5000 });
    pools.push(a, b);
    const migration = readFileSync("infrastructure/norautomatch-crm-v6-public-abuse-control.sql", "utf8");
    await a.query(migration);
    const secret = "local-synthetic-current-key-1234567890";
    const previous = "local-synthetic-rotated-key-1234567890";
    const env: NodeJS.ProcessEnv = {
      NODE_ENV: "production",
      NORAUTO_CRM_DATABASE_URL: connectionString,
      NORAUTO_TRUST_PROXY_NETWORK_HEADERS: "TRUST_DEPLOYMENT_PROXY_NETWORK_HEADERS",
      NORAUTO_PUBLIC_NETWORK_SUBJECT_HEADER: "x-real-ip",
      NORAUTO_PUBLIC_ABUSE_HMAC_SECRET: secret,
    };
    let clock = new Date("2026-12-30T12:00:00Z");
    const storeA = new PostgresPublicAbuseCounterStore(a);
    const storeB = new PostgresPublicAbuseCounterStore(b);
    const gateA = createTorqueSearchAdmissionGate({ env, databaseStoreFactory: () => storeA, now: () => clock });
    const gateB = createTorqueSearchAdmissionGate({ env, databaseStoreFactory: () => storeB, now: () => clock });
    const request = (ip = "203.0.113.1") => new Request("https://example.test", { headers: { "x-real-ip": ip } });
    const results = await Promise.all(Array.from({ length: 30 }, (_, i) => (i % 2 ? gateA : gateB)(request())));
    assert.equal(results.filter(value => value.allowed).length, 20);
    assert.equal(results.filter(value => !value.allowed && value.status === 429).length, 10);
    const persisted = await a.query("SELECT bucket_key, subject_hash, request_count FROM public_abuse_buckets");
    assert.equal(persisted.rowCount, 1);
    assert.equal(persisted.rows[0].bucket_key, TORQUE_SEARCH_ABUSE_BUCKET);
    assert.equal(persisted.rows[0].subject_hash, hashPublicAbuseSubject("203.0.113.1", secret));
    assert.equal(persisted.rows[0].request_count, 30);
    assert.equal((await evaluatePublicAbuse({ store: storeA, networkSubject: "203.0.113.1", hmacSecret: secret, now: clock })).count, 1);
    assert.equal((await gateB(request("203.0.113.2"))).allowed, true);
    env.NORAUTO_PUBLIC_ABUSE_HMAC_SECRET = previous;
    env.NORAUTO_PUBLIC_ABUSE_HMAC_PREVIOUS_SECRET = secret;
    assert.equal((await gateB(request())).allowed, false);
    clock = new Date(clock.getTime() + 300_000);
    assert.equal((await gateA(request())).allowed, true);
    // The route's exact pool timeout policy must fail closed on a locked table.
    // This is a separate real pool with a test-only search_path.
    const lockUrl = new URL(connectionString);
    lockUrl.searchParams.set("options", options);
    const boundedPool = createPostgresCrmPool(lockUrl.toString(), {
      statementTimeoutMs: 3_000, queryTimeoutMs: 5_000,
    });
    pools.push(boundedPool);
    const boundedGate = createTorqueSearchAdmissionGate({
      env, databaseStoreFactory: () => new PostgresPublicAbuseCounterStore(boundedPool), now: () => clock,
    });
    const lock = await b.connect();
    try {
      await lock.query("BEGIN");
      await lock.query("LOCK TABLE public_abuse_buckets IN ACCESS EXCLUSIVE MODE");
      const started = Date.now();
      const blocked = await boundedGate(request("203.0.113.4"));
      assert.equal(blocked.allowed, false);
      if (!blocked.allowed) assert.equal(blocked.status, 503);
      assert.ok(Date.now() - started < 7_000, "database lock must not strand request");
    } finally {
      await lock.query("ROLLBACK");
      lock.release();
    }
    assert.equal((await boundedGate(request("203.0.113.4"))).allowed, true);
    console.log("PASS real PostgreSQL statement timeout and recovery after lock release");
    await a.end();
    pools.shift();
    const outage = await gateA(request());
    assert.equal(outage.allowed, false);
    if (!outage.allowed) assert.equal(outage.status, 503);
    console.log("PASS real local PostgreSQL: two pools, concurrent threshold, hashed storage, lead isolation, rollover, reset, outage");
  } finally {
    try { await Promise.all(pools.map(pool => pool.end())); }
    finally {
      try { if (created) await admin.query("DROP SCHEMA " + schema + " CASCADE"); }
      finally { await admin.end(); }
    }
  }
}
main().catch(error => {
  // Avoid echoing connection details in logs.
  console.error("Torque PostgreSQL integration failed:", error instanceof Error ? error.name : "unknown error");
  process.exitCode = 1;
});
