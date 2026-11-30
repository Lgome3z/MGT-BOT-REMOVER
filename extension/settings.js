// settings.js
// Default settings, shared by the content script and the popup so they
// always agree. The popup saves changes to chrome.storage.sync, and the
// content script listens for those changes.
//
// Every file in this extension hangs its code off one shared object, MGT,
// so they can use each other without a bundler or import statements.

var MGT = (globalThis.MGT = globalThis.MGT || {});

MGT.DEFAULT_SETTINGS = {
  enabled: true, // show labels at all
  hideFlagged: false, // hide comments marked "Suspicious" or "Likely bot"
  sensitivity: "medium", // "low", "medium" or "high" (see rules/engine.js)
  profileLookups: false, // Tier 2: look up profiles of suspicious accounts (profile.js)
  labelMode: false, // Phase 6: show "Bot" / "Human" buttons on every comment
};
