/* node tests/waves25.cjs
 * Resolve fights inside the existing, isolated profile fixture. Simulate a
 * street with narrow entrances and inaccessible lots, a circular boundary,
 * rapid travel across streaming cells and two independent co-op loadouts. */
'use strict';
const assert=require('node:assert/strict');
const {gameStore,storage,solo,pair}=require('./profile-fixture.cjs');
function sample(g,mode='tirana',opts={}){
 const scene=new g.THREE.Scene(),limits=1500;
 const kind=mode==='coop'||mode==='arcade'?'house':'tirana';
 const world={
  kind,spawn:{x:0,z:0,y:0,yaw:0},rooms:[],spawns:[],akAmmoSpawns:[],
  sectorAt:()=> 'A',footHeight:()=>0,support:()=>0,clearLine:()=>true,
  canSpawnAt:p=>Math.hypot(p.x,p.z)<limits&&Math.abs(p.x%23)<14,
  route:(a,b)=>Math.abs(a.z%11)<8?[{x:b.x,y:0,z:b.z}]:[],
  move:(a,x,z)=>({x:a.x+x,y:0,z:a.z+z})
 };
 const player={...world.spawn,heroId:'edo',...opts.player},events=[];
 const out={events,player,world,scene};
 out.game=g.ArcCombat.create({scene,world,player,mode,level:1,
  onFinish(won,s){out.result={won,s}},
  effect(type,payload){events.push({type,payload})},...opts,player});
 out.game.prepareStage();
 return out;
}
function tick(game,n=1){for(let i=0;i<n;++i)game.update(.1)}
for(const minimal of [false,true]){
 const saved=storage(),g=gameStore(saved,true,true);
 g.UTQuality={minimal,low:minimal};
 const run=sample(g),{game,player}=run;
 assert.equal(game.total,480);
 const waves=[30,50,70,90,110,130],cum=[0,30,80,150,240,350,480];
 assert.deepEqual(Array.from(g.ArcCombat.tiranaWaves),waves);
 tick(game,2);assert.equal(game.state().remaining,30);
 // First fill the whole active cap. Move instantly to a different block.
 tick(game,65);
 assert(game.state().alive>=6&&game.state().alive<=9);
 const before=game._npcs.map(e=>e.id);
 player.x=1496;player.z=0;
 tick(game,30);
 assert.deepEqual(game._npcs.map(e=>e.id),before);
 assert(game._npcs.every(e=>Math.hypot(e.p.x-player.x,e.p.z-player.z)<30));
 // Resolve all scheduled enemies. Move enough between waves that a spawn
 // algorithm mistakenly using static points cannot pass.
 const counted=new Array(6).fill(0);
 let last=0;
 for(let n=0;n<6000&&!run.result;n++){
  tick(game);
  const s=game.state(),i=s.wave-1;
  assert.equal(s.mode,'tirana');
  assert.equal(s.waves,6);
  assert(!s.bossHp&&!s.destination&&!s.exitRequired&&!s.crossing);
  assert.equal(s.waveSize,waves[i]);assert.equal(s.waveSpeed,s.wave*2);
  assert.equal(s.remaining,cum[i+1]-s.kills);
  assert.equal(s.waveKills,s.kills-cum[i]);
  assert(game._corpses.length<=(minimal?6:20));
  if(last&&s.wave!==last){
   assert.equal(s.wave,last+1);
   assert.equal(s.waveKills,0);
   player.x=90*Math.cos(i);player.z=130*Math.sin(i);player.yaw=i;
  }
  last=s.wave;
  for(const e of game._npcs)if(e.hp>0){
   assert(!e.isExtra&&!e.isBoss);
   assert.equal(e.speedFactor,(e.isRunner?1.55:1)*(1+s.wave*.02));
   assert(Math.hypot(e.p.x-player.x,e.p.z-player.z)<30);
   counted[i]++;
   game.resolveEncounter(e,0);
  }
 }
 assert.deepEqual(counted,waves);
 assert.equal(run.events.filter(e=>e.type==='spawn').length,480);
 assert.equal(run.events.filter(e=>e.type==='bossEnter').length,0);
 assert(run.result?.won);
 const s=run.result.s;
 assert.equal(s.kills,480);assert.equal(s.wave,6);assert.equal(s.remaining,0);
 assert.equal(s.earnedLek,48000000);
 game.dispose();
 const result=g.UTProfile.tiranaResult(s.score,s.kills,s.wave);
 assert(result.saved);
 assert.equal(g.UTProfile.tiranaResult(100,1,1).best,s.score);
 const restored=gameStore(saved).UTProfile;
 assert.equal(restored.read('turno.tirana').kills,480);
 assert.equal(restored.read(solo).unlocked,1);
 assert.equal(restored.read(pair).unlocked,1);
 console.log('Tirana',minimal?'minimal':'default',counted.join(' / '),'480 kills, no extras, no campaign progress');
}
{
 const saved=storage({'turno.lek':'15000000'}),g=gameStore(saved,true,true);
 const id='launcher';
 assert.equal(g.ArcCombat.order.filter(v=>v===id).length,1);
 assert.equal(g.ArcCombat.menuStore.status()[id].price,15000000);
 const {game}=sample(g,'training');
 assert(!game.state().weapons.includes(id)&&!game.equip(id));
 tick(game,601);
 assert(game.state().overdrive>14&&game.weapon===id&&!game.equip('pistol'));
 tick(game,151);assert.equal(game.weapon,'pistol');
 tick(game,449);assert.equal(game.weapon,id);
 saved.blocked=true;
 assert(!game.buy(id).ok);
 assert.equal(g.ArcEconomy.points,15000000);
 assert(!game.state().permanentLauncher&&game.state().overdrive>0);
 saved.blocked=false;assert(game.buy(id).ok);
 assert(!game.buy(id).ok&&g.ArcEconomy.points===0);
 assert.equal(game.state().overdrive,0);assert.equal(game.state().overdriveIn,0);
 assert(game.equip('pistol'));tick(game,609);assert.equal(game.weapon,'pistol');
 assert(game.equip(id));assert.equal(game.state().reserve,Infinity);
 const tip=new g.THREE.Vector3(0,1.3,0),aim=new g.THREE.Vector3(0,0,1);
 for(let i=0;i<3;i++){assert(game.fire(tip,aim));tick(game,8)}
 assert(game.state().reloading);tick(game,14);assert.equal(game.state().ammo,3);
 assert(game.setSword(true));
 tick(game,601);assert(game.state().flaming);
 assert(game.setSword(false));assert(game.equip('pistol'));
 tick(game,160);assert.equal(game.weapon,'pistol');
 game.dispose();
 const restored=gameStore(saved,true,true);
 assert(restored.ArcEconomy.owns(id));
 assert.equal(restored.ArcEconomy.gearStats(id).length,3);
 for(const mode of ['tirana','arcade','training']){
  const {game}=sample(restored,mode);
  assert(game.equip(id)&&game.state().permanentLauncher);
  game.dispose();
 }
 console.log('Permanent launcher: store, blocked save, exact charge, 60s / 15s conversion, endless reserve, swaps and restoration');
}
for(const hostOwns of [true,false]){
 const g=gameStore(storage(),true,true);
 const partner={heroId:'salo',x:1,y:0,z:0,yaw:0,launcher:!hostOwns};
 const {game}=sample(g,'coop',{partner,player:{launcher:hostOwns}});
 const owner=()=>hostOwns?game.state():game.partnerState();
 const guest=()=>hostOwns?game.partnerState():game.state();
 const equip=id=>hostOwns?game.equip(id):game.equipPartner(id);
 assert.equal(game.equip('launcher'),hostOwns);
 assert.equal(game.equipPartner('launcher'),!hostOwns);
 assert(equip('pistol'));
 tick(game,601);assert.equal(owner().weapon,'pistol');
 assert.equal(guest().weapon,'launcher');assert(guest().overdrive>0);
 assert(equip('launcher'));assert.equal(owner().overdrive,0);
 tick(game,151);assert.equal(owner().weapon,'launcher');
 assert.equal(guest().weapon,'pistol');
 assert(!guest().weapons.includes('launcher')&&owner().weapons.includes('launcher'));
 game.dispose();
}
console.log('Mixed co-op loadouts OK');
