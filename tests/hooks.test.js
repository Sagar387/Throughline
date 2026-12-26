'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const script = path.join(__dirname, '..', 'hooks', 'throughline.cjs');

function project(root = fs.mkdtempSync(path.join(os.tmpdir(), 'throughline-')), session_id = 'chat-1') {
  const run = (args, input) => {
    const result = spawnSync('node', [script, ...args], {
      cwd: root, input, encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: root },
    });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  const hook = event => {
    const out = run(['hook'], JSON.stringify({ cwd: root, session_id, ...event }));
    return out ? JSON.parse(out) : null;
  };
  return {
    root,
    otherChat: () => project(root, 'chat-2'),
    agentContext: () => hook({ hook_event_name: 'SubagentStart', agent_type: 'Explore' }),
    goFromChat: () => run(['go', root]),
    context: () => hook({ hook_event_name: 'SessionStart' }),
    type: name => hook({ hook_event_name: 'UserPromptExpansion', command_name: `throughline:${name}`, command_args: '' }),
    did: (tool_name, tool_input, agent_type) => hook({ hook_event_name: 'PostToolUse', tool_name, tool_input, agent_type }),
    stop: (last_assistant_message = 'Done.', stop_hook_active = false, background_tasks = []) =>
      hook({ hook_event_name: 'Stop', last_assistant_message, stop_hook_active, background_tasks }),
    held: file => {
      const out = hook({ hook_event_name: 'PreToolUse', tool_name: 'Write', tool_input: { file_path: file } });
      return out?.hookSpecificOutput.permissionDecision === 'deny';
    },
  };
}

function building() {
  const p = project();
  p.type('go');
  return p;
}

const write = file => ['Write', { file_path: file, content: 'x' }];

test('nothing happens until it is started', () => {
  const p = project();
  assert.equal(p.context(), null);
  assert.ok(!p.held('app.py'));
  p.did(...write('app.py'));
  assert.equal(p.stop(), null);
  assert.ok(!fs.existsSync(path.join(p.root, '.throughline')));
});

test('start holds code but not planning notes, and go releases it without conditions', () => {
  const p = project();
  assert.equal(p.type('start'), null);
  assert.ok(p.held('app.py'));
  assert.ok(!p.held('docs/PROJECT_JOURNEY.md'));
  assert.ok(!p.held(path.join(os.tmpdir(), 'elsewhere.py')));
  assert.equal(p.type('go'), null);
  assert.ok(!p.held('app.py'));
});

test('a go given in chat releases it too', () => {
  const p = project();
  p.type('start');
  p.goFromChat();
  assert.ok(!p.held('app.py'));
});

test('stop turns everything off', () => {
  const p = project();
  p.type('start');
  p.type('stop');
  assert.ok(!p.held('app.py'));
  assert.equal(p.context(), null);
});

test('a damaged state file does not block work', () => {
  const p = project();
  p.type('start');
  fs.writeFileSync(path.join(p.root, '.throughline', 'state.json'), '{');
  assert.ok(!p.held('app.py'));
});

test('a new session is told which stage the project is in', () => {
  const p = project();
  p.type('start');
  assert.match(p.context().hookSpecificOutput.additionalContext, /being planned/);
  p.type('go');
  assert.match(p.context().hookSpecificOutput.additionalContext, /one plan step at a time/);
});

test('a build step cannot end without an update, and it names who did what', () => {
  const p = building();
  p.did('Agent', { subagent_type: 'test-engineer', description: 'Write tests' });
  p.did(...write('test_app.py'), 'test-engineer');
  p.did(...write('worker.py'));
  const { decision, reason } = p.stop();
  assert.equal(decision, 'block');
  assert.match(reason, /test_app\.py \(test-engineer\), worker\.py \(main\)/);
  assert.match(reason, /test-engineer: Write tests/);
  assert.equal(p.stop('Update', true), null);
  assert.equal(p.stop(), null);
});

test('an update already given is not asked for again', () => {
  const p = building();
  p.did(...write('worker.py'));
  assert.equal(p.stop('**What just happened**\nThe worker sends saved receipts.'), null);
});

test('small edits and notes end quietly', () => {
  const p = building();
  p.did('Edit', { file_path: 'app.py' });
  p.did(...write('docs/PROJECT_JOURNEY.md'));
  assert.equal(p.stop(), null);
});

test('the update waits for running agents, but not for a running server', () => {
  const p = building();
  p.did('Agent', { subagent_type: 'reviewer', description: 'Review' });
  assert.equal(p.stop('Waiting', false, [{ type: 'subagent' }]), null);
  assert.equal(p.stop('Done', false, [{ type: 'shell' }]).decision, 'block');
});

test('planning in one chat does not hold edits in another', () => {
  const p = project();
  p.type('start');
  const other = p.otherChat();
  assert.ok(!other.held('app.py'));
  assert.ok(p.held('app.py'));
  other.type('go');
  assert.ok(!p.held('app.py'));
});

test('each chat reports its own changes', () => {
  const p = building();
  const other = p.otherChat();
  p.did(...write('mine.py'));
  assert.equal(other.stop(), null);
  other.did(...write('theirs.py'));
  const { reason } = p.stop();
  assert.match(reason, /mine\.py/);
  assert.doesNotMatch(reason, /theirs\.py/);
  assert.match(other.stop().reason, /theirs\.py/);
});

test('new chats and agents are pointed to an existing record, even when off', () => {
  const p = project();
  assert.equal(p.agentContext(), null);
  fs.mkdirSync(path.join(p.root, 'docs'));
  fs.writeFileSync(path.join(p.root, 'docs', 'PROJECT_JOURNEY.md'), 'x');
  assert.match(p.otherChat().context().hookSpecificOutput.additionalContext, /PROJECT_JOURNEY\.md/);
  assert.match(p.agentContext().hookSpecificOutput.additionalContext, /Do not edit it/);
  assert.ok(!p.held('app.py'));
});

// Codex: commands arrive as the message text, edits as one patch, and agents under another tool name.
function codex() {
  const p = project();
  const event = e => {
    const { CLAUDE_PROJECT_DIR, ...env } = process.env;
    const { status, stdout, stderr } = spawnSync('node', [script, 'hook'], {
      cwd: p.root, input: JSON.stringify({ cwd: p.root, session_id: 'chat-1', ...e }), encoding: 'utf8', env,
    });
    assert.equal(status, 0, stderr);
    return stdout ? JSON.parse(stdout) : null;
  };
  const patch = (...lines) => ({
    tool_name: 'apply_patch', tool_input: { command: ['*** Begin Patch', ...lines, '*** End Patch'].join('\n') },
  });
  return {
    root: p.root,
    say: prompt => event({ hook_event_name: 'UserPromptSubmit', prompt }),
    held: (...lines) => event({ hook_event_name: 'PreToolUse', ...patch(...lines) })?.hookSpecificOutput.permissionDecision === 'deny',
    did: (...lines) => event({ hook_event_name: 'PostToolUse', ...patch(...lines) }),
    startAgent: task_name => event({ hook_event_name: 'PostToolUse', tool_name: 'collaborationspawn_agent', tool_input: { task_name, message: 'x' } }),
    stop: () => event({ hook_event_name: 'Stop', last_assistant_message: 'Done.' }),
  };
}

test('Codex: commands typed with $ start, release and stop', () => {
  const p = codex();
  p.say('$throughline:start a csv service');
  assert.ok(p.held('*** Add File: app.py', '+x'));
  p.say('$throughline:go');
  assert.ok(!p.held('*** Add File: app.py', '+x'));
  p.say('$throughline:stop');
  assert.ok(!fs.existsSync(path.join(p.root, '.throughline', 'state.json')));
});

test('Codex: mentioning a command in passing does nothing', () => {
  const p = codex();
  p.say('what does $throughline:start do?');
  p.say('');
  assert.ok(!fs.existsSync(path.join(p.root, '.throughline')));
});

test('Codex: a patch is held if any file in it is code', () => {
  const p = codex();
  p.say('$throughline:start');
  assert.ok(!p.held('*** Add File: docs/PROJECT_JOURNEY.md', '+x'));
  assert.ok(p.held('*** Add File: docs/PROJECT_JOURNEY.md', '+x', '*** Update File: app.py', '@@', '-a', '+b'));
  assert.ok(p.held('*** Update File: notes.md', '*** Move to: app.py'));
});

test('Codex: new files, three files in one patch, or an agent need an update, and a small edit does not', () => {
  const p = codex();
  const edit = file => [`*** Update File: ${file}`, '@@', '-a', '+b'];
  p.say('$throughline:go');
  p.did(...edit('a.py'));
  assert.equal(p.stop(), null);
  p.did('*** Add File: new.py', '+x');
  assert.match(p.stop().reason, /new\.py \(main\)/);
  p.did(...edit('a.py'), ...edit('b.py'), ...edit('c.py'));
  assert.match(p.stop().reason, /a\.py.*b\.py.*c\.py/);
  p.startAgent('write_tests');
  assert.match(p.stop().reason, /write_tests/);
});

test('hook commands are single strings, because Codex ignores "args"', () => {
  const { hooks } = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'hooks', 'hooks.json'), 'utf8'));
  for (const hook of Object.values(hooks).flat().flatMap(group => group.hooks)) {
    assert.match(hook.command, /throughline\.cjs" hook$/);
    assert.equal(hook.args, undefined);
  }
});
