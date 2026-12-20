const test = require("node:test");
const assert = require("node:assert");
const { isEntitled, PRICING, looksSecret } = require("../aiSync");
test("pricing $1.99 one agent", () => { assert.equal(PRICING.priceCents, 199); assert.equal(PRICING.agentsIncluded, 1); });
test("entitlement gate", () => {
  assert.equal(isEntitled(null), false);
  assert.equal(isEntitled({ role: "user" }), false);
  assert.equal(isEntitled({ role: "admin" }), true);
  assert.equal(isEntitled({ role: "user", aiAgentSubscription: { status: "active", currentPeriodEnd: new Date(Date.now() + 864e5) } }), true);
  assert.equal(isEntitled({ role: "user", aiAgentSubscription: { status: "active", currentPeriodEnd: new Date(Date.now() - 864e5) } }), false);
  assert.equal(isEntitled({ role: "user", aiAgentSubscription: { status: "cancelled" } }), false);
});
test("secret refusal", () => { assert.equal(looksSecret("api_key=abc"), true); assert.equal(looksSecret("hello amber"), false); });
