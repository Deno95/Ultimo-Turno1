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
 // The deployed relay pairs two sockets. An N-player host owns N−1 independent
 // links; each guest still needs one ticket and one ordinary 8-digit code.
 function channel(seat){
  let active=null;
  const notify=(kind,text)=>host.UTCoop.receive(kind,text,seat);
  function disconnect(s){
   const ws=s.ws;
   if(!ws)return;
   s.ws=null;
   ws.onopen=ws.onmessage=ws.onerror=ws.onclose=null;
   try{ws.close()}catch(_){}
  }
  function close(){
   const s=active;
   if(!s)return;
   active=null;
   clearTimeout(s.timer);clearTimeout(s.retry);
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
    role:leader?'host':'guest',code,url,ticket:null,until:0};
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
  function retry(s){
   if(active!==s)return;
   disconnect(s);clearTimeout(s.retry);
   s.retry=setTimeout(()=>connect(s),s.delay);
   // A full squad can share a public IP; taper retries to respect relay limits.
   s.delay=s.ticket?Math.min(s.delay*5,12000):Math.min(s.delay*2,8000);
  }
  function reconnect(){
   const s=active;
   if(!s?.connected||!s.ticket)return false;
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
    s.ticket=msg.ticket;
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
    clearTimeout(s.timer);s.until=0;
    return notify('resumed');
   }
   fail(s,FAILED);
  }
  function connect(s){
   if(active!==s)return;
   let ws,opened=false;
   try{ws=s.ws=new host.WebSocket(s.url)}catch(_){return fail(s,FAILED)}
   function lost(){
    if(active!==s||s.ws!==ws)return;
    if(s.ticket)return reconnect();
    // A previous relay can't reserve a slot. Never replay create or join after
    // the service may already have assigned the room.
    if(opened)return fail(s,s.connected?'Il compagno si è disconnesso. Ricreate la stanza.':
     s.waiting?'La stanza è scaduta o la connessione si è interrotta.':FAILED);
    retry(s);
   }
   ws.onerror=ws.onclose=lost;
   ws.onopen=()=>{
    if(active!==s||s.ws!==ws||opened)return;
    opened=true;
    const request=s.ticket?{action:'resume',version:2,code:s.code,role:s.role,ticket:s.ticket}:
     s.role==='host'?{action:'create',version:1}:{action:'join',version:1,code:s.code};
    try{ws.send(JSON.stringify(request))}catch(_){lost()}
   };
   ws.onmessage=e=>{
    if(active!==s||s.ws!==ws||!opened)return;
    const text=e.data;
    if(typeof text!=='string'||!text.length||text.length>MAX)return fail(s,FAILED);
    if(s.connected&&text[0]==='['){
     if(!s.until)notify('data',text);
     return;
    }
    let msg;
    try{if(text.length<1024)msg=JSON.parse(text)}catch(_){}
    event(s,msg);
   };
  }
  return {
   host:()=>open(true),join:(ip,code)=>ip===''&&open(false,code),close,reconnect,
   send(text){
    const s=active;
    if(!s?.connected||s.until||s.ws?.readyState!==1||typeof text!=='string'||text.length>MAX||
       s.ws.bufferedAmount>Math.min(MAX,Math.max(16384,text.length)))return false;
    try{s.ws.send(text);return true}catch(_){reconnect();return false}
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
  available:()=>!!endpoint(),host:()=>hostSquad(2),hostSquad,close,
  join(ip,code){close();return channels[0].join(ip,code)},
  reconnect:(seat=1)=>channels[seat-1]?.reconnect()??false,
  send:text=>channels[0].send(text),
  sendTo:(seat,text)=>channels[seat-1]?.send(text)??false
 };
})(typeof window==='undefined'?globalThis:window);
