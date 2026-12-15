'use strict';
const assert=require('node:assert/strict');
global.THREE=require('../build_apk/assets/three.js');
require('../build_apk/assets/worlds.js');
for(const n of [2,3,4]){
 const w=ArcWorld.create('office',new THREE.Scene()),f=w.lift;
 const players=Array.from({length:n},(_,i)=>({x:0,y:0,z:i===n-1?-8:-13,hp:100,vy:0}));
 w.bindCoopPartner(players[1],players.slice(1));w.unlockLift(1);
 const run=ticks=>{while(ticks--)w.update(.025,players)};
 run(24);assert.equal(f.waitingMate,true);
 players[n-1].z=-13;run(28);assert.equal(f.riders.filter(Boolean).length,n);
 assert(w.validScene(w.sceneFrame()));assert.equal(w.sceneFrame()[4][8],(1<<(n-1))-1);
 run(120);assert.equal(w.activeStage,1);assert.equal(f.riding,false);
 for(const p of players)assert.equal(w.floorIndexAt(p.y),1);
 assert.equal(new Set(players.map(p=>p.x)).size,n);
 w.dispose();console.log(n,'riders OK');
}
