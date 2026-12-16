/* node tests/bike26.cjs — independently compare transformed tire vertices
   against horizontal triangles from the live Tirana render batches. */
'use strict';
const assert=require('node:assert/strict');
const {gameStore,storage,load}=require('./profile-fixture.cjs');
const g=gameStore(storage(),true),T=g.THREE;
load(g,['tirana-map','tirana-street','tirana-landmarks','tirana','bike']);
let tap;
const btn={attrs:{},querySelector:()=>({}),getAttribute(k){return this.attrs[k]},
 setAttribute(k,v){this.attrs[k]=v},addEventListener(e,fn){tap=fn},removeEventListener(){tap=null}};
g.addEventListener=g.removeEventListener=()=>{};
const point=new T.Vector3(),vec=()=>new T.Vector3(),down=new T.Vector3(0,-1,0);
const ray=new T.Ray(vec(),down),tire=new T.Color(0x22232a),pixel=new T.Color(),hit=vec();
const tested=new Set();
let count=0,min=Infinity,max=0;
function patch(mesh,range,center,planes){
 const geo=mesh.geometry;
 if(!geo?.index||mesh.material?.transparent||mesh.isInstancedMesh)return;
 const pos=geo.attributes.position,arr=geo.index.array;
 const block=new T.Box3(),a=vec(),b=vec(),c=vec();
 for(let i=0;i<arr.length;i+=3){
  a.fromBufferAttribute(pos,arr[i]).applyMatrix4(mesh.matrixWorld);
  if(a.y<-.02||a.y>.25)continue;
  b.fromBufferAttribute(pos,arr[i+1]).applyMatrix4(mesh.matrixWorld);
  c.fromBufferAttribute(pos,arr[i+2]).applyMatrix4(mesh.matrixWorld);
  if(a.y!==b.y||b.y!==c.y)continue;
  block.setFromPoints([a,b,c]);
  if(block.distanceToPoint(center)>range)continue;
  // No furniture. The only marks in the street batch are at 21 mm.
  if(mesh.name==='Arredo stradale'&&Math.abs(a.y-.021)>1e-6)continue;
  if(!geo.attributes.districtCell&&mesh.name!=='Arredo stradale'&&geo.type!=='RingGeometry')continue;
  planes.push({a:a.clone(),b:b.clone(),c:c.clone(),min:block.min.clone(),max:block.max.clone()});
 }
}
function inspect(model,planes,uneven=false){
 const nearest=[Infinity,Infinity];
 model.traverseVisible(mesh=>{
  if(mesh.name!=='Ruota'&&mesh.name!=='Bicicletta')return;
  const {color,position}=mesh.geometry.attributes;
  for(let i=0;i<position.count;i++){
   pixel.fromBufferAttribute(color,i);
   if(Math.abs(pixel.b-tire.b)>1e-6||Math.abs(pixel.r-tire.r)>1e-6)continue;
   point.fromBufferAttribute(position,i);
   const axle=mesh.name==='Ruota'?mesh.position.z:point.z;
   const band=mesh.name==='Ruota'?0:.338;
   if(mesh.name==='Bicicletta'&&Math.abs(Math.hypot(axle-(axle>0?.665:-.382),point.y-band)-.338)>.061)continue;
   point.applyMatrix4(mesh.matrixWorld);
   if(point.y>.29)continue;
   ray.origin.copy(point);ray.origin.y=1;
   let y=-Infinity;
   for(const t of planes){
    if(point.x<t.min.x||point.x>t.max.x||point.z<t.min.z||point.z>t.max.z||t.a.y<=y)continue;
    if(ray.intersectTriangle(t.a,t.b,t.c,false,hit))y=t.a.y;
   }
   assert(Number.isFinite(y),'missing floor');
   const gap=point.y-y;
   assert(gap>=-.00001,'tire sunk '+JSON.stringify({name:mesh.name,y,gap,p:point}));
   nearest[+(axle>0)]=Math.min(nearest[+(axle>0)],gap);
   count++;min=Math.min(gap,min);tested.add(Math.round(y*1000));
  }
 });
 if(!uneven){
  max=Math.max(max,...nearest);
  assert(Math.max(...nearest)<.018,'wheel hovering '+JSON.stringify(nearest));
 }
}
const data={roads:[[8,'Pista',[0,-14,0,14]]],buildings:[[8,'#ccbbaa','',[7,-4,13,-4,13,4,7,4]]],
 areas:[['park',[-14,-8,-14,8,-7,8,-7,-8]]]};
function run(quality,real){
 const scene=new T.Scene();delete g.document;
 const city=g.UTTirana.create(scene,{quality,data:real?undefined:data});
 g.document={getElementById:k=>k==='bikeBtn'?btn:null};
 const player={...city.spawn,hp:100,vy:0,heroId:'edo',vx:0,vz:0,speed:0};
 if(!real){
  city.blast({x:8,y:1,z:0},2);for(let n=0;n<70;n++)city.update(.05,[player]);
  assert.equal(city.stats().destroyed,1);
  let largest=0,line=0;
  city.nearGround(10,0,8,(x,z,w,d,a,h)=>{if(h>largest){largest=h;line=z}});
  assert(largest>.05);
  city.bikeSites.length=0;city.bikeSites.push({x:-10,z:line,y:0,id:0,yaw:Math.PI*.5});
  Object.assign(player,{x:-10,z:line+1.5,yaw:Math.PI*.5});
  // Stress a straight transect through the sidewalk and the tallest
  // debris, without taking detours for street furniture.
  city.canSpawnAt=()=>true;
  city.move=(p,dx,dz)=>({x:p.x+dx,y:0,z:p.z+dz});
 }
 const planes=[];
 scene.updateMatrixWorld(true);
 scene.getObjectByName('Tirana').traverseVisible(mesh=>patch(mesh,real?12:30,vec().copy(city.spawn),planes));
 const hero={root:new T.Group(),eyeHeight:1.7};
 const combat={motion:{rolling:false},bulletCam:{active:false},slashProgress:-1,reloadProgress:-1};
 const cycle=g.UTBike.create({scene,world:city,player,hero,combat,minimal:()=>quality==='minimal'});
 assert(cycle.snapshot().nearby);
 const bike=scene.getObjectByName('Biçikletë'),parked=scene.getObjectByName('Bicicletta');
 scene.updateMatrixWorld(true);inspect(parked,planes);
 const raw={x:0,y:0},dt=1/60,yaw=player.yaw;
 function step(speed,uneven){
  raw.y=+!!speed;
  cycle.input(raw,false);
  const q=cycle.advance(dt,speed*Math.sin(yaw),speed*Math.cos(yaw),yaw,raw);
  if(q)Object.assign(player,q);
  player.speed=speed;cycle.pose(dt,player,yaw);
  scene.getObjectByName('Biciclette').updateMatrixWorld(true);
  if(bike.visible)inspect(bike,planes,uneven);
 }
 tap();for(let i=0;i<130;i++)step(0);
 assert(cycle.snapshot().riding);
 for(let i=0;i<(real?64:476);i++)step(3,!real&&player.x>4.5);
 assert(real||player.x>13);
 tap();for(let i=0;i<80;i++)step(0,!real);
 assert(!cycle.snapshot().riding&&parked.visible);inspect(parked,planes,!real);
 cycle.dispose();city.dispose();
}
for(const quality of ['minimal','high']){run(quality,true);run(quality,false)}
assert(tested.has(8)&&tested.has(12)&&tested.has(21)&&tested.has(-13)&&Math.max(...tested)>50);
console.log('Tire samples',count,'lowest clearance',min,'maximum flat contact gap',max,'layers in mm',[...tested].sort((a,b)=>a-b));
