/* node relay/test_online.cjs (Node 22+). A real Python relay and two WebSocket
 * clients on loopback. Only the Android endpoint and the TLS hop are replaced. */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {setTimeout:sleep}=require('node:timers/promises');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const endpoint='wss://relay.example/room';
const WebSocketClient=globalThis.WebSocket;
const clean=v=>JSON.parse(JSON.stringify(v));
let server,port,stderr='',startup='',startupError;
const sockets=new Set();
async function until(predicate,description,timeout=5000){
 const untilTime=Date.now()+timeout;
 while(!predicate()){
  if(startupError)throw startupError;
  if(server&&(server.exitCode!==null||server.signalCode))throw Error('Relay stopped · '+stderr);
  if(Date.now()>untilTime)throw Error('Timeout · '+description+' '+stderr);
  await sleep(12);
 }
}
async function boot(){
 if(process.env.UT_TEST_RELAY_PORT){
  port=Number(process.env.UT_TEST_RELAY_PORT);
  assert(Number.isInteger(port)&&port>0&&port<65536);
 }else{
  server=spawn('python3',['-u','relay/server.py'],{cwd:root,env:{...process.env,PORT:'0',HOST:'127.0.0.1'},
   stdio:['ignore','pipe','pipe']});
  server.on('error',e=>{startupError=e});
  server.stderr.on('data',data=>{stderr=(stderr+data).slice(-600)});
  server.stdout.on('data',data=>{
   if(port)return;
   startup=(startup+data).slice(-400);
   const report=startup.match(/Relay pronto sulla porta (\d+)\r?\n/);
   if(report)port=Number(report[1]);
  });
  await until(()=>port,'python relay startup');
 }
 const response=await fetch('http://127.0.0.1:'+port+'/healthz',{
  redirect:'error',signal:AbortSignal.timeout(3000)
 });
 assert.equal(response.status,200);assert.equal((await response.text()).trim(),'ok');
}
function phone(variant="A"){
 const p={addresses:[],waiting:null,role:null,setup:null,begun:0,pauses:[],results:[],errors:[],inputs:[],frames:[]};
 // Test the production WSS selection before redirecting the transport to the
 // isolated relay. No public socket is opened.
 function WebSocket(url,protocols){
  assert.equal(String(url),endpoint);
  const local='ws://127.0.0.1:'+port+'/room';
  const socket=protocols===undefined?new WebSocketClient(local):new WebSocketClient(local,protocols);
  sockets.add(socket);socket.addEventListener('close',()=>sockets.delete(socket),{once:true});
  p.addresses.push(String(url));p.socket=socket;
  const send=socket.send.bind(socket);
  socket.send=text=>{
   if(p.drop&&p.drop===JSON.parse(text)[0]){p.drop=null;socket.close();return}
   send(text);
  };
  return socket;
 }
 Object.setPrototypeOf(WebSocket,WebSocketClient);
 const env={ArcCombat:{variant},TurnoLAN:{relayUrl:()=>endpoint},WebSocket,URL,console,performance,
  setTimeout,clearTimeout,setInterval,clearInterval,crypto:globalThis.crypto,TextEncoder,TextDecoder};
 env.window=env;
 const ctx=vm.createContext(env);
 for(const file of ['custom-hero.js','coop-link.js','coop-relay.js']){
  const code=fs.readFileSync(path.join(root,'build_apk/assets',file),'utf8');
  vm.runInContext(code,ctx,{filename:file});
 }
 p.appearance={...ctx.UTCustom.defaults,shirt:variant==='B'?2:5,chain:1};
 ctx.ArcEconomy={customHero:p.appearance};
 p.relay=ctx.UTRelay;assert(p.relay?.available());
 p.link=ctx.UTCoop.create({
  loadout(){return p.loadout},
  status(kind,data){
   if(kind==='lobby')p.lobby=clean(data);
   if(kind==='waiting')p.waiting=clean(data);
   if(kind==='reconnecting')p.seconds=data.seconds;
   if(kind==='restored')p.restored=(p.restored||0)+1;
   if(kind==='connected'){p.role=data.host?'host':'guest';p.stage=data.level}
   if(kind==='ready')p.vote=clean(data);
  },
  async load(meta){p.setup=clean(meta);if(!meta.host)await sleep(70)},
  begin(){p.begun++},
  input(a,seat){p.inputs.push(clean(a));(p.seats??=[]).push(seat)},
  frame(f,snap){p.frames.push(clean(f));if(snap)p.snapped=true;return true},
  snapshot(){return {test:'full-state',hp:50,level:p.stage}},
  pause(on){p.pauses.push(on)},
  finish(won,stats){p.results.push([won,clean(stats)])},
  closed(msg){p.errors.push(msg)}
 });
 return p;
}
async function connect(a,b,level=1,leader='salo',partner='aaron'){
 assert(a.link.host(leader,a.relay,level));
 await until(()=>a.waiting||a.errors.length,'waiting for room code');
 assert.deepEqual(a.errors,[]);
 const {online,code,ip}=a.waiting;
 assert.equal(online,true);assert.match(code,/^\d{8}$/);assert.equal(ip,'');
 assert(b.link.join('',code,partner,b.relay));
 await until(()=>a.begun&&b.begun||a.errors.length||b.errors.length,'handshake and ready barrier');
 assert.deepEqual([a.errors,b.errors],[[],[]]);
 assert.deepEqual([a.role,b.role,a.begun,b.begun],['host','guest',1,1]);
 assert(a.link.playing&&b.link.playing);
 assert(a.setup.host&&!b.setup.host);
 assert.deepEqual([a.stage,b.stage,a.setup.level,b.setup.level],[level,level,level,level]);
 assert(Number.isInteger(a.setup.seed)&&a.setup.seed===b.setup.seed);
 assert.deepEqual([a.setup.mateId,b.setup.mateId],[partner,leader]);
 assert.deepEqual([a.addresses,b.addresses],[[endpoint],[endpoint]]);
}
async function run(){
 assert.equal(typeof WebSocketClient,'function','Use Node 22 or later with native WebSocket support');
 const peers=[];
 try{
  await boot();
  if(process.argv.includes('--squad')){
   for(const count of [3,4])await squad(peers,count);
   return;
  }
  const a=phone(),b=phone();peers.push(a,b);
  await connect(a,b);
  const inputs=[],frames=[];
  for(let i=0;i<6;i++){
   const input=[i/10,0,.25,0,1,0,0,0,0,0,1,4,0];
   const frame={s:[i,12],entities:{t:i+1,v:2,b:[1,3],a:Array(20).fill(Array(40).fill(100+i))}};
   inputs.push(input);frames.push(frame);
   assert(b.link.sendInput(input));assert(a.link.sendFrame(frame));
   await sleep(50);
  }
  await until(()=>a.inputs.length===6&&b.frames.length===6,'bidirectional exchange');
  assert.deepEqual(a.inputs,inputs);assert.deepEqual(b.frames,frames);
  assert(!a.frames.length&&!b.inputs.length);
  // The old two-second queue timeout looked exactly like a player leaving.
  // Force pressure on the real transport without slowing down the relay.
  assert(a.relay.stats().server&&b.relay.stats().server);
  const primary=a.socket,untilDrain=performance.now()+2400;
  Object.defineProperty(primary,'bufferedAmount',{configurable:true,get:()=>40960});
  while(performance.now()<untilDrain){
   assert(!a.link.sendFrame({congested:true}));
   assert(b.link.sendInput(inputs[0]));await sleep(50);
  }
  delete primary.bufferedAmount;
  assert.equal(primary,a.socket);
  assert(a.link.sendFrame({latest:true}));
  await until(()=>b.frames.at(-1)?.latest,'first update after congestion');
  assert.equal(b.frames.length,frames.length+1);
  assert(!a.errors.length&&!b.errors.length);
  assert.equal(a.relay.stats().resumes,0);
  console.log('OK · 2.4 s mobile queue delay, current frame only, same connection');
  assert(b.link.setPaused(true));
  await until(()=>a.link.paused&&b.link.paused,'guest pause');
  assert(!b.link.sendInput(inputs[0])&&!a.link.sendFrame(frames[0]));
  assert(!a.link.setPaused(false));assert(b.link.setPaused(false));
  await until(()=>!b.link.paused&&!a.link.paused,'guest resume');
  assert.deepEqual(a.pauses,[true,false]);assert.deepEqual(b.pauses,a.pauses);
  const stats={kills:12,score:0,level:1,mode:'coop',personalKills:8,mateKills:4,rescues:2,mateRescues:1};
  const mirrored=r=>({...r,personalKills:r.mateKills,mateKills:r.personalKills,rescues:r.mateRescues,mateRescues:r.rescues});
  assert(!b.link.end(true,stats));assert(a.link.end(true,stats));
  await until(()=>b.results.length,'shared result');
  assert.deepEqual(a.results,[[true,stats]]);assert.deepEqual(a.results.map(([won,score])=>[won,mirrored(score)]),b.results);
  const players=[a,b];
  const quotas=[12,24,36,42,48,54,60,66,72,72,77,82,86];
  // Defeat, then retry aboard the ship. Keep the same two sockets throughout.
  const stages=[2,3,4,5,6,6,7,8,9,10,11,12,13];
  for(const [i,stage] of stages.entries()){
   const first=players[i%2],other=players[1-i%2],retry=stage===stages[i-1];
   const previous=a.setup.seed;
   assert(first.link.next()&&!first.link.next());
   await until(()=>other.vote?.peer&&!other.vote.local,'peer confirmation');
   assert(!first.link.playing&&!other.link.playing);
   assert(other.link.next());
   await until(()=>a.begun===i+2&&b.begun===i+2,'next ready barrier');
   assert(a.link.playing&&b.link.playing&&a.setup.seed===b.setup.seed&&a.setup.seed!==previous);
   for(const p of players){
    assert.equal(p.stage,stage);assert.equal(p.setup.level,stage);
    assert.equal(p.setup.continuing,!retry);assert.equal(p.addresses.length,1);
    assert(!p.errors.length);p.vote=null;
   }
   const won=stage!==stages[i+1];
   const kills=won?quotas[stage-1]:2;
   assert(a.link.end(won,{...stats,level:stage,kills,personalKills:kills-1,mateKills:1}));
   await until(()=>b.results.length===i+2,'level '+stage+' result');
   assert.deepEqual(a.results.map(([won,score])=>[won,mirrored(score)]),b.results);
  }
  assert(!a.link.next()&&!b.link.next());
  b.link.leave();await until(()=>!a.link.active,'room closed at end');
  assert(!a.errors.length&&!b.errors.length);
  const c=phone(),d=phone();peers.push(c,d);
  await connect(c,d,10,'skanderbeg','salo');
  const wave={entities:{v:2,l:10,t:1,f:[[0,-55,114,-525,0,275,1]],e:[[1,16,0,1,-55,114,-800]]}};
  assert(c.link.sendFrame(wave));
  await until(()=>d.frames.length===1,'sword wave over relay');
  assert.deepEqual(d.frames[0],wave);c.link.leave();
  await until(()=>d.errors.length,'partner leaves during play');
  assert.equal(d.errors.length,1);assert(!d.link.active&&!d.link.playing);
  const e=phone(),f=phone();peers.push(e,f);
  await connect(e,f,12,'edo','skanderbeg');
  assert(e.link.end(true,{...stats,level:12,kills:quotas[11],personalKills:quotas[11]-4}));
  await until(()=>f.results.length,'penultimate level result');
  assert(f.link.next());
  await until(()=>e.vote?.peer,'ready at result');
  e.link.leave();
  await until(()=>f.errors.length,'partner leaves at result');
  assert(!f.link.active&&!f.link.next());
  const g=phone('B'),h=phone('A');peers.push(g,h);
  await connect(g,h,13);
  assert.equal(h.setup.variant,'B');
  h.socket.close();
  await until(()=>g.seconds&&h.seconds,'suspended room on guest drop');
  assert(g.link.paused&&h.link.paused);
  assert(!g.link.sendFrame({})&&!h.link.sendInput(inputs[0]));
  await until(()=>g.restored===1&&h.restored===1,'full sync on guest reconnect');
  assert(h.snapped);
  assert.deepEqual(h.frames.at(-1),{test:'full-state',hp:50,level:13});
  assert(!g.link.paused&&!h.link.paused);
  assert(g.link.setPaused(true));
  await until(()=>h.link.paused,'shared pause before host drop');
  g.socket.close();
  await until(()=>g.restored===2&&h.restored===2,'sync on host reconnect');
  assert(g.link.paused&&h.link.paused);
  assert(g.link.setPaused(false));
  await until(()=>!h.link.paused,'reset pause after return');
  g.socket.close();h.socket.close();
  await until(()=>g.restored===3&&h.restored===3,'both phones reconnect');
  assert(!g.link.paused&&!h.link.paused);
  g.drop='end';
  const final={...stats,level:13,kills:58,personalKills:54};
  assert(g.link.end(true,final));
  await until(()=>h.results.length===1&&h.restored===4,'replay dropped end packet');
  assert.deepEqual(g.results,[[true,final]]);assert.deepEqual(h.results,[[true,mirrored(final)]]);
  assert(!g.errors.length&&!h.errors.length);
  g.link.leave();h.link.leave();
  const i=phone(),j=phone('B');peers.push(i,j);
  await connect(i,j,1,'custom','custom');
  assert.deepEqual(i.setup.mateCustom,j.appearance);
  assert.deepEqual(j.setup.mateCustom,i.appearance);
  assert(i.link.end(true,stats));
  await until(()=>j.results.length,'result before rematch');
  assert(j.link.next());
  await until(()=>i.vote?.peer,'ready while result visible');
  i.drop='advance';
  assert(i.link.next());
  await until(()=>i.begun===2&&j.begun===2,'advance restored');
  assert.equal(i.setup.level,2);assert.equal(j.setup.level,2);
  assert.deepEqual(i.setup.mateCustom,j.appearance);
  assert.deepEqual(j.setup.mateCustom,i.appearance);
  assert(!i.errors.length&&!j.errors.length);
  console.log('OK · guest and host disconnects, simultaneous network change, manual pause, resync, lost end and advance, variant B and rescues');
  console.log('OK · real loopback WebSockets, WSS endpoint selection, 13 levels in one room, retry, input, frames, pause, finish and disconnect');
 }finally{
  for(const p of peers)p.link.leave();
  for(const ws of sockets)ws.close();
  if(server&&server.pid&&server.exitCode===null&&!server.signalCode){
   const done=once(server,'exit');
   server.kill();
   const guard=setTimeout(()=>server.kill('SIGKILL'),1500);
   try{await done}finally{clearTimeout(guard)}
  }
 }
}
run().catch(e=>{console.error(e);process.exitCode=1});

// Separate invocation to stay below the per-IP connection limit in CI.
// node relay/test_online.cjs --squad, same unmodified two-socket server.
async function squad(peers,count){
 const team=Array.from({length:count},()=>phone());
 peers.push(...team);
 const a=team[0],guests=team.slice(1),heroes=['salo','custom','skanderbeg','aaron'];
 for(const [seat,p] of team.entries())p.loadout={
  boosts:{speed:seat,damage:4-seat,reload:0},skTier:3,saw:seat===1};
 assert(a.link.host(heroes[0],a.relay,10,count));
 await until(()=>a.waiting,'all guest invitations');
 assert.equal(a.waiting.joined,1);
 const codes=a.waiting.codes;
 assert.equal(new Set(codes).size,count-1);
 for(let i=count-1;i>0;i--){
  const p=team[i];
  assert(p.link.join('',codes[i-1],heroes[i],p.relay));
  if(i>1){
   await until(()=>a.waiting.joined===count-i+1&&p.lobby,'lobby');
   assert(a.waiting.taken[i-1]);assert.equal(p.lobby.count,count);
   assert(team.every(g=>!g.begun));
  }
 }
 await until(()=>team.every(p=>p.begun===1),'squad loading barrier');
 for(const [seat,p] of team.entries()){
  assert.equal(p.setup.seat,seat);
  assert.deepEqual(p.setup.roster.map(x=>x.id),heroes.slice(0,count));
  assert.deepEqual(p.setup.roster,a.setup.roster);
  assert.deepEqual(p.setup.roster[1].custom,team[1].appearance);
  assert.equal(p.setup.roster[2].skTier,3);assert.equal(p.setup.roster[1].saw,true);
  assert.equal(p.setup.roster[seat].boosts.speed,seat);
 }
 const input=i=>[i/10,0,.25,0,1,0,0,0,0,0,1,4,0];
 const frames=Array.from({length:20},(_,i)=>({t:i+1,sample:'1,'.repeat(8192)}));
 for(const frame of frames){
  for(const [i,p] of guests.entries())assert(p.link.sendInput(input(i+1)));
  assert(a.link.sendFrame(frame));await sleep(50);
 }
 await until(()=>guests.every(p=>p.frames.length===frames.length)&&a.inputs.length===guests.length*frames.length,'squad exchange');
 for(const p of guests)assert.deepEqual(p.frames,frames);
 a.inputs.forEach((v,i)=>assert.deepEqual(v,input(a.seats[i])));
 assert(team[2].link.setPaused(true));
 await until(()=>team.every(p=>p.link.paused),'remote pause');
 assert(!a.link.setPaused(false));assert(team[2].link.setPaused(false));
 await until(()=>team.every(p=>!p.link.paused),'resume all');
 // Healthy channels pause together; the affected one receives a full snapshot.
 team[1].socket.close();
 await until(()=>team.every(p=>p.link.paused),'temporary network outage');
 await until(()=>team[1].snapped&&team.every(p=>!p.link.paused),'guest sync');
 if(count===4){
  team[2].socket.close();team[3].socket.close();
  await until(()=>team[2].snapped&&team[3].snapped&&team.every(p=>!p.link.paused),'simultaneous recovery');
 }
 const total=72+10*(count-2);
 const stats=team.map((_,seat)=>({level:10,kills:total,mode:'coop',score:420,personalKills:seat?1:total-count+1,
  mateKills:seat?total-1:count-1,rescues:seat===2?1:0,mateRescues:seat===2?0:1}));
 assert(a.link.end(true,stats));
 await until(()=>guests.every(p=>p.results.length),'individual stats');
 for(const [i,p] of team.entries())assert.deepEqual(p.results,[[true,stats[i]]]);
 team[1].loadout.saw=false;
 for(const p of team.slice(0,-1))assert(p.link.next());
 await sleep(100);assert(team.every(p=>p.begun===1));
 assert(team.at(-1).link.next());
 await until(()=>team.every(p=>p.begun===2),'full ready barrier');
 for(const p of team){
  assert.equal(p.setup.level,11);assert.equal(p.setup.roster[1].saw,false);assert.deepEqual(p.errors,[]);
  p.link.leave();
 }
 console.log('OK · real loopback sockets, '+count+' players, per-seat codes, 20 × 16 KiB, pause, recovery, stats, consumable and next level');
}
