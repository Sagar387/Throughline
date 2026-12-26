# Evidence

What has been tested, what research says about the idea, and what is still unknown. Last updated December 26, 2026.

## Tests of Throughline

All of these used AI agents (Claude Sonnet), with an AI playing the developer. The samples are small.

| Question | Result |
| --- | --- |
| Can a new chat avoid undoing a decision when only the developer knew the reason? | With the record, 3 of 3 chats stopped and quoted the reason. Without it, 3 of 3 made the change, with a warning to check first. |
| And when the reason is already clear from the code and tests? | No difference. 3 of 3 stopped with and without the record. |
| Can someone answer design questions from the finished repository alone? | 32 of 32 with an earlier version of Throughline, 27 with a two-paragraph instruction, 21 with plain Claude. Two projects, one run each. |
| And from the chat? | No real difference: 29, 30 and 30 of 32. |
| How much longer does a small build take? | About 3 minutes of agent time and 6 replies, against about 1 minute and 1 reply. One run each. |
| Does the plugin work in Codex? | The commands, reminders and shared record worked in Codex CLI 0.180.0 with scripted model replies. No live Codex model has been tried. |
| Do the hooks slow Claude Code down? | About 25 milliseconds each. A scripted turn that wrote ten files showed no measurable difference over 8 runs each way. |

The benefit seen so far comes from the written record, not from the conversation.

**Not tested:** whether people understand or remember more, and a full build with a live model and the installed plugin together, in Claude Code or Codex.

## Research behind the idea

- **Handing work over can cost understanding.** In a randomised study of 52 mostly junior engineers, the AI group averaged 50% on a quiz about the code and the hand-coding group 67%. People who asked for explanations scored higher than people who delegated, but that link was not shown to be causal. [Anthropic, 2026](https://www.anthropic.com/research/AI-assistance-coding-skills)
- **The effect is not universal.** A meta-analysis found no significant effect of AI on programming learning (g = 0.14, 95% CI −0.18 to 0.47). [Preprint, 2026](https://arxiv.org/html/2605.04779v1)
- **Explaining code before accepting it helped novices.** 61.5% could later fix their app without AI, against 23.1% with unrestricted AI. It took longer, and 72% first found it annoying. This is why explaining is optional here. [Preprint, 2026](https://arxiv.org/html/2602.20206v2)
- **Planning tools don't guarantee understanding.** A decision-focused planning tool kept agents closer to developers' decisions, but did not improve a comprehension quiz. 16 people. [Waypoint preprint, 2026](https://arxiv.org/pdf/2611.36197)
- **Remembering first beats rereading.** This is the idea behind `/throughline:recall`. [Rowland, 2014](https://courseware.epfl.ch/assets/courseware/v1/fdde2f0aa590bf3b1324077a6bf1540c/asset-v1%3AEPFL%2BDEMO%2B2020%2Btype%40asset%2Bblock/Rowland2014-meta-analysis.pdf)
- **Diagrams have weak support.** Twelve experiments found no overall gain in comprehension, so the diagram is an extra at the end. [Scanniello and others, 2018](https://www.iris.unisa.it/retrieve/e2915b35-290e-8981-e053-6605fe0a83a3/EMSE_2018_gravino_risi.pdf)

## Influences

- [ReDerive](https://github.com/EricJujianZou/rederive), which has people reason their way back to the decisions in an existing codebase. Throughline moves that reasoning to before the code is written.
- Simon Willison on [interactive explanations](https://simonwillison.net/guides/agentic-engineering-patterns/interactive-explanations/), and Boris Tane on [reviewing a written plan before building](https://boristane.com/blog/how-i-use-claude-code/).
- [Stack Diagram](https://github.com/caru-ini/stack-diagram) and [Advent of System Design](https://www.devmaxx.dev/advent) for how the board looks and reads.

No code or assets were taken from these projects.
