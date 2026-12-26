#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assets = path.join(__dirname, '..', 'assets', 'board');

function render(args) {
  const [input, output, ...flags] = args;
  if (!input || !output) throw new Error('Usage: node render-board.cjs SNAPSHOT.json OUTPUT.html [--view journey|system|tree] [--focus ID]');
  const start = {view: 'journey'};
  const seen = new Set();
  for (let i = 0; i < flags.length; i += 2) {
    const name = flags[i], value = flags[i + 1];
    if (!['--view', '--focus'].includes(name) || !value || seen.has(name)) throw new Error('Expected one value per --view or --focus option');
    seen.add(name);
    start[name.slice(2)] = value;
  }
  const model = require(path.join(assets, 'model.js'));
  if (![...model.VIEWS, 'tree'].includes(start.view)) throw new Error('--view must be journey, system or tree');
  const recordedIn = start.view === 'tree' ? 'journey' : start.view;
  if (fs.statSync(input).size > 1024 * 1024) throw new Error('Snapshot must be at most 1 MB');
  const snapshot = model.validateSnapshot(JSON.parse(fs.readFileSync(input, 'utf8')));
  if (start.focus && !snapshot.nodes.some(n => n.id === start.focus && n.positions[recordedIn])) throw new Error('--focus must name a node in the requested view');

  const read = name => fs.readFileSync(path.join(assets, name), 'utf8');
  const css = read('styles.css'), modelCode = read('model.js'), app = read('app.js');
  if (/<\/style/i.test(css) || [modelCode, app].some(s => /<\/script/i.test(s))) throw new Error('Bundled assets contain an unsafe inline closing tag');
  const jsData = value => JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const htmlText = value => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let html = read('index.html')
    .replace('<link rel="stylesheet" href="styles.css">', () => '<style>' + css + '</style>')
    .replace(/<script\b[^>]*\bsrc="(?:model|app)\.js"[^>]*><\/script>/g, '')
    .replace(/<title>[\s\S]*?<\/title>/, () => '<title>' + htmlText(snapshot.project.title) + '</title>')
    .replace(/(<h1 id="page-title">)[\s\S]*?(<\/h1>)/, () => '<h1 id="page-title">' + htmlText(snapshot.project.title) + '</h1>')
    .replace('href="index.html"', 'href="#"');
  if (/<script\b[^>]*\bsrc=|<link\b[^>]*\brel="stylesheet"/i.test(html) || !html.includes('</body>')) throw new Error('Bundled HTML must have only the expected local assets');
  const scripts = [modelCode, 'window.THROUGHLINE_EXAMPLE = ' + jsData(snapshot) + ';\nwindow.THROUGHLINE_START = ' + jsData(start) + ';', app];
  html = html.replace('</body>', () => scripts.map(s => '<script>\n' + s + '\n</script>').join('\n') + '\n</body>');
  fs.writeFileSync(output, html, {encoding: 'utf8', flag: 'wx'});
  return output;
}

if (require.main === module) {
  try { process.stdout.write('Created ' + render(process.argv.slice(2)) + '\n'); }
  catch (error) { process.stderr.write(error.message + '\n'); process.exitCode = 1; }
}

module.exports = {render};
