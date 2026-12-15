const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const asset=name=>path.resolve('build_apk/assets/'+name+'.js');
global.THREE=require(asset('three'));global.window=global;
const T=THREE;
const doc={createElement:()=>({getContext:()=>({fillText(){},strokeRect(){},fillRect(){},putImageData(){},createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})})})};
T.TextureLoader.prototype.load=()=>new T.Texture();
let tier=0;
global.UTProfile={read:(key,d)=>key==='turno.ledger'?{points:0,owned:[],gear:{},upgrades:[]}:d,write:()=>true,skTier:()=>tier};
global.UTQuality={low:true};
for(const name of ['actor-data','roster','sword-pose','skanderbeg','enemy-rigs','actors','boss-encounters','sword-fx','sword-wave','zones','worlds'])require(asset(name));
const game=fs.readFileSync(asset('combat'),'utf8').replace('return {prepareStage,skipOpening','return {probe:{host,inventories,startSlash,stepSlash,stepWave,damage,enemyRecord,animate,prepareBoss,setKills:n=>kills=n,burn:t=>overdrive=t,mark:e=>npcs.push(e)},prepareStage,skipOpening');
vm.runInThisContext(game,{filename:'combat.js'});
const mk=(t,coop=false)=>{
 tier=t;
 const scene=new T.Scene(),ev=[];
 delete global.document;
 const world=ArcWorld.create(coop?'house':'empty',scene);
 global.document=doc;
 const player={...world.spawn,yaw:0,heroId:'skanderbeg',skTier:t};
 const peers=coop?Array.from({length:3},()=>({...player})):undefined;
 if(!coop)Object.assign(player,{x:0,y:0,z:0});
 const g=ArcCombat.create({scene,world,player,partners:peers,partner:peers?.[0],level:2,mode:coop?'coop':'arcade',effect:(s,d)=>ev.push({s,d})});
 const h=g.probe;
 function spawn(z=1,x=0,boss=false){
  const model=ArcActors.create(ARCADE_BODIES.zombies[0],true);
  const e=h.enemyRecord(model,0,{x:player.x+x,y:0,z:player.z+z},[],boss?20000:105,ev.length+g._npcs.length+1);
  if(boss)Object.assign(e,{isBoss:true,phase:2});
  h.mark(e);scene.add(e.model.root);h.animate(e,0,0,0,0);
  model.root.updateMatrixWorld(true);
  return e;
 }
 function step(dt=1/60){
  for(const gear of h.inventories)if(gear.slashProgress>=0)h.stepSlash(gear,dt);
  for(const w of g.waves)if(w.active)h.stepWave(w,dt);
 }
 function fire(i=0,slot=0){
  const gear=h.inventories[slot];gear.slash=(i+3)%4;
  assert(h.startSlash(gear,new T.Vector3(0,0,1)));
 }
 function close(){g.dispose();world.dispose()}
 return {g,h,ev,scene,world,player,spawn,step,fire,close};
};
for(let t=0;t<=3;t++){
 const {g,h,ev,fire,spawn,step,close}=mk(t);
 const e=spawn(1,0,true);
 for(let index=0;index<4;index++){
  let old=e.hp;fire(index);
  for(let i=0;i<32;i++)step();
  const waves=g.waves.filter(w=>w.active);
  console.log({t,index,waves:waves.map(w=>w.slot),boss:old-e.hp});
  assert.equal(waves.length,t===3||index===3?(t?2:1):0);
  assert.equal(old-e.hp,122*(t>=2?1.5:1)*(t?2:1)*(index===3?3:1));
  for(let i=0;i<60;i++)step();
 }
 close();
}
for(const z of [1,5]){
 const {g,h,ev,scene,world,fire,spawn,step,close}=mk(3);
 h.setKills(9); const e=spawn(z);const e2=spawn(z,0);
 fire();for(let i=0;i<42&&!g.bulletCam.active;i++)step();
 const c=g.bulletCam; assert(c.active&&c.sword);assert.equal(c.wave,z>2);
 assert(e.pendingImpact||e2.pendingImpact);
 const camera=new T.PerspectiveCamera(),hero=ArcActors.create({id:'skanderbeg',build:1,sword:true,hair:0},false,1,{preview:true});
 scene.add(hero.root);
 const shoulderPos=new T.Vector3(1,1,-1),shoulderRot=new T.Quaternion(),cineSide=new T.Vector3(1,0,0),gameplayCam={};
 for(let i=0;i<100&&c.active;i++){
  g.advanceBulletCam(1/60,()=>{});
  if(c.active){
   UTWaveFX.followCut({c,camera,world,hero,shoulderPos,shoulderRot,cineSide,gameplayCam});
   assert(camera.position.toArray().every(Number.isFinite));
   assert(hero.root.visible);
  }
 }
 assert(!c.active);
 assert.equal(e.hp+e2.hp,0);
 const hits=ev.filter(x=>x.s==='swordHit');
 assert.equal(hits.length,2);
 assert(hits.every(x=>x.d.split));
 assert.equal(ev.filter(x=>x.s==='bulletCamStart').length,1);
 assert.equal(ev.filter(x=>x.s==='bulletCamEnd').length,1);
 assert.equal(ev.filter(x=>x.s==='kill').length,2);
 assert.equal(ev.filter(x=>x.s==='kill'&&x.d.cinematic).length,1);
 console.log('10th kill:',z,'m, two simultaneous clean cuts, camera restored');
 hero.dispose();close();
}
{
 const {g,h,ev,scene,world,fire,spawn,step,close}=mk(3);
 const e=spawn(1,0,true);
 h.burn(10);
 const path=world.wavePath;
 world.wavePath=(a,b)=>Math.min(path(a,b),b.z>7?(7-a.z)/(b.z-a.z):1);
 fire();for(let i=0;i<54;i++)step();
 assert.equal(20000-e.hp,732);
 const patch=g.hazardFrame()[1];
 console.log('Fire patches',patch);
 assert(patch.some(x=>x.length===5&&x[2]>6.8));assert(patch.every(x=>x[2]<7));
 const replica=UTHazards.create({world,scene,replica:true});
 assert(replica.apply(g.hazardFrame()));
 assert.deepEqual(replica.state(),g.hazardFrame());
 assert(!replica.apply([0,[[0,0,0,1,7]],[],[]]));
 replica.dispose();
 const another=spawn(4);another.hp=350;
 g.hazards.update(.3);assert(another.hp<350);another.p.x=6;
 g.hazards.update(1.5);assert.equal(another.hp,0);
 console.log('Ignition, delayed fire death, replica validation and ×2 burning damage passed.');
 close();
}
{
 const {g,h,world,ev,fire,spawn,step,close}=mk(3,true);
 for(const gear of h.inventories)Object.assign(gear.owner,{x:0,z:0});
 world.wavePath=()=>1;
 for(let i=0;i<4;i++)fire(0,i);
 for(let i=0;i<38;i++)step();
 for(let i=0;i<4;i++)fire(1,i);
 for(let i=0;i<20;i++)step();
 assert.equal(g.waves.filter(w=>w.active).length,16);
 assert.equal(ev.filter(x=>x.s==='swordWave').length,8);
 console.log('4 owners, 16 simultaneous fronts across two overlapping casts OK.');
 close();
}
