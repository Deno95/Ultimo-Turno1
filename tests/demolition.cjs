/* node tests/demolition.cjs. Exercise in-game damage, not state injection. */
'use strict';
const assert=require('node:assert/strict');
const {gameStore}=require('./profile-fixture.cjs');
const g=gameStore(undefined,true),T=g.THREE;
const tick=(w,n,dt=.04)=>{for(let i=0;i<n;i++)w.update(dt,[])};
function hinge(scene,side){
 // Inspect the visible deck material itself, including its original tiles.
 const sections=scene.getObjectByName('Collapse skin · box:floor_metal'),m=new T.Matrix4(),v=new T.Vector3(),p=v.clone(),q=new T.Quaternion();
 assert(sections?.visible,'missing deck surface during collapse');
 let n=0;
 for(let i=0;i<sections.count;i++){
  sections.getMatrixAt(i,m);m.decompose(p,q,v);
  if(v.x>.08&&v.z>.08&&v.y<.37&&p.y>2&&p.x*side>0){
   assert(q.z*side<0,'deck must roll towards the failed side');n++;
  }
 }
 assert(n>=20,'missing falling deck tiles');return n;
}
for(const side of [-1,1]){
 const scene=new T.Scene(),w=g.ArcWorld.create('ship',scene);
 const point={x:-side*6,y:w.storeyHeight,z:8};
 assert.equal(w.projectGround(point).y,w.storeyHeight);
 for(let z=-25;z<=11;z+=4)w.blast({x:side*9.9,y:1,z},2);
 tick(w,11);
 assert.equal(w.projectGround(point).y,w.storeyHeight);
 assert.equal(w.projectGround({...point,x:side*9,z:0}).y,0);
 assert(w.destructionActive&&!w.ruins);
 console.log('Ship, shear side',side,'correctly tilted deck pieces',hinge(scene,side));
 w.dispose();
}
// Repeated structural impacts through the game's actual hit test.
{
 const w=g.ArcWorld.create('ship',new T.Scene()),dir={x:1,y:0,z:0},p={x:8.6,y:1.55,z:4};
 const hit=w.probe(p,dir,2);
 assert(hit&&hit.kind==='solid');
 const ground={x:9,y:w.storeyHeight,z:4};
 assert.equal(w.projectGround(ground).y,w.storeyHeight);
 for(let i=0;i<12;i++){
  const h=w.probe(p,dir,2);
  if(h)w.shoot(h,'pistol',h.distance);
  tick(w,1);
 }
 tick(w,40);
 assert(!w.probe(p,dir,2),'residual invisible wall');
 assert.equal(w.projectGround(ground).y,0);
 assert(!w.ruins);w.dispose();
}
for(const [kind,wid,depth] of [['house',22,22],['office',17,19],['ship',11,28],['parliament',35,33]]){
 const scene=new T.Scene(),w=g.ArcWorld.create(kind,scene);
 const frame=w.sceneFrame();
 assert(w.validScene(frame));
 for(const bad of [frame[5]+'0','',null,'g'.repeat(frame[5].length)]){
  assert(!w.validScene([...frame.slice(0,5),bad]));
 }
 const origin={...w.spawn,y:w.spawn.y+.5};
 const foot=w.probe(origin,{x:0,y:-1,z:0},1);
 if(foot?.kind==='slab'&&foot.solid.y2===0){
  for(let i=0;i<20;i++)w.shoot(foot,'shotgun');
  tick(w,8);assert(!w.destructionActive);
 }
 for(let z=-depth;z<=depth;z+=4)for(let x=-wid;x<=wid;x+=4)w.blast({x,y:1,z},2.5);
 tick(w,250);
 assert(w.ruins,kind);assert.equal(w.destructionStats().standing,0);
 assert(w._props.every(p=>p.destroyed));
 assert.equal(w.exit.y,0);
 const fx=w.destructionStats();
 assert(fx.fallenSlabs>0&&fx.rubble>25&&fx.rubble<=1536);
 assert.equal(fx.panels+fx.fragments+fx.dust,0);
 if(kind==='ship'){
  const mesh=scene.getObjectByName('Collapse rubble'),m=new T.Matrix4();
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,m);
   assert(w.tile(0,m.elements[12],m.elements[14]),'debris hovering outside the hull');
  }
 }
 assert(!w.probe({...w.spawn,y:.1},{x:0,y:1,z:0},50),'overhead debris still blocking');
 const s=new T.Scene(),client=g.ArcWorld.create(kind,s);
 client.bindReplica(true);client.applyScene(w.sceneFrame(),{debris(){}});
 tick(client,2);assert(client.ruins&&client.destructionStats().rubble>0);
 const n=client.destructionStats().rubble;
 client.applyScene(w.sceneFrame(),{debris(){}});tick(client,2);
 assert.equal(client.destructionStats().rubble,n);
 console.log(kind,fx.fallenSlabs,'slabs',fx.rubble,'resting pieces');
 client.dispose();w.dispose();
}
