/* Two separate WebViews and a FIFO bridge. The same suite exercises the
 * explicit online transport in a browser with no native object. */
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const script=fs.readFileSync(path.join(__dirname,'../build_apk/assets/coop-link.js'),'utf8');
const chapters=fs.readFileSync(path.join(__dirname,'../build_apk/assets/checkpoints.js'),'utf8');
const customAppearance=[
 {build:2,skin:3,hair:1,hairColor:2,face:2,shirt:6,jacket:0,trousers:2,shoes:1,chain:1},
 {build:0,skin:1,hair:3,hairColor:4,face:0,shirt:2,jacket:1,trousers:4,shoes:3,chain:0}
];
const ip='192.168.17.7',code='00307261';
const shortFinal=process.argv.includes('--short-final');
const quota=[12,24,36,42,48,54,60,66,72,72,77,82,shortFinal?58:86];
const outcome=(level,won=true)=>({level,score:90,kills:won?quota[level-1]:1,mode:'coop',
 personalKills:won?Math.ceil(quota[level-1]/2):1,mateKills:won?Math.floor(quota[level-1]/2):0,rescues:0,mateRescues:0});
function mirror(stats){
 return {...stats,personalKills:stats.mateKills,mateKills:stats.personalKills,
  rescues:stats.mateRescues,mateRescues:stats.rescues};
}
const controls=x=>[x,0,0,0,0,0,0,0,0,0,1,4,0];
const copy=obj=>JSON.parse(JSON.stringify(obj));
function deferred(){
 let resolve,reject;
 const promise=new Promise((yes,no)=>{resolve=yes;reject=no});
 return {promise,resolve,reject};
}
function pair(online=false,leader='salo',partner='aaron'){
 let clock=0,id=0;
 const jobs=new Map(),queue=[];
 function later(fn,ms,repeat=false){
  jobs.set(++id,{fn,at:clock+ms,period:repeat?ms:0});return id;
 }
 function advance(ms){
  const end=clock+ms;
  while(true){
   let best=null,taskId;
   for(const [key,job] of jobs)if(job.at<=end&&(!best||job.at<best.at)){best=job;taskId=key}
   if(!best)break;
   clock=best.at;
   if(best.period)best.at+=best.period;
   else jobs.delete(taskId);
   best.fn();
  }
  clock=end;
 }
 const peers=[];
 function phone(side){
  const log=[],loaded=deferred(),calls=[],sent=[];
  const endpoint={side,log,loaded,calls,sent,blocked:0};
  const transport={
   host(){calls.push('host')},
   join(addr,key){calls.push([addr,key])},
   close(){calls.push('close')},
   send(text){
    if(endpoint.blocked){endpoint.blocked--;return false}
    sent.push(text);queue.push([1-side,text]);return true;
   }
  };
  const ctx={window:{performance:{now:()=>clock},crypto:{getRandomValues:b=>{b[0]=2741922}}},
   setInterval:(fn,n)=>later(fn,n,true),clearInterval:key=>jobs.delete(key),
   setTimeout:later,clearTimeout:key=>jobs.delete(key)};
  if(!online)ctx.window.TurnoLAN=transport;
  if(shortFinal&&side===0)ctx.window.ArcCombat={variant:'B'};
  if(leader==='custom'||partner==='custom'){
   const custom=fs.readFileSync(path.join(__dirname,'../build_apk/assets/custom-hero.js'),'utf8');
   vm.runInNewContext(custom,ctx);
   ctx.window.ArcEconomy={customHero:customAppearance[side]};
  }
  vm.runInNewContext(chapters,ctx);vm.runInNewContext(script,ctx);
  const api=ctx.window.UTCoop;
  const link=api.create({
   loadout(){return {saw:!!endpoint.saw,launcher:!!endpoint.launcher}},
   status:(key,data)=>log.push([key,copy(data)]),
   load(p){
    log.push(['load',copy(p)]);
    try{endpoint.onLoad?.(p)}catch(err){console.error(err);throw err}
    return endpoint.loaded.promise;
   },
   begin(){log.push(['begin'])},
   snapshot(){return endpoint.game?.snapshot()??{s:[1],entities:[]}},
   frame(data,snap){log.push(['frame',copy(data)]);return endpoint.game?.frame(data,snap)??!endpoint.reject},
   input(data){log.push(['input',copy(data)]);return endpoint.game?.input(data)??!endpoint.reject},
   pause(on){log.push(['pause',on]);endpoint.game?.reset()},
   finish(won,stats){log.push(['finish',won,copy(stats)])},
   closed(msg){log.push(['closed',msg])}
  });
  return Object.assign(endpoint,{link,receive:api.receive,transport:online?transport:undefined,
   entries:key=>log.filter(row=>row[0]===key)});
 }
 const a=phone(0),b=phone(1);peers.push(a,b);
 function flush(){
  let limit=256;
  while(queue.length){assert(--limit>0);const [to,text]=queue.shift();peers[to].receive('data',text)}
 }
 function open(level){
  assert(a.link.host(leader,a.transport,level));
  a.receive('waiting',JSON.stringify(online?{online:true,ip:'',code}:{ip,code}));
  assert(b.link.join(online?'':ip,code,partner,b.transport));
  assert.deepEqual(b.calls,[[online?'':ip,code]]);
  assert.equal(a.entries('waiting')[0][1].code,code);
  assert(!a.link.active&&!b.link.playing);
 }
 function connect(level){
  open(level);a.receive('connected','host');b.receive('connected','guest');
 }
 function shut(){
  a.link.leave();b.link.leave();assert.equal(jobs.size,0,'no leaked heartbeat or retry');
 }
 async function live(level){
  connect(level);flush();
  a.loaded.resolve();b.loaded.resolve();await turn();flush();
  assert(a.link.playing&&b.link.playing);
 }
 return {a,b,queue,open,connect,flush,live,advance,shut};
}
const turn=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 for(const online of [false,true]){
  const {a,b,connect,flush,queue,advance,shut}=pair(online);
  connect();assert(!a.link.playing&&a.link.isHost&&!b.link.isHost);
  flush();
  const variant=shortFinal?'B':'A';
  const roster=['salo','aaron'].map(id=>({id,custom:null,skTier:0,boosts:{damage:0,speed:0,reload:0},saw:false}));
  assert.deepEqual(a.entries('load')[0][1],{host:true,count:2,seat:0,roster,localId:'salo',mateId:'aaron',mateCustom:null,seed:2741922,level:1,variant,continuing:false});
  assert.deepEqual(b.entries('load')[0][1],{host:false,count:2,seat:1,roster,localId:'aaron',mateId:'salo',mateCustom:null,seed:2741922,level:1,variant,continuing:false});
  assert.deepEqual(a.entries('connected')[0][1],{host:true,level:1,count:2,variant});
  assert.deepEqual(b.entries('connected')[0][1],{host:false,level:1,count:2,variant});
  const first=online?b:a,second=online?a:b;
  first.loaded.resolve();await turn();flush();
  assert(!a.link.playing&&!b.link.playing&&!a.link.sendFrame({})&&!b.link.sendInput([]));
  advance(26000); // one phone stalls on its first rendered frame
  assert(a.link.active&&b.link.active&&!a.link.playing&&!b.link.playing);
  flush();
  for(let i=0;i<8;i++){advance(4000);flush()}
  second.loaded.resolve();await turn();flush();
  for(const p of [a,b])assert.equal(p.entries('begin').length,1);
  assert(!a.link.sendInput([])&&!b.link.sendFrame({})&&!b.link.end(true,{}));
  for(let n=0;n<20;n++){
   advance(50);
   assert(b.link.sendInput(controls(n/20)));
   assert(a.link.sendFrame({s:[n],entities:[]}));
   flush();
  }
  assert.equal(a.entries('input').length,20);assert.equal(b.entries('frame').length,20);
  a.receive('data',b.sent.at(-1));b.receive('data',a.sent.at(-2));
  assert.equal(a.entries('input').length,20);assert.equal(b.entries('frame').length,20);
  assert(b.link.setPaused(true));flush();
  assert(a.link.paused&&b.link.paused);assert(!b.link.sendInput(controls(0))&&!a.link.sendFrame({}));
  for(let i=0;i<10;i++){advance(4000);flush()}
  assert(!a.link.setPaused(false));assert(b.link.setPaused(false));flush();
  for(const p of [a,b])assert.deepEqual(p.entries('pause'),[['pause',true],['pause',false]]);
  a.blocked=1;
  assert(!a.link.sendFrame({x:1}));assert(a.link.sendFrame({x:2}));flush();
  assert.deepEqual(b.entries('frame').at(-1)[1],{x:2});
  const result=outcome(1);
  assert(a.link.end(true,result));assert(!a.link.end(true,result));
  queue.push(queue[0]);flush();
  for(const p of [a,b]){
   assert(!p.link.playing&&p.link.active);
   assert.deepEqual(p.entries('finish'),[['finish',true,result]]);
   p.receive('closed','fine');assert.equal(p.entries('closed').length,1);assert(!p.link.next());
  }
  shut();
 }
 {
  const {a,b,open,shut}=pair();
  open();a.link.leave();b.link.leave();
  a.receive('waiting',JSON.stringify({code,ip}));a.receive('connected','host');
  assert.equal(a.entries('waiting').length,1);assert(!a.link.active&&a.calls.at(-1)==='close');shut();
 }
 for(const online of [true,false]){
  for(const [leader,partner] of [['skanderbeg','skanderbeg'],['edo','skanderbeg'],['skanderbeg','salo']]){
   const {a,b,live,shut}=pair(online,leader,partner);await live();
   assert.equal(a.entries('load')[0][1].mateId,partner);
   assert.equal(b.entries('load')[0][1].mateId,leader);shut();
  }
  const {a,b,live,shut}=pair(online,'custom','custom');
  await live();
  for(const p of [a,b]){
   const info=p.entries('load')[0][1];
   assert.equal(info.mateId,'custom');
   assert.deepEqual(info.mateCustom,customAppearance[1-p.side]);
  }
  shut();
 }
 for(const design of [null,{},[],{...customAppearance[0],maxHp:200},{...customAppearance[1],shirt:8}]){
  const {b,connect,queue,flush,shut}=pair(true,'custom','edo');
  connect();
  const packet=JSON.parse(queue[0][1]);
  packet[2][1].custom=design;
  queue[0][1]=JSON.stringify(packet);
  flush();
  assert(!b.link.active&&!b.entries('load').length);
  shut();
 }
 for(const addr of ['','::1','127.0.0.1','172.32.0.1','8.8.8.8','192.168.4.256','010.0.0.1']){
  const {b,shut}=pair();
  assert(!b.link.join(addr,code,'edo'));assert(!b.link.join(ip,'123','edo'));assert(!b.calls.length);shut();
 }
 // SAW remains active through successive checkpoints on the same live
 // world. Losing or reaching the next world consumes the one-shot entitlement.
 for(const initial of [1,4,7,10]){
  const {a,b,live,flush,shut}=pair(true);
  a.saw=b.saw=true;await live(initial);a.saw=b.saw=false;
  const last=initial===10?13:initial+2;
  for(let id=initial;id<=last;id++){
   if(id===13)break;
   assert(a.link.end(true,outcome(id)));flush();
   if(id===initial){
    for(const p of [a,b])p.receive('reconnecting',30000);
    assert(a.link.next()&&b.link.next());
    assert(!a.link.next()&&!b.link.next());
    for(const p of [a,b])p.receive('resumed');
   }else assert(a.link.next()&&b.link.next());
   flush();await turn();flush();
   for(const p of [a,b]){
    assert(p.link.playing);assert.equal(p.link.level,id+1);
    assert(p.entries('load').at(-1)[1].roster.every(r=>r.saw===(id<last)));
   }
  }
  shut();
 }
 {
  const {a,b,live,flush,shut}=pair();a.saw=b.saw=true;
  await live(2);a.saw=b.saw=false;
  assert(a.link.end(false,outcome(2,false)));flush();
  assert(a.link.next()&&b.link.next());flush();await turn();flush();
  for(const p of [a,b])assert(p.entries('load').at(-1)[1].roster.every(r=>!r.saw));
  shut();
 }
 {
  const {a,b,live,shut}=pair();b.launcher=true;
  await live(1);
  for(const p of [a,b]){
   const [host,guest]=p.entries('load')[0][1].roster;
   assert(!host.launcher&&guest.launcher===true);
  }
  shut();
 }
 for(const legacy of ['UT/2.5/10','UT/2.4/9','UT/2.3/8','UT/2.2/7','UT/2.0/5']){
  const {a,b,connect,queue,flush,shut}=pair();
  connect();
  const p=JSON.parse(queue[0][1]);
  assert.equal(p[2][0],'UT/2.6.2/12');
  p[2][0]=legacy;queue[0][1]=JSON.stringify(p);
  flush();assert(!b.link.active&&!b.entries('load').length);
  assert.match(b.entries('closed')[0][1],/incompatibili/);
  a.link.leave();a.loaded.resolve();await turn();assert(!a.entries('begin').length);shut();
 }
 {
  const {a,b,live,advance,shut}=pair();
  await live();advance(22000);
  assert(!a.link.active&&!b.link.active);
  assert.equal(a.entries('closed').length,1);shut();
 }
 for(const action of ['cancel','reject','expire','block']){
  const {a,b,connect,flush,advance,shut}=pair();
  connect();flush();
  if(action==='cancel')a.link.leave();
  if(action==='reject')a.loaded.reject(Error('load'));
  if(action==='expire')advance(92000);
  if(action==='block')a.blocked=500;
  a.loaded.resolve();b.loaded.resolve();await turn();
  if(action==='block')advance(2600);
  assert(!a.link.active&&!a.link.playing&&!a.entries('begin').length);
  assert.equal(a.entries('closed').length,action==='cancel'?0:1);shut();
 }
 for(const bad of ['{','[1,2,3]','["input",999,[1e900],1]','["input",999,{},1]',
  '["input",999,[],2]','["input",999,[],0]','["end",999,[true,{}],1]','["input",999,[{"__proto__":{}}],1]',' '.repeat(131073)]){
  const {a,live,shut}=pair();
  await live();a.receive('data',bad);assert(!a.link.active&&!a.entries('input').length);shut();
 }
 {
  const {a,b,live,flush,advance,shut}=pair(true);
  await live();a.blocked=2;a.link.setPaused(true);assert(!b.link.paused);
  advance(100);flush();assert(a.link.paused&&b.link.paused);
  assert(!b.link.setPaused(false));assert(a.link.setPaused(false));flush();assert(!a.link.paused&&!b.link.paused);
  a.link.sendFrame({x:'€'.repeat(48000)});assert(!a.link.active);shut();
 }
 {
  const {a,b,live,flush,shut}=pair();
  await live();
  for(const p of [[],controls(0).slice(1),controls(Infinity),controls('1')])assert(!b.link.sendInput(p));
  a.reject=true;assert(b.link.sendInput(controls(1)));flush();
  assert.equal(a.entries('closed').length,1);shut();
 }
 for(const online of [true,false]){
  for(const initial of [1,4,7,10,13]){
   const {a,b,live,flush,shut,advance}=pair(online);
   await live(initial);
   assert.equal(a.link.level,initial);assert.equal(b.link.level,initial);
   assert.equal(b.entries('load')[0][1].level,initial);
   assert.equal(a.entries('load')[0][1].continuing,false);
   assert(!a.link.next());
   const attempts=[initial,...Array.from({length:14-initial},(_,i)=>initial+i)];
   for(const [i,level] of attempts.entries()){
    const won=i!==0;
    assert.equal(a.link.level,level);assert.equal(b.link.level,level);
    assert(a.link.playing&&b.link.playing);
    assert(b.link.sendInput(controls(1))); // a final control may cross the result packet
    assert(a.link.end(won,outcome(level,won)));flush();
    assert.equal(b.entries('finish').length,i+1);
    if(won&&level===13)break;
    const first=(i%2===0)===online?b:a,second=first===a?b:a;
    assert(first.link.next()&&!first.link.next());flush();
    assert.deepEqual(first.entries('ready').at(-1)[1],{local:true,peer:false});
    assert.deepEqual(second.entries('ready').at(-1)[1],{local:false,peer:true});
    for(let n=0;n<6;n++){advance(4000);flush()}
    assert(!first.link.playing&&second.link.active);
    const seed=a.entries('load').at(-1)[1].seed;
    a.loaded=deferred();b.loaded=deferred();
    if(!i)second.blocked=1;
    assert(second.link.next());advance(50);flush();
    for(const p of [a,b]){
     assert.deepEqual(p.entries('ready').at(-1)[1],{local:true,peer:true});
     assert.equal(p.entries('load').length,i+2);
     const data=p.entries('load').at(-1)[1];
     assert.equal(data.continuing,won);
     assert.equal(data.level,level+Number(won));
     assert.notEqual(data.seed,seed);assert.equal(data.seed,a.entries('load').at(-1)[1].seed);
    }
    second.loaded.resolve();await turn();flush();
    assert(!first.link.playing&&!second.link.playing);
    first.loaded.resolve();await turn();flush();
    assert.equal(a.entries('begin').length,i+2);assert.equal(b.entries('begin').length,i+2);
    // A prior attempt with an arbitrarily high sequence cannot poison this round.
    a.receive('data',JSON.stringify(['input',999999,controls(.41),i+1]));
    assert(b.link.sendInput(controls(.42)));flush();
    assert.deepEqual(a.entries('input').at(-1)[1],controls(.42));
   }
   for(const p of [a,b]){
    assert(p.link.active&&!p.link.playing&&!p.link.next());
    assert.equal(p.entries('finish').length,attempts.length);assert.equal(p.calls.length,1);
    p.receive('closed','fine');assert(!p.entries('closed').length);
   }
   shut();
  }
 }
 for(const level of [0,14,2.1,'2',null,NaN,Infinity]){
  const {a,shut}=pair();
  assert(!a.link.host('edo',a.transport,level));assert(!a.calls.length);shut();
 }
 for(const invalid of [[14,22],[2,null],[1,0],[2,1.3],null]){
  const {a,b,connect,queue,flush,shut}=pair(true);
  connect();const h=JSON.parse(queue[0][1]);h[2][2]=invalid;queue[0][1]=JSON.stringify(h);
  flush();assert(!b.link.active&&!b.entries('load').length);
  a.loaded.resolve();await turn();shut();
 }
 for(const change of [{level:6},{mode:'arcade'},{score:-1},{kills:2},{kills:61},{extra:true}]){
  const {b,live,shut}=pair();
  await live(7);b.receive('data',JSON.stringify(['end',900,[true,{...outcome(7),...change}],1]));
  assert(!b.link.active&&!b.entries('finish').length&&b.entries('closed').length===1);shut();
 }
 {
  const {a,b,live,flush,shut,advance}=pair();
  await live(13);a.link.end(false,outcome(13,false));flush();b.link.next();flush();
  advance(22000);
  assert(!a.link.active&&!b.link.active);assert(a.entries('closed').length&&b.entries('closed').length);shut();
 }
 for(const change of [null,[13,1],[11,0],[11,2741922]]){
  const {a,b,live,flush,queue,shut}=pair();
  await live(10);a.link.end(true,outcome(10));flush();
  if(change){
   // Distort a valid advance after two confirmations.
   a.link.next();flush();b.link.next();
   const [to,next]=queue.shift();assert.equal(to,0);a.receive('data',next);
   const [guest,data]=queue.shift();assert.equal(guest,1);
   const packet=JSON.parse(data);assert.equal(packet[0],'advance');
   packet[2]=change;b.receive('data',JSON.stringify(packet));
  }else b.receive('data',JSON.stringify(['advance',990,[11,1],1]));
  assert(!b.link.active&&b.entries('load').length===1);shut();
 }
 // Keep the transport alive while no gameplay is delivered. A peer can
 // answer pings even if a callback stopped its game or paused the WebView.
 for(const online of [true,false]){
  {
   const {a,b,live,advance,flush,shut}=pair(online);
   await live();
   for(let j=0;j<5;j++){advance(4000);flush()}
   assert(a.link.active&&b.link.active);
   advance(2000);flush();
   for(const p of [a,b]){
    assert(!p.link.active);
    assert.equal(p.entries('closed').length,1);
    assert.match(p.entries('closed')[0][1],/non risponde/);
   }
   shut();
  }
  {
   const {a,b,live,advance,flush,shut}=pair(online);
   await live();assert(b.link.setPaused(true));flush();
   for(let j=0;j<8;j++){advance(4000);flush()}
   assert(a.link.active&&b.link.active);
   assert(!a.link.setPaused(false));assert(b.link.setPaused(false));flush();
   for(let j=0;j<12;j++){
    advance(3000);assert(a.link.sendFrame({tick:j}));assert(b.link.sendInput(controls(.2)));flush();
   }
   assert(a.link.playing&&b.link.playing);shut();
  }
  for(const on of [true,false]){
   const {a,b,live,advance,queue,flush,shut}=pair(online);
   await live();
   if(!on){assert(b.link.setPaused(true));flush()}
   assert(b.link.setPaused(on)&&b.link.setPaused(on));
   assert.equal(queue.length,1);queue.shift(); // no acknowledgement
   for(let j=0;j<5;j++){
    advance(4000);
    if(on){a.link.sendFrame({tick:j});b.link.sendInput(controls(.1))}
    flush();
   }
   assert(b.link.active);advance(2000);
   assert(!b.link.active&&b.entries('closed').length===1);shut();
  }
  {
   // Defeat can cross a request to pause in flight. A late control or
   // duplicate result must not close the room or replace the retry.
   const {a,b,live,queue,flush,advance,shut}=pair(online);
   await live();assert(b.link.setPaused(true));
   a.blocked=1;
   assert(a.link.end(false,outcome(1,false)));flush();
   advance(55);queue.push(queue[0]);flush();
   for(const p of [a,b]){
    assert.deepEqual(p.entries('finish'),[['finish',false,p===a?outcome(1,false):mirror(outcome(1,false))]]);
    assert(!p.entries('closed').length&&p.link.active);
    assert(p.link.next());
   }
   flush();await turn();flush();
   assert(a.link.playing&&b.link.playing);
   assert.equal(a.entries('load').length,2);assert.equal(b.entries('load').length,2);
   shut();
  }
 }
 for(const gap of [5000,15000,25000,31000]){
  const {a,b,advance,flush,live,shut}=pair(true);
  await live(13);
  for(const p of [a,b])p.receive('reconnecting',30000);
  advance(gap);flush();
  if(gap<30000){
   for(const p of [a,b])p.receive('resumed');
   flush();
   for(const p of [a,b])assert(p.link.playing&&!p.link.paused);
   assert.equal(b.entries('frame').length,1);
  }else for(const p of [a,b])assert.equal(p.entries('closed').length,1);
  shut();
 }
 for(const seats of [3,4])await squadLAN(seats);
 // A reconnect in the loading barrier cannot cause duplicate ready packets
 // to arrive in the first gameplay tick.
 for(const side of ['a','b','both']){
  const {a,b,connect,flush,shut}=pair(true);
  connect(3);flush();
  if(side==='a')a.loaded.resolve();
  if(side==='b')b.loaded.resolve();
  await turn();flush();
  for(const p of [a,b])p.receive('reconnecting',30000);
  a.loaded.resolve();b.loaded.resolve();await turn();
  for(const p of [a,b])p.receive('resumed');
  flush();await turn();flush();
  assert(a.link.playing&&b.link.playing);
  assert(!a.entries('closed').length&&!b.entries('closed').length);
  shut();
 }
 if(process.argv.includes('--game'))await campaign();
 console.log('OK · paired LAN and online links, barrier, sequence, pause, replay, timeouts, malformed packets, backpressure and teardown');
})().catch(err=>{console.error(err);process.exitCode=1});

// --game exercises a full campaign in one room, including a defeat and retry.
// --lan switches the bridge. --from=7 --until=9 limits a run to the office.
// --sword gives the guest Skanderbeg. Add --sword-host for a pair of swords.
// --macro traverses every district and reuses the same scene at checkpoints.
// --macro --saw --from=12 checks a guest's single-use upgrade until the duel.
// --ruins destroys each map before the reconnect and finishes on its base.
// Use real maps, actors, motion, combat, events and partner controls. Skip
// image loading and screen rendering.
async function campaign(){
 const src=path.resolve(__dirname,'../build_apk/assets');
 global.window=globalThis;
 const T=global.THREE=require(path.join(src,'three.js'));
 T.TextureLoader.prototype.load=()=>new T.Texture();
 const hostSword=process.argv.includes('--sword-host'),guestSword=process.argv.includes('--sword');
 const ruins=process.argv.includes('--ruins'),macro=process.argv.includes('--macro');
 const districts=macro?['checkpoints','coast','capital','districts']:[];
 const extra=hostSword||guestSword?['sword-pose','skanderbeg','sword-fx','sword-wave']:[];
 for(const name of ['custom-hero','profile','roster','reload-rig','actor-data','parliament',...districts,'collapse-fx','demolition','worlds','arcade-fx','damage-look','zones',
   'enemy-rigs',...extra,'actors','ragdoll','boss-encounters','combat','coop-replica','coop-game'])
  if(name==='combat'){
   // Drive the fixtures in memory without exposing test hooks in the game bundle.
   const source=fs.readFileSync(path.join(src,name+'.js'),'utf8');
   vm.runInThisContext(source.replace('return {prepareStage,skipOpening,',
    'return {_damage:(e,a,c,src)=>damage(e,a,src,c),prepareStage,skipOpening,'));
  }else require(path.join(src,name+'.js'));
 const factory=ArcActors.create;
 ArcActors.create=(...args)=>{
  global.document={createElement:()=>({getContext:()=>({
   fillRect(){},moveTo(){},bezierCurveTo(){},stroke(){},beginPath(){},createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}
  })})};
  try{return factory(...args)}finally{delete global.document}
 };
 const source=fs.readFileSync(path.join(src,'main.js'),'utf8');
 const roster=source.match(/const HEROES\s*=\s*(\[[\s\S]*?\])\s*;/);
 assert(roster,'Missing game roster');
 const heroes=vm.runInNewContext(roster[1],{window:global,UTCustom,ArcCombat,ArcEconomy});
 const first=Number(process.argv.find(arg=>arg.startsWith('--from='))?.slice(7)??1);
 const last=Number(process.argv.find(arg=>arg.startsWith('--until='))?.slice(8)??13);
 assert(Number.isInteger(first)&&Number.isInteger(last)&&first>=1&&last>=first&&last<=13);
 const looks=[heroes[hostSword?3:1],heroes[guestSword?3:2]];
 if(process.argv.includes('--custom'))looks[1]=UTCustom.look(customAppearance[1]);
 if(process.argv.includes('--custom-host'))looks[0]=UTCustom.look(customAppearance[0]);
 const {a,b,live,flush,advance,shut}=pair(!process.argv.includes('--lan'),looks[0].id,looks[1].id);
 const checkSaw=macro&&!guestSword&&process.argv.includes('--saw')&&first<=12&&last===13;
 let spent=0;
 if(checkSaw){
  b.saw=true;
  global.UTProfile={...UTProfile,consumeSaw(){b.saw=false;spent++;return true}};
 }
 for(const p of [a,b]){
  p.onLoad=info=>{
   p.game?.dispose();
   const {level}=info;
   const kind=level<=3?'house':level<=6?'ship':level<=9?'office':'parliament';
   if(macro&&info.continuing&&p.world?.kind===kind){
    const mask=p.world.sceneFrame()[5],from={...p.world.exit};
    p.world.resumeCheckpoint(level);
    assert.equal(p.world.sceneFrame()[5],mask);
    assert(Math.hypot(p.world.spawn.x-from.x,p.world.spawn.z-from.z)<.1,'checkpoint must share the previous exit');
   }else{
    p.world?.dispose();p.scene=new T.Scene();
    p.world=ArcWorld.create(kind,p.scene,{level,macro,stage:macro?4:level>=10?level-9:4});
   }
   const {world,scene}=p;
   if(macro)assert.equal(world.checkpoint.level,level);
   assert.equal(info.mateId,looks[1-p.side].id);
   const player=p.player={...world.spawn,heroBonus:looks[p.side].bonus,sword:!!looks[p.side].sword,vx:0,vz:0,vy:0,speed:0};
   p.eliteNotices=0;
   const mateLook=info.mateId==='custom'?UTCustom.look(info.mateCustom):heroes.find(h=>h.id===info.mateId);
   p.game=UTCoopGame.create({...info,scene,player,world,link:p.link,mateLook,
    effect(kind,data){if(kind==='banner'&&data.text==='Élite in arrivo')p.eliteNotices++},
    onChange(){},playZombieVoice:()=>true,onFinish:(won,s)=>p.link.end(won,s)});
   assert(p.game.prepareStage());
   const hp=ArcCombat.heroStats(info.localId).maxHp,other=ArcCombat.heroStats(info.mateId).maxHp;
   const s=p.game.state();
   assert.equal(s.maxHp,hp);assert.equal(s.hp,hp);
   assert.equal(s.mateMaxHp,other);assert.equal(s.mateHp,other);
  };
 }
 function step(j){
  const yaw=Math.sin(j*.031)*3.14,pitch=Math.cos(j*.021)*.72;
  // Exercise several real 60 Hz render frames per packet before running
  // the remaining simulation at the network tick rate (20 Hz).
  const dt=j<120?1/60:.05;
  const input=j<90?{x:Math.cos(j*.026),y:Math.sin(j*.09),roll:j===9,sprint:j%79<27,fire:j%12===0}:{x:0,y:0};
  // Hold through the fourth strike in every map, after the shared pause.
  const combo=j>=120&&j<202;
  const testing=checkSaw&&a.link.level===12&&j===165;
  b.game.guestStep(dt,{...input,fire:testing||guestSword&&combo||input.fire},yaw,pitch,{x:4,y:1,z:0});flush();
  const p=a.player,g=a.game;
  const {vx,vz,rollYaw,rolling}=g.movePlayer(dt,input,yaw);
  a.world.update(dt,[p,g.partner,...g.actors()]);g.hostStep(dt,yaw,pitch);
  const riding=a.world.lift?.hostRiding&&!a.world.lift.destroyed;
  const next=riding?p:a.world.move(p,vx*dt,vz*dt,.28,true);
  p.vx=rolling?0:(next.x-p.x)/dt;p.vz=rolling?0:(next.z-p.z)/dt;
  Object.assign(p,next,{yaw:rolling?rollYaw:yaw,speed:Math.hypot(p.vx,p.vz)});
  // The host normally receives its gravity in main.js, outside UTCoopGame.
  // Exercise that path too when the initial parliamentary terrace collapses.
  if(riding){p.y=a.world.lift.surface.y1;p.vy=0}
  else if(p.vy<0||next.y>=.5||a.world.destructionActive&&next.y>.001){
   const ground=a.world.support(p.x,p.z,p.y);
   if(Number.isFinite(ground)&&(p.vy<0||next.y>ground+.32)){
    p.vy-=18*dt;p.y+=p.vy*dt;
    if(p.y<=ground){p.y=ground;p.vy=0;a.world.recoverLanding(p)}
   }else if(Number.isFinite(ground)&&a.world.destructionActive)p.y=Math.min(next.y,ground);
  }
  p.currentFloorIndex=a.world.floorIndexAt(p.y);
  if(p.sword&&(input.fire||combo)&&g.canFire())g.fire(p,{x:Math.sin(yaw),y:0,z:Math.cos(yaw)});
  g.update(dt);advance(dt*1000);flush();
  for(const endpoint of [a,b])if(!endpoint.link.active)
   assert.fail('L'+g.state().level+' tick '+j+' side '+endpoint.side+' '+endpoint.entries('closed').at(-1));
 }
 function play(level){
  const g=a.game.simulation,w=a.world,prop=level===1&&w._props.find(p=>p.kind==='table');
  assert.equal(g.level,level);assert.equal(g.total,quota[level-1]);
  assert.equal(b.game.state().level,level);assert.equal(b.game.state().total,g.total);
  const hit={at:new T.Vector3(),normal:new T.Vector3(0,0,-1),direction:new T.Vector3(0,0,1),zone:'torso'};
  const kill=e=>{hit.at.set(e.p.x,e.p.y+1,e.p.z);g._damage(e,e.hp,hit,'pistol')};
  const moveBoth=pos=>{Object.assign(a.player,pos);Object.assign(a.game.partner,pos)};
  let bossTicks=0,liftTicks=0,exitTicks=0,changed=false;
  const seen=new Set(),bosses=new Set();
  for(let i=0;i<3200&&a.link.playing;i++){
   if(ruins&&i>=20&&i<54){
    const x=32-4*((i-20)%17);
    const lo=macro&&level>=4&&level<=6?-132:-32,hi=macro&&level!==4&&level!==5&&level!==6?140:32;
    for(let z=lo;z<=hi;z+=4)w.blast(new T.Vector3(x,1,z),3);
   }
   if(i===90){
    b.link.setPaused(true);flush();assert(a.link.paused&&b.link.paused);
    assert(!a.link.setPaused(false));assert(b.link.setPaused(false));flush();assert(!a.link.paused&&!b.link.paused);
   }
   if(i===95&&prop)w.breakProp(prop.id);
   if(i===110&&!process.argv.includes('--lan')){
    for(const p of [a,b])p.receive('reconnecting',30000);
    advance(15000);
    for(const p of [a,b])p.receive('resumed');
    flush();
    for(const p of [a,b])assert(p.link.playing&&!p.link.paused);
    assert.equal(a.game.state().kills,b.game.state().kills);
   }
   if(i===150&&level>1&&!b.player.sword){
    const id=checkSaw&&level===12?'m249':b.game.state().weapons[1];
    assert(id&&b.game.equip(id));changed=id;
   }
   step(i);
   if(!a.link.playing)break;
   if(i===155&&changed)assert.equal(b.game.state().weapon,changed);
   const remote=b.game.state();
   if(checkSaw&&(level===12&&i===180||level===13&&i===30)){
    assert(remote.sawActive&&g.partnerState(1).sawActive,'lost one-shot entitlement');
    assert.equal(spent,1,'guest charged more than once');
   }
   for(const phone of [a,b])if(phone.player.sword){
    const status=phone.game.state();assert.equal(status.weapon,'sword');
    assert.deepEqual(status.weapons,['sword']);assert(!phone.game.equip('pistol'));
   }
   for(const id of [remote.bossId,remote.rivalId])if(id)bosses.add(id);
   if(remote.bossPhase===2)seen.add('second phase');
   if(remote.waitingMate)seen.add('waiting');
   if(remote.exitRequired)seen.add('exit');
   // Skip waiting for aim or travel. The real host still resolves each hit,
   // transformation, wave, door, lift trip, boss transition and shared exit.
   for(const e of g._npcs){
    if(e.isElite)seen.add('elite');
    if(e.hp>0&&!e.isBoss&&(!e.elite||e.isElite))kill(e);
   }
   const lift=w.checkpoint?.extension?null:w.lift;
   if(!ruins&&lift?.phase==='open'){
    const stop=lift.stops[lift.floor];
    if(lift.floor<lift.top){
     Object.assign(a.game.partner,stop.entry);
     if(liftTicks++>=5)Object.assign(a.player,stop.entry);
    }else if(!lift.armed){moveBoth(stop.call);liftTicks=0}
   }else if(!ruins&&!lift&&!w.checkpoint?.extension&&w.sectorGate?.open&&!seen.has('crossed')){
    moveBoth(w.sectorGate.targets[0]);seen.add('crossed');
   }
   if(g.liveBoss&&!g.liveBoss.falling&&++bossTicks%35===0)kill(g.liveBoss);
   if(remote.exitRequired){
    Object.assign(a.game.partner,w.exit);
    if(exitTicks++>=5)Object.assign(a.player,w.exit);
   }
  }
  assert(!a.link.playing,'level '+level+' stalled at '+JSON.stringify(g.state()));
  if(prop)assert(b.world._props[prop.id-1].destroyed);
  if(ruins){
   assert(w.ruins&&b.world.ruins);
   assert.equal(w.exit.y,0);assert.equal(b.world.exit.y,0);
   assert.equal(w.sceneFrame()[5],b.world.sceneFrame()[5]);
   if(w.lift)assert(w.lift.destroyed&&b.world.lift.destroyed);
  }else if(level<=6&&!w.checkpoint?.extension)assert(b.world.sectorGate.open);
  if(w.lift&&!ruins&&!w.checkpoint?.extension){
   assert(seen.has('waiting'));assert.equal(b.world.activeStage,w.lift.stops.length-1);
  }
  assert.equal(seen.has('elite'),[2,3,5,6,8,9,11,12].includes(level));
  assert.equal(a.eliteNotices,Number(seen.has('elite')));
  assert.equal(b.eliteNotices,a.eliteNotices);
  assert.equal(seen.has('second phase'),level===6);
  assert.equal(seen.has('exit'),macro||[3,6,9,13].includes(level));
  assert.equal(bosses.size,level===13?2:1);
  assert.deepEqual(a.entries('finish').map(([key,won,stats])=>[key,won,mirror(stats)]),b.entries('finish'));
  assert.equal(a.entries('finish').length,1);
  const [,won,stats]=a.entries('finish')[0];assert(won&&stats.level===level&&stats.kills===g.total);
  const frames=b.entries('frame').length,controls=a.entries('input');
  // At 60Hz, the 8 press/release pairs before tick 90 each generate
  // one additional control sample. Held input then settles back at 20Hz.
  const edges=controls.filter(([,p],i)=>p[6]!== (controls[i-1]?.[1][6]||0)).length;
  assert.equal(edges,guestSword||checkSaw&&level===12?18:16);
  assert(frames>100&&Math.abs(controls.length-frames-8)<=2&&controls.every(([,p])=>p.length===13));
  if(hostSword||guestSword){
   const launches=new Set();
   for(const [,frame] of b.entries('frame'))for(const event of frame.entities.e){
    if(event[1]===16)launches.add(event[2]);
   }
   assert.equal(launches.has(0),hostSword);assert.equal(launches.has(1),guestSword);
  }
  const largest=Math.max(...a.sent.map(t=>Buffer.byteLength(t)));
  assert(largest<=131072);
  console.log('OK · paired',w.kind,level,'kills',stats.kills,'frames',frames,'largest packet',largest);
  // Drop recorded packets before allocating the next pair of scenes.
  for(const p of [a,b])p.log.length=p.sent.length=0;
 }
 try{
  await live(first);
  for(let level=first;level<=last;level++){
   if(level>first)await next(true);
   if(level===first){
    const hazards=a.game.simulation.hazards;
    const extinguisher=hazards.targets[0];
    assert(hazards.trigger(extinguisher));
    hazards.flame(extinguisher.p);
    hazards.update(.1);
    const state=a.game.snapshot();
    assert.equal(state.entities.z[0],1);
    assert.equal(state.entities.z[1].length,1);
    assert.equal(state.entities.z[2].length,1);
    const invalid=copy(state);
    invalid.entities.z[2][0][1]=1000;
    assert(!b.game.frame(invalid,true),'invalid hazard lifetime');
    const extraHP=copy(state);
    extraHP.poses[0][6]=a.player.maxHp+1;
    assert(!b.game.frame(extraHP,true),'invalid hero health');
    assert(b.game.frame(copy(state),true));
    assert.equal(b.scene.getObjectByName('Estintori').count,hazards.targets.length-1);
    assert(b.scene.getObjectByName('Braci e nube bianca').visible);
    for(let i=0;i<30;i++)step(i);
    a.player.hp=a.game.partner.hp=0;step(30);
    assert.deepEqual(a.entries('finish').map(([key,won,stats])=>[key,won,mirror(stats)]),b.entries('finish'));
    assert.equal(b.entries('finish')[0][1],false);
    for(const p of [a,b])p.log.length=p.sent.length=0;
    await next(false);
    for(const p of [a,b])assert.equal(p.player.hp,ArcCombat.heroStats(looks[p.side].id).maxHp);
   }
   play(level);
  }
  assert.equal(a.calls.length,1);assert.equal(b.calls.length,1);
  if(last===13)assert(!a.link.next()&&!b.link.next());
 }finally{
  shut();for(const p of [a,b]){p.game?.dispose();p.world?.dispose()}
 }
 async function next(won){
  assert(a.link.next()&&b.link.next());flush();await turn();flush();
  for(const p of [a,b]){
   assert(p.link.playing);assert.equal(p.entries('load')[0][1].continuing,won);
  }
 }
}

// A real UTCoop instance per VM and one LAN bridge per phone. The native
// host delivers the seat alongside inbound data and shares one invitation.
async function squadLAN(count){
 const queue=[],all=[],roles=['edo','skanderbeg','salo','aaron'];
 function phone(i){
  const p={seen:[],sent:[],frames:[],inputs:[],results:[],errors:[],started:0};
  const lan={
   hostSquad(n){assert(i===0&&n===count);return true},
   join(address,token){assert(i>0&&address===ip&&token===code);return true},
   send(text){assert(i>0);queue.push([0,text,i]);return true},
   sendTo(seat,text){
    assert(i===0&&seat>=1&&seat<count);
    if(p.block===seat){p.block=null;return false}
    queue.push([seat,text,1]);return true;
   },
   close(){}
  };
  const ctx={window:{TurnoLAN:lan},setTimeout,clearTimeout,setInterval,clearInterval};
  vm.runInNewContext(chapters,ctx);vm.runInNewContext(script,ctx);
  p.recv=ctx.window.UTCoop.receive;
  p.link=ctx.window.UTCoop.create({
   status:(key,data)=>p.seen.push([key,copy(data)]),
   load:m=>{p.meta=copy(m)},
   begin:()=>p.started++,
   input:(v,seat)=>p.inputs.push([v[0],seat]),
   frame:v=>p.frames.push(v.n),
   finish:(win,stats)=>p.results.push([win,copy(stats)]),
   closed:msg=>p.errors.push(msg)
  });
  return p;
 }
 function flush(){
  let budget=60;
  while(queue.length){
   assert(--budget>0);
   const [seat,text,id]=queue.shift();all[seat].recv('data',text,id);
  }
 }
 for(let i=0;i<count;i++)all.push(phone(i));
 const a=all[0];
 try{
  assert(a.link.host(roles[0],undefined,4,count));
  a.recv('waiting',JSON.stringify({code,ip}),1);
  for(let i=1;i<count;i++){
   const pending=a.seen.at(-1);
   assert.equal(pending[0],'waiting');assert.equal(pending[1].joined,i);
   assert.deepEqual(pending[1].codes,[code]);
   assert(all.every(p=>!p.started));
   assert(all[i].link.join(ip,code,roles[i]));
   a.recv('connected','host',i);all[i].recv('connected','guest',1);
   flush();await turn();flush();
  }
  for(const [seat,p] of all.entries()){
   assert.equal(p.started,1);assert.equal(p.meta.seat,seat);
   assert.deepEqual(p.meta.roster.map(x=>x.id),roles.slice(0,count));
   if(seat)assert(p.link.sendInput(controls(.2*seat)));
  }
  a.block=1;
  assert(a.link.sendFrame({n:1}));assert(a.link.sendFrame({n:2}));flush();
  assert.deepEqual(a.inputs,all.slice(1).map((_,i)=>[.2*(i+1),i+1]));
  for(const [i,p] of all.entries())if(i)assert.deepEqual(p.frames,i===1?[2]:[1,2]);
  assert(all.at(-1).link.setPaused(true));flush();
  assert(all.every(p=>p.link.paused));
  assert(!a.link.setPaused(false));assert(all.at(-1).link.setPaused(false));flush();
  const result=all.map((p,i)=>({...outcome(4,false),kills:count,personalKills:1,mateKills:count-1}));
  assert(a.link.end(false,result));flush();
  for(const [i,p] of all.entries())assert.deepEqual(p.results,[[false,result[i]]]);
  for(const p of all.slice(0,-1)){assert(p.link.next());flush()}
  assert(all.every(p=>!p.link.playing));
  assert(all.at(-1).link.next());flush();await turn();flush();
  assert(all.every(p=>p.link.playing&&p.started===2&&!p.errors.length));
  // Three and four players crossing all checkpoints of a single map.
  for(const id of [4,5]){
   const total=quota[id-1]+10*(count-2);
   const victory=all.map((p,i)=>{
    const personalKills=i?1:total-count+1;
    return {...outcome(id),kills:total,personalKills,mateKills:total-personalKills};
   });
   assert(a.link.end(true,victory));flush();
   for(const p of all)assert(p.link.next());
   flush();await turn();flush();
   assert(all.every(p=>p.link.playing&&p.meta.continuing&&p.meta.level===id+1&&!p.errors.length));
  }
  a.recv('closed','Interruzione LAN',count-1);
  assert(!a.link.active&&a.errors.length===1);
 }finally{for(const p of all)p.link.leave()}
 console.log('OK · simulated LAN squad of '+count+', one code, per-seat backpressure, controls, pause and retry');
}
