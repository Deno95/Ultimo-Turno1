/* Ultimo Turno | Local collapse animation. Coordinates are relative to the map root. */
(function(host){
 'use strict';
 const PANELS=256, FRAGMENTS=384, RUBBLE=1536, DUST=96;
 const G=9.81, TAU=2*Math.PI;
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 function rand(p){
  let s=p.seed;s^=s<<13;s^=s>>>17;s^=s<<5;p.seed=s>>>0;
  return p.seed/4294967296;
 }
 // Cut two corners and bevel the top. Flat normals and darker, broken sides
 // give the rubble some relief even under the map's ambient light.
 function chipped(T,cut){
  const ring=[[-.5,-.5],[.5-cut,-.5],[.5,-.5+cut],[.5,.5],[-.5+cut*.6,.5],[-.5,.5-cut]];
  const rows=[[],[],[]],points=[],colors=[];
  for(let i=0;i<6;i++){
   const [x,z]=ring[i],chip=(i%3)*cut*.14;
   rows[0].push([x,-.5,z]);
   rows[1].push([x,.5-cut-chip,z]);
   rows[2].push([x*(1-cut*.5),.5-chip,z*(1-cut*.6)]);
  }
  function face(a,b,c,light){
   points.push(...a,...b,...c);
   for(let j=0;j<3;j++)colors.push(light,light,light);
  }
  for(let i=0;i<6;i++){
   const j=(i+1)%6;
   for(let k=0;k<2;k++){
    const a=rows[k],b=rows[k+1],light=k?1.12:.7+(i%3)*.07;
    face(a[i],b[i],a[j],light);face(a[j],b[i],b[j],light);
   }
   if(i>0&&i<5){
    face(rows[2][0],rows[2][j],rows[2][i],1);
    face(rows[0][0],rows[0][i],rows[0][j],.48);
   }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();return geo;
 }
 // A single, procedurally baked patch of turbulent dust. The billboard
 // shader only samples once per pixel and fades close to the camera.
 let density;
 function bakeDust(size){
  const pixels=new Uint8Array(size*size*4),r={seed:58217};
  const lobes=Array.from({length:20},()=>[rand(r)*1.3-.65,rand(r)*1.3-.65,1.4+5*rand(r)]);
  for(let i=0;i<size*size;i++){
   const x=(i%size+.5)*2/size-1,y=((i/size|0)+.5)*2/size-1;
   let a=0;
   for(let j=0;j<lobes.length;j++){
    const l=lobes[j],v=Math.max(0,1-l[2]*((x-l[0])**2+(y-l[1])**2));
    a+=v*v;
   }
   pixels[4*i]=Math.min(255,Math.max(0,1-x*x-y*y)*a*(70+rand(r)*17));
  }
  return pixels;
 }
 function dustMaterial(T){
  const size=32;
  if(!density)density=bakeDust(size);
  const map=new T.DataTexture(density,size,size);
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{puff:{value:map}},
   vertexShader:`
    varying vec2 vUV;
    varying vec4 tint;
    void main(){
     vec4 center=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
     vec2 offset=mat2(instanceMatrix[0].xy,instanceMatrix[1].xy)*position.xy;
     tint=vec4(instanceColor,instanceMatrix[2].z*smoothstep(.15,1.3,-center.z));
     vUV=uv;
     gl_Position=projectionMatrix*(center+vec4(offset,0.,0.));
    }`,
   fragmentShader:`
    uniform sampler2D puff;
    varying vec2 vUV;
    varying vec4 tint;
    void main(){
     gl_FragColor=vec4(tint.rgb,tint.a*texture2D(puff,vUV).r);
     #include <colorspace_fragment>
    }`
  });
 }
 function create({T,root,kind,ground}){
  let disposed=false,ready=false,panels,fragments,rubble,clouds,stone,mist;
  const bodies=[],pieces=[],settled=[],dust=[];
  const vec=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion(),m=new T.Matrix4();
  const spin=new T.Quaternion(),up=new T.Vector3(0,1,0);
  const clay=new T.Color(0xa16042),mortar=new T.Color(0x958c7c),powder=new T.Color(0xc9bdab);
  const sample=(x,z,y)=>ground?.(x,z,y)??0;
  let seed=81253,dirty=false,seen=0,recheck=0,pressure=0;
  function batch(name,geometry,material,cap){
   const mesh=new T.InstancedMesh(geometry,material,cap);
   mesh.name=name;mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   mesh.setColorAt(0,mortar);mesh.instanceColor.setUsage(T.DynamicDrawUsage);
   root.add(mesh);return mesh;
  }
  function init(){
   stone=new T.MeshLambertMaterial({vertexColors:true});
   mist=dustMaterial(T);
   panels=batch('Collapse sections',chipped(T,.032),stone,PANELS);
   fragments=batch('Collapse fragments',chipped(T,.16),stone,FRAGMENTS);
   rubble=batch('Collapse rubble',fragments.geometry,stone,RUBBLE);
   clouds=batch('Collapse dust',new T.PlaneGeometry(1,1),mist,DUST);
   clouds.renderOrder=2;
   ready=true;
  }
  function resize(mesh,count){
   mesh.visible=count>0;mesh.count=count;
   if(count)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
  }
  function paint(mesh,i,b){
   vec.set(b.x,b.y,b.z);scale.set(b.w,b.h,b.d);
   mesh.setMatrixAt(i,m.compose(vec,b.q,scale));mesh.setColorAt(i,b.color);
  }
  function draw(mesh,items){
   for(let i=0;i<items.length;i++)paint(mesh,i,items[i]);
   resize(mesh,items.length);
  }
  // Recycling keeps a large collapse from continuously allocating objects.
  const spare=[];
  function take(source){
   const b=spare.pop()||{color:new T.Color(),q:new T.Quaternion(),axis:new T.Vector3()};
   b.seed=source?rand(source)*4294967296>>>0:1;
   b.age=b.vx=b.vy=b.vz=b.speed=b.bounces=0;b.q.identity();
   return b;
  }
  function remove(items,i){
   spare.push(items[i]);items[i]=items[items.length-1];items.pop();
  }
  function cloud(p,x,y,z,size){
   if(dust.length>=DUST)return;
   const b=take(p);
   b.x=x;b.y=y;b.z=z;b.w=size;b.vx=rand(b)-.5;b.vz=rand(b)-.5;
   b.vy=.32+.5*rand(b);b.angle=rand(b)*TAU;b.life=.7+rand(b)*.8;
   b.color.copy(powder).lerp(p.color,.28);dust.push(b);
  }
  function updateDust(dt){
   for(let i=0;i<dust.length;){
    const b=dust[i],t=(b.age+=dt)/b.life;
    if(t>=1){remove(dust,i);continue}
    const width=b.w*(.28+1.25*Math.sqrt(t)),angle=b.angle+.36*t;
    const c=width*Math.cos(angle),s=width*Math.sin(angle);
    const alpha=.42*Math.min(1,t*10)*(1-t)**2;
    m.set(c,-s,0,b.x+t*b.vx,s,c,0,b.y+t*b.vy,0,0,alpha,b.z+t*b.vz,0,0,0,1);
    clouds.setMatrixAt(i,m);clouds.setColorAt(i,b.color);i++;
   }
   resize(clouds,dust.length);
  }
  function settle(b,floor,index){
   if(floor<0)return; // Debris overboard sinks instead of resting on the water.
   // Reservoir sampling keeps earlier rooms represented when the entire
   // map is flattened. No time-based fading or recycling of old rooms.
   if(index===undefined){
    seen++;
    index=settled.length<RUBBLE?settled.length:Math.floor(rand(b)*seen);
    if(index>=RUBBLE)return;
   }
   const s=settled[index]||(settled[index]=take(b));
   s.x=b.x;s.z=b.z;s.w=b.w;s.h=b.h;s.d=b.d;s.floor=floor;
   s.angle=b.angle;s.y=floor+s.h*.5+.002;s.q.setFromAxisAngle(up,b.angle);s.color.copy(b.color);
   paint(rubble,index,s);dirty=true;
  }
  // Check resting bricks after new structural changes, in limited batches.
  // When an intermediate floor gives way its debris follows it down.
  function checkSupports(){
   for(let k=0;k<96&&recheck>0;k++){
    const i=--recheck,s=settled[i];
    if(s.floor<=.01)continue;
    const floor=sample(s.x,s.z,s.floor+.03);
    if(floor>=s.floor-.02)continue;
    if(pieces.length>=FRAGMENTS){settle(s,floor,i);continue}
    const b=take(s);b.x=s.x;b.y=s.y;b.z=s.z;b.w=s.w;b.h=s.h;b.d=s.d;
    b.color.copy(s.color);b.q.copy(s.q);b.angle=s.angle;b.chunk=false;
    b.axis.copy(up);b.speed=1;b.floor=floor;
    pieces.push(b);
    remove(settled,i);if(i<settled.length)paint(rubble,i,settled[i]);
    dirty=true;
   }
  }
  function scatter(p,count,impact){
   const floor=sample(p.x,p.z,p.y+.03);
   const hard=p.type==='metal'||p.type==='glass',wood=p.type==='wood';
   for(let i=0;i<count;i++){
    const b=take(p),r=.62+.65*rand(b),a=rand(b)*TAU;
    b.chunk=false;b.angle=a;b.q.setFromAxisAngle(up,a);
    b.w=r*(wood?.46:hard?.27:.29);b.d=r*(wood?.07:hard?.135:.145);b.h=r*(wood?.05:hard?.032:.105);
    b.color.copy(p.color);
    if(!hard&&!wood)b.color.lerp(rand(b)<.45?clay:mortar,.48+.4*rand(b));
    b.color.multiplyScalar(.67+.53*rand(b));
    vec.set(p.w*(rand(b)-.5),p.h*(rand(b)-.5),p.d*(rand(b)-.5)).applyQuaternion(p.q);
    b.x=p.x+vec.x;b.z=p.z+vec.z;
    b.floor=sample(b.x,b.z,Math.max(floor+.03,p.y+vec.y));
    b.y=Math.max(b.floor+b.h*.5,p.y+vec.y);
    if(pieces.length>=FRAGMENTS||!impact){settle(b,b.floor);spare.push(b);continue}
    const v=.48+rand(b)*1.9;
    b.vx=Math.cos(a)*v+p.vx*.35;b.vz=Math.sin(a)*v+p.vz*.35;
    b.vy=.5+rand(b)*1.8-Math.min(0,p.vy)*.1;
    b.axis.set(Math.cos(a),.25,Math.sin(a)).normalize();b.speed=rand(b)*14-7;
    pieces.push(b);
   }
  }
  // Vertical half-extent of an oriented box, from the second matrix row.
  function extent(p){
   const {x,y,z,w}=p.q;
   return Math.abs(x*y+z*w)*p.w+Math.abs(.5-x*x-z*z)*p.h+Math.abs(y*z-x*w)*p.d;
  }
  function fracture(p){
   const slab=p.kind==='slab',nx=p.w>1.3?2:1,ny=p.h>1.5?2:1,nz=p.d>1.3?2:1;
   cloud(p,p.x,p.y,p.z,1.1);
   if(pieces.length>=FRAGMENTS*.78||p.kind==='prop'){scatter(p,pressure>80?3:7,true);return}
   // Keep each fragment on the rotating surface and inherit v + omega x r.
   const rows=slab&&nx*nz===1?2:nx;
   for(let ix=0;ix<rows;ix++)for(let iy=0;iy<ny;iy++)for(let iz=0;iz<nz;iz++){
    const b=take(p);b.chunk=true;b.type=p.type;b.q.copy(p.q);b.color.copy(p.color);
    b.w=p.w/rows;b.h=p.h/ny;b.d=p.d/nz;
    vec.set((ix+.5)*b.w-p.w*.5,(iy+.5)*b.h-p.h*.5,(iz+.5)*b.d-p.d*.5).applyQuaternion(p.q);
    b.x=p.x+vec.x;b.y=p.y+vec.y;b.z=p.z+vec.z;
    b.floor=sample(b.x,b.z,Math.min(p.initialBase,b.y+.02));
    b.vx=p.vx+p.dx*p.speed*vec.y+rand(b)-.5;b.vz=p.vz+p.dz*p.speed*vec.y+rand(b)-.5;
    b.vy=p.vy-p.speed*(p.dx*vec.x+p.dz*vec.z)+rand(b)*.32;
    b.speed=p.speed+.25+rand(b)*1.5;
    b.axis.set(p.dz+rand(b)-.5,rand(b)-.5,-p.dx+rand(b)-.5).normalize();
    b.w*=.97;b.h*=.97;b.d*=.97;
    pieces.push(b);
   }
  }
  function drop(spec){
   if(disposed||!spec||![spec.x,spec.y,spec.z,spec.w,spec.h,spec.d].every(Number.isFinite))return;
   if(!ready)init();
   const slab=spec.kind==='slab';
   recheck=settled.length;
   const p=take();p.seed=(spec.seed>>>0)||++seed;
   p.x=p.ox=spec.x;p.y=p.oy=spec.y;p.z=p.oz=spec.z;
   p.w=Math.max(.02,spec.w);p.h=Math.max(.02,spec.h);p.d=Math.max(.02,spec.d);
   p.kind=spec.kind;p.color.set(spec.color??0x998e80);
   const mat=String(spec.material||'').toLowerCase();
   p.type=/wood|timber|teak|legno/.test(mat)?'wood':/glass|vetro/.test(mat)?'glass':
    /metal|steel|iron/.test(mat)||(!mat&&kind==='ship')?'metal':'masonry';
   const dx=spec.dx||0,dz=spec.dz||0,len=Math.hypot(dx,dz);
   p.dx=len?dx/len:1;p.dz=len?dz/len:0;
   p.axis.set(p.dz,0,-p.dx);
   p.yaw=spec.yaw||0;
   if(p.yaw)p.q.setFromAxisAngle(up,p.yaw);
   p.arm=.5*(slab?Math.abs(p.dx)*p.w+Math.abs(p.dz)*p.d:p.h);
   p.initialBase=Math.max(.02,p.y-p.h*.5+.02);
   p.floor=sample(p.x,p.z,p.initialBase);
   p.angle=0;p.speed=slab?.12:.56+rand(p)*.4;
   p.release=slab?.19+rand(p)*.09:.33+rand(p)*.22;
   p.free=false;
   if(bodies.length===PANELS){
    const i=slab?bodies.findIndex(b=>b.kind!=='slab'):-1;
    if(i<0){scatter(p,2,false);spare.push(p);return}
    scatter(bodies[i],2,false);remove(bodies,i);
   }
   bodies.push(p);
  }
  function tickBody(p,dt){
   const slab=p.kind==='slab';
   if(!p.free&&p.kind!=='prop'){
    // Rotate around the far edge while the hinge holds. Positive angle
    // lowers the unsupported side in any horizontal direction.
    const torque=slab?Math.cos(p.angle):Math.sin(p.angle);
    p.speed+=.75*G*torque*dt/Math.max(.25,p.arm);
    p.angle+=p.speed*dt;
    const s=Math.sin(p.angle),c=Math.cos(p.angle),along=p.arm*(slab?c-1:s);
    p.x=p.ox+p.dx*along;p.z=p.oz+p.dz*along;p.y=p.oy+p.arm*(slab?-s:c-1);
    const v=p.arm*p.speed;
    p.vx=p.dx*v*(slab?-s:c);p.vz=p.dz*v*(slab?-s:c);p.vy=-v*(slab?c:s);
    if(p.angle>=p.release)p.free=true;
   }else{
    p.angle+=p.speed*dt;p.x+=p.vx*dt;p.z+=p.vz*dt;
    p.vy-=G*dt;p.y+=p.vy*dt;
   }
   p.q.setFromAxisAngle(p.axis,p.angle);
   if(p.yaw)p.q.multiply(q.setFromAxisAngle(up,p.yaw));
   // A diagonal wall's corner sweeps below its pivot. Let it tip from a
   // grounded edge instead of fragmenting on the first frame.
   const base=p.y-extent(p);
   if(base<=p.floor+.004)p.floor=sample(p.x,p.z,p.floor+.025);
   if(!slab&&!p.free&&p.kind==='wall')p.y=Math.max(p.y,p.floor+extent(p));
   return p.angle>p.release+.18||p.age>1.1||
    ((slab||p.free||p.kind==='prop')&&base<=p.floor+.004);
  }
  function tickPiece(b,dt){
   b.x+=b.vx*dt;b.z+=b.vz*dt;b.vy-=G*dt;b.y+=b.vy*dt;
   spin.setFromAxisAngle(b.axis,b.speed*dt);b.q.premultiply(spin);
   if(b.bounces)b.q.slerp(q.setFromAxisAngle(up,b.angle),Math.min(1,dt*15));
   const radius=extent(b);
   if(b.y-radius>Math.max(0,b.floor)+.015&&b.age<4)return false;
   b.floor=sample(b.x,b.z,Math.max(0,b.floor)+.025);
   if(b.floor<0)return b.y+radius<b.floor||b.age>=4;
   if(b.y-radius>b.floor+.015&&b.age<4)return false;
   b.y=b.floor+radius;
   if(b.chunk){
    cloud(b,b.x,b.floor+.1,b.z,1.4+rand(b));
    scatter(b,pressure>80?3:5,true);return true;
   }
   if(b.vy<-.95&&b.bounces<2&&b.age<4){
    b.vy*=-.29;b.vx*=.54;b.vz*=.54;b.speed*=-.48;b.bounces++;return false;
   }
   if(b.vy>0&&b.age<4)return false;
   settle(b,b.floor);return true;
  }
  function update(dt){
   if(!ready||disposed||!Number.isFinite(dt)||dt<=0)return;
   checkSupports();
   const elapsed=Math.min(dt,.15),steps=Math.ceil(elapsed*60),delta=elapsed/steps;
   for(let j=0;j<steps;j++){
    pressure=bodies.length+pieces.length;
    for(let i=bodies.length-1;i>=0;i--){
     const b=bodies[i];b.age+=delta;
     if(tickBody(b,delta)){fracture(b);remove(bodies,i)}
    }
    for(let i=pieces.length-1;i>=0;i--){
     const b=pieces[i];b.age+=delta;
     if(tickPiece(b,delta))remove(pieces,i);
    }
   }
   draw(panels,bodies);draw(fragments,pieces);
   if(dirty){resize(rubble,settled.length);dirty=false}
   updateDust(elapsed);
  }
  function restore(x,y,z,w,d,seed){
   if(disposed)return;
   if(!ready)init();
   const b=take();b.x=x;b.y=y;b.z=z;b.w=w;b.h=.15;b.d=d;b.seed=seed*9173;
   b.type=kind==='ship'?'metal':'masonry';b.color.setHex(kind==='ship'?0x667889:0xab907d);
   scatter(b,6,false);spare.push(b);recheck=settled.length;
  }
  function stats(){return {panels:bodies.length,fragments:pieces.length,rubble:settled.length,dust:dust.length}}
  function dispose(){
   if(disposed)return;disposed=true;
   if(!ready)return;
   for(const mesh of [panels,fragments,rubble,clouds]){root.remove(mesh);mesh.dispose()}
   panels.geometry.dispose();fragments.geometry.dispose();clouds.geometry.dispose();
   stone.dispose();mist.uniforms.puff.value.dispose();mist.dispose();
   bodies.length=pieces.length=settled.length=dust.length=spare.length=0;
  }
  return {drop,update,dispose,stats,restore};
 }
 host.UTCollapseFX={create};
})(typeof window==='undefined'?globalThis:window);
