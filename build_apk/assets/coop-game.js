/* Two to four phones, one shared host simulation. Guests send controls,
 * not positions, scores, life, elapsed times, hits or rewards. */
(function(host){
 'use strict';
 const T=host.THREE,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const short=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const packet=(p,n)=>Array.isArray(p)&&p.length===n&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<1e6);
 const scale=n=>Math.round(n*1000)/1000;
 const arms=host.ArcCombat.order;
 // The longest route is 137 m from the origin. Aiming can extend another
 // 45 m beyond the last platform. Vertical positions retain the old bounds.
 const mapLimit=160,aimLimit=224;
 const within=(a,h,v)=>Math.abs(a[0])<=h&&Math.abs(a[1])<v&&Math.abs(a[2])<=h;
 // Carry only a single session's active upgrade between consecutive stages
 // on the same live map. Retries and subsequent worlds start fresh.
 const continuity=new WeakMap();
 const inputValid=p=>packet(p,13)&&Math.abs(p[0])<=1&&Math.abs(p[1])<=1&&Math.abs(p[2])<=3.142&&
  Math.abs(p[3])<=.8&&p.slice(4,9).every(n=>n===0||n===1)&&within([p[9],p[10],p[11]],aimLimit,128)&&Number.isInteger(p[12])&&p[12]>=0&&p[12]<=arms.length;
 // A pose carries the stroke number, normalized phase and fire state.
 // Only the simulation can set them. Inputs still carry a single action bit.
 const poseValid=(p,maxHp=250)=>packet(p,18)&&within(p,mapLimit,45)&&p[6]>=0&&p[6]<=maxHp&&
  Math.abs(p[3])<3.15&&Math.abs(p[4])<=12&&Math.abs(p[5])<=12&&p[7]>=-1&&p[7]<=1&&
  p[8]>=0&&p[8]<=1&&p[9]>=0&&p[9]<=6&&p[10]>=0&&p[10]<=1.16&&
  (p[11]===1||p[11]===0)&&Math.abs(p[12])<3.15&&Math.abs(p[13])<=.8&&Math.abs(p[14])<=32&&
  Number.isInteger(p[15])&&p[15]>=0&&p[15]<=3&&(p[16]===-1||p[16]>=0&&p[16]<=1)&&(p[17]===0||p[17]===1);
 const pose=(a,m,reload,yaw,pitch,stroke,progress,heading,flaming)=>[
  a.x,a.y,a.z,short(a.yaw),clamp(a.vx,-12,12),clamp(a.vz,-12,12),a.hp,reload,
  m.rollProgress,m.stamina,m.rollCooldown,+m.sprinting,
  short(a.sword&&progress>=0?heading:yaw),pitch,a.vy||0,
  a.sword?stroke:0,a.sword?progress:-1,+(!!a.sword&&!!flaming)
 ].map(scale);
 const matches=(p,id,sword)=>sword?id==='sword'&&p[7]===-1:id!=='sword'&&p[15]===0&&p[16]===-1&&p[17]===0;
 // Fixed lists keep the HUD small at 20 Hz and prevent arbitrary network
 // properties reaching the UI. -1 is the only encoding for an endless reserve.
 const numbers=('level total kills personalKills mateKills wave waves score alive remaining ammo mateAmmo capacity '+
  'specialAmmo reserve revive mateRevive reloadDuration akKills overdrive overdriveIn finiteAmmo ammoBoxes '+
  'pickupSerial pickupGain hpPacks shotgunPacks bossHp bossMaxHp bossPhase rivalHp rivalMaxHp exitDistance sectorHalf rescues mateRescues').split(' ');
 const flags='akUnlocked crossing waitingMate exitRequired bossFalling bossCharging rivalFalling rivalCharging sawActive'.split(' ');
 const labels='zoneName objective sector lastPickup bossName bossId rivalName rivalId'.split(' ');
 const reserve=n=>n===Infinity?-1:n;
 function pack(s){
  const d=s.destination;
  return {n:numbers.map(k=>scale(reserve(s[k]??0))),f:flags.map(k=>+!!s[k]),
   l:labels.map(k=>s[k]||'').concat(s.pickupFood?.label||''),d:d?[d.x,d.y,d.z].map(scale):null,
   w:[s.weapon,s.mateWeapon],m:s.weapons.map(id=>{
    const a=s.ammoTable[id];
    return id==='sword'?[id,0,0]:[id,a?a[0]:s.specialAmmo,a?reserve(a[1]):0];
   })};
 }
 const labelOK=v=>typeof v==='string'&&v.length<=120&&!/[\x00-\x1f]/.test(v);
 function validStatus(s,level=s?.n?.[0],variant=host.ArcCombat.variant,count=2){
  if(!s||!packet(s.n,numbers.length)||!packet(s.f,flags.length)||!s.f.every(i=>i===0||i===1)||
   !Array.isArray(s.l)||s.l.length!==labels.length+1||!s.l.every(labelOK)||
   !(s.d===null||packet(s.d,3)&&within(s.d,mapLimit,64))||
   !Array.isArray(s.w)||s.w.length!==2||!s.w.every(id=>arms.includes(id))||
   !Array.isArray(s.m)||!s.m.length||s.m.length>arms.length)return false;
  const n=s.n;
  if(!Number.isInteger(level)||level<1||level>host.ArcCombat.levels.length||n[0]!==level||
   n[1]!==host.ArcCombat.coopQuota(level,variant,count)||n[2]>n[1]||n[3]+n[4]!==n[2]||
   !n.every((x,i)=>x>=0||numbers[i]==='reserve'&&x===-1))return false;
  for(const name of ['kills','personalKills','mateKills','wave','waves','score','alive','remaining','ammo','mateAmmo','rescues','mateRescues']){
   if(!Number.isInteger(n[numbers.indexOf(name)]))return false;
  }
  for(const name of ['revive','mateRevive'])if(n[numbers.indexOf(name)]>1)return false;
  for(const k of ['boss','rival'])if(n[numbers.indexOf(k+'Hp')]>n[numbers.indexOf(k+'MaxHp')])return false;
  const seen=new Set();
  for(const row of s.m){
   if(!Array.isArray(row)||row.length!==3||!arms.includes(row[0])||seen.has(row[0])||
    !Number.isInteger(row[1])||row[1]<0||row[1]>10000||!Number.isInteger(row[2])||row[2]<-1||row[2]>10000)return false;
   seen.add(row[0]);
  }
  if(s.w[0]==='sword'){
   return seen.size===1&&seen.has('sword')&&s.m[0][1]===0&&s.m[0][2]===0&&
    ['ammo','capacity','specialAmmo','reserve'].every(key=>n[numbers.indexOf(key)]===0);
  }
  return !seen.has('sword')&&seen.has('pistol')&&(seen.has(s.w[0])||s.w[0]==='launcher');
 }
 function unpack(view,s){
  numbers.forEach((key,i)=>{view[key]=s.n[i]});
  flags.forEach((key,i)=>{view[key]=!!s.f[i]});
  labels.forEach((key,i)=>{view[key]=s.l[i]});
  view.pickupFood=s.l[labels.length]?{label:s.l[labels.length]}:null;
  if(view.reserve===-1)view.reserve=Infinity;
  if(!view.sectorHalf)view.sectorHalf=null;
  view.weapon=s.w[0];view.mateWeapon=s.w[1];view.ammoTable={};view.weapons=[];
  for(const [id,count,stock] of s.m){
   view.weapons.push(id);
   if(id!=='shotgun'&&id!=='sword')view.ammoTable[id]=[count,stock===-1?Infinity:stock];
  }
  view.permanentLauncher=view.weapons.includes('launcher');
  // Keep the previous destination reference to reuse the pathfinding cache.
  const d=s.d,t=view.destination;
  if(!d)view.destination=null;
  else if(!t||t.x!==d[0]||t.y!==d[1]||t.z!==d[2])view.destination={x:d[0],y:d[1],z:d[2]};
 }
 const emptyInput=()=>({x:0,y:0,sprint:false,joystickEdge:false,fire:false,roll:false,reload:false});
 // A single broadcast for all guests. Each HUD after the first reuses equal
 // arrays or fields from the first HUD in this packet (no dependency on t-1).
 // The full first HUD is always sent, including immediately after a reconnect.
 function compact(s,base){
  for(const key of ['n','f','l']){
   const values=s[key],ref=base[key],delta=[];
   for(let i=0;i<values.length;i++)if(values[i]!==ref[i])delta.push(i,values[i]);
   s[key]=delta;
  }
  if(s.m.length===base.m.length&&s.m.every((a,i)=>a.every((v,j)=>v===base.m[i][j])))s.m=null;
  return s;
 }
 function expand(s,base){
  if(!s||typeof s!=='object')return null;
  const full={m:s.m===null?base.m:s.m,d:s.d,w:s.w};
  for(const key of ['n','f','l']){
   const delta=s[key],values=full[key]=base[key].slice();
   if(!Array.isArray(delta)||delta.length>2*values.length||delta.length%2)return null;
   let last=-1;
   for(let i=0;i<delta.length;i+=2){
    const j=delta[i];if(!Number.isInteger(j)||j<=last||j>=values.length)return null;
    values[j]=delta[i+1];last=j;
   }
  }
  return full;
 }
 function create({scene,world,player,localId,mateLook,looks,roster,host:authority,seat=authority?0:1,seed,
    level=1,variant=host.ArcCombat.variant,link,effect,playZombieVoice,releaseZombieVoice,getPlayerBody,onChange,onFinish}){
  const origin=world.spawn;
  if(!roster){
   const self={id:localId??player.heroId??(player.sword?'skanderbeg':'edo')},mate={id:mateLook.id};
   roster=authority?[self,mate]:[mate,self];
  }
  const count=roster.length,chapter=world.checkpoint;
  const previous=continuity.get(world);
  const savedRun=chapter&&previous?.next===level&&previous.seat===seat&&previous.count===count?previous:null;
  continuity.delete(world);
  const canContinue=chapter&&!chapter.final&&chapter.next===level+1;
  const sawCarry=savedRun?.active?.map((active,i)=>active&&roster[i].saw===true);
  if(count<2||count>4||!Number.isInteger(seat)||seat<0||seat>=count||!!authority!==(seat===0))throw Error('Squadra non valida');
  const idle={active:false,phase:'off'};
  const newMotion=()=>({rolling:false,rollProgress:0,stamina:6,sprinting:false,rollYaw:0,rollCooldown:0});
  const newPoint=()=>new T.Vector3(),start=newPoint(),dir=newPoint(),fireAt=newPoint(),aidFrom=newPoint(),aidTo=newPoint();
  const members=roster.map((entry,i)=>{
   const self=i===seat,p=self?player:{...origin},look=looks?.[i]||(self?null:mateLook);
   host.ArcCombat.applyHero(p,entry.id);
   Object.assign(p,{seat:i,x:origin.x+(i%2?.55:-.55),y:origin.y,z:origin.z+(i>=2?.88:0),yaw:origin.yaw||0,
    vx:0,vz:0,vy:0,speed:0,hp:p.maxHp,invulnerable:false,
    skTier:p.sword?entry.skTier||0:0,boosts:entry.boosts||{damage:0,speed:0,reload:0},saw:entry.saw===true,launcher:entry.launcher===true&&!p.sword});
   const held=p.sword?'sword':'pistol';
   const actor=self?null:host.ArcActors.create({...look,skTier:p.skTier},false);
   if(actor){actor.equip(held);actor.damageLook.prepare();scene.add(actor.root)}
   return {i,p,actor,held,name:look?.name||'P'+(i+1),goal:{...p},motion:newMotion(),
    remote:emptyInput(),forward:newPoint(),aim:newPoint(),aimYaw:p.yaw,aimPitch:0,flash:0,hp:p.hp,
    fireEdge:false,lastInput:-1,taunts:0,status:{weapon:held,slash:3,slashProgress:-1,slashYaw:0,flaming:false,
     reloadProgress:-1,revive:0,personalKills:0,rescues:0,ammo:0}};
  });
  const self=members[seat],peers=members.filter(r=>r!==self),partners=peers.map(r=>r.p),mateActors=peers.map(r=>r.actor);
  const partner=partners[0],movement=self.motion;
  const total=host.ArcCombat.coopQuota(level,variant,count);
  const view={mode:'coop',level,weapon:'pistol',weapons:['pistol'],capacity:12,ammo:12,reserve:Infinity,points:0,
   score:0,kills:0,personalKills:0,mateKills:0,rescues:0,mateRescues:0,total,remaining:total,wave:1,
   hp:player.hp,maxHp:player.maxHp,revive:0,down:false,armor:0,specialAmmo:0,overdrive:0,adrenaline:0,
   bossHp:0,bossMaxHp:0,bossPhase:1,zoneName:'',crossing:false,sectorHalf:null,reloadProgress:-1,
   sword:!!player.sword,slash:3,slashProgress:-1,slashYaw:0,flaming:false,sawActive:false};
  if(player.sword)Object.assign(view,{weapon:'sword',weapons:['sword'],ammoTable:{},capacity:0,ammo:0,reserve:0});
  let heldFire=false,active=true,age=0,sendClock=0,lastPose=0,gotFrame=false,requestedReload=false,requestedRoll=false,
   tap=false,ended=false,request=0,game=null,replica=null,sawSpent=!!savedRun?.spent,sendInterval=.05;
  function equip(id){
   if(!active||ended||player.hp<=0||player.sword||id==='sword'||!arms.includes(id)||(id==='launcher'&&!player.launcher))return false;
   if(game)return game.equip(id);
   if(view.overdrive>0||!view.weapons.includes(id))return false;
   request=arms.indexOf(id)+1;return true;
  }
  function carry(r,id){
   if(id!==r.held){r.actor.equip(id);r.held=id}
  }
  function actorEffect(type,data={}){
   if(type==='taunt'){effect(type,data);return}
   if(authority&&game)host.UTReplica.capture(game,type,data);
   const r=members[data.seat??Number(data.partner??0)];
   if(type==='mateImpact'){r?.actor?.damageLook.hit(data);return}
   if(type==='mateShot'||authority&&data.partner&&type==='shot'){
    if(r?.actor){r.flash=.71;r.actor.cycleShot(data.weapon||r.held)}
    effect('mateShot',data);return;
   }
   if(authority&&data.partner){
    if(type==='bodyImpact'&&data.victim==='player')r?.actor?.damageLook.hit(data);
    if(type!=='goreSplash'&&type!=='burst'&&type!=='gore'&&type!=='swordHit'&&type!=='swordSwing'&&type!=='swordWave')return;
   }
   effect(type,data);
  }
  if(authority)game=host.ArcCombat.create({scene,world,player,partner,partners,mode:'coop',level,variant,openingDelay:0,sawCarry,
   ambushSeed:seed,playZombieVoice,getPlayerBody,getPartnerBody:(p=partner)=>members[typeof p==='number'?p:p.seat]?.actor?.contactBody(),
   effect:actorEffect,onChange,onFinish(won,s){
    if(ended)return;
    ended=true;
    if(won&&canContinue){
     const active=members.map(r=>!!(r.i?game.partnerState(r.i):s).sawActive);
     continuity.set(world,{next:level+1,seat,count,active});
    }
    const tally=s.byPlayer||members.map(r=>{const h=r.i?game.partnerState(r.i):s;return [h.personalKills,h.rescues]});
    const saves=tally.reduce((sum,row)=>sum+row[1],0);
    onFinish(won,tally.map(([personalKills,rescues])=>({kills:s.kills,score:s.score,level,mode:'coop',
     personalKills,mateKills:s.kills-personalKills,rescues,mateRescues:saves-rescues})));
   }});
  else replica=host.UTReplica.create({scene,world,player,level,variant,seat,swords:members.map(r=>r.p.sword),
   mateSword:partner.sword,effect:actorEffect,playZombieVoice,releaseZombieVoice});
  const foot=(x,z,y)=>world.footHeight(x,z,y);
  const listener={x:0,y:0,z:0};
  function interpolated(t,r=self){
   return t<0?-1:Math.min(1,t+Math.min(.05,age-lastPose)/(host.UTSword.durationFor?.(r.p.skTier)||host.UTSword.duration));
  }
  function animate(r,dt){
   const {p,actor,aimPitch,aimYaw,aim,status}=r;
   if(p.hp!==r.hp){actor.damageLook.health(100*p.hp/p.maxHp);r.hp=p.hp}
   r.flash*=Math.exp(-dt*12.5);
   listener.x=player.x;listener.y=player.y+1.55;listener.z=player.z;
   const slashProgress=p.hp<=0?-1:interpolated(status.slashProgress,r);
   const swing=p.sword&&slashProgress>=0,heading=swing?status.slashYaw:aimYaw;
   actor.update(dt,{x:p.x,y:p.y,z:p.z,yaw:swing?heading:p.yaw,vx:p.vx,vz:p.vz,speed:p.speed,moving:p.speed>.035,
    slash:status.slash,slashProgress,flaming:p.hp>0&&status.flaming,skTier:p.skTier,
    aiming:!p.sword&&p.hp>0&&!r.motion.rolling,aimYaw:heading,aimPitch,aimTarget:p.sword?null:aim,cameraPos:listener,
    airborne:p.vy<0,footHeight:p.vy<0?null:foot,canPlant:world.canPlant,
    reloadProgress:status.reloadProgress,rollProgress:r.motion.rollProgress,rollYaw:p.yaw,dead:p.hp>0?0:1,firing:r.flash});
  }
  function direct(r){
   const {p,aimYaw,aimPitch}=r,cp=Math.cos(aimPitch);
   r.forward.set(Math.sin(aimYaw)*cp,Math.sin(aimPitch),Math.cos(aimYaw)*cp);
   r.aim.set(p.x,p.y+1.35,p.z).addScaledVector(r.forward,35);
  }
  for(const r of peers){direct(r);animate(r,0)}
  function input(p,i=1){
   if(!authority||!active||ended||!Number.isInteger(i)||i<1||i>=count||!inputValid(p))return false;
   const r=members[i],{remote,forward,aim,p:mate}=r;
   remote.x=p[0];remote.y=p[1];r.aimYaw=p[2];r.aimPitch=p[3];
   remote.sprint=!!p[4];remote.joystickEdge=!!p[5];remote.fire=!!p[6];r.fireEdge=r.fireEdge||remote.fire;
   if(!mate.sword&&p[12]&&arms[p[12]-1]!=='sword'&&game.equipPartner(arms[p[12]-1],i))r.status=game.partnerState(i);
   remote.roll=remote.roll||!!p[7];remote.reload=!mate.sword&&(remote.reload||!!p[8]);
   direct(r);
   fireAt.set(p[9]-mate.x,p[10]-mate.y-1.35,p[11]-mate.z);
   if(fireAt.lengthSq()<=50*50&&fireAt.dot(forward)>.2&&fireAt.normalize().dot(forward)>.55)aim.set(p[9],p[10],p[11]);
   r.lastInput=age;return true;
  }
  function acceptPose(r,p){
   const target=r.goal,m=r.motion;
   target.x=p[0];target.y=p[1];target.z=p[2];target.yaw=p[3];target.vx=p[4];target.vz=p[5];
   target.speed=Math.hypot(p[4],p[5]);target.hp=p[6];target.vy=p[14];r.p.hp=p[6];
   r.aimYaw=p[12];r.aimPitch=p[13];
   m.rollProgress=p[8];m.rolling=p[8]>0;m.rollYaw=p[3];m.stamina=p[9];m.rollCooldown=p[10];m.sprinting=!!p[11];
   Object.assign(r.status,{hp:p[6],down:p[6]<=0,reloadProgress:p[7],reloading:p[7]>=0,slash:p[15],slashProgress:p[16],slashYaw:p[12],flaming:!!p[17]});
  }
  function smooth(a,b,blend,position=null){
   if(Math.abs(b.x-a.x)+Math.abs(b.z-a.z)>1.9)blend=1;
   if(position){a.x=position.x;a.y=position.y;a.z=position.z}
   else{a.x+=(b.x-a.x)*blend;a.y+=(b.y-a.y)*blend;a.z+=(b.z-a.z)*blend}
   a.yaw=short(a.yaw+short(b.yaw-a.yaw)*blend);
   a.vx=b.vx;a.vz=b.vz;a.speed=b.speed;a.hp=b.hp;a.vy=b.vy;
   a.currentFloorIndex=world.floorIndexAt(a.y);
  }
  // Only the guest's displayed body can lead the latest host pose. Keep a
  // small ring of desired velocities, not positions. Each tick starts again
  // from the confirmed pose, so input estimates can never accumulate drift.
  const trail=authority?null:Array.from({length:32},()=>({dt:0,x:0,z:0,accel:0}));
  const pace=(1+(player.heroBonus||0))*(1+.1*(player.boosts.speed||0));
  let head=0,used=0,lag=0,measureAt=0,waitingPose=true;
  function resetTrail(){
   head=used=measureAt=lag=0;waitingPose=true;
  }
  function displayGuest(dt,controls,yaw){
   const b=self.goal,blend=1-Math.exp(-dt*38),quiet=age-lastPose;
   const riding=world.lift?.riding&&!world.lift.destroyed;
   const frozen=waitingPose||link.paused||quiet>.15||b.hp<=0;
   if(frozen||b.vy||movement.rolling||riding||
      Math.abs(b.y-player.y)>.05||Math.abs(b.x-player.x)+Math.abs(b.z-player.z)>1.9){
    used=0;
    smooth(player,b,waitingPose||riding||b.hp<=0?1:blend);
    if(frozen)player.vx=player.vz=player.speed=0;
    return;
   }
   if(age>=measureAt){
    const net=host.UTRelay?.stats?.();
    const sample=net?clamp((net.rtt||100)/1000,.016,.4):.016;
    lag=lag?lag+(sample-lag)*.35:sample;
    measureAt=age+.25;
   }
   // Match the walking curve in advanceMotion, but never spend stamina,
   // initiate a roll or simulate any interaction while looking ahead.
   const ix=controls.x||0,iy=controls.y||0,len=Math.hypot(ix,iy);
   if(len<=.06&&!b.speed&&!player.speed&&Math.abs(player.x-b.x)+Math.abs(player.z-b.z)<.001){
    used=0;smooth(player,b,blend,b);return;
   }
   const side=len>.06?ix/len:0,forward=len>.06?iy/len:0;
   const attack=view.slashProgress>=0;
   const run=!attack&&(controls.sprint||controls.joystickEdge)&&movement.stamina>0;
   const speed=len<=.06?0:pace*(attack?.52:run?1.42:1)*(2.1+forward*(forward>0?.75:.3))*
    Math.pow((Math.min(1,len)-.06)/.94,1.28);
   const s=Math.sin(yaw),c=Math.cos(yaw),next=trail[head];
   next.dt=dt;next.accel=pace*(speed?8.8:12.5);
   next.x=(s*forward-c*side)*speed;next.z=(c*forward+s*side)*speed;
   head=(head+1)%trail.length;used=Math.min(trail.length,used+1);
   let vx=b.vx,vz=b.vz,dx=0,dz=0;
   // Input has no host timestamp. Estimate the unconfirmed window from the
   // measured round trip and the age of the last state. Releasing the stick
   // replays braking too, rather than extrapolating the last walking speed.
   let skip=quiet+lag;
   let i=head,steps=0;
   while(steps<used&&skip>0){
    i=(i+trail.length-1)%trail.length;skip-=trail[i].dt;steps++;
   }
   for(let j=0;j<steps;j++,i=(i+1)%trail.length){
    const sample=trail[i],t=sample.dt+(j?0:Math.min(0,skip));
    const ex=sample.x-vx,ez=sample.z-vz;
    const w=Math.min(1,t*sample.accel/Math.max(.00001,Math.hypot(ex,ez)));
    vx+=ex*w;vz+=ez*w;dx+=vx*t;dz+=vz*t;
   }
   // Sweep the entire blended correction from the authoritative position.
   // world.move takes substeps, slides on walls and disallows ledge drops.
   const limit=.75,lead=Math.min(1,limit/Math.max(.001,Math.hypot(dx,dz)));
   const ox=player.x-b.x,oz=player.z-b.z;
   dx=dx*lead-ox;dz=dz*lead-oz;
   // Late packets can deliver several poses together. Ease away any excess
   // error at walking speed plus a small catch-up allowance.
   const stride=dt*(2.5+Math.max(b.speed,Math.hypot(vx,vz)));
   const follow=Math.min(blend,stride/Math.max(.001,Math.hypot(dx,dz)));
   dx=ox+dx*follow;dz=oz+dz*follow;
   const distance=Math.hypot(dx,dz);
   if(distance>limit){dx*=limit/distance;dz*=limit/distance}
   const target=world.move(b,dx,dz,.28,false);
   if(Math.abs(target.y-b.y)>.05){used=0;smooth(player,b,1);return}
   smooth(player,b,blend,target);
   if(Math.abs(target.x-b.x-dx)>.001)vx=0;
   if(Math.abs(target.z-b.z-dz)>.001)vz=0;
   player.vx=vx;player.vz=vz;player.speed=Math.hypot(vx,vz);
  }
  function frame(packet,snap=false){
   if(authority||!active||!packet||!Array.isArray(packet.poses)||!Array.isArray(packet.stats)||
    packet.poses.length!==count||packet.stats.length!==count)return false;
   const {poses,stats}=packet,full=[];
   let kills=0;
   for(const r of members){
    const i=r.i,s=i?expand(stats[i],full[0]):stats[0];
    if(!poseValid(poses[i],r.p.maxHp)||!validStatus(s,level,variant,count)||!matches(poses[i],s.w[0],r.p.sword)||
       s.m.some(row=>row[0]==='launcher')!==r.p.launcher||
       s.n[3]<r.status.personalKills||s.n[2]!==stats[0].n[2]||s.f[flags.indexOf('sawActive')]&&(!r.p.saw||r.p.sword))return false;
    full.push(s);kills+=s.n[3];
   }
   if(kills!==full[0].n[2]||!replica.apply(packet.entities))return false;
   if(snap||age-lastPose>.15)resetTrail();
   waitingPose=false;lastPose=age;
   const wasFlaming=view.flaming,helping=view.down||peers.some(r=>r.p.hp<=0);
   for(const r of members){
    if(r===self)r.status=view;
    unpack(r.status,full[r.i]);acceptPose(r,poses[r.i]);
    if(r!==self)carry(r,r.status.weapon);
    if(!gotFrame||snap)smooth(r.p,r.goal,1);
    while(r.taunts+3<=r.status.personalKills)effect('taunt',{partner:r!==self,seat:r.i,kills:r.taunts+=3});
   }
   gotFrame=true;
   if(view.sawActive&&!sawSpent){
    sawSpent=true;
    const saved=host.UTProfile?.consumeSaw?.();
    effect('banner',{text:saved?'SAW · NO RICARICA FINO A FINE MONDO':'SAW · Consumo non salvato'});
   }
   Object.assign(view,movement,{bossPosition:replica.liveBoss?.p||null,rivalPosition:replica.liveRival?.p||null});
   if(wasFlaming!==view.flaming)effect('banner',{text:view.flaming?'SPADA INFUOCATA · 15 s':'La fiamma si è spenta'});
   if(helping!==members.some(r=>r.p.hp<=0)||wasFlaming!==view.flaming)onChange?.();
   return true;
  }
  // Latest state wins. Never queue a burst of old samples after a slow render.
  function due(dt,period=.05){
   sendClock+=dt;
   if(sendClock+1e-8<period)return false;
   sendClock=Math.min(period*.75,Math.max(0,sendClock-period));return true;
  }
  function guestStep(dt,controls,yaw,pitch,point){
   age+=dt;
   requestedRoll=requestedRoll||controls.roll;controls.roll=false;
   tap=tap||controls.fire||!!controls.attackTap;controls.attackTap=false;
   // Do not make a new press, a roll, or a release wait for the full tick.
   // Held controls and retries still use the regular 20 Hz sampling clock.
   const edge=requestedRoll||requestedReload||request||!!tap!==heldFire;
   if(due(dt,edge?.016:.05)){
    const sent=link.sendInput([scale(controls.x||0),scale(controls.y||0),scale(short(yaw)),scale(pitch),+!!controls.sprint,+!!controls.joystickEdge,
     +!!tap,+!!requestedRoll,+!!requestedReload,scale(point.x),scale(point.y),scale(point.z),request]);
    if(!active)return;
    if(sent!==false){heldFire=!!tap;requestedReload=requestedRoll=tap=false;request=0}
    else resetTrail();
   }
   const blend=1-Math.exp(-dt*25);
   displayGuest(dt,controls,yaw);
   for(const r of peers)smooth(r.p,r.goal,blend);
   world.update(dt,[player,...partners,...replica.actors()]);
   for(const r of peers){direct(r);animate(r,dt)}
   replica.update(dt);
  }
  function stepPeer(r,dt){
   const {i,p,actor,remote}=r;
   if(age-r.lastInput>.28){Object.assign(remote,emptyInput());r.fireEdge=false}
   const m=r.motion=game.movePartner(dt,remote,r.aimYaw,i),lift=world.lift;
   const riding=lift&&!lift.destroyed&&(lift.riders?.[i]??(i===1&&lift.partnerRiding));
   const next=riding?p:world.move(p,m.vx*dt,m.vz*dt,.28,true);
   p.vx=(next.x-p.x)/dt;p.vz=(next.z-p.z)/dt;p.speed=Math.hypot(p.vx,p.vz);
   p.x=next.x;p.z=next.z;p.yaw=m.rolling?m.rollYaw:r.aimYaw;
   if(m.rolling)p.vx=p.vz=0;
   if(riding){p.y=lift.surface.y1;p.vy=0}
   else{
    const ground=p.vy<0||next.y>=.5||world.destructionActive&&next.y>.001?world.support(p.x,p.z,next.y):null;
    if(Number.isFinite(ground)&&(p.vy<0||next.y>ground+.32)){
     p.vy-=18*dt;p.y=next.y+p.vy*dt;
     if(p.y<=ground){p.y=ground;p.vy=0;world.recoverLanding(p)}
    }else{
     p.y=world.destructionActive&&Number.isFinite(ground)?Math.min(next.y,ground):next.y;
     p.vy=0;
    }
   }
   p.currentFloorIndex=world.floorIndexAt(p.y);
   if(remote.reload){game.reloadPartner(i);remote.reload=false}
   carry(r,r.status.weapon);animate(r,dt);
   const firing=remote.fire||r.fireEdge;r.fireEdge=false;
   if(firing&&!m.rolling&&p.hp>0&&game.canFirePartner(i)){
    if(p.sword)game.firePartner(p,r.forward,i);
    else{
     actor.pointAt(r.aim);
     if(actor.getMuzzleWorld(start,dir))game.firePartner(start,dir,i);
    }
   }
  }
  function hostStep(dt,yaw,pitch){
   if(!(dt>0)||!active||ended)return;
   age+=dt;self.aimYaw=yaw;self.aimPitch=pitch;
   for(const r of peers){stepPeer(r,dt);if(!active||ended)return}
  }
  function readStatus(){
   lastPose=age;
   for(const r of members)r.status=r.i?game.partnerState(r.i):game.state();
  }
  function snapshot(delta=false){
   if(!game||!active||ended)return null;
   readStatus();
   const poses=[],stats=[];
   for(const r of members){
    const s=r.status,m=r.i?game.mateMotions?.[r.i-1]||r.motion:game.motion;
    poses.push(pose(r.p,m,s.reloadProgress,r.aimYaw,r.aimPitch,s.slash,s.slashProgress,s.slashYaw,s.flaming));
    const status=pack(s);
    stats.push(r.i?compact(status,stats[0]):status);
   }
   return {poses,stats,entities:host.UTReplica.snapshot(game,world,delta===true)};
  }
  function update(dt){
   game.update(dt);
   if(!active||ended||!due(dt,sendInterval))return;
   const sent=link.sendFrame(snapshot(true));
   sendInterval=sent===false?Math.min(.1,sendInterval+.015):Math.max(.05,sendInterval-.002);
  }
  // Always guide the player to a downed teammate first. Use authoritative
  // positions for eligibility even while rendering interpolated avatars.
  function state(){
   if(game)readStatus();
   const s={...self.status,...(game?null:view)},a=game?player:self.goal;
   let nearest=peers[0],best=Infinity;
   for(const r of peers){
    const b=game?r.p:r.goal;
    const d=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
    const priority=d+((b.hp<=0)===(a.hp<=0)?1000:0);
    if(priority<best){nearest=r;best=priority}
   }
   const m=nearest.status,p=nearest.p;
   s.team=members.map(r=>({seat:r.i,hp:r.p.hp,maxHp:r.p.maxHp,name:r.name,down:r.p.hp<=0,revive:r.status.revive,
    weapon:r.status.weapon,personalKills:r.status.personalKills,rescues:r.status.rescues}));
   return Object.assign(s,{seat,count,mateSeat:nearest.i,mateName:nearest.name,mateHp:p.hp,mateMaxHp:p.maxHp,mateDown:p.hp<=0,
    mateRevive:m.revive,mateWeapon:m.weapon,mateReload:m.reloadProgress,mateAmmo:m.ammo,mateSlash:m.slash,
    mateSlashProgress:m.slashProgress,mateSlashYaw:m.slashYaw,mateFlaming:m.flaming});
  }
  function guideRescue(data,yaw){
   if(data.down||!data.mateDown||data.mateRevive>0)return;
   const target=members[data.mateSeat]||peers[0],a=authority?player:self.goal,b=authority?target.p:target.goal;
   const dx=b.x-a.x,dz=b.z-a.z;
   data.aidBearing=Math.hypot(dx,dz)<.05?0:short(yaw-Math.atan2(dx,dz));
   data.aidDistance=Math.hypot(dx,b.y-a.y,dz);
   data.aidStatus=host.ArcCombat.reviveStatus(world,a,b,aidFrom,aidTo);
  }
  return {
   guest:!authority,seat,partner,partners,mateActors,input,frame,hostStep,guestStep,update,guideRescue,snapshot,state,
   reset(){if(!authority){resetTrail();smooth(player,self.goal,1)}
    heldFire=false;request=0;for(const r of peers){r.fireEdge=false;r.lastInput=-1;Object.assign(r.remote,emptyInput())}
    requestedReload=requestedRoll=tap=false;sendClock=0},
   prepareStage(ms){return (game||replica).prepareStage(ms)},
   get mateActor(){return mateActors[0]},get liveRival(){return (game||replica).liveRival},
   get liveBoss(){return (game||replica).liveBoss},get bulletCam(){return game?.bulletCam||idle},
   get motion(){return game?.motion||movement},get reloadProgress(){return game?game.reloadProgress:view.reloadProgress},
   get slash(){return (game||view).slash},get slashYaw(){return (game||view).slashYaw},
   get slashProgress(){return game?game.slashProgress:interpolated(view.slashProgress)},
   get flaming(){return (game||view).flaming},get sawActive(){return game?.sawActive??view.sawActive},
   get mateSlash(){return peers[0].status.slash},get mateSlashYaw(){return peers[0].status.slashYaw},
   get mateSlashProgress(){return game?peers[0].status.slashProgress:interpolated(peers[0].status.slashProgress,peers[0])},
   get mateFlaming(){return peers[0].status.flaming},
   get simulation(){return game},
   actors(){return (game||replica).actors()},pickups(){return (game||replica).pickups?.()||[]},
   aimDistance(o,d,n){return (game||replica).aimDistance(o,d,n)},
   movePlayer(dt,controls,yaw){return game.movePlayer(dt,controls,yaw)},
   fire(o,d){return game.fire(o,d)},canFire(){return !!game&&game.canFire()},
   reload(){if(!player.sword&&player.hp>0){if(game)game.reload();else requestedReload=true}},
   refreshBodies(){game?.refreshBodies()},equip,buy(){return {ok:false}},shopStatus(){return {}},useAdrenaline(){return false},
   dispose(){
    if(!active)return;active=false;
    if(!authority&&canContinue&&sawSpent)continuity.set(world,{next:level+1,seat,count,spent:true});
    (game||replica).dispose();
    for(const actor of mateActors){actor.root.removeFromParent();actor.dispose()}
   }
  };
 }
 host.UTCoopGame={create,inputValid,poseValid,validStatus};
})(typeof window==='undefined'?globalThis:window);
