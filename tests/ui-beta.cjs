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
  super();this.tagName=type;this.hidden=false;this.children=[];this.style={};
  this.id='';this.dataset={}; this.attributes={};
  this.classes=new Set();
  this.classList={toggle:(cl,state)=>state?this.classes.add(cl):this.classes.delete(cl),add:cl=>this.classes.add(cl),remove:cl=>this.classes.delete(cl),contains:cl=>this.classes.has(cl)}
 }
 querySelectorAll(){return []}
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
const storage=new Map();
const window=Object.assign(new Target(),{navigator:{},performance:{now:()=>t},document,matchMedia:()=>({matches:false}),Intl,structuredClone,TextEncoder,TextDecoder,Map,btoa,atob,
  setTimeout:()=>1,clearTimeout(){},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  ArcEconomy:{points:1450000,format:n=>Math.round(n).toLocaleString('it-IT')+' Lek'},
  ArcGame:{performance:()=>({profile:'medium',fps:53,frames:1240,seconds:22,p95Ms:35,over40Ms:100,worstMs:80})}});
window.window=window;window.TurnoLAN={};window.UTRelay={available:()=>true};
const ctx=vm.createContext(window);
for(let f of ['roster','profile','campaign-stills','campaign','wave-hud','ui'])vm.runInContext(fs.readFileSync(src+f+'.js','utf8'),ctx,{filename:f+'.js'});
const ui=window.ArcUI;
const click=id=>{assert.ok($(id),'Missing '+id);$(id).click()};
let lastReq,pauses=0,tries=0,replays=0;
ui.init({
 start(req){
  lastReq=req;if(req.mode==='arcade')ui.showLoading(req.world,req.level);
  ui.showGame();
 },
 pause:()=>pauses++,stageRecord:l=>l===1?950:0,
 campaignCompleted:()=>true,replayEnding:()=>replays++,retry:()=>tries++,
 menu:()=>ui.openMenu(),coopLeave:()=>ui.openMenu()
});
ui.setHeroes([{id:'edo',active:true,name:'Edo Ramo',world:1,unlocked:true},{id:'skanderbeg',price:7000000,world:0,sword:true,name:'Skanderbeg',unlocked:false}]);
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
ui.openMenu();click('homeSettings');assert.match($('panelBody').textContent,/Salvataggi/);assert.match($('panelBody').textContent,/53 fps/);ui.back();
click('homeHeroes');find($('heroChoices'),n=>n.dataset.hero==='skanderbeg').click();click('trySkanderbeg');
assert.equal(lastReq.trial,true);ui.updateHUD({trial:true,weapon:'sword',trialSeconds:32});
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
ui.updateHUD({level:13,mateDown:true,aidStatus:'up',aidDistance:10,aidBearing:2,mateFloor:3});
assert.equal($('rescueHint').textContent,'↑ Sali · P3');
ui.updateHUD({mateDown:true,mateRevive:.25});assert.equal($('reviveSeconds').textContent,'Resta vicino · 1,5 s');
ui.coopStatus('reconnecting',{seconds:30});assert.equal($('reconnect').hidden,false);assert.equal(ui.screen,'play');assert.ok('inert' in $('interface').attributes);
$('fire').fire('pointerdown');assert.equal(ui.input.fire,false);
ui.coopStatus('reconnecting',{seconds:20});assert.equal($('reconnectTime').textContent,'20 s');
ui.coopStatus('restored',{});assert.equal($('reconnect').hidden,true);assert.ok(!('inert' in $('interface').attributes));
ui.finish(true,{mode:'coop',level:2,kills:18,personalKills:10,mateKills:8,rescues:2,mateRescues:1,saved:false});assert.match($('panelBody').textContent,/2 soccorsi/);assert.match($('panelBody').textContent,/non salvato/);assert.ok($('coopNext'));
ui.coopStatus('reconnecting',{seconds:12});ui.coopStatus('closed','Problema di rete');assert.equal($('reconnect').hidden,true);assert.equal(ui.screen,'coopResult');click('coopRetry');assert.equal(ui.screen,'coop');
ui.coopStatus('reconnecting',{seconds:10});click('leaveReconnect');assert.equal($('reconnect').hidden,true);assert.equal(ui.screen,'coop');
console.log('PASS: tutorial, 150 short taps, pause/cancel, trial, saved:false, recap, settings/profile, replay, variant, co-op, rescue, reconnect.');
