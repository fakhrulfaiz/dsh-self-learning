# DSH Self-Learning

**A [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) agent that learns from your chats**: how you like things, facts about your work, and how to do a task.

Every lesson shows the words it came from. You can read it, undo it or refuse it.

![The Learning page: a new skill waits for a yes, above the cards for USER.md and MEMORY.md](docs/images/waiting.png)

## What you get

- **Notes** in two files: `USER.md` about you and `MEMORY.md` about your work. They are saved at once, and new chats read them.
- **Skills**, the steps for a task, written as normal DeepSeek Harness skills. A new or changed skill waits for your yes.
- **Proof.** Each lesson keeps the chat, the day and a short quote. The quote is kept only when the chat really says it.
- **A "no" stays a "no".** What you reject or remove is not proposed again.
- **A Learning page** in the web page: approve, undo, read, restore an older version, lock, archive. You can see how full each note file is, and add, edit or remove notes.
- **Search of past chats** for the agent (`session_search`), where the harness has search on.

| A change to a skill | Versions of a skill |
|---|---|
| ![What changes in a skill, line by line](docs/images/change.png) | ![A skill with its earlier version](docs/images/versions.png) |

| Dark | Phone width |
|---|---|
| ![The Learning page in dark mode](docs/images/dark.png) | ![The Learning page on a narrow screen](docs/images/phone.png) |

## Install

You need DeepSeek Harness `0.4.0-rc.1` or newer, Node 24 and pnpm.

```sh
git clone https://github.com/fakhrulfaiz/dsh-self-learning.git
cd dsh-self-learning && pnpm install && cd ..
dsh plugin --profile web add ./dsh-self-learning
dsh --profile web
```

`pnpm install` also builds it. To take it out: `dsh plugin --profile web remove dsh-self-learning`. What it learned stays on disk.

## Use it

Chat as usual. After a few turns a review reads the chat and decides if there is something worth keeping. By default that is every 10 turns, or after 10 tool calls.

### Web page

Open **Learning** in the left panel.

It shows what waits for you, then `USER.md` and `MEMORY.md`, then the skills. Each file card has a bar for how full it is. Add, edit and remove notes there. A note you change loses its quote, because the quote was about the old words.

### Edit the files by hand

You can also open the two files in any editor. They are in `$DSH_HOME/self-learning/<kind>/<id>/` (for a plain profile the kind is `profile`, and the id is a long name made from `profileId`). The full path shows when you hold the pointer over the file name on the page.

- One note is one block. Put a blank line between notes.
- A note may have several lines, such as a list.
- The page and new chats use what the file says. A chat that already started keeps what it had.
- If you change a note, its date and quote are gone.
- A note that waits for your yes is not in the files yet.

### Terminal

Add it to the `headless` profile the same way. In a chat:

| Command | What it does |
|---|---|
| `/learning` | What waits for your yes |
| `/learning approve <id>` | Say yes |
| `/learning reject <id>` | Say no |
| `/learn <source>` | Make a skill from a folder, a page or this chat |

The agent also gets the `memory` and `session_search` tools. None of this needs the web part.

## Settings

In the `cordis.patch.yml` of your profile:

```yaml
- id: self-learning
  name: 'dsh-self-learning'
  config:
    enabled: true              # false switches it off
    memoryDir: /path/to/folder # needed when enabled
    review: skills             # what waits: skills, true (notes too) or false (nothing)
    cadence: { turns: 10, toolIterations: 10 }
    limits:
      maxUserChars: 1375       # all of USER.md
      maxCharsPerMemory: 2200  # all of MEMORY.md
      maxReviewCallsPerHour: 30
      maxReviewsPerDay: 200
      maxReviewTokensPerMonth: 5000000
```

Each note limit can be up to 8000 characters. Line breaks inside a note count as one character. If your own edit makes a file longer than that, chats still read all of it, and the agent cannot add to it until it is shorter.

A patch row replaces the whole `config`, so keep `enabled` and `memoryDir` in it.

`SELF_LEARNING_MAX_REVIEWS_PER_DAY` and `SELF_LEARNING_MAX_REVIEW_TOKENS_PER_MONTH` win over the file.

## What is kept, and where

| Where | What |
|---|---|
| `$DSH_HOME/self-learning/` | `USER.md` and `MEMORY.md`, what waits, what you refused, a log of reviews |
| `$DSH_HOME/skills/<name>/` | Approved skills, with their older versions |

All of it is plain files on your computer. A skill that the review does not use for 14 days is marked stale, and after 30 days it is archived. It can be brought back on the page. A locked skill is left alone.

## Privacy and cost

- A review sends parts of the chat to a model. **That costs tokens.** It is the harness's side-job model, or the one you set: the `model` setting here, or the `auxiliary-model-self-learning` row.
- Text that looks like a key, token or password is removed before the review and is never saved in a lesson. This works by pattern, so it can miss a secret that looks like normal words.
- Only the owner of the harness can read or change lessons from the web page. Guests are refused.
- To switch it off, set `enabled: false`, or remove the plugin.

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/how-it-works-dark.png">
  <img alt="When a turn ends, a review with a small tool set looks at the chat. Notes are kept at once, a skill waits for you: approve it, or reject it so that it is not proposed again. The next chat uses both." src="docs/images/how-it-works.png">
</picture>

The review cannot run commands or edit your files. It can only read what was learned, search past chats and propose.

## Use the core in another host

The package is a plain cordis plugin with a service named `selfLearning`. A host with its own users and storage can load `dsh-self-learning` alone, without the bundle and the web part, and bring its own backend. [Agentry](https://github.com/fakhrulfaiz/agentry-web) does this. The contract is [`src/contract.ts`](src/contract.ts) and [`src/backend.ts`](src/backend.ts).

## Not there yet

- One set of lessons for each profile. There is no set per folder or project.
- You cannot edit a skill on the page.
- "Times used" counts what the harness reports. It can be behind.
- A rejected idea in other words can come back. Only the same name or the same text is refused for sure.
- Tried on Linux, with a pretend model. How good the lessons are depends on your model.

## Develop

`pnpm install`, `pnpm test`, `pnpm typecheck`, `pnpm build`. The tests use a pretend model, so they need no key.

## Licence

MIT. The idea of a review after a turn comes from [Hermes Agent](https://github.com/NousResearch/hermes-agent) by Nous Research (MIT). Not made by or connected to DeepSeek or Nous Research.
