// rules/spam.js
// Tier 1 signals for spam, OnlyFans-style and scam bots (Phase 3).
// These only use what's visible in the comment itself: the text, the
// username and the profile picture. No extra requests to Instagram.
//
// Weights are starting guesses. Use the labeling mode and
// tools/evaluate.js (Phase 6) to tune them with real data.

// Everything is wrapped in a function so these constants stay private to
// this file (all content scripts share one global scope).
(function () {
  const MGT = (globalThis.MGT = globalThis.MGT || {});

  // Phrases that push you to the commenter's profile or DMs.
  const PROMO_PHRASES = [
    /check (out )?my (bio|profile|page|stor(y|ies))/,
    /link (is )?in (my )?bio/,
    /\b(dm|message|text) me\b/,
    /\bclick (on )?my (profile|pic|picture|link|name)/,
    /\bvisit my (profile|page)/,
    /\bfollow (me )?back\b/,
    /\b(send|post|promote) (it|this|your page) (to|on) @/,
  ];

  // OnlyFans-style adult promotion.
  const ADULT_PHRASES = [
    /\bonly ?fans\b/,
    /\bfansly\b/,
    /🔞/u,
    /\b18\s?\+/,
    /\bnsfw\b/,
    /\b(spicy|exclusive|private|uncensored) (content|pics|photos|videos)\b/,
    /\bs[e3]xy? (pics|photos|videos|chat)\b/,
    /\bhorny\b/,
    /\bnudes?\b/,
    /\bsugar (daddy|baby|mommy)\b/,
  ];

  // Crypto, "investment" and giveaway scams.
  const SCAM_PHRASES = [
    /\b(bitcoin|btc|crypto|forex|binary options?)\b/,
    /\bpassive income\b/,
    /\bearn(ed|ing)? (up to )?\$\s?\d[\d,.]*k?/,
    /\$\s?\d[\d,]*k? (a|per|every) (day|week)/,
    /\bwhats ?app\b/,
    /\btelegram\b/,
    /\binvest(ed|ing|ment)? with\b/,
    /\brecover(ed)? (my|your) (account|funds|money)\b/,
    /\b(account|funds) (manager|recovery)\b/,
    /\bcongrat(s|ulations)\b.{0,40}\b(won|winner|selected)\b/,
  ];

  // "Contact @someone" / "thanks to @someone": pointing people to another
  // account is a classic scam pattern.
  const DIRECTIVE_MENTION =
    /\b(contact|message|dm|reach out to|text|thanks to|thank you|credit to|shout ?out to)\s+@[\w.]+/;

  // Links, link shorteners and messaging-app links.
  const LINK =
    /(https?:\/\/|www\.|linktr\.ee|bit\.ly|t\.me\/|wa\.me\/|\b[\w-]+\.(com|net|org|ly|io|xyz|site|online|link)\b)/;

  // Whole comments that are short, generic praise. Real people write these
  // too, so this signal is weak on purpose.
  const GENERIC_PRAISE = new Set([
    "nice", "nice pic", "nice post", "nice one", "nice work", "great post",
    "great pic", "great content", "great job", "love this", "love it",
    "amazing", "awesome", "awesome content", "beautiful", "so beautiful",
    "wow", "cool", "keep it up", "lovely", "gorgeous", "stunning", "perfect",
  ]);

  // Lower-case letters and spaces only, e.g. "Nice pic!! 🔥" -> "nice pic".
  function lettersOnly(text) {
    return text.toLowerCase().replace(/[^a-z\s]/g, "").replace(/\s+/g, " ").trim();
  }

  MGT.addSignals([
    {
      id: "promo-phrase",
      category: "spam",
      weight: 40,
      check(input) {
        const phrase = MGT.firstMatch(input.text.toLowerCase(), PROMO_PHRASES);
        return phrase ? { reason: `Uses a self-promo phrase ("${phrase}")` } : false;
      },
    },
    {
      id: "adult-promo",
      category: "adult",
      weight: 45,
      check(input) {
        const phrase = MGT.firstMatch(input.text.toLowerCase(), ADULT_PHRASES);
        return phrase ? { reason: `Adult / OnlyFans-style promo ("${phrase}")` } : false;
      },
    },
    {
      id: "scam-phrase",
      category: "scam",
      weight: 30,
      check(input) {
        const phrase = MGT.firstMatch(input.text.toLowerCase(), SCAM_PHRASES);
        return phrase ? { reason: `Scam-style wording ("${phrase}")` } : false;
      },
    },
    {
      id: "directive-mention",
      category: "scam",
      weight: 30,
      check(input) {
        const m = input.text.toLowerCase().match(DIRECTIVE_MENTION);
        return m ? { reason: `Sends people to another account ("${m[0]}")` } : false;
      },
    },
    {
      id: "link",
      category: "spam",
      weight: 25,
      reason: "Contains a link",
      check: (input) => LINK.test(input.text.toLowerCase()),
    },
    {
      id: "emoji-spam",
      category: "spam",
      weight: 15,
      check(input) {
        const emojis = MGT.countEmojis(input.text);
        return emojis >= 6 ? { reason: `Emoji spam (${emojis} emojis)` } : false;
      },
    },
    {
      id: "generic-praise",
      category: "spam",
      weight: 10,
      reason: "Very generic comment that fits any post",
      check: (input) => GENERIC_PRAISE.has(lettersOnly(input.text)),
    },
    {
      id: "username-pattern",
      category: "account",
      weight: 15,
      check(input) {
        const name = (input.username || "").toLowerCase();
        if (/\d{4,}$/.test(name)) {
          return { reason: "Username ends in a long number string" };
        }
        // 6+ consonants in a row, or letters and digits mixed like "a8k3j9",
        // usually means the name was generated by a program.
        const letters = name.replace(/[^a-z]/g, "");
        if (/[bcdfghjklmnpqrstvwxz]{6,}/.test(letters) || /([a-z]\d){3,}/.test(name)) {
          return { weight: 10, reason: "Username looks randomly generated" };
        }
        return false;
      },
    },
    {
      id: "default-avatar",
      category: "account",
      weight: 15,
      reason: "No profile picture",
      check: (input) => input.hasDefaultAvatar === true,
    },
  ]);
})();
