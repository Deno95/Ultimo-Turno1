/* Campaign integration in a JS VM. Positions at transfer points and successful
   encounters are scripted. This verifies game rules, not human playability. */
'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {gameStore,storage,makeGame,solo,pair} = require('./profile-fixture.cjs');

const worlds = ['house','ship','office','parliament'];
const original = [10,20,30,35,40,45,50,55,60,60,64,68,72];
for (const count of [1,2,3,4]) {
  const mode=count===1?'arcade':'coop';
  const coOp = mode === 'coop';
  function stage(level,variant='A') {
    const saves = storage({[coOp?pair:solo]:JSON.stringify({unlocked:level})});
    const g = gameStore(saves,true,true);
    const kind = worlds[Math.min(Math.trunc((level-1)/3),3)];
    const base = variant==='B' ? 48 : original[level-1];
    const expected = coOp ? Math.round(base*1.2)+(count-2)*10 : base;
    const final = [3,6,9,13].includes(level);
    const startBalance = g.ArcEconomy.points;
    const results = [];
    let entrances=0,transforms=0,rages=0;
    const {game,player,partner,partners,world} = makeGame(g,kind,{
      mode,level,variant,count,ambushSeed:18,
      onFinish(won,s){results.push({won,s});},
      effect(type,data){
        if (type==='bossEnter') entrances++;
        if (type==='bossLand' && data.phase===2) transforms++;
        if (type==='banner' && data.text.includes('in furia')) rages++;
      }
    });
    let gates=0,rides=0,atExit=false;
    const players = coOp ? [player,...partners] : [player];
    const moveBoth = p => {
      Object.assign(player,{x:p.x,y:p.y,z:p.z});
      if(coOp) partners.forEach((v,i)=>Object.assign(v,{x:p.x+(i===0?.65:i===1?-.65:0),y:p.y,z:p.z+(i===2?-.4:0)}));
    };
    const dt=.1;
    game.prepareStage();
    for(let i=0;i<2000&&!results.length;i++) {
      world.update(dt,players);
      game.update(dt);
      const state=game.state();
      if(state.exitRequired) {
        assert.ok(final);
        // Keep the second player outside the exit for another tick.
        if(!atExit&&coOp) {
          Object.assign(player,world.exit);
          partner.x=player.x+2.5;
        } else moveBoth(world.exit);
        atExit=true;
      }
      if (world.sectorGate.open && !gates && (kind==='house'||kind==='ship')) {
        assert.equal(state.kills,Math.ceil(expected/2));
        const point=world.spawns.find(p=>world.sectorAt(p)==='B'&&world.canSpawnAt(p));
        assert.ok(point);
        moveBoth(point);
        gates++;
      }
      const lift=world.lift;
      if (!atExit && lift?.phase==='open' && !lift.riding) {
        if(lift.floor < lift.top){
          assert.equal(state.kills,Math.ceil(expected*(lift.floor===0?33:66)/100));
          moveBoth(lift.stops[lift.floor].entry);
          rides++;
        } else if (lift.floor>0) {
          moveBoth(lift.stops[lift.floor].call);
        }
      }
      for(const enemy of game._npcs) {
        if (enemy.hp>0 && !enemy.falling) game.resolveEncounter(enemy, coOp?enemy.id%count:0);
      }
    }
    const summary=game.state();
    assert.equal(results.length,1,JSON.stringify({level,mode,kind,kills:summary.kills,sector:summary.sector,rides,gates,atExit,entrances}));
    const {won,s}=results[0];
    assert.equal(won,true);
    assert.equal(s.kills,expected);
    assert.equal(s.personalKills+s.mateKills,s.kills);
    assert.equal(atExit,final);
    assert.equal(entrances,level===13?2:1);
    assert.equal(transforms,level===6?1:0);
    assert.equal(rages,level===13?1:0);
    assert.equal(rides,kind==='office'?2:0);
    assert.equal(gates,['house','ship'].includes(kind)?1:0);
    assert.equal(s.earnedLek,coOp?0:(expected+entrances)*100000);
    assert.equal(s.spentLek,0);
    assert.equal(g.ArcEconomy.points,startBalance+s.earnedLek);
    const saved=g.UTProfile.complete(level,s.score,coOp);
    assert.equal(saved.unlocked,Math.min(13,level+1));
    assert.equal(saved.completed,level===13);
    const restored=gameStore(saves).UTProfile;
    assert.equal(restored.read(coOp?pair:solo).unlocked,saved.unlocked);
    assert.equal(restored.read(coOp?solo:pair).unlocked,1);
    game.dispose();
    world.dispose();
  }
  for(let level=1;level<=13;level++)test(mode+' × '+count+' · '+level+' · A',()=>stage(level));
  test(mode+' × '+count+' · 13 · B',()=>stage(13,'B'));
}
