/* node relay/test_standby.cjs
 * Deterministic WebSocket and timer fixture for the actual client. No sockets
 * leave the process. test_legacy.cjs covers the Python relay over loopback. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=new vm.Script(fs.readFileSync(path.resolve(__dirname,'../build_apk/assets/coop-relay.js'),'utf8'));
const endpoint='wss://relay.example/room';
function match(count=2,tickets=false){
 let clock=0,next=0,id=0,peak=0,expired=0,peakStarts=0;
 const jobs=new Map(),lobby=new Map(),starts=[],connections=new Set();
 const plan=(fn,ms=0)=>{jobs.set(++id,{at:clock+ms,fn});return id};
 function advance(ms){
  const limit=clock+ms;
  for(;;){
   let chosen,first;
   for(const [key,q] of jobs)if(q.at<=limit&&(!first||q.at<first.at)){chosen=key;first=q}
   if(!first)break;
   jobs.delete(chosen);clock=first.at;first.fn();
  }
  clock=limit;
 }
 const rules={blockAck:false,dropOffer:false,deny:0};
 function open(owner){
  if(owner.offline)throw Error('offline');
  while(starts.length&&starts[0]<=clock-60000)starts.shift();
  starts.push(clock);
  peakStarts=Math.max(peakStarts,starts.length);
  assert(starts.length<=20,'shared admission budget exhausted');
  const w={
   owner,readyState:0,bufferedAmount:0,peer:null,code:null,closedAt:null,
   emit(data){if(this.readyState===1)this.onmessage?.({data:JSON.stringify(data)})},
   close(){
    if(w.readyState===3)return;
    w.readyState=3;w.closedAt=clock;connections.delete(w);
    if(w.code)lobby.delete(w.code);
    plan(()=>w.onclose?.({code:1006}),1);
    if(!tickets&&w.peer)w.peer.close();
   },
   send(text){
    assert.equal(w.readyState,1);
    const m=JSON.parse(text);
    if(m.action==='create'){
     if(rules.deny){rules.deny--;plan(()=>w.emit({event:'error',message:'Server occupato.'}),2);return}
     const code=String(10000000+(++next)*997);
     w.code=code;lobby.set(code,w);
     plan(()=>w.emit({event:'waiting',code}),2);
     // A proxy closes an idle invitation even if the Python TTL is higher.
     plan(()=>{if(lobby.has(code)){expired++;w.close()}},272000);
    }else if(m.action==='join'){
     const listener=lobby.get(m.code);
     if(!listener)return plan(()=>w.emit({event:'error',message:'Stanza inesistente o scaduta.'}),2);
     lobby.delete(m.code);listener.peer=w;w.peer=listener;
     plan(()=>{
      listener.emit({event:'connected',role:'host'});w.emit({event:'connected',role:'guest'});
      if(tickets){
       listener.emit({event:'ticket',ticket:'a'.repeat(64)});
       w.emit({event:'ticket',ticket:'b'.repeat(64)});
      }
     },2);
    }else if(m.action==='resume'){
     assert(tickets);assert.equal(m.version,2);assert.equal(m.ticket,'b'.repeat(64));
     plan(()=>w.emit({event:'sync',id:1,ms:24000}),2);
    }else if(m.action==='sync'){
     assert.equal(m.id,1);plan(()=>w.emit({event:'resumed'}),2);
    }else if(m.action==='leave'){
     assert(tickets);
    }else{
     assert(Array.isArray(m));
     if(m[0]==='~slot'&&(m.length===2&&rules.blockAck||m.length===4&&rules.dropOffer))return;
     plan(()=>w.peer?.emit(m),10);
    }
   }
  };
  connections.add(w);peak=Math.max(peak,connections.size);
  assert(connections.size<=16,'shared socket budget exhausted');
  plan(()=>{if(w.readyState===0){w.readyState=1;w.onopen?.()}},2);
  return w;
 }
 function phone(){
  const p={codes:[],handlers:new Set(),events:[],offline:false};
  const env={TurnoLAN:{relayUrl:()=>endpoint},UTCoop:{receive(kind,data,seat){
   if(kind==='waiting')p.codes[seat-1]=JSON.parse(data).code;
   p.events.push(kind);
  }},performance:{now:()=>clock},crypto:globalThis.crypto,
   addEventListener:(k,fn)=>{if(k==='online')p.handlers.add(fn)},
   removeEventListener:(k,fn)=>{if(k==='online')p.handlers.delete(fn)},
   setTimeout:plan,clearTimeout:i=>jobs.delete(i),
   WebSocket:function(url){assert.equal(url,endpoint);return open(p)}};
  env.window=env;source.runInNewContext(env);
  p.relay=env.UTRelay;
  p.online=()=>{p.offline=false;for(const f of p.handlers)f()};
  p.waiting=()=>Array.from(lobby.values()).filter(w=>w.owner===p);
  p.main=()=>Array.from(connections).find(w=>w.owner===p&&w.peer);
  p.drop=()=>{for(const w of [...connections])if(w.owner===p)w.close()};
  return p;
 }
 const team=Array.from({length:count},phone),[host,guest]=team;
 assert(host.relay.hostSquad(count));advance(20);
 for(let i=1;i<count;i++)assert(team[i].relay.join('',host.codes[i-1]));
 advance(20);
 for(const p of team)p.relay.playing(count);
 advance(580);
 const check=()=>{
  for(const p of team){
   assert(!p.events.includes('closed'));
   const stats=p.relay.stats();assert.equal(stats.ready,stats.connections);
  }
 };
 check();
 function close(){
  for(const p of team){p.relay.close();assert.equal(p.handlers.size,0)}
  advance(600000);
  assert.equal(connections.size,0);assert.equal(jobs.size,0);
 }
 function restored(){
  for(const p of team){
   assert(!p.events.includes('closed'));assert.equal(p.events.filter(k=>k==='resumed').length,1);
  }
 }
 return {host,guest,team,rules,advance,close,check,restored,metrics:()=>({peak,peakStarts,expired})};
}

// A full match longer than several invitation lifetimes. No gameplay or
// keepalive packets are needed for a successful two-sided handoff.
for(const count of [2,4]){
 const m=match(count),old=m.team.map(p=>p.waiting());
 for(let i=0;i<9000;i++){m.advance(100);m.check()}
 const {peak,peakStarts,expired}=m.metrics();assert.equal(expired,0);
 const ends=old.map(row=>row.map(w=>w.closedAt));
 assert(ends[0].every(t=>t>60000&&t<165000));
 assert(ends.slice(1).flat().every(t=>t>180000&&t<245000));
 for(const p of m.team)assert(!p.events.includes('reconnecting'));
 assert(peak>4*(count-1));m.close();
 console.log('OK · 900 virtual seconds, 272 s idle cutoff',{count,peak,peakStarts,expired});
}
// Interrupt a handoff while the peer has the old code or the new one.
for(const missing of ['dropOffer','blockAck']){
 const m=match(),old=m.host.waiting()[0];
 m.rules[missing]=true;m.advance(117000);
 assert.equal(m.host.waiting().length,2);
 assert.equal(old.readyState,1);
 m.guest.drop();m.advance(1000);m.restored();m.close();
}
// A failed registration preserves the active invitation. A queued sample
// receipt also confirms the replacement for peers without short slot ACKs.
{
 const m=match(),old=m.host.waiting()[0];
 m.rules.deny=1;m.rules.blockAck=true;m.advance(117000);m.check();
 assert.equal(old.readyState,1);assert.equal(m.host.waiting().length,1);
 m.advance(3000);assert.equal(m.host.waiting().length,2);
 for(let i=1;i<=4;i++)assert(m.host.relay.send(JSON.stringify(['frame',i,{},1])));
 m.advance(40);m.check();assert.equal(old.readyState,3);m.close();
}
// If a new invitation dies before confirmation, roll back to the old one.
{
 const m=match(),old=m.host.waiting()[0];m.rules.blockAck=true;m.advance(117000);
 m.host.waiting().find(w=>w!==old).close();m.advance(80);
 m.check();assert.equal(old.readyState,1);m.guest.drop();m.advance(750);
 m.restored();m.close();
}
// Losing only the spares never freezes the game. At the observed 272 s
// boundary a single phone can still rejoin through the replacement.
{
 const m=match();
 for(const p of m.team)p.waiting()[0].close();
 m.advance(100);for(const p of m.team)assert.equal(p.relay.stats().ready,0);
 m.advance(3000);m.check();
 for(const p of m.team)assert(!p.events.includes('reconnecting'));
 m.advance(268900);m.guest.drop();m.advance(800);m.restored();m.close();
}
// An Android network restoration event interrupts backoff without duplicating
// a sent request. It also works on the ticket route without private listeners.
for(const tickets of [false,true]){
 const m=match(2,tickets);
 if(tickets)assert(!m.host.waiting().length&&!m.guest.waiting().length);
 m.guest.offline=true;m.guest.drop();m.advance(10000);
 assert(!m.guest.events.includes('resumed'));
 m.guest.online();m.advance(400);assert.equal(m.guest.relay.stats().resumes,1);
 if(!tickets)m.restored();
 m.close();
}
console.log('OK · old and new codes, failed registrations, rollback, listener loss, receipt fallback, Android wake v1/v2');
