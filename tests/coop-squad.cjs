/* node tests/coop-squad.cjs — host and guest Three.js scenes in memory.
 * No renderer, network service, real user profile or media playback. */
'use strict';
const path=require('node:path'),assert=require('node:assert/strict');
const asset=name=>path.resolve(__dirname,'../build_apk/assets',name);
global.window=global;
global.THREE=require(asset('three.js'));
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),
  createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),
  measureText:t=>({width:String(t).length*11})},{get:(t,k)=>t[k]??(()=>{})});
global.document={createElement:()=>({getContext:()=>ctx}),getElementById:()=>({dataset:{},setAttribute(){}})};
THREE.TextureLoader.prototype.load=()=>new THREE.Texture();
const store=new Map();
global.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
for(const name of ['roster','custom-hero','profile','access','reload-rig','arcade-fx','actor-data','damage-look',
 'enemy-rigs','sword-pose','skanderbeg','actors','parliament','direction','checkpoints','coast','capital','districts','collapse-fx','demolition','worlds','loose-hand','ragdoll',
 'boss-encounters','sword-fx','sword-wave','zones','combat','coop-replica','coop-game'])require(asset(name+'.js'));
const models=[
 {id:'edo',build:1,scaleY:1.07,widthScale:1,hair:0,buzz:true,skin:1},
 {id:'skanderbeg',build:1,scaleY:1.06,widthScale:1.07,sword:true,hair:0,skin:1},
 {id:'salo',build:1,scaleY:.92,widthScale:1.02,hair:1,whiteHair:true,skin:0},
 {id:'skanderbeg',build:1,scaleY:1.06,widthScale:1.07,sword:true,hair:0,skin:1}
].map(h=>({...h,name:h.id,sex:'Uomo',shirtColor:'#b81414',goldChain:true,backEagle:true}));
// The first three repetitions can all be dropped. A periodic window still
// contains every unique row. A reconnect always sends all rows immediately.
{
 const game={level:1,total:12,_npcs:[],bolts:[],pickupFrame(){return []}};
 const holes=Array.from({length:20},(_,i)=>[i,0,'_'.repeat(480)]);
 const cells=Array.from({length:120},(_,i)=>i);
 const world={sceneFrame(){return [[],holes.slice(),cells.slice(),[],null,'fc00']}};
 const wire=(delta=true)=>UTReplica.snapshot(game,world,delta).w;
 const full=wire(false);
 for(let i=0;i<3;i++)assert.deepEqual(wire(),full);
 const panels=new Set(),tiles=new Set();
 let bytes=0;
 for(let i=0;i<10;i++){
  const w=wire();bytes+=JSON.stringify(w).length;
  assert.equal(w[5],full[5]);
  for(const a of w[1])panels.add(a[0]);
  for(const id of w[2])tiles.add(id);
 }
 assert.equal(panels.size,holes.length);assert.equal(tiles.size,cells.length);
 assert(bytes<JSON.stringify(full).length*2,'unchanged deltas too large');
 for(let i=0;i<20;i++){
  holes[i]=[i,0,'_'.repeat(700)];cells.push(i+120);
  const w=wire();
  assert(w[1].includes(holes[i])&&w[2].includes(i+120));
 }
 assert.deepEqual(wire(false),world.sceneFrame());
}
function run(level,count,ticks,variant='A',collapse=false){
 const kind=level<=3?'house':level<=6?'ship':level<=9?'office':'parliament';
 const looks=models.slice(0,count);
 const roster=looks.map(({id,sword},seat)=>({id,custom:null,skTier:sword?3:0,boosts:{damage:0,speed:seat,reload:0},saw:seat===2}));
 let packet=null,finish=null;
 const make=seat=>{
  const scene=new THREE.Scene(),world=ArcWorld.create(kind,scene,{stage:level-9}),player={...world.spawn},events=[];
  const game=UTCoopGame.create({scene,world,player,roster,looks,seat,level,variant,host:!seat,seed:123456,
   effect:(type,d)=>events.push([type,d]),onChange(){},onFinish:(won,stats)=>finish={won,stats},
   link:{sendFrame(f){packet=JSON.stringify(f);return true},sendInput(){return true}}});
  game.prepareStage(Infinity);
  return {game,player,world,scene,events};
 };
 const {game,world,player}=make(0),peers=Array.from({length:count-1},(_,i)=>make(i+1));
 const q=ArcCombat.coopQuota(level,variant,2)+(count-2)*10;
 assert.equal(game.state().total,q);
 assert.equal(game.partners.length,count-1);
 assert.equal(game.partners[0].maxHp,250);
 assert.equal(game.input([],0),false);
 const first=game.snapshot();
 assert.equal(first.entities.v,6);
 for(const sign of [-1,1]){
  const pose=first.poses[0].slice();pose[2]=155*sign;assert(UTCoopGame.poseValid(pose));
  pose[2]=250*sign;assert(!UTCoopGame.poseValid(pose));
  const controls=[0,0,0,0,0,0,0,0,0,0,1,200*sign,0];
  assert(UTCoopGame.inputValid(controls));
  controls[11]=250*sign;assert(!UTCoopGame.inputValid(controls));
 }
 const old=structuredClone(first);old.entities.v=5;
 assert(!peers[0].game.frame(old),'Obsolete scene protocol accepted');
 const badProps=structuredClone(first);
 badProps.entities.b=Array(Math.ceil(world._props.length/30)).fill(0);
 badProps.entities.b[badProps.entities.b.length-1]=1<<((world._props.length-1)%30+1);
 assert(!peers[0].game.frame(badProps),'Out-of-map prop bit accepted');
 const badMap=structuredClone(first);
 badMap.entities.w[5]='!'+badMap.entities.w[5].slice(1);
 assert(!peers[0].game.frame(badMap),'Invalid structural mask accepted');
 const incorrect=structuredClone(first);
 incorrect.poses[1][6]=251;
 assert(!peers[0].game.frame(incorrect),'Excess health was accepted');
 const wrongSeat=structuredClone(first);
 wrongSeat.entities.o=[[8*count,0,0,0]];
 assert(!peers[0].game.frame(wrongSeat),'Bad projectile ID was accepted');
 const badDelta=structuredClone(first);
 badDelta.stats[1].n=[0,1,0,2];
 assert(!peers[0].game.frame(badDelta),'Repeated HUD key was accepted');
 for(const h of peers){
  assert(h.game.frame(JSON.parse(JSON.stringify(first)),true));
  assert.equal(h.game.frame(first),false);
  assert.equal(h.game.state().team.length,count);
  assert.equal(h.game.state().total,q);
 }
 let bytes=0,frames=0,peak=0,cached=0,fronts=0,dt=1/40;
 for(let j=0;j<ticks&&!finish;j++){
  const messages=peers.map((h,k)=>[0,k===0?.12:0,k*.3,0,0,0,1,0,0,0,1,15,k===1&&level>=12&&j===0?ArcCombat.order.indexOf('m249')+1:0]);
  for(let k=0;k<peers.length;k++)assert(game.input(messages[k],k+1));
  assert.equal(game.input(messages[0],count),false);
  game.movePlayer(dt,{},0);
  world.update(dt,[player,...game.partners,...game.actors()]);
  game.hostStep(dt,0,0);
  game.update(dt);
  if(packet){
   const b=Buffer.byteLength(packet);bytes+=b;peak=Math.max(b,peak);frames++;
   const f=JSON.parse(packet);cached+=f.entities.a.filter(Number.isInteger).length;
   fronts=Math.max(fronts,f.entities.f?.length||0);
   for(const [i,h] of peers.entries()){
    if(i===2&&frames%5===0)continue; // one guest intentionally misses one in five frames
    assert(h.game.frame(JSON.parse(packet)), 'Rejected frame '+j+' seat '+(i+1));
    const s=h.game.state();assert(Math.abs(s.hp-game.partners[i].hp)<.001);
    assert.equal(s.personalKills+s.mateKills,s.kills);
    assert.equal(s.kills,game.state().kills);
   }
   packet=null;
  }
  for(const h of peers)h.game.guestStep(dt,{},0,0,{x:0,y:1,z:5});
 }
 assert(frames>2);
 const full=game.snapshot();
 if(full){
  assert(full.entities.a.every(Array.isArray));
  full.entities.o=[[8*count-1,0,0,0]];
  for(const h of peers)assert(h.game.frame(full,true));
  if(level>=12&&count>=3){assert.equal(peers[1].game.state().sawActive,true);assert.equal(peers[0].game.state().sawActive,false)}
 }
 if(!finish){
  if(collapse)demolish(game,world,player,peers);
  for(const p of [player,...game.partners])p.hp=0;
  game.update(dt);
 }
 assert(finish);
 assert.equal(finish.stats.length,count);
 assert.equal(finish.stats.reduce((n,x)=>n+x.personalKills,0),finish.stats[0].kills);
 assert(finish.stats.every(s=>s.kills===s.personalKills+s.mateKills));
 console.log({level,count,frames,meanBytes:Math.round(bytes/frames),peak,bytesPerSec:Math.round(bytes*20/frames),cached,fronts});
 for(const h of peers){h.game.dispose();h.world.dispose()}
 game.dispose();world.dispose();
}
function demolish(game,world,player,peers){
 const dt=.05,team=[player,...game.partners],top=(world.storeys-1)*world.storeyHeight;
 game.reset();
 // Simulate a guest standing on an upper storey when its support is lost.
 if(top){
  const c=world._floorCells.find(c=>c.k===world.storeys-1&&!c.broken);
  assert(c);Object.assign(game.partner,{x:(c.x1+c.x2)*.5,z:(c.z1+c.z2)*.5,y:top,vy:0});
 }
 const startMask=world.sceneFrame()[5];
 let peak=0,fell=false;
 function sync(full){
  const frame=game.snapshot(!full);
  if(full)frame.entities.x=1; // Reveal the mission exit after the final collapse.
  const text=JSON.stringify(['frame',2147483647,frame]);
  peak=Math.max(peak,Buffer.byteLength(text));
  assert(peak<128*1024,'Frame exceeds LAN and relay limit');
  for(const [i,peer] of peers.entries()){
   if(i&&!full)continue; // Recover from a single snapshot after missing the entire event.
   assert(peer.game.frame(JSON.parse(text)[2],full),world.kind+' rejected structural frame');
   peer.game.guestStep(dt,{},0,0,{x:0,y:1,z:5});
  }
 }
 const tick=()=>{
  // Keep the squad alive while exercising enemy gravity, loot and the HUD.
  for(const p of team)p.hp=p.maxHp;
  world.update(dt,[...team,...game.actors()]);game.hostStep(dt,0,0);
  game.simulation.update(dt);
  // A stalled connection does not freeze the guest's rendering clock.
  // Allow any debris already in flight to finish before the new snapshot.
  for(const g of peers.slice(1))g.game.guestStep(dt,{},0,0,{x:0,y:1,z:5});
  if(game.partner.vy<0)fell=true;
 };
 // Hits unrelated to a collapse must still replicate, including the last
 // glass pane and props on either side of each packed word boundary.
 const glass=world._props.filter(p=>p.kind==='glass').at(-1);
 for(const p of world._props)if(p===glass||p.id===world._props.length||p.id%30<2)world.breakProp(p.id);
 sync(false);
 assert.deepEqual(peers[0].world._props.map(p=>p.destroyed),world._props.map(p=>p.destroyed));
 // Stress the dense combination of holes, broken furnishings and structural loss.
 for(let sweep=0;sweep<3;sweep++){
  for(let x=32;x>=-32;x-=4){
   for(let z=-32;z<=32;z+=4)world.blast(new THREE.Vector3(x,1,z),3);
   tick();if(x%16===0)sync(false);
  }
 }
 for(let i=0;i<100;i++){tick();if(i%10===0)sync(false)}
 assert(world.destructionActive&&world.ruins,world.kind+' not fully flattened');
 assert.notEqual(world.sceneFrame()[5],startMask);
 assert(world._props.some(p=>p.destroyed));
 if(top){assert(fell,world.kind+' guest remained suspended');assert.equal(game.partner.y,0)}
 sync(true);
 for(const [i,peer] of peers.entries()){
  assert(peer.world.ruins,world.kind+' guest still has standing structures');
  if(i){
   const restored=peer.world.destructionStats();
   assert(restored.rubble>0&&restored.panels===0,'Resync replayed the collapse or omitted debris');
  }
  assert.equal(peer.world.sceneFrame()[5],world.sceneFrame()[5]);
  assert.deepEqual(peer.world._props.map(p=>p.destroyed),world._props.map(p=>p.destroyed));
  assert.equal(peer.world.exit.y,world.exit.y);
  const marker=peer.scene.getObjectByName('Uscita · ospite');
  assert(marker.visible&&Math.abs(marker.position.y-world.exit.y-.055)<1e-5);
  assert.equal(peer.world.lift?.destroyed,world.lift?.destroyed);
  assert(Math.abs(peer.player.y-team[peer.game.seat].y)<.001);
 }
 console.log({collapsed:world.kind,peakBytes:peak});
}
// node tests/coop-squad.cjs --macro [firstWorld]
 // Travel across the same damaged environment, preserving all guest seats.
function districts(first,count){
 const kind=UTChapters.get(first).kind,looks=models.slice(0,count);
 const roster=looks.map(({id,sword},seat)=>({id,custom:null,skTier:sword?3:0,
  boosts:{damage:0,speed:seat,reload:0},saw:seat===2}));
 const people=looks.map((_,seat)=>{
  const scene=new THREE.Scene();
  const world=ArcWorld.create(kind,scene,{macro:true,level:first,stage:4});
  return {scene,seat,world,player:{...world.spawn},game:null};
 });
 const [host,...others]=people;
 let peak=0,steps=0,prior;
 for(let level=first;level<=13&&UTChapters.get(level).kind===kind;level++){
  const label=kind+' × '+count+' cp '+level;
  for(const p of people){
   if(p.game){
    p.game.dispose();const point={...p.world.exit},mask=p.world.sceneFrame()[5];
    p.world.resumeCheckpoint(level);
    assert.equal(p.world.sceneFrame()[5],mask,label+' restored map');
    assert(Math.hypot(point.x-p.world.spawn.x,point.z-p.world.spawn.z)<.1,label+' spawn mismatch');
   }
   assert.equal(p.world.checkpoint.level,level);
   p.game=UTCoopGame.create({...p,roster,looks,host:!p.seat,level,seed:123456,effect(){},onChange(){},
    onFinish(){},link:{sendFrame(){return true},sendInput(v){return host.game.input(v,p.seat)}}});
   assert(p.game.prepareStage(Infinity));
   if(prior&&p.seat)assert(!p.game.frame(prior,true),label+' accepted previous checkpoint packet');
  }
  const {world,game,player}=host,dt=.05;
  for(let n=0;n<40;n++){
   if(n===4){
    const ammo=game.simulation.hazards;
    ammo.flame({x:2,y:player.y,z:player.z});
    world.blast({x:player.x+5,y:player.y+1,z:player.z},1.7);
   }
   for(const p of others)p.game.guestStep(dt,{fire:n%5===0},p.player.yaw,0,
    {x:0,y:p.player.y+1.6,z:p.player.z+Math.cos(p.player.yaw)*44});
   for(const a of [player,...game.partners])a.hp=a.maxHp;
   game.movePlayer(dt,{},player.yaw);
   world.update(dt,[player,...game.partners,...game.actors()]);game.hostStep(dt,player.yaw,0);
   game.simulation.update(dt);
   const full=n===0||n===39;
   const packet=game.snapshot(!full);
   if(full){
    const bad=structuredClone(packet);
    bad.poses[0][2]=10000;assert(!others[0].game.frame(bad,true),label+' unbounded position');
    for(const stats of packet.stats)stats.d=[world.exit.x,world.exit.y,world.exit.z];
   }
   const text=JSON.stringify(packet);
   peak=Math.max(peak,Buffer.byteLength(text));
   assert(peak<131072);
   for(const p of others){
    if(!full&&p.seat>1)continue;
    assert(p.game.frame(JSON.parse(text),full),label+' packet '+n);
   }
   prior=packet;
  }
  for(const p of others){
   assert.equal(p.game.state().level,level);
   assert.equal(p.world.sceneFrame()[5],world.sceneFrame()[5],label+' geometry mismatch');
   assert.deepEqual(p.world._props.map(a=>a.destroyed),world._props.map(a=>a.destroyed));
   assert.equal(p.game.state().destination.z,world.exit.z);
  }
  steps++;
 }
 for(const p of people){p.game.dispose();p.world.dispose()}
 console.log({kind,count,steps,peak});
}
if(process.argv[2]==='--macro'){
 for(const [first,count] of [[1,2],[4,3],[7,4],[10,4]])if(!process.argv[3]||+process.argv[3]===first)districts(first,count);
}else if(process.argv.length>2)run(...process.argv.slice(2).map((v,i)=>i===3?v:Number(v)));
else for(const a of [[1,2,35,'A',true],[4,2,35,'A',true],[7,3,40,'A',true],[13,4,125,'A',true],[13,4,60,'B']])run(...a);
