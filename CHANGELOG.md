# Changelog

## Unreleased

- 2026-12-28: `USER.md` and `MEMORY.md` are now the notes themselves. An edit by hand shows on the page and is no longer lost at the next save. `notes.json` keeps only ids, dates, quotes and what waits.
- 2026-12-28: The Learning page shows the two files as cards, with how full each one is. You can add and edit notes there.
- 2026-12-28: The `limits.maxUserChars` and `limits.maxCharsPerMemory` settings now set the size of the two files. The agent's `replace` can no longer go over it.
- 2026-12-28: Fixed: with a model whose own name has a slash (OpenRouter: `deepseek/…`), every review went to the wrong provider and failed. A failed review now also says what the provider answered, without keys.
- 2026-12-28: First version as its own package (before: part of Agentry's API). Built and tried on DeepSeek Harness 0.4.0-rc.1.
- 2026-12-28: A Learning page in the web: approve, undo, read, restore, lock and archive.
- 2026-12-28: Each lesson can keep a short quote from the chat it came from. A rejected or removed lesson is not proposed again.
- 2026-12-28: New `review: skills`, the default: notes are saved at once, skills wait.
- 2026-12-28: Fixed: `review: true` did not start in a plain profile; the review could read an old body of a skill; past-chat search uses the harness's own search.
