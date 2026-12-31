import assert from "node:assert/strict";
import { buildTorqueConversationRequest, readRecentCustomerMessages, MAX_TORQUE_REQUEST_BYTES } from "../src/lib/torque-conversation-window";

const envelope = { message: "What about mileage?", dealershipId: "orr-nissan-west", catalogScope: "sample" };
const valid = "I need AWD. " + "Check this please. ".repeat(45);
const short = buildTorqueConversationRequest(envelope, [valid, "My max is $35,000"]);
assert.deepEqual(JSON.parse(short.body), { ...envelope, recentMessages: [valid, "My max is $35,000"] });
assert.equal(short.historyLimited, false);
assert.deepEqual(readRecentCustomerMessages(["  ", 1, "x".repeat(1201), valid]), [valid]);

const history = Array.from({ length: 12 }, (_, i) => i + ": " + '🚙á"\\\n'.repeat(150));
const latest = { ...envelope, message: '🚙á"\\\n'.repeat(170) };
const limited = buildTorqueConversationRequest(latest, history);
const payload = JSON.parse(limited.body);
assert.ok(new TextEncoder().encode(limited.body).length <= MAX_TORQUE_REQUEST_BYTES);
assert.equal(payload.message, latest.message);
assert.ok(payload.recentMessages.length > 0 && payload.recentMessages.length < 10);
assert.deepEqual(payload.recentMessages, history.slice(-payload.recentMessages.length));
assert.deepEqual(readRecentCustomerMessages(payload.recentMessages), payload.recentMessages);
assert.equal(limited.historyLimited, true);
const turnLimit = buildTorqueConversationRequest(envelope, Array.from({ length: 11 }, (_, i) => String(i)));
assert.deepEqual(JSON.parse(turnLimit.body).recentMessages, Array.from({ length: 10 }, (_, i) => String(i + 1)));
assert.equal(turnLimit.historyLimited, true);
console.log("PASS_TORQUE_BOUNDED_CONVERSATION_WINDOW");
