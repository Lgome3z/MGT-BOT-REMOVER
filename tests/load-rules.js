// tests/load-rules.js
// Loads settings.js and the rules/ files in the SAME order as manifest.json,
// so tests and tools/evaluate.js run exactly the code the extension runs.
// Returns the shared MGT object.

const path = require("path");
const manifest = require("../extension/manifest.json");

const files = manifest.content_scripts[0].js.filter(
  (file) => file === "settings.js" || file.startsWith("rules/"),
);
for (const file of files) require(path.join(__dirname, "..", "extension", file));

module.exports = globalThis.MGT;
