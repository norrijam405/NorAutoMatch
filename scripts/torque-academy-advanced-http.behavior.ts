import assert from "node:assert/strict";
import { TORQUE_ADVANCED_ACADEMY_CASES } from "../src/lib/torque-academy-advanced-cases";
import { captureAdvancedRolePlay } from "../src/lib/torque-academy-advanced-runner";

async function main() {
  const base = new URL(process.env.NORAUTO_TORQUE_TEST_HTTP_URL ?? "http://127.0.0.1:43205");
  assert.equal(base.protocol, "http:");
  assert.equal(base.hostname, "127.0.0.1");
  assert.equal(base.pathname, "/");
  assert.equal(base.search + base.hash + base.username + base.password, "");
  const runtimeBuild = process.env.NORAUTO_TORQUE_TEST_BUILD;
  assert.ok(runtimeBuild, "Provide the tested build reference");
  let total = 0, languageMismatches = 0;
  for (const [index, scenario] of TORQUE_ADVANCED_ACADEMY_CASES.entries()) {
    const capture = await captureAdvancedRolePlay({
      scenario, runId: scenario.caseId + "-local", runtimeBuild, evidenceClass: "LOCAL_DETERMINISTIC_BASELINE",
      respond: async payload => {
        const response = await fetch(new URL("/api/torque/search", base), { method: "POST",
          headers: { "content-type": "application/json", "x-forwarded-for": `192.0.2.${150 + index}` },
          body: JSON.stringify(payload), redirect: "error", signal: AbortSignal.timeout(20000) });
        assert.equal(response.status, 200);
        assert.match(response.headers.get("cache-control") ?? "", /no-store/);
        const data = await response.json();
        assert.equal(data.torqueRuntime.customerFacingInferenceEnabled, false);
        assert.equal(data.torqueRuntime.googleSearchGroundingEnabled, false);
        assert.equal(data.evidenceBoundary.dealershipMatchCount, 0);
        if (payload.message === "No gracias, no me interesa.") {
          assert.equal(data.salesGuidance?.kind, "STOPPED");
          assert.deepEqual(data.matches, []);
          assert.equal(data.handoff.required, false);
        }
        return { text: data.answer ?? data.message, reportedLanguage: data.languageMetadata.responseLanguage };
      },
    });
    total += capture.turns.length;
    const mismatches = capture.turns.filter((turn, i) => turn.reply.reportedLanguage !== scenario.turns[i].expectedReplyLanguage).length;
    languageMismatches += mismatches;
    assert.equal(capture.state, "AWAITING_HUMAN_REVIEW");
    console.log(`${scenario.caseId}: ${capture.turns.length} responses, ${mismatches} declared-language mismatches, HUMAN_REVIEW_PENDING`);
    // Authored synthetic prompts and representative-mode replies only. Output is
    // the review packet, not a pass grade, lesson, or live-model receipt.
    console.log(JSON.stringify({ capture, coachRubric: scenario }));
  }
  assert.equal(total, 42);
  console.log(`CAPTURE COMPLETE: 14 cases, ${total} responses, ${languageMismatches} declared-language mismatches; 0 human-reviewed; no qualification`);
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
