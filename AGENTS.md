# DSH Self-Learning: guide for agents

A DeepSeek Harness (DSH) plugin, in TypeScript. `README.md` says what it does.

- `src/index.ts` is the plugin and its service `selfLearning`. A host with its own users brings a backend (`contract.ts`, `backend.ts`); Agentry does, and loads this core only, never the bundle or the web part.
- Keep for hosts: the service name, the mode value `'agentry'` (`'host'` is accepted too), the host marker service, and the env names `AGENTRY_LEARNING_*`.
- `review-agent.ts` is the review fork (only the review tools). `standalone.ts` is what a plain profile gets: `/learning`, `/learn`, `memory`, `session_search`, notes in the prompt. `recall-dsh.ts` uses DSH's `sessionSearch`.
- `library.ts` is what the Learning page reads and changes, `web.ts` its two routes, `src/client/` the page. Routes are exact Connection Fetch routes, so only the owner gets through. Check every name before it reaches a file path.
- A plain profile may lack `commands`, `sessionSearch` or a web page: ask with `ctx.inject` or `ctx.get`, never read a service that may be missing.
- `USER.md` and `MEMORY.md` are the truth about active notes; `notes.json` only adds id, dates, proof and what waits. A read never writes. Write the `.md` files first, `notes.json` last.
- Lesson files are on people's disks and in Agentry's storage: add optional fields, never rename.
- A quote (`because`) is kept only when the chat says it. Never write one that was not said.
- `scripts/build-client.mjs` bundles the page in the form DSH loads (DSH's own build preset is not published).
- Test with `pnpm test`, then once for real in a throwaway `DSH_HOME` with a pretend model.
- Never add AI attribution to commits, PRs or comments. Update `CHANGELOG.md` with each change of behaviour.
