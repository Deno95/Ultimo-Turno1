// Run the four cutscenes with the game's actual rig and scene graph. The
// renderer stub substitutes only the WebGL framebuffer and a canvas context.
'use strict';
global.window=globalThis;
const fs=require('node:fs');
const assert=require('node:assert/strict');
const path=require('node:path');
const assets=path.resolve(__dirname,'../build_apk/assets');
const T=global.THREE=require(path.join(assets,'three.js'));
const gradient={addColorStop(){}};
const ctx=new Proxy({
 createImageData:(x,y)=>({data:new Uint8ClampedArray(x*y*4)}),
 getImageData:(a,b,x,y)=>({data:new Uint8ClampedArray(x*y*4)}),
 createLinearGradient:()=>gradient,
 createRadialGradient:()=>gradient,
 measureText:t=>({width:t.length*10})
},{get:(obj,key)=>obj[key]??(()=>{})});
const elements={};
const docNode=()=>({hidden:true,style:{},textContent:'',classList:{toggle(){}},getContext:()=>ctx});
global.document={
 body:{dataset:{},removeAttribute(){delete this.dataset.story}},
 createElement:docNode,
 getElementById:id=>elements[id]??=docNode()
};
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['actor-data','roster','arcade-fx','reload-rig','actors','direction',
 'story-actors','story-house','story-foley','story-chapters','story'])require(path.join(assets,name+'.js'));
const look={id:'edo',name:'Edo Ramo',sex:'Uomo',scaleY:1.07,widthScale:1,build:1,buzz:true,skin:1,hair:0};
let scene,camera;
const renderer={
 getRenderTarget:()=>null,setRenderTarget(){},toneMappingExposure:.9,
 domElement:{width:1600,height:900},
 render(s,c){
  scene=s;camera=c;
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  assert([...c.matrixWorld.elements,...c.projectionMatrix.elements].every(Number.isFinite));
 }
};
const chapters={house:1,ship:4,office:7,parliament:10};

function sample(model,name){
 const item=model.getObjectByName(name);
 assert(item,name+' missing');
 return item.getWorldPosition(new T.Vector3())
}

function measureHand(hero){
 // Test the deformed hand rather than the wrist bone alone. The old pose
 // drove the palm and thumb through the remote even when the wrist cleared it.
 const body=hero.getObjectByName('body');
 const remote=hero.getObjectByName('Telecomando');
 const {position,skinWeight,skinIndex}=body.geometry.attributes;
 const points=[];
 for(let i=0;i<position.count;i++){
  let strongest=0;
  for(let j=1;j<=3;j++){
   if(skinWeight.array[4*i+j]>skinWeight.array[4*i+strongest])strongest=j
  }
  const bone=body.skeleton.bones[skinIndex.array[4*i+strongest]].name;
  if(bone==='handL'||bone.startsWith('fL'))points.push(i);
 }
 assert(points.length>100);
 const v=new T.Vector3(),space=new T.Matrix4();
 return ()=>{
  body.skeleton.update();
  space.copy(remote.matrixWorld).invert().multiply(body.matrixWorld);
  const channel=remote.getObjectByName('Canale').position;
  let gap=Infinity;
  for(const id of points){
   v.fromBufferAttribute(position,id);
   body.applyBoneTransform(id,v);
   v.applyMatrix4(space);
   assert(Math.abs(v.x)>.0255||Math.abs(v.z)>.109||Math.abs(v.y)>.011,'Skin inside remote');
   gap=Math.min(gap,channel.distanceTo(v));
  }
  return gap;
 }
}

function verifyHouse(film){
 const {buttons,liftFrom,liftTo}=UTStory.houseMotion;
 const last=film.lines.at(-1).end;
 assert(liftTo-liftFrom>=3&&last+liftTo+.5<film.duration);
 const capture=t=>film.render(t,.016,16/9);
 capture(0);
 const hero=scene.getObjectByName(look.name);
 const measure=measureHand(hero);
 const released=measure();
 for(const press of buttons){
  capture(press);
  const gap=measure();
  assert(gap<.009&&gap<released,'Thumb reaches the channel button on the click');
  capture(press+.22);
  assert(measure()>gap);
 }
 for(let frame=0;frame<=90;frame++){
  const beat=-.24+frame/60;
  capture(last+beat);measure();
  if(beat>=0&&beat<=.85){
   const remote=sample(hero,'Telecomando').project(camera);
   assert(Math.abs(remote.x)<.45&&Math.abs(remote.y)<.48,'Remote placement stays in shot');
  }
 }
 const parked=sample(hero,'Telecomando');
 assert(Math.abs(parked.y-.462)<.0001,'Remote lands on the cushion');
 for(let i=0;i<90;i++){
  capture(last+liftFrom+.001+i/30);
  assert(sample(hero,'Telecomando').distanceTo(parked)<.0001);
  for(const key of ['handL','handR','head']){
   const pt=sample(hero,key).project(camera);
   assert(Math.abs(pt.x)<.94&&Math.abs(pt.y)<.89,key+' out of frame');
  }
 }
}

function verifyLectern(){
 const body=scene.getObjectByName('Idramo').getObjectByName('body');
 body.skeleton.update();
 const pt=new T.Vector3();
 let min=Infinity;
 const position=body.geometry.getAttribute('position');
 for(let j=0;j<position.count;j++){
  pt.fromBufferAttribute(position,j);
  body.applyBoneTransform(j,pt);body.localToWorld(pt);
  if(pt.z<-4.815||pt.z>-4.12||Math.abs(pt.x)>.75)continue;
  min=Math.min(min,pt.y)
 }
 assert(min>=1.7245&&min<1.727,'The hands rest on the rim without passing through it');
}

async function verifyFilm(world,level){
 for(const mode of ['arcade','coop','training']){
  for(let i=1;i<=13;i++){
   assert.equal(UTStory.eligible(world,i,mode,false),i===level&&mode==='arcade');
   assert.equal(UTStory.eligible(world,i,mode,true),false);
  }
 }
 const film=await UTStory.prepare({world,look,renderer,low:true});
 try{
  // Check fallback subtitle timing against the packaged PCM voice headers.
  film.lines.forEach(({start,end,words},index)=>{
   const wav=fs.readFileSync(path.join(assets,'audio-story',world+'-'+(index+1)+'.wav'));
   const seconds=wav.readUInt32LE(40)/wav.readUInt32LE(28);
   assert(Math.abs((end-start)-seconds)<.005);
   for(let j=0;j<words.length;j+=2){
    assert(words[j]<seconds);
    assert.equal(film.render(start+words[j]+.001,.016,16/9).text,words[j+1]);
   }
  });
  const reply=film.lines[1].start;
  const pos=t=>{
   film.render(t,.02,16/9);
   return scene.getObjectByName('Idramo').position.z
  };
  if(world==='house')verifyHouse(film);
  if(world==='ship')assert.equal(pos(0),pos(reply+1.5),'Feet fixed on deck');
  if(world==='office'){
   assert(pos(reply+.25)<pos(reply+1.2));
   assert.equal(pos(reply+1.2),pos(reply+3),'The step ends after the doors open');
  }
  if(world==='parliament'){
   for(const t of [0,reply,reply+1.7,reply+5.25]){pos(t);verifyLectern()}
  }
  assert(film.render(film.duration,.02,2.1).fade>.999);
  assert.equal(renderer.toneMappingExposure,.9);
 }finally{film.dispose()}
}

// Advance the real pause/resume and skip handlers with a deterministic clock.
let stamp=0,frame=null;
global.requestAnimationFrame=callback=>{frame=callback;return 1};
global.cancelAnimationFrame=()=>{frame=null};
global.performance={now:()=>stamp};
async function verifySkip(world){
 assert.equal(UTStory.play({world,coop:true}).playing,false);
 assert.equal(UTStory.play({world,mode:'training'}).playing,false);
 assert.equal(document.body.dataset.story,undefined);
 let paused=false;
 const film=UTStory.play({world,mode:'arcade',look,renderer,low:true,resize(){},isPaused:()=>paused});
 await new Promise(resolve=>setImmediate(resolve));
 assert(film.playing);
 assert.equal(document.body.dataset.story,world);
 frame();
 stamp+=UTStory.timeline(world).lines[0].start*1000+100;
 frame();
 assert(!elements.storyDialogue.hidden&&elements.storyText.textContent);
 const at=film.elapsed;
 paused=true;frame();stamp+=4500;frame();
 assert.equal(film.elapsed,at);
 paused=false;frame();
 assert(Math.abs(film.elapsed-at)<.001);
 elements.storySkip.onclick();
 await film.finished;
 assert(!film.playing&&elements.storyScreen.hidden&&elements.storyDialogue.hidden);
 assert.equal(elements.storySkip.onclick,null);
 assert.equal(document.body.dataset.story,undefined);
 assert.equal(frame,null);
}
(async()=>{
 for(const [world,level] of Object.entries(chapters)){
  await verifyFilm(world,level);
  await verifySkip(world);
 }
 console.log('Intro 2.1 OK · four solo chapters, nine voice clocks, framing, contacts, pause, skip and cleanup');
})().catch(err=>{console.error(err);process.exitCode=1});

