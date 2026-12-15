/* Run: node --test tests/profile.test.cjs
   Uses the shipped scripts with in-memory Web Storage. The game loop tests
   use real maps, timers and collision rules and a lightweight actor stand-in.
   This suite does not open a renderer or a network connection. */
'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {gameStore,storage,makeGame,solo,pair,slots} = require('./profile-fixture.cjs');

test('migrates 1.8 raw selected hero, wallet, preferences and separate records exactly once',()=>{
  const initial = {
    'turno.lek':'{"hero":"skanderbeg","balance":464720}',
    'turno.points':'700', 'turno.hero':'skanderbeg',
    'turno.waveHaptics':'1', 'turno.owned':'["scar"]', 'turno.adrenaline':'2',
    'turno.access.1':'{"voices":75,"direction":true}',
    'turno.touchLayout':'{"large":true,"actX":2}',
    'turno.settings':'{"leftHanded":true,"quality":"medium"}',
    [solo]:'{"unlocked":9,"completed":true,"best":{"5":1250}}',
    [pair]:'{"unlocked":4,"best":{"2":100}}'
  };
  const s = storage(initial);
  for (let run=0;run<10;run++) {
    const {UTProfile:p} = gameStore(s);
    assert.equal(p.read('turno.hero'),'skanderbeg');
    assert.equal(p.read('turno.ledger').points,464720);
    assert.equal(p.read('turno.ledger').owned[0],'scar');
    assert.equal(p.read('turno.ledger').adrenaline,2);
    assert.equal(p.read('turno.waveHaptics'),'1');
    assert.equal(p.read('turno.access.1').voices,75);
    assert.equal(p.read('turno.touchLayout').large,true);
    assert.equal(p.read('turno.settings').leftHanded,true);
    assert.equal(p.read(solo).unlocked,10);
    assert.equal(p.read(solo).completed,false);
    assert.equal(p.read(solo).best[5],1250);
    assert.equal(p.read(pair).unlocked,4);
    assert.equal(p.read(pair).best[2],100);
  }
  assert.equal(s.writes,1);
  for (const [k,v] of Object.entries(initial)) assert.equal(s.getItem(k),v);
  const old=storage({'turno.points':'309','turno.hero':'"salo"','turno.heroes':'["salo"]'});
  assert.equal(gameStore(old).UTProfile.read('turno.hero'),'salo');
  assert.equal(gameStore(old).UTProfile.read('turno.ledger').points,309000);
});

test('out-of-order co-op wins do not skip earlier stages and retrying an outcome is idempotent',()=>{
  const s=storage(), p=gameStore(s).UTProfile;
  const late=p.complete(13,86,true);
  assert.equal(late.unlocked,1);
  assert.equal(late.completed,false);
  const writes=s.writes;
  assert.equal(p.complete(13,40,true).best[13],86);
  assert.equal(s.writes,writes);
  for(let n=1;n<13;n++) {
    const result=p.complete(n,n*10,true);
    assert.equal(result.unlocked,n+1);
    assert.equal(result.completed,n===12);
  }
  assert.equal(p.read(solo).unlocked,1);
  assert.equal(p.read(solo).completed,false);
  assert.equal(p.complete(14,1000),null);
  assert.equal(p.read('turno.heroes').includes('aaron'),true);
});

test('one commit per purchase, rejected double taps, no debit on failure, persist on restart',()=>{
  const s=storage({'turno.lek':'18000000'});
  const g=gameStore(s,true), buy=g.ArcCombat.menuStore.buy, wallet=g.ArcEconomy;
  const initialWrites=s.writes;
  s.blocked=true;
  assert.equal(buy('speed').ok,false);
  assert.equal(wallet.buyHero('skanderbeg',7000000).ok,false);
  assert.equal(wallet.points,18000000);
  assert.equal(wallet.has('speed'),false);
  assert.equal(wallet.ownsHero('skanderbeg'),false);
  assert.equal(g.UTProfile.complete(1,400,false),null);
  assert.equal(g.UTProfile.read(solo).unlocked,1);
  s.blocked=false;
  assert.equal(buy('speed').ok,true);
  assert.equal(buy('speed').ok,false);
  assert.equal(buy('adrenaline').ok,true);
  assert.equal(buy('adrenaline').ok,false);
  g.time+=500;
  assert.equal(buy('adrenaline').ok,true);
  assert.equal(buy('mp5').ok,true);
  assert.equal(wallet.buyHero('skanderbeg',7000000).ok,true);
  assert.equal(wallet.buyHero('skanderbeg',7000000).ok,true);
  assert.equal(s.writes-initialWrites,5);
  const reopened=gameStore(s,true).ArcEconomy;
  assert.equal(reopened.points,6700000);
  assert.equal(reopened.adrenaline,2);
  assert.equal(reopened.owns('mp5'),true);
  assert.equal(reopened.has('speed'),true);
  assert.equal(reopened.ownsHero('skanderbeg'),true);
  for(const removed of ['setPoints','grantUpgrade','reset'])assert.equal(reopened[removed],undefined);
});

test('last readable snapshot survives corruption and a stale writer cannot overwrite it',()=>{
  const s=storage(),p=gameStore(s).UTProfile;
  const second=gameStore(s).UTProfile;
  assert.equal(p.complete(1,500).unlocked,2);
  assert.equal(second.write('turno.guide',true),false);
  assert.equal(p.complete(2,700).unlocked,3);
  assert.equal(gameStore(s).UTProfile.read(solo).unlocked,3);
  s.setItem(slots[0],s.getItem(slots[0]).slice(0,-12));
  assert.equal(gameStore(s).UTProfile.read(solo).unlocked,2);
  s.setItem(slots[1],'unreadable');
  assert.equal(gameStore(s).UTProfile.complete(1,42),null);
  assert.equal(s.getItem(slots[1]),'unreadable');
});

function controlPanel(g) {
  const nodes=[];
  g.document={createElement(tag){
    const node={tag,append(){},setAttribute(){},classList:{toggle(){}},focus(){},select(){}};
    nodes.push(node);return node;
  }};
  g.navigator={clipboard:{async writeText(value){g.copied=value;}}};
  g.location={reload(){g.reload=true;}};
  g.UTProfile.controls({append(){}});
  return {
    field:nodes.find(n=>n.tag==='textarea'),
    click(label){return nodes.find(n=>n.textContent===label).onclick();}
  };
}

test('copy and restore require explicit confirmation; malformed code rejected; last import can be reversed',async()=>{
  const old=gameStore(storage({'turno.lek':'1400000'}));
  old.UTProfile.complete(1,99,false);
  await controlPanel(old).click('Copia profilo');
  const s=storage({'turno.lek':'55000'}),current=gameStore(s), ui=controlPanel(current);
  ui.field.value=old.copied.slice(0,-2)+'xx';
  ui.click('Verifica codice');
  ui.click('Ripristina e riavvia');
  assert.equal(current.reload,undefined);
  ui.field.value=old.copied;
  ui.click('Verifica codice');
  assert.equal(current.UTProfile.read('turno.ledger').points,55000);
  ui.click('Ripristina e riavvia');
  assert.equal(current.reload,true);
  const imported=gameStore(s);
  assert.equal(imported.UTProfile.read('turno.ledger').points,1400000);
  assert.equal(imported.UTProfile.read(solo).unlocked,2);
  const restored=controlPanel(imported);
  restored.click('Prima dell’importazione');
  restored.click('Ripristina e riavvia');
  assert.equal(gameStore(s).UTProfile.read('turno.ledger').points,55000);
});

test('Skanderbeg preview expires at 45 simulation seconds and cannot spend or grant anything',()=>{
  const s=storage({'turno.lek':'4800000','turno.adrenaline':'2'}),g=gameStore(s,true),before=[...s.values];
  const outcomes=[];
  const {game}=makeGame(g,'empty',{mode:'training',trial:true,onFinish:(won,stats)=>outcomes.push({won,stats})});
  game.prepareStage();
  assert.equal(game.state().trialSeconds,45);
  assert.equal(game.state().sword,true);
  assert.equal(game.setSword(false),false);
  assert.equal(game.buy('speed').ok,false);
  assert.equal(game.useAdrenaline(),false);
  assert.equal(game.state().overdriveIn,12);
  for(let i=0;i<719;i++)game.update(1/60);
  assert.equal(game.state().flaming,false);
  game.update(1/60);
  assert.equal(game.state().flaming,true);
  for(let i=720;i<1620;i++)game.update(1/60);
  assert.equal(game.state().flaming,false);
  for(let i=1620;i<2699;i++)game.update(1/60);
  assert.equal(outcomes.length,0);
  assert.ok(game.total>0);
  for(let i=0;i<5;i++)game.update(1/60);
  assert.equal(outcomes.length,1);
  assert.equal(outcomes[0].won,true);
  assert.equal(outcomes[0].stats.trialSeconds,0);
  assert.equal(outcomes[0].stats.earnedLek,0);
  assert.deepEqual([...s.values],before);
  game.dispose();
});

test('the first encounter delay is optional and can be skipped exactly once',()=>{
  const g=gameStore(storage(),true);
  const {game}=makeGame(g,'house',{mode:'arcade',level:1,openingDelay:11});
  for(let i=0;i<300;i++)game.update(1/60);
  assert.equal(game.state().alive,0);
  assert.equal(game.skipOpening(),true);
  assert.equal(game.skipOpening(),false);
  for(let i=0;i<60;i++)game.update(1/60);
  assert.ok(game.state().alive>0);
  game.dispose();
});

test('level 13 variant follows selection and host; interrupted rescue resets its timer and credits the right player',()=>{
  const g=gameStore(storage(),true);
  const list=g.ArcCombat.levels;
  assert.equal(list[12],72);
  assert.equal(g.UTProfile.write('turno.finale','B'),true);
  assert.equal(list[12],48);
  assert.equal(g.ArcCombat.coopQuota(13),58);
  for (const variant of ['A','B']) {
    for (const mode of ['coop','arcade']) {
      const {game,player,partner}=makeGame(g,'parliament',{mode,level:13,variant});
      const solo=variant==='A'?72:48;
      assert.equal(game.state().total,mode==='coop'?Math.round(solo*1.2):solo);
      if (mode==='coop') {
        partner.hp=0;
        for(let i=0;i<60;i++)game.update(1/60);
        partner.y+=2;
        game.update(1/60);
        partner.y=player.y;
        for(let i=0;i<119;i++)game.update(1/60);
        assert.equal(game.state().rescues,0);
        game.update(1/60);
        assert.equal(game.state().rescues,1);
        assert.equal(partner.hp,50);
        assert.equal(game.partnerState().mateRescues,1);
        player.hp=0;
        for(let i=0;i<121;i++)game.update(1/60);
        assert.equal(game.state().mateRescues,1);
        assert.equal(game.partnerState().rescues,1);
        assert.equal(game.state().rescues,1);
      }
      game.dispose();
    }
  }
});
