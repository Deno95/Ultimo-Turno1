/* Exercise the appearance palette and the actual skinned meshes without a GPU. */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const dir=path.resolve(__dirname,'../build_apk/assets');
global.window=global;
global.THREE=require(path.join(dir,'three.js'));
const T=THREE;
const canvas={
 fillText(){},fillRect(){},strokeRect(){},putImageData(){},
 createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})
};
global.document={createElement:()=>({getContext:()=>canvas})};
T.TextureLoader.prototype.load=file=>{
 assert.ok(fs.existsSync(path.join(dir,file)),file);
 return new T.Texture();
};
for(const name of ['custom-hero','actor-data','roster','arcade-fx','damage-look','enemy-rigs',
 'reload-rig','sword-pose','skanderbeg','actors','hero-preview']){
 require(path.join(dir,name+'.js'));
}
assert.equal(UTCustom.price,5000000);
const first=UTCustom.defaults;
assert.ok(UTCustom.valid(first));
const bounds={build:3,face:3,skin:4,hair:5,hairColor:5,jacket:3,shirt:8,trousers:5,shoes:4,chain:2};
for(const [key,n] of Object.entries(bounds)){
 for(const value of [n,0.5,-1,'1',NaN,Infinity,null,[],{}]){
  assert.equal(UTCustom.valid({...first,[key]:value}),false,key+' '+value);
 }
 const stripped={...first};delete stripped[key];
 assert.equal(UTCustom.valid(stripped),false);
}
for(const bad of [{...first,sword:true},{...first,bonus:1},null,[],true,{},'custom']){
 assert.equal(UTCustom.valid(bad),false);
}
const draft={...first};
const immutable=UTCustom.look(draft);
draft.shirt=7;
assert.equal(immutable.design.shirt,first.shirt);
assert.ok(Object.isFrozen(immutable.design));
const counts={shoe:new Set(),fabric:new Set(),hair:new Set(),face:new Set(),eagle:new Set()};
const studio=UTHeroPreview.studio(T);
for(let index=0;index<30;index++){
 const config=Object.fromEntries(Object.entries(bounds).map(([k,n])=>[k,index%n]));
 const look=UTCustom.look(config);
 assert.equal(look.id,'custom');
 assert.equal(look.price,5000000);
 assert.equal(look.bonus,0);
 assert.equal(look.backEagle,true);
 const actor=ArcActors.create({...look,backEagle:false},false);
 actor.update(.02,{x:0,y:0,z:0,speed:.2,yaw:-.1});
 const root=actor.root,shirt=root.getObjectByName('cloth');
 const eagle=root.getObjectByName('eagle-decal');
 assert.ok(eagle?.isSkinnedMesh&&eagle.geometry.index.count>0);
 assert.equal(eagle.skeleton,shirt.skeleton);
 counts.eagle.add(eagle.material);
 assert.equal(!!root.getObjectByName('gold-chain'),!!config.chain);
 const body=root.getObjectByName('body');
 counts.face.add(body.morphTargetInfluences[0]);
 const shoes=root.getObjectByName('footR').children.find(o=>o.isMesh&&o.material.vertexColors);
 counts.shoe.add(shoes.geometry);
 counts.fabric.add(shirt.material[0].customProgramCacheKey());
 const hair=root.getObjectByName('head').children.find(o=>o.name?.startsWith('hair-')||o.material?.normalMap?.isTexture);
 counts.hair.add(hair?.geometry||null);
 root.traverse(node=>{
  if(node.isMesh&&node.visible){
   assert.ok(node.geometry.attributes.position.array.every(Number.isFinite));
   assert.ok(node.matrixWorld.elements.every(Number.isFinite));
  }
 });
 actor.dispose();
 studio.select(look);
 studio.frame(.02,1.3,-1,false,'face');
 assert.equal(studio.pivot.children.length,1);
 assert.ok(studio.camera.top<=.4);
}
assert.equal(counts.shoe.size,12);
assert.equal(counts.fabric.size,3);
assert.equal(counts.face.size,3);
assert.equal(counts.eagle.size,2);
assert.ok(counts.hair.size>=5);
studio.select(UTCustom.look(null));
studio.frame(.02,1.3,-1);
const locked=studio.pivot.children[0];
let maskedParts=0;
locked.traverseVisible(node=>{
 if(!node.isMesh)return;
 assert.ok(node.material.isMeshBasicMaterial);
 assert.equal(node.material.color.getHex(),0);
 maskedParts++;
});
assert.ok(maskedParts>5);
studio.select(immutable);
assert.ok(studio.pivot.children[0].getObjectByName('cloth').material[0].isMeshStandardMaterial);
studio.release();
assert.equal(studio.pivot.children.length,0);
console.log('OK: custom palette, immutable appearance, 30 skinned looks, eagle decal and locked silhouette.');

// Use the actual turntable with a minimal event surface to exercise the low
// profile, where the 1.8 preview previously replaced rotation with a photo.
const elements=new Map();
function makeControl(){
 const callbacks=new Map(),attributes=new Map();
 return {
  style:{},dataset:{},children:[],classList:{add(){},remove(){},toggle(){}},
  append(child){this.children.push(child);elements.set(child.id,child)},
  getBoundingClientRect:()=>({width:400,height:300,left:360,bottom:330}),
  setPointerCapture(id){this.captured=id},
  setAttribute(key,value){attributes.set(key,value)},
  getAttribute(key){return attributes.get(key)},
  addEventListener(event,fn){callbacks.set(event,fn)},
  fire(event,data={}){callbacks.get(event)?.(data)}
 };
}
global.innerHeight=360;
global.addEventListener=()=>{};
document.createElement=makeControl;
document.querySelectorAll=()=>[];
document.getElementById=id=>{
 if(!elements.has(id))elements.set(id,makeControl());
 return elements.get(id);
};
const roster=[
 {id:'edo',sex:'Uomo',name:'Edo',build:1},
 {id:'salo',sex:'Uomo',name:'Salo',build:1},
 {id:'aaron',sex:'Uomo',name:'Aaron',build:0},
 {id:'skanderbeg',sex:'Uomo',name:'Skanderbeg',sword:true,build:1},
 UTCustom.look(null)
];
const settings={low:true};
const table=UTHeroPreview.create(roster,settings);
const view=elements.get('heroTurn');
let frames=0;
const renderer={
 getScissorTest:()=>false,getScissor(){},getViewport(){},
 setScissor(){},setScissorTest(){},setViewport(){},clearDepth(){},
 render(scene,camera){assert.ok(scene.isScene&&camera.isOrthographicCamera);frames++}
};
for(const low of [true,false]){
 settings.low=low;
 for(const look of roster){
  table.show(look);
  table.draw(renderer,120);
  const old=Number(view.getAttribute('aria-valuenow'));
  view.fire('pointerdown',{pointerId:1,isPrimary:true,button:0,clientX:0});
  view.fire('pointermove',{pointerId:1,clientX:156});
  const next=Number(view.getAttribute('aria-valuenow'));
  assert.equal((next-old+360)%360,180);
  view.fire('pointercancel',{pointerId:1});
  view.fire('pointermove',{pointerId:1,clientX:25});
  assert.equal(Number(view.getAttribute('aria-valuenow')),next);
  view.fire('keydown',{key:'Home',preventDefault(){}});
  elements.get('heroRotateRight').fire('click');
  assert.equal(view.getAttribute('aria-valuenow'),'45');
  elements.get('heroReverse').fire('click');
  assert.equal(view.getAttribute('aria-valuenow'),'180');
  table.draw(renderer,145);
 }
}
assert.equal(frames,20);
table.edit(first,'face',0);
assert.equal(elements.get('heroFull').hidden,false);
elements.get('heroFull').fire('click');
assert.equal(elements.get('heroFull').hidden,true);
table.hide();
assert.equal(table.visible,false);
console.log('OK: pointer, keyboard, touch buttons and focus controls for all five heroes at low and normal quality.');
