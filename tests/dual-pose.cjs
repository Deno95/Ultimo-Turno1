/* node tests/dual-pose.cjs — sample transforms on the actual Three.js rig.
 * Texture decoding and WebGL shaders are outside this test. */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const asset=name=>path.resolve(__dirname,'../build_apk/assets/'+name+'.js');
global.window=global;
global.THREE=require(asset('three'));
const T=THREE;
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['actor-data','sword-pose','skanderbeg','actors','hero-preview'])require(asset(name));
const look={id:'skanderbeg',build:1,sword:true,scaleY:1.06,widthScale:1.07,hair:0};
const actor=ArcActors.create(look,false,1,{preview:true});
const v=()=>new T.Vector3(),start=v(),tip=v(),wrist=v(),grip=v(),blade=v(),hilt=v();
const first=new T.Line3(),sample=v(),closest=v();
let frames=0;
assert.ok(UTSword.durationFor(2)<UTSword.durationFor(1));
for(const speed of [0,3])for(let tier=0;tier<=3;tier++){
 for(let slash=0;slash<4;slash++)for(let frame=0;frame<=60;frame++){
  const t=frame/60,dt=UTSword.durationFor(tier)/60,z=dt*frame*speed;
  actor.update(dt,{z,speed,vz:speed,skTier:tier,slash,slashProgress:t,flaming:true});
  actor.root.updateMatrixWorld(true);
  for(let hand=0;hand<=1;hand++){
   const visible=actor.getBladeWorld(start,tip,hand);
   if(tier===0 && hand===1){assert.equal(visible,false);continue}
   assert.equal(visible,true);
   const p=UTSword.pose(slash,t,{},tier,hand);
   blade.set(p.dx,p.dy,p.dz);grip.set(p.x,p.y,p.z+z);
   assert.ok(Math.abs(blade.length()-1)<1e-6);
   assert.ok(tip.distanceTo(hilt.copy(grip).addScaledVector(blade,1.4))<1e-5);
   if(!tier)continue;
   const joint=actor.root.getObjectByName('hand'+(hand?'L':'R'));
   wrist.setFromMatrixPosition(joint.matrixWorld);
   const radius=wrist.distanceTo(hilt.copy(grip).addScaledVector(blade,.018));
   assert.ok(Math.abs(radius-Math.hypot(.034,.105))<.003,'hand dislodged');
   assert.ok(tip.y>0,'blade crossed flat ground');
   if(!hand)first.set(hilt.copy(grip).addScaledVector(blade,-.18),tip);
   else for(let r=-.18;r<=1.40;r+=.025){
    sample.copy(grip).addScaledVector(blade,r);
    assert.ok(first.closestPointToPoint(sample,true,closest).distanceTo(sample)>.105,'blades collide');
   }
  }
  frames++;
 }
}
actor.update(0,{skTier:0});assert.equal(actor.getBladeWorld(start,tip,1),false);
actor.update(0,{skTier:3,rollProgress:.5});assert.equal(actor.getBladeWorld(start,tip,1),false);
actor.dispose();
let level=0;
global.UTProfile={skTier:()=>level};
const studio=UTHeroPreview.studio(T);
studio.select(look);
assert.equal(studio.pivot.getObjectByName('Seconda spada'),undefined);
level=3;
studio.frame(.02,1.25,2.52,true,'full',true);
assert.equal(studio.pivot.getObjectByName('Seconda spada').visible,true);
assert.equal(studio.pivot.getObjectByName('Seconda spada').getObjectByName('Vampa').visible,true);
assert.equal(studio.pivot.getObjectsByProperty('name','Scia della lama').filter(o=>o.visible).length,2);
studio.release();
console.log('OK:',frames,'poses, both hands, collision paths, rolling and preview upgrade.');
