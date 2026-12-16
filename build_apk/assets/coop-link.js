/* The LAN bridge or online relay owns the socket. Both deliver game packets
 * in FIFO order and provide their own room code. No dependency on Three. */
(function(host){
 'use strict';
 // Game and resume protocols have different lifetimes. Negotiate the game
 // first so an older client cannot enter a map with different collision rules.
 const VERSION='UT/2.6.2/12',INTERNET='UT/2.6.2/13',RESUME_PROTOCOL='UT/2.0/5',MAX_BYTES=128*1024;
 // Standalone WebViews and tests can establish a link before loading Three.
 const quotas=[12,24,36,42,48,54,60,66,72,72,77,82,86];
 const quota=(level,variant,count)=>host.ArcCombat?.coopQuota?.(level,variant,count)??
  ((level===13&&variant==='B'?58:quotas[level-1])+(count-2)*10);
 const validLevel=n=>Number.isInteger(n)&&n>=1&&n<=quotas.length;
 const validSeed=n=>Number.isInteger(n)&&n>=1&&n<=0x7fffffff;
 // Shape at the transport boundary, control ranges in UTCoopGame.input.
 const controls=p=>Array.isArray(p)&&p.length===13&&p.every(Number.isFinite);
 const INVALID='Messaggio co-op non valido. Ricreate la stanza.';
 const FAILED='Connessione interrotta. Controlla la rete e riprova.';
 const TIMEOUT='Il compagno non risponde. Ricreate la stanza.';
 const now=()=>host.performance?.now?.()??Date.now();
 const hero=id=>id==='edo'||id==='salo'||id==='aaron'||id==='skanderbeg'||id==='custom';
 const customOK=design=>record(design)&&safe(design)&&host.UTCustom?.valid(design)===true;
 const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const codeOK=v=>typeof v==='string'&&/^\d{8}$/.test(v);
 function privateIP(ip){
  if(typeof ip!=='string'||ip.length>15)return false;
  const parts=ip.split('.');
  if(parts.length!==4||parts.some(s=>!/^(0|[1-9]\d{0,2})$/.test(s)||+s>255))return false;
  const a=+parts[0],b=+parts[1];
  return a===10||a===172&&b>=16&&b<=31||a===192&&b===168;
 }
 function fits(text){
  if(typeof text!=='string'||!text.length||text.length>MAX_BYTES)return false;
  if(text.length<=MAX_BYTES/3)return true;
  let bytes=0;
  for(let i=0;i<text.length;i++){
   const cp=text.codePointAt(i);
   bytes+=cp<128?1:cp<2048?2:cp<65536?3:4;
   if(cp>=65536)i++;
   if(bytes>MAX_BYTES)return false;
  }
  return true;
 }
 // Reject hostile keys before parsed records reach any state-merging code.
 function safe(v,depth=0){
  if(depth>14)return false;
  if(v===null||typeof v==='string'||typeof v==='boolean')return true;
  if(typeof v==='number')return Number.isFinite(v);
  if(Array.isArray(v)){
   for(let i=0;i<v.length;i++)if(!safe(v[i],depth+1))return false;
   return true;
  }
  if(!record(v))return false;
  for(const key in v){
   if(key==='__proto__'||key==='constructor'||key==='prototype'||!safe(v[key],depth+1))return false;
  }
  return true;
 }
 // The seed selects the same initial sleepers on both phones. It is not a credential.
 function chooseSeed(){
  const seed=new Uint32Array(1);
  if(host.crypto?.getRandomValues)host.crypto.getRandomValues(seed);
  else seed[0]=Math.random()*0x100000000;
  return (seed[0]&0x7fffffff)||1;
 }
 const rank=(value,max)=>Number.isInteger(value)&&value>=0&&value<=max;
 const validCount=count=>rank(count,4)&&count>=2;
 function validHero(p){
  if(!record(p)||!hero(p.id)||Object.keys(p).length!==(p.launcher===true?6:5)||
    (p.launcher!==undefined&&(p.launcher!==true||p.id==='skanderbeg'))||typeof p.saw!=='boolean'||p.id==='skanderbeg'&&p.saw||
    !rank(p.skTier,p.id==='skanderbeg'?3:0)||!record(p.boosts)||Object.keys(p.boosts).length!==3||
    !['damage','speed','reload'].every(k=>rank(p.boosts[k],4)))return false;
  return p.id==='custom'?customOK(p.custom):p.custom===null;
 }
 function sameHero(a,b){
  return a.id===b.id&&a.skTier===b.skTier&&a.saw===b.saw&&a.launcher===b.launcher&&
   Object.keys(a.boosts).every(k=>a.boosts[k]===b.boosts[k])&&
   (!a.custom||Object.keys(a.custom).every(k=>a.custom[k]===b.custom[k]));
 }
 const peer=seat=>({seat,connected:false,hello:false,transportReady:false,ready:false,
  incoming:0,lastReceived:0,lastSent:0,lastGame:0,blocked:null,retry:null,pending:[],recovery:null});
 const frozen=s=>s.peers.some(p=>p.recovery);
 // Manual pause belongs to one seat. Recovery can additionally hold the
 // whole team while a different channel is being repaired by the host.
 const recovering=s=>s.remoteHold||frozen(s);
 const paused=s=>s.pauseOwner!==null||recovering(s);
 const mine=s=>s.pauseOwner!==null&&s.pauseOwner===s.seat;
 const canResume=s=>s.phase==='live'&&mine(s)&&!recovering(s)&&s.pauseDeadline===Infinity;
 const ready=s=>s.peers.every(p=>p.ready);
 const refresh=s=>{for(const p of s.peers)p.lastGame=now()};
 let recipient=null;
 function create(cb={}){
  let session=null;
  function localHero(id){
   const profile=host.UTProfile;
   const opts=cb.loadout?.(id);
   const b=opts?.boosts??profile?.boosts?.(id)??{};
   return {id,custom:id==='custom'?host.ArcEconomy?.customHero:null,
    skTier:id==='skanderbeg'?opts?.skTier??profile?.skTier?.()??0:0,
    boosts:{damage:b.damage??0,speed:b.speed??0,reload:b.reload??0},
    ...(id!=='skanderbeg'&&(opts?.launcher??host.ArcEconomy?.owns?.('launcher'))?{launcher:true}:{}),
    saw:id!=='skanderbeg'&&!!(opts?.saw??profile?.sawArmed?.())};
  }
  function leave(){
   const s=session;
   if(!s)return;
   session=null;
   if(recipient===s)recipient=null;
   clearInterval(s.timer);
   for(const p of s.peers)clearTimeout(p.retry);
   try{s.lan.close()}catch(_){}
   if(frozen(s))cb.status?.('restored',{phase:s.phase,paused:paused(s)});
  }
  function stop(s,message){
   if(session!==s)return false;
   const show=s.phase!=='complete';
   leave();
   if(show)cb.closed?.(message);
   return false;
  }
  // Each wire has an independent bounded FIFO. A congested guest drops stale
  // high-frequency samples, never the level, pause or result of another guest.
  // A phone can still send keepalives while its renderer is stalled.
  // Route transport stalls AND missed simulation deadlines through the
  // same per-seat sync barrier. A failed LAN link has no resume contract.
  function recover(s,p,reason=TIMEOUT){
   if(session!==s||p.recovery)return false;
   if(s.online&&p.hello&&s.phase!=='opening'&&s.phase!=='complete'){
    try{if(s.lan.reconnect?.(p.seat))return true}catch(_){}
   }
   if(session===s)stop(s,reason);
   return false;
  }
  function write(s,p,text){
   try{
    if(s.multi?s.lan.sendTo(p.seat,text):s.lan.send(text)){p.lastSent=now();p.blocked=null;return true}
   }catch(_){recover(s,p,FAILED);return false}
   if(p.recovery?.step==='waiting')return false;
   const t=now();
   if(p.blocked===null)p.blocked=t;
   if(t-p.blocked>=(s.online?3000:2000))recover(s,p,FAILED);
   return false;
  }
  function retry(s,p){
   if(session!==s)return;
   p.retry=null;
   while(p.pending.length){
    if(!write(s,p,p.pending[0])){
     if(session===s&&p.recovery?.step!=='waiting')p.retry=setTimeout(()=>retry(s,p),50);
     return;
    }
    p.pending.shift();
   }
  }
  // A single encode for all recipients, including the full snapshot. Gaps in
  // the monotonic sequence are legitimate (personal messages, dropped samples).
  function send(s,type,value=null,important=true,only=null){
   if(session!==s)return false;
   let text;
   const message=[type,++s.outgoing,value];
   if(type!=='hello')message.push(s.round);
   try{text=JSON.stringify(message)}catch(_){return stop(s,INVALID)}
   if(!fits(text))return stop(s,'Dati di gioco troppo grandi. Ricreate la stanza.');
   let sent=false;
   for(const p of s.peers){
    if(session!==s)return false;
    if((only&&only!==p)||!p.connected||!important&&p.pending.length)continue;
    if(p.recovery&&!type.startsWith('sync'))continue;
    if(!p.pending.length&&write(s,p,text)){sent=true;continue}
    if(!important||s!==session||p.recovery?.step==='waiting')continue;
    if(p.pending.length>=8){recover(s,p,FAILED);continue}
    p.pending.push(text);
    if(p.retry===null)p.retry=setTimeout(()=>retry(s,p),50);
    sent=true;
   }
   return sent&&session===s;
  }
  function heartbeat(s){
   if(session!==s)return;
   const t=now();
   const late=t-s.beat>3500&&!s.deferredBeat;s.beat=t;s.deferredBeat=late;
   if(frozen(s))countdown(s);
   if(session!==s)return;
   if(t>s.deadline)return stop(s,s.phase==='opening'&&s.host?'Stanza scaduta. Creane una nuova.':TIMEOUT);
   // Queued WebSocket messages may run just AFTER an overdue timer
   // when Android returns to the game. Allow one pass through its queue.
   if(late&&s.online&&s.phase==='live')return;
   for(const p of s.peers){
    if(!p.connected||p.recovery||session!==s)continue;
    if(!p.hello){
     if(t-p.lastReceived>16000)return stop(s,TIMEOUT);
     continue;
    }
    const silent=s.phase!=='loading'&&t-p.lastReceived>20000;
    const stalled=s.phase==='live'&&!frozen(s)&&(!paused(s)&&t-p.lastGame>20000||
     t>s.pauseDeadline||s.remoteHold&&t>s.holdDeadline);
    if(silent||stalled||s.online&&p.blocked!==null&&t-p.blocked>=3000){
     recover(s,p);continue;
    }
    if(t-p.lastSent>=4000)send(s,'ping',null,false,p);
   }
  }
  function begin(s){
   s.phase='live';s.deadline=s.pauseDeadline=Infinity;refresh(s);
   if(s.host&&!send(s,'go'))return;
   if(s.online)s.lan.playing?.(s.count);
   cb.begin?.();
  }
  function loading(s){
   cb.status?.('loading',{local:s.localReady,peer:ready(s)});
   if(session===s&&s.phase==='loading'&&s.host&&s.localReady&&ready(s)&&!frozen(s))begin(s);
  }
  async function load(s,continuing){
   try{
    const round=s.round;
    s.localReady=s.nextQueued=false;resetPause(s);
    for(const p of s.peers)p.ready=false;
    s.phase='loading';s.deadline=now()+90000;
    const mate=s.roster[s.host?1:0];
    const game={level:s.level,host:s.host,variant:s.variant,count:s.count};
    cb.status?.('connected',game);
    if(session!==s)return;
    const ok=await cb.load?.({...game,localId:s.local.id,mateId:mate.id,mateCustom:mate.custom,
     seat:s.seat,roster:s.roster,seed:s.seed,continuing});
    if(session!==s||s.round!==round)return;
    if(ok===false)throw Error();
    s.localReady=true;
    send(s,'ready');
    if(session===s)loading(s);
   }catch(_){stop(s,'Caricamento co-op non riuscito. Riprova.')}
  }
  function resetPause(s){
   s.pauseOwner=null;s.pauseRevision=0;s.remoteHold=false;s.pauseDeadline=s.holdDeadline=Infinity;
  }
  function showPause(s){
   if(session===s)cb.pause?.(paused(s),{owner:s.pauseOwner,mine:mine(s),canResume:canResume(s),recovering:recovering(s)});
  }
  function broadcastPause(s,p=null){
   return send(s,'pause',[s.pauseOwner,s.pauseRevision,frozen(s)],true,p);
  }
  // The host serializes crossed requests. Pick the authenticated sender
  // from its wire, never from a guest-supplied identity. The revision
  // prevents a delayed request from reacquiring a pause already released.
  function requestPause(s,on,revision,p=null){
   const seat=p?p.seat:0;
   if(frozen(s)||revision!==s.pauseRevision||(on?s.pauseOwner!==null:s.pauseOwner!==seat)){
    if(p)broadcastPause(s,p);
    return false;
   }
   s.pauseOwner=on?seat:null;s.pauseRevision++;
   if(!on)refresh(s);
   if(!broadcastPause(s))return false;
   showPause(s);return true;
  }
  function acceptOwner(s,owner,revision){
   if(owner!==null&&!rank(owner,s.count-1)||!Number.isSafeInteger(revision)||revision<s.pauseRevision||
      (owner!==null)!==(revision%2===1)||revision===s.pauseRevision&&s.pauseOwner!==owner)return false;
   s.pauseOwner=owner;s.pauseRevision=revision;
   return true;
  }
  function hold(s,on){
   s.remoteHold=on;
   // A missing release must not leave a healthy socket paused indefinitely.
   s.holdDeadline=on?now()+35000:Infinity;
  }
  function validResult(s,won,stats){
   const total=quota(s.level,s.variant,s.count);
   return typeof won==='boolean'&&record(stats)&&stats.mode==='coop'&&stats.level===s.level&&
    Number.isInteger(stats.kills)&&stats.kills>=0&&stats.kills<=total&&(!won||stats.kills===total)&&
    ['personalKills','mateKills','rescues','mateRescues'].every(k=>Number.isSafeInteger(stats[k])&&stats[k]>=0&&stats[k]<1e6)&&
    stats.personalKills+stats.mateKills===stats.kills&&
    Number.isSafeInteger(stats.score)&&stats.score>=0&&Object.keys(stats).length===8;
  }
  function finish(s,won,stats){
   if(s.host&&s.count===2&&validResult(s,won,stats))stats=[stats,{...stats,personalKills:stats.mateKills,
    mateKills:stats.personalKills,rescues:stats.mateRescues,mateRescues:stats.rescues}];
   if(!Array.isArray(stats)||stats.length!==s.count||stats.some(r=>!validResult(s,won,r)||r.kills!==stats[0].kills)||
    stats.reduce((sum,r)=>sum+r.personalKills,0)!==stats[0].kills)return stop(s,INVALID);
   s.result=[won,stats];
   s.phase=won&&s.level===quotas.length?'complete':'result';
   s.won=won;s.localReady=s.votesReady=false;resetPause(s);
   for(const p of s.peers)p.ready=false;
   if(s.host)send(s,'end',s.result);
   if(session!==s)return false;
   cb.finish?.(won,stats[s.seat]);
   return true;
  }
  function advance(s,level,seed,saw){
   if(!Array.isArray(saw)||saw.length!==s.count||
      saw.some((v,i)=>typeof v!=='boolean'||v&&!s.roster[i].saw)||saw[s.seat]!==s.localSaw)return stop(s,INVALID);
   s.roster=s.roster.map((p,i)=>({...p,saw:saw[i]}));
   s.level=level;s.seed=seed;s.round++;s.result=null;
   load(s,s.won);
   return true;
  }
  function readiness(s){
   // A host vote alone is not consent from the other two guests.
   if(s.host&&s.multi&&!frozen(s)){
    for(const p of s.peers){
     const votes=s.localReady&&s.peers.every(other=>other===p||other.ready);
     if(votes)send(s,'votes',true,true,p);
    }
   }
   cb.status?.('ready',{local:s.localReady,peer:ready(s)&&(s.host||s.count===2||s.votesReady)});
   if(session!==s||s.phase!=='result'||!s.host||!ready(s)||!s.localReady||frozen(s))return;
   const level=s.level+Number(s.won);
   let seed=chooseSeed();
   if(seed===s.seed)seed=seed%0x7fffffff+1;
   const saw=[s.localSaw,...s.peers.map(p=>p.saw)];
   if(send(s,'advance',[level,seed,saw]))advance(s,level,seed,saw);
  }
  function next(){
   const s=session;
   if(s?.phase!=='result'||s.localReady||s.nextQueued)return false;
   // A checkpoint is crossed together. If a link drops while the result
   // travels, replay this request once the recovery barrier opens.
   const chapter=s.won&&host.UTChapters?.get(s.level);
   const crossing=chapter&&!chapter.final&&chapter.next===s.level+1;
   if(frozen(s)){
    if(!crossing)return false;
    s.nextQueued=true;return true;
   }
   s.localSaw=s.roster[s.seat].saw&&(!!crossing||localHero(s.local.id).saw);
   if(!send(s,'next',s.localSaw))return false;
   s.localReady=true;readiness(s);return session===s;
  }
  // During a transport recovery all healthy links stay open and paused.
  // Reserve each seat independently, resume the room after the last sync.
  function countdown(s){
   const until=Math.min(...s.peers.map(p=>p.recovery?.until??Infinity));
   const seconds=Math.ceil((until-now())/1000);
   if(seconds<=0)return stop(s,'Tempo di rientro scaduto. Crea una nuova stanza.');
   cb.status?.('reconnecting',{seconds,phase:s.phase});
  }
  function interrupt(s,p,remaining){
   if(!p.hello||!s.online||s.phase==='opening')return stop(s,FAILED);
   if(!Number.isFinite(remaining)||remaining<=0||remaining>30000)return stop(s,TIMEOUT);
   clearTimeout(p.retry);p.retry=null;p.pending.length=0;p.blocked=null;
   const first=!frozen(s);
   const until=Math.min(p.recovery?.until??Infinity,now()+remaining);
   p.recovery={until,step:'waiting'};
   if(first&&s.phase==='live'){
    if(s.host)broadcastPause(s);
    showPause(s);
   }
   countdown(s);
  }
  function restore(s,p){
   if(p.recovery?.step!=='waiting')return stop(s,INVALID);
   p.recovery.step='sync';
   p.recovery.readySent=s.localReady;
   if(!s.host)return;
   const state={phase:s.phase,level:s.level,seed:s.seed,paused:s.pauseOwner!==null,ready:s.localReady,
     pauseOwner:s.pauseOwner,pauseRevision:s.pauseRevision,
     saw:s.roster.map(m=>m.saw)};
   if(s.phase==='live'){
    state.frame=cb.snapshot?.();
    if(!state.frame)return stop(s,FAILED);
   }else if(s.result)state.result=s.result;
   send(s,'syncState',state,true,p);
  }
  function release(s,p){
   const notify=s.phase==='loading'&&s.localReady&&!p.recovery.readySent;
   p.recovery=null;
   p.lastGame=p.lastReceived=now();s.pauseDeadline=Infinity;
   if(notify)send(s,'ready',null,true,p);
   if(frozen(s))return;
   cb.status?.('restored',{phase:s.phase,paused:paused(s)});
   if(s.phase==='live'){
    refresh(s);
    if(s.host)for(const other of s.peers)if(other!==p)broadcastPause(s,other);
    showPause(s);
   }else if(s.phase==='loading'){
    s.deadline=now()+90000;
    loading(s);
   }else if(s.phase==='result'){
    if(s.nextQueued){s.nextQueued=false;next()}
    else readiness(s);
   }
  }
  function sync(s,p,key,data,round){
   if(!Number.isSafeInteger(round)||round<1)return stop(s,INVALID);
   const r=p.recovery;
   if(s.host){
    if(key!=='syncAck'||r.step!=='sync'||round!==s.round||!Array.isArray(data)||data.length!==2||
       data.some(v=>typeof v!=='boolean')||data[1]&&!s.roster[p.seat].saw)return stop(s,INVALID);
    p.ready=data[0];p.saw=data[1];
    if(send(s,'syncGo',s.peers.some(v=>v!==p&&v.recovery),true,p))release(s,p);
    return;
   }
   if(key==='syncGo'&&r.step==='ack'&&round===s.round&&typeof data==='boolean'){
    if(s.phase==='live')hold(s,data);
    return release(s,p);
   }
   if(key!=='syncState'||r.step!=='sync'||!record(data)||!safe(data)||
      typeof data.paused!=='boolean'||typeof data.ready!=='boolean')return stop(s,INVALID);
   if(s.phase==='result'&&round===s.round+1&&data.phase==='loading'&&
      data.level===s.level+Number(s.won)&&validSeed(data.seed)&&data.seed!==s.seed){
    if(!advance(s,data.level,data.seed,data.saw))return;
   }
   if(round!==s.round||data.level!==s.level||data.seed!==s.seed)return stop(s,INVALID);
   if(data.phase==='live'){
    if(data.paused!==(data.pauseOwner!==null)||!acceptOwner(s,data.pauseOwner,data.pauseRevision))return stop(s,INVALID);
    if(s.phase==='loading'&&s.localReady){begin(s);showPause(s)}
    if(s.phase!=='live'||!record(data.frame)||cb.frame?.(data.frame,true)!==true)return stop(s,INVALID);
   }else if(data.phase==='result'||data.phase==='complete'){
    if(!Array.isArray(data.result)||data.result.length!==2)return stop(s,INVALID);
    if(s.phase==='live'&&!finish(s,...data.result))return;
    if(s.phase!==data.phase||JSON.stringify(s.result)!==JSON.stringify(data.result))return stop(s,INVALID);
    p.ready=data.ready;
   }else if(s.phase==='loading'&&data.phase==='loading')p.ready=data.ready;
   else return stop(s,INVALID);
   r.step='ack';r.readySent=s.localReady;
   send(s,'syncAck',[s.localReady,s.localSaw]);
  }
  function waiting(s){
   const codes=s.codes.slice(),taken=s.peers.map(p=>p.hello);
   const joined=1+taken.filter(Boolean).length;
   if(codes.every(codeOK)){
    const code=codes.find((v,i)=>!taken[i])||codes[0];
    cb.status?.('waiting',{ip:s.ip,code,codes,taken,online:s.online,level:s.level,count:s.count,joined});
   }
   for(const p of s.peers)if(p.hello)send(s,'lobby',joined,true,p);
  }
  function greet(s,p,data,seq){
   if(!Array.isArray(data)||data.length!==3)return stop(s,INVALID);
   if(data[0]!==s.protocol)return stop(s,'Versioni incompatibili. Aggiornate il gioco su tutti i telefoni.');
   const [,member,choice]=data;
   if(!safe(member)||!validHero(member))return stop(s,INVALID);
   if(s.host){
    if(choice!==null)return stop(s,INVALID);
    s.roster[p.seat]=member;
   }else{
    if(!Array.isArray(choice)||choice.length!==6||!validLevel(choice[0])||!validSeed(choice[1])||
      !['A','B'].includes(choice[2])||!validCount(choice[4])||!rank(choice[5],choice[4]-1)||
      choice[5]===0||quota(choice[0],choice[2],choice[4])!==choice[3])return stop(s,INVALID);
    [s.level,s.seed,s.variant,,s.count,s.seat]=choice;
    s.roster[0]=member;
    s.deadline=now()+600000;
   }
   p.hello=true;p.incoming=seq;p.lastReceived=now();
   // This separate handshake negotiates private reconnect tickets with an
   // already deployed relay. It carries no profile or appearance information.
   if(s.online&&!send(s,'hello',[RESUME_PROTOCOL,null,null],true,p))return;
   if(!s.host)return;
   if(!s.peers.every(v=>v.hello))return waiting(s);
   if(send(s,'roster',s.roster))load(s,false);
  }
  function packet(s,p,text){
   if(!fits(text))return stop(s,INVALID);
   const msg=JSON.parse(text);
   if(!Array.isArray(msg))return stop(s,INVALID);
   const [key,seq,data,round]=msg;
   if(!Number.isSafeInteger(seq)||seq<1||typeof key!=='string')return stop(s,INVALID);
   if(seq<=p.incoming)return;
   if(!p.hello){
    if(key!=='hello'||msg.length!==3)return stop(s,INVALID);
    return greet(s,p,data,seq);
   }
   if(s.online&&key==='hello'&&!p.transportReady&&msg.length===3&&
      Array.isArray(data)&&data.length===3&&data[0]===RESUME_PROTOCOL&&data[1]===null&&data[2]===null){
    p.transportReady=true;p.incoming=seq;p.lastReceived=now();return;
   }
   if(p.recovery){
    if(msg.length!==4)return stop(s,INVALID);
    if(p.recovery.step==='waiting')return;
    p.incoming=seq;
    return sync(s,p,key,data,round);
   }
   if(msg.length!==4||!Number.isSafeInteger(round)||round<1||round>s.round)return stop(s,INVALID);
   if(round<s.round)return;
   p.incoming=seq;p.lastReceived=now();
   if(key==='ping'&&data===null||s.phase==='complete')return;
   if(s.phase==='opening'&&!s.host){
    if(key==='lobby'&&validCount(data)&&data<s.count){
     cb.status?.('lobby',{level:s.level,count:s.count,joined:data});return;
    }
    if(key!=='roster'||!Array.isArray(data)||data.length!==s.count||!safe(data)||!data.every(validHero)||
       !sameHero(s.local,data[s.seat])||!sameHero(s.roster[0],data[0]))return stop(s,INVALID);
    s.roster=data;load(s,false);return;
   }
   if(s.phase==='result'){
    if(s.host&&(key==='input'||key==='askPause')&&!p.ready)return;
    if(!s.host&&key==='end'&&JSON.stringify(data)===JSON.stringify(s.result))return;
    if(key==='votes'&&!s.host&&s.count>2&&data===true){
     s.votesReady=true;readiness(s);return;
    }
    if(key==='next'&&typeof data==='boolean'&&!p.ready&&(!data||s.roster[s.host?p.seat:0].saw)){
     p.ready=true;p.saw=data;readiness(s);return;
    }
    if(!s.host&&key==='advance'&&s.localReady&&p.ready&&Array.isArray(data)&&data.length===3&&
       data[0]===s.level+Number(s.won)&&validLevel(data[0])&&validSeed(data[1])&&data[1]!==s.seed){
     advance(s,...data);return;
    }
    return stop(s,INVALID);
   }
   if(s.phase==='loading'){
    if(key==='ready'&&data===null){
     p.ready=true;loading(s);return;
    }
    if(!s.host&&key==='go'&&data===null&&p.ready&&s.localReady){begin(s);return}
    return stop(s,INVALID);
   }
   if(s.phase!=='live')return stop(s,INVALID);
   if(s.host&&key==='askPause'&&Array.isArray(data)&&data.length===2&&
      typeof data[0]==='boolean'&&Number.isSafeInteger(data[1])&&data[1]>=0){
    requestPause(s,data[0],data[1],p);return;
   }
   if(!s.host&&key==='pause'&&Array.isArray(data)&&data.length===3&&typeof data[2]==='boolean'){
    const update=data[0]!==s.pauseOwner||data[2]!==s.remoteHold||s.pauseDeadline!==Infinity;
    if(!acceptOwner(s,data[0],data[1]))return stop(s,INVALID);
    hold(s,data[2]);s.pauseDeadline=Infinity;
    if(update){
     if(!paused(s))refresh(s);
     showPause(s);
    }
    return;
   }
   if(!s.host&&key==='end'&&Array.isArray(data)&&data.length===2){
    finish(s,data[0],data[1]);return;
   }
   // The transport identifies the source. Never accept a player index in an
   // input, or let a connected guest submit a frame or a score to the host.
   if(s.host&&key==='input'&&controls(data)){
    if(paused(s))return;
    if(cb.input?.(data,p.seat)===false)return stop(s,INVALID);
    p.lastGame=p.lastReceived;
    return;
   }
   if(!s.host&&key==='frame'&&record(data)&&safe(data)){
    if(paused(s))return;
    if(cb.frame?.(data)===false)return stop(s,INVALID);
    p.lastGame=p.lastReceived;
    return;
   }
   stop(s,INVALID);
  }
  function receive(s,kind,text,seat=1){
   if(session!==s)return;
   try{
    if(kind==='closed')return stop(s,typeof text==='string'&&text.trim()?text.slice(0,200):FAILED);
    if(!Number.isInteger(seat)||seat<1||seat>s.peers.length)return stop(s,INVALID);
    const p=s.peers[seat-1];
    if(kind==='reconnecting')return interrupt(s,p,text);
    if(kind==='resumed')return restore(s,p);
    if(kind==='waiting'&&s.phase==='opening'&&s.host&&fits(text)){
     const room=JSON.parse(text);
     if(!record(room)||!codeOK(room.code))return stop(s,INVALID);
     if(s.online){
      if(room.online!==true||room.ip!==''||s.codes.includes(room.code))return stop(s,INVALID);
      if(!s.codes.some(Boolean))s.deadline=now()+600000;
     }else if(!privateIP(room.ip))return stop(s,INVALID);
     s.ip=room.ip;s.codes[seat-1]=room.code;
     return waiting(s);
    }
    if(kind==='connected'&&s.phase==='opening'&&!p.connected&&text===(s.host?'host':'guest')){
     p.connected=true;p.lastReceived=now();
     const choice=s.host?[s.level,s.seed,s.variant,quota(s.level,s.variant,s.count),s.count,seat]:null;
     send(s,'hello',[s.protocol,s.local,choice],true,p);return;
    }
    if(kind==='data'&&p.connected){packet(s,p,text);return}
    stop(s,INVALID);
   }catch(_){stop(s,INVALID)}
  }
  function open(leader,id,ip,code,lan=host.TurnoLAN,level=1,count=2){
   leave();
   const local=localHero(hero(id)?id:'edo');
   if(!validHero(local)){
    cb.closed?.('Profilo del personaggio non disponibile. Riapri Personaggi.');return false;
   }
   if(leader&&!validLevel(level)){cb.closed?.('Scegli un livello disponibile.');return false}
   const online=lan!==host.TurnoLAN;
   if(!lan){cb.closed?.('La co-op locale richiede la versione Android con rete locale.');return false}
   const multi=leader&&count>2;
   if(!validCount(count)||multi&&(!lan.hostSquad||!lan.sendTo)){
    cb.closed?.('Questa versione di rete non supporta la squadra selezionata.');return false;
   }
   if(!leader&&(!(online?ip==='':privateIP(ip))||!codeOK(code))){
    cb.closed?.(online?'Inserisci il codice di 8 cifre della stanza.':
     'Inserisci l’indirizzo IP privato e il codice di 8 cifre della stanza.');return false;
   }
   recipient?.leave();
   const s=session=recipient={lan,online,protocol:online?INTERNET:VERSION,beat:now(),host:leader,local,seed:leader?chooseSeed():null,
    variant:host.ArcCombat?.variant==='B'?'B':'A',result:null,count,multi,seat:leader?0:1,
    localSaw:local.saw,roster:[local],peers:Array.from({length:count-1},(_,i)=>peer(i+1)),
    codes:Array(online?count-1:1).fill(null),ip,
    level:leader?level:0,round:1,phase:'opening',localReady:false,pauseOwner:null,pauseRevision:0,remoteHold:false,
    outgoing:0,deadline:now()+(online?90000:leader?600000:16000),receive,leave};
   try{
    s.timer=setInterval(()=>heartbeat(s),1000);
    cb.status?.('joining',{hosting:leader,online});
    if(session!==s)return false;
    if((multi?lan.hostSquad(count):leader?lan.host():lan.join(ip,code))===false)return stop(s,FAILED);
    return session===s;
   }catch(_){return stop(s,FAILED)}
  }
  return {
   host:(id,transport,level,count)=>open(true,id,'','',transport,level,count),
   join:(ip,code,id,transport)=>open(false,id,ip,code,transport),leave,next,
   get level(){return session?.level||0},
   get active(){return !!session?.peers.every(p=>p.connected)},
   get isHost(){return !!session?.host},
   get playing(){return session?.phase==='live'},
   get paused(){return !!session&&paused(session)},
   get seat(){return session?.seat??null},
   get pauseOwner(){return session?.pauseOwner??null},
   get recovering(){return !!session&&recovering(session)},
   get canResume(){return !!session&&canResume(session)},
   sendInput(value){
    const s=session;
    return !!(s?.phase==='live'&&!s.host&&!paused(s)&&controls(value)&&send(s,'input',value,false));
   },
   sendFrame(value){
    const s=session;
    return !!(s?.phase==='live'&&s.host&&!paused(s)&&record(value)&&send(s,'frame',value,false));
   },
   setPaused(on){
    const s=session;
    if(s?.phase!=='live'||typeof on!=='boolean'||recovering(s))return false;
    if(s.pauseOwner!==null&&!mine(s))return false;
    if(on===mine(s))return s.pauseDeadline===Infinity;
    if(s.host)return requestPause(s,on,s.pauseRevision);
    if(s.pauseDeadline!==Infinity)return true;
    s.pauseDeadline=now()+20000;
    if(send(s,'askPause',[on,s.pauseRevision]))return true;
    s.pauseDeadline=Infinity;return false;
   },
   end(won,stats){
    const s=session;
    return !!(s?.phase==='live'&&s.host&&!frozen(s)&&finish(s,won,stats));
   }
  };
 }
 host.UTCoop={create,receive(kind,text,seat){recipient?.receive(recipient,kind,text,seat)}};
})(typeof window==='undefined'?globalThis:window);
