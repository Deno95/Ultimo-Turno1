'use strict';
const assert=require('node:assert/strict');
const T=require('../build_apk/assets/three.js');
require('../build_apk/assets/collapse-fx.js');
const slab={kind:'slab',material:'concrete',x:0,y:6,z:0,w:3,h:.21,d:3,dx:1,dz:0,seed:1206,color:new T.Color(0xdcd1aa)};
function fixture(ground=()=>0){
 const root=new T.Group();
 const fx=UTCollapseFX.create({root,T,ground,kind:'house'});
 const mesh=name=>root.getObjectByName('Collapse '+name);
 return {root,fx,mesh};
}
function verify(root){
 for(const m of root.children){
  assert(m.count<=m.instanceMatrix.count);
  assert.equal(m.visible,m.count>0);
  assert(m.instanceMatrix.array.subarray(0,m.count*16).every(Number.isFinite));
  assert(m.instanceColor.array.subarray(0,m.count*3).every(Number.isFinite));
 }
}
const matrix=(mesh,index=0)=>new T.Matrix4().fromArray(mesh.instanceMatrix.array,index*16);
function run(fx,frames){for(let j=0;j<frames;j++)fx.update(1/60)}
// A textured plate, a missing tile and a handrail follow the same hinge.
// The gap stays open. After the split the original materials travel with
// the individual shards until they touch down.
{
 const {root,fx,mesh}=fixture();
 const surface=new T.MeshStandardMaterial({roughness:.31,metalness:.61,map:new T.Texture()});
 const deck=new T.InstancedMesh(new T.BoxGeometry(),surface,2);
 const post=new T.InstancedMesh(new T.CylinderGeometry(.5,.5,1,6),new T.MeshStandardMaterial(),1);
 const left=new T.Matrix4().makeScale(1,.17,3).setPosition(-1,5.97,0);
 const right=new T.Matrix4().makeScale(1,.17,3).setPosition(1,5.97,0);
 const mast=new T.Matrix4().makeScale(.075,1.1,.075).setPosition(1.37,6.6,1);
 const tint=new T.Color(0x958667);
 const skin=[
  {key:'box:deck',source:deck,matrix:left,color:tint},
  {key:'box:deck',source:deck,matrix:right,color:tint},
  {key:'cyl:rail',source:post,matrix:mast,color:new T.Color(0xf0ffb3)}
 ];
 let released=0;
 for(const a of [deck.geometry,surface,post.geometry,post.material])a.addEventListener('dispose',()=>released++);
 fx.drop({...slab,skin});fx.update(.0000001);
 const a=mesh('skin · box:deck'),b=mesh('skin · cyl:rail');
 assert.equal(a.material,surface);assert.equal(b.geometry,post.geometry);
 assert.equal(a.count,2);assert.equal(b.count,1);assert.equal(mesh('sections').count,0);
 const close=(a,b)=>a.elements.every((n,i)=>Math.abs(n-b.elements[i])<.0001);
 assert(close(matrix(a),left)&&close(matrix(a,1),right)&&close(matrix(b),mast));
 const color=new T.Color();a.getColorAt(0,color);
 assert(Math.abs(color.r-tint.r)<.00001);
 const relative=matrix(a).invert().multiply(matrix(b));
 run(fx,12);assert(close(matrix(a).invert().multiply(matrix(b)),relative));
 const simple=new T.MeshLambertMaterial();deck.material=simple;
 run(fx,20);
 assert.equal(a.material,simple);
 assert.equal(a.count,4);
 assert.equal(b.count,1,'mast duplicated at fracture');
 assert.equal(mesh('fragments').count,0,'opaque proxies cover visible detail');
 run(fx,240);verify(root);
 assert(!a.visible&&!b.visible&&fx.stats().rubble>0);
 fx.dispose();assert.equal(released,0,'shared source resources were disposed');
 assert.equal(root.children.length,0);
}
// The supported edge initially stays in place and the opposite one descends.
for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[Math.SQRT1_2,Math.SQRT1_2]]){
 const {root,fx,mesh}=fixture();
 assert.equal(root.children.length,0);
 fx.drop({...slab,dx,dz});run(fx,12);verify(root);
 const m=matrix(mesh('sections')),f=Math.max(Math.abs(dx),Math.abs(dz));
 const edge=new T.Vector3(dx*.5/f,0,dz*.5/f);
 const fixed=edge.clone().negate().applyMatrix4(m),down=edge.applyMatrix4(m);
 assert(Math.abs(fixed.y-slab.y)<1e-5);
 assert(down.y<fixed.y-.25);
 run(fx,20);
 assert(fx.stats().fragments>=2&&fx.stats().dust>0);
 fx.dispose();fx.dispose();
 assert.equal(root.children.length,0);
}
// Debris survives for the level, then falls a second time if the support goes.
{
 let floor=3;
 const {fx,root,mesh}=fixture((x,z,below)=>below>=floor?floor:0);
 fx.drop(slab);
 let rebounded=false;
 const tracks=new Map();
 for(let j=0;j<220;j++){
  fx.update(1/60);verify(root);
  const items=mesh('fragments');
  if(items.count<4)continue;
  for(let i=0;i<items.count;i++){
   const m=matrix(items,i);
   const y=m.elements[13];
   if(new T.Vector3().setFromMatrixScale(m).x>.4)continue;
   // The live pool swap-removes instances. Follow the same chip by its seeded tint.
   const id=items.instanceColor.getX(i),prev=tracks.get(id);
   if(prev?.dy<0&&prev.y<floor+.25&&y>prev.y)rebounded=true;
   tracks.set(id,{y,dy:prev?y-prev.y:0});
  }
 }
 assert(rebounded);
 const n=fx.stats().rubble;
 assert(n>=12);
 assert.deepEqual(fx.stats(),{panels:0,fragments:0,dust:0,rubble:n});
 const rubble=mesh('rubble'),v=rubble.instanceMatrix.version;
 for(let i=0;i<n;i++)assert(matrix(rubble,i).elements[13]>floor);
 run(fx,720);
 assert.equal(fx.stats().rubble,n);assert.equal(rubble.instanceMatrix.version,v);
 floor=0;fx.drop({...slab,y:3,seed:70});run(fx,6);verify(root);
 assert.equal(fx.stats().rubble,0);
 run(fx,240);verify(root);
 assert(fx.stats().rubble>n);
 for(let i=0;i<rubble.count;i++)assert(matrix(rubble,i).elements[13]<.12);
 fx.dispose();
}
// Replaying a seed gives the same rubble, while wood and metal split differently.
function sample(material){
 const {fx,root,mesh}=fixture();
 fx.drop({...slab,kind:'prop',w:.5,h:.4,d:.42,y:.22,material,color:0x9abced});
 run(fx,200);verify(root);
 const m=matrix(mesh('rubble'));fx.dispose();
 return new T.Vector3().setFromMatrixScale(m);
}
assert.deepEqual(sample('wood'),sample('wood'));
assert(sample('wood').x>sample('metal').x);
// In a simultaneous multi-storey collapse all live and persistent pools stay bounded.
{
 const {fx,root}=fixture();
 for(let i=0;i<1200;i++){
  const wall=i%3!==0;
  fx.drop({...slab,kind:wall?'wall':'slab',h:wall?3:.2,d:wall?.15:3,y:wall?1.5:6,
   x:(i%40)-20,z:(i/40|0)-15,seed:i+1,dx:0,dz:1});
 }
 for(let frame=0;frame<140;frame++){
  fx.update(1/30);
  const s=fx.stats();
  assert(s.panels<=256&&s.fragments<=384&&s.dust<=96&&s.rubble<=1536);
  assert(root.children.length<=4);
  if(frame%10===0)verify(root);
 }
 verify(root);
 assert.deepEqual(fx.stats(),{panels:0,fragments:0,dust:0,rubble:1536});
 fx.dispose();
}
console.log('Collapse FX passed for five hinge directions, rebound, changing floors and 1,200 simultaneous drops.');
