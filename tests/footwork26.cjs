/* node tests/footwork26.cjs — measure the rendered skeleton rather than
 * authoring controls. Include both real masteries, late entry and stairs. */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const asset=name=>path.resolve(__dirname,'../build_apk/assets/'+name+'.js');
global.window=global;
const T=global.THREE=require(asset('three'));
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['actor-data','sword-pose','skanderbeg','actors'])require(asset(name));
const look={id:'skanderbeg',build:1,sword:true,scaleY:1.06,widthScale:1.07,hair:0,face:2};
const actor=ArcActors.create(look,false,1,{preview:true});
const vec=()=>new T.Vector3(),bone=n=>actor.root.getObjectByName(n);
const at=(n,z=0,y=0)=>new T.Vector3(0,y,z).applyMatrix4(bone(n).matrixWorld);
const toe=side=>at('foot'+side,.215*look.widthScale,-.081*look.scaleY);
const rest=()=>{for(let i=0;i<16;i++)actor.update(.05,{slashProgress:-1});actor.root.updateMatrixWorld(true)};
function tick(dt,skTier,slash,t,extra={}){
 actor.update(dt,{skTier,slash,slashProgress:t,footHeight:()=>0,...extra});
 actor.root.updateMatrixWorld(true);
 assert.ok(actor.root.position.lengthSq()<1e-10);
}
let n=0,maxSpeed=0,maxError=0,maxSkid=0;
for(const tier of [0,1,2,3])for(const samples of [20,48,100]){
 rest();
 const dt=UTSword.durationFor(tier)/samples;
 const last=[null,null];
 for(let index=0;index<4;index++){
  const front=index===0||index===3?'L':'R',other=front==='R'?'L':'R';
  const base=toe(other),hips=[],contacts=[];
  let lift=0,twist=0;
  for(let i=0;i<=samples;i++){
   const t=i/samples;
   tick(dt,tier,index,t);n++;
   const hip=at('hips');
   hips.push(hip);
   lift=Math.max(lift,toe(front).y);
   twist=Math.max(twist,Math.abs(bone('hips').rotation.y));
   maxSkid=Math.max(maxSkid,toe(other).distanceTo(base));
   if(t>=.49&&t<=.67)contacts.push(toe(front));
   for(const hand of [0,1]){
    const side=hand?'L':'R',elbow=at('fore'+side);
    if(last[hand])maxSpeed=Math.max(maxSpeed,elbow.distanceTo(last[hand])/dt);
    last[hand]=elbow;
    const q=UTSword.pose(index,t,{},tier,tier?hand:0);
    const grip=vec().set(q.x,q.y,q.z).addScaledVector(vec().set(q.dx,q.dy,q.dz),tier?.018:hand?-.072:.072);
    const error=Math.abs(at('hand'+side).distanceTo(grip)-Math.hypot(.034,.105));
    maxError=Math.max(maxError,error);
   }
  }
  for(const p of contacts){
   maxSkid=Math.max(maxSkid,contacts[0].distanceTo(p));
   assert.ok(Math.abs(p.y)<.001,'unplanted boot '+[tier,index,p.y]);
  }
  const span=key=>Math.max(...hips.map(h=>h[key]))-Math.min(...hips.map(h=>h[key]));
  assert.ok(span('x')>.11&&span('z')>.155&&span('y')>.09&&twist>.215&&lift>.086,
   'insufficient movement '+[tier,index,span('x'),span('z'),span('y'),twist,lift]);
  // The next clip starts before the torso has settled.
  assert.ok(Math.abs(bone('hips').rotation.y)>.10);
 }
 rest();
 assert.ok(Math.abs(bone('hips').rotation.y)<.002);
}
console.log({n,maxSpeed,maxError,maxSkid});
assert.ok(maxSkid<.002,'planted toe slid');
assert.ok(maxSpeed<14,'elbow flipped');
assert.ok(maxError<.003,'grip lost');
// No previous frames required. Simulate an obstructed forecourt and one riser.
function land(canPlant,footHeight=()=>0){
 rest();tick(1/30,3,0,.57,{canPlant,footHeight});return toe('L');
}
const clear=land(()=>true),wall=land((x,y,z,r)=>z+r<.645),blocked=land(()=>false);
const stair=land(()=>true,(x,z)=>z>.35?.14:0);
assert.ok(clear.z>wall.z+.15&&wall.x>clear.x+.1&&blocked.z<.24,'wall adaptation');
assert.ok(Math.abs(stair.y-.14)<.001,'stair height');
rest();tick(.02,3,3,.56,{rollProgress:.5});
assert.equal(actor.getBladeWorld(vec(),vec(),0),false);
actor.dispose();
console.log('OK: independent feet, elbows, grips, carry, late joins, free space, step, interrupted roll.');
