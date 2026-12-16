/* node relay/test_pause.cjs
 * Independent UTCoop instances. Deliver each wire in order while crossing
 * messages on different wires and explicitly dropping packets at a reconnect. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const script=new vm.Script(fs.readFileSync(path.resolve(__dirname,'../build_apk/assets/coop-link.js'),'utf8'));
const heroes=['edo','salo','aaron','skanderbeg'];
const copy=a=>JSON.parse(JSON.stringify(a));
const input=Array(13).fill(0);
async function room(count,online,legacy=false){
 const queue=[],phones=[],ip=online?'':'192.168.10.8';
 const code=i=>String(10000000+(online?i:1));
 function make(i){
  const p={seen:[],closed:[],started:0,snaps:0};
  function send(to,text){
   queue.push({source:i,to,packet:JSON.parse(text)});return true;
  }
  const transport={
   host(){return true},hostSquad:n=>n===count,join:(addr,key)=>addr===ip&&key===code(i),close(){},
   send:text=>send(i?0:1,text),sendTo:send
  };
  const ctx=vm.createContext({window:{},setInterval,clearInterval,setTimeout,clearTimeout});
  if(!online)ctx.window.TurnoLAN=transport;
  script.runInContext(ctx);
  p.recv=ctx.window.UTCoop.receive;p.transport=transport;
  p.link=ctx.window.UTCoop.create({
   load(){return true},begin(){p.started++},
   pause(on,info){p.seen.push({on,...copy(info)})},
   closed(msg){p.closed.push(msg)},
   snapshot:()=>({revision:17}),
   frame(data,snap){if(snap&&data.revision===17)p.snaps++;return true},
   input:()=>true
  });
  return p;
 }
 function deliver({source,to,packet}){
  phones[to].recv('data',JSON.stringify(packet),source||1);
 }
 function flush(){
  let budget=100;
  while(queue.length){assert(budget-->0,'feedback loop');deliver(queue.shift())}
 }
 function check(owner,hold=false){
  for(const [seat,p] of phones.entries()){
   const mine=owner===seat,on=owner!==null||hold;
   assert.deepEqual(p.closed,[]);assert.equal(p.started,1);
   assert.equal(p.link.seat,seat);
   assert.equal(p.link.paused,on);assert.equal(p.link.pauseOwner,owner);
   assert.equal(p.link.recovering,hold);assert.equal(p.link.canResume,mine&&!hold);
   if(p.seen.length||on)assert.deepEqual(p.seen.at(-1),{on,owner,mine,recovering:hold,canResume:mine&&!hold});
   if(on){
    assert.equal(p.link.sendInput(input),false);
    assert.equal(p.link.sendFrame({}),false);
    if(!mine||hold)assert.equal(p.link.setPaused(false),false);
   }else assert(seat?p.link.sendInput(input):p.link.sendFrame({}));
  }
  flush();
 }
 function cut(i){
  phones[0].recv('reconnecting',30000,i);phones[i].recv('reconnecting',30000);flush();
 }
 function restore(i){
  const p=phones[i],prev=p.snaps;
  p.recv('resumed');phones[0].recv('resumed',null,i);flush();
  assert.equal(p.snaps,prev+1);
 }
 function close(){
  for(const p of phones){
   p.link.leave();assert.equal(p.link.pauseOwner,null);assert.equal(p.link.seat,null);assert(!p.link.canResume);
  }
 }
 for(let i=0;i<count;i++)phones.push(make(i));
 const a=phones[0];assert(a.link.host(heroes[0],a.transport,1,count));
 for(let i=1;i<=(online?count-1:1);i++)a.recv('waiting',JSON.stringify({online,code:code(i),ip}),i);
 for(let i=1;i<count;i++){
  const p=phones[i];assert(p.link.join(ip,code(i),heroes[i],p.transport));
  a.recv('connected','host',i);p.recv('connected','guest');
  if(legacy){
   for(const msg of queue)msg.packet[2][0]=online?'UT/2.6.1/11':'UT/2.5/10';
   flush();
   for(const phone of phones){
    assert.match(phone.closed[0],/incompatibili/);assert(!phone.link.active&&!phone.started);
   }
   close();return;
  }
  flush();
 }
 await new Promise(resolve=>setImmediate(resolve));flush();
 check(null);
 return {phones,queue,deliver,flush,cut,restore,check,close};
}
(async()=>{
 for(const online of [true,false]){
  await room(2,online,true);
  for(const seats of [2,3,4]){
   const {phones,queue,deliver,flush,cut,restore,check,close}=await room(seats,online);
   const [host,b,c]=phones;
   try{
    // Every seat can acquire its own pause and only that seat can release it.
    for(const [seat,p] of phones.entries()){
     assert(p.link.setPaused(true));
     if(seat)assert.equal(p.link.canResume,false);
     flush();check(seat);
     for(const other of phones)if(other!==p)assert(!other.link.setPaused(true));
     assert(p.link.setPaused(false));assert(!p.link.canResume);
     flush();check(null);
    }
    // A request sent by a guest arrives after the host has paused AND
    // resumed. This stale request cannot start a second unwanted pause.
    assert(b.link.setPaused(true));
    const delayed=queue.shift();
    assert(host.link.setPaused(true));flush();check(0);
    assert(host.link.setPaused(false));flush();
    deliver(delayed);flush();check(null);
    if(c){
     // Crossing requests are serialized on the host. A forged resume
     // from a different wire still cannot claim the winner's seat.
     assert(b.link.setPaused(true)&&c.link.setPaused(true));
     const first=queue.shift(),winner=queue.shift();
     deliver(winner);
     const state=queue.find(m=>m.to===1&&m.packet[0]==='pause').packet[2];
     first.packet[2]=[false,state[1]];deliver(first);flush();check(2);
     assert(c.link.setPaused(false));flush();check(null);
     assert(c.link.setPaused(true)&&b.link.setPaused(true));flush();check(2);
     assert(c.link.setPaused(false));flush();check(null);
    }
    if(online){
     // The first ACK never reaches the owner. Re-entry restores both
     // the pause and the ability of that same guest to resume it.
     assert(b.link.setPaused(true));deliver(queue.shift());
     const ack=queue.findIndex(m=>m.to===1&&m.packet[0]==='pause');assert(ack>=0);
     queue.splice(ack,1);flush();cut(1);restore(1);check(1);
     if(seats===4){
      cut(2);cut(3);check(1,true);
      restore(2);check(1,true);restore(3);check(1);
     }
     cut(1);check(1,true);restore(1);check(1);
     assert(b.link.setPaused(false));flush();check(null);
     assert(host.link.setPaused(true));flush();
     cut(1);check(0,true);restore(1);check(0);
     assert(host.link.setPaused(false));flush();check(null);
     if(c){
      // A third person's request crosses a network-only hold. The
      // host rejects it and releases the hold once all peers recover.
      assert(c.link.setPaused(true));cut(1);check(null,true);
      restore(1);check(null);
     }
    }
    console.log('OK ·',online?'Internet':'LAN',seats,'seats · exclusive pause, simultaneous requests and resume');
   }finally{close()}
  }
 }
})().catch(err=>{console.error(err);process.exitCode=1});
