// rules/engine.js
// The scoring engine. It adds up many weak "signals" into one score from
// 0 to 100. No single signal decides anything on its own.
//
// This file (and every file in rules/) only does math on plain data:
// it never touches the Instagram page. That's on purpose, so the exact same
// code runs in the extension AND in Node for tests and evaluation.
//
// A signal looks like this:
//   {
//     id: "spam-phrase",            // short unique name
//     category: "spam",             // what kind of bot behavior it points to
//     weight: 40,                   // points added when it matches
//     check(input) { ... }          // returns false, true, or { weight, reason }
//     reason: "Uses a spam phrase", // human-readable "why flagged" text
//   }
//
// The input for one comment looks like this:
//   {
//     username: "jane_doe",
//     text: "check my bio 🔥",
//     hasDefaultAvatar: true | false | null,   // null = we couldn't tell
//     context: { ... },   // facts about the whole comment section (Phase 5)
//     profile: null | { ... }  // profile numbers, if looked up (Phase 4)
//   }

var MGT = (globalThis.MGT = globalThis.MGT || {});

MGT.signals = MGT.signals || [];

// Each rules file calls this to register its signals.
MGT.addSignals = function (list) {
  MGT.signals.push(...list);
};

// Score cut-offs for each sensitivity setting.
// "High" sensitivity flags more comments (and makes more mistakes).
MGT.THRESHOLDS = {
  low: { suspicious: 50, likely: 75 },
  medium: { suspicious: 35, likely: 60 },
  high: { suspicious: 25, likely: 45 },
};

// Turn a score into a level: "likely", "suspicious" or "none".
MGT.levelFor = function (score, sensitivity) {
  const t = MGT.THRESHOLDS[sensitivity] || MGT.THRESHOLDS.medium;
  if (score >= t.likely) return "likely";
  if (score >= t.suspicious) return "suspicious";
  return "none";
};

// Score one comment. Returns { score, level, reasons }.
// reasons is a list of { id, category, weight, reason }, biggest first,
// so the "why flagged" box always shows the most important reason on top.
MGT.scoreComment = function (input, sensitivity = "medium") {
  const reasons = [];
  let total = 0;

  for (const signal of MGT.signals) {
    let result;
    try {
      result = signal.check(input);
    } catch (err) {
      // A broken signal should never break the whole extension.
      result = false;
    }
    if (!result) continue;

    // A signal can return true (use its default weight and reason),
    // or an object to customize them, e.g. { weight: 20, reason: "..." }.
    const weight = result.weight !== undefined ? result.weight : signal.weight;
    const reason = result.reason !== undefined ? result.reason : signal.reason;
    reasons.push({ id: signal.id, category: signal.category, weight, reason });
    total += weight;
  }

  const score = Math.max(0, Math.min(100, Math.round(total)));
  reasons.sort((a, b) => b.weight - a.weight);
  return { score, level: MGT.levelFor(score, sensitivity), reasons };
};

// ---- Small text helpers shared by the rules files ----

// Count emojis in a string.
MGT.countEmojis = function (text) {
  return (text.match(/\p{Extended_Pictographic}/gu) || []).length;
};

// Return the first regex in `patterns` that matches `text`, as the matched
// words (used to quote the phrase in the reason), or null.
MGT.firstMatch = function (text, patterns) {
  for (const pattern of patterns) {
    const m = text.match(pattern);
    if (m) return m[0];
  }
  return null;
};

// In Node (tests and tools/evaluate.js), also export MGT the normal way.
if (typeof module !== "undefined") module.exports = MGT;
