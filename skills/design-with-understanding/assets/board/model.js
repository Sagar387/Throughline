/* Shared by classic browser scripts (including file://) and Node tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Throughline = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const READABLE_SCALE = 0.8;
  const VIEWS = ['journey', 'system'];
  const TYPES = ['goal', 'constraint', 'decision', 'alternative', 'component', 'evidence'];
  const STATUSES = ['proposed', 'selected', 'rejected', 'superseded', 'implemented', 'verified', 'unverified'];
  function fail(path, message) { throw new Error(path + ': ' + message); }
  function object(value, path, keys) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) fail(path, 'expected an object');
    for (const key of Object.keys(value)) if (!keys.includes(key)) fail(path, 'unknown field “' + key + '”');
  }
  function string(value, path, max = 4000) {
    if (typeof value !== 'string' || !value.trim() || value.length > max) fail(path, 'expected nonempty text, at most ' + max + ' characters');
  }
  function list(value, path, max = 100) {
    if (!Array.isArray(value) || value.length > max) fail(path, 'expected an array, at most ' + max + ' entries');
  }
  function member(value, values, path) { if (!values.includes(value)) fail(path, 'unknown value “' + value + '”'); }
  function id(value, path) { string(value, path, 80); if (!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(value)) fail(path, 'use a stable letter-led ID'); }
  function validateSnapshot(data) {
    object(data, 'snapshot', ['schemaVersion', 'project', 'nodes', 'edges']);
    if (data.schemaVersion !== 1) fail('schemaVersion', 'only version 1 is supported');
    object(data.project, 'project', ['id', 'title', 'description', 'revision', 'revisedAt', 'dataset', 'provenance']);
    id(data.project.id, 'project.id');
    for (const key of ['title', 'description', 'revision', 'provenance']) string(data.project[key], 'project.' + key);
    member(data.project.dataset, ['synthetic', 'project'], 'project.dataset');
    if (data.project.revisedAt !== null && (typeof data.project.revisedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(data.project.revisedAt) || !Number.isFinite(Date.parse(data.project.revisedAt)))) fail('project.revisedAt', 'use an ISO timestamp with timezone, or null when unknown');
    list(data.nodes, 'nodes', 150); if (!data.nodes.length) fail('nodes', 'at least one node is required');
    list(data.edges, 'edges', 300);
    const nodes = new Map(); const edgeIds = new Set();
    data.nodes.forEach((node, i) => {
      const path = 'nodes[' + i + ']';
      object(node, path, ['id', 'type', 'status', 'title', 'question', 'summary', 'rationale', 'alternatives', 'evidence', 'provenance', 'positions']);
      id(node.id, path + '.id'); if (nodes.has(node.id)) fail(path, 'duplicate node ID ' + node.id); nodes.set(node.id, node);
      member(node.type, TYPES, path + '.type'); member(node.status, STATUSES, path + '.status');
      for (const key of ['title', 'summary', 'rationale', 'provenance']) string(node[key], path + '.' + key);
      if (node.question !== undefined) string(node.question, path + '.question', 160);
      list(node.alternatives, path + '.alternatives', 12); node.alternatives.forEach((a, j) => string(a, path + '.alternatives[' + j + ']'));
      list(node.evidence, path + '.evidence', 15); node.evidence.forEach((e, j) => {
        object(e, path + '.evidence[' + j + ']', ['kind', 'text', 'provenance']);
        member(e.kind, ['planned', 'observed', 'unverified'], path + '.evidence.kind');
        string(e.text, path + '.evidence.text'); string(e.provenance, path + '.evidence.provenance');
      });
      object(node.positions, path + '.positions', VIEWS);
      if (!Object.keys(node.positions).length) fail(path + '.positions', 'at least one view is required');
      for (const [view, p] of Object.entries(node.positions)) {
        object(p, path + '.positions.' + view, ['x', 'y']);
        for (const axis of ['x', 'y']) if (!Number.isFinite(p[axis]) || p[axis] < 0 || p[axis] > 10000) fail(path + '.positions.' + view, 'coordinates must be finite numbers from 0 to 10000');
      }
    });
    data.edges.forEach((edge, i) => {
      const path = 'edges[' + i + ']'; object(edge, path, ['id', 'source', 'target', 'type', 'label', 'views']);
      id(edge.id, path + '.id'); if (edgeIds.has(edge.id)) fail(path, 'duplicate edge ID ' + edge.id); edgeIds.add(edge.id);
      member(edge.type, ['leads-to', 'informs', 'flows-to', 'alternative-to', 'checks'], path + '.type');
      string(edge.label, path + '.label', 160);
      for (const key of ['source', 'target']) if (!nodes.has(edge[key])) fail(path + '.' + key, 'unknown node reference ' + edge[key]);
      list(edge.views, path + '.views', 2); if (!edge.views.length || new Set(edge.views).size !== edge.views.length) fail(path + '.views', 'require distinct view names');
      edge.views.forEach(view => {
        member(view, VIEWS, path + '.views');
        if (!nodes.get(edge.source).positions[view] || !nodes.get(edge.target).positions[view]) fail(path, 'both endpoints must appear in view ' + view);
      });
    });
    for (const view of VIEWS) if (!data.nodes.some(n => n.positions[view])) fail('nodes', 'missing nodes for ' + view + ' view');
    return data;
  }
  function viewGraph(data, view) {
    member(view, VIEWS, 'view');
    return { nodes: data.nodes.filter(n => n.positions[view]), edges: data.edges.filter(e => e.views.includes(view)) };
  }
  const OUTCOMES = {proposed: 'Still open', unverified: 'Chosen, not checked', rejected: 'Turned down', superseded: 'Replaced later'};
  // Each recorded decision, in order, with the option taken and the options turned down.
  function decisionTree(data) {
    return viewGraph(data, 'journey').nodes.filter(n => n.type === 'decision').map((n, i) => ({
      id: n.id,
      question: n.question || 'Decision ' + (i + 1),
      branches: [
        {taken: !['proposed', 'rejected', 'superseded'].includes(n.status), outcome: OUTCOMES[n.status] || 'Chosen', title: n.title, text: n.rationale},
        ...n.alternatives.map(title => ({taken: false, outcome: n.status === 'proposed' ? 'Still open' : 'Not chosen', title, text: ''}))
      ]
    }));
  }
  function importSnapshot(previous, json) {
    try { return { snapshot: validateSnapshot(JSON.parse(json)), error: null }; }
    catch (error) { return { snapshot: previous, error: error.message }; }
  }
  // Spreads recorded positions so connection labels have room between cards.
  function place(position) { return { x: position.x * 1.4, y: position.y * 1.15 }; }
  function wrapLabel(text, width = 24) {
    const lines = [''];
    for (const word of text.split(/\s+/)) {
      const last = lines[lines.length - 1];
      if (last && (last + ' ' + word).length > width) lines.push(word);
      else lines[lines.length - 1] = last ? last + ' ' + word : word;
    }
    return lines;
  }
  function fitTransform(nodes, view, width, height) {
    const places = nodes.map(n => place(n.positions[view]));
    const maxX = Math.max(...places.map(p => p.x + 248));
    const maxY = Math.max(...places.map(p => p.y + 160));
    const scale = Math.min(1.1, Math.max(0.1, Math.min((width - 56) / (maxX + 24), (height - 56) / (maxY + 24))));
    return { scale, x: (width - maxX * scale) / 2, y: (height - maxY * scale) / 2 };
  }
  // Opens at a readable size around the focused card when the whole graph would be too small to read.
  function openTransform(nodes, view, width, height, focusId) {
    const whole = fitTransform(nodes, view, width, height);
    if (whole.scale >= READABLE_SCALE) return whole;
    const places = nodes.map(n => place(n.positions[view]));
    const focus = place((nodes.find(n => n.id === focusId) || nodes[0]).positions[view]);
    const along = (size, start, card, end) => {
      if (end * READABLE_SCALE + 48 <= size) return (size - end * READABLE_SCALE) / 2;
      return Math.max(size - end * READABLE_SCALE - 24, Math.min(24, size / 2 - (start + card / 2) * READABLE_SCALE));
    };
    return {
      scale: READABLE_SCALE,
      x: along(width, focus.x, 248, Math.max(...places.map(p => p.x + 248))),
      y: along(height, focus.y, 160, Math.max(...places.map(p => p.y + 160)))
    };
  }
  function zoomAt(transform, factor, x, y) {
    const scale = Math.max(.1, Math.min(2.5, transform.scale * factor));
    const ratio = scale / transform.scale;
    return { scale, x: x - (x - transform.x) * ratio, y: y - (y - transform.y) * ratio };
  }
  return { validateSnapshot, viewGraph, decisionTree, importSnapshot, place, wrapLabel, fitTransform, openTransform, zoomAt, VIEWS, TYPES, STATUSES };
});
