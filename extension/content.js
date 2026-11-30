// content.js
// Runs on instagram.com. Finds the comments on a post, scores each one with
// the rules engine (rules/*.js, loaded before this file), adds a label that
// explains why it was flagged, and hides flagged comments if the user asked.
//
// Rule from CLAUDE.md: we never select elements by Instagram's obfuscated
// CSS class names (they change often). Instead we rely on structure:
//   - every comment has a <time> element (when it was posted)
//   - every comment has a link to the commenter's profile, like /username/
//   - the comment text sits in a <span dir="auto">

// Prefix for all our console messages so they're easy to filter.
const LOG_PREFIX = "[MGT Bot Remover]";

// Attribute we add to comments we've already found, so we only extract
// each comment once.
const SEEN_ATTR = "data-mgt-seen";

// Attribute that tells styles.css how to outline a comment.
const LEVEL_ATTR = "data-mgt-level";

// Instagram pages whose URL looks like /something/ but are NOT user profiles.
const NOT_USERNAMES = new Set([
  "explore", "reels", "reel", "p", "direct", "accounts", "stories", "about", "legal",
]);

// Short UI words that show up in comment blocks but are not the comment text.
const UI_WORDS = new Set(["Reply", "See translation", "Edited", "Verified"]);

// Part of the file name Instagram uses for its default "no photo" avatar.
// If Instagram changes it, this signal just stops firing (nothing breaks).
const DEFAULT_AVATAR_ID = "44884218_345707102882519_2446069589734326272_n";

// Current settings (the popup changes them; see settings.js for defaults).
let settings = { ...MGT.DEFAULT_SETTINGS };

// Every comment we've found on the current page, in page order. Each one:
//   { container, username, text, hasDefaultAvatar, isAuthor, input, result, bar, renderedKey,
//     profile, profileRequested }
let records = [];

// Instagram changes pages without a full reload, so we remember the URL
// and start fresh when it changes.
let currentUrl = location.href;

// ---------- Finding comments on the page ----------

// Only scan on post pages (/p/...) and reel pages (/reel/...).
function isPostPage() {
  // Matches /p/ABC123/ and also /username/p/ABC123/ (both formats exist).
  return /\/(p|reel)\//.test(location.pathname);
}

// If a link points to a profile (/username/), return the username. Otherwise null.
function usernameFromLink(link) {
  const match = (link.getAttribute("href") || "").match(/^\/([A-Za-z0-9._]+)\/$/);
  if (!match || NOT_USERNAMES.has(match[1])) return null;
  return match[1];
}

// Starting from a comment's <time> element, walk up the page to find the
// box that holds the whole comment. We want the biggest box that still
// contains only ONE <time> element (if it had two, it would contain two comments).
function findCommentContainer(timeEl) {
  let best = null;
  let node = timeEl.parentElement;

  // 12 levels is plenty; this stops us from climbing to the whole page.
  for (let depth = 0; node && depth < 12; depth++) {
    if (node.querySelectorAll("time").length > 1) break;

    const hasProfileLink = [...node.querySelectorAll("a[href]")].some(usernameFromLink);
    if (hasProfileLink) best = node;

    node = node.parentElement;
  }
  return best;
}

// Pull the username, comment text and profile-picture info out of a comment box.
function extractComment(container) {
  // The first profile link in the box is the commenter.
  let username = null;
  for (const link of container.querySelectorAll("a[href]")) {
    username = usernameFromLink(link);
    if (username) break;
  }

  // The comment text is usually the longest <span dir="auto"> that isn't
  // the username or a UI word like "Reply".
  let text = "";
  for (const span of container.querySelectorAll('span[dir="auto"]')) {
    const value = span.innerText.trim();
    if (value === username || UI_WORDS.has(value)) continue;
    if (value.length > text.length) text = value;
  }

  // Profile picture: true = default "no photo" avatar, false = a real photo,
  // null = we couldn't find the picture.
  let hasDefaultAvatar = null;
  const img = container.querySelector("img");
  if (img) hasDefaultAvatar = (img.getAttribute("src") || "").includes(DEFAULT_AVATAR_ID);

  return { username, text, hasDefaultAvatar };
}

// The post's author is linked in the post's <header>. Their own comments
// (including the caption, which looks just like a comment) are never flagged.
function getPostAuthor() {
  for (const link of document.querySelectorAll("header a[href]")) {
    const username = usernameFromLink(link);
    if (username) return username;
  }
  return null;
}

// Find comments we haven't seen yet and add them to `records`.
function collectNewComments() {
  for (const timeEl of document.querySelectorAll("time")) {
    const container = findCommentContainer(timeEl);
    if (!container || container.hasAttribute(SEEN_ATTR)) continue;
    container.setAttribute(SEEN_ATTR, "true");

    const comment = extractComment(container);
    if (!comment.username) continue;
    records.push({ container, ...comment });
  }

  // Forget comments Instagram removed from the page.
  records = records.filter((r) => r.container.isConnected);
}

// ---------- Scoring ----------

// Score every comment. We re-score all of them each time because some
// signals depend on the whole comment section, and settings can change.
function scoreAll() {
  const author = getPostAuthor();

  // Facts that need the whole comment section, like copy-pasted text
  // across accounts (rules/behavior.js). Same order as `records`.
  const contexts = MGT.buildContext(records);

  records.forEach((r, i) => {
    r.isAuthor = author !== null && r.username === author;
    const profile = r.profile || null;
    r.input = {
      username: r.username,
      text: r.text,
      // If the picture wasn't on the page, the profile lookup can tell us.
      hasDefaultAvatar:
        r.hasDefaultAvatar === null && profile && !profile.missing ? profile.hasDefaultAvatar : r.hasDefaultAvatar,
      context: contexts[i],
      profile,
    };
    r.result = r.isAuthor ? null : MGT.scoreComment(r.input, settings.sensitivity);
  });
}

// Tier 2 (Phase 4): if the user turned on profile lookups, look up the
// profiles of comments that are ALREADY flagged from their text alone.
// Each record is only looked up once. When the answer comes back, we
// re-score and re-draw.
function requestProfiles() {
  if (!settings.enabled || !settings.profileLookups) return;

  for (const r of records) {
    if (r.profileRequested || !r.result || r.result.level === "none") continue;
    r.profileRequested = true;

    MGT.profiles.get(r.username).then((profile) => {
      if (!profile || !records.includes(r)) return;
      r.profile = profile;
      scoreAll();
      renderAll();
    });
  }
}

// ---------- Showing labels and hiding comments ----------

// ---------- Labeling mode (Phase 6) ----------
// In labeling mode, every comment gets "Bot" / "Human" buttons. Your answers
// are saved (chrome.storage.local) and can be exported from the popup, then
// measured with tools/evaluate.js.

const LABELS_KEY = "mgtLabels";
let labels = {}; // id -> saved label (see saveLabel)

// A stable id for a comment: which post, who wrote it, and what it says.
function labelId(r) {
  const post = location.pathname.match(/\/(p|reel)\/[^/]+/);
  return `${post ? post[0] : location.pathname}|${r.username}|${r.text.slice(0, 100)}`;
}

async function saveLabel(r, label) {
  const id = labelId(r);
  const saved = await chrome.storage.local.get(LABELS_KEY);
  const all = saved[LABELS_KEY] || {};

  if (all[id] && all[id].label === label) {
    delete all[id]; // clicking the same button again removes the label
  } else {
    all[id] = {
      label, // "bot" or "human"
      input: r.input, // everything the rules saw, so evaluate.js can re-score it later
      scoreAtLabel: r.result.score,
      levelAtLabel: r.result.level,
      reasons: r.result.reasons.map((x) => x.reason),
      postUrl: location.origin + location.pathname,
      labeledAt: new Date().toISOString(),
    };
  }
  await chrome.storage.local.set({ [LABELS_KEY]: all });
  // storage.onChanged (below) updates `labels` and re-draws.
}

function buildLabelButtons(r) {
  const current = labels[labelId(r)];
  const wrap = document.createElement("span");
  wrap.className = "mgt-label-buttons";
  wrap.append("Your label: ");

  for (const label of ["bot", "human"]) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "mgt-label-button";
    if (current && current.label === label) button.classList.add("mgt-selected");
    button.textContent = label === "bot" ? "Bot" : "Human";
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      saveLabel(r, label);
    });
    wrap.appendChild(button);
  }
  return wrap;
}

// ---------- Showing labels and hiding comments ----------

// Build the bar under a comment: a colored badge ("Likely bot · 72") that
// opens a list of reasons when clicked, plus label buttons in labeling mode.
function buildBar(r, level) {
  const bar = document.createElement("div");
  bar.className = "mgt-bar";

  if (level !== "none") {
    const { score, reasons } = r.result;

    const badge = document.createElement("button");
    badge.type = "button";
    badge.className = `mgt-badge mgt-${level}`;
    badge.textContent = `${level === "likely" ? "Likely bot" : "Suspicious"} · ${score}`;
    badge.title = "Click to see why this was flagged";

    const why = document.createElement("ul");
    why.className = "mgt-why";
    why.hidden = true;
    for (const reason of reasons) {
      const li = document.createElement("li");
      li.textContent = reason.weight < 0 ? `${reason.reason} (lowers score)` : reason.reason;
      why.appendChild(li);
    }

    badge.addEventListener("click", (event) => {
      // Don't let Instagram treat this click as a click on the comment.
      event.preventDefault();
      event.stopPropagation();
      why.hidden = !why.hidden;
    });

    bar.append(badge);
    if (settings.labelMode) bar.append(buildLabelButtons(r));
    bar.append(why);
  } else {
    bar.append(buildLabelButtons(r));
  }
  return bar;
}

// Update one comment on the page to match its score and the settings.
function renderRecord(r) {
  const level = settings.enabled && r.result ? r.result.level : "none";
  // Labeling mode shows every comment (you can't label what you can't see).
  const showBar = level !== "none" || (settings.labelMode && r.result !== null);
  const hide = settings.enabled && settings.hideFlagged && !settings.labelMode && level !== "none";
  const label = settings.labelMode && r.result ? (labels[labelId(r)] || {}).label : "";

  // Only touch the page if something changed. Otherwise our own changes
  // would trigger another scan, forever.
  const reasonsText = r.result ? r.result.reasons.map((x) => x.reason).join() : "";
  const key = [level, r.result && r.result.score, hide, settings.labelMode, label, reasonsText].join("|");
  const barMissing = showBar && !(r.bar && r.bar.isConnected);
  if (r.renderedKey === key && !barMissing) return;
  r.renderedKey = key;

  // Hiding is a personal filter: it only changes what YOU see.
  r.container.style.display = hide ? "none" : "";
  r.container.setAttribute(LEVEL_ATTR, level);

  if (r.bar) r.bar.remove();
  r.bar = null;
  if (showBar) {
    r.bar = buildBar(r, level);
    r.container.appendChild(r.bar);
  }
}

function renderAll() {
  for (const r of records) renderRecord(r);
}

// ---------- Main loop ----------

// Undo everything we did to the page (used when Instagram switches pages).
function resetPage() {
  for (const el of document.querySelectorAll(".mgt-bar")) el.remove();
  for (const el of document.querySelectorAll(`[${SEEN_ATTR}]`)) {
    el.removeAttribute(SEEN_ATTR);
    el.removeAttribute(LEVEL_ATTR);
    el.style.display = "";
  }
  records = [];
  currentUrl = location.href;
  MGT.profiles.resetPageBudget();
}

function scanForComments() {
  if (location.href !== currentUrl) resetPage();
  if (!isPostPage()) return;

  collectNewComments();
  scoreAll();
  renderAll();
  requestProfiles();
}

// True if a page change was made by us (adding/removing our label bar),
// so we can ignore it instead of scanning again.
function isOurOwnChange(mutation) {
  const nodes = [...mutation.addedNodes, ...mutation.removedNodes];
  if (nodes.length > 0 && nodes.every((n) => n.nodeType === 1 && n.classList.contains("mgt-bar"))) {
    return true;
  }
  return mutation.target.nodeType === 1 && mutation.target.closest(".mgt-bar") !== null;
}

// Instagram loads comments gradually (scrolling, "load more", opening replies)
// and changes pages without a full reload. A MutationObserver tells us when
// the page changes so we can scan again.
//
// We "debounce" the scan: wait until the page stops changing for 300ms,
// then scan once, instead of scanning on every tiny change.
let scanTimer = null;
function scheduleScan() {
  clearTimeout(scanTimer);
  scanTimer = setTimeout(scanForComments, 300);
}

const observer = new MutationObserver((mutations) => {
  if (mutations.every(isOurOwnChange)) return;
  scheduleScan();
});
observer.observe(document.body, { childList: true, subtree: true });

// Counts shown in the popup.
function getStats() {
  const scored = records.filter((r) => r.result);
  const flagged = scored.filter((r) => r.result.level !== "none");
  return {
    onPost: isPostPage(),
    scanned: scored.length,
    suspicious: flagged.filter((r) => r.result.level === "suspicious").length,
    likely: flagged.filter((r) => r.result.level === "likely").length,
    hidden: settings.enabled && settings.hideFlagged ? flagged.length : 0,
  };
}

// The popup asks for stats with a message.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message && message.type === "mgt:getStats") sendResponse(getStats());
});

// When the popup changes a setting (or a label is saved), re-draw right away.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes[LABELS_KEY]) {
    labels = changes[LABELS_KEY].newValue || {};
    renderAll();
    return;
  }
  if (area !== "sync") return;
  for (const [key, change] of Object.entries(changes)) settings[key] = change.newValue;
  scoreAll();
  renderAll();
  requestProfiles();
});

// Load saved settings and labels, then do the first scan.
chrome.storage.sync.get(MGT.DEFAULT_SETTINGS, async (saved) => {
  settings = { ...MGT.DEFAULT_SETTINGS, ...saved };
  labels = (await chrome.storage.local.get(LABELS_KEY))[LABELS_KEY] || {};
  console.log(LOG_PREFIX, "content script loaded", settings);
  scanForComments();
});
