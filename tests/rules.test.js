// tests/rules.test.js
// Checks the scoring rules on example comments.
// Run all tests with:  node --test
// (Uses Node's built-in test runner, so there's nothing to install.)

const test = require("node:test");
const assert = require("node:assert");
const MGT = require("./load-rules.js");

// Build a scoring input with sensible defaults.
function input(text, extra = {}) {
  return { username: "someone", text, hasDefaultAvatar: false, context: {}, profile: null, ...extra };
}

const level = (i) => MGT.scoreComment(i, "medium").level;
const ids = (i) => MGT.scoreComment(i, "medium").reasons.map((r) => r.id);

test("obvious OnlyFans-style spam is a likely bot", () => {
  const i = input("Check my bio for spicy pics 🔞", { username: "anna_bella48211", hasDefaultAvatar: true });
  assert.strictEqual(level(i), "likely");
});

test("crypto scam pointing to another account is flagged", () => {
  const i = input("I earned $5,000 a week thanks to @fx_trades_mgr, contact him on WhatsApp");
  assert.notStrictEqual(level(i), "none");
});

test("every flag comes with at least one human-readable reason", () => {
  const result = MGT.scoreComment(input("link in bio 🔥🔥🔥🔥🔥🔥"), "medium");
  assert.notStrictEqual(result.level, "none");
  assert.ok(result.reasons.length > 0);
  for (const r of result.reasons) assert.ok(typeof r.reason === "string" && r.reason.length > 5);
});

test("normal comments from real-looking people are NOT flagged", () => {
  const normal = [
    "This is such a beautiful place, I went there last summer with my family",
    "Lol same 😂",
    "nice pic",
    "I completely disagree with this take, the numbers don't support it",
    "Congrats on the new job!! So proud of you",
    "Where did you get that jacket?",
    "😍😍😍",
    "Bitcoin is down again, glad I sold last week",
  ];
  for (const text of normal) {
    assert.strictEqual(level(input(text, { username: "maria.lopez" })), "none", `wrongly flagged: "${text}"`);
  }
});

test("username ending in a long number string is a signal", () => {
  assert.ok(ids(input("hi", { username: "jessica_m83920" })).includes("username-pattern"));
  assert.ok(!ids(input("hi", { username: "jessica_m" })).includes("username-pattern"));
});

test("sensitivity changes the cut-offs", () => {
  const i = input("dm me"); // 40 points
  assert.strictEqual(MGT.scoreComment(i, "low").level, "none");
  assert.strictEqual(MGT.scoreComment(i, "medium").level, "suspicious");
  assert.strictEqual(MGT.scoreComment(i, "high").level, "suspicious");
});

test("profile signals: bot-like numbers raise the score", () => {
  const profile = { followers: 12, following: 3000, posts: 0, bio: "linktr.ee/me", externalUrl: "", isVerified: false };
  const result = MGT.scoreComment(input("dm me", { profile }), "medium");
  assert.strictEqual(result.level, "likely");
  for (const id of ["no-posts", "follow-ratio", "promo-bio"]) {
    assert.ok(result.reasons.some((r) => r.id === id), `missing ${id}`);
  }
});

test("profile signals: verified / established accounts lower the score", () => {
  const profile = { followers: 250000, following: 300, posts: 900, bio: "", externalUrl: "", isVerified: true };
  const text = "Thanks to @my_coach for the advice, contact him on telegram";
  assert.notStrictEqual(level(input(text)), "none");
  assert.strictEqual(level(input(text, { profile })), "none");
});

test("a profile that wasn't found adds nothing", () => {
  assert.deepStrictEqual(ids(input("hello there", { profile: { missing: true } })), []);
});

test("buildContext finds the same text posted by different accounts", () => {
  const comments = [
    { username: "a1", text: "This country is finished, wake up people!!" },
    { username: "b2", text: "this country is FINISHED. Wake up people" },
    { username: "c3", text: "This country is finished wake up people 🇺🇸" },
    { username: "d4", text: "Great photo of the sunset" },
  ];
  const ctx = MGT.buildContext(comments);
  assert.deepStrictEqual(ctx.map((c) => c.duplicateAccounts), [2, 2, 2, 0]);
});

test("buildContext ignores short common replies like 'so true'", () => {
  const ctx = MGT.buildContext([
    { username: "a", text: "so true" },
    { username: "b", text: "so true" },
  ]);
  assert.deepStrictEqual(ctx.map((c) => c.duplicateAccounts), [0, 0]);
});

test("buildContext counts comments per account (flooding)", () => {
  const comments = Array.from({ length: 5 }, (_, n) => ({ username: "spammer", text: `comment number ${n}` }));
  comments.push({ username: "other", text: "hello" });
  const ctx = MGT.buildContext(comments);
  assert.strictEqual(ctx[0].userCommentCount, 5);
  assert.strictEqual(ctx[5].userCommentCount, 1);
  assert.ok(ids(input("x", { context: ctx[0] })).includes("flooding"));
});

test("copy-pasted text across 3+ accounts gets flagged", () => {
  const ctx = { duplicateAccounts: 3, userCommentCount: 1 };
  assert.notStrictEqual(level(input("They are lying to you, do your own research", { context: ctx })), "none");
});
