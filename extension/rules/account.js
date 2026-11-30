// rules/account.js
// Tier 2 signals from the commenter's profile numbers (Phase 4).
// These only run when profile lookups are turned on and the account was
// already suspicious from its comment (see profile.js).
//
// Some signals here have NEGATIVE weights: they lower the score, because
// they're evidence the account is a real, established person.
//
// Not included yet: "date joined". Instagram shows it in "About this
// account", but we haven't found a reliable way to read it (README §12).

(function () {
  const MGT = (globalThis.MGT = globalThis.MGT || {});

  // Bio or bio-link that promotes adult content, link pages or scams.
  const PROMO_BIO =
    /(only ?fans|fansly|linktr\.ee|beacons\.ai|allmylinks|link\.me|bit\.ly|🔞|\b18\s?\+|telegram|whats ?app|crypto|forex|passive income)/u;

  // Format numbers like 3000 -> "3,000".
  const num = (n) => Number(n).toLocaleString("en-US");

  // True if we have usable profile numbers for this input.
  const hasProfile = (input) => input.profile && !input.profile.missing;

  // Many follows but few followers: classic bot pattern.
  function followRatioIsOff(p) {
    if (p.following === null || p.followers === null) return false;
    return p.following >= 1000 && p.followers * 10 <= p.following;
  }

  MGT.addSignals([
    {
      id: "no-posts",
      category: "account",
      weight: 20,
      reason: "Account has 0 posts",
      check: (input) => hasProfile(input) && input.profile.posts === 0,
    },
    {
      id: "follow-ratio",
      category: "account",
      weight: 25,
      check(input) {
        if (!hasProfile(input)) return false;
        const p = input.profile;
        if (followRatioIsOff(p)) {
          return { reason: `Follows ${num(p.following)} accounts but has only ${num(p.followers)} followers` };
        }
        if (p.followers !== null && p.followers < 20) {
          return { weight: 10, reason: `Only ${num(p.followers)} followers` };
        }
        return false;
      },
    },
    {
      id: "promo-bio",
      category: "spam",
      weight: 25,
      check(input) {
        if (!hasProfile(input)) return false;
        const bio = `${input.profile.bio} ${input.profile.externalUrl}`.toLowerCase();
        const m = bio.match(PROMO_BIO);
        return m ? { reason: `Bio promotes something ("${m[0]}")` } : false;
      },
    },
    {
      id: "verified",
      category: "trust",
      weight: -40,
      reason: "Verified account",
      check: (input) => hasProfile(input) && input.profile.isVerified,
    },
    {
      id: "established",
      category: "trust",
      weight: -20,
      check(input) {
        if (!hasProfile(input)) return false;
        const p = input.profile;
        if (p.followers >= 1000 && p.posts >= 50 && !followRatioIsOff(p)) {
          return { reason: `Established account (${num(p.followers)} followers, ${num(p.posts)} posts)` };
        }
        return false;
      },
    },
  ]);
})();
