/* node tests/storefront26.cjs
 * Check the atlas layout, sign handedness and the real detached geometry.
 * The synthetic street isolates the test from map or landmark revisions. */
'use strict';
const assert=require('node:assert/strict');
global.window=global;global.self=global;
const T=global.THREE=require('../build_apk/assets/three.js');
const labels=[];
const gradient=()=>({addColorStop(){}});
global.document={createElement(type){
 assert.equal(type,'canvas');
 const context=new Proxy({
  createLinearGradient:gradient,createRadialGradient:gradient,
  fillText(name,x,y,width){if(y===33)labels.push({name,x,width})}
 },{get:(g,k)=>g[k]??(()=>{})});
 return {getContext:()=>context};
}};
require('../build_apk/assets/tirana-map.js');
require('../build_apk/assets/tirana.js');
const v=(x,z,y=0)=>({x,y,z});
const synthetic={roads:[[4,'Rruga e Provës',[-20,0,20,0]]],areas:[],
 buildings:[[12.52,'#dca276','',[6,-7.5,17,-7.5,17,7.5,6,7.5]]]};
const scene=new T.Scene(),game=UTTirana.create(scene,{quality:'high',data:synthetic});
function inspect(){
 const signs=[],slots=new Set(),textures=new Set();
 let shader=null,triangles=0,roofShades=0;
 scene.updateMatrixWorld(true);
 scene.traverseVisible(o=>{
  if(!o.geometry?.attributes.districtCell||!o.material.map)return;
  textures.add(o.material.map);
  const a=o.geometry.attributes,slot=a.districtCell,pos=a.position,uv=a.uv,idx=o.geometry.index;
  triangles+=idx.count/3;
  if(!shader){
   shader={...T.ShaderLib.lambert};o.material.onBeforeCompile(shader);
   assert(shader.fragmentShader.includes('shopTexel'));
  }
  for(let i=0;i<idx.count;i+=3){
   const f=idx.getX(i),r=idx.getX(i+1),t=idx.getX(i+2);
   if(f===r||f===t||r===t)continue;
   const sx=slot.getX(f),sy=slot.getY(f);
   if(sx<4){
    if(sx===3&&sy===3&&pos.getY(f)>2&&pos.getY(f)<3.3&&
     Math.abs(a.normal.getY(f))>.6)roofShades++;
    continue;
   }
   if(sy>=2)continue;
   assert.equal(uv.getX(f),0);assert.equal(uv.getY(f),0);
   if(uv.getY(r)!==0)continue;
   assert.equal(uv.getX(r),1,'A sign may never repeat over the same face');
   assert.equal(uv.getX(t),1);assert.equal(uv.getY(t),1);
   const id=(sx-4)+sy*16;
   assert(Number.isInteger(id)&&id>=0&&id<32);
   const dx=pos.getX(r)-pos.getX(f),dz=pos.getZ(r)-pos.getZ(f);
   const nx=a.normal.getX(f),nz=a.normal.getZ(f);
   assert(dx*nz-dz*nx>3.1,'Sign facing left or too narrow');
   assert(pos.getY(t)>pos.getY(f)+.53,'Letters upside down or too small');
   slots.add(id);
   signs.push({id,x:(pos.getX(r)+pos.getX(f))*.5,z:(pos.getZ(r)+pos.getZ(f))*.5,nx,nz,
     l:pos.getZ(f),r:pos.getZ(r)});
  }
 });
 assert.equal(textures.size,1,'Texture shared by the tile and all falling floors');
 return {signs,slots,texture:[...textures][0],triangles,roofShades};
}
const high=inspect();
assert.equal(labels.length,32);assert.equal(new Set(labels.map(x=>x.name)).size,32);
assert(labels.every(l=>l.x+l.width/2<=246&&l.x-l.width/2>=9));
assert.equal(high.texture.image.width,2048);assert.equal(high.texture.image.height,1024);
const row=high.signs.filter(s=>s.nx<-.99).sort((a,b)=>a.z-b.z);
assert.equal(row.length,3);
assert.equal(new Set(row.map(s=>s.id)).size,row.length);
for(let i=1;i<row.length;i++)assert(row[i].l-row[i-1].r>.1,'Overlapping signs');
assert(high.roofShades>0);
const names=high.signs.map(s=>s.id);
game.setQuality('minimal');
const minimal=inspect();
assert.equal(minimal.texture.image.width,1024);assert.equal(minimal.texture.image.height,512);
assert.deepEqual(minimal.signs.map(s=>s.id),names);
assert(minimal.triangles<high.triangles);
game.setQuality('high');
assert.equal(game.canPlant(9,.08,0,.1),false);
assert.equal(game.canPlant(2,.08,0,.1),true);
game.blast(v(6,0,1),2);
assert.equal(game.stats().falling,1);
assert.deepEqual(inspect().signs.map(s=>s.id),names,'Storefront changed during the fall');
for(let i=0;i<56;i++)game.update(.08,[game.spawn]);
assert.equal(inspect().signs.length,0);
const pile=[];
game.nearGround(11,0,20,(...args)=>pile.push(args));
assert(pile.length>20);
const [x,z,width,depth,heading,height]=pile[0];
assert(width>0&&depth>0&&height>0&&Number.isFinite(heading));
let contacts=0;
game.nearGround(x,z,.001,()=>contacts++);assert(contacts>0);
game.update(.1,[v(550,530)]);
game.nearGround(x,z,24,()=>assert.fail('Unloaded debris remained active'));
game.update(.1,[game.spawn]);
assert.equal(inspect().signs.length,0);
game.dispose();assert.equal(scene.children.length,0);
const real=UTTirana.create(scene,{quality:'minimal'});
const seen=new Set(),parts=[];
for(const point of [real.spawn,v(180,-160),v(200,340),v(-335,220)]){
 for(let f=0;f<32;f++)real.update(.05,[point]);
 const view=inspect();
 for(const id of view.slots)seen.add(id);
 parts.push(view.signs.length);
}
assert(seen.size>25);assert(parts.every(n=>n>6));
real.dispose();
console.log('Storefronts, destruction, handoff and wheel contact passed',{identities:seen.size,visibleSigns:parts});
