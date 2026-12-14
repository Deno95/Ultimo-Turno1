/* Simulation regression tests. No GPU or network is required. */
'use strict';
const assert=require('node:assert/strict');
const assets='../build_apk/assets/';
const motion={matches:false};
global.matchMedia=()=>motion;
let shipMotion=true;
global.ArcUI={shipMotion:()=>shipMotion};
global.UTAccess={shake:1};
const T=global.THREE=require(assets+'three.js');
const all=[];
const makeNode=()=>({
 children:[],textContent:'',id:'',isConnected:false,
 append(...nodes){for(const node of nodes){node.isConnected=true;this.children.push(node)}},
 remove(){this.isConnected=false},
 querySelector(selector){return this[selector]??=makeNode()},
 addEventListener(){},setAttribute(){},focus(){},
 getContext(){
  return new Proxy({fillText:(text)=>{all.push(text)}},{get:(target,key)=>target[key]||(()=>({addColorStop(){}}))});
 }
});
const hud=makeNode();
global.document={createElement:makeNode,head:{appendChild(){}},body:makeNode(),getElementById:()=>hud};
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['parliament','story','direction','worlds','epilogue'])require(assets+name+'.js');
const getNode=id=>hud.children.find(c=>c.id===id&&c.isConnected);
assert.equal(UTStory.eligible('house',1,'arcade',false),true);
assert.equal(UTStory.eligible('ship',4,'arcade',false),true);
assert.equal(UTStory.eligible('office',7,'coop',true),false);
const scene=new T.Scene();
for(let level=1;level<=13;level++){
 const kind=level<4?'house':level<7?'ship':level<10?'office':'parliament';
 const w=ArcWorld.create(kind,scene,{level,stage:level-9});
 const d=w.direction;
 const mode='coop';
 d.prepare(level,mode);
 if(level===1){
  assert.equal(w.room(w.spawn),'Soggiorno');
  for(const dx of [-.55,0,.55]){
   let p={...w.spawn,x:w.spawn.x+dx};
   const end={x:0,z:-4,y:0};
   assert(w.route(p,end).length>0,'Exit to hall must be reachable');
   for(let frame=0;frame<250&&Math.abs(p.x)>.1;frame++){
    w.update(.025,[p]);p=w.move(p,.05,0,.28);
   }
   assert(Math.abs(p.x)<.11,'Door failed to open for a spawn');
  }
  assert(scene.getObjectByName('TV 7'));
 }
 d.start({mode,level,retry:false});
 const state={total:49,kills:5,bossPhase:0};
 d.sync(state);d.tick(.2);
 if(kind==='ship'){
  for(let i=0;i<60;i++)d.tick(.025);
  const tilt=d.shipRoll();
  assert(tilt>.004&&tilt<.0085);
  d.pause();d.tick(10);assert.equal(d.shipRoll(),tilt);
  d.resume();d.tick(.03);assert.notEqual(d.shipRoll(),tilt);
  const normal=d.shipRoll();
  UTAccess.shake=.38;assert(Math.abs(d.shipRoll()-.38*normal)<1e-8);
  UTAccess.shake=0;assert.equal(d.shipRoll(),0);
  UTAccess.shake=1;
  shipMotion=false;assert.equal(d.shipRoll(),0);
  shipMotion=true;motion.matches=true;assert.equal(d.shipRoll(),0);
  motion.matches=false;
  for(let i=0;i<600;i++){
   const prev=d.shipRoll();d.tick(.1);
   assert(Math.abs(d.shipRoll())<Math.PI/360,'Less than half a degree');
   assert(Math.abs(d.shipRoll()-prev)<.00075,'Rate of roll capped');
  }
 }else assert.equal(d.shipRoll(),0);
 if(level===1){
  assert(all.includes('FINE DIRETTA'));
  for(const options of [{mode:'coop'},{mode:'arcade'},{mode:'arcade',retry:true}]){
   d.stop();d.start({...options,level});
   for(let i=0;i<60;i++)d.tick(.25);
   assert(!getNode('liveCaption')&&!getNode('liveSkip'),'No repeated broadcast after loading');
  }
  d.prepare(1,'training');assert.equal(w.room(w.spawn),'Ingresso');
 }
 if(level===10)assert(all.includes('44'),'Parliament board follows remaining quota');
 w.openSectorGate(true);d.sync({...state,bossPhase:2,exitRequired:true,bossName:'Finale'});
 for(let i=0;i<10;i++)d.tick(.2);
 if(level<=9)assert(scene.getObjectByName('Luci verso l’uscita').visible);
 w.setLowQuality(true);d.tick(.1);
 if(level===5)assert.equal(scene.getObjectByName('Documenti sul ponte').visible,false);
 d.stop();assert.equal(d.shipRoll(),0);w.dispose();assert.equal(scene.children.length,0);
}
UTEpilogue.play({coop:true});
assert(document.body.children.at(-1).isConnected);
UTEpilogue.play({score:135,record:790});
assert(!document.body.children.at(-2).isConnected);
assert(UTEpilogue.close());assert(!UTEpilogue.close());
console.log('Scenic signals and ending OK · 13 stages, 3 spawn offsets, pause, ship comfort, no double intro, retry, standalone ending and disposal');
