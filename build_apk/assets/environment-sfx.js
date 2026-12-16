/* Material fracture, structural collapse and fire. Mono PCM is rendered once per
 * context, independent of gameplay randomness, network traffic and frame rate. */
(function(host){
 'use strict';
 const RATE=24000,TAU=2*Math.PI;
 const WOOD=0,GLASS=1,CLAY=2,METAL=3,CUSHION=4,IGNITE=5,FIRE=6;
 // Four materials per physical phase, followed by water entry.
 const COLLAPSE=7,WATER=COLLAPSE+12;
 const lengths=[.78,1.22,.96,1.04,.64,.78,4.71,
  .40,.51,.34,.29, .57,.71,.46,.54, 1.53,1.50,1.12,1.28,1.24];
 const peaks=[.162,.126,.133,.123,.124,.143,.122,
  .130,.117,.120,.097, .127,.122,.114,.104, .168,.147,.152,.117,.135];
 function material(type){
  switch(type){
   case 'glass':case 'glass_tech':return GLASS;
   case 'ceramic_foliage':case 'ceramic':return CLAY;
   case 'metal':return METAL;
   case 'fabric':return CUSHION;
   default:return WOOD;
  }
 }

 function structure(id,wave,random,burst){
  const phase=(id-COLLAPSE)>>2,kind=(id-COLLAPSE)%4;
  const metal=kind===1,wood=kind===2,glass=kind===3;
  // Two differently damped noise bands for grinding, displaced air and
  // water. Keep useful energy above the roll-off of small phone speakers.
  function wash(time,amp,rise,life,top,bottom){
   let hi=0,lo=0,env=amp,attack=1;
   const end=Math.min(wave.length,(time+life*5)*RATE);
   const h=1-Math.exp(-TAU*top/RATE),l=1-Math.exp(-TAU*bottom/RATE);
   const a=Math.exp(-1/(rise*RATE)),d=Math.exp(-1/(life*RATE));
   for(let i=Math.floor(time*RATE);i<end;i++){
    const r=random()*2-1;
    hi+=(r-hi)*h;lo+=(r-lo)*l;
    wave[i]+=(hi-lo)*env*(1-attack);env*=d;attack*=a;
   }
  }
  if(id===WATER){
   wash(0,4,.005,.14,380,46);
   wash(.02,1.63,.045,.23,2450,175);
   wash(.055,.60,.069,.28,7000,1600);
   for(let i=0;i<60;i++){
    const t=.05+random()**1.45*.93;
    burst(t,(1-t)*(.23+.35*random()),.007+random()*.021,500+random()*3900);
   }
   return;
  }
  // Irregular contacts. Long ringing sheet metal, snappy timber fibres,
  // glass shards and short, dull brick contacts have different decays.
  function grain(t,level){
   if(metal||glass){
    const hz=glass?1480+random()*3100:237+random()**2*1250;
    const life=(glass?.018:.059)*(.52+random());
    burst(t,level*.48,life,0,hz);
    burst(t+.001,level*.31,life*.7,0,hz*(1.32+random()*.56));
    burst(t,level,.014,glass?6750:4100);
   }else{
    burst(t,level,wood?.008:.015,wood?4350:2380);
    burst(t+.002,level*(wood?.34:.27),.009+random()*.016,0,
     wood?184+random()*660:122+random()*285);
    burst(t+.008,level*.41,.017,635);
   }
  }
  if(phase===0){
   // A bearing gives way. The last splinters precede the falling panel.
   wash(0,glass?.92:2.1,.003,.067,glass?2700:490,72);
   wash(.018,metal?1.5:.66,.032,.089,1750,318);
   for(let i=0;i<12;i++){
    const t=.16*random()**1.45;
    grain(t,(.5+random()*.53)*(1-3.1*t));
   }
   grain(.095+random()*.038,1.44);
  }else if(phase===1){
   // Air rush and a shower of increasingly fine fragments.
   wash(0,glass?.9:2.5,.008,.12,700,120);
   wash(.036,1.13,.061,.116,3400,355);
   for(let i=0;i<26;i++){
    const t=random()**1.6*.34;
    grain(t,(.27+random()*.69)*(1-t*1.5));
   }
  }else{
   // Contact and dust cloud. The bright transient cuts through a phone
   // mix, the broader low band carries the weight on larger speakers.
   wash(0,glass?1.1:5.7,.002,.146,282,37);
   wash(.006,glass?.89:2.91,.013,.175,642,102);
   wash(.039,.87,.054,.233,2840,450);
   grain(.001,2.0);grain(.016,1.48);
   const duration=lengths[id]-.32;
   for(let i=0;i<37;i++){
    const t=.035+random()**1.65*duration;
    const level=(.25+.81*random())*(1-.79*t/duration);
    grain(t,level);
    if(i%3===0)grain(t+.038+.098*random(),level*.49);
   }
   // Diffuse early reflections of the strongest part of the impact.
   for(let i=wave.length-1;i>=1033;i--)wave[i]+=.155*wave[i-1033]+(i<1913?0:.106*wave[i-1913]);
  }
 }

 function synth(context,id){
  const n=Math.round(lengths[id]*RATE);
  const pcm=context.createBuffer(1,n,RATE),wave=pcm.getChannelData(0);
  let seed=90348+id*7151;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  // Each event is a band of noise and/or a damped material resonance.
  // Wrap the tails of embers across the seam of the sustained fire.
  function burst(time,gain,decay,cutoff,hz=0,rise=.0008){
   let index=Math.floor(time*RATE),low=0,env=gain,attack=1;
   const smooth=1-Math.exp(-TAU*cutoff/RATE),fall=Math.exp(-1/(RATE*decay));
   const onset=Math.exp(-1/(RATE*rise)),omega=TAU*hz/RATE;
   const end=Math.min(Math.ceil(decay*RATE*5),id===FIRE?n:n-index);
   if(hz){
    // Two-pole recursion for an impact exciting an irregular resonator.
    const coef=2*Math.cos(omega)*fall,feedback=fall*fall;
    let b=0,a=Math.sin(omega)*gain;
    for(let i=0;i<end;i++){
     wave[index++]+=a*(1-attack);attack*=onset;
     const next=coef*a-feedback*b;b=a;a=next;
    }
    return;
   }
   for(let i=0;i<end;i++){
    const noise=random()*2-1;
    low+=(noise-low)*smooth;
    wave[index]+=low*env*(1-attack);
    env*=fall;attack*=onset;if(++index>=n)index=0;
   }
  }
  if(id>=COLLAPSE){
   structure(id,wave,random,burst);
  }else if(id===GLASS||id===CLAY||id===METAL){
   const glass=id===GLASS,metal=id===METAL;
   const base=glass?1630:metal?326:614,span=glass?3480:metal?1220:1560;
   burst(0,1.55,.034,glass?6400:2600);
   burst(.009,1.74,.06,670);
   // Rapid primary fracture followed by independently bouncing splinters.
   const count=glass?44:metal?12:19;
   for(let i=0;i<count;i++){
    let t=random()**2*(lengths[id]-.32),f=base+span*random(),g=(.13+.28*random())*(1-t*.58);
    if(metal)g*=1.24;
    const ring=(metal?.096:glass?.036:.024)*(.65+.7*random());
    burst(t,g,ring,0,f);
    burst(t,g*.32,ring*.57,0,f*1.76);
    burst(t,g*1.47,.012,4050);
    if(i%3===0)burst(t+.059+.12*random(),g*.47,ring*.84,0,f);
   }
  }else if(id===WOOD||id===CUSHION){
   const soft=id===CUSHION;
   burst(0,1.8,.046,550);
   burst(.008,.53,.043,0,soft?94:153);
   // Dry staggered fibre snaps and a heavier second impact on the floor.
   for(let i=0;i<15;i++){
    const t=.002+random()**2*.148;
    burst(t,soft?.63:1.04,.012+random()*.008,soft?2050:4600);
    burst(t,.23,.015,0,240+random()*700);
   }
   burst(.205,1.48,.065,366,0,.004);
   burst(.209,.82,.018,soft?1510:3600);
   for(let i=0;i<9;i++){
    const t=.15+random()*.29;
    burst(t,.61,.019,soft?544:1320);
    burst(t,.19,.018,0,126+random()*330);
   }
  }else if(id===IGNITE){
   burst(0,.84,.114,2700,0,.026);
   burst(.038,2.52,.118,610,0,.045);
   burst(.09,3.8,.121,170,0,.052);
  }else{
   // Diffuse, slowly fluctuating airflow and sparse short crackles.
   let roar=0,hiss=0,strength=.75,target=.75;
   for(let i=0;i<n;i++){
    if(i%3600===0)target=.38+random()*.72;
    strength+=(target-strength)*.00072;
    roar+=(random()*2-1-roar)*.042;
    hiss+=(random()*2-1-hiss)*.29;
    wave[i]=(roar*1.82+hiss*.41)*strength*Math.min(1,i/880,(n-1-i)/880);
   }
   for(let i=0;i<133;i++){
    const t=random()*lengths[id],g=.24+.91*random()**3;
    burst(t,g,.003+random()*.01,1640+random()*3900);
    if(i%5===0)burst(t+.016,g*.57,.004,2800);
   }
  }
  let peak=0;
  for(let i=0;i<n;i++){
   if(id!==FIRE)wave[i]*=Math.min(1,(n-i-1)/480);
   peak=Math.max(peak,Math.abs(wave[i]));
  }
  const scale=peaks[id]/Math.max(1e-6,peak);
  for(let i=0;i<n;i++)wave[i]*=scale;
  return pcm;
 }
 function create(context,output=context?.destination){
  if(!output||!context?.createGain||!context.createBuffer||!context.createBufferSource)return null;
  const cache=[],sample=i=>cache[i]||(cache[i]=synth(context,i));
  let warmed=false;
  function warm(){
   if(warmed)return;
   warmed=true;
   // Keep the first render of a level responsive even on a slow WebView.
   let i=0;
   function build(){
    if(context.state==='closed')return;
    sample(i++);
    if(i===lengths.length)return;
    if(host.requestIdleCallback)host.requestIdleCallback(build,{timeout:350});
    else if(host.requestAnimationFrame)host.requestAnimationFrame(build);
    else build();
   }
   build();
  }
  const mix=context.createGain();
  mix.connect(output);
  function automate(param,value,time,ramp){
   if(!param)return;
   if(ramp&&param.setTargetAtTime)param.setTargetAtTime(value,time,ramp);
   else if(param.setValueAtTime)param.setValueAtTime(value,time);
   else param.value=value;
  }
  const slot=()=>{
   const gain=context.createGain(),pan=context.createStereoPanner?.(),filter=context.createBiquadFilter?.();
   if(filter){filter.type='lowpass';if(filter.Q)filter.Q.value=-3;filter.connect(gain)}
   gain.connect(pan||mix);pan?.connect(mix);
   return {gain,pan,filter,source:null,x:0,y:0,z:0,volume:0};
  };
  const voices=Array.from({length:5},slot),fire=slot();
  // Keep the landing audible even while the floor above is coming apart.
  // Two transient voices and three impact tails share one bounded pool.
  const falls=Array.from({length:5},()=>({...slot(),structural:true,ready:0,started:0}));
  const requests=Array.from({length:13},(_,i)=>({id:COLLAPSE+i,x:0,y:0,z:0,volume:0,score:0,until:0,last:0,expiry:0}));
  const all=[...voices,...falls,fire];
  let headroom=1;
  // Use the known normalized peak of each buffer. Leave headroom for
  // gameplay when the same collapse also breaks furniture and windows.
  function balance(time){
   let sum=0;
   for(const v of all)if(v.source)sum+=v.level;
   const gain=sum>.78?.78/sum:1;
   if(Math.abs(gain-headroom)<.003)return;
   automate(mix.gain,gain,time,gain<headroom?.0016:.115);
   headroom=gain;
  }
  let hasFall=false;
  const pending=Array.from({length:5},()=>({x:0,y:0,z:0,d2:Infinity,volume:1}));
  const cooldown=new Float64Array(5);
  let ear=null,angle=0,origin=null,stage=0,next=0,serial=0,hasBreak=false;
  function distance2(p){
   return (p.x-ear.x)**2+(p.y-ear.y-1.5)**2+(p.z-ear.z)**2;
  }
  // Keep the nearest instance of each material in a cascade. A monitor
  // falling off a desk still sounds different from the supporting timber.
  function broken(part){
   const p=part?.center;
   if(!p||part.kind==='chip'||!Number.isFinite(p.x+p.y+p.z)||context.state!=='running')return;
   const id=material(part.materialType),q=pending[id],d2=ear?distance2(p):0;
   if(d2>=q.d2||d2>42*42||context.currentTime<cooldown[id])return;
   q.x=p.x;q.y=p.y;q.z=p.z;q.d2=d2;
   q.volume=part.kind==='door'?.64:part.materialType==='glass_tech'?.82:1;
   hasBreak=true;
  }
  function collapse(event){
   if(!event||context.state!=='running')return;
   const {phase,x,y,z,material,energy}=event;
   if(!Number.isFinite(x+y+z)||!Number.isFinite(energy)||energy<=0)return;
   const k=phase==='detach'?0:phase==='fracture'?4:phase==='impact'?8:-1;
   if(k<0)return;
   const i=material==='water'&&k===8?12:k+(material==='metal'?1:material==='wood'?2:material==='glass'?3:0);
   const q=requests[i];
   const d2=ear?distance2(event):0;
   if(d2>65*65)return;
   const volume=.28+.70*Math.sqrt(Math.min(1,energy));
   const score=volume/Math.sqrt(1+d2/74);
   // A previous thump of the same material may be on another block.
   const t=context.currentTime;
   if((t<q.until&&score<q.last*1.35)||(t<=q.expiry&&score<=q.score))return;
   q.expiry=Infinity;
   q.x=x;q.y=y;q.z=z;q.volume=volume;q.score=score;hasFall=true;
  }
  // Keep the five-source budget even when a new near-field contact
  // supersedes a distant sound. Fade the old voice and leave one request
  // for the next update, never a backlog of chips after a stall or pause.
  function flushFalls(t){
   hasFall=false;
   for(let phase=0;phase<3;phase++){
    const lo=phase*4,hi=phase===2?13:lo+4,end=phase===2?falls.length:phase+1;
    let free=0,fading=false;
    for(let i=phase;i<end;i++)if(!falls[i].source){
     if(t>=falls[i].ready)free++;
     else fading=true;
    }
    for(let i=phase;i<end;i++){
     if(falls[i].source||t<falls[i].ready)continue;
     // Keep the last impact slot open for a different surface, such
     // as the first splash after several steel plates hit the deck.
     let best=null;
     for(let j=lo;j<hi;j++){
      const q=requests[j];
      if(q.score<=0||t>q.expiry||best&&q.score<=best.score)continue;
      if(phase===2&&free===1&&falls.some(v=>v.source&&v.id===q.id))continue;
      best=q;
     }
     if(!best)break;
     best.last=best.score;best.score=0;best.until=t+(phase===2?.34:.105);
     falls[i].started=t;
     start(falls[i],best.id,best,t,best.volume);
     free--;
    }
    let nextCue=null;
    for(let j=lo;j<hi;j++){
     const q=requests[j];
     if(q.score>0&&t<=q.expiry&&(!nextCue||q.score>nextCue.score))nextCue=q;
    }
    if(nextCue&&!fading){
     let weakest=null,threshold=Infinity;
     for(let i=phase;i<end;i++){
      const v=falls[i],age=t-v.started;
      if(!v.source||age===0)continue;
      const heard=v.volume/Math.sqrt(1+distance2(v)/74);
      // Short cracks mostly decay after their first 200 ms. A second
      // nearby wall can then interrupt the tail, even at equal energy.
      const limit=heard*(phase<2&&age>.20?.62:1.35);
      if(limit<threshold){threshold=limit;weakest=v}
     }
     if(weakest&&nextCue.score>threshold){
      release(weakest);weakest.ready=t+.028;fading=true;
     }
    }
    for(let j=lo;j<hi;j++){
     if(fading&&requests[j]===nextCue){
      nextCue.expiry=Math.min(t+.12,nextCue.expiry);hasFall=true;
     }
     else requests[j].score=0;
    }
   }
  }
  function locate(v,time,instant=false){
   const d2=distance2(v),dx=v.x-ear.x,dz=v.z-ear.z;
   const side=(Math.sin(angle)*dz-Math.cos(angle)*dx)/Math.max(1,Math.hypot(dx,dz));
   // A broad source radiates farther once the entire banner is burning.
   const gain=v.volume/Math.sqrt(1+d2/(v===fire?85:v.structural?74:23));
   v.level=peaks[v.id]*gain;
   const cutoff=Math.min((context.sampleRate||RATE)*.45,1500+8200/(1+d2*.007));
   const pan=side*(v===fire?.46:v.structural?.65:.73);
   automate(v.pan?.pan,pan,time,instant?0:.032);
   automate(v.filter?.frequency,cutoff,time,instant?0:.045);
   automate(v.gain.gain,gain,time,instant?0:v===fire?.18:.036);
  }
  function release(v){
   if(!v.source)return;
   const src=v.source;v.source=null;
   const t=context.currentTime;
   v.gain.gain?.cancelScheduledValues?.(t);
   automate(v.gain.gain,0,t,.006);
   src.stop?.(t+.028);
  }
  function start(v,id,p,time,volume){
   const src=context.createBufferSource();
   src.buffer=sample(id);src.loop=id===FIRE;
   // A few milliseconds for the crack to separate from the primary impact,
   // plus the travel time of the sound from the struck object.
   const delay=src.loop?0:(v.structural?.005:.024)+Math.min(v.structural?.19:.12,Math.sqrt(distance2(p))/343);
   if(!src.loop&&src.playbackRate)src.playbackRate.value=.93+(++serial*7%15)*.01;
   v.source=src;v.id=id;v.x=p.x;v.y=p.y;v.z=p.z;v.volume=volume;
   src.connect(v.filter||v.gain);
   src.onended=()=>{src.disconnect?.();if(v.source===src)v.source=null};
   if(src.loop)automate(v.gain.gain,0,time,0);
   locate(v,time,!src.loop);
   src.start(time+delay);
  }
  function impact(id,p,t,volume){
   for(const v of voices)if(!v.source){start(v,id,p,t,volume);return}
  }
  function stop(){
   for(const v of voices)release(v);
   for(const v of falls){release(v);v.ready=0}
   for(const q of requests)q.score=q.until=q.last=q.expiry=0;
   hasFall=false;
   release(fire);
   balance(context.currentTime);
   for(const q of pending)q.d2=Infinity;
   ear=null;cooldown.fill(0);hasBreak=false;next=0;
   // Retain just the last origin coordinates/object identity to avoid a
   // duplicate ignition on resume. New levels have their own fireOrigin.
  }
  function update(player,yaw,flag){
   if(context.state!=='running'){if(ear||hasFall||hasBreak)stop();return}
   ear=player;angle=yaw;
   const t=context.currentTime;
   if(t<next&&!hasBreak&&!hasFall)return;
   if(t>=next){
    next=t+.05;
    for(const v of voices)if(v.source)locate(v,t);
    for(const v of falls)if(v.source)locate(v,t);
    const p=flag?.fireOrigin,group=p&&flag.damage>0?(flag.burning?2:1):0;
    if(p!==origin){release(fire);stage=0;origin=p}
    if(group){
     const full=group===2;
     if(group>stage)impact(IGNITE,p,t,full?1.42:.78);
     const intensity=full?1.12:.17+flag.damage*1.47;
     if(!fire.source)start(fire,FIRE,p,t,intensity);
     else{fire.volume=intensity;fire.x=p.x;fire.y=p.y;fire.z=p.z;locate(fire,t)}
    }else release(fire);
    stage=group;
   }
   if(hasFall)flushFalls(t);
   if(hasBreak){
    for(let i=0;i<pending.length;i++){
     const q=pending[i];
     if(q.d2===Infinity)continue;
     impact(i,q,t,q.volume);
     q.d2=Infinity;cooldown[i]=t+.083;
    }
    hasBreak=false;
   }
   balance(t);
  }
  return {warm,broken,collapse,update,stop,sample:()=>sample(GLASS)};
 }
 host.UTEnvironmentSFX={create};
})(typeof window==='undefined'?globalThis:window);
