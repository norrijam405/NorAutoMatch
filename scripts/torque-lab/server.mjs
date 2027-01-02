import { createServer } from "node:http";
import { readFile, readdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { once } from "node:events";

const root = fileURLToPath(new URL("../../", import.meta.url));
const assets = { "/": ["index.html", "text/html"], "/lab.js": ["lab.js", "text/javascript"], "/lab.css": ["lab.css", "text/css"], "/review.mjs": ["review.mjs", "text/javascript"] };
const host = "127.0.0.1";
const headers = {
  "Cache-Control": "no-store, private", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
};
function send(res, status, body, type = "application/json") {
  res.writeHead(status, { ...headers, "Content-Type": type + "; charset=utf-8" });
  res.end(type === "application/json" ? JSON.stringify(body) : body);
}
async function readRequest(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 8192) throw new Error("INVALID_REQUEST");
    chunks.push(chunk);
  }
  const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if (!data || Object.keys(data).sort().join(",") !== "message,recentMessages" ||
      typeof data.message !== "string" || !data.message.trim() || data.message.length > 1200 ||
      !Array.isArray(data.recentMessages) || data.recentMessages.length > 10 ||
      data.recentMessages.some(x => typeof x !== "string" || !x.trim() || x.length > 1200)) throw new Error("INVALID_REQUEST");
  return { message: data.message.trim(), recentMessages: data.recentMessages };
}
export function createLabServer({ respond, build }) {
  let busy = false;
  return createServer(async (req, res) => {
    const expected = host + ":" + res.socket.localPort;
    if (req.socket.remoteAddress !== host || req.headers.host !== expected ||
        (req.headers.origin && req.headers.origin !== "http://" + expected)) {
      return send(res, 403, { error: "LOCAL_ONLY" });
    }
    if (req.method === "GET" && Object.hasOwn(assets, req.url)) {
      const [file, type] = assets[req.url];
      return send(res, 200, await readFile(new URL(file, import.meta.url), "utf8"), type);
    }
    if (req.method === "GET" && req.url === "/build") return send(res, 200, { build });
    if (req.method !== "POST" || req.url !== "/reply") return send(res, 404, { error: "NOT_FOUND" });
    if (req.headers.origin !== "http://" + expected || req.headers["content-type"] !== "application/json") {
      return send(res, 403, { error: "SAME_ORIGIN_REQUIRED" });
    }
    if (busy) return send(res, 429, { error: "REPLY_IN_PROGRESS" });
    busy = true;
    try {
      let input;
      try { input = await readRequest(req); } catch { return send(res, 400, { error: "INVALID_REQUEST" }); }
      const reply = await respond(input);
      const runtime = reply?.torqueRuntime;
      if (runtime?.state !== "DETERMINISTIC_FALLBACK" || runtime.customerFacingInferenceEnabled !== false ||
          runtime.googleSearchGroundingEnabled !== false || runtime.providerId !== "none" ||
          reply?.evidenceBoundary?.externalResearchCount !== 0 || reply.mode === "verified-live" ||
          typeof reply.answer !== "string" || !reply.answer.trim() || reply.answer.length > 12000) {
        return send(res, 502, { error: "REPLY_NOT_SAFE_FOR_LAB" });
      }
      return send(res, 200, { text: reply.answer, language: reply.languageMetadata?.responseLanguage ?? "und",
        truthState: reply.truthState ?? "UNKNOWN", guidance: reply.salesGuidance?.kind ?? null });
    } catch {
      return send(res, 502, { error: "TORQUE_UNAVAILABLE_OR_RATE_LIMITED" });
    } finally { busy = false; }
  });
}
async function freePort() {
  const probe = createServer();
  probe.listen(0, host);
  await once(probe, "listening");
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  return port;
}
async function main() {
  // Next loads dotenv files itself. Refuse to start rather than risk credentials.
  if ((await readdir(root)).some(name => name.startsWith(".env") && name !== ".env.example")) {
    throw new Error("Use a clean, credential-free checkout (no .env files except .env.example).");
  }
  const port = await freePort();
  const env = Object.fromEntries(["PATH", "HOME", "USERPROFILE", "SystemRoot", "TEMP", "TMP", "TMPDIR"].flatMap(key =>
    process.env[key] ? [[key, process.env[key]]] : []));
  Object.assign(env, { NEXT_TELEMETRY_DISABLED: "1", NORAUTO_INVENTORY_MODE: "demo", NORAUTO_TORQUE_STANDALONE_DEMO: "1",
    NORAUTO_SKIP_CRM_MIGRATIONS: "1", NORAUTO_TORQUE_PREVIEW_VERIFIED_READ_ONLY: "0", NODE_ENV: "development" });
  const child = spawn(process.execPath, [resolve(root, "node_modules/next/dist/bin/next"), "dev", "--hostname", host, "--port", String(port)],
    { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] });
  let ready = false;
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Torque startup timed out")), 60000);
      child.once("error", error => { clearTimeout(timer); reject(error); });
      child.once("exit", () => { clearTimeout(timer); reject(new Error("Torque exited before ready")); });
      child.stdout.on("data", chunk => { if (/Ready in/i.test(String(chunk))) { clearTimeout(timer); ready = true; resolve(); } });
      child.stderr.resume();
    });
    const build = await new Promise(resolveBuild => {
      const git = spawn("git", ["rev-parse", "HEAD"], { cwd: root, stdio: ["ignore", "pipe", "ignore"] });
      let sha = ""; git.stdout.on("data", x => { sha += x; });
      git.on("error", () => resolveBuild("unverified-local-build"));
      git.on("close", code => resolveBuild(code === 0 ? sha.trim() + " (local source; may include changes)" : "unverified-local-build"));
    });
    const server = createLabServer({ build, respond: async input => {
      if (!ready || child.exitCode !== null) throw new Error("not ready");
      const response = await fetch("http://" + host + ":" + port + "/api/torque/search", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input),
        redirect: "error", signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) throw new Error("reply unavailable");
      return response.json();
    } });
    const stop = () => { ready = false; server.close(); child.kill(); };
    process.once("SIGINT", stop); process.once("SIGTERM", stop);
    child.once("exit", () => { ready = false; server.close(); });
    server.listen(0, host);
    await once(server, "listening");
    console.log("Torque Sales Laboratory: http://" + host + ":" + server.address().port);
    console.log("Fictional training only. Stop with Ctrl+C. Inference and external research disabled.");
  } catch (error) { child.kill(); throw error; }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
