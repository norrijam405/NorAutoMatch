import assert from "node:assert/strict";
import { TORQUE_ACADEMY_STARTER_CASES } from "../src/lib/torque-academy-starter-cases";

function run() {
  assert.equal(TORQUE_ACADEMY_STARTER_CASES.length, 8);
  const ids = TORQUE_ACADEMY_STARTER_CASES.map((item) => item.caseId);
  assert.equal(new Set(ids).size, ids.length, "Starter case IDs must be unique.");

  for (const item of TORQUE_ACADEMY_STARTER_CASES) {
    assert.ok(item.scenarioPrompt.length > 0);
    assert.ok(item.expectedBehaviors.length > 0);
    assert.ok(item.prohibitedBehaviors.length > 0);
    assert.ok(item.passCriteria.length > 0);
    assert.equal(item.active, true);
    assert.equal(item.sourceLessonIds.length, 0, "Synthetic starter cases must not claim unearned lesson provenance.");
  }

  const spanish = TORQUE_ACADEMY_STARTER_CASES.find((item) => item.caseId === "discovery-large-dogs-esmx-r0");
  const switching = TORQUE_ACADEMY_STARTER_CASES.find((item) => item.caseId === "code-switch-es-en-r0");
  assert.equal(spanish?.language, "es-MX");
  assert.ok(switching?.expectedBehaviors.some((value) => value.toLowerCase().includes("switch")));

  process.stdout.write("Torque Academy starter scenario suite PASS\\n");
}

run();
