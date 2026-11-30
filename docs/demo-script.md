# Phase 7: Demo Script (about 4 minutes)

## Setup (before the demo)

- [ ] Fresh Chrome profile with the extension loaded (`chrome://extensions` → Load unpacked → `extension/`)
- [ ] Logged in with the **throwaway** Instagram account
- [ ] Two posts open in tabs: one spam-heavy (giveaway, celebrity or fitness post) and one political/news post with lots of comments
- [ ] Popup pinned to the toolbar, settings at defaults (labels on, hide off, medium, profile lookups off)
- [ ] Results from `node tools/evaluate.js` on our real labeled sample, ready on a slide
- [ ] A backup screen recording in case Instagram or Wi-Fi fails

## Script

**1. The problem (30s)**
"Instagram comment sections, especially on political posts, are full of fake accounts: spam, scams, and accounts built to make people angry. You can't tell who's real, so the conversation looks more divided than it really is." Mention one finding from our interviews (`docs/customer-interviews.md`).

**2. Spam post (60s)**
Open the spam-heavy post. Point out the red **Likely bot** and orange **Suspicious** badges. Click one badge to show the "why flagged" list. Open the popup, show the counts, and turn on **Hide flagged comments**: the comment section cleans up instantly.

**3. Political post (60s)**
Open the political post. Show a flag that comes from **behavior**, like the same text posted by several accounts. Say the key line: *"We never look at which side a comment takes. We only look at how the account behaves. A real person with strong opinions doesn't get flagged."* Mention that our fairness tests swap left and right in comments and require identical scores.

**4. Accuracy (45s)**
Show the evaluation slide: how many comments we labeled, precision, recall, and especially the **false positive rate** (how often we flag real people). Be honest about what it misses.

**5. Limits and what's next (30s)**
Desktop only; Instagram changes its page often; profile lookups are opt-in to avoid rate limits. Next: better political-bot signals, "date joined", and a creator version using Instagram's official API to hide comments for everyone.

## Likely questions

- *Isn't this against Instagram's terms?* It reads what's already on your screen. Profile lookups are off by default, capped and cached.
- *Can bots get around it?* Yes, any single rule can be beaten. That's why the score combines many weak signals, and the weights can be retuned with new labeled data.
- *What if it flags me?* Every flag shows its reasons, hiding only affects the person using the extension, and nothing is reported or deleted.
