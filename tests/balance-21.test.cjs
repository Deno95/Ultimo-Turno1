'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {gameStore,storage,makeGame} = require('./profile-fixture.cjs');

const expected = [['edo',100,0],['salo',110,.10],['aaron',115,.15],['skanderbeg',250,0],['custom',100,0]];
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-10, a+' and '+b+' differ');
const clone = value => JSON.parse(JSON.stringify(value));

test('hero swaps preserve health without rounding gain, including downed players',()=>{
  const {ArcCombat} = gameStore(storage(),true);
  const player={hp:1.75,maxHp:100};
  for(let i=0;i<100;i++){
    for (const [id,maxHp,bonus] of expected) {
      const row=ArcCombat.applyHero(player,id);
      assert.equal(player.maxHp,maxHp);
      assert.equal(player.heroBonus,bonus);
      assert.equal(row.damage,1+bonus);
      assert.equal(row.speed,1+bonus);
      near(player.hp,1.75*maxHp/100);
    }
  }
  player.hp=0;
  ArcCombat.applyHero(player,'skanderbeg');
  assert.equal(player.hp,0);
  player.hp=125;
  ArcCombat.applyHero(player,'aaron');
  assert.equal(player.hp,57.5);
  player.hp=46;
  ArcCombat.applyHero(player,'salo');
  assert.equal(player.hp,44);
});

test('one-time custom design remains locked across failed writes, edits and restarts',()=>{
  const s=storage({'turno.lek':'11000000'});
  const g=gameStore(s,true),wallet=g.ArcEconomy;
  const design={...g.UTCustom.defaults,jacket:2,hair:4};
  for(const candidate of [null,{},[],{...design,skin:5},{...design,hair:-1},{...design,chain:1.5},
    {...design,jacket:'0'},{...design,hp:200}]){
    assert.equal(wallet.createHero(candidate).ok,false);
  }
  s.blocked=true;
  assert.equal(wallet.createHero(design).ok,false);
  assert.equal(wallet.points,11000000);
  assert.equal(wallet.customHero,null);
  s.blocked=false;
  const writes=s.writes;
  const result=wallet.createHero(design);
  assert.equal(result.ok,true);
  assert.equal(s.writes,writes+1);
  assert.equal(wallet.points,6000000);
  assert.equal(wallet.ownsHero('custom'),true);
  assert.ok(g.UTProfile.read('turno.heroes').includes('custom'));
  assert.equal(g.UTProfile.write('turno.hero','custom'),true);
  const original=clone(design);
  result.hero.hair=0;
  design.skin=2;
  wallet.customHero.shirt=7;
  assert.equal(wallet.createHero(design).ok,false);
  assert.equal(g.UTProfile.write('turno.ledger',{...g.UTProfile.read('turno.ledger'),customHero:design}),false);
  assert.equal(wallet.points,6000000);
  assert.deepEqual(clone(wallet.customHero),original);
  const reopened=gameStore(s,true);
  assert.deepEqual(clone(reopened.ArcEconomy.customHero),original);
  assert.equal(reopened.UTProfile.read('turno.hero'),'custom');
  assert.equal(reopened.ArcEconomy.createHero(design).ok,false);
  assert.equal(reopened.ArcEconomy.points,6000000);
  assert.equal(gameStore(storage(),true).ArcEconomy.createHero(original).ok,false);
});

test('per-item upgrades, tier caps, duplicate confirmation and failed storage',()=>{
  const s=storage({'turno.lek':'10000000'});
  const g=gameStore(s,true);
  const wallet=g.ArcEconomy;
  const item=g.ArcCombat.catalog.weapons[0].id;
  assert.equal(wallet.upgrade(item,'rate').ok,false);
  assert.equal(wallet.upgrade('pistol','other').ok,false);
  assert.equal(g.ArcCombat.menuStore.buy(item).ok,true);
  const balance=wallet.points;
  s.blocked=true;
  assert.equal(wallet.upgrade(item,'rate').ok,false);
  assert.equal(wallet.points,balance);
  s.blocked=false;
  const stats=g.ArcCombat.upgradedStats(item);
  for(const row of wallet.gearStats(item)){
    for(let i=0;i<3;i++){
      const before=wallet.points;
      assert.equal(wallet.upgrade(item,row.id,i).ok,true);
      assert.equal(wallet.upgrade(item,row.id,i).ok,false);
      assert.equal(before-wallet.points,(i+1)*300000);
    }
    assert.equal(wallet.upgrade(item,row.id,3).ok,false);
  }
  const upgraded=g.ArcCombat.upgradedStats(item);
  assert.ok(upgraded.damage>stats.damage&&upgraded.reload<stats.reload&&upgraded.rpm>stats.rpm);
  assert.equal(wallet.points,balance-5400000);
  const reopened=gameStore(s,true);
  assert.ok(reopened.ArcEconomy.gearStats(item).every(row=>row.level===3&&!row.can&&row.percent===9));
  assert.ok(reopened.ArcEconomy.gearStats('pistol').every(row=>row.level===0));
  const inventory=reopened.UTProfile.read('turno.ledger');
  inventory.gear[item].rate=4;
  assert.equal(reopened.UTProfile.write('turno.ledger',inventory),false);
  assert.equal(reopened.ArcEconomy.points,wallet.points);
});

test('starter upgrade factors apply immediately in solo, and never leak into co-op or the trial',()=>{
  const g=gameStore(storage({'turno.lek':'4000000'}),true,true);
  const first=makeGame(g,'empty',{mode:'training',heroId:'salo'});
  for(const stat of g.ArcEconomy.gearStats('pistol'))assert.ok(g.ArcEconomy.upgrade('pistol',stat.id,0).ok);
  const solo=first.game.arcadeModifiers('pistol');
  near(solo.power,1.10*1.03);
  near(solo.reload,1.03);
  near(solo.rate,1.03);
  near(solo.speed,1.1);
  assert.equal(first.game.state().spentLek,900000);
  first.game.dispose();
  first.world.dispose();
  const pair=makeGame(g,'house',{mode:'coop',level:1,heroId:'aaron',partnerId:'skanderbeg'});
  const team=pair.game.arcadeModifiers('pistol');
  near(team.power,1.15);
  near(team.speed,1.15);
  assert.equal(team.reload,1);
  assert.equal(team.rate,1);
  assert.equal(pair.game.state().maxHp,115);
  assert.equal(pair.game.state().mateMaxHp,250);
  assert.equal(pair.game.partnerState().maxHp,250);
  pair.partner.hp=0;
  for(let i=0;i<120;i++)pair.game.update(1/60);
  assert.equal(pair.partner.hp,125);
  pair.game.dispose();
  pair.world.dispose();
  const trial=makeGame(g,'empty',{mode:'training',trial:true,heroId:'salo'});
  assert.equal(trial.game.state().maxHp,250);
  assert.equal(trial.game.arcadeModifiers('pistol').power,1);
  trial.game.dispose();
  trial.world.dispose();
});

test('magic doubles direct and wave impact against a boss and creates timed fire on the floor',()=>{
  const g=gameStore(storage(),true,true);
  const {game,world}=makeGame(g,'empty',{mode:'training',heroId:'skanderbeg'});
  for(const wave of [false,true]){
    game.endTrainingEnemies();
    const base=game.bossSample(wave,false,false);
    assert.ok(base>0);
    assert.equal(game.hazardFrame()[1].length,0);
    assert.equal(game.bossSample(wave,true,false),base*2);
    if(wave)assert.ok(game.hazardFrame()[1].length>1);
    else assert.equal(game.hazardFrame()[1].length,1);
    for(let i=0;i<31;i++)game.update(.1);
    assert.equal(game.hazardFrame()[1].length,0);
  }
  game.dispose();
  world.dispose();
});

test('arcade foam burst counts nearby enemies once and returns to a clean training scene',()=>{
  const g=gameStore(storage(),true,true);
  const {game,world}=makeGame(g,'empty',{mode:'training'});
  game.addEnemies();
  for(let i=0;i<5;i++)game.update(.1);
  const target=game.hazards.targets[0];
  const enemy=game._npcs[0];
  Object.assign(enemy.p,target.p);
  assert.equal(game.hazards.trigger(target),true);
  assert.equal(game.state().kills,1);
  assert.equal(game.hazards.trigger(target),false);
  assert.equal(game.state().kills,1);
  assert.equal(game.hazardFrame()[2].length,1);
  for(let i=0;i<51;i++)game.update(.1);
  assert.equal(game.hazardFrame()[2].length,0);
  game.endTrainingEnemies();
  assert.equal(game.hazardFrame()[0],0);
  game.dispose();
  world.dispose();
});

test('new ranks and stored SAW charge survive UT2 snapshots, interrupted writes and legacy import',()=>{
  const s=storage({
    'turno.lek':JSON.stringify({hero:'skanderbeg',balance:100000000}),
    'turno.heroes':'["edo","salo"]',
    'turno.owned':'["m249"]'
  });
  const {UTProfile:p,ArcEconomy:wallet}=gameStore(s,true);
  const fields=()=>p.read('turno.ledger');
  assert.equal(p.skTier(),0);
  assert.equal(p.buyRank('skanderbeg','sword',2).ok,false);
  assert.equal(p.buyRank('aaron','damage',0).ok,false);
  assert.equal(p.buyRank('edo','sword',0).ok,false);
  for(let i=0;i<3;i++){
    assert.ok(p.buyRank('skanderbeg','sword',i).ok);
    assert.equal(p.skTier(),i+1);
    assert.equal(p.buyRank('skanderbeg','sword',i).ok,false);
  }
  assert.equal(p.buyRank('skanderbeg','sword',3).ok,false);
  for(const key of ['damage','speed','reload']){
    for(let i=0;i<4;i++){
      assert.ok(p.buyRank('edo',key,i).ok);
      assert.equal(p.boosts('edo')[key],i+1);
    }
    assert.equal(p.buyRank('edo',key,4).ok,false);
    assert.equal(p.boosts('salo')[key],0);
  }
  assert.equal(wallet.points,73000000);
  assert.ok(p.buySaw().ok);
  assert.equal(wallet.points,23000000);
  assert.equal(p.buySaw().ok,false);
  assert.equal(p.consumeSaw(),false);
  assert.equal(p.armSaw(true),true);
  assert.equal(p.armSaw(false),true);
  assert.equal(p.consumeSaw(),false);
  assert.equal(p.armSaw(true),true);
  const restored=gameStore(s).UTProfile;
  assert.equal(restored.sawArmed(),true);
  assert.equal(restored.boosts('edo').reload,4);
  assert.equal(restored.skTier(),3);
  s.blocked=true;
  assert.equal(p.consumeSaw(),false);
  assert.equal(p.sawArmed(),true);
  assert.equal(p.buyRank('salo','damage',0).ok,false);
  assert.equal(wallet.points,23000000);
  s.blocked=false;
  assert.equal(p.consumeSaw(),true);
  assert.equal(p.consumeSaw(),false);
  assert.equal(p.buySaw().ok,false);
  assert.equal(wallet.points,23000000);
  assert.equal(p.write('turno.ledger',{...fields(),skTier:4}),false);
  assert.equal(p.write('turno.ledger',{...fields(),boosts:{aaron:{damage:2}}}),false);
  assert.equal(p.write('turno.ledger',{...fields(),boosts:{edo:{damage:5}}}),false);
  assert.equal(p.write('turno.ledger',{...fields(),saw:'free'}),false);
  assert.equal(restored.buyRank('salo','speed',0).ok,false);
});
test('No ricarica must be armed and consumed on the first SAW shot outside training, expiring with the match',()=>{
  const g=gameStore(storage({'turno.lek':'60000000','turno.owned':'["m249"]'}),true,true);
  const p=g.UTProfile;
  assert.ok(p.buySaw().ok);
  assert.ok(p.armSaw(true));
  for (const [mode,active] of [['training',false],['arcade',true],['arcade',false]]) {
    const {game,player,world}=makeGame(g,mode==='training'?'empty':'house',{mode,level:1});
    game.prepareStage();
    player.invulnerable=true;
    const origin=new g.THREE.Vector3(player.x,player.y+1.24,player.z);
    const ray=new g.THREE.Vector3(0,1,0);
    assert.ok(game.equip('m249'));
    assert.equal(game.state().sawActive,false);
    assert.equal(game.fire(origin,new g.THREE.Vector3()),false);
    assert.equal(p.sawArmed(),mode==='training'||active);
    for(let i=0;i<(active?110:1);i++){
      assert.ok(game.fire(origin,ray));
      assert.equal(game.state().sawActive,active);
      assert.equal(game.state().ammo,active?100:99);
      if(active)assert.equal(game.reload(),false);
      game.update(.08);
    }
    assert.equal(p.sawArmed(),mode==='training');
    assert.equal(g.ArcEconomy.points,10000000);
    game.dispose();
    world.dispose();
  }
});
