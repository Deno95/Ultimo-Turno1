/* node tests/coop-soak.cjs [level] [seats] [simulated seconds]
 * Exercise real host and guest scenes with serialized gameplay packets at
 * 20 Hz. The wire is simulated. No live server, renderer, or saved account. */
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
 {id:'salo',build:1,scaleY:.92,widthScale:1.02,hair:1,whiteHair:true,skin:0},
 {id:'skanderbeg',build:1,scaleY:1.06,widthScale:1.07,sword:true,hair:0,skin:1},
 {id:'skanderbeg',build:1,scaleY:1.06,widthScale:1.07,sword:true,hair:0,skin:1}
].map(h=>({...h,name:h.id,sex:'Uomo',shirtColor:'#b81414',goldChain:true,backEagle:true}));
const level=Number(process.argv[2]||1),seats=Number(process.argv[3]||2),seconds=Number(process.argv[4]||150);
assert(Number.isInteger(level)&&level>=1&&level<=13);
assert(Number.isInteger(seats)&&seats>=2&&seats<=4);
assert(Number.isInteger(seconds)&&seconds>=140);
const dt=.05,looks=models.slice(0,seats),kind=UTChapters.get(level).kind;
const roster=looks.map(({id,sword},seat)=>({id,custom:null,skTier:sword?3:0,
 boosts:{damage:0,speed:seat,reload:0},saw:false}));
let peak=0,frames=0,received=0,inputCount=0,skipped=0,elapsed=0;
const team=looks.map((_,seat)=>{
 const scene=new THREE.Scene(),world=ArcWorld.create(kind,scene,{macro:true,level,stage:4});
 return {scene,world,seat,player:{...world.spawn},game:null};
});
const [host,...guests]=team;
const tag=(p)=>kind+' · seat '+p.seat+' · '+elapsed+' s';
function forward(packet,full=false){
 const text=JSON.stringify(['frame',++frames,packet,1]);
 peak=Math.max(peak,Buffer.byteLength(text));
 assert(peak<131072,'packet over the relay limit');
 for(const p of guests){
  // Drop individual stale samples. In groups other guests still see every update.
  if(!full&&p===guests.at(-1)&&frames%5===0){skipped++;continue}
  assert(p.game.frame(JSON.parse(text)[2],full),tag(p)+' frame rejected');
  const self=p.game.state(),source=host.game.partners[p.seat-1];
  assert(Math.abs(self.hp-source.hp)<.001,tag(p)+' health');
  assert.equal(self.kills,host.game.state().kills,tag(p)+' kills');
  received++;
 }
 return true;
}
for(const p of team){
 const link={
  sendFrame:forward,
  sendInput(data){
   inputCount++;
   assert(host.game.input(JSON.parse(JSON.stringify(data)),p.seat),tag(p)+' input rejected');
   return true;
  }
 };
 p.game=UTCoopGame.create({...p,roster,looks,host:p===host,level,variant:'A',seed:123456,
  effect(){},onChange(){},onFinish(){assert.fail('premature end')},link});
 assert(p.game.prepareStage(Infinity));
}
const {game,world,player}=host;
const origin=new THREE.Vector3(),forwardAxis=new THREE.Vector3(0,-.08,1).normalize();
// Begin with a cold guest cache. Drop all three full copies of the initial
// ragdolls, then deliver only the regular staggered deltas for one second.
// An ID by itself must be harmless and every skipped pose must be re-sent.
const absent=new Set();
for(let i=0;i<3;i++)game.snapshot(true);
for(let i=0;i<20;i++){
 const packet=game.snapshot(true);
 for(const row of packet.entities.a){
  if(Number.isInteger(row)){if(!i)absent.add(row)}
  else absent.delete(row[0]);
 }
 if(level===1&&!i)assert(absent.size>0,'missing cold-cache probe');
 for(const p of guests)assert(p.game.frame(JSON.parse(JSON.stringify(packet))),tag(p)+' cold cache');
}
assert.equal(absent.size,0,'ragdoll refresh missing');
forward(game.snapshot(),true);
let powers=0,active=false;
for(let tick=0;tick<seconds/dt;tick++){
 elapsed=tick*dt;
 // Keep the team alive and away from the exit so that a single match spans
 // several overdrive transitions even on maps with few enemies.
 for(const p of [player,...game.partners])p.hp=p.maxHp;
 for(const p of guests){
  const yaw=Math.sin(tick*.025+p.seat*.4)*3.1;
  p.game.guestStep(dt,{x:0,y:p.seat===1?.12:0,fire:true},yaw,0,
   {x:p.player.x+Math.sin(yaw)*10,y:p.player.y+1.4,z:p.player.z+Math.cos(yaw)*10});
 }
 game.movePlayer(dt,{},0);
 world.update(dt,[player,...game.partners,...game.actors()]);
 game.hostStep(dt,0,0);
 if(game.canFire())game.fire(origin.set(player.x,player.y+1.4,player.z),forwardAxis);
 game.update(dt);
 const current=game.state().overdrive>0;
 if(current&&!active)powers++;
 active=current;
 // Same reset and full scene used by the online recovery barrier. The link's
 // socket/timeout handling is exercised separately in relay/test_online.cjs.
 if(tick===65/dt||tick===115/dt){
  for(const p of team)p.game.reset();
  forward(game.snapshot(),true);
 }
}
forward(game.snapshot(),true);
assert(powers>=2&&frames>seconds*10&&inputCount>seconds*10);
assert(skipped>0&&received+skipped===frames*guests.length);
for(const p of team){p.game.dispose();p.world.dispose()}
console.log({level,seats,seconds,frames,peak,received,skipped,inputCount,powers});
