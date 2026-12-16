/* Ultimo Turno · magical ground fire and one-shot arcade foam props.
 * The host owns contacts. Guests rebuild only the visuals from bounded snapshots. */
(function(host){
 'use strict';
 const T=host.THREE;
 const FIRE_RADIUS=2,FOAM_RADIUS=2.5,FIRE_TIME=3,SMOKE_TIME=5;
 const TICK=.25,BURN_TIME=1.5,BURN_DAMAGE=12,FIRE_CAP=12,BURN_CAP=20;
 const EPS=1e-7;
 // x, z, storey and optional gallery elevation. Keep the order identical on both phones.
 const plans={
  house:[[-5.65,-2.36],[4.3,-5.35],[-2.8,1.2],[3,5.2],[-1.42,12.72],[15.25,4.35]],
  ship:[[2.95,-7.75],[-3.04,-1.7],[-5.9,-12.2],[6.36,-11.6,1],[-1.13,4.78,1],[1.07,13.66,1]],
  office:[[2.65,-4.88],[-1.18,10.43],[3.1,-7.3,1],[-4.5,7.8,1],[3.8,-7.2,2],[-1.23,9.1,2]],
  parliament:[[4.85,-9.85,0,1.44],[-4.8,-9.85,0,1.44],[4.72,4.79],[-4.72,4.79],
   [18.23,1.2],[-18.23,5.7],[1.68,19.1],[-5.65,-22.85]],
  empty:[[-1.85,1.6],[2.5,4.85],[-6.85,-3.3],[1.5,34.4],[2.3,56.2]]
 };
 function sites(world){
  const stage=world.parliamentStage||4;
  const plan=world.checkpoint?.foam||plans[world.kind]||[];
  const count=world.kind==='parliament'?stage===1?4:stage===2?6:8:plan.length;
  return plan.slice(0,count).map(([x,z,k=0,y=k*(world.storeyHeight||0)],index)=>{
   const p=new T.Vector3(x,y,z),center=new T.Vector3(x,y+.76,z);
   return {hazard:true,index,p,center,smoke:0};
  });
 }

 // Bake the red enamel, bright band, handles and dark loop into one shared prop.
 function propGeometry(){
  const position=[],color=[],normal=[];
  function add(shape,tint,x,y,z,rz=0){
   const geo=shape.index?shape.toNonIndexed():shape;
   geo.rotateZ(rz);geo.translate(x,y,z);
   const rgb=new T.Color(tint);
   const {position:p,normal:n}=geo.attributes;
   for(let i=0;i<p.count;i++){
    position.push(p.getX(i),p.getY(i),p.getZ(i));
    normal.push(n.getX(i),n.getY(i),n.getZ(i));
    color.push(rgb.r,rgb.g,rgb.b);
   }
   if(geo!==shape)geo.dispose();
   shape.dispose();
  }
  const dark=0x202431,scarlet=0xff2524,ivory=0xfff4d2;
  const ring=(r,h,y,tint)=>add(new T.CylinderGeometry(r,r,h,16),tint,0,y,0);
  ring(.223,.09,.045,dark);
  ring(.196,1.02,.58,scarlet);
  ring(.201,.23,.72,ivory);
  ring(.201,.04,.32,0xffcb37);
  ring(.201,.046,.99,0xb50c1d);
  add(new T.SphereGeometry(.196,16,8),scarlet,0,1.08,0);
  ring(.082,.16,1.29,dark);
  add(new T.BoxGeometry(.37,.058,.096),0xffbd3d,.069,1.373,0,.12);
  add(new T.BoxGeometry(.297,.048,.077),dark,.1,1.303,0,-.12);
  const curve=new T.CatmullRomCurve3([[-.05,1.30,0],[-.26,1.23,0],[-.28,.92,0],[-.24,.49,0]]
   .map(pt=>new T.Vector3(...pt)));
  add(new T.TubeGeometry(curve,10,.031,6,false),dark,0,0,0);
  for(const z of [-.201,.201]){
   add(new T.BoxGeometry(.144,.031,.016),dark,0,.752,z);
   add(new T.BoxGeometry(.105,.022,.016),dark,0,.69,z);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
  return geo;
 }
 // One instanced draw for ground embers, flame tongues, flash and dust.
 function effects(root){
  const capacity=FIRE_CAP*24+BURN_CAP*3+8*10;
  const geom=new T.InstancedBufferGeometry();
  geom.setIndex([0,1,2,2,3,0]);
  geom.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0],3));
  const attribute=()=>new T.InstancedBufferAttribute(new Float32Array(4*capacity),4).setUsage(T.DynamicDrawUsage);
  const center=attribute(),data=attribute();
  geom.setAttribute('anchor',center);geom.setAttribute('params',data);
  const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
   uniforms:{clock:{value:0}},
   vertexShader:`
    attribute vec4 anchor;
    attribute vec4 params;
    varying vec2 coord;
    varying vec3 info;
    void main(){
     coord=position.xy;
     info=vec3(anchor.w,params.z,params.w);
     vec4 mv=modelViewMatrix*vec4(anchor.xyz,1.);
     if(anchor.w<.5)mv+=modelViewMatrix*vec4(position.x*params.x,0.,position.y*params.y,0.);
     else mv.xy+=position.xy*params.xy;
     gl_Position=projectionMatrix*mv;
    }`,
   fragmentShader:`
    uniform float clock;
    varying vec2 coord;
    varying vec3 info;
    void main(){
     float r2=dot(coord,coord);
     if(r2>1.) discard;
     float alpha=info.y,seed=info.z,t=clock*6.+seed;
     vec3 tint;
     if(info.x<.5){
      alpha*=1.-smoothstep(.10,.99,r2);
      tint=mix(vec3(1.,.72,.035),vec3(.69,.055,.006),sqrt(r2));
     }else if(info.x<1.5){
      float h=.5+.5*coord.y;
      float sway=.2*sin(t+coord.y*5.)+.13*cos(t*1.72-coord.y*7.);
      float width=abs(coord.x+sway*h);
      float energy=1.-width*(1.15+h*1.5)-h*.85+.12*sin(12.*coord.x+t*1.4);
      alpha*=smoothstep(.02,.30,energy)*(1.-smoothstep(.68,1.,r2));
      tint=mix(vec3(1.,.09,.009),vec3(1.,.96,.29),smoothstep(.19,.89,energy));
     }else if(info.x<2.5){
      float swirl=sin(5.*coord.y+seed+.24*t)*sin(6.*coord.x-.15*t);
      alpha*=(1.-smoothstep(.03,1.,r2))*(.83+.16*swirl);
      tint=vec3(.94,.97,1.)*(.92+.08*swirl);
     }else{
      float ring=1.-smoothstep(.01,.19,abs(sqrt(r2)-.76));
      alpha*=max(ring,1.-smoothstep(.0,.56,r2));
      tint=vec3(1.,.98,.84);
     }
     gl_FragColor=vec4(tint,alpha);
    }`
  });
  material.forceSinglePass=true;
  const mesh=new T.Mesh(geom,material);
  mesh.name='Braci e nube bianca';mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=8;root.add(mesh);
  let count=0,time=0;
  function card(type,x,y,z,w,h,alpha,seed){
   center.setXYZW(count,x,y,z,type);data.setXYZW(count,w,h,alpha,seed);count++;
  }
  function draw(dt,fires,burns,targets){
   time=(time+dt)%600;
   material.uniforms.clock.value=time;count=0;
   const low=host.UTQuality?.low;
   for(const fire of fires){
    if(fire.life<=0)continue;
    const alpha=Math.min(1,fire.life*2);
    // When the front reaches a wall or a prop, climb from the last
    // floor patch to the actual strike height in the same instanced pass.
    if(fire.wall>0){
     const n=low?2:4;
     for(let i=0;i<n;i++){
      const drift=.06*Math.sin(time*5+i*2.35);
      card(1,fire.p.x+drift,fire.p.y+.22+fire.wall*(i+1)/n,fire.p.z-drift,
       .48,.39+.09*Math.sin(time*9+i),alpha,3.8*i);
     }
    }
    for(let i=0;i<fire.dots.length;i++){
     const dot=fire.dots[i];
     if(!dot.active||low&&i%2===1)continue;
     const size=.32+.09*Math.sin(time*8+i*7);
     card(0,dot.x,dot.y+.028,dot.z,.83,.83,alpha*.68,i);
     card(1,dot.x,dot.y+size*.87,dot.z,.42,size,alpha,i*4.3);
    }
   }
   for(const burn of burns){
    if(burn.life<=0)continue;
    const {x,y,z}=burn.p,alpha=Math.min(1,burn.life*3);
    card(1,x,y+.82,z,.53,.88,alpha,6);
    if(!low){
     card(1,x-.21,y+1.12,z+.14,.29,.69,alpha,2);
     card(1,x+.21,y+.77,z-.12,.33,.68,alpha,9);
    }
   }
   for(const target of targets){
    if(target.smoke<=0)continue;
    const t=SMOKE_TIME-target.smoke,{x,y,z}=target.center;
    const fade=Math.min(1,target.smoke/1.65),spread=1-Math.exp(-t*6.2);
    if(t<.31)card(3,x,y,z,.22+spread*2.7,.22+spread*2.7,.9*(1-t/.31),0);
    for(let i=0;i<(low?5:9);i++){
     const a=i*2.4+t*.13,r=spread*Math.sqrt(i*.25),s=.43+spread*.64+.075*t+.13*Math.cos(i*13+t);
     card(2,x+r*Math.cos(a),y+.38*Math.sin(i*3.7)+t*(.10+.03*(i%3)),z+r*Math.sin(a),s,s*.91,fade*(low?.63:.45),i*7);
    }
   }
   mesh.visible=count>0;
   geom.instanceCount=count;
   if(count)center.needsUpdate=data.needsUpdate=true;
  }
  return {draw,dispose(){mesh.removeFromParent();geom.dispose();material.dispose()}};
 }

 function create({world,scene,emit,enemies,damageEnemy,replica=false}){
  const root=new T.Group();root.name='Estintori e fuoco di Skanderbeg';scene.add(root);
  const targets=sites(world);
  const mesh=new T.InstancedMesh(propGeometry(),new T.MeshStandardMaterial({
   vertexColors:true,metalness:.18,roughness:.36,emissive:0x340707
  }),targets.length);
  mesh.name='Estintori';mesh.frustumCulled=false;root.add(mesh);
  const stamp=new T.Matrix4(),fx=effects(root);
  let spent=0,clock=0,disposed=false;
  function paintProps(){
   mesh.count=0;
   for(const target of targets){
    if(spent&(1<<target.index))continue;
    stamp.makeTranslation(target.p.x,target.p.y,target.p.z);
    mesh.setMatrixAt(mesh.count++,stamp);
   }
   mesh.instanceMatrix.needsUpdate=true;
  }
  paintProps();
  const vec=()=>new T.Vector3(),probe=vec(),source=vec(),destination=vec();
  const pool=n=>Array.from({length:n},()=>({p:vec(),life:0,guest:false,actor:null}));
  const fires=pool(FIRE_CAP),burns=pool(BURN_CAP);
  for(const fire of fires)fire.dots=Array.from({length:10},()=>Object.assign(vec(),{active:false}));
  const clear=(from,to)=>!world.clearLine||world.clearLine(from,to);
  function ground(p){return world.bloodFloor?.(p.x,p.z,p.y)??world.footHeight?.(p.x,p.z,p.y)??p.y}
  function layFire(fire,x,y,z){
   fire.p.set(x,y,z);
   fire.revision=world.floorRevision;
   source.set(x,y+.16,z);
   for(let i=0;i<fire.dots.length;i++){
    const dot=fire.dots[i],r=.50*Math.sqrt(i),a=i*2.4;
    dot.set(x+Math.cos(a)*r,y,z+Math.sin(a)*r);
    const height=ground(dot);
    dot.active=Number.isFinite(height)&&Math.abs(height-y)<.46&&clear(source,destination.set(dot.x,height+.16,dot.z));
    if(dot.active)dot.y=height;
   }
  }
  function flame(p,guest=false,wall){
   if(disposed||replica||!p)return;
   const y=ground(p);
   if(!Number.isFinite(y)||Math.abs(y-p.y)>.75)return;
   let slot=fires[0];
   for(const fire of fires){
    if(fire.life>0&&fire.p.distanceToSquared(p)<(wall===undefined?.12:.49)){
     if(!wall&&fire.wall||fire.p.distanceToSquared(p)<.035){
      fire.life=FIRE_TIME;fire.guest=guest;fire.wave||=wall!==undefined;
      if(wall)fire.wall=wall;
      return;
     }
     slot=fire;break;
    }
    if(fire.life<slot.life)slot=fire;
   }
   slot.wave=wall!==undefined;slot.wall=wall||0;
   layFire(slot,p.x,y,p.z);slot.life=FIRE_TIME;slot.guest=guest;
  }
  function inRange(enemy,p,radius){
   const q=enemy.p;
   if(enemy.hp<=0||enemy.isBoss||enemy.falling||enemy.pendingImpact||!q||Math.abs(q.y-p.y)>.85)return false;
   if(p.distanceToSquared(q)>radius*radius+EPS)return false;
   return clear(source.set(p.x,p.y+.76,p.z),destination.set(q.x,q.y+.76,q.z));
  }
  function pulse(step){
   if(fires.some(f=>f.life>0)){
    for(const enemy of enemies()){
     let latest=null;
     for(const fire of fires){
      if(fire.life>0&&(!latest||fire.life>latest.life)&&inRange(enemy,fire.p,FIRE_RADIUS))latest=fire;
     }
     if(!latest)continue;
     const burn=burns.find(b=>b.actor===enemy)||burns.find(b=>!b.life);
     if(!burn)continue;
     // Lifetime is decremented below for the time before this contact.
     if(burn.actor!==enemy)burn.damage=BURN_DAMAGE;
     if(latest.wave)burn.damage=Math.max(burn.damage,Math.ceil(enemy.hp*TICK/BURN_TIME));
     burn.actor=enemy;burn.life=BURN_TIME+step;burn.guest=latest.guest;
    }
   }
   for(const burn of burns){
    const e=burn.actor;
    if(!e)continue;
    if(e.hp>0&&!e.pendingImpact&&!e.falling&&!e.isBoss){
     burn.p.copy(e.p);source.set(e.p.x,e.p.y+.12,e.p.z);
     damageEnemy(e,Math.min(e.hp,burn.damage),burn.guest,source,'flame');
    }
    if(e.hp<=0){burn.life=0;burn.actor=null}
   }
  }
  function trigger(target,guest=false){
   if(disposed||replica||targets[target?.index]!==target||!target?.hazard)return false;
   const bit=1<<target.index;
   if(spent&bit)return false;
   spent|=bit;target.smoke=SMOKE_TIME;paintProps();
   emit?.('crumble',{at:target.center,blast:true,count:45});
   for(const enemy of enemies()){
    if(inRange(enemy,target.p,FOAM_RADIUS))damageEnemy(enemy,enemy.hp,guest,target.center,'foam');
   }
   fx.draw(0,fires,burns,targets);
   return true;
  }
  // Vertical hit volume shared by the camera, combat and guest reticles.
  function ray(origin,direction,max=45){
   if(disposed||!origin||!direction||!(max>0))return null;
   let best=max,hit=null;
   for(const t of targets){
    if(spent&(1<<t.index))continue;
    const dx=origin.x-t.p.x,dz=origin.z-t.p.z;
    const a=direction.x*direction.x+direction.z*direction.z;
    const b=dx*direction.x+dz*direction.z,c=dx*dx+dz*dz-.24*.24;
    const delta=b*b-a*c;
    if(delta<0||a<EPS&&c>0)continue;
    const s=Math.sqrt(delta);
    let near=a<EPS?0:Math.max(0,(-b-s)/a),far=a<EPS?max:Math.min(max,(-b+s)/a);
    if(Math.abs(direction.y)>EPS){
     const t0=(t.p.y-origin.y)/direction.y,t1=(t.p.y+1.4-origin.y)/direction.y;
     near=Math.max(near,Math.min(t0,t1));far=Math.min(far,Math.max(t0,t1));
    }else if(origin.y<t.p.y||origin.y>t.p.y+1.4)continue;
    if(near>far||near>=best||!clear(origin,probe.copy(origin).addScaledVector(direction,near)))continue;
    best=near;hit=t;
   }
   return hit?{target:hit,distance:best}:null;
  }
  function slash(edge,blade,length,torso,guest){
   const h=ray(edge,blade,length);
   if(h&&clear(torso,h.target.center))trigger(h.target,guest);
  }
  function wave(o,f,from,to,radius,guest){
   for(const t of targets){
    if(spent&(1<<t.index)||Math.abs(t.center.y-o.y)>1.05)continue;
    const dx=t.p.x-o.x,dz=t.p.z-o.z,u=dx*f.x+dz*f.z;
    if(u<from-.2||u>to+.2||Math.abs(dx*f.z-dz*f.x)>radius+.18)continue;
    if(clear(o,t.center))trigger(t,guest);
   }
  }
  function update(dt){
   if(disposed||!(dt>0)||!Number.isFinite(dt))return;
   // Resample each fixture once per topology revision. Preserve its stable
   // slot on both peers as it drops, including the moving contact volume.
   if(world.floorRevision&&world.projectGround){
    let moved=false;
    for(const t of targets){
     if(t.p.y<=0||spent&(1<<t.index))continue;
     if(t.revision!==world.floorRevision||t.floor===undefined){
      t.revision=world.floorRevision;t.floor=world.projectGround(t.p).y;
     }
     if(t.floor>=t.p.y)continue;
     t.speed=(t.speed||0)+18*dt;t.p.y=Math.max(t.floor,t.p.y-t.speed*dt);
     if(t.p.y===t.floor)t.speed=0;
     t.center.y=t.p.y+.76;moved=true;
    }
    if(moved)paintProps();
   }
   const active=fires.some(f=>f.life)||burns.some(b=>b.life);
   if(active){
    for(const fire of fires)if(fire.life&&fire.revision!==world.floorRevision){
     const p=fire.p;
     if(Math.abs(ground(p)-p.y)>.45)fire.life=0;
     else layFire(fire,p.x,p.y,p.z);
    }
    // Each pulse spends real simulation time. A longer frame must not
    // keep the same patch alive for every extra pending damage tick.
    let remaining=Math.min(dt,FIRE_TIME+BURN_TIME+TICK);
    while(remaining>EPS){
     const step=replica?remaining:Math.min(remaining,TICK-clock);
     remaining-=step;
     if(!replica)clock+=step;
     if(clock>=TICK-EPS){clock=0;pulse(step)}
     for(const f of fires)f.life=f.life-step<EPS?0:f.life-step;
     for(const b of burns){
      b.life=b.life-step<EPS?0:b.life-step;
      if(!b.life||b.actor?.hp<=0){b.actor=null;b.life=0}
      else if(b.actor)b.p.copy(b.actor.p);
     }
    }
   }else clock=0;
   for(const t of targets)t.smoke=t.smoke-dt<EPS?0:t.smoke-dt;
   fx.draw(dt,fires,burns,targets);
  }
  const quantize=n=>Math.round(n*100)/100;
  const rows=list=>list.filter(f=>f.life>.00499).map(f=>{
   const row=[quantize(f.p.x),quantize(f.p.y),quantize(f.p.z),quantize(f.life)];
   if(f.wall>0)row.push(quantize(f.wall));
   return row;
  });
  function state(){
   return [spent,rows(fires),targets.filter(t=>t.smoke>.00499).map(t=>[t.index,quantize(t.smoke)]),rows(burns)];
  }
  function validRows(values,cap,seconds){
   return Array.isArray(values)&&values.length<=cap&&values.every(v=>Array.isArray(v)&&
    (v.length===4||cap===FIRE_CAP&&v.length===5&&v[4]>=.2&&v[4]<=1.8)&&
    v.every(x=>Number.isFinite(x)&&Math.abs(x)<=192)&&v[3]>0&&v[3]<=seconds);
  }
  function valid(packet){
   if(!Array.isArray(packet)||packet.length!==4)return false;
   const [mask,patches,clouds,figures]=packet;
   if(!Number.isInteger(mask)||mask<0||mask>=(1<<targets.length)||!validRows(patches,FIRE_CAP,FIRE_TIME)||
    !validRows(figures,BURN_CAP,BURN_TIME)||!Array.isArray(clouds)||clouds.length>targets.length)return false;
   let found=0;
   for(const row of clouds){
    if(!Array.isArray(row)||row.length!==2)return false;
    const [i,life]=row;
    if(!Number.isInteger(i)||i<0||i>=targets.length||!(mask&(1<<i))||(found&(1<<i))||
      !Number.isFinite(life)||life<=0||life>SMOKE_TIME)return false;
    found|=1<<i;
   }
   return true;
  }
  function apply(packet){
   if(!replica||disposed||!valid(packet))return false;
   const [mask,patches,clouds,figures]=packet;
   if(mask!==spent){spent=mask;paintProps()}
   for(const t of targets)t.smoke=0;
   for(const [i,life] of clouds)targets[i].smoke=life;
   for(let i=0;i<fires.length;i++){
    const f=fires[i],v=patches[i];
    if(!v){f.life=0;continue}
    if(!f.life||v[0]!==f.p.x||v[1]!==f.p.y||v[2]!==f.p.z)layFire(f,v[0],v[1],v[2]);
    f.life=v[3];f.wall=v[4]||0;
   }
   for(let i=0;i<burns.length;i++){
    const b=burns[i],v=figures[i];
    if(!v){b.life=0;continue}
    b.p.set(v[0],v[1],v[2]);b.life=v[3];
   }
   fx.draw(0,fires,burns,targets);
   return true;
  }
  function reset(){
   spent=0;clock=0;
   for(const t of targets)t.smoke=0;
   for(const f of fires)f.life=0;
   for(const b of burns){b.life=0;b.actor=null}
   paintProps();fx.draw(0,fires,burns,targets);
  }
  function dispose(){
   if(disposed)return;
   disposed=true;
   for(const b of burns)b.actor=null;
   fx.dispose();mesh.dispose();mesh.geometry.dispose();mesh.material.dispose();
   root.removeFromParent();root.clear();
  }
  return {targets,ray,trigger,slash,wave,flame,update,state,valid,apply,reset,dispose};
 }
 host.UTHazards={create};
})(typeof window==='undefined'?globalThis:window);
