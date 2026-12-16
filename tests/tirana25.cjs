/* node tests/tirana25.cjs. Three.js geometry & simulation checks; no device
 * frame-rate claims. Damage and path assertions use a synthetic street. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window=global;global.self=global;
const assets=path.resolve(__dirname,'../build_apk/assets');
const T=global.THREE=require(path.join(assets,'three.js'));
for(const module of ['tirana-map','tirana-street','tirana-landmarks','tirana']){
 const f=path.join(assets,module+'.js');
 if(module!=='tirana-landmarks'||fs.existsSync(f))require(f);
}
function meshes(scene){
 let triangles=0,count=0;
 scene.updateMatrixWorld(true);
 scene.traverseVisible(o=>{
  if(!o.geometry)return;
  count++;
  const geo=o.geometry;
  assert(o.matrixWorld.elements.every(Number.isFinite));
  assert(geo.attributes.position.count>0);
  for(const a of Object.values(geo.attributes)){
   const values=a.array;
   for(let i=0;i<values.length;i++)if(!Number.isFinite(values[i]))assert.fail('Invalid geometry '+o.name+' '+i);
  }
  if(geo.index)for(const i of geo.index.array)if(i>=geo.attributes.position.count)assert.fail('Invalid index');
  triangles+=(geo.index?.count||geo.attributes.position.count)/3;
 });
 return {triangles,count};
}
const scene=new T.Scene(),v=(x,z,y=0)=>({x,y,z});
const synthetic={
 roads:[[2.8,'Pista',[0,0,9,0]]],
 buildings:[[9,'#eeddbb','',[6,-4,12,-4,12,4,6,4]],[18,'','',[-30,-17,-22,-9,-30,-1,-38,-9]]],
 areas:[['park',[2,-2,2,2,4,2,4,-2]]]
};
const events=[];
const city=UTTirana.create(scene,{quality:'medium',data:synthetic,onCollapse:e=>events.push(e)});
assert(city.canSpawnAt(v(0,0)));assert(!city.canSpawnAt(v(9,0)));
assert.equal(city.streetName(v(0,0)),'Pista');
assert(!city.canSpawnAt(v(-30,-9)));assert(city.canSpawnAt(v(-23,-2)));
assert.equal(city.move(v(0,0),25,0,.32).x<=5.69,true);
const a=v(0,0,1.3),b=v(17,0,1.3),d=v(1,0);
assert(!city.clearLine(a,b));
const hit=city.probe(a,d,20);
assert.equal(hit.distance,6);assert.equal(hit.normal.x,-1);
assert.equal(city.bloodDistance(a,d,20),6);
assert.equal(city.wavePath(a,b),6/17);
const normal={};
assert(Math.abs(city.cameraCast(a,b,.2,normal)-5.8/17)<.001);assert.equal(normal.x,-1);
const path1=city.route(v(0,0),v(16,0),.35);
assert(path1.length>1);
let walker=v(0,0);
for(const node of path1){
 walker=city.move(walker,node.x-walker.x,node.z-walker.z,.32);
 assert(Math.hypot(walker.x-node.x,walker.z-node.z)<.01,'path crosses footprint');
}
assert(city.shoot(hit,'pistol').count>0);const hp=hit.solid.hp;
city.update(.1,[v(640,20)]);city.update(.1,[a]);
assert.equal(city.probe(a,d,20).solid.hp,hp);
city.blast(hit.point,2);
assert.equal(city.stats().falling,1);
city.setQuality('minimal');
city.update(.4,[a]);meshes(scene);
for(let i=0;i<45;i++)city.update(.1,[a]);
assert.deepEqual(events.map(e=>e.phase),['detach','fracture','impact']);
assert.equal(city.stats().destroyed,1);
city.update(.05,[v(860,310)]);city.update(.05,[v(0,0)]);
assert(city.clearLine(a,b));assert(city.canSpawnAt(v(9,0)));
assert.equal(city.route(a,b).length,1);assert.equal(city.floorIndexAt(30),0);
const pad=city.probe(v(8,0,8),v(0,0,-1),10);
assert.equal(pad.kind,'slab');city.blast(pad.point,1);
assert.equal(city.support(8,0,50),0);assert.equal(city.stats().destroyed,1);
for(const angle of [0,.45,1.3,1.6,2.4,3.8,4.7,5.7]){
 const x=Math.sin(angle),z=Math.cos(angle);
 const edge=city.move(v(x*1496,z*1496),x*6,z*6,.3);
 assert(Math.hypot(edge.x,edge.z)<=1499.7);
}
city.dispose();assert.equal(scene.children.length,0);
const real=UTTirana.create(scene,{quality:'minimal'});
assert(real.stats().buildings>5000);assert(real.stats().segments>10000);
assert(real.stats().visibleTiles<=32);assert(real.canSpawnAt(real.spawn));
const first=real.bikeSites[0];
assert(Math.hypot(real.spawn.x-first.x,real.spawn.z-first.z)<1.8);
assert(real.canSpawnAt(first,.78));
assert(real.spawns.filter(p=>real.route(p,real.spawn).length).length>4);
const low=meshes(scene);
real.setQuality('high');
const high=meshes(scene);
assert(low.triangles<high.triangles);assert(low.count<high.count);
real.setQuality('minimal');
const streets=new Set();
for(let i=0;i<15;i++){
 const a=i/15*2*Math.PI;
 const target=real.nearestFree(Math.sin(a)*1240,Math.cos(a)*1240);
 real.update(.2,[target]);
 for(let f=0;f<40;f++)real.update(.025,[target]);
 assert(real.stats().visibleTiles<=36);
 assert.equal(real.stats().queued,0);
 assert.equal(new Set(real._props.map(p=>p.id)).size,real._props.length);
 streets.add(real.streetName(target));
}
assert(streets.size>4);
// Regression for grazing a convex corner: the nearest endpoint must count
// even if the ray travels outwards relative to its following facade.
let walked=0,candidates=0;
for(let i=0;i<30;i++){
 const a=i/30*2*Math.PI,target=real.nearestFree(Math.sin(a)*877,Math.cos(a)*877);
 for(let f=0;f<40;f++)real.update(.05,[target]);
 const from=real.nearestFree(target.x,target.z,.37);
 for(const goal of real.spawns.slice(0,20)){
  if(!real.canSpawnAt(goal,.36))continue;
  const path=real.route(from,goal,.32);
  candidates++;
  // Courtyards without a route are correctly rejected for spawning.
  if(!path.length)continue;
  let p=from;
  for(const q of path)p=real.move(p,q.x-p.x,q.z-p.z,.30);
  assert(Math.hypot(p.x-goal.x,p.z-goal.z)<.15,'Returned route clips a corner');
  walked++;
 }
}
assert(walked>400);
real.update(.03,[real.spawn]);real.setQuality('high');
assert.equal(real.bikeSites[0].id,first.id);
assert.equal(real.bikeSites[0].x,first.x);assert.equal(real.bikeSites[0].z,first.z);
console.log('Tirana, streamed geometry and destruction OK',real.stats(),{low,high,streets:streets.size,walked,candidates});
real.dispose();assert.equal(scene.children.length,0);
