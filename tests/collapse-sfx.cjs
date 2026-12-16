/* node tests/collapse-sfx.cjs. Exercise the actual PCM and motion cues
 * against a manual AudioContext clock. No speakers or audio files needed. */
'use strict';
const assert=require('node:assert/strict');
const T=require('../build_apk/assets/three.js');
require('../build_apk/assets/environment-sfx.js');
require('../build_apk/assets/collapse-fx.js');
const ear={x:0,y:0,z:0};
function fixture(spatial=true){
 const connect=function(target){this.output=target};
 const param=()=>({value:1,cancelScheduledValues(){},setValueAtTime(v){this.value=v},setTargetAtTime(v){this.value=v}});
 const active=[],buffers=[],output={};
 const ctx={
  state:'running',currentTime:0,sampleRate:48000,
  createGain(){return {gain:param(),connect}},
  createBuffer(channels,n,rate){
   assert.equal(channels,1);assert.equal(rate,24000);
   const wave=new Float32Array(n);
   const buffer={duration:n/rate,wave,getChannelData(){return wave}};
   buffers.push(buffer);return buffer;
  },
  createBufferSource(){
   const source={
    playbackRate:param(),connect,disconnect(){this.closed=true},
    start(t){this.time=t;active.push(this)},
    stop(t){this.stopped=t}
   };
   return source;
  }
 };
 if(spatial){
  ctx.createStereoPanner=()=>({pan:param(),connect});
  ctx.createBiquadFilter=()=>({frequency:param(),Q:param(),connect});
 }
 const bus=UTEnvironmentSFX.create(ctx,output);
 const tick=(dt=1/60,yaw=0,flag=null)=>{
  ctx.currentTime+=dt;
  for(const a of active){
   if(a.closed)continue;
   if(ctx.currentTime>=a.stopped||(!a.loop&&ctx.currentTime>=a.time+a.buffer.duration/a.playbackRate.value))a.onended();
  }
  bus.update(ear,yaw,flag);
 };
 tick();
 return {ctx,bus,tick,active,output,buffers};
}
const max=wave=>wave.reduce((m,x)=>Math.max(m,Math.abs(x)),0);
const rms=wave=>Math.sqrt(wave.reduce((s,x)=>s+x*x,0)/wave.length);
const cue=(phase,material='masonry',x=0,energy=1)=>({phase,x,y:1.5,z:0,material,energy});
assert.equal(UTEnvironmentSFX.create({}),null);
{
 const {bus,tick,buffers,active}=fixture();
 bus.warm();const cached=buffers.length;bus.warm();
 const unique=new Set();
 for(const material of ['masonry','metal','wood','glass','water']){
  for(const phase of material==='water'?['impact']:['detach','fracture','impact']){
   bus.collapse(cue(phase,material));tick();
   const s=active.at(-1),wave=s.buffer.wave;
   assert(!s.loop&&wave.every(Number.isFinite));
   assert(!unique.has(s.buffer));unique.add(s.buffer);
   assert(max(wave)<.17&&max(wave)>.085);
   assert.equal(Math.abs(wave[0])+Math.abs(wave.at(-1)),0);
   assert(rms(wave.subarray(0,4800))>.012);
   if(phase==='impact'){
    assert(s.buffer.duration>1);
    const tail=rms(wave.subarray(Math.floor(wave.length*.6)));
    assert(tail>.0008&&tail<rms(wave.subarray(0,4800))*.3);
   }
   tick(2);
  }
 }
 assert.equal(unique.size,13);assert.equal(buffers.length,cached);
 assert(buffers.reduce((bytes,b)=>bytes+b.wave.byteLength,0)<2400000);
}
{
 const {bus,tick,ctx,active,output}=fixture();
 bus.collapse(cue('impact','metal',-14,.9));
 bus.collapse(cue('impact','metal',5,.9));
 tick();
 assert.equal(active.length,1);
 const src=active[0],lp=src.output,g=lp.output,pan=g.output;
 assert.equal(pan.output.output,output);
 assert(pan.pan.value<0&&Math.abs(src.time-ctx.currentTime-.005-5/343)<1e-6);
 const gain=g.gain.value,cut=lp.frequency.value;
 tick(.06,Math.PI);
 assert(pan.pan.value>0);
 ear.x=-30;tick(.06);ear.x=0;
 assert(g.gain.value<gain*.4&&lp.frequency.value<cut*.5);
 bus.collapse(cue('impact','metal',70));
 bus.collapse(cue('invalid'));
 bus.collapse(cue('fracture','glass',NaN));
 bus.collapse(cue('detach','wood',0,0));tick(.1);assert.equal(active.length,1);
 tick(2);bus.collapse(cue('impact','metal',5,.15));tick();
 assert.equal(active[1].buffer,src.buffer);
 assert(active[1].output.output.gain.value<gain);
 assert.notEqual(active[1].playbackRate.value,src.playbackRate.value);
}
{
 // Two simultaneous wall drops 93 m apart used to leave the player
 // silent, because the first wall won a single map-wide energy tie.
 const {active,bus,tick}=fixture();
 const fx=UTCollapseFX.create({root:new T.Group(),T,ground:()=>0,kind:'house',onCollapse:bus.collapse});
 const wall={kind:'wall',y:1.5,z:0,w:4,h:3,d:.35,dx:1,dz:0,material:'masonry'};
 fx.drop({...wall,x:96});fx.drop({...wall,x:3});
 fx.update(1/60);tick();
 assert.equal(active.length,1);assert(active[0].output.output.gain.value>.7);
 fx.dispose();
}
{
 // Near wall while the same material is still playing in the distance.
 // The near crack and landing should replace / overlap the remote tails.
 const {active,bus,tick}=fixture();
 for(const x of [51,3]){
  for (const phase of ['detach','fracture','impact'])bus.collapse(cue(phase,'masonry',x));
  tick(.06);tick(.06);
  assert(active.filter(s=>!s.closed).length<=5);
 }
 const near=active.filter(s=>!s.closed&&s.output.output.gain.value>.75);
 assert.deepEqual(near.map(s=>s.buffer.duration).sort((a,b)=>a-b),[.4,.57,1.53]);
 // Never schedule a deferred replacement after pause.
 tick(.28);bus.collapse(cue('fracture'));tick(.01);bus.stop();
 const n=active.length;tick(.05);assert.equal(active.length,n);
}
{
 // Partial loss of a wall without detaching an entire rigid panel.
 // A guest hears the fresh breach once, not the history on reconnect.
 global.THREE=T;
 for(const name of ['parliament','demolition','worlds'])require('../build_apk/assets/'+name+'.js');
 const hostEvents=[],guestEvents=[],history=[];
 const make=arr=>ArcWorld.create('house',new T.Scene(),{onCollapse:e=>arr.push(e)});
 const host=make(hostEvents),guest=make(guestEvents),later=make(history);
 host.bindCoopPartner({});guest.bindReplica(true);later.bindReplica(true);
 guest.applyScene(host.sceneFrame());
 const origin={...host.spawn};origin.y+=1.3;
 const hit=host.probe(origin,{x:1,y:0,z:0},26);
 assert.equal(hit?.kind,'panel');
 assert(host.blast(hit.point,.58).count>30);
 assert(hostEvents.some(e=>e.phase==='fracture'&&e.energy>0));
 const frame=host.sceneFrame();
 guest.applyScene(frame);guest.applyScene(frame);later.applyScene(frame);
 assert.equal(guestEvents.length,hostEvents.length);
 assert.equal(history.length,0);
 host.dispose();guest.dispose();later.dispose();
}
{
 // Successive metal contacts must leave a voice free for the splash.
 const {bus,tick,active}=fixture();
 for(let i=0;i<3;i++){if(i)tick(.55);bus.collapse(cue('impact','metal'));tick()}
 assert.equal(active.length,2);
 bus.collapse(cue('impact','water'));tick();
 assert.equal(active.length,3);assert.notEqual(active[0].buffer,active[2].buffer);
}
{
 // Worst case, a falling structure with props and a burning flag.
 const {active,bus,tick,ctx}=fixture();
 const event=[];
 for(const material of ['masonry','metal','wood','glass']){
  for(const phase of ['detach','fracture','impact'])event.push(cue(phase,material));
 }
 event.push(cue('impact','water'));
 for(let i=0;i<10000;i++)bus.collapse(event[i%event.length]);
 tick();assert.equal(active.length,5);
 for(let i=0;i<1000;i++)bus.collapse(event[i%event.length]);
 tick(.001);assert.equal(active.length,5);
 for(const materialType of ['metal','glass','ceramic','wood','fabric'])
  bus.broken({center:{x:0,y:1.5,z:0},materialType});
 tick(.06,0,{burning:true,damage:1,fireOrigin:{x:0,y:1.5,z:0}});
 assert.equal(active.length,11);
 const peak=active.reduce((a,s)=>a+max(s.buffer.wave)*s.output.output.gain.value,0);
 const mix=active[0].output.output.output.output;
 assert(peak>1&&mix.gain.value*peak<.781);
 tick(2);assert.equal(active.length,11);
 bus.collapse(cue('impact','wood'));bus.stop();tick(.05);
 assert.equal(active.length,11);assert(active.every(s=>s.closed));
 ctx.state='suspended';bus.collapse(cue('detach'));tick();ctx.state='running';tick();
 assert.equal(active.length,11);
 bus.collapse(cue('impact','glass'));tick();assert.equal(active.length,12);
}
{
 // Real floor loss, with collision time determined by gravity. This path
 // also exercises WebViews without panner or filter support.
 for(const water of [false,true]){
  const {active,bus,tick}=fixture(false),root=new T.Group(),events=[];
  const fx=UTCollapseFX.create({root,T,ground:()=>water?-1.6:0,kind:water?'ship':'house',
   onCollapse(e){events.push({...e,frame});bus.collapse(e)}});
  let frame=0;
  fx.drop({kind:'slab',material:'concrete',x:0,y:7,z:0,w:3,h:.22,d:3,dx:1,dz:0,seed:651});
  for(;frame<220;frame++){fx.update(1/60);tick()}
  const first=phase=>events.find(e=>e.phase===phase);
  assert(first('detach').frame<first('fracture').frame);
  assert(first('fracture').frame<first('impact').frame);
  assert.equal(first('impact').material,water?'water':'masonry');
  assert(active.length>=3&&active.every(s=>s.closed));
  fx.dispose();
 }
}
{
 // Verify the live path world -> demolition -> falling bodies -> ambient bus.
 global.THREE=T;
 for(const name of ['parliament','demolition','worlds'])require('../build_apk/assets/'+name+'.js');
 for(const kind of ['house','ship','office','parliament']){
  const {active,bus,tick}=fixture(),phases=new Set();
  const world=ArcWorld.create(kind,new T.Scene(),{onCollapse(e){phases.add(e.phase);bus.collapse(e)}});
  Object.assign(ear,world.spawn);tick();
  for(let z=-25;z<=11;z+=4)world.blast({x:9.9,y:1,z},2);
  for(let i=0;i<200;i++){
   world.update(.04,[]);tick(.04);
   assert(active.filter(s=>!s.closed).length<=5);
  }
  assert.deepEqual(phases,new Set(['detach','fracture','impact']));
  assert(active.length>=3&&active.every(s=>s.closed));
  world.dispose();bus.stop();
 }
}
console.log('Collapse SFX: 13 cached cues, impact timing, overboard splashes, spatial sound and voice budgets passed across all four maps.');
