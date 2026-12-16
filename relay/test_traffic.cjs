/* node relay/test_traffic.cjs [level=7] [seats=2] [simulated seconds=15]
 * Real in-memory host and guest. Set UT_REFERENCE_REPLICA to the 2.6.1
 * coop-replica.js for a side-by-side wire comparison on identical frames. */
'use strict';
const path=require('node:path'),assert=require('node:assert/strict');
const asset=name=>path.resolve(__dirname,'../build_apk/assets',name);
// Both codecs sample the same host object. Keep incidental scene randoms deterministic too.
let rng=0x40b6d2;
Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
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
const level=Number(process.argv[2]||7),seats=Number(process.argv[3]||2),seconds=Number(process.argv[4]||15);
assert(Number.isInteger(level)&&level>=1&&level<=13);
assert(Number.isInteger(seats)&&seats>=2&&seats<=4);
assert(Number.isInteger(seconds)&&seconds>=5);
const dt=.05,looks=models.slice(0,seats),kind=UTChapters.get(level).kind;
const roster=looks.map(({id,sword},seat)=>({id,custom:null,skTier:sword?3:0,
 boosts:{damage:0,speed:seat,reload:0},saw:false}));
let reference=null,expected=null;
if(process.env.UT_REFERENCE_REPLICA){
 const current=global.UTReplica;
 require(path.resolve(process.env.UT_REFERENCE_REPLICA));
 reference=global.UTReplica;
 assert.notEqual(current,reference);
 global.UTReplica={...current,
  capture(...a){reference.capture(...a);current.capture(...a)},
  snapshot(...a){expected=reference.snapshot(...a);return current.snapshot(...a)}
 };
}
// Build an independent, ordinary v6 packet for exact byte accounting.
function original(packet,source){
 const copy=structuredClone(packet);
 copy.entities.w[5]=source;
 for(const a of copy.entities.a)if(Array.isArray(a)&&a[2]===null){
  assert.equal(a.length,11);
  a[2]=a[0];a.push(0,0,0,-1,0,0,0);
 }
 if(reference)assert.equal(JSON.stringify(copy.entities),JSON.stringify(expected));
 return copy;
}
let host,guest,frames=0,before=0,after=0,skips=0;
function send(packet,full=false){
 const mask=host.world.sceneFrame()[5];
 const plain=original(packet,mask);
 if(full)assert.equal(JSON.stringify(packet),JSON.stringify(plain));
 const bytes=p=>Buffer.byteLength(JSON.stringify(['frame',frames,p,1]));
 before+=bytes(plain);after+=bytes(packet);frames++;
 assert(bytes(plain)>=bytes(packet));
 if(!full&&frames%5===0){skips++;return true}
 const received=JSON.parse(JSON.stringify(packet));
 assert(guest.game.frame(received,full),'invalid frame '+frames);
 assert.equal(guest.world.sceneFrame()[5],mask,'lost structure changes');
 assert.equal(guest.game.state().kills,host.game.state().kills);
 return true;
}
function make(seat){
 const scene=new THREE.Scene(),world=ArcWorld.create(kind,scene,{macro:true,level,stage:4});
 const player={...world.spawn};
 const game=UTCoopGame.create({scene,world,player,roster,looks,seat,level,variant:'A',seed:123456,
  host:!seat,effect(){},onChange(){},onFinish(){assert.fail('premature end')},
  link:{sendFrame:send,sendInput:p=>host.game.input(p,1)}});
 assert(game.prepareStage(Infinity));
 return {game,world,player};
}
host=make(0);guest=make(1);
const {game,player,world}=host;
const first=game.snapshot(true);
assert.equal(first.entities.w[5][0],'~');
const n=world.sceneFrame()[5].length;
for(const bad of ['~z99999.','~z'+(n-1)+'.','~z'+(n+1)+'.','~z0.','~z000.','~z'+(n-1)+'.G','~z-1.','~x5.z'+n+'.']){
 const data=structuredClone(first);data.entities.w[5]=bad;
 assert.equal(guest.game.frame(data),false,'accepted invalid span '+bad);
}
for(const row of [[0,0,null,0,100,100,0,0,0,3143,0],[0,0,null,0,100,100,0,0,0,0],[0,0,0,0,100,100,0,0,0,0,0]]){
 const data=structuredClone(first);data.entities.a=[row];
 assert(!guest.game.frame(data),'accepted invalid actor');
}
send(first);
const origin=new THREE.Vector3(),forward=new THREE.Vector3(0,-.08,1).normalize();
for(let i=0;i<seconds*20;i++){
 for(const p of [player,...game.partners])p.hp=p.maxHp;
 const yaw=Math.sin(i*.025+.4)*3.1,p=guest.player;
 guest.game.guestStep(dt,{x:0,y:.12,fire:true},yaw,0,
  {x:p.x+Math.sin(yaw)*10,y:p.y+1.4,z:p.z+Math.cos(yaw)*10});
 if(i===80)world.blast({x:player.x+5,y:player.y+1,z:player.z},1.7);
 game.movePlayer(dt,{},0);
 world.update(dt,[player,...game.partners,...game.actors()]);
 game.hostStep(dt,0,0);
 if(game.canFire())game.fire(origin.set(player.x,player.y+1.4,player.z),forward);
 game.update(dt);
 if(i===100)send(game.snapshot(),true);
}
send(game.snapshot(),true);
for(const p of [host,guest]){p.game.dispose();p.world.dispose()}
assert(skips&&frames>=seconds*20);
assert(after<before);
console.log({level,seats,frames,skips,before,after,savingPct:+(100-100*after/before).toFixed(2),reference:!!reference});
