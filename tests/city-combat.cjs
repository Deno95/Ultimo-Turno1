/* node tests/city-combat.cjs [minimal|low|medium|high]
 * Run the actual map, procedural street batches, collisions, route planner,
 * reward logic and wave manager without rendering. Resolve damage in the VM
 * fixture so player skill and aim do not affect progression or timing. */
'use strict';
const assert=require('node:assert/strict');
const {gameStore,storage,load,pair,solo}=require('./profile-fixture.cjs');
const quality=process.argv[2]||'minimal';
const minimal=quality==='minimal';
const profile=storage(),g=gameStore(profile,true,true);
g.UTQuality={minimal,low:minimal||quality==='low',profile:quality};
load(g,['bike','tirana-map']);
if(require('node:fs').existsSync(require('node:path').resolve(__dirname,'../build_apk/assets/tirana-landmarks.js')))load(g,['tirana-landmarks']);
load(g,['tirana-street','tirana']);
const scene=new g.THREE.Scene();
const world=g.UTTirana.create(scene,{quality});
world.setSky();
world.setLowQuality(g.UTQuality.low,quality);
world.prepareRoutes();
const player={...world.spawn,yaw:world.spawn.yaw||0,heroId:'edo',vx:0,vz:0,vy:0};
const length=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
assert(world.canSpawnAt(player));
const totals=[30,50,70,90,110,130],spawns=totals.map(()=>0);
const born=new Map(),cells=new Set(),names=new Set();
let game,frame=0,result,travel=0,route=[],stalled=0,maxLive=0,maxDistance=0,heading=player.yaw;
const dt=.1;
game=g.ArcCombat.create({scene,world,player,mode:'tirana',level:1,ambushSeed:73,
 effect(type,o){
  if(type==='bossEnter')assert.fail('Campaign boss entered Tirana');
  if(type!=='spawn')return;
  const i=game.state().wave-1;
  spawns[i]++;
  assert(world.canSpawnAt(o.at),'Spawn inside an obstruction');
  const r=length(player,o.at);
  assert(r>=3&&r<26,'Spawn too near or outside local tiles');
 },
 onFinish(won,s){result={won,s}}
});
game.prepareStage();
function nextRoute(){
 // Move to a new visible pavement or road, respecting collisions. Prefer
 // unexplored blocks and onward travel over a return to the last corner.
 const aims=[];
 for(const a of world.spawns){
  const d=length(player,a);
  if(d<6||d>39||!world.canSpawnAt(a,.45))continue;
  const direction=((a.x-player.x)*Math.sin(heading)+(a.z-player.z)*Math.cos(heading))/d;
  const rank=d+12*direction+(cells.has(cell(a))?0:15);
  aims.push({a,rank});
 }
 for(const {a} of aims.sort((x,y)=>y.rank-x.rank)){
  const path=world.route(player,a,.31);
  if(path.length){
   heading=Math.atan2(a.x-player.x,a.z-player.z);
   return path;
  }
 }
 return [];
}
function cell(p){return Math.floor(p.x/32)+'/'+Math.floor(p.z/32)}
for(frame=0;frame<5800&&!result;frame++){
 cells.add(cell(player));
 if(frame%20===0)names.add(world.room(player));
 while(route.length&&length(player,route[0])<.52)route.shift();
 if(route.length===0&&frame%5===0)route=nextRoute();
 const next=route[0];
 if(next)player.yaw=Math.atan2(next.x-player.x,next.z-player.z);
 // Simulate alternating ordinary movement and doubled travel for long runs.
 player.bikeMounted=frame%600>300;
 const v=game.movePlayer(dt,{x:0,y:next ? .87 : 0},player.yaw);
 world.update(dt,[player,...game.actors()]);
 const p=world.move(player,v.vx*dt,v.vz*dt,.28,true);
 player.vx=(p.x-player.x)/dt;
 player.vz=(p.z-player.z)/dt;
 const d=length(p,player);
 if(next&&d<.04){
  if(++stalled>8){heading+=1.75;stalled=0;route=[]}
 }else stalled=0;
 travel+=d;
 maxDistance=Math.max(maxDistance,length(world.spawn,p));
 Object.assign(player,p);
 assert(Number.isFinite(travel)&&Math.hypot(player.x,player.z)<=1500.001);
 game.update(dt);
 const s=game.state();
 assert(s.wave>=1&&s.wave<=6&&s.waveSpeed===s.wave*2);
 assert.equal(s.remaining+s.waveKills,totals[s.wave-1]);
 maxLive=Math.max(maxLive,s.alive);
 assert(s.alive<=9&&!s.bossHp&&!s.exitRequired);
 for(const e of game._npcs)if(e.hp>0){
  if(!born.has(e.id))born.set(e.id,frame);
  assert(Number.isFinite(e.p.x+e.p.y+e.p.z));
  assert.equal(e.speedFactor,(e.isRunner?1.55:1)*(1+s.wave*.02));
  // Leave them on screen so navigation and animation updates run repeatedly.
  if(frame-born.get(e.id)>=18)game.resolveEncounter(e,0);
 }
}
assert(result?.won,JSON.stringify({quality,frame,wave:game.state().wave,kills:game.state().kills,travel,spawns}));
assert.deepEqual(spawns,totals);
assert.equal(result.s.kills,480);assert.equal(result.s.earnedLek,48000000);
assert.equal(born.size,480);
assert(travel>140&&maxDistance>65&&cells.size>=5,'The test did not cover enough streets');
assert(g.UTProfile.tiranaResult(result.s.score,result.s.kills,result.s.wave).saved);
const restored=gameStore(profile).UTProfile;
assert.equal(restored.read('turno.tirana').kills,480);
assert.equal(restored.read(solo).unlocked,1);
assert.equal(restored.read(pair).unlocked,1);
console.log('Real Tirana simulation passed',{quality,travel:Math.round(travel),maxDistance:Math.round(maxDistance),cells:cells.size,streets:names.size,maxLive,spawns});
game.dispose();
world.dispose();
