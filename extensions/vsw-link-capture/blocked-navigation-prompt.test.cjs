const assert = require("node:assert/strict");
const test = require("node:test");

const {
  buildBlockedNavigationMessage,
  resolveBlockedNavigationAction,
} = require("./blocked-navigation-prompt.js");

test("blocked navigation message explains the score threshold", () => {
  assert.match(
    buildBlockedNavigationMessage({ score: 32, minimumAllowedScore: 50 }),
    /32\/100.*50\/100.*Open this website anyway/,
  );
});

test("Stay here cancels the visit and Open anyway is a one-time override", () => {
  assert.equal(resolveBlockedNavigationAction("stay-here"), false);
  assert.equal(resolveBlockedNavigationAction("open-anyway"), true);
  assert.equal(resolveBlockedNavigationAction("unknown"), false);
});
