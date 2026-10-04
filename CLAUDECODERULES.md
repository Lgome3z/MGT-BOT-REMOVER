# Claude Code Rules

These are the rules Claude Code follows when working on this project. They come from
`CLAUDE.md` and `README.md`. If you're a teammate using an AI coding tool, these rules
apply to you too.

## How we work

- **Branches only.** All work happens on a branch, never directly on `main`.
- **Small commits.** Each commit does one focused thing and has a clear message.
- **Readable code.** Keep code simple and well-commented. We're students and still learning.
- **Explain changes.** After each task, explain what changed and why, in plain language.
- **Ask before adding dependencies.** No new libraries or packages without the team agreeing first.

## Detection and ethics

- **Behavior, not viewpoint.** We flag accounts by how they act (account signals, repeated
  text, automation patterns), never by which political side they take. A real person with
  controversial opinions should not be flagged.
- **Every flag explains itself.** Each flag shows a human-readable "why flagged" reason, so
  users can judge for themselves and we can debug false positives.
- **Hiding is a personal filter.** Hiding a comment only changes what *you* see. The
  extension never deletes or reports anything.

## Technical

- **No obfuscated class names.** Instagram's CSS class names are scrambled and change often.
  Select page elements by structure, ARIA labels, or links like `/username/` instead.
  Expect to fix selectors over the semester.
- **Minimal profile lookups.** Only look up profiles for comments that already look
  suspicious, cache the results, and keep requests low to avoid rate limits.
- **Use a throwaway account.** Develop and test with a throwaway Instagram account, not
  your personal one.
- **No secrets in git.** API keys and secrets go in a `.env` file, which is listed in
  `.gitignore`. Never commit them.
