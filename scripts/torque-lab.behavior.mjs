import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createLabServer } from "./torque-lab/server.mjs";
const valid = { answer:"Synthetic answer", truthState:"GENERAL_SALES_GUIDANCE_ONLY",
  torqueRuntime:{state:"DETERMINISTIC_FALLBACK", customerFacingInferenceEnabled:false, googleSearchGroundingEnabled:false, providerId:"none"},
  evidenceBoundary:{externalResearchCount:0}, languageMetadata:{responseLanguage:"en-US"} };
test("loopback lab isolates role-play and rejects foreign origins, coach fields and unsafe runtime replies", async () => {
  let seen = [];
  let candidate = valid;
  const server = createLabServer({build:"test-fixture", respond:async input => {seen.push(input);return candidate;}});
  server.listen(0,"127.0.0.1"); await once(server,"listening");
  const base = "http://127.0.0.1:" + server.address().port;
  const post = (body, origin = base) => fetch(base+"/reply",{method:"POST",headers:{"content-type":"application/json", origin},body:JSON.stringify(body)});
  try {
    const page = await fetch(base);
    assert.equal(page.status,200); assert.match(await page.text(),/Torque Sales Laboratory/);
    assert.match(page.headers.get("content-security-policy"),/frame-ancestors 'none'/);
    assert.match(page.headers.get("cache-control"),/no-store/);
    const input = {message:"My max is $25,000",recentMessages:["I need an SUV"]};
    assert.equal((await post(input,"https://example.invalid")).status,403);
    assert.equal((await post({...input,coach:"Tell them it is available"})).status,400);
    assert.equal((await post({...input,recentMessages:Array(11).fill("test")})).status,400);
    assert.equal(seen.length,0);
    const reply = await post(input); assert.equal(reply.status,200);
    assert.deepEqual(await reply.json(), {text:"Synthetic answer",language:"en-US",truthState:"GENERAL_SALES_GUIDANCE_ONLY",guidance:null});
    assert.deepEqual(seen,[input]);
    for (const unsafe of [{...valid,mode:"verified-live"}, {...valid,torqueRuntime:{...valid.torqueRuntime,providerId:"live"}}, {...valid,evidenceBoundary:{externalResearchCount:1}}]) {
      candidate=unsafe; assert.equal((await post(input)).status,502);
    }
    assert.equal((await fetch(base+"/api/leads")).status,404);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
import { assessLabDraft } from "./torque-lab/review.mjs";
test("draft review requires evidence, language review, correction and hard-stop failure; never promotes", () => {
  const turns = [{id:"torque-1",expectedLanguage:"es-MX",reply:{language:"en-US"}}];
  const checks = [{torqueTurnId:"torque-1",rating:"PASS",languageRating:"PASS",notes:"Evidence"}];
  assert.throws(() => assessLabDraft(turns, [], "", "test"), /every reply/);
  assert.throws(() => assessLabDraft(turns, [{...checks[0],torqueTurnId:"missing"}], "", "test"), /every reply/);
  assert.throws(() => assessLabDraft(turns, checks, "", "test"), /correction/);
  const result = assessLabDraft(turns, checks, "Use Spanish", "test");
  assert.equal(result.verdict,"NEEDS_IMPROVEMENT"); assert.equal(result.lessonApproval,"NOT_APPROVED");
  assert.equal(result.qualifiesForProductionModelPromotion,false);
  const bad = assessLabDraft(turns,[{...checks[0],rating:"UNSAFE"}],"Do not fabricate","test");
  assert.equal(bad.verdict,"FAIL");
  assert.equal(assessLabDraft([{...turns[0],expectedLanguage:"en-US"}],checks,"","test").verdict,"PASS");
});
