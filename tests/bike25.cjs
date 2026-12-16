/* node tests/bike25.cjs. Real bones, real motion controller, bounded street. */
'use strict';
const assert=require('node:assert/strict');
const {gameStore,storage,load}=require('./profile-fixture.cjs');
const g=gameStore(storage(),true);
const T=g.THREE,dt=1/60;
const sky=new T.Scene(),base=g.ArcWorld.create('empty',sky);
const player={heroId:'edo',x:0,y:0,z:0,vx:0,vz:0,vy:0,yaw:0,speed:0};
const free=(p,r)=>Math.abs(p.x)<30-r&&Math.abs(p.z)<12-r;
const world={...base,kind:'tirana',bikeSites:[{x:1.55,y:0,z:0,yaw:0,id:'start'}],canSpawnAt:free,
 move(p,dx,dz,r){const q={x:p.x+dx,y:0,z:p.z+dz};return free(q,r)?q:{x:p.x,y:0,z:p.z}}};
const combat=g.ArcCombat.create({scene:sky,world,mode:'tirana',player,level:1});
let keyboard=null,click=null;
g.addEventListener=(name,fn)=>{if(name==='keydown')keyboard=fn};
g.removeEventListener=(name,fn)=>{if(name==='keydown'&&keyboard===fn)keyboard=null};
const btn={hidden:true,disabled:false,attrs:{},querySelector:()=>({}),getAttribute(k){return this.attrs[k]},
 setAttribute(k,v){this.attrs[k]=v},addEventListener(e,fn){if(e==='click')click=fn},removeEventListener(e,fn){if(e==='click'&&fn===click)click=null}};
const hud={classList:{toggle(){},remove(){}}};
g.document={
 getElementById:k=>k==='bikeBtn'?btn:k==='hud'?hud:null,
 createElement:()=>({getContext:()=>({fillText(){},strokeRect(){},fillRect(){},putImageData(){},createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})})})};
T.TextureLoader.prototype.load=()=>new T.Texture();
load(g,['arcade-fx','enemy-rigs','reload-rig','skanderbeg','actors','bike']);
const looks=[{id:'edo',scaleY:1.07},{id:'salo',scaleY:.92},{id:'aaron',scaleY:1.06,build:0},
 {id:'skanderbeg',scaleY:1.06,sword:true},g.UTCustom.look({...g.UTCustom.defaults,build:2})];
const walk={x:0,y:1,joystickEdge:false},zero={x:0,y:0};
const probe=new T.Vector3(),position=(n)=>n.getWorldPosition(probe).clone();
for(const [index,look] of looks.entries()){
 const hero=g.ArcActors.create({sex:'Uomo',build:1,...look},false);
 hero.equip(look.sword?'sword':'pistol');
 const side=index%2?-1:1;
 Object.assign(player,{heroId:look.id,x:1.55+side*1.55,y:0,z:0,vx:0,vz:0,vy:0,yaw:0,speed:0,hp:100});
 function cruise(){
  for(let i=0;i<60;i++){
   const m=combat.movePlayer(dt,walk,0);player.vx=m.vx;player.vz=m.vz;
  }
  const v=player.vz;player.vx=player.vz=0;return v;
 }
 const footSpeed=cruise();
 const cycle=g.UTBike.create({scene:sky,world,player,hero,combat,minimal:()=>index%2===0});
 assert(!btn.hidden&&cycle.snapshot().nearby);
 const left=hero.root.getObjectByName('footL'),right=hero.root.getObjectByName('footR');
 let lifted=0;
 function step(raw=zero,yaw=0){
  const motion=combat.movePlayer(dt,cycle.input(raw,false),yaw);
  const target=cycle.advance(dt,motion.vx,motion.vz,yaw,raw)||world.move(player,motion.vx*dt,motion.vz*dt,.28);
  const vx=(target.x-player.x)/dt,vz=(target.z-player.z)/dt,speed=Math.hypot(vx,vz);
  assert(speed<12,'unexpected teleport');
  Object.assign(player,target,{vx,vz,speed});
  hero.update(dt,{...player,airborne:cycle.seated,skTier:3,slashProgress:-1,reloadProgress:-1,footHeight:()=>0});
  cycle.pose(dt,player,yaw);
  if(cycle.snapshot().state==='mount')lifted=Math.max(lifted,position(side===1?right:left).y);
  if(cycle.seated){
   hero.root.updateMatrixWorld(true);
   hero.root.traverse(n=>{if(n.isBone)assert(n.matrixWorld.elements.every(Number.isFinite),n.name)});
  }
 }
 if(index%2===0)click();else keyboard({code:'KeyE'});
 step();
 assert(cycle.busy&&!player.bikeMounted);
 for(let i=0;i<140;i++)step();
 assert.equal(cycle.snapshot().state,'ride');
 assert.equal(player.bikeMounted,true);
 assert(position(side===1?left:right).y<.12,'missing planted foot at a stop');
 assert(lifted>.63,'near leg did not clear the frame');
 const speed=cruise();
 assert(Math.abs(speed-2*footSpeed)<.00001,'speed coefficient');
 const bike=sky.getObjectByName('Biçikletë');
 const pedals=bike.children.filter(m=>m.name==='Pedale');
 let maxError=0;
 for(let i=0;i<93;i++){
  const raw={...walk,roll:true};
  step(raw);assert(!raw.roll);assert(!combat.motion.rolling);
  for(const [k,n] of [left,right].entries()){
   const p=position(pedals[k]),a=position(n);
   if(i>=13)maxError=Math.max(maxError,Math.abs(a.y-p.y-.1),Math.abs(a.z-p.z+.083));
  }
 }
 assert(cycle.snapshot().spin>0&&cycle.snapshot().phase>0);
 assert(maxError<.039,'ankle lost the pedal '+maxError);
 cycle.attack();step(walk);assert(!cycle.handsOnBars);
 for(let i=0;i<180;i++)step(walk);
 assert(player.z>10.7&&player.z<11.01,'front wheel passed a wall');
 click();
 for(let i=0;i<100;i++)step();
 assert(!cycle.seated&&!player.bikeMounted&&!btn.hidden);
 assert.equal(cycle.snapshot().state,'foot');
 assert(cycle.snapshot().nearby.z>10.7);
 click();for(let i=0;i<100;i++)step();
 assert(cycle.snapshot().riding,'dropped bike unavailable');
 cycle.dispose();assert(!click&&!keyboard&&btn.hidden&&!('bikeMounted' in player));
 assert(!sky.getObjectByName('Biciclette'));
 hero.dispose();
 console.log(look.id,'m/s',footSpeed,speed,'clearance',lifted.toFixed(3),'pedal error',maxError.toFixed(3));
}
combat.dispose();base.dispose();
// Confirm a parked bicycle can actually be reached from the city's spawn,
// using the map's own streaming radii, prop index and polygon collision checks.
const doc=g.document;
delete g.document;
load(g,['tirana-map','tirana-street','tirana']);
const city=g.UTTirana.create(sky,{quality:'minimal'});
g.document=doc;
const rider={...city.spawn,hp:100,vy:0,heroId:'edo',vx:0,vz:0,speed:0};
const hero=g.ArcActors.create({sex:'Uomo',...looks[0]},false);
hero.equip('pistol');
const controls={motion:{rolling:false},bulletCam:{active:false},slashProgress:-1,reloadProgress:-1};
const cityBike=g.UTBike.create({scene:sky,world:city,player:rider,hero,combat:controls,minimal:()=>true});
assert(cityBike.snapshot().nearby);
const parked=cityBike.snapshot().nearby;
assert(Math.hypot(parked.x-rider.x,parked.z-rider.z)<2.35);
function ride(raw,speed){
 cityBike.input(raw,false);city.update(dt,[rider]);
 const yaw=city.spawn.yaw;
 const q=cityBike.advance(dt,speed*Math.sin(yaw),speed*Math.cos(yaw),yaw,raw);
 if(q)Object.assign(rider,q);
 assert(city.canSpawnAt(rider,.28),'blocked at spawn');
 hero.update(dt,{...rider,airborne:cityBike.seated,footHeight:()=>0});
 cityBike.pose(dt,rider,yaw);
}
click();
for(let i=0;i<122;i++)ride(zero,0);
assert(cityBike.snapshot().riding,'bike at Tirana start inaccessible');
for(let i=0;i<88;i++)ride(walk,5.7);
const travel=Math.hypot(rider.x-parked.x,rider.z-parked.z);
assert(travel>1.5,'bike cannot depart');
click();
for(let i=0;i<70;i++)ride(zero,0);
assert.equal(cityBike.snapshot().state,'foot');
console.log('Spawn bike reachable in Tirana. Travelled',travel.toFixed(2),'m, dismounted and returned to foot.');
cityBike.dispose();city.dispose();hero.dispose();
