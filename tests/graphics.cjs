/* Deterministic boot calibration, including deferred frames and lost focus. */
'use strict';
const assert=require('node:assert/strict');
require('../build_apk/assets/graphics.js');
const {ceiling,preference,classify,sample,adapt,limit}=UTGraphics;
const gl={isWebGL2:true,maxTextureSize:16384};
assert.equal(ceiling({hardwareConcurrency:8,deviceMemory:8},gl),'high');
assert.equal(ceiling({hardwareConcurrency:8,deviceMemory:4},gl),'medium');
assert.equal(ceiling({hardwareConcurrency:2,deviceMemory:8},gl),'low');
assert.equal(ceiling({hardwareConcurrency:6,deviceMemory:2},gl),'low');
assert.equal(ceiling(undefined,gl),'medium');
assert.equal(ceiling({},{}),'medium');
assert.equal(ceiling({hardwareConcurrency:8},{maxTextureSize:2048}),'low');
assert.equal(preference('unknown'),'auto');assert.equal(preference('high'),'high');
assert.equal(ceiling({hardwareConcurrency:4,deviceMemory:2},gl),'minimal');
assert.equal(ceiling({hardwareConcurrency:8,deviceMemory:1},gl),'minimal');
assert.equal(UTGraphics.antialias('minimal',{}),false);
assert.equal(UTGraphics.antialias('auto',{deviceMemory:1}),false);
assert.equal(UTGraphics.antialias('high',{deviceMemory:1}),true);
assert.equal(classify('medium',[104,101,108,16]),'minimal');
for(const [w,h] of [[640,320],[854,393],[1280,720],[2560,1600]]){
 const cap=limit('minimal',w,h,3);
 assert(cap<limit('low',w,h,3)&&cap*cap*w*h<=320001);
 let scale=cap;
 for(let i=0;i<20;i++)scale=adapt('minimal',48,scale,cap);
 assert(scale>=.6*cap&&scale<cap*.8);
 for(let i=0;i<20;i++)scale=adapt('minimal',15,scale,cap);
 assert.equal(scale,cap);
}
for(const level of ['minimal','low','medium','high']){
 assert.equal(preference(level),level);
 const scale=limit(level,932,430,3);
 assert(adapt(level,50,scale,scale)<scale);
 assert.equal(adapt(level,15,scale,scale),scale);
 assert(adapt(level,40,.34,.34)<=.34);
}
assert.equal(classify('high',[16,16,16,17,17,17,17,17,17,150]),'high');
assert.equal(classify('high',[16,16,16,16,17,17,17,48,50,60]),'medium');
assert.equal(classify('medium',[16,16,16,17,17,17]),'medium');
assert.equal(classify('high',[16,16,17]),'low');
assert.equal(classify('medium',[32,35,33,49,60]),'low');
async function bench(candidate,delay,available=()=>true){
 let time=0,count=0;
 const tier=await sample(candidate,()=>{count++},available,fn=>{
  time+=count<2?75:delay;fn();
 },()=>time);
 assert(count<=12);
 return {tier,count};
}
(async()=>{
 assert.deepEqual(await bench('minimal',16),{tier:'minimal',count:0});
 assert.deepEqual(await bench('low',16),{tier:'low',count:0});
 assert.deepEqual(await bench('high',16),{tier:'high',count:11});
 assert.equal((await bench('high',33)).tier,'medium');
 assert.equal((await bench('high',68)).tier,'low');
 assert.equal((await bench('medium',22)).tier,'medium');
 assert.deepEqual(await bench('medium',16,()=>false),{tier:'low',count:0});
 console.log('OK · profile ceilings, warm-up, slow frames, lost focus, automatic selection and dynamic resolution');
})().catch(err=>{console.error(err);process.exitCode=1});

const sampleMeter=UTGraphics.frameMeter();
for(let i=0;i<95;i++)sampleMeter.push(20);
for(let i=0;i<5;i++)sampleMeter.push(46);
assert.equal(sampleMeter.summary().p95Ms,20);
assert.equal(sampleMeter.summary().over40Ms,5);
sampleMeter.push(80);
assert.equal(sampleMeter.summary().p95Ms,46);
sampleMeter.reset();
assert.equal(sampleMeter.summary().frames,0);
