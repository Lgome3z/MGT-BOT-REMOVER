// content.js
// Phase 1 feasibility spike: find every comment on an Instagram post,
// outline it on the page, and log { username, text } to the console.
//
// Rule from CLAUDE.md: we never select elements by Instagram's obfuscated
// CSS class names (they change often). Instead we rely on structure:
//   - every comment has a <time> element (when it was posted)
//   - every comment has a link to the commenter's profile, like /username/
//   - the comment text sits in a <span dir="auto">

// Prefix for all our console messages so they're easy to filter.
const LOG_PREFIX = "[MGT Bot Remover]";

// Attribute we add to comments we've already handled, so we don't
// process (or log) the same comment twice.
const SEEN_ATTR = "data-mgt-seen";

// Instagram pages whose URL looks like /something/ but are NOT user profiles.
const NOT_USERNAMES = new Set([
  "explore", "reels", "reel", "p", "direct", "accounts", "stories", "about", "legal",
]);

// Short UI words that show up in comment blocks but are not the comment text.
const UI_WORDS = new Set(["Reply", "See translation", "Edited", "Verified"]);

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

// Pull the username and comment text out of a comment box.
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

  return { username, text };
}

// Find all comments on the page that we haven't handled yet.
function scanForComments() {
  if (!isPostPage()) return;

  for (const timeEl of document.querySelectorAll("time")) {
    const container = findCommentContainer(timeEl);
    if (!container || container.hasAttribute(SEEN_ATTR)) continue;

    container.setAttribute(SEEN_ATTR, "true");
    const comment = extractComment(container);

    // Phase 1 "done when": every comment gets outlined and logged.
    container.style.outline = "2px solid #ff4d4f";
    container.style.outlineOffset = "2px";
    console.log(LOG_PREFIX, comment);
  }
}

// Instagram loads comments gradually (scrolling, "load more", opening replies)
// and changes pages without a full reload. A MutationObserver tells us when
// the page changes so we can scan again.
//
// We "debounce" the scan: wait until the page stops changing for 300ms,
// then scan once, instead of scanning on every tiny change.
let scanTimer = null;
const observer = new MutationObserver(() => {
  clearTimeout(scanTimer);
  scanTimer = setTimeout(scanForComments, 300);
});
observer.observe(document.body, { childList: true, subtree: true });

console.log(LOG_PREFIX, "content script loaded");
scanForComments();
