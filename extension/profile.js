// profile.js
// Tier 2: look up profile numbers (followers, following, posts, bio) for
// accounts that ALREADY look suspicious from their comment (Phase 4).
//
// This is OFF by default. The user turns it on in the popup.
// Every lookup is one extra request to Instagram, and too many can get the
// account rate-limited, so we are careful:
//   - only suspicious accounts are looked up (content.js decides that)
//   - at most MAX_LOOKUPS_PER_PAGE lookups per post
//   - one request at a time, with a pause between them
//   - results are cached for CACHE_DAYS, so each account is fetched once
//   - if Instagram says "slow down" (429) we stop for PAUSE_MINUTES
//
// Use a throwaway Instagram account while testing this.

(function () {
  const MGT = (globalThis.MGT = globalThis.MGT || {});

  const MAX_LOOKUPS_PER_PAGE = 15;
  const DELAY_BETWEEN_LOOKUPS_MS = 2000;
  const CACHE_DAYS = 7;
  const PAUSE_MINUTES = 30;
  const CACHE_PREFIX = "mgtProfile:";
  const PAUSE_KEY = "mgtProfilePausedUntil";

  // Instagram's own website sends this app ID with its requests; its
  // profile endpoint refuses requests without it.
  const IG_APP_ID = "936619743392459";

  // Default "no photo" avatar file name (same as in content.js).
  const DEFAULT_AVATAR_ID = "44884218_345707102882519_2446069589734326272_n";

  const memoryCache = new Map(); // username -> profile (fastest cache)
  const pending = new Map(); // username -> Promise, so we never fetch twice at once
  let lookupsThisPage = 0;
  let lastRequest = Promise.resolve(); // used to run requests one at a time
  let pausedUntil = 0; // set when Instagram tells us to slow down

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // Turn Instagram's answer into the small object the rules use.
  function simplify(user) {
    return {
      followers: user.edge_followed_by ? user.edge_followed_by.count : null,
      following: user.edge_follow ? user.edge_follow.count : null,
      posts: user.edge_owner_to_timeline_media ? user.edge_owner_to_timeline_media.count : null,
      bio: user.biography || "",
      externalUrl: user.external_url || "",
      isPrivate: !!user.is_private,
      isVerified: !!user.is_verified,
      hasDefaultAvatar: (user.profile_pic_url || "").includes(DEFAULT_AVATAR_ID),
    };
  }

  // Do the actual request. Returns a profile, { missing: true }, or null on failure.
  async function fetchProfile(username) {
    const url = `/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`;
    const response = await fetch(url, {
      headers: { "X-IG-App-ID": IG_APP_ID },
      credentials: "include",
    });

    if (response.status === 404) return { missing: true };
    if (response.status === 429 || response.status === 401 || response.status === 403) {
      // Instagram wants us to slow down (or we're logged out). Stop for a while.
      pausedUntil = Date.now() + PAUSE_MINUTES * 60 * 1000;
      await chrome.storage.local.set({ [PAUSE_KEY]: pausedUntil });
      console.warn("[MGT Bot Remover] Instagram limited profile lookups; pausing for", PAUSE_MINUTES, "minutes");
      return null;
    }
    if (!response.ok) return null;

    const json = await response.json();
    const user = json && json.data && json.data.user;
    return user ? simplify(user) : { missing: true };
  }

  // Get a profile: from memory, then the saved cache, then Instagram.
  // Returns a profile object, or null if we couldn't (or chose not to) look it up.
  async function get(username) {
    if (memoryCache.has(username)) return memoryCache.get(username);
    if (pending.has(username)) return pending.get(username);

    const promise = (async () => {
      const key = CACHE_PREFIX + username;
      const saved = await chrome.storage.local.get([key, PAUSE_KEY]);

      const cached = saved[key];
      if (cached && Date.now() - cached.savedAt < CACHE_DAYS * 24 * 60 * 60 * 1000) {
        memoryCache.set(username, cached.profile);
        return cached.profile;
      }

      // The pause is saved, so it also applies to other tabs and after a reload.
      pausedUntil = Math.max(pausedUntil, saved[PAUSE_KEY] || 0);
      if (Date.now() < pausedUntil) return null;
      if (lookupsThisPage >= MAX_LOOKUPS_PER_PAGE) return null;
      lookupsThisPage++;

      // Wait for the previous request to finish, plus a pause.
      const myTurn = lastRequest.then(() => wait(DELAY_BETWEEN_LOOKUPS_MS));
      lastRequest = myTurn;
      await myTurn;

      // A request that ran while we waited may have triggered a pause.
      if (Date.now() < pausedUntil) return null;

      let profile = null;
      try {
        profile = await fetchProfile(username);
      } catch (err) {
        profile = null; // network error: just skip this account
      }

      if (profile) {
        memoryCache.set(username, profile);
        await chrome.storage.local.set({ [key]: { profile, savedAt: Date.now() } });
      }
      return profile;
    })();

    pending.set(username, promise);
    try {
      return await promise;
    } finally {
      pending.delete(username);
    }
  }

  MGT.profiles = {
    get,
    // Called when the user opens a different post.
    resetPageBudget() {
      lookupsThisPage = 0;
    },
  };
})();
