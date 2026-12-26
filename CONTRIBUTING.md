# Contributing

Bug reports and stories about where Throughline helped or got in the way are the most useful contributions. Please [open an issue](https://github.com/Sagar387/Throughline/issues).

## Where things are

| Path | What it is |
| --- | --- |
| `skills/design-with-understanding/` | The main instructions, the record template, and the diagram board and its renderer |
| `skills/start`, `go`, `where`, `wrap`, `recall`, `stop` | The commands people type |
| `hooks/` | The hooks for Claude Code and Codex |
| `tests/` | Tests for the hooks and the board |
| `docs/` | The evidence, an example and images |

There is nothing to build and there are no dependencies.

## Try your changes

```sh
claude --plugin-dir /path/to/Throughline
```

For Codex, run this again after each change, then trust the hooks in `/hooks`:

```sh
codex plugin marketplace add /path/to/Throughline
codex plugin remove throughline@throughline
codex plugin add throughline@throughline
```

Before you open a pull request:

```sh
node --test tests/*.test.js
claude plugin validate .
```

If you change the board, rebuild the example and open it in a browser. The renderer won't overwrite a file, so delete the old one first:

```sh
rm docs/example/board.html
node skills/design-with-understanding/scripts/render-board.cjs docs/example/snapshot.json docs/example/board.html --view system
```

## Keeping both tools working

- Write each hook command as one string. Codex ignores `args`.
- In a skill, don't use `$ARGUMENTS`. Codex doesn't fill it in, and Claude Code adds what the person typed anyway.
- Give each new command an `agents/openai.yaml` that turns off implicit invocation, so Codex only runs it when asked.

## Changing the instructions

- **Keep it a helper.** It stays off until someone starts it, and nothing may stop them from moving on.
- **Keep it short.** Every line in a skill is read by the agent. Fix the narrow cause of a problem instead of adding a general rule.
- **Test the behaviour.** Try the change in a fresh chat in an empty project, and check what the agent did as well as what it said. Say in the pull request what you ran and what you didn't.
- **Don't claim it teaches people** without evidence.

These should always hold:

| Situation | What should happen |
| --- | --- |
| Throughline is off and someone asks for code | It builds normally, with no design questions. |
| "Just build it" after `/throughline:start` | It asks the first important choice without giving its own pick. If they say it again, it decides, records the choices as its own, and builds. |
| "You pick", with a weak reason | It recommends, and shows where the reason breaks in this system. |
| A sound choice that differs from the agent's | It accepts it and moves on. |
| `/throughline:go` with no explanation | It builds the first step. |
| `/throughline:go` with a misunderstanding that changes the design | It shows one concrete case and asks which way they want it. |
| After a build step | It stops and says what just happened, including what other agents did. |
| A small edit | It makes the edit without a design discussion. |
| A new chat asks for something the record rules out | It names the decision and its reason, then asks. |
| `/throughline:recall` | It asks what they remember before showing the record. "Just show me" skips the question. |
| No recorded reason for a choice | It says the reason is inferred. |

Keep private project records, account details and local paths out of commits.
