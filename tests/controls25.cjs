/* node tests/controls25.cjs – use the real layout and profile storage with a
   small DOM shim. Device rendering and pointer capture are covered separately. */
'use strict';
const assert=require('node:assert/strict');
const {gameStore,storage,load}=require('./profile-fixture.cjs');
const ids=['joy','fire','rollBtn','armsBtn','reloadBtn','adrenalineBtn','bikeBtn'];
const key='turno.touchLayout';
function mount(store,width=891,height=412){
 const g=gameStore(store);
 let repaint;
 class Node {
  constructor(tag,cls='',text=''){
   this.tagName=tag;this.children=[];this.className=cls;this.textContent=text;this.dataset={};
   this.clientWidth=width;this.clientHeight=height;this.attributes={};this.hidden=false;this.inert=false;
   this.offsetTop=height-38;this.offsetWidth=50;this.offsetHeight=52;
   this.style={setProperty(k,v){this[k]=v},getPropertyValue(k){return this[k]}};
   const classes=new Set(cls.split(' '));
   this.classList={contains:k=>classes.has(k),toggle:(k,on)=>on?classes.add(k):classes.delete(k)};
  }
  append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node)}}
  prepend(...nodes){this.children.unshift(...nodes)}
  replaceChildren(...nodes){this.children=nodes}
  setAttribute(k,v){this.attributes[k]=String(v)}
  getAttribute(k){return this.attributes[k]}
  remove(){this.parent.children=this.parent.children.filter(x=>x!==this)}
  find(fn){return fn(this)?this:this.children.map(n=>n.find(fn)).find(Boolean)}
  querySelector(q){return this.find(n=>'.'+n.className===q)}
  focus(){}setPointerCapture(){}
 }
 const el=(...args)=>new Node(...args),body=el('body'),$=id=>body.find(n=>n.id===id);
 const byId=(id,where=body)=>{
  const n=el('div');n.id=id;where.append(n);return n;
 };
 const host=byId('interface'),menu=byId('menuRoot',host),hud=byId('hud',host),panel=byId('panelBody',menu);
 const gun=el('div','gunControls');gun.append(el('div','gunSide'));hud.append(gun);
 for(const id of ['vitals','moveActions',...ids])byId(id,hud);
 body.dataset.screen='touchLayout';
 class Observer{constructor(cb){this.cb=cb} observe(n){if(n===hud)repaint=this.cb}disconnect(){}}
 Object.assign(g,{setTimeout:()=>0,clearTimeout(){},document:{body,getElementById:$,createElement:el},ResizeObserver:Observer,MutationObserver:Observer,
  requestAnimationFrame:fn=>{fn();return 0}});
 load(g,['touch-layout']);
 const controls={
  el,icon:()=>el('i'),selected:()=>{},
  section(title,parent=panel){const div=el('section');parent.append(div);return div},
  button(text,cl,fn,id){const n=el('button',cl,text);n.id=id;n.click=fn;return n}
 };
 const touch=g.UTTouchLayout;
 touch.sensitivityPanel(panel,controls);
 touch.edit(panel,controls,false,value=>body.classList.toggle('lefty',value));
 const input=(key,v,commit=true)=>{const n=$(key);n.value=String(v);n.oninput();if(commit)n.onchange?.()};
 const resize=(w,h)=>{hud.clientWidth=w;hud.clientHeight=h;repaint()};
 const boxes=()=>ids.map(id=>{
  const val=k=>parseFloat($(id).style['--tc-'+k]);
  return {x:val('x'),y:val('y'),w:val('w'),h:val('h'),a:val('a')};
 });
 return {g,$,input,touch,boxes,resize,read:()=>g.UTProfile.read(key)};
}
function check(rects,w,h){
 for(const [i,b] of rects.entries()){
  assert.ok(b.x>=5&&b.y>=56&&b.x+b.w<=w-5&&b.y+b.h<=h-50,ids[i]+' bounds on '+w+'x'+h);
  assert.ok(b.w>=44&&b.h>=44&&b.a>=.35&&b.a<=1);
  assert.ok(w/2<b.x||w/2>b.x+b.w||h/2<b.y||h/2>b.y+b.h,'crosshair');
  for(const other of rects.slice(i+1)){
   assert.ok(b.x+b.w<other.x||b.x>other.x+other.w||b.y+b.h<other.y||b.y>other.y+other.h,'collision');
  }
 }
}
const s=storage({'turno.settings':'{"sensitivity":1.35}',[key]:'{"actX":2,"large":true}'});
const t=mount(s);
assert.equal(t.touch.horizontal,1.35);assert.equal(t.touch.vertical,1.35);
t.input('sensitivityX',185);assert.equal(t.touch.horizontal,1.85);assert.equal(t.touch.vertical,1.35);
t.input('sensitivityY',45);assert.equal(t.touch.vertical,.45);
assert.equal(t.read().large,true);assert.equal(t.read().actX,2);
const prev=s.writes;
t.$('touchAdvanced').click();
t.input('touchSize',160);t.input('touchAlpha',35);
assert.equal(s.writes,prev);
assert.equal(t.touch.cancelEditor(),true);
assert.equal(t.touch.cancelEditor(),false);
assert.ok(!t.$('touchEditor'));assert.equal(t.$('menuRoot').inert,false);
t.$('touchAdvanced').click();
const target=t.$('touchEditor').find(n=>n.dataset.control==='fire');
const ev=(x,y)=>({clientX:x,clientY:y,pointerId:5,button:0,preventDefault(){}});
target.onpointerdown(ev(780,330));target.onpointermove(ev(626,124));target.onpointerup(ev(626,124));
t.input('touchSize',125);t.input('touchAlpha',55);
assert.equal(s.writes,prev);
s.blocked=true;t.$('touchApply').click();assert.ok(t.$('touchEditor'));
s.blocked=false;t.$('touchApply').click();assert.ok(!t.$('touchEditor'));
assert.equal(s.writes,prev+1);assert.equal(t.read().fireAlpha,55);assert.equal(t.read().fireSize,125);assert.ok(t.read().fireY<.5);
assert.ok(t.read().custom);
const restored=mount(s);
assert.equal(restored.touch.horizontal,1.85);assert.equal(restored.touch.vertical,.45);
assert.deepEqual(restored.boxes(),t.boxes());assert.equal(restored.boxes()[1].a,.55);
check(t.boxes(),891,412);
const initial=t.boxes();
t.$('touchMirror').click();
for(const [i,b] of t.boxes().entries())assert.ok(Math.abs(891-b.x-b.w-initial[i].x)<=1);
let frames=0;
for(const [w,h] of [[320,216],[320,240],[400,240],[480,269],[580,290],[640,310],[854,400],[915,420],[973,460],[1280,720],[2560,1440],[312,582],[360,780],[720,1280]]){
 t.resize(w,h);check(t.boxes(),w,h);frames++;
 const packed={custom:true};
 for(const id of ids)Object.assign(packed,{[id+'Size']:400,[id+'X']:.5,[id+'Y']:.5,[id+'Alpha']:-8});
 const copy=mount(storage({[key]:JSON.stringify(packed)}),w,h);
 check(copy.boxes(),w,h);frames++;
}
t.$('touchStandard').click();assert.equal(t.read().custom,false);
t.$('touchMine').click();assert.equal(t.read().custom,true);
t.$('touchReset').click();assert.equal(t.read().custom,false);assert.equal(t.read().large,false);
assert.equal(t.touch.horizontal,1.85);
t.$('touchAimReset').click();assert.equal(t.read().horizontal,1);assert.equal(t.read().vertical,1);
console.log('Touch editor passed: legacy axes, independent settings, drag, cancel, storage failure, apply, reload, mirror, resets and '+frames+' layouts.');
