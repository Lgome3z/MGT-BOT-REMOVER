# CLAUDE.md

Read README.md first. It contains the full project context, goals, detection approach, feasibility notes, and phased plan.

## Project summary
We're building a Chrome extension (Manifest V3) that flags likely bot comments on Instagram (political/divisive bots first, then OnlyFans/spam bots) and lets the user hide them with one click. This is a semester project for MGT103 at Stevens, built by a three-person student team.

## How to work with us
- We're students and still learning. Keep code simple, readable, and well-commented.
- After each task, explain what you changed and why, in plain language.
- Work on a branch, never directly on main.
- Make small, focused commits with clear messages.
- Ask before adding new libraries or dependencies.

## Rules
- Detection is based on behavior, never viewpoint. Don't write logic that flags comments for which political side they take.
- Every flag must include a human-readable reason ("why flagged").
- Never commit API keys or secrets. They go in a .env file, which must be listed in .gitignore.
- Don't select Instagram page elements by their obfuscated CSS class names. Use structure, ARIA labels, or links like /username/ instead.
- Keep profile lookups to a minimum (only for comments that are already suspicious) and cache the results.
