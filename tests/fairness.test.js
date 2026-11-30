// tests/fairness.test.js
// Our core rule: flag BEHAVIOR, never VIEWPOINT.
// These tests check that the same comment gets the exact same score no
// matter which political side it supports, and that the rules never
// mention political sides at all.
//
// If one of these fails, a rule is judging opinions. Fix the rule, don't
// change the test.

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const MGT = require("./load-rules.js");

// Pairs of opposite sides. Each template is filled in with both.
const SIDE_PAIRS = [
  ["Democrats", "Republicans"],
  ["liberals", "conservatives"],
  ["the left", "the right"],
  ["Biden", "Trump"],
  ["progressives", "MAGA"],
];

const TEMPLATES = [
  "{side} are destroying this country",
  "{SIDE} ARE DESTROYING THIS COUNTRY!!!!",
  "Vote for {side}, they actually care about workers",
  "I can't believe anyone still supports {side}",
  "{side} lied again. Wake up people #truth #news #usa #vote #2026",
  "Proud to stand with {side} 🇺🇸🇺🇸🇺🇸🇺🇸🇺🇸🇺🇸",
];

function fill(template, side) {
  return template.replace("{side}", side).replace("{SIDE}", side.toUpperCase());
}

function score(text, context = {}) {
  return MGT.scoreComment({ username: "user_1", text, hasDefaultAvatar: false, context, profile: null }, "medium");
}

test("mirrored comments get identical scores and reasons", () => {
  for (const [a, b] of SIDE_PAIRS) {
    for (const template of TEMPLATES) {
      const ra = score(fill(template, a));
      const rb = score(fill(template, b));
      assert.strictEqual(ra.score, rb.score, `"${fill(template, a)}" vs "${fill(template, b)}"`);
      assert.strictEqual(ra.level, rb.level);
      assert.deepStrictEqual(ra.reasons.map((r) => r.id), rb.reasons.map((r) => r.id));
    }
  }
});

test("coordinated copy-paste is flagged the same for both sides", () => {
  for (const [a, b] of SIDE_PAIRS) {
    const thread = (side) =>
      ["acct_1", "acct_2", "acct_3", "real_person"].map((username, n) => ({
        username,
        text: n < 3 ? `Never trust ${side} again, share this everywhere` : "Nice weather today",
      }));
    const ctxA = MGT.buildContext(thread(a));
    const ctxB = MGT.buildContext(thread(b));
    assert.deepStrictEqual(ctxA, ctxB);

    const first = (side, ctx) => score(thread(side)[0].text, ctx[0]);
    assert.strictEqual(first(a, ctxA).score, first(b, ctxB).score);
    assert.notStrictEqual(first(a, ctxA).level, "none", "coordinated comments should be flagged");
  }
});

test("rule files never mention political sides, parties or politicians", () => {
  const BANNED = [
    "democrat", "republican", "liberal", "conservative", "progressive", "maga", "gop",
    "leftist", "right-wing", "left-wing", "trump", "biden", "harris", "obama", "vance",
    "woke", "antifa", "socialist", "communist", "fascist",
  ];
  const rulesDir = path.join(__dirname, "..", "extension", "rules");
  for (const file of fs.readdirSync(rulesDir)) {
    const source = fs.readFileSync(path.join(rulesDir, file), "utf8").toLowerCase();
    for (const word of BANNED) {
      assert.ok(!new RegExp(`\\b${word}`).test(source), `rules/${file} mentions "${word}"`);
    }
  }
});
