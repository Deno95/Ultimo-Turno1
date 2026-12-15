/* node tests/demolition-floor.cjs
 * Exercise real walking, camera, projectile and blood collision against
 * reproducible partial and full structural snapshots, without a renderer. */
'use strict';
const assert=require('node:assert/strict');
global.THREE=require('../build_apk/assets/three.js');
for(const asset of ['parliament','collapse-fx','demolition','worlds'])require('../build_apk/assets/'+asset+'.js');
const create=UTDemolition.create,down={x:0,y:-1,z:0};
let grid;
// Inspect the engine's live layout, avoiding duplicated map sizes in tests.
UTDemolition.create=env=>{
 const engine=create(env);
 grid=engine.grid;
 return engine;
};
function state(w,locations){
 const frame=w.sceneFrame(),mask=frame[5].split('').map(v=>parseInt(v,16));
 const {x0,z0,dx,dz,nx,nz}=grid;
 const erase=i=>mask[i>>2]|=1<<(i%4);
 if(locations==='all'){
  for(let i=0;i<w.destructionStats().total;i++)erase(i);
 }else for(const [x,k,z] of locations){
  const u=Math.floor((x-x0)/dx),v=Math.floor((z-z0)/dz);
  erase(k*nx*nz+v*nx+u);
 }
 frame[5]=mask.map(n=>n.toString(16)).join('');
 assert(w.validScene(frame));
 const revision=w.topologyRevision,floor=w.floorRevision;
 w.applyScene(frame,{});
 assert.equal(w.topologyRevision,revision+1);
 assert(w.floorRevision>floor);
 w.applyScene(frame,{});
 assert.equal(w.topologyRevision,revision+1,'repeated packets must be idempotent');
}
function slab(w,x,y,z,intact){
 const a={x,y:y+.42,z},b={x,y:y-.39,z};
 assert.equal(w.cameraCast(a,b,.055)<1,intact,'lens at '+[x,y,z]);
 assert.equal(w.rayDistance(a,down,.81)<.81,intact,'ray at '+[x,y,z]);
 assert.equal(w.bloodDistance(a,down,.81)<.81,intact,'decal at '+[x,y,z]);
 assert.equal(w.clearLine(a,b),!intact,'visibility at '+[x,y,z]);
}
for(const kind of ['house','ship','office','parliament']){
 const w=ArcWorld.create(kind,new THREE.Scene()),H=w.storeyHeight;
 const actor={...w.spawn};
 w.prepareRoutes();
 if(kind==='ship'){
  const z=16.95;
  slab(w,.7,H,z,true);
  state(w,[[.7,1,z]]);
  assert.equal(w.upperInaccessible,false);
  assert(w.isHoleAt(1,.7,z));
  assert.equal(w.support(.7,z,H),0);
  assert.equal(w.support(-.7,z,H),H);
  assert.equal(w.footHeight(.7,z,H),0);
  assert.equal(w.bloodFloor(.7,z,H),0);
  const p=w.move({x:-.7,y:H,z},1.4,0,.28,true);
  assert(p.x>.6&&p.y===H,'movement crosses the gap before gravity begins');
  assert.equal(w.projectGround(p).y,0);
  slab(w,.7,H,z,false);slab(w,-.7,H,z,true);
  const tread=w.probe({x:0,y:2.5,z:-15},down,2.4);
  assert(tread.solid.rampStep);
  for(let i=0;i<5;i++)w.shoot(tread,'shotgun');
  for(let i=0;i<5;i++)w.update(.02,[actor]);
  assert(w.destructionStats().panels>0,'stairs should break into animated sections');
  assert(w.upperInaccessible);
  assert.equal(w.exit.y,0);
  assert.equal(w.stairs.length,0);
  assert.equal(w.support(0,-15,H*.5),0);
  assert.equal(w.cameraCast({x:0,y:2.1,z:-15},{x:0,y:.6,z:-15},.1),1);
  w.openSectorGate();
  assert.equal(w.sectorAt(w.spawn),'B');
 }else if(kind==='office'){
  const x=11.8,z=13.45;
  slab(w,x,2*H,z,true);
  state(w,[[x,2,z],[-x,1,z]]);
  assert.equal(w.support(x,z,2*H),H);
  assert.equal(w.support(-x,z,H+.18),0,'never pull a falling actor up to the nearest ceiling');
  assert.equal(w.projectGround({x:-x,y:H+.18,z}).y,0);
  slab(w,x,2*H,z,false);slab(w,x,H,z,true);
  state(w,[[x,1,z]]);
  slab(w,x,H,z,false);
  assert.equal(w.support(x,z,2*H),0);
  assert(!w.upperInaccessible);
  const rider={x:0,y:0,z:-13,hp:100};
  w.unlockLift(1);
  for(let i=0;i<36;i++)w.update(.025,[rider]);
  assert(w.lift.riding);
  state(w,[[0,1,-13]]);
  assert(w.lift.destroyed&&w.upperInaccessible);
  assert(!w.lift.riding&&!w.lift.car.visible);
  assert.equal(w.activeStage,1);
  assert.equal(w.projectGround(rider).y,0);
  w.unlockLift(2);
  assert.equal(w.activeStage,2);
  assert.equal(w.sectorAt(w.spawn),'C');
  assert.equal(w.exit.y,0);
  w.update(.1,[rider]);
  assert.equal(w.lift.deltaY,0);
 }else if(kind==='parliament'){
  const x=.7,z=-9.4,y=w.spawn.y;
  slab(w,x,y,z,true);
  state(w,[[x,0,z]]);
  assert.equal(w.support(x,z,y),0);
  assert.equal(w.support(-x,z,y),y);
  slab(w,x,y,z,false);slab(w,-x,y,z,true);
 }else{
  const roof={x:1,y:0,z:-7.2};
  assert(w.hasCeiling(roof));
  state(w,[[roof.x,1,roof.z],[0,0,w.sectorGate.z]]);
  assert(!w.hasCeiling(roof));
  assert(w.sectorGate.breached);
  assert(w.route(w.spawn,w.sectorGate.targets[0]).length,'breached gate links previously separate sectors');
 }
 state(w,'all');
 assert(w.ruins);
 assert.equal(w.exit.y,0);
 assert.equal(w.spawn.y,0);
 assert(w.route(w.spawn,w.exit).length);
 assert(w.spawnSites().length>0);
 for(const a of [...w.spawns,...w.akAmmoSpawns,...w.foodSites.flat()])assert.equal(a.y,0,'floating spawn');
 assert(w.spawnSites().some(s=>s.pads.length));
 for(const k of Array.from({length:w.storeys},(_,i)=>i)){
  for(let x=grid.x0+.25;x< -grid.x0;x+=.5)for(let z=grid.z0+.25;z< -grid.z0;z+=.5){
   if(!w.tile(k,x,z))continue;
   assert.equal(w.support(x,z,(w.storeys+1)*H),0,'no base at '+[kind,x,z]);
   assert.equal(w.bloodFloor(x,z,(w.storeys+1)*H),0,'blood dropped through base');
  }
 }
 slab(w,w.spawn.x,0,w.spawn.z,true);
 assert.equal(w.cameraCast({x:actor.x,y:2,z:actor.z},{x:actor.x,y:3*H+3,z:actor.z},.1),1);
 const drop=w.planBossDrop(w.spawn,.44,1.9);
 assert(drop&&drop.targetY===0,'no boss landing on the foundation');
 const edge={x:w.spawn.x,y:0,z:w.spawn.z};
 const stopped=w.move(edge,200,0,.28,true);
 assert(w.tile(0,stopped.x,stopped.z));
 w.dispose();
 console.log(kind,'structural snapshots, intact foundation, routes and collision OK');
}
