---
name: where
description: Say in plain words what is happening right now, which agents did what, and what comes next.
argument-hint: "[part you are lost on]"
disable-model-invocation: true
---

The person has lost track. Do not start new work. Check docs/PROJECT_JOURNEY.md, `.throughline/activity.jsonl` (who changed which file, which agents were started), `git status` and any agents still running. Then answer in under 150 words:

- **Goal and step:** what is being built, and which plan step this is out of how many.
- **What exists now:** follow one real input through the parts that work today, and say where it stops.
- **Who did what:** each agent, what it was asked, and what it changed or decided. Leave this out if only you worked on it.
- **Next, and what needs them:** the next step, and any open decision.

Say what you could not confirm.
