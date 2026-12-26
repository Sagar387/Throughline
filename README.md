# Throughline

**Build with AI and still understand what you built.**

AI can build a working project while you lose track of how it works or why. Throughline makes your coding agent act like a senior engineer beside you: it plans the design with you, tells you what is happening as it builds, and keeps a record of every decision and trade-off.

It works in Claude Code and Codex as a plugin, and as a skill in other agents that support skills.

![A decision tree showing each question, the option chosen with the developer's reason, and the option turned down](docs/images/decision-tree.png)

## Quick start

You need [Node.js](https://nodejs.org) 18 or later, and [Claude Code](https://code.claude.com/docs/en/overview) or [Codex](https://developers.openai.com/codex).

### Claude Code

Run this inside Claude Code:

```
/plugin install throughline --marketplace Sagar387/Throughline
```

If your version doesn't accept that, run `/plugin marketplace add Sagar387/Throughline`, then `/plugin install throughline@throughline`.

Then open a project and say what you want to build:

```
/throughline:start a service where shops upload a CSV of the day's sales
```

### Codex

Run these in your terminal:

```
codex plugin marketplace add Sagar387/Throughline
codex plugin add throughline@throughline
```

Start Codex in your project, open `/hooks`, and trust Throughline's hooks. Codex skips them until you do. Then start your message with `$` instead of `/`:

```
$throughline:start a service where shops upload a CSV of the day's sales
```

## What it looks like

This is shortened from a [test build](docs/example/decision-record.md) in which an AI played the developer.

> **Agent:** Before any code, one choice matters most: what happens when a shop sends the same day twice?
>
> - **A. The newest file replaces that day.** Sending again is harmless, but every file must hold the whole day so far.
> - **B. Each file adds its new sales, matched by a sale ID.** Shops can send partial files, but every row needs a stable ID.
>
> Which would you choose, and why?
>
> **Developer:** A. our tills always export the whole day so far, so the closing file already has everything

Later, a new chat with no memory of this was asked to "make the uploads add up instead". It read the record, quoted that reason, showed how sales would be counted twice, and asked before changing anything.

## Commands

In Codex, type `$` instead of `/`, at the start of your message.

| Command | When to use it |
| --- | --- |
| `/throughline:start <idea>` | You're starting a project or a big feature. It asks you to make the one to three choices that matter, then writes a short plan. |
| `/throughline:go` | You're ready to build. The agent builds one step at a time and tells you **What just happened** after each. Say "do the rest" to stop the pauses. |
| `/throughline:where` | You're lost. It says what is being built, what works so far, and who changed what. |
| `/throughline:wrap` | You're done. It gives you the trade-offs, what is still unproven, and a diagram. Say "Defend it" to be challenged on your decisions. |
| `/throughline:recall` | You're back after a while. It asks what you remember, then shows what you had right and what you missed. |
| `/throughline:stop` | You want it off. Your record stays. |

It is a helper, not a gate. It stays out of the way until you start it, and "go" always moves on.

**Use it for** projects you'll come back to, work on in several chats, or have to explain. **Skip it for** quick fixes and small scripts: planning takes a few extra replies from you.

## What you keep

- **A decision record**, `docs/PROJECT_JOURNEY.md`: each choice, your reason in your own words, what you turned down, the downside and when to revisit it. [See an example](docs/example/decision-record.md).
- **A diagram** of the architecture and decisions, as one HTML file that opens in any browser. To try one, download the [example board](docs/example/board.html) and open it.

![An architecture diagram showing how a CSV upload travels from the shop's browser to the database](docs/images/system-flow.png)

Commit the record. Every new Claude Code or Codex chat in the project is pointed to it, and so are the agents a chat starts, so you can switch between the two. Other tools find it through a line the agent adds to `AGENTS.md`. Separate worktrees and computers see it once it is committed and pulled.

## Other agents

Copy `skills/design-with-understanding` into your project's `.agents/skills/` folder. Then use plain phrases: "plan this with me", "where are we?", "what did we decide?" or "wrap up".

The conversation, record and diagrams follow the same instructions, but the commands and the reminders below need the plugin. This route hasn't been tested with the current version.

## How it works

The [skill](skills/design-with-understanding/SKILL.md) holds the instructions. In Claude Code and Codex, [one small script](hooks/throughline.cjs) runs as hooks ([Claude Code](https://code.claude.com/docs/en/hooks), [Codex](https://learn.chatgpt.com/docs/hooks.md)) to help the agent stick to them:

- **While planning**, it holds file edits in that chat, except Markdown, until you say go.
- **While building**, it asks for the "What just happened" update if the agent forgets one after a real change.
- **In any new chat**, it points the agent to the decision record if there is one.

These are reminders for the agent, not a security control. It can still write files through the shell, and those changes aren't noticed.

The hooks and diagrams run on your computer and send nothing anywhere. Hook state is kept in `.throughline/`, which git ignores. Each hook took about 25 milliseconds in testing.

## Does it help?

Early tests with AI agents are promising but small, and no one has measured whether it makes people better engineers. [Read the evidence and its limits](docs/evidence.md).

This is an early version. If it asks too much or gets in your way, please [open an issue](https://github.com/Sagar387/Throughline/issues).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Released under the [MIT license](LICENSE).
