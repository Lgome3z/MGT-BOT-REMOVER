// tools/evaluate.js
// Measures how accurate the rules are, using comments you labeled yourself
// in the extension's labeling mode (popup -> "Measure accuracy" -> Export).
//
// Usage:
//   node tools/evaluate.js path/to/mgt-labels.json
//
// It re-scores every labeled comment with the CURRENT rules, so you can
// change a weight in extension/rules/, run this again, and see if it helped.
//
// Words used in the output:
//   precision:            of the comments we flagged, how many were really bots
//   recall:               of the real bots, how many we flagged
//   false positive rate:  of the real humans, how many we wrongly flagged
//                         (this is the one that matters most for fairness)

const fs = require("fs");
const MGT = require("../tests/load-rules.js");

const file = process.argv[2];
if (!file) {
  console.log("Usage: node tools/evaluate.js path/to/mgt-labels.json");
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(file, "utf8"));
const items = (data.items || []).filter((item) => item.label === "bot" || item.label === "human");
if (items.length === 0) {
  console.log("No labeled comments found in", file);
  process.exit(1);
}

const bots = items.filter((item) => item.label === "bot").length;
console.log(`\n${items.length} labeled comments: ${bots} bots, ${items.length - bots} humans`);
if (data.note) console.log(`Note in file: ${data.note}`);

const percent = (n, d) => (d === 0 ? "  n/a" : `${((100 * n) / d).toFixed(0).padStart(4)}%`);

// Count right and wrong answers when "flagged" means level is in `flaggedLevels`.
function measure(sensitivity, flaggedLevels) {
  const counts = { tp: 0, fp: 0, fn: 0, tn: 0 };
  const mistakes = [];
  for (const item of items) {
    const result = MGT.scoreComment(item.input, sensitivity);
    const flagged = flaggedLevels.includes(result.level);
    const isBot = item.label === "bot";
    if (flagged && isBot) {
      counts.tp++; // caught a bot
    } else if (flagged && !isBot) {
      counts.fp++; // flagged a real person (bad)
      mistakes.push({ kind: "false positive", item, result });
    } else if (!flagged && isBot) {
      counts.fn++; // missed a bot
      mistakes.push({ kind: "missed bot", item, result });
    } else {
      counts.tn++; // correctly left a real person alone
    }
  }
  return { counts, mistakes };
}

console.log("\nsensitivity | flagged means          | precision | recall | false pos. rate | accuracy");
console.log("------------|------------------------|-----------|--------|-----------------|---------");
for (const sensitivity of ["low", "medium", "high"]) {
  for (const [name, levels] of [
    ["Suspicious or Likely", ["suspicious", "likely"]],
    ["Likely bot only", ["likely"]],
  ]) {
    const { tp, fp, fn, tn } = measure(sensitivity, levels).counts;
    console.log(
      `${sensitivity.padEnd(11)} | ${name.padEnd(22)} |     ${percent(tp, tp + fp)} |  ${percent(tp, tp + fn)} |           ${percent(fp, fp + tn)} |    ${percent(tp + tn, items.length)}`,
    );
  }
}

// Show the mistakes at the default setting, so you know which rules to fix.
const { mistakes } = measure("medium", ["suspicious", "likely"]);
console.log(`\nMistakes at medium sensitivity (showing up to 15 of ${mistakes.length}):`);
for (const { kind, item, result } of mistakes.slice(0, 15)) {
  const reasons = result.reasons.map((r) => r.reason).join("; ") || "no signals";
  console.log(`  [${kind}] @${item.input.username} (score ${result.score}): "${item.input.text.slice(0, 80)}"`);
  console.log(`      reasons: ${reasons}`);
}
console.log();
