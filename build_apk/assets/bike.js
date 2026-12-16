/* Tirana city bikes. Parking uses one mesh per visible bicycle. Only the
   active one has separate wheels, cranks and level pedal platforms. */
(() => {
 'use strict';
 const T=window.THREE,PI=Math.PI,TAU=PI*2;
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const lerp=(a,b,t)=>a+(b-a)*t;
 const ease=(t,lo=0,hi=1)=>{const a=clamp((t-lo)/(hi-lo),0,1);return a*a*(3-2*a)};
 const angle=r=>Math.atan2(Math.sin(r),Math.cos(r));
 const V=(x,y,z)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion();
 const radius=.338,axleY=.312,axleZ=.109,arm=.158,rear=-.382,front=.665,grip=.276;
 const wheelZ=[rear,front];
 // Collision movement in Tirana deliberately stays on a flat Y plane. The
 // visible map is layered: slab, plazas, road shoulders, asphalt, paint and
 // the tops of individual fallen stones. Index just the horizontal surfaces
 // in the actual render batches, once, in 8 m cells. Weak keys let evicted
 // streets and their little surface indices go away together.
 function tireSupport(scene,world){
  const district=scene.getObjectByName('Tirana'),cells=new WeakMap(),patches=[];
  const baseHeight=district?-.013:0,clearance=.0035;
  const cell=x=>Math.floor(x/8),key=(i,j)=>(i+256)*512+j;
  function index(mesh,marks){
   const geo=mesh.geometry;
   if(cells.has(geo))return cells.get(geo);
   const p=geo.attributes.position.array,id=geo.index.array,grid=new Map();
   // Street markings are appended after street objects. Roads precede
   // building facades. Never traverse the car or facade triangles here.
   const step=marks?-3:3;
   for(let j=marks?id.length-3:0;j>=0&&j<id.length;j+=step){
    const a=3*id[j],b=3*id[j+1],c=3*id[j+2],h=p[a+1];
    if(marks&&Math.abs(h-.021)>.0001)break;
    if(h>.026||h!==p[b+1]||h!==p[c+1])break;
    if(h<-.012)continue;
    const ax=p[a],az=p[a+2],bx=p[b],bz=p[b+2],cx=p[c],cz=p[c+2];
    const l=cell(Math.min(ax,bx,cx)),r=cell(Math.max(ax,bx,cx));
    const u=cell(Math.min(az,bz,cz)),v=cell(Math.max(az,bz,cz));
    const tri={ax,az,bx,bz,cx,cz,h,seen:0};
    for(let i=l;i<=r;i++)for(let k=u;k<=v;k++){
     const n=key(i,k);let list=grid.get(n);
     if(!list)grid.set(n,list=[]);list.push(tri);
    }
   }
   cells.set(geo,grid);return grid;
  }
  let counter=0;
  function batch(mesh,x,z){
   const geom=mesh.geometry,marks=mesh.name==='Arredo stradale';
   if(!geom?.index||!marks&&!geom.attributes.districtCell)return;
   const box=geom.boundingSphere;
   if(box&&(x-box.center.x)**2+(z-box.center.z)**2>(box.radius+1.3)**2)return;
   const grid=index(mesh,marks);
   const u=cell(z-1.25),v=cell(z+1.25),r=cell(x+1.25);
   for(let i=cell(x-1.25);i<=r;i++)for(let j=u;j<=v;j++){
    const list=grid.get(key(i,j));if(!list)continue;
    for(const t of list)if(t.seen!==counter){t.seen=counter;patches.push(t)}
   }
  }
  function collect(x,z){
   patches.length=0;counter++;
   if(!district)return;
   for(const node of district.children){
    if(node.isMesh)batch(node,x,z);
    else if(node.name.startsWith('Tirana · '))for(const m of node.children)batch(m,x,z);
   }
  }
  function edge(x,z,a,b,c,d){
   const u=c-a,v=d-b,t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v||1),0,1);
   return (x-a-t*u)**2+(z-b-t*v)**2;
  }
  function distance(x,z,t){
   const {ax,az,bx,bz,cx,cz}=t;
   const a=(x-ax)*(bz-az)-(z-az)*(bx-ax),b=(x-bx)*(cz-bz)-(z-bz)*(cx-bx),
         c=(x-cx)*(az-cz)-(z-cz)*(ax-cx);
   if(a>=0&&b>=0&&c>=0||a<=0&&b<=0&&c<=0)return 0;
   return Math.min(edge(x,z,ax,az,bx,bz),edge(x,z,bx,bz,cx,cz),edge(x,z,cx,cz,ax,az));
  }
  // Sweep a tire over a patch edge rather than popping up only after its
  // axle crosses the seam. Use the curved lower envelope of a wheel.
  let height=0,cx=0,cz=0,cs=1,sn=0;
  function contact(h,d2){
   if(h>height&&d2<radius*radius)height=Math.max(height,h+Math.sqrt(radius*radius-d2)-radius);
  }
  function stone(x,z,w,d,a,h){
   if(h<=height)return;
   const c=Math.cos(a),s=Math.sin(a),dx=cx-x,dz=cz-z;
   const u=c*dx-s*dz,v=s*dx+c*dz;
   const du=Math.max(0,Math.abs(u)-w*.5),dv=Math.max(0,Math.abs(v)-d*.5);
   // Ignore rubble beside the tire. The conservative 8 cm half width
   // includes the full tire, cornering lean and longitudinal pitch.
   if(Math.abs(cs*dx-sn*dz)>Math.abs(cs*c+sn*s)*w*.5+Math.abs(cs*s-sn*c)*d*.5+.08)return;
   contact(h,du*du+dv*dv);
  }
  function wheel(x,z,low){
   height=low;cx=x;cz=z;
   for(let i=0;i<patches.length;i++){
    const t=patches[i];if(t.h>height)contact(t.h,distance(x,z,t));
   }
   if(district&&world.radius&&Math.hypot(x,z)>world.radius-1.36)contact(.024,(Math.max(0,world.radius-1-Math.hypot(x,z)))**2);
   world.nearGround?.(x,z,radius,stone);
   return height;
  }
  function align(m,x,y,z,yaw,bank=0){
   collect(x,z);cs=Math.cos(yaw);sn=Math.sin(yaw);
   const low=district?baseHeight:y,hub=radius*Math.cos(bank),across=-radius*Math.sin(bank);
   const u=x+cs*across,v=z-sn*across;
   let rise=0,run=1,backY,frontY;
   // Pitch the rigid frame about both wheel contacts. Rotation about X
   // moves the projected axle, so re-sample at its actual new position.
   for(let j=0;j<5;j++){
    const a=rear*run+hub*rise,b=front*run+hub*rise;
    backY=wheel(u+sn*a,v+cs*a,low);
    frontY=wheel(u+sn*b,v+cs*b,low);
    const next=clamp((backY-frontY)/(front-rear),-.35,.35);
    if(Math.abs(next-rise)<.00015||j===4)break;
    rise=next;run=Math.sqrt(1-rise*rise);
   }
   const dy=Math.max(backY+rear*rise,frontY+front*rise)+radius-hub*run+clearance;
   m.position.set(x,dy,z);
   m.rotation.set(Math.asin(rise),yaw,bank,'YXZ');
  }
  return align;
 }
 function buildBike(scale,lite){
  const silver=0x9ca9ad,rubber=0x22232a,steel=0x48515a,red=0xe52e40,shade=0x982139;
  const reflector=0xffb03a,ivory=0xfff5dc,seat=.838*scale,bar=1.054*scale;
  const geom=[],material=new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.51});
  const sides=lite?5:7,circle=lite?28:40;
  const p=[],n=[],c=[],i=[],color=new T.Color(),up=V(0,1,0),d=V(),a=V(),b=V();
  function append(g,col,offset=[0,0,0]){
   const base=p.length/3,att=g.attributes;
   if(col!=null)color.setHex(col);
   for(let j=0;j<att.position.count;j++){
    a.fromBufferAttribute(att.position,j);b.fromBufferAttribute(att.normal,j);
    p.push(a.x+offset[0],a.y+offset[1],a.z+offset[2]);n.push(b.x,b.y,b.z);
    if(col!=null)c.push(color.r,color.g,color.b);
    else {b.fromBufferAttribute(att.color,j);c.push(b.x,b.y,b.z)}
   }
   for(let j=0;j<g.index.count;j++)i.push(base+g.index.getX(j));
   if(col!=null)g.dispose();
  }
  function finish(){
   const g=new T.BufferGeometry();
   for(const [name,arr] of [['normal',n],['position',p],['color',c]])g.setAttribute(name,new T.Float32BufferAttribute(arr,3));
   g.setIndex(i.slice());g.computeBoundingSphere();p.length=n.length=c.length=i.length=0;geom.push(g);return g;
  }
  function rod(x,y,r,col=steel,r2=r,s=sides){
   const f=V(...x),t=V(...y),len=d.subVectors(t,f).length(),mid=f.lerp(t,.5);
   const cylinder=new T.CylinderGeometry(r2,r,len,s,1,true);
   cylinder.applyQuaternion(Q().setFromUnitVectors(up,d.normalize()));
   append(cylinder,col,mid.toArray());
  }
  function oval(pos,sizes,col=steel){
   append(new T.SphereGeometry(1,lite?7:10,lite?4:6).scale(...sizes),col,pos);
  }
  function ring(rad,width,col,offset=[0,0,0],seg=circle){
   append(new T.TorusGeometry(rad,width,lite?5:7,seg).rotateY(PI/2),col,offset);
  }
  function curve(path,width,col,n=10){
   append(new T.TubeGeometry(new T.CatmullRomCurve3(path.map(q=>V(...q))),lite?Math.max(3,Math.floor(n*.64)):n,width,sides),col);
  }
  // Tires, bright rim, hub, offset crossed spokes and spoke reflector.
  ring(radius-.028,.028,rubber);ring(.299,.008,silver);
  rod([-.053,0,0],[.053,0,0],.024,silver);
  const count=lite?10:20;
  for(let k=0;k<count;k++){
   const t=k*TAU/count;
   rod([k%2?.027:-.027,.013*Math.sin(t+.62),.013*Math.cos(t+.62)],
    [0,.302*Math.sin(t),.302*Math.cos(t)],lite?.0034:.0025,silver,lite?.0029:.002,3);
  }
  oval([0,0,.236],[.009,.041,.013],reflector);
  const wheel=finish();
  // Low curved step-through frame, double rear stays and curved steel fork.
  const cran=[0,axleY,axleZ],head=[0,.751,.482];
  curve([cran,[0,.36,.288],[0,.44,.376],[0,.656,.523],head],.036,red);
  curve([[0,.471,.065],[0,.449,.231],[0,.538,.356],[0,.702,.499]],.017,red);
  rod(cran,[0,seat-.147,-.028],.031,shade,.027);
  rod([0,seat-.157,-.025],[0,seat,-.071],.018,silver,.015);
  rod([0,.66,.517],[0,.833,.455],.036,red);
  rod([0,.695,.505],[0,.721,.495],.037,ivory);
  rod([0,.824,.457],[0,bar,.418],.015,steel);
  const saddle=[0,seat-.022,-.072];
  oval(saddle,[.097,.033,.125],rubber);oval([0,seat-.024,.018],[.044,.023,.091],rubber);
  for(const s of [-1,1]){
   const rearHub=[s*.049,radius,rear];
   rod([s*.023,axleY,axleZ],rearHub,.014,red,.01);
   rod([s*.021,seat-.165,-.025],rearHub,.012,red,.008);
   curve([[s*.04,radius,front],[s*.049,.447,.586],[s*.039,.596,.526],[s*.013,.676,.515]],.016,red,6);
   curve([[0,bar,.418],[s*.139,bar,.413],[s*.213,bar+.021,.396],[s*.31,bar+.023,.371]],.012,silver,6);
   rod([s*.214,bar+.021,.396],[s*.321,bar+.023,.367],.018,rubber);
   oval([s*.321,bar+.023,.367],[.009,.018,.018],steel);
   if(!lite){
    rod([s*.199,bar+.016,.4],[s*.26,bar-.02,.439],.006,silver,.004);
    curve([[s*.207,bar+.013,.41],[s*.12,bar-.066,.601],[0,.819,.611],[0,.655,.55]],.0033,rubber,7);
    rod(rearHub,[s*.059,.705,-.48],.006,steel);
    rod([s*.057,.705,-.534],[s*.057,.705,-.196],.009,steel);
   }
  }
  if(!lite){
   oval([.171,bar+.037,.417],[.024,.019,.023],silver);
   for(const z of [-.532,-.46,-.30,-.198])rod([-.057,.705,z],[.057,.705,z],.007,steel);
   for(const z of wheelZ){
    const path=[];
    for(let j=0;j<=9;j++){
     const t=-1.24+j*.208+(z===front?.19:0);
     path.push([0,radius+.354*Math.cos(t),z+.354*Math.sin(t)]);
    }
    curve(path,.016,steel,16);
   }
  }
  for(const y of [-1,1])rod([-.062,axleY+y*.083,axleZ],[-.062,radius+y*.033,rear],.005,steel);
  if(lite){
   rod([0,radius,rear],[0,.696,-.518],.009,steel);
   rod([0,.692,-.517],[0,seat-.115,-.04],.009,steel);
  }
  oval([0,.703,-.531],[.036,.016,.018],red);
  oval([0,.783,.535],[.038,.036,.048],rubber);
  oval([0,.784,.57],[.032,.03,.021],ivory);
  const frame=finish();
  // Cranks rotate with travel. The pedal platforms remain parallel to the street.
  ring(.08,.011,steel,[-.061,0,0],16);
  for(const s of [-1,1]){
   rod([s*.068,0,0],[s*.073,s*arm,0],.013,silver,.009);
   rod([s*.067,s*arm,0],[s*.114,s*arm,0],.008,steel);
  }
  const cranks=finish();
  oval([0,0,0],[.059,.014,.047],rubber);oval([0,0,-.041],[.03,.006,.004],reflector);
  const pedal=finish();
  append(frame,null);for(const z of wheelZ)append(wheel,null,[0,radius,z]);
  append(cranks,null,cran);
  for(const s of [-1,1])append(pedal,null,[s*.118,axleY+s*arm,axleZ]);
  rod([0,.31,-.144],[.208,.009,-.204],.009,steel);
  const parked=finish();
  const group=new T.Group();group.name='Biçikletë';
  function part(geometry,x,y,z,name){
   const mesh=new T.Mesh(geometry,material);mesh.name=name;mesh.position.set(x,y,z);
   mesh.castShadow=!lite;mesh.receiveShadow=!lite;group.add(mesh);return mesh;
  }
  part(frame,0,0,0,'Telaio');
  const wheels=wheelZ.map(z=>part(wheel,0,radius,z,'Ruota'));
  const crank=part(cranks,0,axleY,axleZ,'Pedivelle');
  const pedals=[1,-1].map(s=>part(pedal,.118*s,0,0,'Pedale'));
  return {group,seat,bar,park:()=>new T.Mesh(parked,material),
   render(roll,phase,tilt){
    for(const m of wheels)m.rotation.x=roll;
    group.rotation.z=tilt;crank.rotation.x=phase;
    for(const [j,m] of pedals.entries()){
     const sign=j===0?1:-1;
     m.position.y=axleY+arm*sign*Math.cos(phase);
     m.position.z=axleZ+arm*sign*Math.sin(phase);
    }
   },
   dispose(){for(const g of geom)g.dispose();material.dispose()}
  };
 }
 // Resolve each chain in its parent's coordinates. The original bind lengths,
 // blend bones and character proportions remain in force in every pose.
 function rider(hero,scale,model){
  const bones=Object.create(null),blends=[];
  hero.root.traverse(n=>{if(n.isBone)bones[n.name]=n});
  for(const name in bones)if(name.startsWith('blend-'))blends.push([bones[name],bones[name.slice(6)]]);
  const {hips,spine,neck,head}=bones,cape=hero.root.getObjectByName('Mantello dei Castriota');
  if(!hips||!spine||!neck||!head)return ()=>{};
  const chain=(u,l,e,s)=>{
   const top=bones[u+s],mid=bones[l+s],end=bones[e+s];
   return {top,mid,end,u:mid.position.clone().normalize(),l:end.position.clone().normalize(),
    a:mid.position.length(),b:end.position.length()};
  };
  const limbs=['L','R'].map((s,k)=>({side:k?-1:1,leg:chain('thigh','shin','foot',s),arm:chain('arm','fore','hand',s)}));
  const target=V(),pole=V(),dir=V(),knee=V(),lower=V(),inverse=Q(),orient=Q(),base=Q(),start=Q(),finish=Q(),identity=Q();
  const axis=V(1,0,0),twist=V(0,1,0);
  function solve({top,mid,end,u,l,a,b},parent,weight){
   inverse.copy(parent.quaternion).invert();
   if(parent===spine){
    base.copy(hips.quaternion).invert();
    target.sub(hips.position).applyQuaternion(base);
    pole.applyQuaternion(base);orient.premultiply(base);
   }
   target.sub(parent.position).applyQuaternion(inverse).sub(top.position);
   pole.applyQuaternion(inverse);orient.premultiply(inverse);
   const length=clamp(target.length(),Math.abs(a-b)+.0001,a+b-.0001);
   dir.copy(target).normalize();
   pole.addScaledVector(dir,-pole.dot(dir)).normalize();
   const along=(a*a-b*b+length*length)/(2*length);
   knee.copy(dir).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
   start.setFromUnitVectors(u,lower.copy(knee).normalize());
   inverse.copy(start).invert();
   lower.copy(dir).multiplyScalar(length).sub(knee).normalize().applyQuaternion(inverse);
   finish.setFromUnitVectors(l,lower);
   top.quaternion.slerp(start,weight);mid.quaternion.slerp(finish,weight);
   end.quaternion.slerp(start.copy(finish).invert().multiply(inverse).multiply(orient),weight);
  }
  return (pose,yaw,progress,side,phase,tilt,hold,effort,rest,offset)=>{
   if(cape){
    // A small pivot at the shoulders clears the luggage rack at low speed.
    // The existing cloth simulation supplies the wind when moving.
    const delta=ease(progress)*(.105+.19*(1-effort));
    cape.rotation.x=delta;
    cape.position.y=.445*(1-Math.cos(delta))-.145*Math.sin(delta);
    cape.position.z=-.145*(1-Math.cos(delta))-.445*Math.sin(delta);
   }
   if(progress<=0)return;
   const weight=ease(progress,0,.19),transfer=ease(progress,.18,.78);
   const lateral=side*offset*(1-transfer);
   const swing=Math.sin(phase),lift=Math.sin(PI*ease(progress,.12,.9));
   const bank=tilt*weight;
   const pedalSway=.008*swing*effort;
   const seatY=model.seat+.103*scale+.057*lift+.006*Math.cos(2*phase)*effort;
   const seatX=-bank*seatY+pedalSway;
   hips.position.set(lerp(hips.position.x,seatX,weight),lerp(hips.position.y,seatY,weight),lerp(hips.position.z,-.069,weight));
   hips.rotation.set(.02+weight*.048,lerp(hips.rotation.y,.038*effort*swing,weight),bank-.035*effort*swing+.07*side*lift);
   for(const limb of limbs){
    const s=limb.side,outer=s===side;
    // The leg nearest the frame rises across the low top tube while the
    // other shoe bears the rider. Only then does that foot take its pedal.
    const place=outer?ease(progress,.62,1):ease(progress,.075,.75);
    const cross=outer?ease(progress,.64,.98):ease(progress,.245,.62);
    const arc=Math.sin(PI*place);
    const px=s*.118,py=axleY+s*arm*Math.cos(phase),pz=axleZ+s*arm*Math.sin(phase);
    const ankleY=lerp(scale*.081,py+.012+.081*scale,place)+arc*(outer?.088:.492);
    const x=lerp(side*offset+s*.102,px,cross)-lateral-bank*ankleY;
    target.set(x,ankleY,lerp(-.012,pz-.083,place)+(outer?.04:.142)*arc);
    if(rest&&outer){
     // Balance on a planted shoe when the bicycle waits at a standstill.
     target.lerp(lower.set(s*.242,scale*.081,.004),rest);
    }
    pole.set(s*(.226+.07*arc),.18,1);
    orient.setFromAxisAngle(axis,((outer?.08:.19)*arc+.083*swing*s*place)*(outer?1-rest:1));
    const diff=angle(pose.yaw-hero.root.rotation.y);
    if(Math.abs(diff)>.0001){
     base.setFromAxisAngle(twist,diff);
     target.applyQuaternion(base);pole.applyQuaternion(base);orient.premultiply(base);
    }
    solve(limb.leg,hips,weight);
   }
   // While attacking the normal upper-body animation takes over. The legs
   // continue to follow the same pedals beneath it.
   if(hold>0){
    const w=weight*hold,lean=.33+.036*effort+.15*lift;
    const turn=clamp(angle(yaw-pose.yaw),-1.08,1.08);
    spine.rotation.set(lerp(spine.rotation.x,lean,w),lerp(spine.rotation.y,.058*turn,w),lerp(spine.rotation.z,-.28*bank,w),'YXZ');
    neck.rotation.set(lerp(neck.rotation.x,-lean*.48,w),lerp(neck.rotation.y,.29*turn,w),0,'YXZ');
    head.rotation.set(lerp(head.rotation.x,-lean*.57,w),lerp(head.rotation.y,.58*turn,w),0,'YXZ');
    for(const limb of limbs){
     const s=limb.side;
     target.set(s*grip-lateral-bank*model.bar,model.bar+.058,.333);
     pole.set(s*.65,-.67,-.23);orient.setFromAxisAngle(axis,-.93);
     solve(limb.arm,spine,w);
    }
    if(w>.15){
     for(const parent of [spine,hips.parent])for(const mesh of parent.children)
      if(mesh.userData.weapon)mesh.visible=false;
    }
   }
   // Transport the seated skeleton with the sprung frame. The player's
   // collision capsule and camera stay stable at simulation ground height.
   const rideWeight=ease(progress,0,.54);
   hips.position.applyAxisAngle(axis,model.group.rotation.x*rideWeight);
   hips.quaternion.premultiply(base.setFromAxisAngle(axis,model.group.rotation.x*rideWeight));
   hips.position.y+=(model.group.position.y-pose.y)*rideWeight;
   for(const pair of blends)pair[0].quaternion.copy(identity).slerp(pair[1].quaternion,.5);
  };
 }
 function create({scene,world,player,hero,combat,playing=()=>true,minimal=()=>false}){
  const scale=clamp(hero.eyeHeight/1.704,.90,1.10);
  const model=buildBike(scale,minimal());let setPose=rider(hero,scale,model);
  const root=new T.Group();root.name='Biciclette';root.add(model.group);
  const align=tireSupport(scene,world);
  // Put the darkest point under each tire. Keep all contact shadows in
  // a single draw and lift them only a millimetre above the surface.
  const shadowGeo=new T.BufferGeometry(),shadowXYZ=new Float32Array(21*13*3),shade=[],faces=[];
  for(let n=0;n<21;n++){
   const k=n*13;shade.push(.02,.022,.035,n%3?.64:.29);
   for(let i=0;i<12;i++){
    shade.push(.02,.022,.035,0);faces.push(k,k+1+i,k+1+(i+1)%12)
   }
  }
  shadowGeo.setAttribute('position',new T.BufferAttribute(shadowXYZ,3).setUsage(T.DynamicDrawUsage));
  shadowGeo.setAttribute('color',new T.Float32BufferAttribute(shade,4));shadowGeo.setIndex(faces);
  const shadowMat=new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,vertexColors:true,
   polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const shadeMesh=new T.Mesh(shadowGeo,shadowMat);shadeMesh.frustumCulled=false;root.add(shadeMesh);
  const contact=V(),cosines=[],sines=[];
  for(let i=0;i<12;i++){cosines.push(Math.cos(i*TAU/12));sines.push(Math.sin(i*TAU/12))}
  function groundShadows(){
   let n=0;
   function add(m){
    if(!m.visible)return;
    const c=Math.cos(m.rotation.y),s=Math.sin(m.rotation.y);
    for(let j=0;j<3;j++){
     const along=j?wheelZ[j-1]:.14;
     contact.set(0,radius,along).applyQuaternion(m.quaternion).add(m.position);
     const x=contact.x+(j?0:.035),y=contact.y-radius-.002,z=contact.z+(j?0:.03);
     const start=39*n++;
     shadowXYZ[start]=x;shadowXYZ[start+1]=y;shadowXYZ[start+2]=z;
     for(let i=0;i<12;i++){
      const w=(j?.092:.284)*sines[i],l=(j?.177:1.04)*cosines[i],k=start+3*i+3;
      shadowXYZ[k]=x+w*c+l*s;shadowXYZ[k+1]=y;shadowXYZ[k+2]=z+l*c-w*s;
     }
    }
   }
   for(const parked of pool)add(parked);
   add(model.group);shadowGeo.setDrawRange(0,n*36);shadowGeo.attributes.position.needsUpdate=true;
  }
  model.group.visible=false;model.group.rotation.order='YXZ';
  scene.add(root);
  const pool=Array.from({length:6},()=>{
   const m=model.park();m.name='Bicicletta';m.visible=false;root.add(m);return m;
  });
  const hud=document.getElementById('hud'),button=document.getElementById('bikeBtn');
  const label=button?.querySelector('span'),sideDistance=.322,empty={x:0,y:0,joystickEdge:false};
  const moved=new Map(),nearby=[],probe=V(),dest=V(),position={x:0,y:0,z:0,yaw:0};
  let state='foot',bike=null,candidate=null,pressed=false,side=1,clock=0,duration=0,progress=0,refreshIn=0;
  let waiting=0,rest=0,offset=sideDistance;
  let startX=0,startZ=0,startYaw=0,heading=0,tilt=0,spin=0,phase=0,aimTime=0,hold=1,camera=0,notice=0;
  const seated=()=>state!=='foot'&&state!=='approach';
  const busy=()=>state!=='foot'&&state!=='ride';
  const id=p=>p.id??(p.x+'#'+p.z);
  const valid=(p,r)=>!world.canSpawnAt||world.canSpawnAt(p,r);
  function fits(p,yaw){
   if(!valid(p,.35))return false;
   for(const z of wheelZ){
    probe.set(p.x+z*Math.sin(yaw),p.y,p.z+z*Math.cos(yaw));
    if(!valid(probe,.333))return false;
   }
   return true;
  }
  function controls(){
   if(!button)return;
   const hide=state==='foot'&&!candidate,canRide=state==='foot'||state==='approach'||state==='mount';
   const title=notice>0?'Fai spazio':canRide?'Sali':'Scendi';
   if(hide!==button.hidden)button.hidden=hide;
   if(label&&label.textContent!==title)label.textContent=title;
   const name=canRide?'Sali in bici':'Scendi dalla bici';
   if(button.getAttribute('aria-label')!==name)button.setAttribute('aria-label',name);
   if(button.disabled!==busy())button.disabled=busy();
   hud?.classList.toggle('bikeRiding',state==='ride');
   hud?.classList.toggle('bikeBusy',busy());
  }
  function scan(){
   const limit=minimal()?2:pool.length,range=minimal()?27:49;
   nearby.length=0;candidate=null;
   const add=p=>{
    const d=(p.x-player.x)**2+(p.z-player.z)**2;
    if(d>range*range||!Number.isFinite(d)||!fits(p,p.yaw||0))return;
    if(bike&&id(p)===id(bike))return;
    const index=nearby.findIndex(e=>e.d>d);
    if(index>=0)nearby.splice(index,0,{p,d});
    else if(nearby.length<limit)nearby.push({p,d});
    if(nearby.length>limit)nearby.pop();
   };
   for(const p of world.bikeSites||[])if(!moved.has(id(p)))add(p);
   for(const p of moved.values())add(p);
   for(let j=0;j<pool.length;j++){
    const m=pool[j],pair=nearby[j];
    m.visible=!!pair;
    if(m.visible){
     const p=pair.p;align(m,p.x,p.y||0,p.z,p.yaw||0);
     if(!bike&&j===0&&pair.d<2.35*2.35&&Math.abs(player.y-(p.y||0))<.32)candidate=p;
    }
   }
   refreshIn=.14;controls();groundShadows();
  }
  function poseAt(x,y,z,yaw){
   position.x=x;position.y=y;position.z=z;position.yaw=angle(yaw);return position;
  }
  function chooseSide(p,preferred,mounting){
   // Try the usual side, then the opposite one. In a narrow dead end the
   // player can still stand over the frame and walk the bicycle clear.
   for(const distance of mounting?[sideDistance]:[sideDistance,.19,.06,0])for(const s of [preferred,-preferred]){
    const x=p.x+s*distance*Math.cos(p.yaw),z=p.z-s*distance*Math.sin(p.yaw);
    dest.set(x,p.y,z);
    if(!valid(dest,.29))continue;
    const a=world.move(player,x-player.x,z-player.z,.28,true);
    if(Math.hypot(a.x-x,a.z-z)>.002)continue;
    if(mounting){
     const b=world.move(dest,p.x-x,p.z-z,.28,true);
     if(Math.hypot(b.x-p.x,b.z-p.z)>.002)continue;
    }
    offset=distance;return s;
   }
   return 0;
  }
  function tap(){
   if(!playing()||busy()||player.hp<=0||combat.bulletCam.active||combat.motion.rolling||
      combat.slashProgress>=0||document.getElementById('weaponPanel')?.hidden===false)return;
   pressed=true;
  }
  function key(e){
   if(e.code==='KeyE'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey)tap();
  }
  button?.addEventListener('click',tap);
  window.addEventListener('keydown',key);
  function input(raw,cinematic){
   if(pressed&&!cinematic&&!combat.motion.rolling){
    if(state==='foot'&&!raw.roll&&!player.vy){
     scan();
     if(candidate){
      const p={id:id(candidate),x:candidate.x,y:candidate.y||0,z:candidate.z,yaw:candidate.yaw||0};
      const sign=(player.x-p.x)*Math.cos(p.yaw)-(player.z-p.z)*Math.sin(p.yaw)>=0?1:-1;
      side=chooseSide(p,sign,true);
      if(side){
       bike=p;state='approach';startX=player.x;startZ=player.z;startYaw=player.yaw;
       clock=progress=spin=phase=tilt=aimTime=notice=waiting=rest=0;heading=bike.yaw;hold=1;
       duration=clamp(Math.hypot(dest.x-startX,dest.z-startZ)/3.2,.26,.88);
       scan();
      }else notice=.9;
     }
    }else if(state==='ride'){
     state='brake';controls();
    }
   }
   pressed=false;
   if(state!=='foot')raw.roll=false;
   return busy()?empty:raw;
  }
  function park(){
   if(bike)moved.set(bike.id,bike);
   setPose(player,0,0,side,0,0,0,0,0,offset);
   bike=null;player.bikeMounted=false;state='foot';hold=1;progress=0;
   model.group.visible=false;scan();
  }
  function advance(dt,vx,vz,yaw,raw){
   camera=lerp(camera,bike?1:0,1-Math.exp(-dt*5));
   if(notice>0){notice-=dt;if(notice<=0)controls()}
   aimTime=Math.max(0,aimTime-dt);
   if((refreshIn-=dt)<=0)scan();
   if(!bike)return null;
   clock+=dt;
   if(state==='approach'){
    const u=ease(clock/duration);
    const x=lerp(startX,dest.x,u),z=lerp(startZ,dest.z,u),turn=startYaw+u*angle(heading-startYaw);
    const walk=world.move(player,x-player.x,z-player.z,.28,true);
    if(Math.hypot(walk.x-x,walk.z-z)>.002){park();return poseAt(walk.x,walk.y,walk.z,turn)}
    if(clock>=duration){state='mount';clock=0}
    return poseAt(walk.x,walk.y,walk.z,turn);
   }
   if(state==='mount'||state==='dismount'){
    const taking=state==='mount';
    progress=taking?Math.min(clock/1.04,1):Math.max(1-clock/.89,0);
    const shift=side*offset*(1-ease(progress,.18,.78));
    rest=Math.max(0,rest-dt*4);
    const x=bike.x+Math.cos(heading)*shift,z=bike.z-Math.sin(heading)*shift;
    const w=world.move(player,x-player.x,z-player.z,.28,true);
    if(Math.hypot(w.x-x,w.z-z)>.002){park();return poseAt(w.x,w.y,w.z,heading)}
    if(taking&&progress===1){state='ride';player.bikeMounted=true;controls()}
    else if(!taking&&progress===0)park();
    return poseAt(w.x,w.y,w.z,heading);
   }
   // Steer toward the stick. The two tire probes also constrain turning in
   // tight alleys. A blocked wheel stops the frame before it clips a facade.
   const drive=state==='ride'&&Math.hypot(raw.x,raw.y)>.06;
   const goal=drive?yaw-Math.atan2(raw.x,raw.y):heading;
   const turn=clamp(angle(goal-heading),-dt*4.8,dt*4.8);
   const next=angle(heading+turn),old=heading;
   if(fits(player,next))heading=next;
   const x=Math.sin(heading),z=Math.cos(heading),travel=dt*Math.max(0,x*vx+z*vz);
   const to=world.move(player,travel*x,travel*z,.35,true);
   const free=fits(to,heading),result=free?to:player;
   const dist=Math.hypot(result.x-player.x,result.z-player.z);
   waiting=dist/dt<.08&&!drive?waiting+dt:0;
   rest=clamp(rest+dt*(waiting>.28?3.9:-5),0,1);
   const lean=-.034*angle(heading-old)/dt*Math.min(1,dist/(dt*4));
   tilt=lerp(tilt,lean-.032*side*rest,1-Math.exp(-dt*8));
   spin=(spin+dist/radius)%TAU;phase=(phase+dist/1.018)%TAU;
   bike.x=result.x;bike.z=result.z;bike.y=result.y;bike.yaw=heading;
   if(state==='brake'&&dist/dt<.12){
    side=chooseSide(bike,side,false);
    if(!side){side=1;state='ride';notice=.95}
    else {clock=0;state='dismount';aimTime=0;player.bikeMounted=false}
    controls();
   }
   return poseAt(result.x,result.y,result.z,heading);
  }
  function pose(dt,p,yaw){
   if(!bike)return;
   const m=model.group;
   m.visible=true;
   const loc=state==='ride'||state==='brake'?p:bike;
   align(m,loc.x,loc.y,loc.z,loc.yaw,tilt);
   model.render(spin,phase,tilt);groundShadows();
   if(!seated())return;
   const fighting=state==='ride'&&(aimTime>0||combat.slashProgress>=0||combat.reloadProgress>=0||combat.bulletCam.active);
   hold=fighting?0:Math.min(1,hold+dt*6.6);
   setPose(p,yaw,progress,side,phase,tilt,ease(hold),clamp(player.speed/4,0,1),ease(rest),offset);
  }
  function dispose(){
   button?.removeEventListener('click',tap);
   window.removeEventListener('keydown',key);
   if(button){button.hidden=true;button.disabled=false}
   hud?.classList.remove('bikeBusy','bikeRiding');
   setPose(player,0,0,side,0,0,0,0,0,offset);
   shadowGeo.dispose();shadowMat.dispose();scene.remove(root);root.clear();model.dispose();moved.clear();delete player.bikeMounted;
  }
  scan();
  return {input,advance,pose,dispose,
   rebind(next){hero=next;setPose=rider(next,scale,model)},
   attack(){aimTime=.86;hold=0},
   cancelTap(){pressed=false},
   get seated(){return seated()},
   get busy(){return busy()},
   get handsOnBars(){return seated()&&hold>.15},
   get camera(){return camera},
   snapshot:()=>({state,progress,nearby:candidate?{x:candidate.x,z:candidate.z}:null,
    riding:!!player.bikeMounted,spin,phase,heading,parked:nearby.length})};
 }
 window.UTBike=Object.freeze({create});
})();
