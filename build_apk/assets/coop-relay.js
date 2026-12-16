/* The native application supplies the fixed, CSP-allowlisted WebSocket URL.
 * Legacy relays still use create/join v1 and can carry a full 2.0 match.
 * The updated service offers an in-memory ticket after the game handshake. */
(function(host){
 'use strict';
 const MAX=128*1024,FAILED='Stanza Internet non raggiungibile. Controlla la rete e riprova.';
 const EXPIRED='Tempo di rientro scaduto. Crea una nuova stanza.';
 const codeOK=v=>typeof v==='string'&&/^\d{8}$/.test(v);
 const now=()=>host.performance?.now?.()??Date.now();
 function endpoint(){
  try{
   const url=host.TurnoLAN?.relayUrl?.();
   const match=typeof url==='string'&&/^wss:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}(?::([1-9]\d{0,4}))?\/room$/.exec(url);
   if(match&&(!match[1]||+match[1]<=65535)&&typeof host.WebSocket==='function')return url;
  }catch(_){}
  return '';
 }
 // An N-player host owns N−1 independent pairs. Protocol v2 relays
 // retain a private ticket for each side, v1 needs a standby instead.
 // Old relays have no session tickets. Once the roster and map are ready,
 // each endpoint holds a private waiting socket so either phone can change
 // networks without losing its slot. Only the healthy end needs to survive.
 // No second copy of the game stream and no room codes or proofs on disk.
 function standby(s,seat,online,freeze,take){
  // Idle v1 listeners were being cut by the path before the ten-minute
  // invitation expiry, sometimes on both phones in the same millisecond.
  // Stagger the pairs and the two ends of each pair. A replacement opens
  // alongside the current listener until the peer confirms its new offer.
  let incoming=null,next=null,outgoing=null,offer=null,winner=null,busy=false,dead=false;
  let armTimer,dialTimer,tries=0,listenDelay=2400,rotations=0,confirmedPeer=false;
  const leader=s.role==='host';
  const firstRotation=leader?116000+(seat-1)*10000:206000+Number(s.code)%20000;
  function wake(){
   if(!usable())return;
   if(busy){
    if(outgoing?.ws?.readyState===0)closeOne(outgoing);
    dial(65+seat*31);
   }else if(!incoming&&!next&&listenDelay<30000)arm(200);
  }
  host.addEventListener?.('online',wake);
  const token=()=>Array.from(host.crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
  const proof=t=>typeof t==='string'&&/^[a-f0-9]{48}$/.test(t);
  const usable=()=>!dead&&online()&&!s.ticket;
  const live=r=>usable()&&(incoming===r||next===r||outgoing===r);
  function closeOne(r){
   if(!r)return;
   clearTimeout(r.guard);
   if(r===incoming)incoming=null;
   if(r===next)next=null;
   if(r===outgoing)outgoing=null;
   if(r===winner)winner=null;
   if(r.ws){
    r.ws.onopen=r.ws.onmessage=r.ws.onerror=r.ws.onclose=null;
    try{r.ws.close()}catch(_){}
   }
  }
  function stop(){
   host.removeEventListener?.('online',wake);
   dead=true;clearTimeout(armTimer);clearTimeout(dialTimer);
   closeOne(incoming);closeOne(next);closeOne(outgoing);offer=null;
  }
  function arm(delay){
   if(!usable()||next||busy)return;
   clearTimeout(armTimer);
   armTimer=setTimeout(()=>{
    if(usable()&&!next&&!busy)connect(true,{dial:token(),answer:token()});
   },delay);
  }
  function control(...args){
   if(!usable()||busy||s.ws?.readyState!==1)return false;
   try{s.ws.send(JSON.stringify(['~slot',...args]));return true}catch(_){return false}
  }
  function advertise(r){
   r.after=s.sent;
   return control(r.code,r.secret.dial,r.secret.answer);
  }
  function install(r){
   if(!usable()||busy||!r||r!==next||!r.waiting||r.paired)return;
   clearTimeout(r.guard);
   closeOne(incoming);incoming=r;next=null;
   // Count from creation, so waiting for an ACK never stretches the lease.
   const renewal=rotations++?180000:firstRotation;
   arm(Math.max(1000,renewal-(now()-r.started)));
  }
  function registered(r,code){
   r.waiting=true;r.code=code;clearTimeout(r.guard);listenDelay=2400;
   if(busy)return;
   if(!advertise(r))return lost(r);
   if(!incoming)return install(r);
   // Both offers are usable if the primary dies during the handoff.
   // A previous client acknowledges indirectly when it receives a later
   // game update on the same FIFO. While paused it sends no sample ACK.
   r.guard=setTimeout(()=>{
    if(!live(r)||busy||next!==r)return;
    if(!confirmedPeer&&s.ws?.readyState===1&&!s.ws.bufferedAmount)install(r);
    else lost(r);
   },15000);
  }
  function dial(delay){
   if(!usable()||!busy||!offer||winner||outgoing||tries>=(s.count>2?8:10))return;
   clearTimeout(dialTimer);
   dialTimer=setTimeout(()=>{
    if(usable()&&busy&&offer&&!winner&&!outgoing){tries++;connect(false,offer)}
   },delay);
  }
  function rescue(){
   if(!usable()||(!offer&&!incoming?.waiting&&!next?.waiting))return false;
   if(!busy){
    busy=true;clearTimeout(armTimer);
    if(next?.waiting&&!next.paired)clearTimeout(next.guard);
    freeze();
    // Prefer a single call from the guest. The leader alone selects a
    // winner if a delayed mobile connection crosses the reverse call.
    dial(leader?1550:170);
   }
   return true;
  }
  function lost(r){
   if(!live(r))return;
   closeOne(r);
   if(busy){
    if(!r.local&&r.paired)offer=null;
    // Losing the local listener at the same time as the primary must
    // not reschedule the reverse call ahead of the other seats.
    if(!r.local||r.verified)dial(Math.min(s.count>2?5500:3600,480*2**tries));
   }else{
    // If a candidate disappeared after offering itself, advertise the old
    // code again. A withdrawal only applies to the matching offer.
    if(r.waiting){
     if(incoming?.waiting)advertise(incoming);
     else control(null,r.code);
    }
    if(next?.waiting)install(next);
    else if(!next){
     arm(listenDelay);
     listenDelay=Math.min(30000,listenDelay*2);
    }
   }
  }
  function guard(r,ms){
   clearTimeout(r.guard);r.guard=setTimeout(()=>lost(r),ms);
  }
  function send(r,value){
   try{r.ws.send(JSON.stringify(value));return true}catch(_){lost(r);return false}
  }
  function promote(r){
   const ws=r.ws;
   r.ws=null;stop();take(ws);
  }
  function connect(local,secret){
   const r={local,secret,ws:null,waiting:false,paired:false,verified:false};
   if(local){r.started=now();next=r}else outgoing=r;
   try{r.ws=new host.WebSocket(s.url)}catch(_){lost(r);return}
   const ws=r.ws;
   guard(r,local?13000:5000);
   ws.onclose=ws.onerror=()=>lost(r);
   ws.onopen=()=>{
    if(live(r))send(r,local?{action:'create',version:1}:{action:'join',version:1,code:secret.code});
   };
   ws.onmessage=e=>{
    if(!live(r))return;
    let m=null;
    try{if(typeof e.data==='string'&&e.data.length<512)m=JSON.parse(e.data)}catch(_){}
    if(!r.paired){
     if(local&&!r.waiting&&m?.event==='waiting'&&codeOK(m.code)){
      return registered(r,m.code);
     }
     if(local&&m?.event==='error'&&/troppi tentativi/i.test(m.message)){
      listenDelay=61000;return lost(r);
     }
     if(!local&&m?.event==='error'&&/stanza (inesistente|scaduta|già occupata)/i.test(m.message)){
      offer=null;return lost(r);
     }
     if(m?.event!=='connected'||m.role!==(local?'host':'guest')||local&&!r.waiting)return lost(r);
     r.paired=true;guard(r,5000);
     if(!local)send(r,['~proof',secret.dial]);
     return;
    }
    if(!Array.isArray(m))return lost(r);
    if(!r.verified){
     // No game data or proof from a listener goes to an unverified caller.
     if(m.length!==2||m[0]!=='~proof'||m[1]!== (local?secret.dial:secret.answer))return lost(r);
     if(!rescue()||!live(r))return;
     r.verified=true;
     if(local&&!send(r,['~proof',secret.answer]))return;
     if(leader){
      if(winner&&winner!==r)return lost(r);
      winner=r;send(r,['~take']);
     }
     return;
    }
    if(m.length!==1)return lost(r);
    if(!leader&&m[0]==='~take'){
     if(send(r,['~ok']))promote(r);
    }else if(leader&&r===winner&&m[0]==='~ok')promote(r);
    else lost(r);
   };
  }
  // Recovery of live seats takes priority over replenishing reserves.
  // Three returning pairs can share the same NAT and admission budget.
  arm(s.resumes&&s.count>2?8000:400);
  return {stop,rescue,ready:()=>!!(incoming?.waiting&&offer),
   received(seq){if(next?.waiting&&seq>next.after)install(next)},
   accept(m){
    if(!usable()||busy)return;
    // The short forms are ignored by 2.6.1. No new application packet.
    if(m.length===2&&codeOK(m[1])){
     if(next?.code===m[1]||incoming?.code===m[1])confirmedPeer=true;
     if(next?.code===m[1])install(next);
    }else if(m.length===3&&m[1]===null&&offer?.code===m[2]){
     offer=null;
    }else if(m.length===4&&codeOK(m[1])&&proof(m[2])&&proof(m[3])&&m[2]!==m[3]){
     offer={code:m[1],dial:m[2],answer:m[3]};
     control(m[1]);
    }
   }
  };
 }
 function channel(seat){
  let active=null;
  const notify=(kind,text)=>host.UTCoop.receive(kind,text,seat);
  function disconnect(s){
   const ws=s.ws;
   if(!ws)return;
   s.ws=null;clearTimeout(s.attempt);
   ws.onopen=ws.onmessage=ws.onerror=ws.onclose=null;
   try{ws.close()}catch(_){}
  }
  function close(){
   const s=active;
   if(!s)return;
   active=null;host.removeEventListener?.('online',wakeTicket);
   clearTimeout(s.timer);clearTimeout(s.retry);
   s.reserve?.stop();
   if(s.live&&!s.ticket&&s.ws?.readyState===1){
    try{s.ws.send('["~bye"]')}catch(_){}
   }
   if(s.ticket&&s.ws?.readyState===1){
    try{s.ws.send('{"action":"leave"}')}catch(_){}
   }
   disconnect(s);
   s.ticket=null;
  }
  function fail(s,msg){
   if(active!==s)return;
   close();
   notify('closed',msg);
  }
  function open(leader,code){
   close();
   const url=endpoint();
   if(!url||(!leader&&!codeOK(code)))return false;
   const s=active={ws:null,connected:false,waiting:false,timer:null,retry:null,delay:1000,
    role:leader?'host':'guest',code,url,ticket:null,until:0,live:false,reserve:null,sent:0,received:0,acked:0,credit:6,refill:now(),acks:new Float64Array(16),rtt:0,resumes:0};
   // A service waking from idle can take longer than a normal connection.
   s.timer=setTimeout(()=>fail(s,FAILED),90000);
   connect(s);
   return active===s;
  }
  function suspend(s,ms){
   if(!Number.isInteger(ms)||ms<1||ms>30000)return fail(s,EXPIRED);
   s.until=Math.min(s.until||Infinity,now()+ms);
   const remaining=Math.ceil(s.until-now());
   clearTimeout(s.timer);
   s.timer=setTimeout(()=>fail(s,EXPIRED),Math.max(0,remaining));
   notify('reconnecting',remaining);
  }
  function wakeTicket(){
   const s=active;
   if(!s?.ticket||!s.until||now()>=s.until||s.ws&&s.ws.readyState!==0)return;
   // Android may report connectivity immediately after a failed attempt.
   // Expedite an unsent resume only. Never replay one already in flight.
   disconnect(s);clearTimeout(s.retry);
   s.retry=setTimeout(()=>connect(s),65+seat*31);
  }
  function retry(s){
   if(active!==s)return;
   disconnect(s);clearTimeout(s.retry);
   s.retry=setTimeout(()=>connect(s),s.delay);
   // A full squad can share a public IP; taper retries to respect relay limits.
   s.delay=s.ticket?Math.min(s.delay*2.7,s.count>2?5800:3200):Math.min(s.delay*2,8000);
  }
  function enable(s){
   if(active!==s||s.ticket||s.reserve||!s.live||!host.crypto?.getRandomValues)return;
   s.reserve=standby(s,seat,()=>active===s,()=>{
    disconnect(s);suspend(s,30000);
   },ws=>{
    if(active!==s){ws.close();return}
    s.reserve=null;s.ws=ws;
    ws.onerror=ws.onclose=()=>lost(s,ws,true);
    ws.onmessage=e=>message(s,ws,e);
    resume(s);
    enable(s);
   });
  }
  function resume(s){
   clearTimeout(s.timer);clearTimeout(s.attempt);clearTimeout(s.retry);
   s.until=0;s.delay=1000;s.received=s.sent=s.acked=0;
   s.credit=6;s.refill=now();s.rtt=0;s.resumes++;
   notify('resumed');
  }
  function reconnect(){
   const s=active;
   if(!s?.connected)return false;
   if(!s.ticket)return s.reserve?.rescue()??false;
   if(!s.until){
    s.delay=300+60*seat;
    suspend(s,30000);
   }
   retry(s);
   return true;
  }
  function event(s,msg){
   if(msg?.event==='error')return fail(s,typeof msg.message==='string'?msg.message.slice(0,160):FAILED);
   if(!s.connected){
    if(s.role==='host'&&!s.waiting&&msg?.event==='waiting'&&codeOK(msg.code)){
     clearTimeout(s.timer);s.waiting=true;s.code=msg.code;
     return notify('waiting',JSON.stringify({online:true,ip:'',code:msg.code}));
    }
    if(msg?.event==='connected'&&msg.role===s.role&&(s.role==='guest'||s.waiting)){
     clearTimeout(s.timer);s.connected=true;
     return notify('connected',s.role);
    }
    return fail(s,FAILED);
   }
   if(msg?.event==='ticket'&&!s.ticket&&typeof msg.ticket==='string'&&/^[a-f0-9]{64}$/.test(msg.ticket)){
    s.reserve?.stop();s.reserve=null;s.ticket=msg.ticket;
    host.addEventListener?.('online',wakeTicket);
    return;
   }
   if(!s.ticket)return fail(s,FAILED);
   if(msg?.event==='reconnecting')return suspend(s,msg.ms);
   if(msg?.event==='sync'&&Number.isSafeInteger(msg.id)&&msg.id>0){
    // The server drops all old application packets until both peers cross this barrier.
    suspend(s,msg.ms);
    if(active===s){
     try{s.ws.send(JSON.stringify({action:'sync',id:msg.id}))}catch(_){reconnect()}
    }
    return;
   }
   if(msg?.event==='resumed'&&s.until){
    return resume(s);
   }
   fail(s,FAILED);
  }
  function lost(s,ws,opened){
   if(active!==s||s.ws!==ws)return;
   if(s.ticket||s.live&&s.reserve?.rescue()){
    if(s.ticket)reconnect();
    return;
   }
   // Never blindly replay a create/join request that may have succeeded.
   if(opened)return fail(s,s.connected?'Collegamento perso prima di preparare il rientro. Ricreate la stanza.':
    s.waiting?'La stanza è scaduta o la connessione si è interrotta.':FAILED);
   retry(s);
  }
  function connect(s){
   if(active!==s)return;
   let ws,opened=false;
   try{ws=s.ws=new host.WebSocket(s.url)}catch(_){return retry(s)}
   if(s.ticket)s.attempt=setTimeout(()=>lost(s,ws,true),6500);
   ws.onerror=ws.onclose=()=>lost(s,ws,opened);
   ws.onopen=()=>{
    if(active!==s||s.ws!==ws||opened)return;
    opened=true;
    const request=s.ticket?{action:'resume',version:2,code:s.code,role:s.role,ticket:s.ticket}:
     s.role==='host'?{action:'create',version:1}:{action:'join',version:1,code:s.code};
    try{ws.send(JSON.stringify(request))}catch(_){lost(s,ws,true)}
   };
   ws.onmessage=e=>{if(opened)message(s,ws,e)};
  }
  const sample=text=>text.startsWith('["frame",')||text.startsWith('["input",');
  function message(s,ws,e){
   if(active!==s||s.ws!==ws)return;
   const text=e.data;
   if(typeof text!=='string'||!text.length||text.length>MAX)return fail(s,FAILED);
   if(s.connected&&text[0]==='['){
    if(s.until)return;
    if(text.startsWith('["~')){
     let m;
     try{if(text.length<240)m=JSON.parse(text)}catch(_){}
     if(!Array.isArray(m))return fail(s,FAILED);
     if(m[0]==='~ack'&&m.length===2&&Number.isSafeInteger(m[1])&&m[1]>s.acked&&m[1]<=s.sent){
      const ms=now()-s.acks[m[1]%16];
      s.rtt=s.rtt ? .8*s.rtt+.2*ms : ms;
      s.acked=m[1];s.reserve?.received(s.acked);return;
     }
     if(m[0]==='~slot'&&!s.ticket){s.reserve?.accept(m);return}
     if(m[0]==='~bye'&&m.length===1)return fail(s,'Il compagno ha lasciato la stanza.');
     return fail(s,FAILED);
    }
    // bufferedAmount alone cannot see a queue already in the mobile OS.
    // Cumulative receipts bound it to 16 replaceable updates per link.
    if(sample(text)&&++s.received%4===0){
     try{ws.send('["~ack",'+s.received+']')}catch(_){return lost(s,ws,true)}
    }
    notify('data',text);
    return;
   }
   let msg;
   try{if(text.length<1024)msg=JSON.parse(text)}catch(_){}
   clearTimeout(s.attempt);
   event(s,msg);
  }
  return {
   playing(count){if(active){active.live=true;active.count=count;enable(active)}},
   stats(){
    const s=active;
    return s?.live?{server:!!s.ticket,ready:!!s.ticket||!!s.reserve?.ready(),
     rtt:Math.round(s.rtt),resumes:s.resumes}:null;
   },
   host:()=>open(true),join:(ip,code)=>ip===''&&open(false,code),close,reconnect,
   send(text){
    const s=active;
    if(!s?.connected||s.until||s.ws?.readyState!==1||typeof text!=='string'||text.length>MAX||
       s.ws.bufferedAmount>Math.min(MAX,Math.max(16384,text.length)))return false;
    const fast=sample(text);
    const t=now();
    if(fast){
     // Allow immediate button edges without flooding a v1 relay when a
     // fast display and the simulation both catch up on a single tick.
     s.credit=Math.min(6,s.credit+(t-s.refill)*.030);s.refill=t;
     if(s.credit<1||s.sent-s.acked>=16)return false;
    }
    try{
     s.ws.send(text);
     if(fast){s.credit--;s.acks[++s.sent%16]=t}
     return true;
    }catch(_){lost(s,s.ws,true);return false}
   }
  };
 }
 const channels=Array.from({length:3},(_,i)=>channel(i+1));
 function close(){for(const c of channels)c.close()}
 function hostSquad(count){
  close();
  if(!Number.isInteger(count)||count<2||count>4)return false;
  for(let i=0;i<count-1;i++)if(!channels[i].host()){close();return false}
  return true;
 }
 host.UTRelay={
  playing:(count)=>channels.forEach(c=>c.playing(count)),
  stats(){
   const links=channels.map(c=>c.stats()).filter(Boolean);
   if(!links.length)return null;
   return {connections:links.length,ready:links.filter(l=>l.ready).length,server:links.every(l=>l.server),
    rtt:Math.max(...links.map(l=>l.rtt)),resumes:links.reduce((n,l)=>n+l.resumes,0)};
  },
  available:()=>!!endpoint(),host:()=>hostSquad(2),hostSquad,close,
  join(ip,code){close();return channels[0].join(ip,code)},
  reconnect:(seat=1)=>channels[seat-1]?.reconnect()??false,
  send:text=>channels[0].send(text),
  sendTo:(seat,text)=>channels[seat-1]?.send(text)??false
 };
})(typeof window==='undefined'?globalThis:window);
