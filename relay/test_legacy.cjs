/* node relay/test_legacy.cjs [--soak|--outages] (Node 22+).
 * Real WebSockets on loopback. Force the v1 create/join path in a fresh
 * Python subprocess per scenario. UT_LEGACY_SERVER may point to a local
 * copy of the pre-ticket server to exercise that exact revision. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {setTimeout:sleep}=require('node:timers/promises');
const scripts=['coop-link','coop-relay'].map(name=>new vm.Script(
 fs.readFileSync(path.resolve(__dirname,'../build_apk/assets',name+'.js'),'utf8'),{filename:name+'.js'}));
const endpoint='wss://relay.example/room';
const copy=o=>JSON.parse(JSON.stringify(o));
const frame=seq=>({seq,poses:[5,9],sample:'0123456789'.repeat(320)});
const input=seat=>[seat/10,0,.12,0,1,1,0,0,0,0,1,5,0];
const snapshot={hp:87,score:9150,kills:7,time:42,world:{fallen:[3,7]}};
const old=process.env.UT_LEGACY_SERVER;
async function scenario(kind,count=2,offlineMs=0){
 const args=old?[path.resolve(old)]:['-c','import asyncio,server; server.modern_hello=lambda _:False; asyncio.run(server.main())'];
 const server=spawn('python3',['-B','-u',...args],{cwd:__dirname,env:{...process.env,HOST:'127.0.0.1',PORT:'0'},
  stdio:['ignore','pipe','pipe']});
 let port=0,stderr='',startupError;
 const team=[],sockets=new Set(),guests=count-1;
 server.stdout.on('data',data=>{port=Number(String(data).match(/Relay pronto sulla porta (\d+)/)?.[1])||port});
 server.stderr.on('data',data=>{stderr=(stderr+data).slice(-600)});
 server.on('error',e=>{startupError=e});
 function healthy(){
  if(startupError)throw startupError;
  if(server.exitCode!==null||server.signalCode)throw Error('Relay exited '+stderr);
  for(const p of team)assert.deepEqual(p.errors,[],kind+' seat '+p.seat+' disconnected');
 }
 async function wait(ok,message,timeout=6000,allowLeave=false){
  const limit=performance.now()+timeout;
  while(!ok()){
   if(!allowLeave)healthy();
   if(performance.now()>limit)throw Error(kind+' timeout: '+message+' '+stderr);
   await sleep(12);
  }
  if(!allowLeave)healthy();
 }
 function phone(seat){
  const p={seat,connections:[],errors:[],started:0,waiting:0,recovered:0,recovering:0,pauses:[],
   snapshots:[],frames:0,loaded:0,results:[],received:Array(count).fill(0),tickets:0,listeners:0};
  function Socket(url){
   assert.equal(url,endpoint);
   // All clients share the same loopback IP and connection budget. Simulate
   // just one phone being offline, including retries made during the gap.
   if(performance.now()<p.offlineUntil)throw Error('Network temporarily unavailable');
   const ws=new globalThis.WebSocket('ws://127.0.0.1:'+port+'/room');
   p.connections.push(ws);sockets.add(ws);
   ws.addEventListener('close',()=>sockets.delete(ws));
   ws.addEventListener('message',e=>{
    if(e.data[0]!=='{')return;
    const type=JSON.parse(e.data).event;
    if(type==='ticket')p.tickets++;
    if(type==='waiting')p.listeners++;
   });
   const send=ws.send.bind(ws);
   ws.send=text=>{
    if(p.drop&&text.startsWith('["'+p.drop+'",')){p.drop=null;ws.close();return}
    send(text);
   };
   return ws;
  }
  Object.setPrototypeOf(Socket,globalThis.WebSocket);
  const env={TurnoLAN:{relayUrl:()=>endpoint},WebSocket:Socket,URL,console,performance,
   setTimeout,clearTimeout,setInterval,clearInterval,crypto:globalThis.crypto,TextEncoder,TextDecoder};
  env.window=env;
  const ctx=vm.createContext(env);
  for(const s of scripts)s.runInContext(ctx);
  p.relay=ctx.UTRelay;
  p.link=ctx.UTCoop.create({
   status(event,d){
    if(event==='waiting'){p.codes=copy(d.codes);p.waiting++}
    if(event==='reconnecting')p.recovering++;
    if(event==='restored')p.recovered++;
   },
   load(d){p.loaded++;p.seed=d.seed;p.slot=d.seat},
   begin(){p.started++},
   pause(on){p.pauses.push(on)},
   input(data,from){assert.deepEqual(copy(data),input(from));p.received[from]++;return true},
   frame(data,snap){if(snap)p.snapshots.push(copy(data));else {p.last=data.seq;p.frames++}return true},
   snapshot(){return snapshot},
   finish(won,d){p.results.push([won,copy(d)])},
   closed(msg){p.errors.push(msg)}
  });
  return p;
 }
 try{
  await wait(()=>port,'relay boot');
  for(let i=0;i<count;i++)team.push(phone(i));
  const [host,...others]=team;
  const dropped=others.at(-1);
  assert(host.link.host('edo',host.relay,1,count));
  await wait(()=>host.codes,'initial room');
  for(const p of others)assert(p.link.join('',host.codes[p.seat-1],'salo',p.relay));
  await wait(()=>team.every(p=>p.started),'live');
  const invites=team.map(p=>p.waiting);
  assert.equal(team.filter(p=>p.codes).length,1);
  // One reserve on each end of each original link. They may not replace
  // the public room code in the lobby or consume extra roster slots.
  await wait(()=>team.every(p=>p.listeners>=(p.seat?1:2*guests)),'private reserves');
  await sleep(240);
  assert.equal(sockets.size,4*guests);
  assert(team.every(p=>!p.tickets),'requires a v1 relay without tickets');
  let seq=0;
  async function exchange(){
   assert(host.link.sendFrame(frame(++seq)));
   for(const p of others)assert(p.link.sendInput(input(p.seat)));
   await wait(()=>others.every(p=>p.last===seq&&host.received[p.seat]===seq),'two-way exchange');
  }
  await exchange();
  async function lose(p,all){
   const keepPaused=kind==='host';
   if(keepPaused){
    assert(host.link.setPaused(true));
    await wait(()=>team.every(q=>q.link.paused),'manual pause');
   }
   const before=host.recovered,other=dropped.recovered;
   const hit=p===host?others:[p],start=performance.now();
   const n=hit.map(q=>q.snapshots.length);
   p.offlineUntil=start+offlineMs;
   for(const ws of all?p.connections:[p.connections[0]])if(ws.readyState===1)ws.close();
   await wait(()=>host.recovered>before&&dropped.recovered>other&&team.every(q=>q.link.paused===keepPaused),'full sync',offlineMs?33000:15000);
   for(const [i,q] of hit.entries()){
    assert.equal(q.snapshots.length,n[i]+1);
    assert.deepEqual(q.snapshots.at(-1),snapshot);
   }
   for(const q of team){
    assert(q.link.active&&q.link.playing&&q.link.paused===keepPaused);
    assert.equal(q.loaded,1);assert.equal(q.started,1);
    assert.equal(q.seat,q.slot);assert.equal(q.seed,host.seed);
    assert.equal(q.waiting,invites[q.seat]);
    assert(q.pauses.includes(true)&&q.pauses.at(-1)===keepPaused);
   }
   if(keepPaused){
    assert(host.link.setPaused(false));
    await wait(()=>team.every(q=>!q.link.paused),'manual resume');
   }
   await exchange();
   console.log(kind,'·',p.seat?'guest':'host',all?'all sockets':'main socket','recovered ms',Math.round(performance.now()-start));
  }
  if(kind==='end'){
   const stats={kills:12,score:0,level:1,mode:'coop',personalKills:8,mateKills:4,rescues:0,mateRescues:0};
   host.drop='end';assert(host.link.end(true,stats));
   await wait(()=>host.recovered&&dropped.recovered&&dropped.results.length,'result replay',15000);
   assert.equal(host.drop,null);
   assert.deepEqual(host.results,[[true,stats]]);
   assert.deepEqual(dropped.results,[[true,{...stats,personalKills:4,mateKills:8}]]);
  }else if(kind==='soak'){
   const start=performance.now();
   let lost=0;
   while(performance.now()-start<155000){
    const t=performance.now()-start;
    if(!lost&&t>=65000){await lose(dropped,true);lost++}
    else if(lost===1&&t>=123000){await lose(host,true);lost++}
    await exchange();await sleep(45);
   }
   assert.equal(lost,2);assert(seq>=2000);
   console.log('Sustained exchange seconds',Math.round((performance.now()-start)/1000),'frames per guest',seq);
  }else await lose(kind==='host'?host:dropped,kind!=='primary');
  healthy();
  // Intentional leave should never initiate another automatic takeover.
  const recovered=host.recovered;
  dropped.link.leave();
  await wait(()=>host.errors.length,'explicit leave',4000,true);
  assert.equal(host.errors.length,1);assert(!host.link.active);assert.equal(host.recovered,recovered);
  await wait(()=>sockets.size===0,'close primary and reserve sockets',4000,true);
  console.log('OK · v1 no tickets ·',count,'players ·',kind);
 }finally{
  for(const p of team)p.link.leave();
  for(const ws of sockets)ws.close();
  if(server.pid&&server.exitCode===null&&server.signalCode===null){
   const done=once(server,'exit');
   server.kill();await done;
  }
 }
}
(async()=>{
 if(process.argv.includes('--outages')){
  await scenario('host',4,3600);
  return scenario('guest',2,18100);
 }
 if(process.argv.includes('--soak'))return scenario('soak',4);
 for(const kind of ['primary','guest','host','end'])await scenario(kind);
 await scenario('squad',4);
})().catch(err=>{console.error(err);process.exitCode=1});
