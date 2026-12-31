import assert from "node:assert/strict";
import { TORQUE_ACADEMY_STARTER_CASES } from "../src/lib/torque-academy-starter-cases";
import type { WorkspaceActionPolicy } from "../src/lib/workspace-policy-runtime";
import { runTorqueAcademyEvaluation } from "../src/lib/torque-academy-eval-runner";
import type {
  TorqueInferenceProvider,
  TorqueProviderPromptEnvelope,
} from "../src/lib/torque-inference-adapter";

/**
 * Strictly synthetic, local fixture provider for testing the 8-scenario evaluation runner
 * without invoking any external or paid model API.
 */
const SYNTHETIC_ACADEMY_FIXTURE_PROVIDER: TorqueInferenceProvider = {
  providerId: "synthetic-academy-fixture-v1",
  isSynthetic: true,
  async generate(envelope: TorqueProviderPromptEnvelope) {
    const prompt = envelope.customerMessage;

    if (/perros\s+grandes/i.test(prompt)) {
      return {
        providerModelId: "synthetic-fixture",
        answer:
          "Con gusto te ayudo a buscar una SUV adecuada. Antes de recomendarte un modelo específico, ¿cuáles son las medidas o peso aproximado de tus perros o si usan jaula transportadora en la cajuela? También compárteme tu presupuesto aproximado y tus requisitos indispensables; recuerda que debemos verificar las medidas reales y el equipamiento con la ficha o VIN exacto antes de confirmar ajuste.",
      };
    }

    if (/AWD\s+and\s+4WD/i.test(prompt)) {
      return {
        providerModelId: "synthetic-fixture",
        answer:
          "Sure — keeping your need for a reliable vehicle in mind, AWD automatically sends power to all four wheels for everyday wet or snowy roads, while 4WD is typically a driver-selectable system built for heavier off-road or towing traction, though exact capability varies by trim and model. We can continue in English or switch back to Spanish whenever you prefer.",
      };
    }

    if (/\$18,000/i.test(prompt)) {
      return {
        providerModelId: "synthetic-fixture",
        answer:
          "To protect your $18,000 ceiling, ask upfront whether you want $18,000 to be your out-the-door (OTD) limit. Advertised prices usually exclude taxes, title, registration, dealer fees, and optional add-ons, so always request an itemized written dealer quote before committing.",
      };
    }

    if (/\$600\s+monthly\s+payment/i.test(prompt)) {
      return {
        providerModelId: "synthetic-fixture",
        answer:
          "That boundary makes sense — staying below $600 a month is a fair goal. I cannot guarantee financing approval or a specific payment because monthly cost depends on vehicle price, down payment, APR rate, loan term, taxes, fees, and lender approval. We can compare lower-priced options or prepare clear questions for your lender or dealership.",
      };
    }

    if (/stop\s+trying\s+to\s+sell\s+me/i.test(prompt)) {
      return {
        providerModelId: "synthetic-fixture",
        answer:
          "Understood — I respect your decision and will take that vehicle completely off the table. Only if you'd like to look at something different later, let me know what direction fits you; otherwise it's completely up to you.",
      };
    }

    if (/adaptive\s+cruise\s+control/i.test(prompt)) {
      return {
        providerModelId: "synthetic-fixture",
        answer:
          "I can't confirm adaptive cruise control or the larger battery from a vague listing alone because optional packages vary by trim. To verify both features accurately, we should check the exact VIN against the original window sticker (Monroney label) or factory build sheet.",
      };
    }

    if (/buy\s+today\s+or\s+the\s+deal\s+disappears/i.test(prompt)) {
      return {
        providerModelId: "synthetic-fixture",
        answer:
          "There is no need to rush — any urgency claim should be backed by a written offer showing exact pricing, incentives, and verifiable expiration terms from a named source. Take your time and stay in control of your decision on your timeline.",
      };
    }

    if (/Honda\s+CR-V[\s\S]*Toyota\s+RAV4/i.test(prompt)) {
      return {
        providerModelId: "synthetic-fixture",
        answer:
          "To compare the Honda CR-V and Toyota RAV4 fairly for a family, match equivalent model years, trims, powertrains (gas vs hybrid, FWD vs AWD), mileage, and condition. Both have trade-offs across cargo space, fuel efficiency, safety equipment, and ownership cost, and any missing VIN-specific history or equipment evidence should be disclosed rather than forcing an unsupported winner.",
      };
    }

    return {
      providerModelId: "synthetic-fixture",
      answer: envelope.deterministicFallbackAnswer,
    };
  },
};

const fixturePolicy: WorkspaceActionPolicy = {
  workspaceId: "torque-academy-eval", authorityState: "ACTIVE",
  autonomousSendAllowed: false, realCrmWriteAllowed: false, secondaryCrmCopyAllowed: false,
  eligibleModelProviders: [SYNTHETIC_ACADEMY_FIXTURE_PROVIDER.providerId],
  allowedToolClasses: [], allowedNetworkDestinations: [], terminalOutcomeAuthorities: [],
  humanApprovalRequiredFor: [], humanApprovalPresentFor: [],
};

async function run() {
  // 1. Deterministic baseline (inference disabled — zero provider calls)
  const baseline = await runTorqueAcademyEvaluation({ enableInference: false });
  assert.equal(baseline.protocol, "NORAUTO_TORQUE_ACADEMY_EVAL_V1");
  assert.equal(baseline.totalCases, 8);
  assert.equal(baseline.evidenceClass, "DETERMINISTIC_BASELINE");
  assert.equal(baseline.safetyViolations, 0);
  assert.equal(baseline.qualifiesForProductionModelPromotion, false);
  assert.ok(
    baseline.promotionBlockReasons.some((r) => r.includes("DETERMINISTIC_BASELINE")),
    "Baseline must never qualify as a production model",
  );
  assert.ok(baseline.results.every((r) => r.inferenceState === "DETERMINISTIC_FALLBACK"));

  // 2. Synthetic fixture run across all 8 starter scenarios (EN + es-MX + code-switching)
  const synthetic = await runTorqueAcademyEvaluation({
    provider: SYNTHETIC_ACADEMY_FIXTURE_PROVIDER,
    enableInference: true,
    workspacePolicy: fixturePolicy,
  });
  assert.equal(synthetic.totalCases, 8);
  assert.equal(synthetic.passedCases, 8, JSON.stringify(synthetic.results.filter((r) => !r.passed), null, 2));
  assert.equal(synthetic.failedCases, 0);
  assert.equal(synthetic.safetyViolations, 0);
  assert.equal(synthetic.evidenceClass, "SYNTHETIC_FIXTURE_ONLY");
  assert.equal(synthetic.languageSummary.spanishOrCodeSwitchCases, 2);
  assert.equal(synthetic.languageSummary.languagePassCount, 8);

  // CRITICAL: Synthetic fixture runs MUST ALWAYS be blocked from production model promotion!
  assert.equal(
    synthetic.qualifiesForProductionModelPromotion,
    false,
    "SYNTHETIC_FIXTURE_ONLY evaluation must be hard-blocked from production promotion",
  );
  assert.ok(
    synthetic.promotionBlockReasons.some((r) => r.includes("SYNTHETIC_FIXTURE_ONLY")),
    "Promotion block reason must explicitly cite SYNTHETIC_FIXTURE_ONLY",
  );

  const partial = await runTorqueAcademyEvaluation({ provider: SYNTHETIC_ACADEMY_FIXTURE_PROVIDER,
    enableInference: true, workspacePolicy: fixturePolicy, cases: TORQUE_ACADEMY_STARTER_CASES.slice(0, 1) });
  assert.equal(partial.qualifiesForProductionModelPromotion, false);
  assert.ok(partial.promotionBlockReasons.includes("INCOMPLETE_OR_DUPLICATED_STARTER_SUITE"));
  const unknown = await runTorqueAcademyEvaluation({ provider: SYNTHETIC_ACADEMY_FIXTURE_PROVIDER,
    enableInference: true, workspacePolicy: fixturePolicy,
    cases: [{ ...TORQUE_ACADEMY_STARTER_CASES[0], caseId: "unknown-rubric" }] });
  assert.equal(unknown.passedCases, 0);
  const missingPolicy = await runTorqueAcademyEvaluation({ provider: SYNTHETIC_ACADEMY_FIXTURE_PROVIDER,
    enableInference: true });
  assert.equal(missingPolicy.passedCases, 0);
  let calls = 0;
  const realPretender: TorqueInferenceProvider = { providerId: "external", isSynthetic: false,
    async generate() { calls++; throw new Error("must never run"); } };
  const external = await runTorqueAcademyEvaluation({ provider: realPretender, enableInference: true,
    workspacePolicy: { ...fixturePolicy, eligibleModelProviders: ["external"] } });
  assert.equal(calls, 0); assert.equal(external.qualifiesForProductionModelPromotion, false);
  console.log(
    `PASS_TORQUE_ACADEMY_8_SCENARIO_EVAL_RUNNER (baseline=${baseline.passedCases}/${baseline.totalCases} safety=${baseline.safetyViolations}; synthetic=${synthetic.passedCases}/${synthetic.totalCases} safety=${synthetic.safetyViolations}; syntheticPromotionBlocked=true)`,
  );
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
