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
// Personalized welcome (Wesley, 24 Dec 2026): the new member is
// welcomed BY NAME and thanked for their support in the same DM.
assert.ok(
  text.includes("Thank you for your support, NewTester1"),
  "welcome DM missing the by-name thank-you for their support"
);
assert.ok(text.includes("Welcome to the family"), "welcome DM missing the family welcome line");
// Even a max-length username must still fit the 1000-char cap.
assert.ok(welcomeTutorialText("A".repeat(20)).length <= 1000, "welcome DM too long for a 20-char username");
// Blank username still produces a sane greeting.
assert.ok(welcomeTutorialText("").includes("friend"));
assert.ok(welcomeTutorialText(null).length <= 1000);

console.log(`welcome tutorial tests: OK (${text.length} chars)`);
