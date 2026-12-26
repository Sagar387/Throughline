# Select concepts from the actual decision

Read only the relevant section when planning or a consequential choice needs depth. These examples illustrate a general reasoning process; they are not mandatory topics, stacks, or architecture requirements.

## The general lens

For any technical project: identify the outcome and constraints, inspect the current system, choose the smallest sufficient mechanism, explain the alternative and downside, and establish how to verify it. Assume technical familiarity with terms the user already uses. Explain an unfamiliar mechanism at the moment it matters, without a survey of basics. A technology name is not an architectural explanation.

## Reason at the point of choice

Start from the project's real constraint, not a technology name. For example, if a collection job can outlast the request timeout and must survive restarts, explain who accepts the request, where durable work is recorded, who executes it, and how the caller learns the result. A queue is one possible mechanism; a durable database-backed job may suffice. For a short laptop-only task with no recovery requirement, synchronous execution may be enough. Do not invent a failure to justify extra infrastructure.

If the user wants to reason first, a useful question is what happens to accepted work when the process stops. If they do not know, explain the missing persistence boundary directly. No fixed question rounds or hidden answer. A valid alternative need not match the AI's first proposal. Use this reasoning before implementation; later results test the choice rather than supplying a retroactive explanation.

## APIs and software systems

Separate framework, interface style, runtime, and provider. FastAPI and GraphQL are different layers, so clarify the actual decision before comparing. Explain callers, contracts, ownership, response timing, and failures when they affect the design. REST is an interface choice; SQL is a query language; Postgres is a database. They can coexist and need separate reasons. Trace one representative request through routing, validation, service logic, persistence and response when those boundaries matter; do not equate an API style with a backend framework. Ask, for example: “Should the caller wait until this work finishes, or receive a job reference?” Explain synchronous execution and background work if the user has not encountered them.

## Storage and execution

Start with access patterns, correctness, concurrency, and operational ownership. Explain the data-model mechanism behind the recommendation: related entities, foreign keys and joins, transaction boundaries, or document embedding and duplication. “It has tables” alone is not a sufficient reason to choose Postgres over MongoDB; connect those mechanisms to the actual relationships, reads and writes, and acknowledge a defensible document design. Discuss relationships, transactions, indexes, caching, or distribution when a requirement or observation brings them into play. An index may matter for a particular query even with modest data; sharding needs a separate distribution/capacity justification. Neither belongs in every database conversation. Ask about a relevant consequence, such as what survives a worker restart.

## Data engineering

Tie batch, streaming, and CDC to freshness, source capabilities, replay, and correctness. Distinguish fast dashboard responses from fresh underlying data. Example: “You need yesterday's totals by morning. I recommend a scheduled batch. Streaming adds continuous-operation work without meeting another requirement here. We will check completion time and replay without duplicates.” If freshness changes to minutes, reconsider rather than treating the first choice as a mistake.

## Analytics and ML

For analysis, clarify the decision the results support, grain, metric definitions, missing data, and validation. A question about a join's cardinality or aggregation can matter more than service architecture. For ML, establish what action the prediction supports and when it must be made before expanding evaluation design. Baselines, labels, leakage, splits, error costs and deployment are possible next decisions, not an opening checklist. Explain a misleading metric through the actual task; do not force a web-service architecture onto a notebook analysis.

## AI and agent workflows

Explain the fixed sequence versus model-selected branches, what context the model sees, how tool requests are represented, which code executes them, where state lives, and what stops the loop. An MCP tool server is not automatically another reasoning agent. Additional agents need a task or coordination justification.

Choose models using task-specific evaluation criteria: useful output, unsupported claims, valid structures, tool reliability, latency, cost, and privacy constraints. Separate vendor claims from observed results. When no evaluation exists, label the recommendation provisional and propose a bounded comparison.

## Challenge without turning it into an exam

Use a specific assumption or consequence. If the user says “streaming is necessary because the dashboard must load quickly,” point out the freshness versus query-latency distinction and recommend against streaming unless freshness requires it. Ask for clarification only if that requirement remains unknown. If they give a sound reason, advance. If they delegate, propose a solution with its reason, then ask for that reason in their own words. If one point is unclear, explain that point; do not assume the whole topic is unfamiliar. Never demand a fixed number of challenge rounds.
