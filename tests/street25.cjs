/* node tests/street25.cjs. Validate the actual streamed map and both arcade
 * streets, independent of WebGL. One index range is wiped per broken prop. */
'use strict';
const assert=require('node:assert/strict');
const T=global.THREE=require('../build_apk/assets/three.js');
global.window=global;global.self=global;
for(const name of ['tirana-map','tirana-street','tirana','parliament','checkpoints','coast','capital','districts','collapse-fx','demolition','worlds'])
 require('../build_apk/assets/'+name+'.js');
const scene=new T.Scene(),breaks=[],city=UTTirana.create(scene,{quality:'minimal',onPropBreak:p=>breaks.push(p)});
function status(){
 const packs=[],ids=new Map();
 let triangles=0;
 scene.traverse(m=>{
  if(m.name!=='Arredo stradale')return;
  const g=m.geometry;
  assert(g.index.array.every(i=>i<g.attributes.position.count));
  for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite));
  assert(Number.isFinite(g.boundingSphere.radius));
  packs.push(g);triangles+=g.index.count/3;
 });
 assert(packs.length>0&&packs.length<=city.stats().visibleTiles);
 for(const p of city._props){
  const o=p.object;
  assert(!ids.has(p.id),'unstable ID '+p.id);
  ids.set(p.id,[p.x,p.z,p.h,o.rotation.y]);
 }
 return {packs,ids,triangles};
}
const low=status();
assert(low.triangles<80000);
const car=city._props.find(b=>b.object.name.includes('-car-'));
assert(car?.points?.length===8,'no parked car beside street at spawn');
assert.equal(car.object.userData.solidLength,4.42);
assert(!city.canSpawnAt({x:car.x,y:0,z:car.z}));
const {x,z,id}=car;
const before=low.packs.map(g=>g.index.array.slice());
assert(city.breakProp(id));assert.equal(city.breakProp(id),null);
assert.equal(breaks.length,1);assert.equal(breaks[0].center.x,x);
assert.equal(car.object.visible,false);
const updated=low.packs.filter(g=>g.index.version>0);
assert.equal(updated.length,1);
const [g]=updated,range=g.index.updateRanges[0],prior=before[low.packs.indexOf(g)];
assert.equal(range.count,car.object.geometry.index.count);
for(let i=0;i<prior.length;i++){
 const changed=i>=range.start&&i<range.start+range.count;
 assert.equal(g.index.array[i],changed?0:prior[i]);
}
city.setQuality('high');const high=status();
assert(low.triangles<high.triangles);
for(const [k,v] of low.ids){
 if(k===id)assert(!high.ids.has(k));else assert.deepEqual(high.ids.get(k),v);
}
city.setQuality('minimal');city.update(.03,[{x:350,y:0,z:470}]);city.update(.03,[city.spawn]);
city.setQuality('low');assert(!city._props.some(b=>b.id===id));
city.dispose();assert.equal(scene.children.length,0);
for(const [kind,level,qty] of [['house',2,3],['parliament',10,2]]){
 const world=ArcWorld.create(kind,scene,{macro:true,level});
 const cars=world._props.filter(p=>p.meshRoot?.name==='Berlina');
 assert.equal(cars.length,qty,kind);
 for(const c of cars){
  assert(c.meshRoot.visible&&c.meshRoot.parent);
  assert(c.meshRoot.geometry.attributes.normal.array.every(Number.isFinite));
  assert.equal(c.solidRefs.length,2);
  assert(world.breakProp(c.id));assert(!c.meshRoot.visible&&!c.meshRoot.parent);
  assert(c.solidRefs.every(s=>s.destroyed));
 }
 world.dispose();assert.equal(scene.children.length,0);
}
console.log('Street props OK: stable positions, removal and streaming. Spawn street triangles, minimal/high',low.triangles,high.triangles);
