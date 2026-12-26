# Show the reasoning during work

Use only when a visual is requested or would resolve a specific confusion. Keep normal discussion and implementation moving without a permanent visual mode. Infer the focus from the current decision; ask only if choosing the wrong scope would matter.

## Choose the useful view

- **Show the flow**: show the current component/caller/data boundaries and the important failure path. Start in the system view. Include only what explains this question.
- **Show the difference**: place the credible approaches in separate branches of the system view; show what each changes for the actual requirement, mechanism and accepted downside. Mark unchosen approaches proposed, and hypothetical consequences unverified. Include a different constraint only if it is relevant, not to force a preferred answer.
- **Wrap up**: at the end of a project, build one snapshot from the checked code and journey with both views filled in. Open it on the system view; the arc and the decision tree are one click away.
- **Show the decision tree**: open with `--view tree`. It is drawn from the journey view's `decision` nodes. Give each one a short `question` (“When do we email the receipt?”), the chosen option as `title`, why in `rationale`, and every option turned down in `alternatives` with its reason, such as “Email first: an outage loses the receipt”.
- **Show our arc**: start in the journey view's milestone overview; Connections reveals the same records as a graph. Connect recorded intent, choices, revisions, evidence and current state. Preserve decision IDs and chronological uncertainty. Link selected decisions into the system view where helpful.

## Choose the depth, not a wall of detail

Default to technical design at a readable scale: show selected architecture, component responsibilities, request/data flow and the engineering reason for consequential choices. An arc summarizes how that design evolved; it must not become a feature-delivery checklist. A system/tools map must explain how the technologies work together, not just list their names. For a stack-focused request, show the project's named technologies as components, with their jobs and labeled connections. Keep product runtime and development/deployment tooling separate; a tool used by the assistant is not automatically part of the product. Do not infer a provider or deployed service just to complete a tidy diagram.

Match the explanation inside each step to the person’s demonstrated familiarity with that topic; a concise expert rationale and an expanded mechanism explanation should preserve the same technical facts. Do not force an expertise assessment or walkthrough before showing the view.

Opening a technical step should reveal the chosen mechanism, why it fits, the credible alternative and the consequential trade-off. Include the relevant LLD: for storage, actual entities/relationships and transaction or query boundaries; for an API, a representative contract and request path; for an agent, tool dispatch, state and loop control. These are examples, not required sections for every project. Add endpoint, payload, schema, state-transition or recovery detail when it answers the current question or affects the decision. Surface important failure/authorization boundaries before implementation rather than hiding them behind a deeper view. A complete wire-level trace is optional, not every card's default. Logos can help recognition but cannot replace role labels and supported relationships.

## Derive a small, accurate snapshot

Read the canonical journey's current snapshot and the relevant source decisions. Reconcile active statuses and evidence against available artifacts before export. Include their source headings and a source revision or content hash in provenance. Live alternatives may originate in the current conversation; identify that source explicitly. Do not label a synthetic example as a real project or reconstruct deliberate historical reasoning from code alone.

Use the version-one contract in `../assets/board/model.js`; it is the validation authority. The snapshot contains project metadata, nodes and edges, with positions in journey and/or system views. Both views need at least one node. Use distinct nodes for an old superseded choice and its replacement. Evidence distinguishes planned, observed and unverified claims. Unknown event times remain null. Keep the graph small enough to read; longer reasons belong in selectable node details.

Save the selected snapshot in the project's existing artifact/output area with a descriptive revision name. It is a derived display, not a second canonical decision record. Moving around or selecting a node cannot approve a design or authorize implementation.

## Render without another service

When local files and Node.js are available, use the bundled renderer:

```sh
node "<skill-dir>/scripts/render-board.cjs" "<snapshot.json>" "<new-output.html>" --view system --focus "<node-id>"
```

For an arc, use `--view journey`; for the decision tree, `--view tree`. Focus must name a node in that view. The command validates before writing, refuses to overwrite an existing output, and creates a self-contained interactive board from the bundled renderer. Arc cards include small sketches from actual related nodes. Selection reveals reasons, alternatives and evidence; Connections and System flow retain the linked graphs, pan and zoom. The sketches are local context previews, not new evidence or a complete execution diagram. No account, model API, network request or MCP is required. Return a link to the actual output using the host's supported file presentation, without claiming it opened or was browser-verified.

If Node or file presentation is unavailable, use an available in-conversation interactive visual tool. Preserve the same source/status distinctions. A readable static diagram can be a fallback when no interactive surface exists; identify that limitation briefly. Do not install dependencies or connect an external service just to display a decision.

MCP is an optional destination adapter for a prepared snapshot, not an observer of the conversation. Export externally only to a user-authorized destination; do not publish or upload a private journey by default.

## Return to the decision

Accompany the view with only the conclusion or unresolved choice it helps assess. Do not repeat the board as a comparison table or long walkthrough unless asked. A presentation change does not create another approval step or restart the design interview. If the user asks a question from the board, continue the existing technical conversation. Never infer comprehension from opening or clicking it.
