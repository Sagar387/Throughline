'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
class Element{
  constructor(tag='div'){this.tagName=tag;this.children=[];this.dataset={};this.style={};this.attributes={};this.events={};this.className='';this.textContent='';this.clientWidth=850;this.clientHeight=600;this.value='';}
  append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
  replaceChildren(...nodes){this.children=[];this.append(...nodes);}
  setAttribute(k,v){this.attributes[k]=String(v);}
  addEventListener(k,fn){(this.events[k]??=[]).push(fn);}
  async dispatch(k,event={}){event.target??=this;event.preventDefault??=()=>{};for(const fn of this.events[k]??[])await fn(event);}
  click(){return this.dispatch('click');}
  focus(){this.focused=true;}
  setPointerCapture(){}
  closest(tag){return this.tagName===tag?this:this.parent?.closest(tag)??null;}
  querySelectorAll(selector){const found=[];for(const c of this.children){if(selector==='button'&&c.tagName==='button')found.push(c);found.push(...c.querySelectorAll(selector));}return found;}
  get classList(){return{toggle:(name,on)=>{const set=new Set(this.className.split(/\s+/).filter(Boolean));on?set.add(name):set.delete(name);this.className=[...set].join(' ');},add:name=>{this.className+=' '+name;},remove:name=>{this.className=this.className.split(/\s+/).filter(n=>n!==name).join(' ');}};}
}
function boot(start){
  const dir=path.join(__dirname,'../skills/design-with-understanding/assets/board');const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  const ids=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
  const views=['journey','system'].map(v=>{const b=new Element('button');b.dataset.view=v;return b;});
  const document={getElementById:id=>{assert(ids[id],'missing element '+id);return ids[id];},createElement:t=>new Element(t),createElementNS:(ns,t)=>new Element(t),querySelectorAll:s=>s==='.view-button'?views:[]};
  const context=vm.createContext({document,console,ResizeObserver:class{constructor(fn){this.fn=fn;}observe(){this.fn();}}});context.window=context;
  if(start)context.THROUGHLINE_START=start;
  context.THROUGHLINE_EXAMPLE=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/sample-snapshot.json'),'utf8'));
  for(const name of ['model.js','app.js'])vm.runInContext(fs.readFileSync(path.join(dir,name),'utf8'),context,{filename:name});
  return{ids,views,context};
}
function text(e){return e.textContent+' '+e.children.map(text).join(' ');}
test('requested start view and focus open the relevant component',()=>{
  const {ids}=boot({view:'system',focus:'builder'});
  assert.equal(ids['view-label'].textContent,'SYSTEM FLOW');
  assert(text(ids.detail).includes('Validate and convert'));
  assert.equal(ids.nodes.children.find(n=>n.dataset.id==='builder').attributes['aria-pressed'],'true');
});
test('initial render selects a decision and switches to system nodes',async()=>{
  const {ids,views}=boot();assert(text(ids.detail).includes('A static catalog'));assert.equal(ids.nodes.children.length,8);
  assert.equal(ids['overview-button'].attributes['aria-pressed'],'true');
  assert(ids.viewport.className.includes('overview'));
  assert.equal(ids['zoom-controls'].hidden,true);
  assert(ids.nodes.children.every(n=>n.children.some(c=>c.tagName==='svg')));
  await views[1].click();assert.equal(ids['view-label'].textContent,'SYSTEM FLOW');assert.equal(ids.nodes.children.length,5);
  const builder=ids.nodes.children.find(n=>n.dataset.id==='builder');await builder.click();assert(text(ids.detail).includes('Validate and convert'));assert(text(ids.detail).includes('Three Python import tests'));
  const related=ids.detail.querySelectorAll('button')[0];await related.click();assert.equal(ids['view-label'].textContent,'PROJECT ARC');assert(text(ids.detail).includes('Validate and convert'));
  assert.equal(ids.nodes.children.find(n=>n.dataset.id==='builder').focused,true);
});
test('zoom, keyboard and pointer events update the transform',async()=>{
  const {ids}=boot();await ids['connections-button'].click();const before=ids.world.style.transform;await ids['zoom-in'].click();assert.notEqual(ids.world.style.transform,before);
  const node=ids.nodes.children[0];await node.dispatch('keydown',{key:'ArrowRight'});assert.equal(ids.nodes.children.filter(n=>n.focused).length,1);
  const p=ids.viewport;await p.dispatch('pointerdown',{button:0,pointerId:1,clientX:100,clientY:100});const old=ids.world.style.transform;await p.dispatch('pointermove',{clientX:120,clientY:140});assert.notEqual(ids.world.style.transform,old);await p.dispatch('pointerup');
});
test('overview and connections preserve the selected record and source snapshot',async()=>{
  const {ids,context}=boot();const original=JSON.stringify(context.THROUGHLINE_EXAMPLE);
  const chosen=ids.nodes.children.find(n=>n.dataset.id==='builder');await chosen.click();
  await ids['connections-button'].click();assert(!ids.viewport.className.includes('overview'));
  assert.equal(ids['zoom-controls'].hidden,false);assert(text(ids.detail).includes('Validate and convert'));
  assert.equal(ids.nodes.children.find(n=>n.dataset.id==='builder').attributes['aria-pressed'],'true');
  await ids['overview-button'].click();assert(ids.viewport.className.includes('overview'));
  assert(text(ids.detail).includes('Validate and convert'));
  const old=ids.world.style.transform;await ids.viewport.dispatch('keydown',{key:'ArrowDown'});assert.equal(ids.world.style.transform,old);
  assert.equal(JSON.stringify(context.THROUGHLINE_EXAMPLE),original);
});
test('selecting a card reveals the detail below on a small screen',async()=>{
  const {ids,context}=boot();let reveals=0;
  context.matchMedia=()=>({matches:true});ids.detail.scrollIntoView=()=>{reveals++;};
  await ids.nodes.children.find(n=>n.dataset.id==='builder').click();
  assert.equal(reveals,1);assert(text(ids.detail).includes('Validate and convert'));
});
test('miniatures identify one relationship category instead of mixing alternatives and flow',async()=>{
  const {ids,context}=boot();const data=JSON.parse(JSON.stringify(context.THROUGHLINE_EXAMPLE));
  const other=data.nodes.find(n=>n.positions.journey&&n.id!=='builder'&&n.id!=='D001');
  data.edges=[
    {id:'testFlow',source:'builder',target:other.id,type:'flows-to',label:'fixture flow',views:['journey']},
    {id:'testAlternative',source:'D001',target:'builder',type:'alternative-to',label:'fixture alternative',views:['journey']}
  ];
  const input=ids['file-input'];input.files=[{size:20000,text:async()=>JSON.stringify(data)}];await input.dispatch('change');
  const builder=ids.nodes.children.find(n=>n.dataset.id==='builder');
  assert(builder.children.some(n=>n.textContent==='System flow'));
  const lines=builder.children.find(n=>n.tagName==='svg').children.filter(n=>n.tagName==='line');
  assert.equal(lines.length,1);assert.equal(lines[0].attributes.class,'preview-link flows-to');
  const alternative=ids.nodes.children.find(n=>n.dataset.id==='D001');
  assert(alternative.children.some(n=>n.textContent==='Alternatives'));
  assert.equal(alternative.children.find(n=>n.tagName==='svg').children.find(n=>n.tagName==='line').attributes.class,'preview-link alternative-to');
});
test('invalid import preserves current board and valid text is rendered literally',async()=>{
  const {ids,context}=boot();const count=ids.nodes.children.length;const original=ids['page-title'].textContent;
  const input=ids['file-input'];input.files=[{size:2,text:async()=>'{'}];await input.dispatch('change');assert.equal(ids.nodes.children.length,count);assert.equal(ids['page-title'].textContent,original);assert(ids['import-status'].textContent.includes('unchanged'));
  const sample=JSON.parse(JSON.stringify(context.THROUGHLINE_EXAMPLE));sample.project.title='<img src=x onerror=alert(1)>';
  input.files=[{size:20000,text:async()=>JSON.stringify(sample)}];await input.dispatch('change');assert.equal(ids['page-title'].textContent,sample.project.title);assert(ids['import-status'].textContent.includes('Nothing was uploaded'));
  input.files=[{size:2*1024*1024,text:async()=>{throw new Error('should not read');}}];await input.dispatch('change');assert(ids['import-status'].textContent.includes('smaller than 1 MB'));
});
