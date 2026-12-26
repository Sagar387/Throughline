'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawnSync} = require('node:child_process');
const root = path.join(__dirname, '..');
const skill = path.join(root, 'skills', 'design-with-understanding');
const cli = path.join(skill, 'scripts', 'render-board.cjs');
const sample = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'sample-snapshot.json'), 'utf8'));

function fixture(t, data = sample) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'throughline-render-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const input = path.join(dir, 'snapshot.json'), output = path.join(dir, 'board.html');
  fs.writeFileSync(input, JSON.stringify(data));
  return {input, output, run: (...args) => spawnSync(process.execPath, [cli, input, output, ...args], {encoding: 'utf8'})};
}

test('renders standalone assets and preserves a hostile title as data', t => {
  const data = structuredClone(sample);
  data.project.title = '</script><script>globalThis.injected=true</script> & "title"';
  const f = fixture(t, data), result = f.run();
  assert.equal(result.status, 0, result.stderr);
  const html = fs.readFileSync(f.output, 'utf8');
  assert(!/<script\b[^>]*\bsrc=|<link\b[^>]*\brel="stylesheet"/i.test(html));
  assert(html.includes('&lt;/script&gt;'));
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.equal(scripts.length, 3);
  for (const code of scripts) new vm.Script(code);
  const context = vm.createContext({}); context.window = context;
  vm.runInContext(scripts[1], context);
  assert.equal(context.THROUGHLINE_EXAMPLE.project.title, data.project.title);
  assert.equal(context.injected, undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(context.THROUGHLINE_EXAMPLE)), data);
});

test('embeds explicit view and focus without changing snapshot positions', t => {
  const f = fixture(t), node = sample.nodes.find(n => n.positions.system);
  const result = f.run('--view', 'system', '--focus', node.id);
  assert.equal(result.status, 0, result.stderr);
  const html = fs.readFileSync(f.output, 'utf8');
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)][1][1];
  const context = vm.createContext({}); context.window = context;
  vm.runInContext(script, context);
  assert.deepEqual(JSON.parse(JSON.stringify(context.THROUGHLINE_START)), {view: 'system', focus: node.id});
  assert.deepEqual(JSON.parse(JSON.stringify(context.THROUGHLINE_EXAMPLE)), sample);
});

test('rejects invalid snapshots and options before creating output', t => {
  const invalid = structuredClone(sample); invalid.edges[0].source = 'missing';
  const bad = fixture(t, invalid);
  assert.notEqual(bad.run().status, 0); assert(!fs.existsSync(bad.output));
  for (const args of [['--view', 'other'], ['--focus', 'missing'], ['--focus'], ['--extra', 'x'], ['--view', 'system', '--view', 'journey']]) {
    const f = fixture(t), result = f.run(...args);
    assert.notEqual(result.status, 0, JSON.stringify(args));
    assert(!fs.existsSync(f.output));
  }
  const onlyJourney = sample.nodes.find(n => n.positions.journey && !n.positions.system);
  const f = fixture(t);
  assert.notEqual(f.run('--view', 'system', '--focus', onlyJourney.id).status, 0);
  assert(!fs.existsSync(f.output));
});

test('preserves an existing output file', t => {
  const f = fixture(t); fs.writeFileSync(f.output, 'Keep this file.');
  assert.notEqual(f.run().status, 0);
  assert.equal(fs.readFileSync(f.output, 'utf8'), 'Keep this file.');
});

test('opens on the decision tree when asked', t => {
  const f = fixture(t);
  assert.equal(f.run('--view', 'tree').status, 0);
  assert.match(fs.readFileSync(f.output, 'utf8'), /THROUGHLINE_START = \{"view":"tree"\}/);
});
