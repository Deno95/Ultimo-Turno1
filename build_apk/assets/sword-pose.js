/* Blade transform in player space. The same trajectory drives the visible
 * rig and the fixed-step simulation. Coordinates are metres, facing +Z.
 * +X is the actor's left. Hand 0 is right and hand 1 is left in dual mode. */
(function(host){
 'use strict';
 const duration=.82,waveStart=.50;
 const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
 // Both blade clocks derive from the same stroke number and normalized time,
 // including on replicas. Undoing a fast attack must never rewind a trail.
 const durationFor=tier=>tier>=2?.62:duration;
 function body(index,t,tier,out){
  const high=tier>=2,fan=index===2,finish=index===3,sign=index===1||fan?-1:1;
  const wind=smooth(t/.28),load=wind-smooth((t-.28)/.18);
  const strike=smooth((t-.23)/.33)-smooth((t-.67)/.33);
  // Pelvis starts unwinding before the chest; a late shoulder follow-through
  // leads the return to guard. Wide strokes plant on alternating feet.
  const amplitude=(high?1.09:.71)*(fan?.42:finish?.48:1)*sign;
  out.hipTurn=amplitude*.42*(2*smooth((t-.207)/.334)-smooth(t/.207)-smooth((t-.66)/.32));
  out.twist=amplitude*.58*(2*smooth((t-.308)/.345)-wind-smooth((t-.69)/.31));
  out.bank=sign*(high?.174:.105)*(load-strike)*(finish?.62:1);
  out.lean=(finish?.267:fan?.126:.192)*(high?1.37:1)*strike-(high?.19:.115)*load;
  out.x=sign*((high?.091:.051)*strike-.052*load);
  out.y=-(high?(finish?.196:.154):.113)*strike-(high?.068:.035)*load;
  out.z=(high?(fan?.108:.196):.126)*strike-.05*load;
  return out;
 }
 const pivot={};
 function twin(index,t,out,tier,hand){
  const high=tier>=2,s=hand===1?1:-1,sign=index===1?-1:1;
  const fan=index===2,finish=index===3;
  const p=body(index,t,tier,pivot);
  // The outside blade leads each parallel diagonal. Offset the X finisher in
  // time and height so the cutting edges cross without the wrists colliding.
  const lead=fan?0:finish?-s:s*sign;
  const start=.3+.028*(1-lead),width=fan?.42:.364;
  const swing=2*smooth((t-start)/width)-1;
  const wind=smooth(t/.3),recover=smooth((t-.72)/.28);
  const active=wind-recover,through=1-swing*swing;
  const recoil=4*recover*(1-recover);
  let lateral,height,reach,az,el;
  if(fan){
   const open=(1+swing)*.5;
   lateral=s*(-.075+(high?.558:.522)*open);
   height=-.225+.095*s+.088*Math.sin(Math.PI*open);
   reach=.423+.101*through-.243*open;
   az=s*(-.96+(high?2.75:2.52)*open);
   el=.061*s-.144*swing;
  }else if(finish){
   lateral=s*(.143-(high?.216:.187)*swing);
   height=.055-.332*swing-.033*through+.075*s-.093*Math.min(0,swing)**2;
   reach=.302+.124*through-.031*swing+.113*s*Math.max(0,swing)**2;
   if(s>0)height+=.111*Math.max(0,swing)**2;
   az=s*(.092-(high?1.20:1.04)*swing);
   el=.211-.822*swing-.188*through+.055*s;
  }else{
   lateral=sign*(high?.36:.315)*swing;
   height=.022-.385*swing-.172*through+.06*lead;
   reach=.281+.175*through-.045*swing;
   az=sign*(high?1.67:1.46)*swing;
   el=.215-.746*swing-.194*through-.067*lead;
  }
  // Place each grip relative to its own turning shoulder. The forearm has
  // room to articulate at full extension. No scaling the blades or arms.
  const yaw=p.hipTurn+p.twist,side=.206*s,lean=.08+p.lean;
  const shoulderX=p.x+side*Math.cos(yaw)+.39*Math.sin(lean)*Math.sin(yaw);
  const shoulderZ=p.z+.02-side*Math.sin(yaw)+.39*Math.sin(p.lean)*Math.cos(yaw);
  const shoulderY=1.493+p.y+side*Math.sin(p.bank)-.39*(1-Math.cos(lean));
  const guard=.55*s;
  az=guard+(az-guard)*active;
  el=.49+(el-.49)*active+.39*recoil;
  out.x=shoulderX+.114*s*(1-active)+lateral*active;
  out.y=shoulderY-.352*(1-active)+height*active;
  out.z=shoulderZ+.362*(1-active)+reach*active-.052*recoil;
  out.dx=Math.sin(az)*Math.cos(el);
  out.dy=Math.sin(el);
  out.dz=Math.cos(az)*Math.cos(el);
  return out;
 }
 function pose(index,t,out,tier=0,hand=0){
  if(tier>0)return twin(index,t,out,tier,hand);
  const wave=index===3,level=index===2,sign=index===0?1:-1;
  const wind=smooth(t/.30),recover=smooth((t-.72)/.28);
  // The blade accelerates through the centre, not to the centre.
  const u=Math.max(0,Math.min(1,(t-.30)/.42));
  // Hold the fourth stroke overhead, then pass through the wave's launch
  // plane at full speed. Its angular and grip tangents are both diagonal.
  const slash=wave?smooth(.5+(t-waveStart)/.32):smooth(u+u*(1-u)*21/220);
  const motion=wind-recover,swing=slash*2-1;
  const extend=1-swing*swing;
  // Shape the drop with cubic Hermite segments. Each pair shares its
  // centre tangent so neither the hands nor the point stop on contact.
  const a=Math.abs(swing),h=a*a*(3-2*a);
  const high=swing<0?h:0,low=swing>0?h:0;
  // Sweeping the blade in angular space keeps its physical length constant.
  let x,y,reach,heading,elevation;
  if(wave){
   x=(.23+.085*low)*swing;
   y=1.14+.72*high-.18*low-.23*swing*(1-a)*(1-a);
   reach=.29+.27*extend+.115*low;
   heading=(1+.49*h)*swing;
   elevation=1.27*high-.64*low-swing*(1-a)*(1-a);
  }else{
   x=sign*swing*(level?.405:.174+.114*low+.039*high);
   y=1.14+(level?.24:.68)*high-(level?.065:.16)*low-(level?.11:.32)*swing*(1-a)*(1-a);
   reach=level?.36+.135*extend:.30+.195*extend+.066*low;
   // Flare only the outer arc. The centre tangent, reach along the
   // centreline and original contact clock are shared with collision.
   heading=sign*(level?1.24+.32*h:1.04+.36*h)*swing;
   elevation=level?-.08*swing:1.20*high-.59*low-.82*swing*(1-a)*(1-a);
  }
  // Bring the point back on a shorter, rising path outside the active
  // window. A straight rewind would look like a second unregistered hit.
  const recoil=4*recover*(1-recover);
  const az=-.77+(heading+.77)*motion,el=.62+(elevation-.62)*motion+.53*recoil;
  out.x=-.103+(x+.103)*motion;
  out.y=1.154+(y-1.154)*motion;
  out.z=.382+(reach-.382)*motion-.093*recoil;
  out.dx=Math.sin(az)*Math.cos(el);
  out.dy=Math.sin(el);
  out.dz=Math.cos(az)*Math.cos(el);
  return out;
 }
 host.UTSword={pose,body,duration,durationFor,count:4,waveRange:15,waveSpeed:20,waveRadius:1.30,waveStart};
})(typeof window==='undefined'?globalThis:window);
