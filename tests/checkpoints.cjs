/* node tests/checkpoints.cjs
 * Battles are resolved in a private VM, with the original placement, quotas,
 * actors, doors, exits, pickups, rewards, loading and profile data. */
'use strict';
const assert=require('node:assert/strict');
const {gameStore,storage,load,solo,pair}=require('./profile-fixture.cjs');
const saves=storage(),g=gameStore(saves,true,true);
load(g,['direction','checkpoints','coast','capital','districts','collapse-fx','demolition']);
assert.equal(g.UTChapters.all.length,13);
let active=null,scene=null,world=null,previousExit,previousDamage;
for(const c of g.UTChapters.all){
 const {level,kind}=c;
 if(kind!==active){
  world?.dispose();scene=new g.THREE.Scene();
  world=g.ArcWorld.create(kind,scene,{macro:true,level});
  world.prepareRoutes();active=kind;
  assert.equal(world.checkpoint.level,level);
  assert(!world.resumeCheckpoint(level===1?4:1));
  assert.equal(world.districts.banks.length,2);
  for(const [i,pads] of world.districts.banks.entries()){
   assert(pads.length>=9);
   assert(pads.every(p=>world.canSpawnAt(p)),kind+' has blocked anchors');
   assert(pads.every(p=>world.route(pads[0],p).length),kind+' disconnected area '+i);
  }
  // Real movement along a continuous route spanning both new districts.
  const path=g.UTChapters.district(kind);
  let p={x:0,z:path.Z(.75),y:0};
  for(let n=0;n<410;n++)p=world.move(p,0,.25*path.dir,.32);
  assert(Math.abs(path.T(p.z)-103.25)<.01,'path blocked in '+kind);
 }else{
  assert(world.resumeCheckpoint(level));
  assert.equal(world.sceneFrame()[5],previousDamage);
  assert.equal(world.spawn.z,previousExit.z);
  assert.equal(world.spawn.x,previousExit.x);
 }
 world.direction.prepare(level,'arcade');
 if(previousExit&&c.part>1){
  assert.equal(world.spawn.z,previousExit.z,'intro reset the longitudinal position');
  assert.equal(world.spawn.x,previousExit.x,'intro reset the lateral position');
 }
 const player={...world.spawn,vy:0,heroId:'edo'},events=[];
 let result,entered=0,area=0;
 const game=g.ArcCombat.create({scene,world,player,mode:'arcade',level,variant:'A',ambushSeed:18,
  onFinish(won,s){result={won,s}},effect(type){if(type==='bossEnter')entered++;events.push(type)}});
 game.prepareStage();
 assert(world.canSpawnAt(player));
 if(world.checkpoint.extension){
  assert(world.route(player,world.exit).length);
  assert(Math.abs(player.z-world.exit.z)>43);
 }
 let exit=false;
 for(let i=0;i<2600&&!result;i++){
  world.update(.1,[player]);game.update(.1);
  const s=game.state();
  if(s.exitRequired){
   assert.equal(s.destination,world.exit);
   assert.equal(s.objective,c.objective);
   Object.assign(player,world.exit);exit=true;
  }else if(!world.checkpoint.extension){
   if(!area&&world.sectorGate.open&&(kind==='house'||kind==='ship')){
    const next=world.spawns.find(p=>world.sectorAt(p)==='B'&&world.canSpawnAt(p));
    assert(next);Object.assign(player,next);area++;
   }
   const l=world.lift;
   if(l?.phase==='open'&&!l.riding){
    if(l.floor<l.top)Object.assign(player,l.stops[l.floor].entry);
    else if(l.floor>0)Object.assign(player,l.stops[l.floor].call);
   }
  }else if(i%5===0){
   // Move at walking speed through the new spaces as the battle unfolds.
   const delta=world.exit.z-player.z;
   if(Math.abs(delta)>6)Object.assign(player,world.move(player,0,Math.sign(delta)*1.25));
  }
  for(const e of game._npcs)if(e.hp>0&&!e.falling)game.resolveEncounter(e,0);
 }
 assert(result?.won&&exit,JSON.stringify([level,game.state().kills,game.state().sector,entered,exit]));
 assert.equal(entered,c.duel?2:1);
 assert.equal(result.s.kills,g.ArcCombat.quota(level,'A'));
 const save=g.UTProfile.complete(level,result.s.score);
 assert.equal(save.unlocked,Math.min(13,level+1));
 const restore=gameStore(saves).UTProfile;
 assert.equal(restore.read(solo).unlocked,save.unlocked);
 assert.equal(restore.read(pair).unlocked,1);
 if(!c.final){
  world.blast({x:player.x+6,y:1,z:player.z},1.6);
  for(let i=0;i<40;i++)world.update(.05,[player]);
 }
 previousDamage=world.sceneFrame()[5];previousExit={...world.exit};game.dispose();
 console.log('OK',level,c.title,'kills',result.s.kills,'unlocked',save.unlocked);
}
assert(g.UTProfile.read(solo).completed);
world.dispose();
