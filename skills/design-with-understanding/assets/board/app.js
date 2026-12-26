(function () {
  'use strict';
  const M = window.Throughline;
  const $ = id => document.getElementById(id);
  let snapshot = M.validateSnapshot(window.THROUGHLINE_EXAMPLE);
  const start = window.THROUGHLINE_START || {};
  let view = M.VIEWS.includes(start.view) ? start.view : 'journey', selected = typeof start.focus === 'string' ? start.focus : 'D001', transform = {scale: 1, x: 0, y: 0}, drag = null;
  let journeyLayout = start.view === 'tree' ? 'tree' : 'overview';
  const viewport = $('viewport'), world = $('world'), svg = $('connections'), nodes = $('nodes');
  const NS = 'http://www.w3.org/2000/svg';
  const isOverview = () => view === 'journey' && journeyLayout === 'overview';
  const isTree = () => view === 'journey' && journeyLayout === 'tree';
  // The overview and the tree are ordinary page layouts; the other views are a canvas to pan and zoom.
  const isPage = () => isOverview() || isTree();
  function el(tag, text, className) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;
    return element;
  }
  function applyTransform() {
    world.style.transform = `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`;
    $('zoom-level').textContent = Math.round(transform.scale * 100) + '%';
  }
  function fit() {
    if (isPage()) { transform = {scale: 1, x: 0, y: 0}; applyTransform(); return; }
    transform = M.fitTransform(M.viewGraph(snapshot, view).nodes, view, viewport.clientWidth, viewport.clientHeight);
    applyTransform();
  }
  function open() {
    if (isPage()) { fit(); return; }
    transform = M.openTransform(M.viewGraph(snapshot, view).nodes, view, viewport.clientWidth, viewport.clientHeight, selected);
    applyTransform();
  }
  function zoom(factor) {
    if (isPage()) return;
    transform = M.zoomAt(transform, factor, viewport.clientWidth / 2, viewport.clientHeight / 2);
    applyTransform();
  }
  function section(title, text) {
    const block = el('section', undefined, 'detail-section');
    block.append(el('h3', title));
    if (text) block.append(el('p', text));
    $('detail').append(block); return block;
  }
  function select(id, focus = false, reveal = false) {
    selected = id;
    const n = snapshot.nodes.find(n => n.id === id);
    if (!n) return;
    for (const button of nodes.querySelectorAll('button')) {
      const active = button.dataset.id === id;
      button.classList.toggle('selected', active);
      button.setAttribute('aria-pressed', String(active));
      if (active && focus) button.focus();
    }
    const detail = $('detail'); detail.replaceChildren();
    detail.append(el('p', 'FOLLOW THE THREAD', 'eyebrow'), el('span', n.id + ' · ' + n.type, 'detail-id'), el('h2', n.title));
    detail.append(el('span', n.status, 'node-status ' + n.status), el('p', n.summary, 'detail-summary'));
    section('Why this choice', n.rationale);
    if (n.alternatives.length) {
      const block = section('Alternatives considered'); const ul = el('ul');
      n.alternatives.forEach(a => ul.append(el('li', a))); block.append(ul);
    }
    if (n.evidence.length) {
      const block = section('Evidence & limits');
      n.evidence.forEach(e => {
        const item = el('div', undefined, 'evidence-item');
        item.append(el('span', e.kind, 'evidence-kind'), el('p', e.text), el('p', e.provenance, 'source'));
        block.append(item);
      });
    }
    const other = view === 'journey' ? 'system' : 'journey';
    if (n.positions[other]) {
      const block = section('See the connection');
      const b = el('button', other === 'system' ? 'Open this system flow' : 'Return to this part of the arc', 'related-button');
      b.addEventListener('click', () => { view = other; render(); select(id, true); }); block.append(b);
    }
    section('Source', n.provenance);
    if (reveal && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 760px)').matches && typeof detail.scrollIntoView === 'function') detail.scrollIntoView({block: 'start', behavior: 'auto'});
  }
  function preview(node) {
    const drawing = document.createElementNS(NS, 'svg');
    drawing.setAttribute('viewBox', '0 0 216 88');
    drawing.setAttribute('class', 'milestone-preview');
    drawing.setAttribute('aria-hidden', 'true');
    const relatedLinks = snapshot.edges.filter(e => e.source === node.id || e.target === node.id);
    const relation = ['flows-to', 'leads-to', 'checks', 'informs', 'alternative-to'].find(type => relatedLinks.some(e => e.type === type));
    const links = relatedLinks.filter(e => e.type === relation);
    const captions = {'flows-to': 'System flow', 'leads-to': 'Decision sequence', 'checks': 'Evidence links', 'informs': 'Related context', 'alternative-to': 'Alternatives'};
    const incoming = links.find(e => e.target === node.id && e.source !== node.id);
    const outgoing = links.find(e => e.source === node.id && e.target !== node.id);
    const ids = [...new Set([incoming && incoming.source, node.id, outgoing && outgoing.target].filter(Boolean))];
    const positions = new Map(ids.map((id, i) => [id, {x: ids.length === 1 ? 108 : 30 + i * 156 / (ids.length - 1), y: 44}]));
    links.filter(e => positions.has(e.source) && positions.has(e.target) && e.source !== e.target).forEach(e => {
      const a = positions.get(e.source), b = positions.get(e.target);
      const line = document.createElementNS(NS, 'line');
      const direction = b.x > a.x ? 1 : -1;
      for (const [key, value] of Object.entries({x1: a.x + direction * 20, y1: a.y, x2: b.x - direction * 20, y2: b.y})) line.setAttribute(key, value);
      line.setAttribute('class', 'preview-link ' + relation); drawing.append(line);
    });
    ids.forEach(id => {
      const related = snapshot.nodes.find(n => n.id === id), p = positions.get(id);
      const mark = document.createElementNS(NS, 'g');
      mark.setAttribute('transform', `translate(${p.x} ${p.y})`);
      mark.setAttribute('class', id === node.id ? 'preview-mark focal' : 'preview-mark');
      const shape = document.createElementNS(NS, related.type === 'decision' ? 'path' : 'rect');
      if (related.type === 'decision') shape.setAttribute('d', 'M0 -19 L20 0 L0 19 L-20 0 Z');
      else for (const [key, value] of Object.entries({x: -17, y: -14, width: 34, height: 28, rx: 2})) shape.setAttribute(key, value);
      mark.append(shape);
      if (related.type !== 'decision') {
        const rule = document.createElementNS(NS, 'path'); rule.setAttribute('class', 'preview-rule'); rule.setAttribute('d', 'M-10 -5 H10 M-10 2 H6 M-10 9 H10'); mark.append(rule);
      }
      drawing.append(mark);
    });
    return {drawing, caption: captions[relation] || 'Recorded context'};
  }
  function treeStep(step) {
    const row = el('div', undefined, 'tree-step');
    const button = el('button', undefined, 'tree-question'); button.dataset.id = step.id;
    button.append(el('span', step.id, 'tree-id'), el('span', step.question));
    button.addEventListener('click', () => select(step.id, false, true));
    const branches = el('ul', undefined, 'tree-branches');
    step.branches.forEach(branch => {
      const item = el('li', undefined, branch.taken ? 'tree-branch taken' : 'tree-branch');
      item.append(el('span', branch.outcome, 'tree-outcome'), el('strong', branch.title));
      if (branch.text) item.append(el('p', branch.text));
      branches.append(item);
    });
    row.append(button, branches);
    return row;
  }
  function render() {
    const graph = M.viewGraph(snapshot, view);
    const overview = isOverview(), tree = isTree(), page = isPage();
    if (tree) graph.nodes = graph.nodes.filter(n => n.type === 'decision');
    viewport.classList.toggle('overview', overview);
    viewport.classList.toggle('tree', tree);
    $('connections').hidden = page;
    $('layout-controls').hidden = view !== 'journey' || tree;
    $('zoom-controls').hidden = page;
    $('overview-button').setAttribute('aria-pressed', String(journeyLayout === 'overview'));
    $('connections-button').setAttribute('aria-pressed', String(journeyLayout === 'connections'));
    nodes.replaceChildren(); svg.replaceChildren();
    const defs = document.createElementNS(NS, 'defs');
    const marker = document.createElementNS(NS, 'marker');
    for (const [key,value] of Object.entries({id:'arrow',viewBox:'0 0 10 10',refX:'9',refY:'5',markerWidth:'6',markerHeight:'6',orient:'auto-start-reverse'})) marker.setAttribute(key,value);
    const arrow = document.createElementNS(NS, 'path');arrow.setAttribute('d','M 0 0 L 10 5 L 0 10 z');arrow.setAttribute('fill','#aeb9b6');marker.append(arrow);defs.append(marker);svg.append(defs);
    (page ? [] : graph.edges).forEach(edge => {
      const a = M.place(snapshot.nodes.find(n => n.id === edge.source).positions[view]);
      const b = M.place(snapshot.nodes.find(n => n.id === edge.target).positions[view]);
      let x1 = a.x + 248, y1 = a.y + 80, x2 = b.x, y2 = b.y + 80;
      if (Math.abs(a.x - b.x) < 40) {x1 = a.x + 124; y1 = a.y + 160; x2 = b.x + 124; y2 = b.y;}
      if (b.x < a.x) {x1 = a.x; x2 = b.x + 248;}
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('class', 'edge ' + edge.type);path.setAttribute('marker-end','url(#arrow)');
      const mid = (x1 + x2) / 2;
      path.setAttribute('d', Math.abs(a.x - b.x) < 40 ? `M${x1} ${y1} C${x1} ${y1+45},${x2} ${y2-45},${x2} ${y2}` : `M${x1} ${y1} C${mid} ${y1},${mid} ${y2},${x2} ${y2}`);
      svg.append(path);
      const label = document.createElementNS(NS, 'text');
      label.setAttribute('class', 'edge-label'); label.setAttribute('text-anchor', 'middle');
      const lines = M.wrapLabel(edge.label);
      lines.forEach((line, i) => {
        const span = document.createElementNS(NS, 'tspan');
        span.setAttribute('x', (x1+x2)/2); span.setAttribute('y', (y1+y2)/2 - 9 - (lines.length - 1 - i) * 15);
        span.textContent = line; label.append(span);
      });
      svg.append(label);
    });
    if (tree) {
      M.decisionTree(snapshot).forEach(step => nodes.append(treeStep(step)));
      if (!graph.nodes.length) nodes.append(el('p', 'No decisions recorded yet.'));
    } else graph.nodes.forEach(n => {
      const button = el('button', undefined, 'graph-node' + (overview ? ' milestone-card' : '')); button.dataset.id = n.id;
      if (!overview) { const p = M.place(n.positions[view]); button.style.left = p.x + 'px'; button.style.top = p.y + 'px'; }
      button.setAttribute('aria-label', n.title + ', ' + n.type + ', ' + n.status);
      const meta = el('span', undefined, 'node-meta');
      meta.append(el('span', n.type), el('span', n.status, 'node-status ' + n.status));
      button.append(meta, el('span', n.title, 'node-title'));
      if (overview) { const sketch = preview(n); button.append(el('span', sketch.caption, 'preview-caption'), sketch.drawing); }
      button.append(el('span', n.summary, 'node-summary'));
      button.addEventListener('click', () => select(n.id, false, true));
      button.addEventListener('keydown', event => {
        if (!['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(event.key)) return;
        event.preventDefault();
        const index = graph.nodes.findIndex(item => item.id === n.id);
        const direction = ['ArrowRight','ArrowDown'].includes(event.key) ? 1 : -1;
        select(graph.nodes[(index + direction + graph.nodes.length) % graph.nodes.length].id, true);
      });
      nodes.append(button);
    });
    $('page-title').textContent = snapshot.project.title; $('subtitle').textContent = snapshot.project.description;
    $('project-name').textContent = snapshot.project.id;
    $('dataset-label').textContent = snapshot.project.dataset === 'synthetic' ? 'Synthetic example' : 'Imported project snapshot';
    $('revision-label').textContent = snapshot.project.revision + (snapshot.project.revisedAt ? ' · ' + snapshot.project.revisedAt : ' · time not recorded');
    $('view-label').textContent = tree ? 'DECISION TREE' : view === 'journey' ? 'PROJECT ARC' : 'SYSTEM FLOW';
    $('node-count').textContent = graph.nodes.length + (tree ? ' decisions' : overview ? ' recorded moments' : ' connected points');
    $('canvas-hint').textContent = page ? '' : 'Drag to explore, or press Fit to see it all. Select a card for its reasoning.';
    viewport.setAttribute('aria-label', tree ? 'Decision tree. Tab to a decision and select it for its details.' : overview ? 'Project arc. Tab to cards and select one for its reasoning.' : 'Connected system diagram. On canvas, arrows pan, plus and minus zoom, zero fits.');
    document.querySelectorAll('.view-button').forEach(b => {const active = b.dataset.view === (tree ? 'tree' : view);b.classList.toggle('active', active);b.setAttribute('aria-pressed', String(active));});
    if (graph.nodes.length && !graph.nodes.some(n => n.id === selected)) selected = graph.nodes[0].id;
    select(selected); open();
  }
  $('overview-button').addEventListener('click', () => {journeyLayout = 'overview'; render();});
  $('connections-button').addEventListener('click', () => {journeyLayout = 'connections'; render();});
  document.querySelectorAll('.view-button').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.view === 'tree') { view = 'journey'; journeyLayout = 'tree'; }
    else { view = b.dataset.view; if (journeyLayout === 'tree') journeyLayout = 'overview'; }
    render();
  }));
  $('zoom-in').addEventListener('click', () => zoom(1.2)); $('zoom-out').addEventListener('click', () => zoom(1/1.2)); $('fit').addEventListener('click', fit);
  viewport.addEventListener('pointerdown', e => {
    if (isPage()) return;
    if (e.target.closest('button') || e.button !== 0) return;
    drag = {x:e.clientX,y:e.clientY,tx:transform.x,ty:transform.y,id:e.pointerId};
    viewport.setPointerCapture(e.pointerId);viewport.classList.add('dragging');
  });
  viewport.addEventListener('pointermove', e => {if(!drag)return;transform.x=drag.tx+e.clientX-drag.x;transform.y=drag.ty+e.clientY-drag.y;applyTransform();});
  const endDrag = () => {drag=null;viewport.classList.remove('dragging');};
  viewport.addEventListener('pointerup',endDrag);viewport.addEventListener('pointercancel',endDrag);
  viewport.addEventListener('keydown',e=>{
    if (e.target !== viewport || isPage()) return;
    if (e.key==='+' || e.key==='=') zoom(1.2); else if(e.key==='-')zoom(1/1.2);else if(e.key==='0')fit();
    else if(e.key.startsWith('Arrow')){const delta=45;transform.x+=e.key==='ArrowLeft'?delta:e.key==='ArrowRight'?-delta:0;transform.y+=e.key==='ArrowUp'?delta:e.key==='ArrowDown'?-delta:0;applyTransform();}
    else return;e.preventDefault();
  });
  $('import-button').addEventListener('click',()=>$('file-input').click());
  $('file-input').addEventListener('change',async e=>{
    const file=e.target.files[0];if(!file)return;
    try{
      if(file.size>1024*1024)throw new Error('Snapshot must be smaller than 1 MB.');
      const result=M.importSnapshot(snapshot,await file.text());
      if(result.error)throw new Error(result.error);
      snapshot=result.snapshot;selected=null;render();
      $('import-status').textContent='Snapshot loaded locally. Nothing was uploaded.';$('import-status').className='success';
    }catch(error){$('import-status').textContent='Could not import: '+error.message+' Your current board is unchanged.';$('import-status').className='';}
    e.target.value='';
  });
  new ResizeObserver(open).observe(viewport);
  render();
})();
