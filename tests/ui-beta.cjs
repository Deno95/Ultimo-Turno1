'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=require('node:path').resolve(__dirname, '../build_apk/assets')+'/';
let t=0;
class Target {
 constructor(){this.listeners={}}
 addEventListener(type,fn){(this.listeners[type]??=[]).push(fn)}
 fire(type,extra={}){
  const ev={type,target:this,pointerType:'touch',pointerId:5,clientX:0,clientY:0,preventDefault(){},...extra};
  for(const fn of this.listeners[type]||[])fn(ev);
  this['on'+type]?.(ev)
 }
}
class Element extends Target {
 constructor(type){
  super();this.tagName=type;this.hidden=false;this.children=[];this.style={setProperty(k,v){this[k]=v}};
  this.id='';this.dataset={}; this.attributes={};
  this.classes=new Set();
  this.classList={toggle:(cl,state)=>state?this.classes.add(cl):this.classes.delete(cl),add:cl=>this.classes.add(cl),remove:cl=>this.classes.delete(cl),contains:cl=>this.classes.has(cl)}
 }
 querySelectorAll(){return []}
 querySelector(selector){
  if(selector.startsWith('#'))return find(this,n=>n.id===selector.slice(1));
  if(selector.startsWith('.'))return find(this,n=>n.className?.split(' ').includes(selector.slice(1)));
  const field=selector.match(/^\[data-field="(.+)"\]$/);
  if(field)return find(this,n=>n.dataset.field===field[1]);
  throw Error('Unsupported selector '+selector)
 }
 get isConnected(){return this===document.body||!!this.parentElement?.isConnected}
 set textContent(value){this.text=String(value);this.replaceChildren()}
 get textContent(){return (this.text||'')+this.children.map(n=>n.textContent).join('')}
 get lastElementChild(){return this.children.at(-1)}
 get firstElementChild(){return this.children[0]}
 setAttribute(k,v){this.attributes[k]=String(v)}
 toggleAttribute(k,b){if(b)this.setAttribute(k,'');else this.removeAttribute(k)}
 removeAttribute(k){delete this.attributes[k]}
 getAttribute(k){return this.attributes[k]}
 append(...ns){for(let n of ns){if(typeof n!=='object')n=document.createTextNode(n);n.parentElement=this;this.children.push(n)}}
 prepend(n){n.parentElement=this;this.children.unshift(n)}
 replaceChildren(...ns){for(let c of this.children)c.parentElement=null;this.children=[];this.append(...ns)}
 remove(){const p=this.parentElement;if(!p)return;p.children.splice(p.children.indexOf(this),1);this.parentElement=null}
 getBoundingClientRect(){return {width:112,height:112,left:5,top:5}}
 click(){if(!this.disabled)this.fire('click')}
 focus(){}
 getAnimations(){return []}
}
function find(root,pred){
 if(pred(root))return root;
 for(let child of root.children){const found=find(child,pred);if(found)return found}
}
const $=id=>find(document.body,n=>n.id===id);
const document=Object.assign(new Target(),{
 body:new Element('body'),getElementById:$,createElement:n=>new Element(n),createTextNode:t=>{const n=new Element('#text');n.textContent=t;return n},
 querySelectorAll:()=>[]
});
const html=fs.readFileSync(src+'index.html','utf8').split('<body')[1];
let parent=document.body;
for(const [,slash,tag,attributes] of html.matchAll(/<(\/?)(\w+)([^>]*)>/g)){
 if(tag==='body'||tag==='html')continue;
 if(slash){assert.equal(parent.tagName,tag);parent=parent.parentElement;continue}
 const n=new Element(tag);
 n.id=attributes.match(/\bid="([^"]+)"/)?.[1]||'';
 n.hidden=attributes.includes(' hidden');n.dataset.icon=attributes.match(/data-icon="([^"]+)"/)?.[1];parent.append(n);
 if(!['br','img','input'].includes(tag)&&!attributes.endsWith('/'))parent=n;
}
const storage=new Map([['turno.lek','10000000'],['turno.owned','["mp5"]']]);
const window=Object.assign(new Target(),{navigator:{},performance:{now:()=>t},document,matchMedia:()=>({matches:false}),Intl,structuredClone,TextEncoder,TextDecoder,Map,btoa,atob,
  setTimeout:()=>1,clearTimeout(){},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  UTHeroPreview:{show(h){this.last=h},hide(){this.last=null},edit(d){this.draft={...d}}},
  ArcGame:{performance:()=>({profile:'medium',fps:53,frames:1240,seconds:22,p95Ms:35,over40Ms:100,worstMs:80})}});
window.window=window;window.TurnoLAN={};window.UTRelay={available:()=>true};
const ctx=vm.createContext(window);
for(let f of ['three','roster','custom-hero','profile','actor-data','zones','combat','checkpoints','campaign-stills','campaign','wave-hud','ui'])vm.runInContext(fs.readFileSync(src+f+'.js','utf8'),ctx,{filename:f+'.js'});
const ui=window.ArcUI;
const click=id=>{assert.ok($(id),'Missing '+id);$(id).click()};
let lastReq,pauses=0,tries=0,replays=0;
const roster=[
 {id:'edo',active:true,name:'Edo Ramo',world:1,unlocked:true},
 {id:'salo',name:'Salo Beriso',world:2,unlocked:false},
 {id:'aaron',name:'Aron Velaj',world:3,unlocked:false},
 {id:'skanderbeg',price:7000000,world:0,sword:true,name:'Skanderbeg',unlocked:false},
 {id:'custom',price:5000000,world:0,name:'Personalizzato',unlocked:false}
];
ui.init({
 start(req){
  lastReq=req;if(req.mode==='arcade')ui.showLoading(req.world,req.level);
  ui.showGame();
 },
 pause:()=>pauses++,stageRecord:l=>l===1?950:0,
 campaignCompleted:()=>true,replayEnding:()=>replays++,retry:()=>tries++,
 createHero(design){
  const result=window.ArcEconomy.createHero(design);
  if(result.ok){
   roster.find(h=>h.id==='custom').unlocked=true;
   ui.setHeroes(roster);
  }
  return result
 },
 shopStatus:()=>window.ArcCombat.menuStore.status(),
 menu:()=>ui.openMenu(),coopLeave:()=>ui.openMenu()
});
ui.setHeroes(roster);
ui.openMenu();click('homeContinue');assert.equal(ui.screen,'play');assert.equal(lastReq.level,1);
t=1100;ui.updateHUD({remaining:10});assert.equal($('lessonTip').textContent,'Muovi il joypad');
$('joy').fire('pointerdown');assert.equal($('lesson').hidden,true);$('joy').fire('pointerup');
t=8100;ui.updateHUD({});assert.equal($('lessonTip').textContent,'Trascina per guardare');
$('lookzone').fire('pointerdown');$('lookzone').fire('pointermove',{clientX:6});$('lookzone').fire('pointerup');
assert.equal($('lesson').hidden,true);
t=19200;ui.updateHUD({});assert.equal($('lessonTip').textContent,'Tocca Rotola per schivare');
$('rollBtn').fire('pointerdown');$('rollBtn').fire('pointerup');assert.equal($('lesson').hidden,true);
for(let hz of [30,60,120]){
 for(let i=0;i<50;i++){
  t+=1000/hz;
  $('fire').fire('pointerdown');$('fire').fire('pointerup');
  assert.equal(ui.input.fire,false);assert.equal(ui.input.attackTap,true);
  ui.input.attackTap=false;
 }
}
$('fire').fire('pointerdown');$('fire').fire('pointercancel');assert.equal(ui.input.attackTap,false);
$('fire').fire('pointerdown');assert.equal(ui.input.fire,true);window.fire('blur');assert.equal(pauses,1);assert.equal(ui.input.fire,false);assert.equal(ui.input.attackTap,false);
ui.showGame();ui.finish(true,{score:950,prevRecord:500,kills:10,earnedLek:250000,spentLek:100000});
assert.match($('panelBody').textContent,/Nuovo record/);assert.match($('panelBody').textContent,/250.000 Lek/);
ui.finish(true,{saved:false,level:2});assert.match($('panelBody').textContent,/non salvato/);assert.ok(!$('nextBtn'));click('retryBtn');assert.equal(tries,1);
ui.openMenu();click('homeSettings');assert.match($('panelBody').textContent,/Salvataggi/);assert.match($('panelBody').textContent,/53 fps/);
assert.equal(ui.shipMotion(),true);
$('shipMotion').checked=false;
$('shipMotion').fire('change');
assert.equal(ui.shipMotion(),false);
assert.equal(window.UTProfile.read('turno.settings').shipMotion,false);
ui.back();
click('homeHeroes');
const card=id=>find($('heroChoices'),n=>n.dataset.hero===id);
assert.match(card('edo').textContent,/100 HP/);
assert.match(card('salo').textContent,/110 HP · \+10%/);
assert.match(card('aaron').textContent,/115 HP · \+15%/);
assert.match(card('skanderbeg').textContent,/250 HP/);
card('custom').click();
assert.equal(window.UTHeroPreview.last.id,'custom');
assert.equal(window.UTHeroPreview.last.unlocked,false);
assert.match($('panelBody').textContent,/5\.000\.000 Lek/);
click('openCreator');
assert.equal(ui.screen,'customHero');
click('customReview');
assert.match($('panelBody').textContent,/Aspetto definitivo/);
ui.back();
assert.ok($('customReview'));
ui.back();
assert.equal(ui.screen,'heroes');
assert.equal(window.ArcEconomy.points,10000000);
card('custom').click();click('openCreator');
const build=$('panelBody').querySelector('[data-field="build"]');
find(build,n=>n.dataset.value==='2').click();
click('customReview');
const confirm=$('customConfirm');
confirm.click();confirm.click();
assert.equal(ui.screen,'heroes');
assert.equal(window.ArcEconomy.points,5000000);
assert.equal(window.ArcEconomy.customHero.build,2);
card('custom').click();
assert.ok(!$('openCreator'));
ui.back();
click('homeStore');
find($('panelBody'),n=>n.dataset.storeTab==='POTENZIAMENTI').click();
assert.equal($('upgradeItem').value,'pistol');
const buy=key=>find($('panelBody'),n=>n.dataset.gear===key);
for(let i=0;i<3;i++){
 t+=400;
 const action=buy('damage');
 action.click();action.click();
 buy('damage').click();
 assert.equal(window.ArcEconomy.gearStats('pistol')[0].level,i+1);
}
assert.equal(buy('damage').disabled,true);
assert.equal(window.ArcEconomy.points,3200000);
$('upgradeItem').value='mp5';$('upgradeItem').fire('change');
for(const key of ['rate','reload']){
 t+=400;
 buy(key).click();
 assert.equal(window.ArcEconomy.gearStats('mp5').find(item=>item.id===key).level,1);
}
assert.equal(window.ArcEconomy.points,2600000);
assert.equal(window.ArcEconomy.gearStats('mp5')[0].level,0);
click('storeDone');
click('homeHeroes');find($('heroChoices'),n=>n.dataset.hero==='skanderbeg').click();click('trySkanderbeg');
assert.equal(lastReq.trial,true);ui.updateHUD({trial:true,weapon:'sword',trialSeconds:32});
assert.equal($('hpValue').textContent,'250/250');
ui.updateHUD({hp:125,maxHp:250});
assert.equal($('hpBar').style.transform,'scaleX(0.5)');
assert.equal($('healthMeter').getAttribute('aria-valuemax'),'250');
assert.equal($('hpValue').textContent,'125/250');
assert.equal($('countValue').textContent,'32 s');assert.equal($('lesson').hidden,false);
click('pauseBtn');assert.equal($('pauseStore'),undefined);assert.equal($('pauseHeroToggle'),undefined);click('resumeBtn');
ui.finish(true,{trial:true});click('trialAgain');assert.equal(ui.screen,'play');
ui.finish(true,{trial:true});click('returnHeroes');assert.equal(ui.screen,'heroes');ui.back();
click('homeTraining');$('practiceGuide').checked=true;click('startBtn');t+=1300;ui.updateHUD({});assert.equal($('lesson').hidden,false);click('skipLesson');assert.equal($('lesson').hidden,true);
ui.openMenu();ui.setProgress(13);click('homeArcade');click('replayEnding');assert.equal(replays,1);
ui.openMenu();click('homeContinue');ui.updateHUD({level:13,bossName:'Idramo',bossHp:120,bossMaxHp:250,rivalName:'Saliveriscia',rivalHp:10,rivalMaxHp:250});assert.equal($('bossName').textContent,'◆ Idramo');
ui.updateHUD({rivalHp:0});assert.equal($('bossPhase').textContent,'FURIA');
ui.finish(true,{level:13});click('replayEnding');assert.equal(replays,2);
ui.openMenu();click('homeCoop');click('coopJoin');$('coopCode').value='0123 4567';$('coopCode').fire('input');assert.equal($('coopCode').value,'01234567');click('coopConnect');
ui.coopStatus('connected',{level:13,variant:'B'});ui.showLoading('parliament',13);ui.showGame();
ui.updateHUD({mateDown:false,mateMaxHp:200,mateHp:150});
assert.match($('mateInfo').textContent,/150\/200/);
assert.equal($('mateBar').style.transform,'scaleX(0.75)');
ui.updateHUD({level:13,mateDown:true,aidStatus:'up',aidDistance:10,aidBearing:2,mateFloor:3});
assert.equal($('rescueHint').textContent,'↑ Sali · P3');
ui.updateHUD({mateDown:true,mateRevive:.25});assert.equal($('reviveSeconds').textContent,'Resta vicino · 1,5 s');
ui.updateHUD({mateDown:false,mateRevive:0,mateMaxHp:200,mateHp:100});
assert.equal($('mateBar').style.transform,'scaleX(0.5)');
assert.match($('mateInfo').textContent,/100\/200/);
ui.coopStatus('reconnecting',{seconds:30});assert.equal($('reconnect').hidden,false);assert.equal(ui.screen,'play');assert.ok('inert' in $('interface').attributes);
$('fire').fire('pointerdown');assert.equal(ui.input.fire,false);
ui.coopStatus('reconnecting',{seconds:20});assert.equal($('reconnectTime').textContent,'20 s');
ui.coopStatus('restored',{});assert.equal($('reconnect').hidden,true);assert.ok(!('inert' in $('interface').attributes));
ui.finish(true,{mode:'coop',level:2,kills:18,personalKills:10,mateKills:8,rescues:2,mateRescues:1,saved:false});assert.match($('panelBody').textContent,/2 soccorsi/);assert.match($('panelBody').textContent,/non salvato/);assert.ok($('coopNext'));
ui.coopStatus('reconnecting',{seconds:12});ui.coopStatus('closed','Problema di rete');assert.equal($('reconnect').hidden,true);assert.equal(ui.screen,'coopResult');click('coopRetry');assert.equal(ui.screen,'coop');
ui.coopStatus('reconnecting',{seconds:10});click('leaveReconnect');assert.equal($('reconnect').hidden,true);assert.equal(ui.screen,'coop');
console.log('PASS: hero stats, editor, single purchase, upgrades, motion, tutorial, 150 short taps, pause/cancel, trial, saved:false, recap, settings/profile, replay, variant, co-op, rescue, reconnect.');

// Exercise upgrades after the original checks, without changing their balance.
ui.openMenu();
const profile=window.UTProfile;
const funds=profile.read('turno.ledger');
assert.equal(profile.write('turno.ledger',{...funds,points:100000000,skanderbeg:true,owned:[...funds.owned,'m249']}),true);
assert.equal(window.ArcEconomy.points,100000000);
roster.find(h=>h.sword).unlocked=true;
for(const h of roster)h.active=!!h.sword;
ui.setHeroes(roster);
click('homeHeroes');
card('salo').click();
assert.ok($('boostHero').disabled);
card('skanderbeg').click();
click('boostHero');
assert.ok($('technique2').disabled);
assert.ok($('technique3').disabled);
click('technique1');click('cancelPurchase');
assert.equal(window.ArcEconomy.points,100000000);
for(let rank=1;rank<=3;rank++){
 click('technique'+rank);
 const purchase=$('confirmPurchase');
 purchase.click();purchase.click();
 assert.equal(window.ArcEconomy.points,100000000-rank*3000000);
 assert.equal(profile.skTier(),rank);
 assert.ok($('technique'+rank).disabled);
}
ui.back();
for(const h of roster)h.active=h.id==='edo';
ui.setHeroes(roster);
click('boostHero');
for(let rank=1;rank<=4;rank++){
 click('boost-damage');click('confirmPurchase');
 assert.equal(profile.boosts('edo').damage,rank);
}
assert.ok($('boost-damage').disabled);
assert.equal(window.ArcEconomy.points,85000000);
ui.back();ui.back();
click('homeStore');
if(!$('upgradeItem'))find($('panelBody'),n=>n.dataset.storeTab==='POTENZIAMENTI').click();
assert.equal($('sawCharge'),undefined);
$('upgradeItem').value='m249';$('upgradeItem').fire('change');
click('sawCharge');click('confirmPurchase');
assert.equal(window.ArcEconomy.points,35000000);
assert.equal(profile.sawArmed(),false);
click('sawCharge');
assert.equal(profile.sawArmed(),true);
click('sawCharge');
assert.equal(profile.sawArmed(),false);
click('sawCharge');t+=400;
buy('damage').click();
assert.equal(window.ArcEconomy.points,34700000);
assert.equal(profile.consumeSaw(),true);
assert.equal(profile.consumeSaw(),false);
assert.equal(profile.skTier(),3);
assert.equal(profile.boosts('edo').damage,4);
console.log('PASS: locked hero preview, sequential sword mastery, confirmation, hero ranks, single-use charge and gear balance.');
ui.openMenu();click('homeCoop');
click('coopSize4');
assert.match($('coopRules').textContent,/32 zombie/);
click('coopHost');
ui.coopStatus('waiting',{online:true,level:1,count:4,joined:2,codes:['11112222','22223333','33334444'],taken:[true,false,false]});
assert.equal($('coopRoomCode').textContent,'Pronto ✓');
assert.equal($('coopRoomCode2').textContent,'3333 4444');
ui.coopStatus('lobby',{level:1,joined:3,count:4});
assert.match($('panelBody').textContent,/3 \/ 4/);
click('coopCancel');click('coopSize3');assert.match($('coopRules').textContent,/22 zombie/);
click('coopLocal');click('coopHost');
ui.coopStatus('waiting',{online:false,ip:'192.168.10.8',level:1,count:3,joined:1,codes:['11112222'],taken:[false,false]});
assert.equal($('coopRoomCode').textContent,'1111 2222');
assert.equal($('coopRoomIP').textContent,'192.168.10.8');
console.log('PASS: shared local code, individual online invitations, 3/4-player lobby');

// A checkpoint retains its old progress ID in both campaigns. A single
// selection board shows the correct route, title, action and save state.
ui.openMenu();ui.setProgress(2);ui.setCoopProgress(1);
assert.match($('continueWorld').textContent,/2\/3.*Via del Porto/);
click('homeContinue');
assert.equal(lastReq.level,2);
assert.equal($('loadingWorld').textContent,'Via del Porto');
ui.updateHUD({mode:'arcade',level:2,world:'house',room:'Via del Porto',exitRequired:true,exitDistance:14,wave:2});
assert.match($('levelTag').textContent,/2\/3/);
assert.equal($('countLabel').textContent,'Raggiungi il porto');
ui.checkpoint(3,true);
assert.match($('banner').textContent,/3\/3.*Porto/);
ui.checkpoint(3,false);
assert.doesNotMatch($('banner').textContent,/non riuscito/,'Duplicate checkpoint notice');
ui.openMenu();click('homeArcade');
const choice=(name,value)=>find($('panelBody'),e=>e.dataset[name]===String(value));
assert.equal(choice('level',3).disabled,true);
choice('world','office').click();
assert.equal($('startBtn').disabled,true);
assert.equal(choice('level',7).disabled,true);
ui.setProgress(13);
for(const c of window.UTChapters.all){
 ui.openMenu();click('homeArcade');choice('world',c.kind).click();
 const b=choice('level',c.level);assert.equal(b.disabled,false);b.click();
 assert($('stageView').textContent.includes(c.title));
 assert($('stageView').textContent.includes(c.objective));
 assert.equal(choice('level',c.level).getAttribute('aria-pressed'),'true');
 assert.equal(!!$('replayEnding'),c.duel);
 click('startBtn');
 assert.equal(lastReq.level,c.level);
 assert.equal(lastReq.world,c.kind);
 assert.equal($('stageView'),undefined);
}
ui.openMenu();click('homeCoop');click('coopStage');
assert($('coopLevel2').disabled);
assert($('coopWorld1').disabled);
ui.back();ui.setCoopProgress(8);click('coopSize4');click('coopStage');
assert($('stageView').textContent.includes('Centro dati'));
assert($('stageView').textContent.includes('4 giocatori'));
assert($('stageView').textContent.includes(window.ArcCombat.coopQuota(8,undefined,4)+' zombie'));
assert($('coopLevel9').disabled);
click('coopLevel7');click('coopSelect');
assert.equal($('stageView'),undefined);
assert.match($('coopStage').textContent,/Scalo merci/);
ui.coopStatus('connected',{level:7,variant:'A',count:4});ui.showGame();
ui.checkpoint(8,false);
assert.match($('banner').textContent,/Salvataggio non riuscito/);
assert.match($('banner').textContent,/Centro dati/);
console.log('PASS: all campaign checkpoints, locked progress, HUD, loading, finale, co-op routing and save notice.');

// Visible telemetry is restricted to Internet sessions. The pause menu
// reflects the owner's acknowledgement, never a local guess.
for(const [rtt,state] of [[0,'waiting'],[78,'good'],[146,'fair'],[257,'slow']]){
 window.UTRelay.stats=()=>({connections:3,ready:3,server:false,rtt,resumes:0});
 t+=1000;ui.updateHUD({});
 assert.equal($('netQuality').hidden,false);
 assert.equal($('netQuality').dataset.quality,state);
 assert.equal($('netTime').textContent,rtt?rtt+' ms':'—');
}
ui.openPause(true);
assert($('resumeBtn').disabled&&$('backBtn').disabled);
ui.confirmPause({owner:1,mine:false,canResume:false,recovering:false});
assert.match($('pauseInfo').textContent,/Messo in pausa dall’altro giocatore/);
assert.match($('pauseNetwork').textContent,/Risposta più lenta 257 ms · Riserva pronta/);
assert($('resumeBtn').disabled&&$('backBtn').disabled);
assert.equal(ui.back(),true);
assert.equal(ui.screen,'pause');
ui.confirmPause({owner:0,mine:true,canResume:false,recovering:true});
assert($('resumeBtn').disabled);
ui.confirmPause({owner:0,mine:true,canResume:true,recovering:false});
assert(!$('resumeBtn').disabled&&!$('backBtn').disabled);
assert.match($('pauseInfo').textContent,/Solo tu/);
ui.confirmPause({pendingResume:true});
assert($('resumeBtn').disabled);
window.UTRelay.stats=()=>null;
ui.showGame();
assert.equal($('netQuality').hidden,true);
ui.openMenu();assert(!$('backBtn').disabled);
console.log('PASS: shared pause owner, remote notice, recovery lock, Internet RTT and LAN.');
