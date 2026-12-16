/* Run with node tests/graphics-mobile.cjs. Tests render budgets and the actual
 * shared scene objects. No claims about measured frame rates on physical phones. */
'use strict';
const assert=require('node:assert/strict');
const {gameStore,load}=require('./profile-fixture.cjs');
const g=gameStore(undefined,true);
load(g,['graphics','checkpoints','coast','capital','districts','arcade-fx','damage-look','enemy-rigs','actors']);
const T=g.THREE,graphics=g.UTGraphics;
const settings=level=>{
 g.UTQuality={profile:level,minimal:level==='minimal',low:level==='minimal'||level==='low',
  medium:level==='medium',high:level==='high'};
 graphics.qualityTextures(g.UTQuality.minimal);
};
function count(root){
 let calls=0,faces=0;
 root.traverseVisible(node=>{
  if(!node.isMesh)return;
  const geo=node.geometry;
  const n=Math.min(geo.index?.count||geo.attributes.position.count,geo.drawRange.count);
  if(!n)return;
  calls+=Array.isArray(node.material)?geo.groups.length:1;
  faces+=n/3*(node.isInstancedMesh?node.count:1);
 });
 return {calls,faces};
}
for(const [kind,level] of [['house',1],['ship',4],['office',7],['parliament',10]]){
 const scene=new T.Scene(),map=g.ArcWorld.create(kind,scene,{level,macro:true});
 const player={...map.spawn},original=JSON.stringify(map.sceneFrame());
 const rank=level=>{
  settings(level);
  map.setLowQuality(g.UTQuality.low,level);
  map.update(.01,[player]);
  return count(scene);
 };
 const a=rank('low'),b=rank('minimal'),c=rank('low');
 assert.deepEqual(a,c);
 assert(b.faces<a.faces&&b.calls<=a.calls,kind);
 const identical=JSON.stringify(map.sceneFrame());
 assert.equal(original,identical,'Visual preset changed network state');
 rank('minimal');
 map.blast({x:map.spawn.x+2,y:map.spawn.y+1,z:map.spawn.z},1.6);
 map.update(.05,[player]);
 const damage=JSON.stringify(map.sceneFrame());
 for(const key of ['low','minimal','high','minimal'])map.setLowQuality(key!=='high',key);
 assert.equal(JSON.stringify(map.sceneFrame()),damage);
 map.dispose();assert.equal(scene.children.length,0);
 console.log(kind,'scene triangle budget',Math.round(a.faces),'->',Math.round(b.faces));
}
const scene=new T.Scene();
const lights=g.ArcFX.createAtmosphere(scene,{lamps:4});
lights.setWorld({lightSites:Array.from({length:6},(_,i)=>({x:i,y:2,z:0,k:0}))});
lights.setHorror(true);
for(const [q,n] of [['low',2],['minimal',1],['low',2],['medium',3],['high',4],['minimal',1]]){
 settings(q);
 lights.setLowQuality(g.UTQuality.low,q);
 assert.equal(lights.lamps.filter(l=>l.visible).length,n);
 lights.update(1/30,{x:1,y:0,z:0},new T.Vector3(1,1,1),new T.Vector3(2,1,1));
 assert(lights.spot.intensity>0);
 assert.equal(lights.spot.castShadow,q==='high');
}
lights.dispose();
const fxBudget=q=>{
 settings(q);
 let samples=0;
 const fx=g.ArcFX.createWorldFX(new T.Scene(),{kind:'empty',rayDistance(){samples++;return 50}});
 const start=new T.Vector3(0,1,0),dir=new T.Vector3(0,0,1);
 fx.gore(start,dir,1,0);
 fx.debris({count:180,cells:Array.from({length:180},(_,i)=>({x:i*.02+1,y:1,z:0,size:.12}))},start);
 const chips=samples;
 fx.propDebris(start,'wood',32,null,{kind:'table'});
 fx.update(.02);
 const stats=fx.stats;fx.dispose();
 return {chips,drops:stats.droplets,shards:stats.propFragments};
};
const a=fxBudget('low'),b=fxBudget('minimal');
for(const k in a)assert(b[k]>0&&b[k]<a[k],k);
assert(b.chips<=24);
console.log('secondary effects',a,'->',b);
const context={fillRect(){},putImageData(){},drawImage(){},createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})};
g.document={createElement:()=>({getContext:()=>context})};
const loaders=[];
T.TextureLoader.prototype.load=function(url,cb){loaders.push({url,cb});return new T.Texture()};
const resources=[];
const normal=graphics.compactMap(T,'a-normal.webp',false,resources);
assert.equal(normal.image.width,1);assert.equal(loaders.length,0);
const alb=graphics.compactMap(T,'a.webp',true,resources);
assert.equal(loaders.length,1);
const result={image:{width:2048,height:1024}};
loaders.shift().cb(result);
assert.equal(alb.image.width,512);assert.equal(alb.image.height,256);
settings('high');
assert.equal(loaders.length,2);
settings('minimal');
for(const l of loaders.splice(0))l.cb(result);
assert.equal(normal.image.width,1);assert.equal(alb.image.width,512);
settings('low');
for(const l of loaders.splice(0))l.cb(result);
assert.equal(normal.image.width,2048);assert.equal(alb.image.width,2048);
for(const r of resources)r.dispose();
settings('minimal');
assert.equal(loaders.length,0);
T.TextureLoader.prototype.load=function(url,cb){const t=new T.Texture();t.image={width:512,height:512};cb?.(t);return t};
const cam=new T.PerspectiveCamera(54,16/9,.045,150);
cam.position.set(0,1,0);cam.lookAt(0,1,-1);
scene.fog=new T.FogExp2(0x121212,.055);
const actors=[];
for(let i=0;i<8;i++){
 const a=g.ArcActors.create(g.ARCADE_BODIES.zombies[i],true);
 a.update(.03,{x:i-4,y:0,z:i===7?12:i===0?-3:-15,yaw:0,speed:1});
 a.damageLook.prepare();scene.add(a.root);actors.push(a);
}
const before=count(scene),body=actors[2].root.getObjectByName('body'),original=body.geometry;
const close=actors[0].root.getObjectByName('body').geometry;
let forward;
g.ArcActors.renderMinimal({render(){
 forward=count(scene);
 assert.equal(actors[7].root.visible,false);
 assert.equal(actors[0].root.getObjectByName('body').geometry,close);
 assert.notEqual(body.geometry,original);
 assert.equal(body.geometry.attributes.arcLimbWeights,original.attributes.arcLimbWeights);
 assert(body.geometry.index.count<original.index.count);
 for(const i of body.geometry.index.array)assert(i<body.geometry.attributes.position.count);
}},scene,cam);
assert.deepEqual(before,count(scene));
assert.equal(body.geometry,original);
assert(forward.faces<before.faces*.75&&forward.calls<before.calls*.8);
actors[2].damageLook.removePart('head');
const marked=count(scene);
assert.throws(()=>g.ArcActors.renderMinimal({render(){throw Error('lost context')}},scene,cam),/lost context/);
assert.deepEqual(marked,count(scene));assert.equal(body.geometry,original);
console.log('crowd budget',before,'->',forward);
for(const a of actors)a.dispose();
