// Run: node backend/tests/welcomeTutorial.test.js
// Pure-text tests only — no DB, no network, no secrets.
const assert = require("assert");
const { WELCOME_TUTORIAL_MARKER, welcomeTutorialText } = require("../welcomeTutorial");

const text = welcomeTutorialText("NewTester1");
// ChatMessage caps text at 1000 characters — the tutorial DM must
// fit in ONE message so it is literally the first inbox message.
assert.ok(text.length <= 1000, `tutorial DM is ${text.length} chars, over the 1000 cap`);
assert.ok(text.startsWith(WELCOME_TUTORIAL_MARKER));
assert.ok(text.includes("NewTester1"));
for (const step of ["Profile", "Friends", "Browse", "Chat", "Live", "Alerts", "Share", "❓ Help"]) {
  assert.ok(text.includes(step), `tutorial DM missing step: ${step}`);
}
assert.ok(text.includes("Add to Home Screen"), "iPhone notification steps missing");
assert.ok(text.includes("Destiny"));
// Blank username still produces a sane greeting.
assert.ok(welcomeTutorialText("").includes("friend"));
assert.ok(welcomeTutorialText(null).length <= 1000);

console.log(`welcome tutorial tests: OK (${text.length} chars)`);
