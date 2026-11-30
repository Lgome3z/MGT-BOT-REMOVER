// rules/behavior.js
// Signals for coordinated and divisive bots (Phase 5).
//
// THE MOST IMPORTANT RULE IN THIS PROJECT: we judge BEHAVIOR, never
// VIEWPOINT. Nothing in this file looks at which side a comment takes.
// There are no party names, politician names or political topics here,
// and tests/fairness.test.js checks that it stays that way.
//
// What we look at instead:
//   - coordination: the same (or almost the same) text posted by several
//     different accounts on one post
//   - flooding: one account posting many comments on the same post
//   - style: ALL CAPS, "!!!!", hashtag walls. These are weak signals with
//     small weights, because real angry people write like this too.

(function () {
  const MGT = (globalThis.MGT = globalThis.MGT || {});

  // Texts shorter than this are too common to count as copy-paste
  // ("lol", "so true", "❤️").
  const MIN_CHARS_FOR_DUPLICATE = 20;
  const MIN_WORDS_FOR_DUPLICATE = 4;

  // Two comments are "almost the same" if they share this much of their words
  // (Jaccard similarity: shared words / all words).
  const NEAR_DUPLICATE_SIMILARITY = 0.8;
  const MIN_WORDS_FOR_NEAR_DUPLICATE = 6;

  // Simplify text so small edits don't hide copy-paste:
  // lower case, no @mentions, links, emojis, punctuation or extra spaces.
  function normalize(text) {
    return text
      .toLowerCase()
      .replace(/@[\w.]+/g, " ")
      .replace(/https?:\/\/\S+/g, " ")
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function jaccard(wordsA, wordsB) {
    const a = new Set(wordsA);
    const b = new Set(wordsB);
    let shared = 0;
    for (const w of a) if (b.has(w)) shared++;
    return shared / (a.size + b.size - shared);
  }

  // Look at ALL comments on the post together and work out, for each one:
  //   duplicateAccounts: how many OTHER accounts posted the same/similar text
  //   userCommentCount:  how many comments this account posted on the post
  // Input: a list of { username, text }. Output: a list of context objects
  // in the same order.
  MGT.buildContext = function (comments) {
    const prepared = comments.map((c) => {
      const norm = normalize(c.text || "");
      const words = norm ? norm.split(" ") : [];
      const longEnough = norm.length >= MIN_CHARS_FOR_DUPLICATE && words.length >= MIN_WORDS_FOR_DUPLICATE;
      return { username: c.username, norm, words, longEnough };
    });

    const perUser = new Map();
    for (const c of prepared) perUser.set(c.username, (perUser.get(c.username) || 0) + 1);

    return prepared.map((c, i) => {
      const others = new Set();
      if (c.longEnough) {
        prepared.forEach((d, j) => {
          if (j === i || !d.longEnough || d.username === c.username) return;
          const same = d.norm === c.norm;
          const similar =
            !same &&
            c.words.length >= MIN_WORDS_FOR_NEAR_DUPLICATE &&
            d.words.length >= MIN_WORDS_FOR_NEAR_DUPLICATE &&
            jaccard(c.words, d.words) >= NEAR_DUPLICATE_SIMILARITY;
          if (same || similar) others.add(d.username);
        });
      }
      return { duplicateAccounts: others.size, userCommentCount: perUser.get(c.username) };
    });
  };

  MGT.addSignals([
    {
      id: "duplicate-text",
      category: "coordination",
      weight: 25,
      check(input) {
        const n = (input.context && input.context.duplicateAccounts) || 0;
        if (n === 0) return false;
        // 1 other account: 25 points, then +10 per extra account, max 55.
        return {
          weight: Math.min(55, 25 + 10 * (n - 1)),
          reason: `Same text as ${n} other account${n === 1 ? "" : "s"} on this post`,
        };
      },
    },
    {
      id: "flooding",
      category: "coordination",
      weight: 15,
      check(input) {
        const n = (input.context && input.context.userCommentCount) || 0;
        if (n >= 8) return { weight: 25, reason: `Posted ${n} comments on this post` };
        if (n >= 4) return { reason: `Posted ${n} comments on this post` };
        return false;
      },
    },
    {
      id: "all-caps",
      category: "style",
      weight: 10,
      reason: "Written mostly in ALL CAPS",
      check(input) {
        const letters = input.text.replace(/[^A-Za-z]/g, "");
        if (letters.length < 15) return false;
        const upper = letters.replace(/[^A-Z]/g, "").length;
        return upper / letters.length >= 0.8;
      },
    },
    {
      id: "heavy-punctuation",
      category: "style",
      weight: 5,
      reason: 'Heavy punctuation ("!!!!" / "????")',
      check: (input) => /[!?]{4,}/.test(input.text),
    },
    {
      id: "hashtag-wall",
      category: "style",
      weight: 10,
      check(input) {
        const n = (input.text.match(/#[\p{L}\p{N}_]+/gu) || []).length;
        return n >= 5 ? { reason: `Hashtag wall (${n} hashtags)` } : false;
      },
    },
  ]);
})();
