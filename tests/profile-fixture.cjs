'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = path.join(__dirname, '../build_apk/assets');
const solo = 'ultimo-turno.progress.1';
const pair = 'ultimo-turno.coop.progress.1';
const slots = ['turno.profile.2.a','turno.profile.2.b'];
function storage(initial={}) {
  const values = new Map(Object.entries(initial));
  return {
    values, blocked:false, writes:0,
    getItem:key=>values.get(key)??null,
    setItem(key,value) {
      if (this.blocked) throw new Error('quota full');
      this.writes++;
      values.set(key, String(value));
    }
  };
}
function load(g, scripts, automate=false) {
  for (const script of scripts) {
    const file = script + '.js';
    let code = fs.readFileSync(path.join(source,file),'utf8');
    // Simulate resolved encounters only in this VM, leaving spawn, stage,
    // movement, lift, quota, reward and completion logic on the original path.
    if (script === 'combat' && automate) {
      const marker='return {prepareStage,skipOpening,';
      assert.ok(code.includes(marker));
      code = code.replace(marker, marker+`
        resolveEncounter(enemy, guest) {
          const contact = makeContact();
          contact.at.copy(enemy.p);
          contact.direction.set(0,0,1);
          damage(enemy, enemy.hp, 'simulation', contact, null, null, 1, guest);
        },`);
    }
    vm.runInContext(code,g,{filename:file});
  }
}
function gameStore(localStorage = storage(), engine=false, automate=false) {
  const g = {
    btoa, atob, localStorage,
    performance:{now:()=>g.time}, time:0,
    console:{...console,warn(msg,...args) {
      if (!String(msg).includes('build/three')) console.warn(msg,...args);
    }}
  };
  g.window=g;
  g.self=g;
  vm.createContext(g);
  load(g,['profile']);
  if (engine) {
    load(g,['three','roster','boss-encounters','worlds','parliament','actor-data','combat'],automate);
    g.ArcActors = {
      create(look) {
        return {archetypeId:look.archetypeId,root:new g.THREE.Group(),dispose(){},update(){},setBossPhase(){},eyePosition:v=>v,eyeHeight:1.55};
      }
    };
  }
  return g;
}

function makeGame(g, kind, opts) {
  const scene=new g.THREE.Scene();
  const world=g.ArcWorld.create(kind,scene,{stage:kind==='parliament' ? opts.level-9 : 4});
  const player={...world.spawn,yaw:0,vy:0};
  const partner={...player,x:player.x+.8};
  const game=g.ArcCombat.create({scene, world, player, partner, ...opts});
  return {game,player,partner,world};
}

module.exports = {gameStore,storage,makeGame,solo,pair,slots};
