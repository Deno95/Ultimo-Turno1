/* node tests/coop-watchdog.cjs
 * Two independent game links, fake monotonic clock and a relay with a valid
 * re-entry ticket. Only the transport and timers are substituted. */
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const script=fs.readFileSync(path.resolve(__dirname,'../build_apk/assets/coop-link.js'),'utf8');
const sample=[.2,0,0,0,0,0,0,0,0,0,1,4,0];
async function match(online=true){
 let ms=0,id=0,frozen=false,dropAck=false;
 const timers=new Map(),wire=[],attempts=[];
 function later(fn,delay,period=0){
  timers.set(++id,{fn,at:ms+delay,period});return id;
 }
 function phone(side){
  const p={side,blocked:false,closed:[],paused:[],starts:0,frames:0,inputs:0,snaps:0,restored:0};
  const net={
   host(){return true},join(){return true},close(){},
   send(text){
    if(frozen||p.blocked)return false;
    if(dropAck&&side===0&&JSON.parse(text)[0]==='pause'){dropAck=false;return true}
    wire.push([1-side,text]);return true;
   },
   reconnect(seat){
    attempts.push([side,seat]);
    if(!online)return false;
    frozen=true;wire.length=0;
    for(const peer of [a,b])peer.receive('reconnecting',30000);
    return true;
   }
  };
  const cancel=id=>timers.delete(id);
  const c={window:{performance:{now:()=>ms}},setTimeout:later,clearTimeout:cancel,
   setInterval:(fn,n)=>later(fn,n,n),clearInterval:cancel};
  if(online)c.window.UTRelay=net;else c.window.TurnoLAN=net;
  vm.runInNewContext(script,c);
  p.net=net;p.receive=c.window.UTCoop.receive;
  p.link=c.window.UTCoop.create({
   begin(){p.starts++},
   load(){return true},
   closed(msg){p.closed.push(msg)},
   status(kind){if(kind==='restored')p.restored++},
   pause(on){p.paused.push(on)},
   snapshot(){return {checkpoint:2,stamp:ms}},
   frame(data,snap){
    if(snap){assert.equal(data.checkpoint,2);assert.equal(data.stamp,ms);p.snaps++}
    else p.frames++;
    return true;
   },
   input(){p.inputs++;return true}
  });
  return p;
 }
 const a=phone(0),b=phone(1),phones=[a,b];
 function flush(){
  let budget=100;
  while(wire.length){
   assert(--budget>0,'feedback loop');
   const [side,text]=wire.shift();phones[side].receive('data',text);
  }
 }
 // Android can run a single overdue setInterval callback after returning
 // from the background. Do not invent 23 callbacks during that suspension.
 function advance(delta,suspended=false){
  const end=ms+delta;
  if(suspended)ms=end;
  for(;;){
   let job,index;
   for(const [key,candidate] of timers){
    if(candidate.at<=end&&(!job||candidate.at<job.at)){job=candidate;index=key}
   }
   if(!job)break;
   if(!suspended)ms=job.at;
   if(job.period)job.at=ms+job.period;else timers.delete(index);
   job.fn();flush();
  }
  ms=end;
 }
 function play(duration,{frames=true,inputs=true}={}){
  for(let i=0;i<duration;i+=50){
   if(frames)a.link.sendFrame({tick:ms});
   if(inputs)b.link.sendInput(sample);
   flush();advance(50);
  }
 }
 function healthy(){
  for(const p of phones){
   assert.deepEqual(p.closed,[]);
   assert(p.link.active&&p.link.playing);assert.equal(p.starts,1);
  }
 }
 function restore(side,paused=false){
  const expected=[[side,1]];
  assert.deepEqual(attempts,expected,'expected one reconnect for the affected peer');
  healthy();
  for(const p of phones)assert(p.link.paused);
  assert(!a.link.sendFrame({tick:ms})&&!b.link.sendInput(sample));
  advance(9000);
  healthy();assert.deepEqual(attempts,expected,'retries while awaiting relay');
  frozen=false;a.blocked=b.blocked=false;
  for(const p of [b,a])p.receive('resumed');
  flush();healthy();
  assert.equal(b.snaps,1,'fresh authoritative snapshot required before controls resume');
  for(const p of phones){
   assert.equal(p.restored,1);
   assert.equal(p.link.paused,paused);
  }
  if(paused){assert(!a.link.setPaused(false));assert(b.link.setPaused(false));flush()}
  const n=a.inputs,m=b.frames;
  play(24000);healthy();
  assert(a.inputs>n&&b.frames>m);
  assert.deepEqual(attempts,expected);
 }
 function dispose(){
  for(const p of phones)p.link.leave();
  assert.equal(timers.size,0,'leaked game timers');
 }
 const ip=online?'':'192.168.10.8',code='01234567';
 assert(a.link.host('edo',a.net,2));
 a.receive('waiting',JSON.stringify({online,ip,code}));
 assert(b.link.join(ip,code,'salo',b.net));
 a.receive('connected','host');b.receive('connected','guest');flush();
 await new Promise(resolve=>setImmediate(resolve));flush();healthy();
 return {a,b,advance,flush,play,restore,healthy,attempts,dispose,loseAck(){dropAck=true}};
}
(async()=>{
 // A paused WebView may still exchange transport pings, but the simulation
 // no longer sends player input or state frames.
 for(const side of [0,1]){
  const m=await match();
  m.play(60000);m.healthy();
  assert.deepEqual(m.attempts,[]);
  m.play(22500,{frames:side===0,inputs:side===1});
  m.restore(side);m.dispose();
 }
 {
  const m=await match();
  m.loseAck();assert(m.b.link.setPaused(true));m.flush();
  assert(m.a.link.paused&&!m.b.link.paused);
  m.advance(22500);m.restore(1,true);m.dispose();
 }
 for(const side of [0,1]){
  const m=await match();
  (side===0?m.a:m.b).blocked=true;
  m.play(4500);m.restore(side);m.dispose();
 }
 {
  const m=await match();
  // Short congestion should just discard old motion snapshots. A delayed
  // pause is reliable and must be released via the same outgoing queue.
  m.a.blocked=true;m.play(2400);m.healthy();
  assert(m.a.link.setPaused(true));
  m.a.blocked=false;m.advance(150);m.flush();
  m.advance(125000);m.healthy();
  assert(m.a.link.paused&&m.b.link.paused);
  assert.deepEqual(m.attempts,[]);
  assert(m.a.link.setPaused(false));m.flush();
  m.play(3000);m.advance(23000,true);m.play(3000);
  m.healthy();assert.deepEqual(m.attempts,[],'one delayed heartbeat forced a reconnect');
  m.dispose();
 }
 {
  const m=await match(false);
  m.play(22500,{inputs:false});
  assert.equal(m.a.closed.length,1);assert(!m.a.link.active);
  assert.deepEqual(m.attempts,[],'LAN cannot request relay tickets');
  m.dispose();
 }
 console.log('OK · stalled simulation, lost pause ACK, blocked writes, pause, delayed heartbeat, resync and LAN');
})().catch(err=>{console.error(err);process.exitCode=1});
