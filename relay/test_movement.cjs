/* node relay/test_movement.cjs
 * Two real game scenes without rendering. Synthetic uplink and downlink
 * delays apply only to the 20 Hz control and snapshot streams.
 * To compare a previous client, pass --measure /path/to/coop-game.js. */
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
 'boss-encounters','sword-fx','sword-wave','zones','combat','coop-replica'])require(asset(name+'.js'));
const measuring=process.argv[2]==='--measure';
require(measuring?path.resolve(process.argv[3]):asset('coop-game.js'));
const dt=1/60,origin=22.5;
const looks=['edo','edo'].map(id=>({id,name:id,sex:'Uomo',build:1,scaleY:1.07,widthScale:1,hair:0,
 buzz:true,skin:1,shirtColor:'#b81414',goldChain:true,backEagle:true}));
const roster=looks.map(({id})=>({id,skTier:0,boosts:{damage:0,speed:0,reload:0}}));
const point={x:0,y:1,z:25};
let rtt=0,out=[],statsCalls=0,send=true;
global.UTRelay={stats(){statsCalls++;return rtt?{rtt}:null}};
const link={paused:false,sendInput(v){assert(UTCoopGame.inputValid(v));if(send)out.push(v);return send}};
function make(seat){
 const scene=new THREE.Scene(),world=ArcWorld.create('house',scene,{macro:true,level:2,stage:4});
 const player={...world.spawn};
 const game=UTCoopGame.create({scene,world,player,roster,looks,seat,level:2,variant:'A',host:!seat,seed:123456,
  effect(){},onChange(){},onFinish(){},link});
 assert(game.prepareStage(Infinity));
 return {game,player,world};
}
const a=make(0),b=make(1),p=b.player,h=a.game.partner;
const rest={x:0,y:0},go={x:0,y:1};
function sync(fields={}){
 Object.assign(h,{x:.55,y:0,z:origin,vx:0,vy:0,vz:0,hp:100},fields);
 a.game.reset();b.game.reset();
 out=[];
 assert(b.game.frame(a.game.snapshot(),true));
}
const ms=ticks=>Math.round(ticks*dt*1000);
function trial(delay){
 rtt=ms(delay*2);
 sync();
 const up=[],down=[];
 const start=60,release=120;
 let onset,confirmed,fast=0,peakLead=0,reverse=0,peakStep=0;
 let lastZ=p.z,wireZ=p.z,travel=0;
 const statsBefore=statsCalls;
 for(let t=0;t<210;t++){
  const moving=t>=start&&t<release;
  b.game.guestStep(dt,{...(moving?go:rest)},0,0,point);
  for(const v of out){
   assert.deepEqual(v,[0,+moving,0,0,0,0,0,0,0,0,1,25,0]);
   up.push([t+delay,v]);
  }
  out=[];
  while(up.length&&up[0][0]<=t)assert(a.game.input(up.shift()[1]));
  a.game.hostStep(dt,0,0);
  if(t%3===2)down.push([t+delay,a.game.snapshot()]);
  while(down.length&&down[0][0]<=t){
   const packet=down.shift()[1];
   wireZ=packet.poses[1][2];
   assert(b.game.frame(packet));
   if(confirmed==null&&wireZ-origin>=.01)confirmed=ms(t+1-start);
  }
  if(onset==null&&p.z-origin>=.01)onset=ms(t+1-start);
  if(t===start+5)fast=p.z-origin;
  peakLead=Math.max(peakLead,p.z-wireZ);
  peakStep=Math.max(peakStep,Math.abs(p.z-lastZ));
  reverse=Math.max(reverse,lastZ-p.z);
  travel+=Math.abs(p.z-lastZ);lastZ=p.z;
 }
 const stopError=Math.abs(h.z-p.z);
 console.log(JSON.stringify({rtt,onsetMs:onset,confirmedMs:confirmed,first100msCm:Math.round(fast*1000)/10,
  maxLeadCm:Math.round(peakLead*1000)/10,maxStepCm:Math.round(peakStep*1000)/10,maxRollbackMm:Math.round(reverse*1000),
  stopErrorMm:Math.round(stopError*1000),travelCm:Math.round(travel*100),hostCm:Math.round((h.z-origin)*100)}));
 assert(stopError<.001);
 assert(Math.abs((h.z-origin)-2.72)<.06);
 if(!measuring){
  assert(statsCalls-statsBefore<=15,'sample RTT at most four times per second');
  assert(onset<=100&&fast>.018,'movement must be visible within 100 ms');
  if(delay>=4)assert(onset<confirmed,'local motion should precede remote confirmation');
  assert(peakLead<=.751,'visual anticipation exceeds cap');
  assert(peakStep<.14,'large correction');
  assert(reverse<.015,'excessive correction after release');
 }
}
function jitter(){
 const up=[],down=[];
 const schedule=(list,t,data)=>{
  const delay=6+((t*37)%5);
  list.push([Math.max(t+delay,list.at(-1)?.[0]||0),data]);
 };
 sync();
 let peak=0,lead=0,confirmed=h.z,last=p.z;
 for(let t=0;t<330;t++){
  rtt=240+(t%60);
  const y=t<60||t>=180?0:t<120?1:-1;
  b.game.guestStep(dt,{x:0,y,sprint:y>0},0,0,point);
  for(const v of out)schedule(up,t,v);
  out=[];
  while(up.length&&up[0][0]<=t)assert(a.game.input(up.shift()[1]));
  a.game.hostStep(dt,0,0);
  peak=Math.max(peak,Math.abs(p.z-last));last=p.z;
  lead=Math.max(lead,Math.abs(p.z-confirmed));
  if(t%3===2)schedule(down,t,a.game.snapshot());
  while(down.length&&down[0][0]<=t){
   const f=down.shift()[1];confirmed=f.poses[1][2];assert(b.game.frame(f));
  }
 }
 assert(Math.abs(h.z-p.z)<.001,'drift after reversing and stopping');
 assert(lead<=.751,'lead cap under jitter');
 assert(peak<.14,'abrupt correction under jitter');
 console.log('variable delay, sprint and reverse: max step (mm)',Math.round(peak*1000),'final error (mm)',Math.round(Math.abs(h.z-p.z)*1000));
}
function safety(){
 rtt=280;
 const step=controls=>b.game.guestStep(dt,{...controls},0,0,point);
 const fresh=(controls,n=12)=>{
  for(let t=0;t<n;t++){
   if(t%3===0)assert(b.game.frame(a.game.snapshot()));
   step(controls);
  }
 };
 sync();fresh(go);
 assert(p.z>origin+.05);
 link.paused=true;b.game.reset();step(go);
 assert.equal(p.z,origin);
 link.paused=false;
 for(let t=0;t<5;t++)step(go);
 assert.equal(p.z,origin,'pause history leaked through reset');
 fresh(go);
 assert(p.z>origin+.05);
 assert(b.game.frame(a.game.snapshot(),true));
 step(rest);assert.equal(p.z,origin,'old input after sync');
 fresh(go);
 for(let t=0;t<30;t++)step(go);
 assert(Math.abs(p.z-origin)<.001,'stale state extrapolated');
 send=false;fresh(go);
 assert(Math.abs(p.z-origin)<.001,'unsent input predicted indefinitely');send=true;
 sync({hp:0});fresh(go);assert.equal(p.z,origin);
 sync({vy:-2});fresh(go);assert.equal(p.z,origin);
 sync();const rolling=a.game.snapshot();rolling.poses[1][8]=.5;
 assert(b.game.frame(rolling,true));step(go);assert.equal(p.z,origin);
 sync();b.world.lift={riding:true,destroyed:false};fresh(go);assert.equal(p.z,origin);b.world.lift=null;
 sync();
 const old=b.world.move;
 // A walkway ends 6 cm ahead. Enforce the sweep with the no-drop flag.
 const edge=origin+.06;
 let checks=0;
 b.world.move=(q,x,z,r,drop)=>{
  assert.equal(q.z,origin);assert.equal(drop,false);assert.equal(r,.28);checks++;
  return {...q,x:q.x+x,z:Math.min(edge,q.z+z)};
 };
 fresh(go,60);assert(checks>0);assert(p.z<=edge&&p.z>edge-.005);assert.equal(p.vz,0);
 b.world.move=old;
 sync();
 // Actual static geometry along the left edge of the road.
 const boundary=old(h,-20,0,.28,false).x;
 assert(boundary>h.x-20);
 sync({x:boundary+.16});
 fresh({x:1,y:0},60);assert(p.x>=boundary-.14);assert(p.x<h.x);
 console.log('pause, resync, stale and unsent inputs, down, fall, lift, ledge and street wall OK');
}
try{
 for(const d of [0,2,4,8,12])trial(d);
 if(!measuring){jitter();safety()}
}finally{for(const t of [a,b]){t.game.dispose();t.world.dispose()}}
