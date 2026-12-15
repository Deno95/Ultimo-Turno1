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
 'enemy-rigs','sword-pose','skanderbeg','actors','parliament','direction','worlds','loose-hand','ragdoll',
 'boss-encounters','sword-fx','sword-wave','zones','combat','coop-replica','coop-game'])require(asset(name+'.js'));
const models=[
 {id:'edo',build:1,scaleY:1.07,widthScale:1,hair:0,buzz:true,skin:1},
 {id:'skanderbeg',build:1,scaleY:1.06,widthScale:1.07,sword:true,hair:0,skin:1},
 {id:'salo',build:1,scaleY:.92,widthScale:1.02,hair:1,whiteHair:true,skin:0},
 {id:'skanderbeg',build:1,scaleY:1.06,widthScale:1.07,sword:true,hair:0,skin:1}
].map(h=>({...h,name:h.id,sex:'Uomo',shirtColor:'#b81414',goldChain:true,backEagle:true}));
function run(level,count,ticks,variant='A'){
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
  return {game,player,world,events};
 };
 const {game,world,player}=make(0),peers=Array.from({length:count-1},(_,i)=>make(i+1));
 const q=ArcCombat.coopQuota(level,variant,2)+(count-2)*10;
 assert.equal(game.state().total,q);
 assert.equal(game.partners.length,count-1);
 assert.equal(game.partners[0].maxHp,250);
 assert.equal(game.input([],0),false);
 const first=game.snapshot();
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
if(process.argv.length>2)run(...process.argv.slice(2).map((v,i)=>i===3?v:Number(v)));
else for(const a of [[1,2,35],[7,3,40],[13,4,125],[13,4,60,'B']])run(...a);
