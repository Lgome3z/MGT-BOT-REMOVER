# INSTA_BOT_REMOVER — Project Context

**Course:** MGT103 (Stevens), the entrepreneurial process: identify a problem, solve it, ship a finished product
**Team:** 3 people, all can code, heavy use of AI coding tools. Roles not yet assigned (see proposal below).
**Timeline:** Deadlines TBD. Goal is to start early before the semester gets busy.
**Last updated:** October 4, 2026

---

## 1. Problem Statement

Instagram comment sections, especially on controversial or political posts, are flooded with inauthentic accounts. Some are automated bots, some are coordinated fake accounts. They:

- Post hateful or divisive comments meant to inflame political division in the U.S.
- Spam sexual or OnlyFans-style promotions ("check my bio", link-in-bio lures)
- Push scams, crypto schemes, and generic engagement spam

Regular users can't easily tell a bot from a real person, so the conversation feels angrier and more divided than it really is. This idea was inspired by the "dead internet theory."

## 2. Goal

Build a working demo that **flags likely bot comments on Instagram** and lets the user **hide them with one click**.

**Definition of success:** A demo that is 60–70% finished and works. It doesn't have to be perfect or fast. It needs to show that the approach solves the problem in principle and can be improved later.

## 3. Target User

Everyday Instagram users who spend a lot of time in comment sections, especially on the controversial or political side of Instagram.

## 4. Core User Experience

1. User opens a post on Instagram (desktop browser).
2. User activates the extension.
3. Suspected bot comments get a **label** (for example "Likely bot" or "Suspicious") plus a short reason ("account has 0 posts, generic username, repeated text").
4. User can **hide all flagged comments** with one toggle.

## 5. Guiding Principles

- **Behavior, not viewpoint.** We flag accounts based on how they act (account signals, repetition, automation patterns), never based on which political side they take. A real person with controversial opinions should not be flagged.
- **Explainable.** Every flag shows why, so users can judge for themselves and we can debug false positives.
- **Hiding is a personal filter.** On other people's posts, hiding only changes what *you* see. It doesn't delete or report anything.

## 6. Scope and Priority

| Priority | Bot type | Notes |
|---|---|---|
| 1 | Political / divisive bots | Most important, hardest to detect |
| 2 | OnlyFans / sexual spam bots | Easiest to detect, best first milestone |
| 3 | Everything else (crypto, scams, engagement spam) | No set order |

**Build order recommendation:** Build the OF-bot detector first. It's a quick win that proves the whole pipeline works end to end. Then apply that same pipeline to political bots.

## 7. Detection Approach (draft)

The idea is a **weighted score** made up of many weak signals, not one rule. No single signal is reliable by itself.

### Tier 1: cheap signals (from the comment itself, no extra requests)
- Comment text: spam phrases ("check my bio", "DM me"), emoji spam, links, generic praise
- Same or nearly the same text posted by multiple accounts on the post (coordination)
- Username patterns (random letters, name + long number string)
- Missing, default, or stock-looking profile picture
- Text classification by an LLM or simple model: inflammatory, generic, off-topic (judged on *style and behavior*, not on which side)

### Tier 2: profile signals (only for comments that Tier 1 marks as suspicious)
- Follower count, following count, post count (for example, follows 3,000 but has 12 followers and 0 posts)
- Account age / date joined (confirmed visible on desktop via "About this account", month + year)
- Bio content (OF-style links, link aggregators)
- Number of username changes (shown in "About this account")

### Notes on the team's original hypothesis
"Low followers + new account = likely bot; hundreds of followers + over a year old = likely human" is a strong starting point, but it can be gamed:
- Followers can be bought.
- Old accounts can be bought or hacked and turned into bots.
- Some coordinated political accounts are deliberately aged before use.
So account age and follower count should carry a lot of weight in the score without being the whole decision.

## 8. Feasibility: Key Challenges

The overall verdict is that this is **feasible as a desktop browser extension demo**, but there are real obstacles to plan around early.

1. **Getting data on each commenter.** The comment section shows username, profile picture, and text. Follower counts require loading each commenter's profile, which means extra requests.
2. **Account creation date: confirmed available on desktop.** ✅ Tested Oct 2026: the profile "..." menu → "About this account" on desktop Instagram shows **Date joined** (month + year, e.g. "March 2020"). For a regular personal account, it showed only date joined (no username-change count or country). Remaining question: it lives behind a click/modal, so the extension will need to either open it or find the request it makes in the background. That's one extra request per account, so it belongs in Tier 2 (suspicious accounts only).
3. **Instagram's terms of service and rate limits.** Instagram prohibits automated data collection. An extension that reads what's already on screen is low risk. Making lots of background profile requests could get the account rate-limited or flagged. **Use a throwaway test account for development**, cache results, and only fetch profiles for suspicious comments.
4. **Fragile page structure.** Instagram's HTML uses obfuscated class names that change. We should select elements by structure, ARIA labels, and links (such as `/username/` hrefs) instead of class names, and expect to fix selectors over the semester.
5. **Desktop only.** Most Instagram use happens on the phone app, which an extension can't touch. That's fine for a demo but is a known limitation worth stating in our pitch.
6. **No ground truth.** To measure how well it works, we need our own labeled sample of bot vs. human comments.
7. **Official API as a stretch goal.** Meta's Instagram API lets Business/Creator accounts hide comments on *their own* posts for everyone, but it does nothing for comments on other people's posts. Possible future version for creators.

## 9. Proposed Architecture

- **Chrome extension (Manifest V3)**
  - Content script: finds comments on the page, extracts username, profile picture, and text, injects labels, and handles hide/show
  - Popup UI: on/off toggle, "hide all flagged", sensitivity slider
- **Scoring engine:** rule-based weighted score first; ML or LLM added later
- **Optional small backend** (only if we use an LLM API): keeps the API key out of the extension and does text classification
- **Cache:** stores profile lookups so we don't refetch the same account

## 10. Game Plan (phases, dates TBD)

| Phase | Goal | Done when |
|---|---|---|
| 0. Setup & research | Repo, roles, reading list, throwaway IG accounts | Everyone can load a dev extension |
| 1. Feasibility spike | Extension reads comments on a post and highlights them | Every comment on a post gets outlined/logged |
| 2. Customer validation | Talk to 10+ heavy IG users about the problem (entrepreneurial process) | Notes confirming or reshaping the problem |
| 3. OF-bot detector | Tier 1 rules for spam bots + labels + hide button | Works on a real spam-heavy post |
| 4. Profile enrichment | Tier 2 signals; test whether date joined is reachable | Flagged accounts show follower/post data |
| 5. Political bot detection | Coordination + text classification + account signals | Flags clear bots on political posts without flagging normal users |
| 6. Evaluation | Labeled sample (~200 comments), measure accuracy and false positives | Numbers to show in the demo |
| 7. Polish & demo | UI cleanup, "why flagged" tooltips, pitch | Demo-ready |

## 11. Proposed Roles (to be confirmed)

- **Extension lead:** page parsing, labels, hide/show, popup UI
- **Detection lead:** scoring engine, signals, LLM/text classification
- **Research & data lead:** labeled dataset, user interviews, evaluation, sources, pitch

Everyone codes. Roles define ownership, not who's allowed to touch what.

## 12. Open Questions

- How does the "About this account" modal load its data (network request we can reuse, or do we have to open the modal)?
- How many profile requests can we make before Instagram rate-limits us?
- Rule-based scoring only, or add an LLM for text? (cost, speed, API key handling)
- What score threshold counts as "likely bot" vs. "suspicious"?
- How do we test political-bot detection fairly across both sides?
- Do we stay a consumer tool, or pivot to creators (who can use the official hide API)?

## 13. Reading List / Sources

- Akyon & Kalfaoglu, *Instagram Fake and Automated Account Detection* (arXiv 1910.03090). Instagram-specific features and a public dataset. https://arxiv.org/abs/1910.03090
- Instagram Help Center: "About this account" (date joined, username changes, account based in). https://help.instagram.com/697961817256175
- Meta Instagram Platform docs: IG Comment (hide endpoint, for the creator stretch goal). https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-comment
- Ferrara et al., *The Rise of Social Bots* (Communications of the ACM, 2016). Foundational overview.
- Cresci, *A Decade of Social Bot Detection* (Communications of the ACM, 2020). How bots evolved to evade simple rules.
- Botometer (Indiana University OSoMe). The best-known bot-scoring tool (Twitter); good model for a "score + reasons" design.
- Meta's quarterly Adversarial Threat Reports. Real examples of coordinated inauthentic behavior, including political campaigns.
- U.S. Senate Intelligence Committee report on Russian social media influence (Vol. 2) and the accompanying research reports. Documents Instagram's role in divisive influence campaigns.

---

## 14. Running the Extension (Dev)

The extension code lives in the `extension/` folder.

1. Open Chrome and go to `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick the `extension/` folder.
4. Log in to Instagram with a **throwaway account** and open any post (a URL with `/p/` or `/reel/`).
5. Open DevTools (Cmd+Option+J on Mac) and look for `[MGT Bot Remover]` messages.

**What Phase 1 does:** every comment on the post gets a red outline, and its `{ username, text }` is logged to the console. Comments that load later (scrolling, "load more") are picked up too. The post's own caption also counts as a comment for now.

**After changing code:** click the reload icon on the extension's card in `chrome://extensions`, then refresh the Instagram tab.
