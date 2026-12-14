'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {gameStore, load, makeGame} = require('./profile-fixture.cjs');

const g = gameStore(undefined, true);
load(g, ['direction','zones']);
const V = g.THREE.Vector3;
const point = (x,z,y=0) => new V(x,y,z);
const copy = value => JSON.parse(JSON.stringify(value));
function setup(world={}, enemies=[], replica=false) {
  const scene = new g.THREE.Scene();
  const contacts = [];
  const zones = g.UTHazards.create({
    scene,world:{kind:'empty',...world},replica,
    enemies:()=>enemies,
    damageEnemy(e, amount, guest, origin, kind) {
      e.hp -= amount;
      contacts.push({e,amount,guest,kind});
    }
  });
  return {scene,zones,contacts};
}

test('all fixed sites have floor, clear approaches and no overlap with pickups', () => {
  for (const [map, stage, count] of [['house',1,6],['ship',1,6],['office',1,6],
    ['parliament',1,4],['parliament',2,6],['parliament',3,8],['parliament',4,8],['empty',1,5]]) {
    const scene = new g.THREE.Scene();
    const world = g.ArcWorld.create(map,scene,{stage});
    const zones = g.UTHazards.create({scene,world,enemies:()=>[]});
    assert.equal(zones.targets.length,count);
    for (const target of zones.targets) {
      const {p,center,index} = target;
      const label = map+' stage '+stage+' #'+index;
      assert.ok(world.canSpawnAt(p),label);
      assert.ok(world.isPerimeterSafe(world.floorIndexAt(p.y),p.x,p.z),label);
      for (const item of world.foodSites.flat().concat(world.akAmmoSpawns)) {
        assert.ok(p.distanceTo(item)>1,label);
      }
      let clearApproaches = 0;
      for (let i=0; i<8; i++) {
        const angle=i*Math.PI*.25;
        const eye=point(p.x+2*Math.cos(angle),p.z+2*Math.sin(angle),p.y);
        if (!world.canSpawnAt(eye)) continue;
        eye.y+=1.48;
        if (!world.clearLine(eye,center)) continue;
        const hit = zones.ray(eye,center.clone().sub(eye).normalize(),3);
        assert.equal(hit?.target,target,label);
        clearApproaches++;
      }
      assert.ok(clearApproaches>=2,label);
    }
    zones.dispose();
    world.dispose();
    assert.equal(scene.children.length,0);
  }
});

test('foam respects cover, radius, exclusions, single consumption and exact expiry', () => {
  const enemies = [];
  const {scene,zones,contacts} = setup({clearLine:(a,b)=>b.z>=a.z-.01},enemies);
  const target = zones.targets[0];
  const enemy = (x,z=0,y=0) => ({p:target.p.clone().add(point(x,z,y)),hp:50});
  enemies.push(enemy(0),{...enemy(2.5),isElite:true},enemy(2.51),enemy(.2,-.8),enemy(0,0,3.8),
    {...enemy(0),isBoss:true},{...enemy(.1),falling:true},{...enemy(.1),pendingImpact:true});
  assert.ok(zones.trigger(target,true));
  assert.equal(zones.trigger(target,true),false);
  assert.deepEqual(enemies.map(e=>e.hp),[0,0,50,50,50,50,50,50]);
  assert.ok(contacts.every(c=>c.kind==='foam'&&c.guest));
  assert.equal(scene.getObjectByName('Estintori').count,4);
  zones.update(4.99);
  assert.ok(scene.getObjectByName('Braci e nube bianca').visible);
  zones.update(.01);
  assert.equal(scene.getObjectByName('Braci e nube bianca').visible,false);
  assert.deepEqual(copy(zones.state()),[1,[],[],[]]);
  zones.reset();
  assert.deepEqual(copy(zones.state()),[0,[],[],[]]);
  zones.dispose();
  zones.dispose();
  assert.equal(scene.children.length,0);
});

test('fire damage uses a fixed clock, follows survivors, and never stacks or hits bosses', () => {
  for (const rate of [4,30,60,120]) {
    const actors = [
      {p:point(1,0),hp:600},
      {p:point(0,0),hp:600,isBoss:true},
      {p:point(1,-1),hp:600},
      {p:point(1,1,3.45),hp:600}
    ];
    const {zones,contacts} = setup({clearLine:(a,b)=>b.z>=0},actors);
    zones.flame(point(0,0),true);
    zones.flame(point(.6,0),true);
    for(let i=0;i<rate;i++) zones.update(1/rate);
    assert.equal(contacts.length,4);
    assert.equal(actors[0].hp,552);
    actors[0].p.x=6;
    for(let i=0;i<rate;i++) zones.update(1/rate);
    assert.equal(zones.state()[3][0][0],6);
    for(let i=0;i<rate;i++) zones.update(1/rate);
    assert.deepEqual(actors.map(e=>e.hp),[480,600,600,600]);
    assert.ok(contacts.every(c=>c.guest&&c.kind==='flame'));
    assert.deepEqual(copy(zones.state()),[0,[],[],[]]);
    zones.dispose();
  }
});

test('replica reconstructs a missing frame and rejects invalid rows', () => {
  const host=setup({},[{p:point(0,0),hp:500}]);
  const guest=setup({},[{p:point(0,0),hp:500}],true);
  host.zones.flame(point(0,0));
  host.zones.trigger(host.zones.targets[2]);
  host.zones.update(.50);
  const frame=copy(host.zones.state());
  assert.ok(guest.zones.apply(frame));
  assert.deepEqual(copy(guest.zones.state()),frame);
  assert.equal(guest.scene.getObjectByName('Estintori').count,4);
  assert.equal(guest.zones.trigger(guest.zones.targets[0]),false);
  for(const broken of [[0,[],[[1,4]],[]],[4,[],[[2,4],[2,4]],[]],[0,[[1,NaN,0,3]],[],[]],
    [0,Array(13).fill([0,0,0,1]),[],[]],[0,[],[],[[1,0,0,2]]]]) {
    assert.equal(guest.zones.apply(broken),false);
  }
  assert.deepEqual(copy(guest.zones.state()),frame);
  guest.zones.update(5);
  assert.equal(guest.contacts.length,0);
  assert.deepEqual(copy(guest.zones.state()),[4,[],[],[]]);
  guest.zones.dispose();
  host.zones.dispose();
});

test('combat callbacks handle a training contact, reset, and a flaming Skanderbeg hit', () => {
  const {game,world}=makeGame(g,'empty',{mode:'training',level:1});
  game.prepareStage();
  function populate(){
    game.addEnemies();
    for(let i=0;i<10;i++)game.update(.1);
  }
  populate();
  const t=game.hazards.targets[0];
  Object.assign(game._npcs[0].p,t.p,{x:t.p.x+.6});
  const from=t.center.clone().add(point(0,-1));
  const forward=point(0,1);
  assert.ok(game.aimDistance(from,forward)<1);
  assert.ok(game.fire(from,forward));
  assert.equal(game.state().kills,1);
  assert.deepEqual(copy(game.hazardFrame()),[1,[],[[0,5]],[]]);
  game.endTrainingEnemies();
  assert.deepEqual(copy(game.hazardFrame()),[0,[],[],[]]);
  game.setSword(true);
  for(let i=0;i<600;i++)game.update(.1);
  populate();
  assert.ok(game.state().flaming);
  Object.assign(game._npcs[0].p,point(0,-1.6));
  assert.ok(game.fire(point(0,-3,1.3),forward));
  for(let i=0;i<40;i++)game.update(1/60);
  assert.equal(game.state().kills,1);
  assert.ok(game.hazardFrame()[1].length);
  game.dispose();
  world.dispose();
});
