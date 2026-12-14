/* Run with node tests/characters.cjs. Exercises the actual Three.js objects
 * without requiring a GPU. It does not evaluate rendering quality or sound. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const assets = path.resolve(__dirname, '../build_apk/assets');
const asset = name => path.join(assets, name);
global.window = global;
global.THREE = require(asset('three.js'));
const T = THREE;
const nodes = {};
const canvas = {
  fillRect() {}, strokeRect() {}, fillText() {}, putImageData() {},
  createImageData: (w,h) => ({data:new Uint8ClampedArray(4*w*h)})
};
global.document = {
  createElement: () => ({getContext: () => canvas}),
  getElementById: id => nodes[id] ??= {dataset:{},setAttribute() {}}
};
T.TextureLoader.prototype.load = file => {
  assert.ok(fs.existsSync(asset(file)), 'Missing '+file);
  return new T.Texture();
};
global.UTProfile = {read: () => ({italian:true, direction:true})};
for (const name of ['actor-data','roster','access','arcade-fx','damage-look',
  'enemy-rigs','reload-rig','actors','boss-encounters','hero-preview']) {
  require(asset(name+'.js'));
}

const heroes = [
  {id:'edo',build:1,scaleY:1.07,widthScale:1,hair:0,buzz:true,skin:1},
  {id:'salo',build:1,scaleY:.92,widthScale:1.02,hair:1,whiteHair:true,skin:0},
  {id:'aaron',build:0,scaleY:1.06,widthScale:.88,hair:2,skin:1}
];
for (const hero of heroes) {
  const look = {...hero,sex:'Uomo',shirtColor:'#b81414',goldChain:true,backEagle:true};
  const actor = ArcActors.create(look,false);
  actor.update(.033,{x:1,y:0,z:0,yaw:.33,speed:1.5});
  const cloth = actor.root.getObjectByName('cloth');
  const material = cloth.material[0];
  const shader = {vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>',uniforms:{}};
  material.onBeforeCompile(shader);
  assert.ok(cloth.geometry.attributes.position.array.every(Number.isFinite));
  if (look.id!=='edo') {
    assert.ok(shader.fragmentShader.includes('uniform vec3 garmentScale;'));
    assert.equal(material.customProgramCacheKey(),'uniform-'+look.id);
  }
  assert.ok(actor.root.getObjectByName('eagle-decal'));
  assert.equal(!!actor.root.getObjectByName('gold-chain'),look.id==='edo');
  actor.dispose();
}

const bosses = [...UTRoster.levelBosses, UTRoster.finalRival];
assert.equal(bosses.length,14);
assert.deepEqual([3,6,9].map(n=>bosses[n-1].displayName),['Il Magnate','Il Cerimoniere','Il Direttore']);
for (const recipe of bosses) {
  const base = recipe.visualRecipe.baseArchetype;
  const settings = ARCADE_BODIES.zombies.find(z=>'z'+z.archetypeId===base);
  assert.ok(settings);
  const model = ArcActors.create({...settings,sex:'Uomo',build:1},true,2,{boss:recipe});
  const events = [];
  const enemy = {
    p:new T.Vector3(),model,recipe,phase:1,slot:0,duel:recipe.levelGlobalIndex===13,
    hp:100,maxHp:100,eyeHeight:model.eyeHeight,path:[]
  };
  const encounter = UTEncounters.create(enemy,{
    world:{},player:new T.Vector3(),group:new T.Group(),
    emit:(kind,data)=>events.push({kind,data}),notify() {},speed:1
  });
  encounter.land();
  const voice = events.find(e=>e.kind==='bossSpeech').data;
  assert.equal(voice.text,recipe.catchphrases[0]);
  for (const [index,line] of recipe.catchphrases.entries()) {
    const file = 'audio-boss/'+voice.voiceId+'_'+(index+1)+'.wav';
    assert.ok(fs.existsSync(asset(file)),file);
    assert.ok(UTRoster.speechSeconds[file]>0);
    if (recipe.voiceLang!=='it-IT') assert.notEqual(UTAccess.translate(line),line);
  }
  model.update(.04,{speed:1,x:0,y:0,z:.18,yaw:.05,charge:.2});
  if (recipe.phase2) {
    enemy.hp = 60;
    encounter.update(.03);
    encounter.update(.03);
    assert.equal(events.filter(e=>e.kind==='banner').length,1);
    encounter.transform();
    assert.equal(enemy.phase,2);
    assert.equal(events.at(-1).data.voiceId,'baal');
    assert.equal(model.root.getObjectByName('ember-sun').visible,false);
    assert.equal(model.root.getObjectByName('baal-horns').visible,true);
  }
  encounter.dispose();
  model.dispose();
}

const audio = {
  state:'running',currentTime:0,
  createGain: () => ({gain:{cancelScheduledValues() {},setTargetAtTime(v){this.value=v}},connect() {}})
};
const volume = UTAccess.bus(audio,'ambient').gain;
const owner = {};
UTAccess.speak(owner,'boss','Merrni lekët!','Boss',{x:0,y:1,z:2},1.6);
UTAccess.update({x:0,y:0,z:0},0);
assert.equal(nodes.speechText.textContent,'Prendete i soldi!');
assert.equal(nodes.speechDirection.textContent,'↑');
assert.equal(volume.value,.44);
UTAccess.finish(owner);
assert.equal(volume.value,1);
UTAccess.focusSpeech(true);
assert.equal(volume.value,.44);
UTAccess.clear();
assert.equal(volume.value,1);
console.log('OK: 3 hero costumes, 14 boss models and encounters, transformation, captions, ambient focus.');
