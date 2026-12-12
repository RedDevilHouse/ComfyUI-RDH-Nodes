import assert from 'node:assert/strict';
import {fitNode,fitChangedContent,stageLabelPlacement,installCanvasMark,installPanelLayout,installNodeSizing,PANEL_MARGIN,aspectFrameSize,resolveRDHHeaderKind,helpPopupPosition} from '../web/ui-layout.js';
let min=[320,300];
const makeNode=(size,properties={})=>({size,properties,computeSize:()=>[...min],setSize(next){this.size=[...next];this.onResize?.(this.size);}});
const node=makeNode([440,450]);
fitNode(node,440,true);assert.deepEqual(node.size,[440,300]);
// Store free manual width and height in serializable node properties.
node.setSize([760,680]);assert.deepEqual(node.properties.rdhResponsiveLayout.userSize,[760,680]);
node.size=[760,680];fitNode(node,440,false);assert.deepEqual(node.size,[760,680]);
// Content can demand more room temporarily; the author's preferred size returns when it fits again.
min=[320,720];assert.equal(fitChangedContent(node,300),720);assert.deepEqual(node.size,[760,720]);
min=[320,300];fitChangedContent(node,720);assert.deepEqual(node.size,[760,680]);
// Collapse and reopen retain the saved user dimensions.
node.flags={collapsed:true};assert.equal(fitNode(node,440),null);assert.deepEqual(node.size,[760,680]);
node.flags.collapsed=false;fitNode(node,440);assert.deepEqual(node.size,[760,680]);
// Existing legacy default dimensions compact while unknown restored sizes are preserved.
const legacy=makeNode([600,690]);fitNode(legacy,480,false,[600,690]);assert.deepEqual(legacy.size,[600,300]);
const restored=makeNode([830,740],{rdhResponsiveLayout:{version:1,mode:'user',userSize:[830,740],initialized:true}});fitNode(restored,480);assert.deepEqual(restored.size,[830,740]);
// Free width-only and height-only sizing remains bounded by content minimums.
restored.setSize([980,740]);assert.deepEqual(restored.size,[980,740]);
restored.setSize([980,260]);fitChangedContent(restored,300);assert.deepEqual(restored.size,[980,300]);
assert.deepEqual(aspectFrameSize(512,768,76,76),{width:48,height:72});
assert.deepEqual(aspectFrameSize(512,768,600,604),{width:400,height:600});
assert.deepEqual(aspectFrameSize(768,512,604,600),{width:600,height:400});
assert.deepEqual(aspectFrameSize(512,768,204,1204),{width:200,height:300});
assert.deepEqual(aspectFrameSize(768,512,1204,204),{width:300,height:200});
assert.deepEqual(aspectFrameSize(1,1,1004,1004),{width:1000,height:1000});
assert.deepEqual(aspectFrameSize(1,1,0,0),{width:0,height:0});
assert.deepEqual(aspectFrameSize(0,1,500,500),{width:0,height:0});
assert.deepEqual(aspectFrameSize(1,1,NaN,500),{width:0,height:0});
assert.equal(stageLabelPlacement(490,500,10,12,true).anchor,'end');
assert.equal(stageLabelPlacement(100,500,10,12,true).anchor,'start');
assert.ok(stageLabelPlacement(490,500,10,12,false).x<490);
let widget;
const panelNode={size:[600,690],properties:{},flags:{},computeSize(){return [200,widget.options.getMinHeight()+30];},setSize(s){this.size=[...s];this.onResize?.(s);},addDOMWidget(n,t,e,options){widget={options};return widget;}};
const content={offsetHeight:400,scrollHeight:400};
const layout=installPanelLayout(panelNode,'test',{},content,{minHeight:400,minWidth:420,width:480,legacySize:[600,690]});
layout.fit(false);assert.deepEqual(panelNode.size,[600,438]);
assert.equal(widget.options.margin,PANEL_MARGIN);
assert.equal(widget.computeSize,undefined);assert.equal(widget.options.getMaxHeight(),Number.POSITIVE_INFINITY);
assert.ok(panelNode.computeSize()[1]>=400);
panelNode.setSize([900,760]);layout.sync();assert.deepEqual(panelNode.size,[900,760]);
panelNode.flags.collapsed=true;layout.sync();assert.deepEqual(panelNode.size,[900,760]);
panelNode.flags.collapsed=false;layout.sync();assert.deepEqual(panelNode.size,[900,760]);
const originalImage=globalThis.Image;
try {
  globalThis.Image=class {complete=true;naturalWidth=20;naturalHeight=20;addEventListener(){}};
  const calls=[];let helpCount=0,originalClicks=0,helpRect;
  const canvasNode={title:'🔴 RDH Prompt · v0.6.1',flags:{},drawTitleText(){calls.push('default');},constructor:{},title_buttons:[],onMouseDown(){originalClicks++;return false;}};
  const ctx={save(){},restore(){},measureText(s){return {width:s.length*8};},drawImage(){calls.push('mark');},fillText(s){calls.push(s);},beginPath(){},arc(){},stroke(){},fill(){}};
  installCanvasMark(canvasNode,'local.png',{muted:'#aaa'},{canvas:{}},(event,rect)=>{helpCount++;helpRect=rect;});
  canvasNode.onDrawTitleText(ctx,30,[440,200],1,'14px sans-serif',false);
  assert.deepEqual(calls,['mark','RDH Prompt · v0.6.1','?']);
  assert.equal(canvasNode.onMouseDown({button:0,clientX:100,clientY:200},[422,-15]),true);assert.equal(helpCount,1);
  assert.deepEqual(helpRect,{left:90,top:190,right:110,bottom:210});
  canvasNode.onMouseDown({button:0},[15,-15]);assert.equal(originalClicks,1);
  calls.length=0;canvasNode.flags.collapsed=true;
  canvasNode.onDrawTitleText(ctx,30,[250,0],.4,'14px sans-serif',false);
  assert.equal(calls[0],'mark');assert.equal(calls.at(-1),'?');assert.ok(!calls.join('').includes('🔴'));
  assert.equal(canvasNode.onMouseDown({button:0,clientX:300,clientY:400},[220,-15]),true);assert.equal(helpCount,2);
  assert.ok(Math.abs(helpRect.left-296.2)<.01&&Math.abs(helpRect.right-304.2)<.01);
  assert.deepEqual([helpRect.top,helpRect.bottom],[396,404]);
  canvasNode.onMouseDown({button:2},[220,-15]);assert.equal(helpCount,2);
  calls.length=0;canvasNode.flags.collapsed=false;canvasNode.title='Author title';
  canvasNode.onDrawTitleText(ctx,30,[440,200],1,'14px sans-serif',false);
  assert.deepEqual(calls,['mark','Author title','?']);
} finally {if(originalImage===undefined)delete globalThis.Image;else globalThis.Image=originalImage;}
console.log('Panel sizing, restoration, margin, collapse, edge labels, canvas branding and help hit tests passed');

{
// Real ComfyUI order: nodeCreated -> configure -> loadedGraphNode.
const node={size:[420,380],properties:{},computeSize:()=>[300,300],setSize(s){this.size=[...s];this.onResize?.(s);}};
const layout=installNodeSizing(node,{minWidth:300,width:380,legacySize:[420,380]});
layout.fit(true); // nodeCreated
node.properties.rdhResponsiveLayout={version:1,mode:'user',userSize:[900,700],initialized:true};
node.size=[900,700]; // configure
layout.fit(false); // loadedGraphNode
assert.deepEqual(node.size,[900,700]);
node.setSize([950,750]);
assert.deepEqual(node.properties.rdhResponsiveLayout.userSize,[950,750]);
const options={minWidth:300,width:380,legacySize:[420,380]};
function fresh(){const n={size:[420,380],properties:{},flags:{},computeSize:()=>[300,300],setSize(s){this.size=[...s];this.onResize?.(s);}};const l=installNodeSizing(n,options);l.fit(true);return [n,l];}
{
 const [n,l]=fresh();n.size=[800,600];l.fit(false);assert.deepEqual(n.size,[800,600]);assert.deepEqual(n.properties.rdhResponsiveLayout.userSize,[800,600]);
}
{
 const [n,l]=fresh();n.size=[420,380];l.fit(false);assert.deepEqual(n.size,[420,300]);
}
{
 const [n,l]=fresh();n.properties.rdhResponsiveLayout={version:1,mode:'user',userSize:[900,700],initialized:true};n.size=[900,700];n.flags.collapsed=true;l.fit(false);assert.deepEqual(n.size,[900,700]);n.flags.collapsed=false;l.sync();assert.deepEqual(n.size,[900,700]);
}
{
 const [n,l]=fresh();n.properties.rdhResponsiveLayout={version:1,mode:'auto',autoWidth:530,initialized:true};n.size=[530,600];l.fit(false);assert.deepEqual(n.size,[530,300]);
}
console.log('Restore lifecycle cases passed');
}

{
// Match the frontend 1.59.15 geometry contract: a stable Proxy over a
// Float64Array, with indexed reads/writes and a setSize -> onResize callback.
const makeGeometryNode=(initial)=>{
  const raw=new Float64Array(initial);
  const view=new Proxy(raw,{get(target,key){const v=Reflect.get(target,key,target);return typeof v==='function'?v.bind(target):v;}});
  return {properties:{},flags:{},get size(){return view;},set size(s){raw[0]=s[0];raw[1]=s[1];},
    computeSize:()=>[300,300],setSize(s){this.size=s;this.onResize?.(this.size);}};
};
for(const [width,legacySize] of [[380,[420,380]],[420,[440,410]],[480,[600,690]]]){
  const opts={width,minWidth:300,legacySize};
  const n=makeGeometryNode(legacySize),l=installNodeSizing(n,opts);
  assert.equal(Array.isArray(n.size),false);
  assert.equal(ArrayBuffer.isView(n.size),false);
  l.fit(true);
  assert.deepEqual([...n.size],[width,300]);
  const chosen=[width+51.703,597.084];
  n.setSize(chosen);
  assert.equal(n.properties.rdhResponsiveLayout.mode,'user');
  assert.deepEqual(n.properties.rdhResponsiveLayout.userSize,chosen);
  assert.equal(Array.isArray(n.properties.rdhResponsiveLayout.userSize),true);
  l.sync();
  assert.deepEqual([...n.size],chosen);
  const serialized=JSON.parse(JSON.stringify({size:[...n.size],properties:n.properties}));
  const restored=makeGeometryNode(legacySize),r=installNodeSizing(restored,opts);
  r.fit(true);restored.properties.rdhResponsiveLayout=serialized.properties.rdhResponsiveLayout;
  restored.size=serialized.size;r.fit(false);r.sync();
  assert.deepEqual([...restored.size],chosen);
  restored.flags.collapsed=true;r.fit(false);restored.flags.collapsed=false;r.sync();
  assert.deepEqual([...restored.size],chosen);
  restored.setSize([width,300]);r.sync();
  assert.deepEqual([...restored.size],[width,300]);
  assert.deepEqual(restored.properties.rdhResponsiveLayout.userSize,[width,300]);
}
console.log('Proxied Float64Array resize and JSON restore cases passed');
}

{
  const kinds=new Set(['RDHPrompt','RDHResolutionCalculator','RDHPerformanceMonitor']);
  const graph={_nodes:[{id:1,comfyClass:'RDHPrompt',title:'Renamed'},{id:2,type:'OtherNode',title:'RED DEVIL HOUSE'},{id:3,type:'OtherNode',title:'SETUP & DOWNLOADS'},{id:4,type:'OtherNode',title:'🔴 RDH Prompt · v0.6.1'},{id:5,type:'RDHPerformanceMonitor'}]};
  assert.equal(resolveRDHHeaderKind(graph,'1',kinds),'RDHPrompt');
  assert.equal(resolveRDHHeaderKind(graph,'5',kinds),'RDHPerformanceMonitor');
  for(const id of ['2','3','4','missing',null])assert.equal(resolveRDHHeaderKind(graph,id,kinds),null);
  assert.equal(resolveRDHHeaderKind({getNodeById:()=>({comfyClass:'RDHResolutionCalculator'})},'7',kinds),'RDHResolutionCalculator');
}

// Viewport help placement: preferred side, opposite side, small-screen fallback, and vertical clamp.
{
  const a={left:100,right:124,top:50,bottom:74};
  assert.deepEqual(helpPopupPosition(a,440,520,1000,650),{left:132,top:50});
  assert.deepEqual(helpPopupPosition({...a,left:950,right:974},440,520,1000,650),{left:502,top:50});
  assert.deepEqual(helpPopupPosition({...a,top:620,bottom:644},440,520,1000,650),{left:132,top:118});
  assert.deepEqual(helpPopupPosition({left:150,right:170,top:40,bottom:60},300,120,320,500),{left:10,top:68});
  assert.deepEqual(helpPopupPosition({left:150,right:170,top:440,bottom:460},300,120,320,500),{left:10,top:312});
  console.log('Anchored help viewport placement cases passed');
}

// Banner help is opt-in. Do not claim ordinary notes or change node branding.
{
  const kinds=new Set(['RDHPrompt','RDHResolutionCalculator','RDHPerformanceMonitor']);
  const graph={_nodes:[{id:9,type:'MarkdownNote',title:'RED DEVIL HOUSE',properties:{rdhBrandBanner:true}},{id:10,type:'MarkdownNote',title:'RED DEVIL HOUSE'},{id:11,type:'OtherNode',properties:{rdhBrandBanner:true}},{id:12,type:'MarkdownNote',properties:{rdhBrandBanner:'true'}}]};
  assert.equal(resolveRDHHeaderKind(graph,'9',kinds),'RDHBrandBanner');
  for(const id of ['10','11','12'])assert.equal(resolveRDHHeaderKind(graph,id,kinds),null);
}
