'use strict';
// Arcade simulation only. Inject a failing floor and a scripted health resolver
// in the test VM to isolate gravity, contact timing and progression.
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {gameStore,storage,makeGame,load}=require('./profile-fixture.cjs');

function floorControl(world){
  let y=world.storeyHeight,revision=1;
  const height=h=>Math.min(y,h);
  Object.defineProperties(world,{
    destructionActive:{get:()=>true},topologyRevision:{get:()=>revision},
    floorRevision:{get:()=>revision},projectGround:{value:p=>({...p,y:height(p.y)})},
    support:{value:(x,z,h)=>height(h)},bloodFloor:{value:(x,z,h)=>height(h)},
    recoverLanding:{value:()=>{}}
  });
  return h=>{y=h;revision++};
}

test('Two consecutive failures release sleeping gameplay objects, even without any movement input',()=>{
  const g=gameStore(storage(),true,true);
  const {game,world}=makeGame(g,'office',{mode:'arcade',level:9,ambushSeed:18});
  game.prepareStage();
  for(let i=0;i<8;i++)game.update(.1);
  const actor=game._npcs[0],H=world.storeyHeight;
  assert.ok(actor);
  actor.p.y=2*H;actor.rising=actor.riseDuration=5;
  const loseFloor=floorControl(world),extinguisher=game.hazards.targets.find(t=>t.p.y>H);
  const elevated=()=>game.pickups().filter(p=>p.y>H+.1);
  assert.ok(extinguisher&&elevated().length);
  game.hazards.flame({x:1,y:H,z:2});
  assert.equal(game.hazardFrame()[1].length,1);
  game.update(.05);
  assert(actor.p.y<2*H&&actor.p.y>H&&actor.vy<0);
  assert(extinguisher.p.y<2*H&&extinguisher.p.y>H);
  for(let i=0;i<10;i++)game.update(.1);
  assert.equal(actor.p.y,H);
  assert.equal(extinguisher.p.y,H);
  assert.equal(elevated().length,0);
  loseFloor(0);
  for(let i=0;i<10;i++)game.update(.1);
  assert.equal(actor.p.y,0);
  assert.equal(actor.vy,0);
  assert(game.pickups().every(p=>p.y===0));
  assert(game.hazards.targets.every(t=>t.p.y===0&&t.center.y===.76));
  assert.equal(game.hazardFrame()[1].length,0);
  game.dispose();world.dispose();
});

test('All four sword tiers apply one contact per swing at different time steps',()=>{
  const g=gameStore(storage(),true,true);
  const {game,world,player}=makeGame(g,'empty',{mode:'training',level:1,heroId:'skanderbeg'});
  const calls=[];
  world.structuralStrike=(p,d,range,power)=>{
    calls.push({p:p.clone(),d:d.clone(),range,power});
    return {count:0};
  };
  for(let tier=0;tier<=3;tier++){
    player.skTier=tier;
    for(const dt of [.008,.11]){
      const before=calls.length;
      assert(game.fire(player,new g.THREE.Vector3(.6,0,.8)));
      for(let i=0;i<120&&!game.canFire();i++)game.update(dt);
      assert.equal(calls.length,before+1);
      const {p,d,range,power}=calls.at(-1);
      assert.equal(p.y,player.y+1.15);
      assert(Math.abs(d.x-.6)<1e-6&&Math.abs(d.z-.8)<1e-6);
      assert.equal(range,tier?2.45:2.1);
      assert.equal(power,tier>=2?1.5:1);
    }
  }
  game.dispose();world.dispose();
});

test('Broken light sites are removed in daylight and at night',()=>{
  const g=gameStore(storage(),true,true);
  load(g,['arcade-fx']);
  const scene=new g.THREE.Scene(),lights=g.ArcFX.createAtmosphere(scene);
  const lightSites=[{x:0,y:3,z:0,k:0},{x:2,y:3,z:0,k:0}];
  lights.setWorld({lightSites});lights.setHorror(true);
  for(let i=0;i<10;i++)lights.update(.1,{x:0,y:0,z:0});
  assert.equal(lights.lamps.filter(l=>l.intensity>0).length,2);
  lightSites[0].destroyed=true;
  lights.update(.1,{x:0,y:0,z:0});
  assert.equal(lights.lamps.filter(l=>l.intensity>0).length,1);
  lights.setHorror(false);
  lightSites[1].destroyed=true;lights.refreshFixtures();
  const mesh=scene.getObjectByName('Tubi al neon');
  const matrix=new g.THREE.Matrix4();
  for(const i of [0,1]){
    mesh.getMatrixAt(i,matrix);
    assert.equal(matrix.determinant(),0);
  }
  lights.setHorror(true);lights.update(.1,{x:0,y:0,z:0});
  assert(lights.lamps.every(l=>l.intensity===0));
  lights.dispose();
});

// Feed the real replica decoder a valid complete structural mask. Keep
// walking, level quotas, boss entrances, exits and loot on the game path.
function flatten(world){
  const frame=world.sceneFrame();
  assert.equal(typeof frame[5],'string');
  const prefix='f'.repeat(frame[5].length-1);
  for(const tail of ['f','7','3','1']){
    frame[5]=prefix+tail;
    if(world.validScene(frame))break;
  }
  assert(world.validScene(frame));
  world.applyScene(frame);
  assert(world.ruins);
  assert.equal(world.exit.y,0);
}
for(const [kind,level,count] of [['house',3,1],['ship',6,1],['office',9,4],['parliament',13,1]]){
  test('Full collapse preserves '+kind+' finale and exit for '+count+' player(s)',()=>{
    const g=gameStore(storage(),true,true);
    const results=[],events=[],coop=count>1;
    const {game,player,partners,world}=makeGame(g,kind,{
      mode:coop?'coop':'arcade',level,count,ambushSeed:18,
      onFinish:(won,s)=>results.push({won,s}),
      effect:(kind,payload)=>{if(kind==='bossEnter')events.push(payload.targetFloor)}
    });
    const party=coop?[player,...partners]:[player];
    game.prepareStage();
    flatten(world);
    for(const p of party)Object.assign(p,world.projectGround(p));
    if(world.lift)assert(world.lift.destroyed);
    let atExit=false;
    for(let i=0;i<2000&&!results.length;i++){
      world.update(.1,party);
      game.update(.1);
      const state=game.state();
      assert(!state.crossing&&!/Ascensore|Ponte Scoperto/i.test(state.objective));
      if(i===18){
        assert(game.pickups().every(p=>p.y===0));
        assert(game.hazards.targets.every(t=>t.p.y===0));
      }
      for(const enemy of game._npcs){
        if(enemy.hp<=0||enemy.falling)continue;
        assert.equal(enemy.p.y,0);
        game.resolveEncounter(enemy,coop?enemy.id%count:0);
      }
      if(state.exitRequired){
        assert.equal(state.destination.y,0);
        assert(world.route(player,world.exit).length);
        atExit=true;
        for(const p of party)Object.assign(p,world.exit);
      }
    }
    assert.equal(results.length,1,JSON.stringify(game.state().kills));
    assert(results[0].won&&atExit);
    assert.equal(results[0].s.kills,game.total);
    assert.deepEqual(events,level===13?[0,0]:[0]);
    game.dispose();world.dispose();
  });
}

test('A boss already descending to the top floor retargets the foundation when the landing fails',()=>{
  const g=gameStore(storage(),true,true);
  const {game,player,world}=makeGame(g,'office',{mode:'arcade',level:9,ambushSeed:18});
  game.prepareStage();
  for(let i=0;i<2000&&!game.liveBoss;i++){
    world.update(.1,[player]);game.update(.1);
    const lift=world.lift;
    if(lift.phase==='open'&&!lift.riding){
      const stop=lift.stops[lift.floor];
      Object.assign(player,lift.floor<lift.top?stop.entry:stop.call);
    }
    for(const enemy of game._npcs)if(enemy.hp>0&&!enemy.isBoss)game.resolveEncounter(enemy,0);
  }
  const boss=game.liveBoss;
  assert(boss?.falling);
  assert.equal(boss.plan.targetFloor,2);
  flatten(world);
  Object.assign(player,world.projectGround(player));
  let previous=boss.p.y;
  for(let i=0;i<80&&boss.falling;i++){
    world.update(.05,[player]);game.update(.05);
    assert(boss.p.y<previous);
    previous=boss.p.y;
    assert.equal(boss.plan.targetFloor,0);
    assert.equal(boss.target.y,0);
  }
  assert(!boss.falling);
  assert.equal(boss.p.y,0);
  game.dispose();world.dispose();
});

test('A sleeping skeleton falls through two storeys without tripping the numerical safety limit',()=>{
  const g=gameStore(storage(),true,true);
  load(g,['ragdoll']);
  const world={storeyHeight:3.6,destructionActive:false};
  let floor=7.2;
  const rags=g.ArcRagdoll.createSystem(world,()=>floor);
  // Pelvis, neck, head, shoulders, elbows, hands, knees and feet in the
  // same order as the actor rig, already lying on the upper surface.
  const rest=new Float32Array([
    0,.15,0, 0,.13,.5, 0,.11,.73,
    -.21,.08,.45, -.49,.06,.41, -.77,.06,.35,
    .21,.08,.45, .49,.06,.41, .77,.06,.35,
    -.12,.07,-.42, -.14,.07,-.83, .12,.07,-.42, .14,.07,-.83
  ]);
  const actor={ragdollRest:rest,ragdollPose(){},ragdollCapture(pos){
    pos.set(rest);
    for(let i=1;i<pos.length;i+=3)pos[i]+=floor;
  }};
  const body=rags.add(actor,{floor});
  rags.settle(body);assert(body.sleeping);
  floor=0;world.destructionActive=true;
  body.fx.fill(1e9);body.fz.fill(1e9);body.wake();
  for(let i=0;i<18;i++)rags.update(1/60);
  assert(body.pos[1]>5&&body.pos[1]<7.2,'Expected a continuous fall, y='+body.pos[1]);
  for(let i=0;i<180;i++)rags.update(1/60);
  assert(body.pos[1]<.5&&body.pos[1]>0);
  assert.equal(rags.stats().recovered,0);
  rags.dispose();
});
