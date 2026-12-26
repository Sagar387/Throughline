#!/usr/bin/env node
'use strict';
// Until the person types /throughline:start, it only points new chats to an existing decision record.
// Planning: holds code edits in that chat, so the agent plans with the person instead of racing ahead.
// Building: asks the agent to say what just happened before it ends a turn with real changes.
// It never holds the person back: "go", in a command or in chat, moves on.
// Runs in Claude Code and Codex, which name commands, edits and agents differently.

const fs = require('node:fs');
const path = require('node:path');

const UPDATE_HEADING = 'What just happened';
const RECORD = path.join('docs', 'PROJECT_JOURNEY.md');

const stateFile = root => path.join(root, '.throughline', 'state.json');
const activityFile = root => path.join(root, '.throughline', 'activity.jsonl');

// The stage is shared by every chat in the project. The session is the chat that is planning.
function readState(root) {
  try {
    return JSON.parse(fs.readFileSync(stateFile(root), 'utf8'));
  } catch {
    return {};
  }
}

function writeState(root, stage, session) {
  const folder = path.join(root, '.throughline');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, '.gitignore'), '*\n');
  fs.writeFileSync(stateFile(root), JSON.stringify({ stage, session, at: new Date().toISOString() }) + '\n');
}

// The project files an edit touches, leaving out Markdown. Codex sends one patch that can cover many files.
function editedFiles(root, cwd, event) {
  const input = event.tool_input || {};
  const edits = event.tool_name === 'apply_patch'
    ? [...(input.command || '').matchAll(/^\*\*\* (?:(Add|Update|Delete) File|Move to): (.+)$/gm)]
      .map(([, action, file]) => ({ file: file.trim(), whole: action === 'Add' }))
    : [{ file: input.file_path || input.notebook_path, whole: event.tool_name === 'Write' }];
  return edits
    .map(({ file, whole }) => ({ file: path.relative(root, path.resolve(cwd, file)), whole }))
    .filter(({ file }) => !file.startsWith('..') && !path.isAbsolute(file) && !file.endsWith('.md'));
}

function holdReason(root, cwd, event) {
  const state = readState(root);
  if (state.stage !== 'planning' || state.session !== event.session_id) return null;
  if (!editedFiles(root, cwd, event).length) return null;
  return 'Throughline: still planning with the person, so no code yet. Continue with the design-with-understanding skill. ' +
    'They move on with the throughline:go command. If they already told you in chat to go ahead, run this and continue: ' +
    `node "${__filename}" go "${root}"`;
}

function personCommand(root, name, session) {
  if (name === 'throughline:start') writeState(root, 'planning', session);
  if (name === 'throughline:go') writeState(root, 'building', session);
  if (name === 'throughline:stop') fs.rmSync(stateFile(root), { force: true });
}

// Codex has no command event, so read the command from the start of the message: "$throughline:start ...".
const typedCommand = prompt => (prompt || '').match(/^\s*\[?[$/](throughline:[a-z]+)/)?.[1];

// Records which agent changed which file, and which agents were started.
function recordActivity(root, cwd, event) {
  if (!readState(root).stage) return;
  const session = event.session_id;
  const by = event.agent_type || 'main';
  const input = event.tool_input || {};
  const startedAgent = /^(Agent|Task|.*spawn_agent)$/.test(event.tool_name);
  const entries = startedAgent
    ? [{ session, by, agent: input.subagent_type || 'agent', task: input.description || input.task_name || '' }]
    : editedFiles(root, cwd, event).map(edit => ({ session, by, ...edit }));
  fs.appendFileSync(activityFile(root), entries.map(entry => JSON.stringify(entry) + '\n').join(''));
}

function readActivity(root) {
  try {
    return fs.readFileSync(activityFile(root), 'utf8').trim().split('\n').map(line => JSON.parse(line));
  } catch {
    return [];
  }
}

// Small edits pass quietly. New files, three or more changed files, or other agents need an update.
// The log is kept for /throughline:where, so a marker shows how far each chat has told the person.
function updateNeeded(root, lastMessage, session) {
  if (!readState(root).stage) return null;
  const all = readActivity(root).filter(a => a.session === session);
  const activity = all.slice(all.findLastIndex(a => a.told) + 1);
  if (!activity.length) return null;
  const files = new Set(activity.filter(a => a.file).map(a => `${a.file} (${a.by})`));
  const agents = activity.filter(a => a.agent).map(a => `${a.agent}: ${a.task}`);
  const worthTelling = activity.some(a => a.whole) || files.size >= 3 || agents.length > 0;
  fs.appendFileSync(activityFile(root), JSON.stringify({ session, told: true, at: new Date().toISOString() }) + '\n');
  if (!worthTelling || lastMessage.includes(UPDATE_HEADING)) return null;
  return `Throughline: the person has not been told how this works yet. Add a short "${UPDATE_HEADING}" update, without repeating what you already said: ` +
    'which plan step this was, what each new part does and how it connects, the one choice worth knowing and its downside, and what is not tested. ' +
    `Files changed: ${[...files].join(', ') || 'none'}.` + (agents.length ? ` Agents started: ${agents.join('; ')}. Say what each one did or decided.` : '');
}

const hasRecord = root => fs.existsSync(path.join(root, RECORD));

const RECORD_CONTEXT = `${RECORD} records this project's design decisions, the reasons and the rejected options. ` +
  'It is shared by every chat and agent. Read it before changing the design, and say so if a request goes against it.';

const AGENT_CONTEXT = `${RECORD} records this project's design decisions. Read it before you change code and follow it. ` +
  'Do not edit it. In your final report, name any design choice you made that it does not cover, and why.';

const CONTEXT = {
  planning: 'Throughline is on and the project is being planned. Continue with the design-with-understanding skill before writing code.',
  building: `Throughline is on. Follow "While building" in the design-with-understanding skill: one plan step at a time, each ending with "${UPDATE_HEADING}".`,
};

function hook(event) {
  const cwd = event.cwd || process.cwd();
  const root = process.env.CLAUDE_PROJECT_DIR || cwd;
  const hookEventName = event.hook_event_name;
  if (hookEventName === 'SessionStart') {
    const additionalContext = [CONTEXT[readState(root).stage], hasRecord(root) && RECORD_CONTEXT].filter(Boolean).join(' ');
    return additionalContext && { hookSpecificOutput: { hookEventName, additionalContext } };
  }
  if (hookEventName === 'SubagentStart') {
    return hasRecord(root) && { hookSpecificOutput: { hookEventName, additionalContext: AGENT_CONTEXT } };
  }
  if (hookEventName === 'UserPromptExpansion') personCommand(root, event.command_name, event.session_id);
  if (hookEventName === 'UserPromptSubmit') personCommand(root, typedCommand(event.prompt), event.session_id);
  if (hookEventName === 'PreToolUse') {
    const reason = holdReason(root, cwd, event);
    return reason && {
      hookSpecificOutput: { hookEventName, permissionDecision: 'deny', permissionDecisionReason: reason },
    };
  }
  if (hookEventName === 'PostToolUse') recordActivity(root, cwd, event);
  // While other agents are still running, the turn has only paused; ask once they finish.
  const agentsRunning = (event.background_tasks || []).some(task => ['subagent', 'teammate', 'workflow'].includes(task.type));
  if (hookEventName === 'Stop' && !event.stop_hook_active && !agentsRunning) {
    const reason = updateNeeded(root, event.last_assistant_message || '', event.session_id);
    return reason && { decision: 'block', reason };
  }
  return null;
}

const [command, root] = process.argv.slice(2);
if (command === 'hook') {
  const output = hook(JSON.parse(fs.readFileSync(0, 'utf8')));
  if (output) process.stdout.write(JSON.stringify(output));
} else if (command === 'go' && root) {
  writeState(root, 'building');
  console.log('Planning is finished. Build the first plan step.');
} else {
  console.error('Usage: throughline.cjs hook | go "<project folder>"');
  process.exitCode = 1;
}
