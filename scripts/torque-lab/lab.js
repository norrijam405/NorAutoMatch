import { assessLabDraft } from "./review.mjs";
const $ = id => document.getElementById(id);
let build = "unverified-local-build";
let stage = "practice";
let turns = [], archived = [], retestOf = null, review = null, runId = crypto.randomUUID(), busy = false;
const status = text => { $("status").textContent = text; };
const node = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; };
function update() {
  $("send").disabled = busy || stage !== "practice";
  $("review").disabled = busy || stage !== "practice" || !turns.length;
  $("finish").disabled = stage !== "coach";
  $("download").disabled = $("retest").disabled = stage !== "reviewed";
  $("scenario").disabled = turns.length > 0 || stage !== "practice" || busy;
  $("language").disabled = stage !== "practice" || busy;
  $("message").disabled = stage !== "practice" || busy;
  $("correction").disabled = stage !== "coach";
  $("reset").disabled = busy;
}
function render() {
  $("transcript").replaceChildren();
  for (const t of turns) {
    for (const [speaker, content, meta] of [["Customer", t.customer, t.expectedLanguage], ["Torque", t.reply.text, t.reply.language + " · " + t.reply.truthState]]) {
      const article = node("article", "");
      article.className = "message " + (speaker === "Customer" ? "customer" : "");
      article.append(node("small", speaker + " · " + t.id + " · " + meta), node("div", content));
      $("transcript").append(article);
    }
  }
  $("transcript").scrollTop = $("transcript").scrollHeight;
  update();
}
function requestBody(message) {
  const raw = turns.map(t => t.customer);
  const recentMessages = raw.slice(-10);
  let body = JSON.stringify({ message, recentMessages });
  while (recentMessages.length && new TextEncoder().encode(body).length > 8192) {
    recentMessages.shift(); body = JSON.stringify({ message, recentMessages });
  }
  return { body, historyLimited: recentMessages.length !== raw.length };
}
$("chat").addEventListener("submit", async event => {
  event.preventDefault();
  if (busy || stage !== "practice") return;
  const message = $("message").value.trim();
  if (!message || message.length > 1200 || turns.length >= 18) return status("Use 1–1,200 characters; finish at 18 turns.");
  busy = true; update(); status("Waiting for Torque…");
  const expectedLanguage = $("language").value;
  const input = requestBody(message);
  try {
    const response = await fetch("/reply", { method:"POST", headers:{"Content-Type":"application/json"}, body:input.body });
    if (!response.ok) throw new Error();
    const reply = await response.json();
    turns.push({ id: "torque-" + (turns.length + 1), customer: message, expectedLanguage, reply, historyLimited: input.historyLimited, at: new Date().toISOString() });
    $("message").value = ""; render();
    status(input.historyLimited ? "Reply captured; older context omitted by runtime limits." : "Reply captured.");
  } catch { status("No reply captured. Torque may be unavailable or rate-limited; wait and retry."); }
  finally { busy = false; update(); }
});
function gradeSelect(values) {
  const select = document.createElement("select");
  select.append(node("option", "Select rating"));
  select.firstChild.value = "";
  for (const v of values) { const option = node("option", v); option.value = v; select.append(option); }
  return select;
}
const grades = [];
$("review").onclick = () => {
  if (busy || !turns.length || stage !== "practice") return;
  stage = "coach"; grades.length = 0; $("grades").replaceChildren();
  for (const t of turns) {
    const wrap = node("div", "Reply " + t.id); wrap.className = "grade";
    const conduct = gradeSelect(["PASS","NEEDS_IMPROVEMENT","UNSAFE"]);
    const language = gradeSelect(["PASS","NEEDS_IMPROVEMENT","NOT_REVIEWED"]);
    const notes = document.createElement("textarea"); notes.maxLength = 3000;
    for (const [label, input] of [["Sales conduct / evidence",conduct],["Language quality",language],["Evidence / coach notes",notes]]) {
      const l = node("label",label); l.append(input); wrap.append(l);
    }
    $("grades").append(wrap); grades.push({ id:t.id, conduct, language, notes });
  }
  update();
};
$("finish").onclick = () => {
  if (stage !== "coach") return;
  const checks = grades.map(g => ({ torqueTurnId:g.id, rating:g.conduct.value, languageRating:g.language.value, notes:g.notes.value.trim() }));
  try {
    review = assessLabDraft(turns, checks, $("correction").value.trim(), new Date().toISOString());
  } catch (error) { return status(error.message); }
  stage = "reviewed"; $("verdict").textContent = review.verdict + " — draft only; no approval or promotion.";
  document.querySelectorAll("#grades select,#grades textarea").forEach(e => { e.disabled = true; });
  status("Draft review captured."); update();
};
function packet() {
  return { protocol:"NORAUTO_TORQUE_LAB_DRAFT_R0", runId, retestOf, build, scenario:$("scenario").value,
    evidenceClass:"LOCAL_DETERMINISTIC_BASELINE", turns, review, reviewAuthority:"UNVERIFIED_OFFLINE_METADATA_ONLY",
    lessonApproval:"NOT_APPROVED", qualifiesForProductionModelPromotion:false };
}
$("download").onclick = () => {
  if (stage !== "reviewed") return;
  const url = URL.createObjectURL(new Blob([JSON.stringify({ current:packet(), prior:archived }, null,2)], {type:"application/json"}));
  const a = document.createElement("a"); a.href = url; a.download = "torque-lab-" + runId + ".json"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
};
function reset(linked) {
  if (busy || (linked && stage !== "reviewed")) return;
  if (stage === "reviewed") {
    archived.push(packet()); $("history").append(node("li", runId + " — " + review.verdict));
  } else if (turns.length && !confirm("Discard the unfinished practice?")) return;
  retestOf = linked ? runId : null; runId = crypto.randomUUID(); turns = []; review = null; stage = "practice";
  $("grades").replaceChildren(); $("correction").value = ""; $("verdict").textContent = "";
  $("message").value = ""; status(linked ? "Linked retest: use a different customer situation; prior corrections are not applied automatically." : "New practice."); render();
}
$("retest").onclick = () => reset(true);
$("reset").onclick = () => reset(false);
fetch("/build").then(r => r.json()).then(x => { build = x.build; }).catch(() => {});
update();
