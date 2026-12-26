'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const M = require('../skills/design-with-understanding/assets/board/model.js');
const sample = JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/sample-snapshot.json'),'utf8'));
const copy = () => structuredClone(sample);
test('bundled snapshot is valid and each view has complete references',()=>{
  M.validateSnapshot(sample);
  for(const view of M.VIEWS){const g=M.viewGraph(sample,view),ids=new Set(g.nodes.map(n=>n.id));assert(g.nodes.length);for(const e of g.edges){assert(ids.has(e.source));assert(ids.has(e.target));}}
});
test('duplicate identities and missing edge endpoints are rejected',()=>{
  let d=copy();d.nodes.push(d.nodes[0]);assert.throws(()=>M.validateSnapshot(d),/duplicate node/);
  d=copy();d.edges.push(d.edges[0]);assert.throws(()=>M.validateSnapshot(d),/duplicate edge/);
  d=copy();d.edges[0].target='missing';assert.throws(()=>M.validateSnapshot(d),/unknown node reference/);
});
test('unknown schema, types, statuses and fields are rejected',()=>{
  for(const mutate of [d=>d.schemaVersion=2,d=>d.nodes[0].type='tooltrace',d=>d.nodes[0].status='probably',d=>d.project.secret='no',d=>d.nodes[0].extra=true]){const d=copy();mutate(d);assert.throws(()=>M.validateSnapshot(d));}
});
test('view membership, finite positions, dimensions and timestamps are constrained',()=>{
  for(const mutate of [d=>d.nodes[0].positions.journey.x=Infinity,d=>d.nodes[0].positions.journey.y=-1,d=>d.edges[0].views=['unknown'],d=>d.edges[0].views=['journey','journey'],d=>d.edges[0].views=['system'],d=>d.project.revisedAt='2026-11-17',d=>d.nodes[0].positions={},d=>d.nodes=[]]){const d=copy();mutate(d);assert.throws(()=>M.validateSnapshot(d));}
});
test('invalid JSON or data preserves the exact previous board',()=>{
  for(const raw of ['{','null',JSON.stringify({...copy(),schemaVersion:2})]){const r=M.importSnapshot(sample,raw);assert.strictEqual(r.snapshot,sample);assert(r.error);}
  const d=copy();d.project.title='A new snapshot';const r=M.importSnapshot(sample,JSON.stringify(d));assert.equal(r.error,null);assert.equal(r.snapshot.project.title,'A new snapshot');
});
test('untrusted labels remain plain data',()=>{
  const d=copy();d.nodes[0].title='<img src=x onerror=alert(1)>';assert.equal(M.validateSnapshot(d).nodes[0].title,d.nodes[0].title);
  const app=fs.readFileSync(path.join(__dirname,'../skills/design-with-understanding/assets/board/app.js'),'utf8');assert(!/innerHTML|outerHTML|insertAdjacentHTML|eval\(/.test(app));
});
test('zoom keeps its focal world point and clamps scale',()=>{
  const start={scale:.7,x:20,y:35},x=400,y=200;
  const t=M.zoomAt(start,1.4,x,y);assert(Math.abs((x-start.x)/start.scale-(x-t.x)/t.scale)<1e-8);assert(Math.abs((y-start.y)/start.scale-(y-t.y)/t.scale)<1e-8);
  assert.equal(M.zoomAt(start,1000,x,y).scale,2.5);assert.equal(M.zoomAt(start,0,x,y).scale,.1);
});
test('fit has finite geometry and sample node rectangles do not overlap',()=>{
  for(const view of M.VIEWS){const g=M.viewGraph(sample,view),t=M.fitTransform(g.nodes,view,800,560);assert(Number.isFinite(t.x)&&Number.isFinite(t.y)&&t.scale>0);
  for(let i=0;i<g.nodes.length;i++)for(let j=i+1;j<g.nodes.length;j++){const a=g.nodes[i].positions[view],b=g.nodes[j].positions[view];assert(!(a.x<b.x+248&&a.x+248>b.x&&a.y<b.y+160&&a.y+160>b.y),'overlapping node geometry');}}
});
test('the decision tree separates the option taken from the ones turned down',()=>{
  const d=copy(),decision=d.nodes.find(n=>n.type==='decision'&&n.positions.journey);
  Object.assign(decision,{question:'Which store?',title:'SQLite',status:'selected',alternatives:['Postgres: a server to run']});
  const step=()=>M.decisionTree(M.validateSnapshot(d)).find(s=>s.id===decision.id);
  assert.equal(step().question,'Which store?');
  assert.deepEqual(step().branches.map(b=>[b.title,b.taken,b.outcome]),[['SQLite',true,'Chosen'],['Postgres: a server to run',false,'Not chosen']]);
  decision.status='superseded';assert.equal(step().branches[0].taken,false);
  decision.status='proposed';assert(step().branches.every(b=>b.outcome==='Still open'));
  delete decision.question;assert.match(step().question,/^Decision \d+$/);
});
