(() => {
 'use strict';
 const $ = id => document.getElementById(id);
 const icons = {
  sword:'<path d="M7.3 13.7 17.8 3.2l3.7-.7-.7 3.7L10.3 16.7m-5-5 7 7M8.8 15.2 4.5 19.5M2.8 18.5l2.7 2.7"/>',
  wave:'<path d="m6 11 7 7M9.5 14.5l-6 6M2 19l3 3m2.5-9.5 10-10 3.75-.55-.55 3.75-10 10M2 12a12 12 0 0 1 10-10M12 22a12 12 0 0 0 10-10"/>',
  helm:'<path d="M5 14c0-4.4 3.1-7 7-7s7 2.6 7 7v5l-3.5 2-1.6-5.8M5 19l3.5 2 1.6-5.8M4 13h16M8 3l2.8 1.2L12 7l1.2-2.8L16 3M5 14l5 1 2-1 2 1 5-1M12 14v4"/>',
  flame:'<path d="M12 22c-4 0-7.5-2.9-7.5-7.3 0-3.1 1.8-6.1 3.7-7.8-.2 2.2.6 3.2 1.8 3.7 2.5-2.2 3.1-5.9 1.1-9.1C17 4.3 20 9.6 19.5 15c-.4 3.8-3.4 7-7.5 7Z"/><path d="M10 21c-1.5-3.2 1.3-4.8 2.2-7.2 2 2.2 3.1 4.6 1.8 7.2"/>',
  roll:'<path d="M5 10a8 8 0 1 1 1.4 7M2 6l3 5 5-3M8 16l2-3 3 2 3-4"/><circle cx="11" cy="9" r="1.6"/>',
  arcade:'<path d="M5 8h14l2 11-2 1-4-4H9l-4 4-2-1 2-11Z"/><path d="M7 11v4m-2-2h4"/><circle cx="15" cy="12" r="1"/><circle cx="18" cy="15" r="1"/>',
  city:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/>',
  training:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="m12 12 7-7"/>',
  figure:'<circle cx="12" cy="8" r="3.4"/><path d="M5 21v-2a7 7 0 0 1 14 0v2M3 8V4h4m10 0h4v4"/>',
  figures:'<circle cx="9" cy="8" r="3"/><path d="M3 19a6 6 0 0 1 12 0m0-14a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5"/>',
  heading:'<path d="m12 2 7.5 18-7.5-4-7.5 4Z"/>',
  arrow:'<path d="M4 12h15m-5-5 5 5-5 5"/>',back:'<path d="m10 5-7 7 7 7M4 12h17"/>',
  settings:'<path d="M4 7h8m5 0h3M4 17h3m5 0h8"/><circle cx="14.5" cy="7" r="2.5"/><circle cx="9.5" cy="17" r="2.5"/>',
  house:'<path d="m3 11 9-8 9 8M5 10v10h14V10m-9 10v-6h4v6"/>',
  ship:'<path d="M3 13 12 9l9 4-3 6M6 19l-3-6m4-2V6h10v5M10 6V3h4v3M2 20q3 2 5 0 2 2 5 0 3 2 5 0 3 2 5 0"/>',
  parliament:'<path d="M2 9h20L12 3 2 9Zm3 3v6m5-6v6m4-6v6m5-6v6M3 21h18"/>',
  office:'<path d="M5 21V4h12v17m0-11h3v11M3 21h19M8 8h1m3 0h1m-5 4h1m3 0h1m-5 4h1m3 0h1"/>',
  empty:'<path d="m12 3 9 5-9 5-9-5 9-5ZM3 8v9l9 5 9-5V8m-9 5v9"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="3"/>',play:'<path d="m7 4 13 8-13 8Z"/>',
  loadout:'<path d="M3 9h18v11H3zM8 9V6h8v3M3 13h18m-11 0v2h4v-2"/>',
  aim:'<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1"/>',
  life:'<path d="M12 20 4 12a5 5 0 0 1 8-6 5 5 0 0 1 8 6Z"/>',
  ammo:'<path d="M6 18V8l2-4 2 4v10Zm8 0V8l2-4 2 4v10ZM5 20h14"/>',
  close:'<path d="m6 6 12 12m0-12L6 18"/>',lock:'<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  check:'<path d="m4 12 5 5L20 6"/>',exit:'<path d="M12 4H4v16h8m-1-8h10m-4-4 4 4-4 4"/>',
  retry:'<path d="M4 12a8 8 0 1 1 2 6m-2-6 0-7m0 7h7"/>',
  trail:'<path d="M3 18c6 0 3-12 9-12s2 12 9 12"/><circle cx="3" cy="18" r="1.5"/><circle cx="21" cy="18" r="1.5"/>',
  plus:'<path d="M12 4v16M4 12h16"/>',
  food:'<path d="M2 17h20M4 15a8 8 0 0 1 16 0M12 7V4m-2 0h4M5 20h14"/>',
  cart:'<path d="M3 4h3l2.5 11h10L21 8H7.2"/><circle cx="10" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
  coin:'<circle cx="12" cy="12" r="8"/><path d="M14.5 9.2c-.6-.8-1.5-1.2-2.6-1.2-1.6 0-2.6.8-2.6 2s1 1.6 2.6 2c1.7.4 2.7.9 2.7 2.1s-1.1 2-2.7 2c-1.2 0-2.2-.5-2.8-1.3M12 6.5v11"/>',
  shield:'<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6Z"/>',flag:'<path d="M5 21V4m1 1c6-4 7 4 14 0v9c-7 4-8-4-14 0"/>'
 };
 const datasets = {
  tirana:['Tirana','Open World','city'],
  house:['Casa','Dalle stanze della villa al giardino recintato.','house'],
  ship:['Nave','Dalla stiva al ponte scoperto, fino a prua.','ship'],
  office:['Compagnia','Sala macchine, server farm e laboratorio attico.','office'],
  parliament:['Parlamento','Dall’aula ai corridoi, fino alla strada e agli accessi esterni.','parliament'],
  empty:['Spazio vuoto','Piano libero con passaggio alla seconda zona.','empty']
 };
 const maps=['house','ship','office','parliament'],firstLevel=[1,4,7,10];
 const totals=window.ArcCombat?.levels||[10,20,30,35,40,45,50,55,60,60,64,68,72];
 const chapter=n=>window.UTChapters?.get(n);
 const stopLabel=c=>c.duel?'Duello finale':'Checkpoint '+c.part+'/3';
 const travelTitle=n=>chapter(n)?.title||('Livello '+n);
 const chambers=['Aula e tribuna','Aule interne e corridoi','Strada e ingressi esterni','La seduta finale'];
 const gunNames={sword:'Spada',pistol:'Pistola',ak:'AK-47',launcher:'Lanciagranate',shotgun:'Shotgun',
  mp5:'MP5-SD',m870:'M870',python:'Python .44',scar:'SCAR-H',barrett:'Barrett M82',m249:'M249 SAW'};
 const gunOrder=(window.ArcCombat?.order||Object.keys(gunNames)).filter(id=>id!=='sword');
 const fmt=n=>window.ArcEconomy.format(Number(n)||0);
 const copy = o => ({...o});
 const limit = (v,lo,hi) => Math.min(hi,Math.max(lo,v));
 const read=(key,fallback)=>window.UTProfile.read('turno.'+key,fallback);
 const write=(key,val)=>window.UTProfile.write('turno.'+key,val);
 const rawSettings=read('settings',{})||{};
 // Previous builds also saved 'high' after an unrelated sensitivity change.
 // Keep explicit low power choices. The new marker distinguishes manual high.
 const labels={minimal:'Molto bassa',low:'Bassa',medium:'Media',high:'Alta'};
 const preference=rawSettings.quality;
 const config={sensitivity:limit(Number(rawSettings.sensitivity)||1,.45,1.9),leftHanded:!!rawSettings.leftHanded,
  shipMotion:rawSettings.shipMotion!==false,
  quality:preference==='minimal'||preference==='low'||preference==='medium'||preference==='high'&&rawSettings.qualityVersion===2?preference:'auto'};
 let autoQuality='';
 function saveSettings(){write('settings',{...config,qualityVersion:2})}
 let cb={},screen='boot',setupMode='arcade',world='house',level=1,maxLevel=1,settingsFrom='home',noticeTimer=0;
 let game={mode:'training',level:1,room:'',hp:100,weapon:'pistol',weapons:['pistol'],ammo:Infinity};
 let shownHp=null,shownMaxHp=null,seenPickup=0,pickupTimer=0,weaponSignature='';
 let heroRoster=[
  {id:'edo',name:'Edo Ramo',world:1,unlocked:true,active:true,lockText:'Sbloccato'},
  {id:'salo',name:'Salo Beriso',world:2,unlocked:false,active:false,lockText:'Sblocca al Mondo 2'},
  {id:'aaron',name:'Aron Velaj',world:3,unlocked:false,active:false,lockText:'Sblocca al Mondo 3'}
 ];
 const selectedHero=()=>heroRoster.find(h=>h.active);
 const swordSelected=()=>!!selectedHero()?.sword;
 const swordReady=()=>game.weapon==='sword';
 const statsFor=hero=>window.ArcCombat?.heroStats?.(hero?.id)||{maxHp:hero?.maxHp||100,bonus:hero?.bonus||0};
 const strikeCount=window.UTSword?.count??4,waveRange=(window.UTSword?.waveRange??15)+' m';
 const progression=window.UTProfile;
 const waveTip=(tier=progression.skTier())=>tier===3?'Ogni colpo lancia onde d’urto fino a '+waveRange+'.':
  tier?'Il quarto colpo lancia due onde d’urto fino a '+waveRange+'.':
  'Al quarto colpo, un fendente diagonale lancia un’onda d’urto fino a '+waveRange+'.';
 let buyFrom='heroes';
 const input={x:0,y:0,lookX:0,lookY:0,fire:false,attackTap:false,sprint:false,joystickEdge:false,roll:false}, keys=new Set();
 const rollTouch={id:null};
 const joyState={id:null,x:0,y:0}, drag={id:null,x:0,y:0}, fireTouch={id:null,x:0,y:0};
 let fireKey=false,armed=false,persistControls=false,bulletCam=false;
 let storeFrom='pause',storeTab='ARMI',upgradeItem='pistol',lastUpgrade=null;
 let lastCheckpoint=null,bannerTimer=0;const bannerQueue=[];
 function icon(name){
  const i=document.createElement('i');i.dataset.icon=name;i.setAttribute('aria-hidden','true');
  makeIcon(i);return i
 }
 function makeIcon(el){
  const path=icons[el.dataset.icon];if(path)el.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>'
 }
 document.querySelectorAll('i[data-icon]').forEach(makeIcon);
 function el(tag,cl,txt){
  const n=document.createElement(tag);if(cl)n.className=cl;if(txt!==undefined)n.textContent=txt;return n
 }
 function button(txt,cls,fn,id){
  const b=el('button',cls,txt);b.type='button';if(id)b.id=id;b.addEventListener('click',fn);return b
 }
 function withIcon(b,id){b.prepend(icon(id));return b}
 function notice(text){
  const n=$('notice');clearTimeout(noticeTimer);n.textContent=text;n.hidden=false;noticeTimer=setTimeout(()=>{n.hidden=true},2600)
 }
 // Short toasts at the top centre for unlocks, ammo and overdrive. Kept in a
 // small queue so bursts of events do not hide each other.
 function banner(text){
  if(!text)return;
  const passage=String(text).startsWith('Obiettivo:')||String(text).includes('Ascensore');
  if(passage){
   // The door opening and a weapon unlock can occur on the very same tick.
   clearTimeout(bannerTimer);
   bannerTimer=0;
   bannerQueue.length=0;
   text=text.replace('Obiettivo: ','').replace(' -> ',' · ');
  }
  if(bannerQueue.length>=4)bannerQueue.shift();
  bannerQueue.push(String(text));if(!bannerTimer)nextBanner()
 }
 // One channel keeps checkpoint messages clear of unlock and loot toasts.
 function checkpoint(n,saved=true){
  const c=chapter(n);
  if(!c||lastCheckpoint===n||game.mode==='training'||screen!=='play')return;
  lastCheckpoint=n;
  game.level=n;game.world=c.kind;
  finishLesson();
  clearTimeout(bannerTimer);bannerTimer=0;bannerQueue.length=0;
  const title=c.duel?c.title:'Checkpoint '+c.part+'/3 · '+c.title;
  bannerQueue.push({text:title,subtitle:saved===false?'Salvataggio non riuscito':c.world,saved});
  nextBanner()
 }
 function nextBanner(){
  const n=$('banner'),text=bannerQueue.shift();
  if(!text||screen!=='play'&&screen!=='store'&&screen!=='pause'){n.hidden=true;bannerTimer=0;bannerQueue.length=0;return}
  const stop=typeof text==='object';
  n.classList.toggle('checkpoint',stop);
  if(stop){
   n.classList.toggle('saveFailed',text.saved===false);
   n.replaceChildren(icon(text.saved===false?'flag':'check'),el('span','',text.subtitle),el('strong','',text.text));
  }else n.textContent=text;
  n.hidden=false;hideLesson();
  pulse(n,[{transform:stop?'translateY(-8px)':'scale(1.12)',opacity:.4},{transform:'none',opacity:1}],220);
  bannerTimer=setTimeout(()=>{bannerTimer=0;if(bannerQueue.length)nextBanner();else n.hidden=true},stop?2450:bannerQueue.length?1300:1900)
 }
 // Elapsed time only advances while the player has control. Gestures done
 // early count too, so experienced players can play straight through.
 const gestures=[
  {id:'move',target:'joy',after:.5,until:7,text:'Muovi il joypad'},
  {id:'look',target:'',after:8,until:16,text:'Trascina per guardare'},
  {id:'roll',target:'rollBtn',after:18,until:25,text:'Tocca Rotola per schivare'},
 ];
 let lesson=null;
 function hideLesson(){
  if($('lesson').hidden)return;
  $('lesson').hidden=true;
  if(lesson?.target)$(lesson.target).classList.remove('teaching');
  if(lesson)lesson.target='';
 }
 function finishLesson(){
  hideLesson();
  lesson=null;
 }
 function beginLesson(){
  finishLesson();
  const first=game.level===1&&game.mode!=='training'&&game.mode!=='tirana'&&!read('guide',false);
  if(!first&&!game.guide&&!game.trial)return;
  if(first)write('guide',true);
  lesson={elapsed:0,last:performance.now(),done:new Set(),target:''};
 }
 function gesture(id){
  if(!lesson||lesson.done.has(id))return;
  lesson.done.add(id);
  if(lesson.current===id)hideLesson();
 }
 function updateLesson(){
  if(!lesson)return;
  const now=performance.now();
  lesson.elapsed+=(now-lesson.last)/1000;
  lesson.last=now;
  const t=lesson.elapsed;
  const trial=!!game.trial;
  if(t>(trial?11:25)||game.crossing||game.bossHp>0){finishLesson();return}
  if(bulletCam||armed||game.down||game.mateDown||!$('reconnect').hidden||
     !$('banner').hidden||!$('overdrive').hidden){hideLesson();return}
  const step=trial?{id:'combo',target:'fire',text:'Tieni premuto Attacca per 4 colpi'}:
   gestures.find(s=>t>=s.after&&t<s.until&&!lesson.done.has(s.id));
  if(!step){hideLesson();return}
  if(!$('lesson').hidden&&lesson.current===step.id)return;
  hideLesson();
  lesson.current=step.id;
  lesson.target=step.target;
  if(step.target)$(step.target).classList.add('teaching');
  textIf('lessonTip',step.text);
  $('lesson').hidden=false;
 }
 function movement(){
  const right=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
  const fwd=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
  const x=right+joyState.x,y=fwd+joyState.y,m=Math.max(1,Math.hypot(x,y));
  input.x=x/m;input.y=y/m;input.fire=fireKey||fireTouch.id!==null;
  if(Math.abs(x)+Math.abs(y)>.15)gesture('move');
  // A little hysteresis prevents repeated toggles near the rim.
  input.joystickEdge=Math.hypot(joyState.x,joyState.y)>=(input.joystickEdge ? .84 : .9);
  input.sprint=keys.has('ShiftLeft')||keys.has('ShiftRight');
  $('fire').classList.toggle('held',input.fire)
 }
 function clearInput(){
  rollTouch.id=null;input.roll=input.attackTap=false;
  keys.clear();joyState.id=drag.id=fireTouch.id=null;joyState.x=joyState.y=input.lookX=input.lookY=0;fireKey=false;
  $('knob').style.transform='';movement()
 }
 function closeArms(){armed=false;$('weaponPanel').hidden=true;$('armsBtn').setAttribute('aria-expanded','false')}
 function setBulletCam(active){
  if(bulletCam===active)return;
  bulletCam=active;
  if(active){closeArms();clearInput()}
  $('hud').classList.toggle('bulletCam',active);
 }
 function setScreen(s){
  if(s!=='play')hideLesson();
  if(s==='play'&&screen!=='play'){
   if(['pause','store','settings','touchLayout'].includes(screen)){
    if(lesson)lesson.last=performance.now();
   }else beginLesson();
  }
  if(s!=='heroes'&&s!=='heroBoost'&&!(s==='heroOffer'&&buyFrom==='heroes'))window.UTHeroPreview?.hide();
  if((screen==='setup'||screen==='coopSetup')&&s!==screen)window.UTCampaign?.close();
  if(s==='loading'||s==='home'||s==='result'||s==='coopResult')lastCheckpoint=null;
  if(screen==='settings'&&s!=='settings')window.UTAccess?.stopPreview();
  if(screen!==s)clearInput();
  // The HUD itself is hidden during pause. Preserve the scene across its submenus.
  if(bulletCam&&s!=='play'&&s!=='pause'&&s!=='store'&&s!=='boostConfirm'&&s!=='settings'&&s!=='privacy'&&s!=='touchLayout')setBulletCam(false);
  if(s==='play'&&['home','setup','result','loading','heroOffer','heroes'].includes(screen)){
   shownHp=shownMaxHp=null;seenPickup=0;
   game.revive=game.mateRevive=0;game.down=game.mateDown=false;
   game.bossHp=game.rivalHp=0;$('bossMeter').hidden=$('rivalMeter').hidden=true;
   $('duelGold').hidden=$('duelSilver').hidden=true;
   const initial=game.trial||swordSelected()?'sword':'pistol';
   const {maxHp}=statsFor(game.trial?{id:'skanderbeg'}:selectedHero());
   Object.assign(game,{hp:maxHp,maxHp,stamina:6,sprinting:false,rollCooldown:0,kills:0,overdrive:0,lastPickup:null,pickupFood:null,pickupSerial:0,specialAmmo:0,akUnlocked:false,akKills:0,
    crossing:false,exitRequired:false,waitingMate:false,sectorHalf:null,trialSeconds:game.trial?45:null,
    weapons:[initial],weapon:initial,flaming:false,overdriveIn:game.trial?12:60,slash:strikeCount-1,slashProgress:-1});
  }
  if(s!=='play'){
   showRevive(0);
   clearTimeout(pickupTimer);$('pickupMessage').hidden=true
  }
  if(s!=='play'&&s!=='pause'&&s!=='store'){clearTimeout(bannerTimer);bannerTimer=0;bannerQueue.length=0;$('banner').hidden=true}
  $('backBtn').disabled=false;
  screen=s;document.body.dataset.screen=s;
  const hideMenu=s==='play'||s==='loading'||s==='interlude'||s==='boot';
  $('homeView').hidden=s!=='home';$('menuRoot').hidden=hideMenu;$('panelView').hidden=s==='home'||hideMenu;$('hud').hidden=s!=='play';
  $('levelLoading').hidden=s!=='loading';
  $('levelInterlude').hidden=s!=='interlude';
  if(s!=='play')closeArms();
  if(s==='play')$('notice').hidden=true
 }
 const body=()=>$('panelBody'),foot=()=>$('panelFoot');
 function panel(s,title,keepScroll=false){
  const prior=screen;
  setScreen(s);$('pageTitle').textContent=title;
  $('backBtn').setAttribute('aria-label',s==='pause'?'Riprendi':'Indietro');
  body().replaceChildren();foot().replaceChildren();foot().hidden=true;if(!keepScroll||prior!==s)body().scrollTop=0
 }
 function footer(txt,fn,id){const b=button(txt,'primary',fn,id);foot().hidden=false;foot().append(b);return b}
 function section(label,parent=body()){const box=el('div');box.append(el('div','metaLbl',label));parent.append(box);return box}
 function selected(b,yes){b.classList.toggle('chosen',yes);b.setAttribute('aria-pressed',String(yes))}
 function optsRow(txt,ic,fn,id){
  const b=button('','optionRow',fn,id);b.append(icon(ic),el('span','',txt),icon('arrow'));return b
 }
 // The optional relay and LAN bridge are independent. Never ask for a
 // local address or fall back to another transport on a failed online join.
 let onlineRoom=false,coopUnlocked=1,coopLevel=1,partySize=2;
 const internetAvailable=()=>!!window.UTRelay?.available?.();
 const worldIndex=n=>firstLevel.filter(start=>start<=n).length-1;
 const coopTitle=n=>datasets[maps[worldIndex(n)]][0]+' · '+travelTitle(n);
 function setCoopProgress(value){
  if(!Number.isFinite(Number(value)))return;
  coopUnlocked=limit(Math.floor(Number(value)),1,totals.length);
  if(screen==='coop'){coopLevel=coopUnlocked;openCoop(onlineRoom)}
 }
 // The same IDs identify campaign bookmarks and co-op handshakes. The
 // optional duel belongs to Parliament's third checkpoint, not a fourth stop.
 function mapSetup(pick,team){
  const name=team?'coopSetup':'setup',reached=team?coopUnlocked:maxLevel;
  const c=chapter(pick),index=c.number-1,start=firstLevel[index],end=firstLevel[index+1]||totals.length+1;
  panel(name,team?'Campagna co-op':'Campagna',true);
  const select=n=>{
   if(n===pick||screen!==name)return;
   if(team)coopSetup(n);
   else{level=n;world=chapter(n).kind;setupPanel()}
  };
  const mapsBox=section('Mondo'),worlds=el('div','choiceGrid arcadeChoices');
  worlds.setAttribute('role','group');worlds.setAttribute('aria-label','Mondo');
  mapsBox.append(worlds);
  maps.forEach((id,i)=>{
   const inaccessible=firstLevel[i]>reached;
   const b=button('','choice',()=>{if(!b.disabled&&index!==i)select(firstLevel[i])},team?'coopWorld'+i:undefined);
   if(!team)b.dataset.world=id;
   b.disabled=team&&inaccessible;
   b.append(icon(inaccessible?'lock':id),el('span','',datasets[id][0]));
   if(inaccessible)b.setAttribute('aria-label',datasets[id][0]+' · Bloccato');
   selected(b,index===i);worlds.append(b)
  });
  const group=section('Punto di partenza'),stops=el('div','routeList');
  stops.setAttribute('role','group');stops.setAttribute('aria-label','Checkpoint di '+c.world);
  group.append(stops);
  for(let n=start;n<end;n++){
   const current=chapter(n),locked=n>reached,done=!locked&&(n<reached||!team&&cb.stageRecord?.(n)>0);
   const b=button('','level routeStop'+(current.duel?' duelStop':''),()=>{if(!b.disabled)select(n)},team?'coopLevel'+n:undefined);
   if(!team)b.dataset.level=String(n);
   b.disabled=locked;selected(b,pick===n);
   const step=el('b','routeStep');
   if(current.duel)step.append(icon('sword'));else step.textContent='0'+current.part;
   b.append(step,el('span','',current.title),icon(locked?'lock':done?'check':pick===n?'play':'flag'));
   const state=locked?'Bloccato':done?'Completato':'Disponibile';
   b.setAttribute('aria-label',(current.duel?'':stopLabel(current)+' · ')+current.title+' · '+state);
   stops.append(b);
  }
  window.UTCampaign.preview({chapter:c,index,worldName:c.world,level:pick,locked:pick>reached,duel:c.duel,
   quota:team?coopQuota(pick):totals[pick-1],party:team?partySize:0,record:team?0:cb.stageRecord?.(pick),el,icon});
  if(!team&&c.duel&&cb.campaignCompleted?.()&&cb.replayEnding){
   const replay=button('Rivedi il finale','routeReplay',()=>cb.replayEnding(),'replayEnding');
   replay.prepend(icon('play'));$('stageView').append(replay)
  }
  const action=pick>reached?'Completa '+travelTitle(start-1):team?'Conferma partenza':pick===1?'Inizia da qui':
   c.duel?'Gioca il duello':pick===maxLevel?'Riprendi da qui':'Gioca da qui';
  const launch=footer(action,()=>{
   if(screen!==name||launch.disabled)return;
   if(team){coopLevel=pick;openCoop(onlineRoom)}
   else startSession({mode:'arcade',world:c.kind,level:pick,guide:false})
  },team?'coopSelect':'startBtn');
  launch.disabled=pick>reached;launch.append(icon(launch.disabled?'lock':team?'check':'arrow'))
 }
 function coopSetup(pick=coopLevel){
  if(chapter(pick)){mapSetup(pick,true);return}
  panel('coopSetup','Scegli livello',true);
  const index=worldIndex(pick),start=firstLevel[index],end=firstLevel[index+1]||totals.length+1;
  const worlds=el('div','choiceGrid arcadeChoices coopWorlds');
  worlds.setAttribute('role','group');worlds.setAttribute('aria-label','Mondo');
  maps.forEach((id,i)=>{
   const b=button('','choice',()=>{if(!b.disabled&&index!==i)coopSetup(firstLevel[i])},'coopWorld'+i);
   b.disabled=firstLevel[i]>coopUnlocked;
   b.append(icon(b.disabled?'lock':id),el('span','',datasets[id][0]));
   selected(b,index===i);worlds.append(b)
  });
  const levels=el('div','levels');
  levels.setAttribute('role','group');levels.setAttribute('aria-label','Livello');
  levels.classList.toggle('four',end-start===4);
  for(let n=start;n<end;n++){
   const b=button('Liv. '+n,'level',()=>{if(!b.disabled&&pick!==n)coopSetup(n)},'coopLevel'+n);
   b.disabled=n>coopUnlocked;
   if(b.disabled)b.prepend(icon('lock'));
   selected(b,pick===n);levels.append(b)
  }
  const info=el('div','stageCard sceneNote'),boss=window.UTRoster?.levelBosses?.[pick-1];
  const bossName=boss?.hudName||boss?.displayName;
  const title=pick===totals.length?'Idramo e Saliveriscia':bossName?'Boss · '+bossName:coopTitle(pick);
  const note=el('p','sceneNote','Gli Élite compaiono solo nei livelli 2 e 3 di ogni mondo. Completa i livelli in co-op per sbloccare i successivi.');
  info.append(el('strong','',title),el('p','sceneNote',maps[index]==='parliament'?chambers[pick-start]:datasets[maps[index]][1]));
  body().append(worlds,levels,coopRules(pick),info,note);
  const apply=footer('Conferma · Livello '+pick,()=>{
   if(screen!=='coopSetup'||pick>coopUnlocked)return;
   coopLevel=pick;openCoop(onlineRoom)
  },'coopSelect');
  apply.append(icon('check'))
 }
 const coopQuota=(n,variant,count=partySize)=>window.ArcCombat?.coopQuota?.(n,variant,count)??(Math.round(totals[n-1]*1.2)+10*(count-2));
 function coopRules(n){
  const rules=el('div','coopRules'),part=n-firstLevel[worldIndex(n)]+1;
  const elite=window.ArcCombat?.hasElite?.(n)??(part===2||part===3);
  rules.id='coopRules';
  rules.append(el('strong','',coopQuota(n)+' zombie'),el('span','','Vita boss +20%'));
  if(elite)rules.append(el('b','','Élite'));
  return rules
 }
 function openCoop(online=internetAvailable(),retryLevel){
  const canUseInternet=internetAvailable(),canUseLAN=!!window.TurnoLAN;
  if(!canUseInternet&&!canUseLAN){openMenu();return}
  onlineRoom=canUseInternet&&(online||!canUseLAN);
  if(retryLevel)coopLevel=Math.min(coopUnlocked,retryLevel);
  else if(!['coop','coopSetup','coopJoin'].includes(screen))coopLevel=coopUnlocked;
  game.mode='coop';
  panel('coop','Campagna co-op');
  const tabs=el('div','tabs coopModes');
  tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Connessione');
  for(const [id,title,enabled] of [['coopInternet','Internet',canUseInternet],['coopLocal','Wi-Fi locale',canUseLAN]]){
   const internet=id==='coopInternet';
   const b=button(title,'tabBtn',()=>{if(enabled&&internet!==onlineRoom)openCoop(internet)},id);
   b.disabled=!enabled;selected(b,internet===onlineRoom);tabs.append(b)
  }
  const stage=button('','coopBrief',()=>coopSetup(),'coopStage');
  stage.append(icon(maps[worldIndex(coopLevel)]),el('strong','',coopTitle(coopLevel)),el('span','','Cambia'),icon('arrow'));
  const seats=el('div','coopSeats');
  seats.setAttribute('role','group');seats.setAttribute('aria-label','Dimensione della squadra');
  seats.append(el('strong','','Giocatori'));
  for(const size of [2,3,4]){
   const b=button(String(size),'tabBtn',()=>{
    if(size===partySize)return;
    partySize=size;openCoop(onlineRoom);
   },'coopSize'+size);
   b.setAttribute('aria-label',size+' giocatori');selected(b,partySize===size);seats.append(b)
  }
  const detail=onlineRoom?(partySize>2?'Un codice diverso per ciascun ospite.':'Anche da reti diverse. Condividi il codice di 8 cifre.'):
   'Sullo stesso Wi-Fi, condividi indirizzo IP e codice.';
  body().append(tabs,seats,stage,coopRules(coopLevel),el('p','sceneNote',detail+' Si parte quando la squadra è al completo.'));
  if(!canUseInternet){
   const note=el('p','sceneNote','Stanze Internet non configurate per questa versione.');
   note.id='coopNoInternet';body().append(note)
  }
  const hero=selectedHero();
  if(hero)body().append(el('p','sceneNote','Giochi come '+hero.name+(hero.sword?' con '+(progression.skTier()?'due spade':'la spada'):'')+'. Puoi cambiare personaggio dal menu principale.'));
  footer('Crea stanza',()=>{
   if(screen!=='coop')return;
   coopStatus('joining',{hosting:true,online:onlineRoom});
   if(onlineRoom)cb.coopHostOnline?.(coopLevel,partySize);else cb.coopHost?.(coopLevel,partySize)
  },'coopHost');
  foot().prepend(button('Entra con codice','soft',coopForm,'coopJoin'))
 }
 function coopForm(){
  panel('coopJoin',onlineRoom?'Stanza Internet':'Stanza Wi-Fi');
  function field(id,title,hint,max,mode){
   const label=el('label','coopField',title),node=el('input');
   node.type='text';node.inputMode=mode;node.id=id;node.maxLength=max;
   node.placeholder=hint;node.autocomplete='off';node.spellcheck=false;
   label.append(node);body().append(label);
   return node
  }
  const ip=onlineRoom?null:field('coopIP','Indirizzo IP del compagno','192.168.1.20',96,'text');
  const code=field('coopCode','Codice di 8 cifre','0000 0000',96,'numeric');
  const error=el('p','coopError');error.id='coopError';error.setAttribute('role','alert');body().append(error);
  body().append(el('p','sceneNote','Puoi incollare anche l’invito completo. Entrerai nel checkpoint scelto da chi ha creato la stanza.'));
  // Accept our copied ticket and shared text in either field. Check the
  // complete input. Stripping every non-digit could join the IP to the PIN.
  function parseTicket(node){
   // A single-line input can discard line breaks instead of replacing them.
   const match=node.value.trim().match(/^(?:Ultimo Turno · (Internet|Wi-Fi)\s*)?(?:Codice\s+)?(\d(?:[\s-]*\d){7})(?:\s*IP\s+([\d.]{7,15}))?$/i);
   if(!match||node===ip&&!match[3])return;
   if(match[1]&&(match[1].toLowerCase()==='internet')!==onlineRoom||onlineRoom&&match[3]){
    error.textContent='Scegli '+(onlineRoom?'Wi-Fi locale':'Internet')+' per questo invito.';return
   }
   if(ip&&match[3])ip.value=match[3];
   code.value=match[2].replace(/[\s-]/g,'');
  }
  for(const node of [ip,code])node?.addEventListener('input',()=>{
   error.textContent='';parseTicket(node)
  });
  const connect=()=>{
   if(screen!=='coopJoin')return;
   error.textContent='';
   if(ip)parseTicket(ip);
   parseTicket(code);
   if(error.textContent)return;
   let address='';
   if(ip){
    address=ip.value.trim().replace(/,/g,'.');
    const parts=address.split('.');
    if(parts.length!==4||parts.some(n=>!/^(0|[1-9]\d{0,2})$/.test(n)||Number(n)>255)){
     error.textContent='Controlla l’indirizzo IP mostrato sull’altro telefono.';ip.focus();return
    }
    const a=Number(parts[0]),b=Number(parts[1]);
    if(a!==10&&!(a===172&&b>=16&&b<=31)&&!(a===192&&b===168)){
     error.textContent='Usa l’indirizzo IP locale mostrato nella stanza Wi-Fi.';ip.focus();return
    }
   }
   const digits=code.value.trim();
   if(!/^\d{8}$/.test(digits)){error.textContent='Inserisci tutte le 8 cifre del codice.';code.focus();return}
   coopStatus('joining',{online:onlineRoom});
   if(onlineRoom)cb.coopJoinOnline?.(digits);else cb.coopJoin?.(address,digits)
  };
  code.enterKeyHint='go';
  if(ip)ip.enterKeyHint='next';
  ip?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();code.focus()}});
  code.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();connect()}});
  footer('Collegati',connect,'coopConnect').append(icon('arrow'))
 }
 function reconnecting(seconds){
  const overlay=$('reconnect'),show=Number.isFinite(seconds);
  if(show)textIf('reconnectTime',Math.max(0,Math.ceil(seconds))+' s');
  if(overlay.hidden===!show)return;
  clearInput();
  hideLesson();
  overlay.hidden=!show;
  for(const id of ['interface','levelLoading','levelInterlude','storyScreen']){
   $(id).toggleAttribute('inert',show);
  }
  if(show)overlay.focus({preventScroll:true});
  else if(lesson)lesson.last=performance.now();
 }
 function leaveCoop(home=false){
  const retryLevel=screen==='coopClosed'?coopLevel:null;
  reconnecting(null);
  clearInput();
  cb.coopLeave?.();
  if(home)openMenu();else openCoop(onlineRoom,retryLevel)
 }
 function invitationActions(card,code,ip,suffix=""){
  const native=window.TurnoLAN,nav=window.navigator;
  const ticket=code.slice(0,4)+' '+code.slice(4)+(ip?'\nIP '+ip:'');
  async function send(share){
   if(screen!=='coopLink'||$('coopRoomCode'+suffix)!==room)return;
   try{
    if(native?.invite){
     if(!native.invite(code,ip,share))throw Error();
    }else if(share){
     await nav.share({text:'Ultimo Turno · '+(ip?'Wi-Fi':'Internet')+'\nCodice '+ticket});
    }else{
     await nav.clipboard.writeText(ticket);
     if($('coopRoomCode'+suffix)===room)notice(ip?'Codice e IP copiati':'Codice copiato');
    }
   }catch(error){
    if(error.name!=='AbortError'&&$('coopRoomCode'+suffix)===room)
     notice(share?'Condivisione non disponibile':'Copia non disponibile. Trascrivi il codice.');
   }
  }
  const room=$('coopRoomCode'+suffix),actions=el('div','inviteActions');
  if(native?.invite||nav?.clipboard?.writeText)
   actions.append(button(ip?'Copia codice e IP':'Copia','soft',()=>send(false),'coopCopy'+suffix));
  if(native?.invite||nav?.share)
   actions.append(button('Condividi','soft',()=>send(true),'coopShare'+suffix));
  if(actions.children.length)card.append(actions);
 }
 let localMapReady=false,peerMapReady=false;
 function showCoopLoading(){
  for(const [id,ready] of [['coopSelf',localMapReady],['coopPeer',peerMapReady]]){
   $(id).classList.toggle('ready',ready);
   textIf(id+'State',ready?'✓ Pronto':'Preparazione della mappa');
  }
  textIf('coopLoadNote',!localMapReady?'Connessione stabilita':
   peerMapReady?'Squadra pronta':'In attesa della squadra');
 }
 function coopStatus(kind,data){
  if(kind==='reconnecting'){reconnecting(data?.seconds??30);return}
  if(kind==='restored'){reconnecting(null);return}
  if(kind==='closed'||kind==='joining')reconnecting(null);
  if(game.mode!=='coop'&&!window.TurnoLAN&&!internetAvailable())return;
  if(kind==='loading'){
   localMapReady=data.local;peerMapReady=data.peer;
   if(screen==='loading')showCoopLoading();
   return
  }
  if(kind==='ready'){
   const next=$('coopNext');
   if(screen!=='coopResult'||!next)return;
   next.disabled=!!data.local;
   textIf('coopReadyNote',data.local?(data.peer?'Squadra pronta':'In attesa della squadra'):
    data.peer?'Il compagno è pronto':'Confermate tutti per giocare.');
   return
  }
  if(kind==='closed'&&screen==='coopResult'){
   // An end packet followed by a socket close must not erase the outcome.
   const note=$('coopReadyNote');
   if(note)note.textContent='Stanza chiusa. Crea una nuova stanza per giocare ancora.';
   const prompt=$('coopNextPrompt');
   if(prompt)prompt.hidden=true;
   foot().replaceChildren();
   footer('Torna alla co-op',()=>leaveCoop(),'coopRetry').prepend(icon('retry'));
   return
  }
  if(kind==='closed'){
   panel('coopClosed','Partita interrotta');
   const message=el('p','coopError',typeof data==='string'?data:data?.message||'Collegamento perso. Controlla la rete e riprova.');
   message.setAttribute('role','alert');
   body().append(message,optsRow('Menu principale','exit',()=>leaveCoop(true),'coopHome'));
   footer('Torna alla co-op',()=>leaveCoop(),'coopRetry').prepend(icon('retry'));
   return
  }
  if(!['waiting','joining','connected','lobby'].includes(kind))return;
  const waiting=kind==='waiting',ready=kind==='connected';
  game.mode='coop';
  panel('coopLink',waiting?'Stanza creata':kind==='lobby'?'Squadra in formazione':ready?'Connessione stabilita':data?.hosting?'Creo la stanza':'Collegamento');
  const stage=Number.isInteger(data?.level)?limit(data.level,1,totals.length):coopLevel;
  const status=el('p','coopSignal',waiting||kind==='lobby'?'Giocatori connessi · '+(data.joined||1)+' / '+(data.count||2):ready?coopTitle(stage):
   data?.hosting?'Avvio del servizio…':'Cerco la stanza…');
  status.setAttribute('role','status');
  if(waiting){
   const online=data.online??onlineRoom,codes=data.codes||[data.code];
   body().append(el('strong','',coopTitle(stage)));
   codes.forEach((value,i)=>{
    const code=String(value).padStart(8,'0'),suffix=i?String(i):'';
    const used=online&&data.taken?.[i];
    const card=el('div','coopTicket'+(codes.length>1?' multiTicket':'')+(used?' taken':''));
    const room=el('strong','',used?'Pronto ✓':code.slice(0,4)+' '+code.slice(4));room.id='coopRoomCode'+suffix;
    card.append(el('small','',codes.length>1?'Ospite '+(i+1):online?'Codice Internet':'Codice Wi-Fi'),room);
    if(!online){
     const addr=el('b','',data.ip);addr.id='coopRoomIP';
     card.append(el('small','','Indirizzo IP'),addr)
    }
    body().append(card);
    if(!used)invitationActions(card,code,online?'':data.ip,suffix);
   });
  }else if(ready){
   localMapReady=peerMapReady=false;
   coopLevel=Math.min(coopUnlocked,stage);
   const map=maps[worldIndex(stage)];
   game={mode:'coop',world:map,level:stage,room:datasets[map][0],score:0,points:0,kills:0,remaining:coopQuota(stage,data.variant,data.count||2),armor:0,
    mateHp:100,down:false,mateDown:false,revive:0,mateRevive:0,mateName:'Compagno',bulletTime:0,
    hp:100,weapon:'pistol',weapons:['pistol'],ammo:12,reserve:Infinity,capacity:12};
  }
  const hint=kind==='lobby'?'Resta qui. La partita inizierà al completo.':waiting&&data.online&&data.count>2?'Ogni ospite usa un codice diverso.':waiting?'Condividi questi dati solo con chi gioca con te.':
   kind==='joining'&&data?.online?'Il primo collegamento può richiedere circa un minuto. Il gioco riprova automaticamente.':
   'Per rianimare il compagno, rimani entro due metri per due secondi.';
  body().append(status,el('p','sceneNote',hint));
  footer('Annulla',()=>leaveCoop(),'coopCancel')
 }
 // The host simulates the rescue. Only show its confirmed progress on the
 // helper's screen. No local timer can keep filling after the pair separates.
 function showRevive(fraction){
  const meter=$('reviveMeter'),active=fraction>0;
  if(!active&&meter.hidden)return;
  if(meter.hidden===active){
   $('mateMeter').classList.toggle('offering',active);
   meter.hidden=!active
  }
  meter.setAttribute('aria-valuenow',String(Math.round(fraction*100)));
  $('reviveBar').style.transform='scaleX('+fraction+')'
  textIf('reviveSeconds','Resta vicino · '+Math.max(.1,2*(1-fraction)).toFixed(1).replace('.',',')+' s');
 }
 // RTT is a recent transport acknowledgement, not a graphics measurement.
 // The host sees the slowest participant. LAN has no relay telemetry.
 let nextNetworkRead=0;
 function networkHUD(coop){
  const badge=$('netQuality'),button=$('pauseBtn'),time=performance.now();
  if(coop&&time<nextNetworkRead)return;
  nextNetworkRead=coop?time+650:0;
  const stats=coop&&window.UTRelay?.stats?.();
  if(!stats){
   if(!badge.hidden){badge.hidden=true;button.classList.remove('hasNetwork');button.setAttribute('aria-label','Pausa')}
   return
  }
  const ms=Math.round(stats.rtt||0);
  const state=!ms?'waiting':ms<=100?'good':ms<=200?'fair':'slow';
  const label=!ms?'Misurazione':state==='good'?'Risposta rapida':state==='fair'?'Risposta discreta':'Risposta lenta';
  badge.hidden=false;button.classList.add('hasNetwork');
  badge.dataset.quality=state;
  textIf('netTime',ms>0?(ms>999?'>999':ms)+' ms':'—');
  button.setAttribute('aria-label','Pausa · '+label+(ms>0?' · '+ms+' ms':'')+(stats.connections>1?' · collegamento più lento':''))
 }
 function coopHUD(){
  const coop=game.mode==='coop',meter=$('mateMeter');
  networkHUD(coop);
  if(meter.hidden===coop){
   $('hud').classList.toggle('coop',coop);
   meter.hidden=!coop;
  }
  const down=coop&&!!game.down,help=down||game.mateDown;
  const sword=swordReady();
  const locked=sword||coop&&(down||game.weapons.length<2||game.overdrive>0);
  if($('storeBtn').hidden!==(coop||sword))$('storeBtn').hidden=coop||sword;
  if($('reloadBtn').hidden!==sword)$('reloadBtn').hidden=sword;
  if($('armsBtn').hidden!==locked)$('armsBtn').hidden=locked;
  if(armed&&locked)closeArms();
  const guide=coop&&!down&&game.mateDown&&!game.mateRevive&&Number.isFinite(game.aidDistance);
  $('rescueGuide').hidden=!guide;
  meter.classList.toggle('guiding',!!guide);
  if(guide){
   const status=game.aidStatus;
   textIf('rescueRange','Aiuto · '+game.aidDistance.toFixed(1).replace('.',',')+' m');
   const floor=game.mateFloor?' · P'+game.mateFloor:'';
   textIf('rescueHint',status==='up'?'↑ Sali'+floor:status==='down'?'↓ Scendi'+floor:
    status==='blocked'?'Aggira l’ostacolo':status==='near'?'Resta qui · 2 s':'Avvicinati');
   $('rescueArrow').style.transform='rotate('+Math.round(game.aidBearing*180/Math.PI)+'deg)';
  }
  if(!coop){showRevive(0);return}
  const maxHp=game.mateMaxHp||100;
  const hp=limit(Number(game.mateHp)||0,0,maxHp);
  const progress=limit(Number(down?game.revive:game.mateRevive)||0,0,1);
  showRevive(!down&&game.mateDown?progress:0);
  const value=help?Math.round(progress*100)+'%':Math.ceil(hp)+'/'+maxHp;
  const title=down?'Sei a terra':game.mateDown?'Aiutalo':game.mateName||'Compagno';
  const detail=down?(progress?'Ti rianima':'Attendi aiuto'):game.mateDown?(progress?'Resta vicino':'Avvicinati'):
   game.mateFloor?'Piano '+game.mateFloor:'Vita';
  const hud=$('hud');
  if((hud.dataset.down==='1')!==down){
   if(down)clearInput();
   hud.dataset.down=down?'1':'0';hud.classList.toggle('down',down)
  }
  meter.classList.toggle('aid',!!help);
  const squad=!help&&game.team?.length>2?game.team.filter(p=>p.seat!==game.seat):null;
  textIf('mateName',squad?'Squadra · HP':title);
  textIf('mateInfo',squad?squad.map(p=>Math.ceil(p.hp)).join(' / '):detail+' · '+value);
  if(squad)meter.setAttribute('aria-label',squad.map(p=>p.name+' '+Math.ceil(p.hp)+' HP').join(', '));
  else meter.removeAttribute?.('aria-label');
  $('mateBar').style.transform='scaleX('+(help?progress:squad?squad.reduce((v,p)=>v+p.hp/p.maxHp,0)/squad.length:hp/maxHp)+')'
 }
 function campaignWorld(n){return maps[firstLevel.filter(start=>start<=n).length-1]}
 function campaignLabel(){
  const c=chapter(maxLevel);
  if(c){
   const label=c.duel&&cb.campaignCompleted?.()?'Rigioca':maxLevel===1?'Inizia':'Continua';
   textIf('continueTitle',label+' · '+c.world);
   textIf('continueWorld',(c.duel?'':c.part+'/3 · ')+c.title);
   $('homeContinue').setAttribute('aria-label',label+' · '+c.world+' · '+(c.duel?'':stopLabel(c)+' · ')+c.title);
   return
  }
  const place=datasets[campaignWorld(maxLevel)][0];
  textIf('continueTitle',maxLevel===1?'Inizia la campagna':'Continua · Liv. '+maxLevel);
  textIf('continueWorld',maxLevel===1?place+' · Liv. 1':place);
  $('homeContinue').setAttribute('aria-label',(maxLevel===1?'Inizia la campagna':'Continua')+' · '+place+', dall’inizio del livello '+maxLevel)
 }
 function continueCampaign(){
  if(screen!=='home')return;
  setupMode='arcade';level=maxLevel;world=campaignWorld(level);
  startSession({mode:setupMode,world,level})
 }
 function openMenu(){
  finishLesson();
  reconnecting(null);
  game.trial=game.guide=false;
  campaignLabel();
  if(game.mode==='coop'||game.mode==='tirana')game.mode='training';
  const online=internetAvailable();
  $('homeCoop').hidden=!window.TurnoLAN&&!online;
  textIf('coopBadge',online?'Internet / Wi-Fi':'Wi-Fi');
  setScreen('home')
 }
 async function fadeBoot(black){
  const curtain=$('boot-curtain');
  curtain.classList.toggle('revealed',!black);
  // Wait for the compositor, including when the WebView resumes mid-fade.
  if(curtain.getAnimations){
   await Promise.all(curtain.getAnimations().map(a=>a.finished.catch(()=>{})))
  }else await new Promise(resolve=>setTimeout(resolve,900))
 }
 async function revealMenu(){
  await fadeBoot(false);
  $('boot-curtain').remove();
  $('interface').removeAttribute('inert')
 }
 function exitToMenu(){
  cb.menu?.();openMenu()
 }
 function enterSetup(mode){
  setupMode=mode;level=mode==='arcade'?maxLevel:1;
  world=mode==='arcade'?campaignWorld(level):'house';
  setupPanel()
 }
 function startSession(p){
  game={...p,weapon:p.trial||swordSelected()?'sword':'pistol',weapons:[],remaining:0,room:datasets[p.world][0],hp:100};
  cb.start?.(p)
 }
 function launcherTip(){
  return window.ArcEconomy?.owns('launcher')?'Lanciagranate permanente. Selezionalo da Armi.':'Lanciagranate automatico per 15 s ogni minuto. Puoi renderlo permanente in Armeria.';
 }
 function setupPanel(){
  if(setupMode==='arcade'&&chapter(level)){mapSetup(level,false);return}
  panel('setup',setupMode==='arcade'?'Arcade':'Training');
  const box=section(setupMode==='arcade'?'Mondo':'Ambiente'),choices=el('div',setupMode==='arcade'?'choiceGrid arcadeChoices':'choiceGrid');
  box.append(choices);
  for(const id of (setupMode==='training'?[...maps,'empty']:maps)){
   const [label,,ic]=datasets[id],b=button('','choice',()=>{
    world=id;if(setupMode==='arcade')level=firstLevel[maps.indexOf(id)];
    setupPanel()
   });
   b.dataset.world=id;b.append(icon(ic),el('span','',label));selected(b,id===world);choices.append(b)
  }
  const locked=setupMode==='arcade'&&level>maxLevel;
  if(setupMode==='arcade'){
   const sub=section('Livello'),grid=el('div','levels');sub.append(grid);
   const index=maps.indexOf(world),start=firstLevel[index],end=firstLevel[index+1]||totals.length+1;
   grid.classList.toggle('four',end-start===4);
   for(let i=start;i<end;i++){
    const b=button('Liv. '+i,'level',()=>{level=i;setupPanel()});b.dataset.level=String(i);
    if(i>maxLevel){b.prepend(icon('lock'));b.disabled=true}
    else if(i<maxLevel||cb.stageRecord?.(i)>0){b.prepend(icon('check'));b.setAttribute('aria-label','Livello '+i+' completato')}
    selected(b,i===level);grid.append(b)
   }
   window.UTCampaign.preview({level,start,end,index,locked,worldName:datasets[world][0],
    record:cb.stageRecord?.(level),quota:totals[level-1],duel:level===totals.length,el,icon});
   if(level===totals.length&&cb.campaignCompleted?.()&&cb.replayEnding)
    body().append(optsRow('Rivedi il finale','play',()=>cb.replayEnding(),'replayEnding'));
  }else{
   const guide=el('label','checkRow'),toggle=el('input');
   toggle.type='checkbox';toggle.id='practiceGuide';
   toggle.checked=!read('guide',false);
   guide.append(el('span','','Guida ai comandi'),toggle);
   body().append(guide);
   const note=el('div','stageCard sceneNote');
   note.append(el('strong','',datasets[world][0]),el('br'),document.createTextNode(
    datasets[world][1]+(swordSelected()?' '+waveTip()+' Fuoco per 15 s ogni minuto.':
     ' AK-47 dopo 5 eliminazioni con la pistola. '+launcherTip())));
   body().append(note)
  }
  const launch=footer(setupMode==='training'?'Entra nel Training':locked?'Completa il livello '+(level-1):'Gioca il livello '+level,()=>{
   startSession({mode:setupMode,world,level,guide:!!$('practiceGuide')?.checked})
  },'startBtn');launch.disabled=locked;launch.append(icon(locked?'lock':'arrow'))
 }
 function editTouchLayout(){
  panel('touchLayout','Comandi touch');
  window.UTTouchLayout.edit(body(),{el,button,selected,section,icon},config.leftHanded,left=>{
   config.leftHanded=left;saveSettings();syncSettings()
  });
  if(settingsFrom==='home'){
   footer('Prova nel Training',()=>{
    if(screen!=='touchLayout')return;
    setupMode='training';level=1;world='house';
    startSession({mode:setupMode,world,level})
   },'tryTouch').prepend(icon('training'))
  }else if(game.mode==='training')footer('Riprendi il Training',resume,'tryTouch').prepend(icon('play'));
  else footer('Fatto',back)
 }
 function syncSettings(){document.body.classList.toggle('lefty',config.leftHanded);cb.settings?.(copy(config))}
 const autoDetail=()=>autoQuality?'Profilo · '+labels[autoQuality]:'All’avvio';
 function setAutoQuality(key){
  if(!['minimal','low','medium','high'].includes(key))return;
  autoQuality=key;
  if(screen==='settings')textIf('qualityAutoDetail',autoDetail())
 }
 function settingsPanel(from){
  settingsFrom=from;panel('settings','Impostazioni');
  const quality=section('Qualità grafica'),choices=el('div','choiceGrid qualityChoices');
  choices.setAttribute('role','group');choices.setAttribute('aria-label','Qualità grafica');
  quality.append(choices);
  for(const [key,title,detail] of [['auto','Automatica',autoDetail()],
    ['minimal',labels.minimal,'Massima fluidità'],['low',labels.low,'Meno effetti'],
    ['medium',labels.medium,'Equilibrata'],['high',labels.high,'Tutti i dettagli']]){
   const b=button('','choice',()=>{
    if(config.quality===key)return;
    config.quality=key;
    for(const option of choices.children)selected(option,option===b);
    saveSettings();syncSettings()
   },'quality'+key[0].toUpperCase()+key.slice(1));
   b.dataset.quality=key;
   const text=el('span'),note=el('small','',detail);
   if(key==='auto'){note.id='qualityAutoDetail';b.style.gridColumn='1 / -1'}
   text.append(el('strong','',title),note);
   b.append(text,icon('check'));selected(b,config.quality===key);choices.append(b)
  }
  window.UTAccess?.controls(body(),{el,button,selected,section});
  const motion=el('label','checkRow'),motionCheck=el('input');
  motionCheck.id='shipMotion';motionCheck.type='checkbox';motionCheck.checked=config.shipMotion;
  motionCheck.onchange=()=>{config.shipMotion=motionCheck.checked;saveSettings();syncSettings()};
  motion.append(el('span','','Rollio lieve sulla nave'),motionCheck);
  body().append(motion);
  window.UTTouchLayout?.sensitivityPanel?.(body(),{el,button,section},config.sensitivity);
  window.UTWaveHUD?.settings(body());
  const label=el('label','checkRow');label.append(el('span','','Comandi per mancini'));const ck=el('input');ck.id='southpaw';ck.type='checkbox';ck.checked=config.leftHanded;ck.onchange=()=>{config.leftHanded=ck.checked;saveSettings();syncSettings()};label.append(ck);body().append(label);
  if(window.UTTouchLayout)body().append(optsRow('Personalizza comandi','settings',editTouchLayout,'editTouch'));
  if(from==='home')window.UTProfile.controls(body());
  const metrics=window.ArcGame?.performance?.();
  if(metrics?.frames>0){
   const detail=el('details','runMetrics');
   const label=from==='pause'?'Prestazioni della partita':'Prestazioni dell’ultima partita';
   detail.append(el('summary','',label));
   const fps=metrics.fps.toLocaleString('it-IT',{maximumFractionDigits:1});
   const profile=labels[metrics.profile]||metrics.profile;
   const p95=metrics.p95Ms>1000?'>1000':metrics.p95Ms;
   detail.append(el('p','hint',profile+' · '+Math.round(metrics.seconds)+' s · '+fps+' fps medi · 95° percentile '+p95+' ms'),
    el('p','hint',number.format(metrics.frames)+' fotogrammi, '+number.format(metrics.over40Ms)+' oltre 40 ms. Picco '+Math.round(metrics.worstMs)+' ms.'));
   body().append(detail);
  }
  const help=section('Comandi');help.append(el('p','hint','Spingi il joypad fino al bordo per correre fino a 6 s. Rallenta o fermati per ricaricare la barra. Se si svuota, recupera almeno un quarto prima di ripartire. ROTOLA schiva nella direzione del movimento. '+
   (swordSelected()?'Trascina per orientare lo sguardo.':'Trascina per mirare anche durante il fuoco.')));
  help.append(el('p','hint','I bocconi ripristinano una parte della vita massima. Sarma +1%, formaggio di capra +2%, agnello +2,5%, Byrek +3,5%. Gli élite lasciano sempre cibo.'));
  if(swordSelected()){
   help.append(el('p','hint','Tocca ATTACCA per un colpo o tieni premuto per ripetere i quattro fendenti. La lama si infiamma per 15 s ogni minuto.'),
    el('p','hint',waveTip()+' Le onde infuocate lasciano fiamme sulle superfici colpite.'));
   if(window.matchMedia('(pointer:fine)').matches)help.append(el('p','hint','WASD o frecce per muoverti, Maiusc per correre, C per rotolare, spazio per attaccare.'))
  }else{
   help.append(el('p','hint','Cerca lo shotgun contrassegnato in ambra per raccogliere le sue cariche.'));
   help.append(el('p','hint','Raccogli le mazzette di Lek e spendile nell’Armeria. In ogni tappa 5 eliminazioni con la pistola sbloccano l’AK-47 con 50 colpi. '+launcherTip()));
   if(window.matchMedia('(pointer:fine)').matches){help.append(el('p','hint','WASD o frecce per muoverti, Maiusc per correre, C per rotolare, spazio per sparare, 1–0 per cambiare arma, R per ricaricare, B per l’Armeria e F per l’adrenalina.'))}
  }
  body().append(optsRow('Informativa sulla privacy','lock',privacyPanel,'privacyBtn'));
  footer('Fatto',back)
 }
 function privacyPanel(){
  panel('privacy','Informativa sulla privacy');
  const sections=[
   ["Titolare e contatti", "Ultimo Turno Online 2.6.1 · 16 dicembre 2026. Per identificare il titolare e contattarlo per assistenza, privacy o richieste sui dati, consulta la sezione Assistenza per l’app e l’informativa sulla privacy nella scheda di Ultimo Turno Online su Google Play."],
   ["Gioco in singolo", "Puoi giocare senza account e senza connessione. Salvataggi, personaggi, Lek virtuali e impostazioni restano sul dispositivo fino a quando cancelli i dati dell’app dalle impostazioni di Android o la disinstalli. Non offriamo il recupero dei progressi da un server."],
   ["Trasferimento del profilo", "Il codice facoltativo di trasferimento è generato sul telefono e contiene progressi, acquisti con Lek virtuali, aspetto del personaggio e preferenze. Non è cifrato. Conservalo in privato. Per cancellare le copie esportate, eliminale anche dagli appunti e dai luoghi in cui le hai salvate."],
   ["Gioco in co-op", "Su tua richiesta da due a quattro dispositivi si scambiano codici temporanei, personaggio e scelte estetiche, livello, comandi, posizione nel mondo virtuale, salute, punteggi, soccorsi e altri eventi della partita. I compagni vedono lo stato di gioco e i potenziamenti attivi. Se usi la condivisione di Android, scegli tu a quale app inviare l’invito. Comunica il codice solo al compagno."],
   ["Wi-Fi locale", "I telefoni comunicano direttamente tramite indirizzi IP locali e un codice. La comunicazione locale non è cifrata. Usa una rete fidata. L’invito locale include anche l’indirizzo IP locale di chi ospita. Il servizio Internet del gioco non partecipa alla partita locale."],
   ["Gioco via Internet", "Il servizio ospitato su Render inoltra i messaggi di gioco. Ogni telefono si collega al server tramite WSS con TLS. La cifratura termina sul server. L’infrastruttura tratta gli indirizzi IP e i dati tecnici di connessione per collegare i giocatori, mantenere il servizio e limitare abusi."],
   ["Tempi di conservazione", "Il programma che gestisce le stanze opera in memoria e non crea un archivio delle partite. L’attesa di un compagno dura fino a 10 minuti. La connessione scade dopo 100 secondi senza scambio di dati. Se il rientro è disponibile, il posto è riservato per 30 secondi tramite un identificativo temporaneo. Alla chiusura la stanza viene rimossa. Le limitazioni sui tentativi usano finestre di 60 secondi. Le voci IP scadute sono eliminate alle successive pulizie o al riavvio del servizio."],
   ["Fornitori e trasferimenti", "Render può conservare registri tecnici per funzionamento e sicurezza secondo il piano e le proprie condizioni. I fornitori di hosting e posta possono trattare dati fuori dallo Spazio economico europeo. Si applicano, secondo il caso, decisioni di adeguatezza o garanzie come le clausole contrattuali standard. Puoi chiedere dettagli al titolare. Consulta https://render.com/privacy e https://render.com/dpa."],
   ["Assistenza e basi giuridiche", "Se ci contatti tramite Gmail, usiamo il tuo indirizzo e il messaggio per risponderti, per il tempo necessario a gestire la richiesta, tutelare eventuali diritti o adempiere agli obblighi di legge. Le funzioni richieste e l’assistenza si basano sull’esecuzione del servizio. La protezione del servizio e la prevenzione degli abusi si basano sul legittimo interesse del titolare."],
   ["Pubblico e riservatezza", "Il gioco è destinato a un pubblico adulto. Non offre chat, annunci pubblicitari o strumenti di tracciamento per marketing. Non richiede rubrica, posizione geografica, fotocamera o microfono. Non vendiamo dati personali. Se ritieni che un minore ci abbia fornito dati, contattaci."],
   ["I tuoi diritti", "Nei casi previsti puoi chiedere accesso, rettifica, cancellazione, limitazione e portabilità dei dati o opporti al trattamento. Puoi presentare reclamo al Garante per la protezione dei dati personali o all’autorità competente. La data in apertura indica l’ultimo aggiornamento."]
  ];
  for(const [title,copy] of sections)section(title).append(el('p','hint',copy));
  footer('Indietro',back,'privacyDone')
 }
 let interlude=null;
 function showInterlude(){
  if(interlude)return interlude;
  $('cancelCoopInterlude').hidden=game.mode!=='coop';
  setScreen('interlude');
  const last=$('levelInterlude').lastElementChild;
  interlude=new Promise(resolve=>{
   // A disabled or interrupted CSS animation must never stall level loading.
   const done=()=>{
    clearTimeout(timer);last.removeEventListener('animationend',done);
    interlude=null;resolve()
   };
   const timer=setTimeout(done,2900);
   last.addEventListener('animationend',done)
  });
  return interlude
 }
 function showLoading(kind,number){
  const coop=game.mode==='coop';
  game.level=number;
  game.world=kind;
  game.guide=game.trial=false;
  game.room=datasets[kind][0];
  $('levelLoading').classList.toggle('inTeam',coop);
  $('coopLoading').hidden=!coop;
  if(coop)showCoopLoading();
  if(kind==='tirana'){
   textIf('loadingLevel','Open World   /   Sopravvivenza');
   textIf('loadingWorld','Tirana');setScreen('loading');return
  }
  const c=chapter(number);
  $('loadingLevel').textContent=(coop?'Co-op':'Campagna')+'  /  '+(c?c.world+(c.duel?'':'  /  '+stopLabel(c)):'Livello '+String(number).padStart(2,'0'));
  $('loadingWorld').textContent=c?.title||datasets[kind][0];
  setScreen('loading')
 }
 function showGame(){nextNetworkRead=0;setScreen('play');closeArms();updateHUD(game)}
 function closeOffer(){if(buyFrom==='pause')openPause();else heroPanel()}
 function openCreator(){
  if(screen!=='heroOffer'||window.ArcEconomy.ownsHero('custom'))return;
  panel('customHero','Crea personaggio');
  window.UTCustom.open({
   body:body(),foot:foot(),cancel:heroPanel,done:heroPanel,
   purchase:design=>cb.createHero(design)
  });
 }
 function heroBill(balance,price){
  const bill=el('div','heroBill');
  const rows=[['Saldo',balance],['Costo',price],[balance>=price?'Saldo residuo':'Ti mancano',Math.abs(balance-price)]];
  for(const [label,value] of rows)bill.append(el('span','',label),el('strong','',fmt(value)));
  bill.classList.toggle('short',balance<price);
  return bill;
 }
 function heroOffer(h){
  if(screen!=='heroes'&&!(screen==='pause'&&game.mode!=='coop'))return;
  buyFrom=screen;
  panel('heroOffer',h.name);
  if(buyFrom==='heroes')window.UTHeroPreview?.show(h);
  const balance=Number(window.ArcEconomy?.points)||0,can=balance>=h.price;
  if(h.id==='custom'){
   const intro=el('div','swordOffer customOffer');
   intro.append(icon('figure'),el('strong','','Il tuo personaggio'),el('span','','100 HP · Velocità e danni base'));
   body().append(intro,el('p','sceneNote','Scegli viso, corporatura e abbigliamento. I Lek vengono scalati alla conferma finale. Potrai creare un solo personaggio e il suo aspetto resterà definitivo.'),heroBill(balance,h.price));
   const edit=footer('Personalizza',openCreator,'openCreator');
   edit.disabled=!can;
   edit.append(icon('arrow'));
   foot().prepend(button('Indietro','soft',back,'cancelHero'));
   return
  }
  const intro=el('div','swordOffer');
  intro.append(icon('helm'),el('strong','','Solo spada'),el('span','','Sblocco permanente in questo salvataggio'));
  if(buyFrom==='heroes'){
   const trial=button('Prova gratis per 45 s','trialStart',()=>{
    if(screen!=='heroOffer'||trial.disabled)return;
    trial.disabled=true;
    startSession({mode:'training',world:'house',level:1,trial:true});
   },'trySkanderbeg');
   body().append(withIcon(trial,'play'),el('p','sceneNote','Nella prova la spada si infiamma dopo 12 secondi. I colpi incendiano il terreno per 3 secondi e infliggono danni doppi ai boss.'));
  }
  const detail=el('p','sceneNote','250 HP. Un colpo elimina zombie comuni ed Élite. '+waveTip(0)+' La lama si infiamma per 15 s ogni minuto. Sblocca tre tecniche da Potenzia.');
  body().append(intro,detail,heroBill(balance,h.price));
  const confirm=footer('Sblocca · '+fmt(h.price),()=>{
   if(screen!=='heroOffer'||confirm.disabled||h.unlocked)return;
   confirm.disabled=true;
   const result=cb.buyHero?.(h.id);
   if(result?.ok)closeOffer();
   else confirm.disabled=false;
   notice(result?.message||(result?.ok?h.name+' sbloccato':'Acquisto non riuscito'))
  },'buyHero');
  confirm.disabled=!can;
  foot().prepend(button(can?'Annulla':'Indietro','soft',back,'cancelHero'))
 }
 const techniques=[
  ['Doppia lama','Due spade, più copertura e due onde al quarto colpo.'],
  ['Furia del falco','Fendenti più ampi e veloci. +50% danni ai boss.'],
  ['Tempesta','Onde d’urto a ogni attacco, anche con le spade infuocate.']
 ];
 const boostLabels={damage:'Danno',speed:'Velocità',reload:'Velocità ricarica'};
 let cancelPurchase;
 function confirmPurchase(title,details,price,pay,returnTo){
  cancelPurchase=returnTo;
  panel('boostConfirm','Conferma acquisto');
  body().append(el('h2','',title),el('p','sceneNote',details),heroBill(window.ArcEconomy.points,price));
  const yes=footer('Acquista',()=>{
   if(screen!=='boostConfirm'||yes.disabled||!yes.isConnected)return;
   yes.disabled=true;
   const result=pay();
   returnTo();
   notice(result.msg||(result.ok?'Acquisto completato':'Acquisto non riuscito'));
  },'confirmPurchase');
  foot().prepend(button('Annulla','soft',back,'cancelPurchase'));
 }
 function heroBoost(y=0){
  const h=selectedHero();
  if(!h?.unlocked)return;
  panel('heroBoost','Potenzia');
  const balance=window.ArcEconomy.points,tier=progression.skTier(),boost=progression.boosts(h.id);
  const price=h.sword?progression.prices.sword:progression.prices.boost;
  const cap=h.sword?techniques.length:progression.boostLimit;
  const header=el('div','boostHead');
  header.append(el('strong','',h.name),el('span','',fmt(balance)));
  body().append(header);
  const keys=h.sword?techniques.map(()=> 'sword'):progression.boostKeys;
  keys.forEach((key,i)=>{
   const rank=h.sword?tier:boost[key],done=h.sword?i<tier:rank===cap,locked=h.sword&&i>tier;
   const title=h.sword?['I','II','III'][i]+' · '+techniques[i][0]:boostLabels[key];
   const effect=h.sword?techniques[i][1]:'+'+rank*10+'%'+(done?'':'  →  +'+(rank+1)*10+'%');
   const row=el('div','shopRow boostRow');
   row.dataset.rank=String(rank);
   const text=el('div','shopInfo');
   text.append(el('strong','',title));
   if(!h.sword){
    const steps=el('span','upgradeSteps');
    steps.setAttribute('aria-hidden','true');
    for(let n=0;n<cap;n++)steps.append(el('b',n<rank?'filled':''));
    text.append(steps);
   }
   text.append(el('small','',effect));
   const label=done?(h.sword?'Acquisita':'Massimo'):locked?'Richiede '+['I','II'][i-1]:fmt(price);
   const buy=button(label,'shopBuy',()=>{
    if(buy.disabled||!buy.isConnected)return;
    const offset=body().scrollTop;
    confirmPurchase(h.name+' · '+title,effect+' · Permanente',price,
     ()=>progression.buyRank(h.id,key,rank),()=>heroBoost(offset));
   },h.sword?'technique'+(i+1):'boost-'+key);
   buy.disabled=done||locked||balance<price;
   buy.setAttribute('aria-label',title+' · '+label);
   if(done)buy.classList.add('owned');
   const action=el('div','shopOffer');
   action.append(buy);
   if(locked)action.append(el('small','',fmt(price)));
   row.append(text,action);
   body().append(row);
  });
  const note=h.sword?'Le tecniche si sommano.':'Ogni tacca aggiunge il 10% solo a questo personaggio.';
  body().append(el('p','sceneNote',note+(balance<price&&(h.sword?tier<cap:keys.some(k=>boost[k]<cap))?' Mancano '+fmt(price-balance)+'.':'')));
  body().scrollTop=y;
  window.UTHeroPreview?.show(h);
 }
 function showBoostButton(h){
  const b=$('boostHero');
  if(!b||!h)return;
  b.disabled=!h.unlocked;
  b.textContent=h.unlocked?'Potenzia · '+h.name:'Personaggio bloccato';
  b.prepend(icon(h.unlocked?'plus':'lock'));
 }
 function renderHeroGrid(container){
  if(!container)return;
  const preview=container.id==='heroChoices'&&window.UTHeroPreview;
  const grid=el('div','heroGrid');
  for(const h of heroRoster){
   const purchasable=!h.unlocked&&h.price>0;
   const custom=h.id==='custom';
   const needsMenu=custom&&!h.unlocked&&container.id==='pauseHeroes';
   const stateText=needsMenu?'Crea dal menu':h.unlocked?'Sbloccato':purchasable?fmt(h.price):(h.lockText||'Sblocca al Mondo '+h.world);
   const b=button('','heroCard',()=>{
    if(screen==='pause'&&bulletCam&&!!h.sword!==swordSelected()){notice('Riprova al termine della scena.');return}
    if(purchasable){heroOffer(h);return}
    if(!h.unlocked){
     if(preview){preview.show(h);showBoostButton(h)}
     else notice(stateText);
     return
    }
    if(cb.selectHero?.(h.id)===false)notice('Riprova al termine della scena.');
    else if(preview){preview.show(selectedHero());showBoostButton(selectedHero())}
   });
   b.dataset.hero=h.id;
   if(needsMenu)b.disabled=true;
   if(custom)b.classList.add('personal');
   if(h.sword)b.classList.add('legend');
   if(purchasable)b.classList.add('forSale');
   else if(!h.unlocked){b.disabled=!preview;b.classList.add('locked')}
   if(!purchasable)selected(b,!!h.unlocked&&!!h.active);
   const head=el('div','heroHead');
   head.append(icon(h.active?'check':h.sword?'helm':h.unlocked?'figure':custom?'plus':'lock'),el('strong','',h.name));
   const {maxHp,bonus}=statsFor(h);
   const tier=progression.skTier(),marks=Object.values(progression.boosts(h.id)).reduce((a,b)=>a+b,0);
   const stats=maxHp+' HP · '+(h.sword?(tier?'Due spade · '+tier+'/3':'Solo spada'):marks?'Potenziamenti '+marks+'/12':bonus?'+'+Math.round(bonus*100)+'% vita, danni e velocità':'Danni e velocità base');
   const details=el('span','heroDetails');
   details.append(el('span','heroStats',stats),el('span','heroStatus',h.active?'In uso':stateText));
   if(purchasable&&!needsMenu)details.append(icon('arrow'));
   b.append(head,details);
   const action=preview&&!h.unlocked?'Anteprima ':purchasable?'Acquista ':'';
   b.setAttribute('aria-label',action+h.name+', '+stats+', '+stateText+(h.active?' (attivo)':''));
   grid.append(b)
  }
  container.replaceChildren(grid)
 }
 function heroPanel(){
  panel('heroes','Personaggio');
  const roster=el('div');roster.id='heroChoices';body().append(roster);
  renderHeroGrid(roster);
  footer('',()=>heroBoost(),'boostHero');
  showBoostButton(selectedHero());
  window.UTHeroPreview?.show(selectedHero());
  roster.querySelector('.heroCard.chosen')?.scrollIntoView?.({block:'nearest'});
 }
 function renderHeroes(){
  $('heroName').textContent=selectedHero()?.name||'';
  $('homeStore').hidden=swordSelected();
  if($('pauseStore'))$('pauseStore').hidden=swordSelected();
  if($('pauseHeroName'))textIf('pauseHeroName',selectedHero()?.name||'');
  renderHeroGrid($('heroChoices'));
  showBoostButton(selectedHero());
  renderHeroGrid($('pauseHeroes'))
 }
 function setHeroes(list){
  if(!Array.isArray(list)||!list.length)return;
  heroRoster=list.map(copy);
  renderHeroes()
 }
 function confirmPause(detail={}){
  if(screen!=='pause'||game.mode!=='coop')return;
  const note=$('pauseInfo'),go=$('resumeBtn'),back=$('backBtn');
  const lock=!!(detail.pending||detail.pendingResume||detail.recovering||detail.canResume===false||detail.mine===false);
  go.disabled=back.disabled=lock;
  back.setAttribute('aria-label',lock?'Ripresa in attesa':'Riprendi');
  const remote=!detail.pending&&!detail.pendingResume&&!detail.recovering&&detail.mine===false;
  const team=(game.team?.length||0)>2;
  const message=detail.recovering?'Un giocatore si sta ricollegando. Attendi la sincronizzazione.':
   detail.pendingResume?'Ripresa in corso. Attendi la conferma della squadra.':
   detail.pending?'In attesa della conferma della squadra.':
   remote?'Messo in pausa dall’altro giocatore. '+
    (team&&Number.isInteger(detail.owner)?'Riprende il giocatore '+(detail.owner+1)+'.':'Attendi che riprenda la partita.'):
   'Hai messo in pausa la partita per tutti. Solo tu puoi riprenderla.';
  textIf('pageTitle',detail.recovering?'Riconnessione':detail.pending?'Pausa richiesta':'Pausa condivisa');
  note.classList.toggle('remotePause',remote);
  note.textContent=message;
  const stats=window.UTRelay?.stats?.(),info=$('pauseNetwork');
  if(info&&stats){
   const elapsed=stats.rtt>0?' · '+(stats.connections>1?'Risposta più lenta ':'Risposta ')+stats.rtt+' ms':'';
   const recovery=stats.server?'Rientro via server':stats.ready===stats.connections?'Riserva pronta':'Riserva '+stats.ready+'/'+stats.connections;
   const drops=stats.resumes?' · Riconnessioni '+stats.resumes:'';
   info.textContent='Internet'+elapsed+' · '+recovery+drops;
  }
 }
 function pauseFooter(coop,pending){
  const leave=button(coop?'Lascia la stanza':'Menu principale','soft',()=>{
   if(coop){leaveCoop();return}
   if(!['arcade','tirana'].includes(game.mode)||!(game.kills>0)){exitToMenu();return}
   panel('confirmExit','Tornare al menu?');
   body().append(el('p','stageCard sceneNote',game.mode==='tirana'?'La prossima partita a Tirana ripartirà dalla prima ondata.':'Perderai i progressi di questa tappa. Potrai ricominciare da '+travelTitle(game.level)+'.'));
   foot().append(button('Annulla','soft',()=>openPause(),'keepPlaying'));
   footer('Esci',exitToMenu,'confirmLeave')
  },'leaveBtn');
  foot().append(leave);
  const go=footer('Riprendi',resume,'resumeBtn');go.append(icon('play'));go.disabled=!!pending
 }
 function openPause(pending=false,detail){
  if(game.trial){
   panel('pause','Prova di Skanderbeg');
   body().append(el('p','sceneNote','Prova gratuita · '+Math.ceil(game.trialSeconds??45)+' s rimasti. '+waveTip(0)));
   pauseFooter(false,false);
   textIf('leaveBtn','Fine prova');
   return
  }
  if(game.mode==='coop'){
   panel('pause',pending?'Pausa richiesta':'Pausa condivisa');
   const team=el('div','stageCard sceneNote');
   team.append(el('strong','',coopTitle(game.level)),el('p','sceneNote',game.team?.length>2?game.team.map(p=>'G'+(p.seat+1)+' · '+p.name+' · '+Math.ceil(p.hp)+' HP').join('   /   '):game.mateName+(gunNames[game.mateWeapon]?' · '+gunNames[game.mateWeapon]:'')));
   const network=el('p','sceneNote');network.id='pauseNetwork';team.append(network);
   const note=el('p','sceneNote');note.id='pauseInfo';note.setAttribute('role','status');
   body().append(note,team,el('p','sceneNote','Se esci, la stanza si chiude per tutti.'));
   pauseFooter(true,pending);
   confirmPause(pending?{pending:true}:detail);
   return
  }
  panel('pause',game.mode==='tirana'?'Tirana · In pausa':'In pausa');
  if(game.mode==='tirana'){
   const snap=window.ArcGame.getSnapshot();
   body().append(window.UTOpenWorld.pause(el,snap))
  }
  const c=game.mode==='arcade'&&chapter(game.level);
  if(c){
   const checkpoint=el('div','stageCard sceneNote');
   checkpoint.append(el('strong','',c.world+' · '+c.title),el('p','sceneNote',(c.duel?'Finale':stopLabel(c))+' · '+c.objective));
   body().append(checkpoint)
  }
  const wallet=el('div','stageCard walletCard');
  wallet.append(icon('coin'),el('strong','',fmt(window.ArcEconomy?.points??game.points)));
  const shop=optsRow('Armeria','cart',()=>storePanel('pause'),'pauseStore');
  shop.hidden=swordSelected();body().append(wallet,shop);
  const heroSlot=el('div'),name=el('small','',selectedHero()?.name||'');
  heroSlot.id='pauseHeroes';heroSlot.hidden=true;name.id='pauseHeroName';
  const toggle=button('','optionRow',()=>{
   heroSlot.hidden=!heroSlot.hidden;
   toggle.setAttribute('aria-expanded',String(!heroSlot.hidden));
   if(!heroSlot.hidden)toggle.scrollIntoView?.({block:'start'})
  },'pauseHeroToggle');
  toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',heroSlot.id);
  toggle.append(icon('figure'),el('span','','Personaggio'),name,icon('arrow'));
  body().append(toggle,heroSlot);renderHeroGrid(heroSlot);
  if(game.mode==='training'){
   const box=section('Training');
   if(cb.addEnemies){const b=optsRow('Aggiungi zombie','figures',()=>{resume();cb.addEnemies()},'addEnemies');box.append(b)}
   if(cb.toggleTargets){box.append(optsRow(game.targetsOn?'Disattiva bersagli fissi':'Attiva bersagli fissi','training',()=>{resume();cb.toggleTargets()},'toggleTargets'))}
   if(cb.endTrainingEnemies){box.append(optsRow('Libera la scena','empty',()=>{resume();cb.endTrainingEnemies()},'clearEnemies'))}
  }
  body().append(optsRow('Impostazioni','settings',()=>settingsPanel('pause'),'pauseSettings'));
  pauseFooter(false,false)
 }
 function pause(){if(screen!=='play')return;if(game.mode!=='coop')openPause();cb.pause?.()}
 // ARMERIA: buying pauses the game. From the HUD, closing resumes play directly.
 function sawCard(grid){
  const active=storeFrom!=='home'&&game.sawActive;
  const stored=progression.sawOwned(),ready=progression.sawArmed(),price=progression.prices.saw;
  const row=el('div','shopRow sawBoost');
  row.dataset.state=active?'active':ready?'armed':stored?'ready':'buy';
  const title=el('div','shopInfo');
  const description='Monouso. Attivala e spara con la SAW per avere munizioni infinite fino a fine mondo, sconfitta o uscita. Escluso il Training.';
  title.append(el('strong','','∞  No ricarica'),el('small','',active?'Munizioni infinite fino a fine mondo, sconfitta o uscita.':
   ready?'Carica attivata. Si consuma al primo colpo di SAW in Arcade, Tirana o co-op. Dura fino a fine mondo, sconfitta o uscita.':
   stored?'Carica in riserva. Attivala solo quando vuoi usarla.':description));
  const label=active?'In uso':ready?'Disattiva':stored?'Attiva carica':fmt(price);
  const buy=button(label,'shopBuy',()=>{
   if(buy.disabled||!buy.isConnected)return;
   if(stored){
    if(progression.armSaw(!ready))notice(ready?'Carica conservata':'No ricarica pronta per il primo colpo');
    storePanel();
   }else{
    confirmPurchase('M249 SAW · No ricarica',description+' L’acquisto la mette in riserva.',price,
     progression.buySaw,()=>storePanel(storeFrom));
   }
  },'sawCharge');
  buy.disabled=!!active||!stored&&window.ArcEconomy.points<price;
  if(active)buy.classList.add('owned');
  const state={state:active||stored?'owned':'buy',can:!buy.disabled};
  row.append(title,window.UTCampaign.offer(el,buy,state,price,window.ArcEconomy.points,fmt,'saw'));
  grid.prepend(row);
 }
 function openStore(){if(screen!=='play'||game.mode==='coop'||game.trial||swordReady())return;closeArms();cb.pause?.();storePanel('hud')}
 function storePanel(from){
  if(swordSelected())return;
  const priorScroll=from?0:body().querySelector('.shopList')?.scrollTop||0;
  if(from)storeFrom=from;
  panel('store','Armeria',true);
  const status=cb.shopStatus?.()||{},eco=window.ArcEconomy,cat=window.ArcCombat?.catalog||{weapons:[],accessories:[]};
  const head=el('div','shopHead');head.append(icon('coin'),el('strong','',fmt(eco?.points)));
  if(storeFrom!=='home'&&game.armor>0)head.append(el('span','shopNote','Armatura '+Math.round(game.armor)));
  body().append(head);
  const tabs=el('div','tabs storeTabs');
  for(const t of ['ARMI','ACCESSORI','POTENZIAMENTI']){
   const b=button(t,'tabBtn',()=>{
    if(t===storeTab)return;
    storeTab=t;
    if(t==='POTENZIAMENTI'&&storeFrom!=='home')upgradeItem=game.weapon;
    storePanel(storeFrom);
   });
   b.dataset.storeTab=t;selected(b,t===storeTab);tabs.append(b);
  }
  body().append(tabs);
  footer(storeFrom==='hud'?'Riprendi':'Indietro',back,'storeDone').append(icon(storeFrom==='hud'?'play':'back'));
  if(storeTab==='POTENZIAMENTI'){
   const upgrades=window.UTCampaign.upgradeList({
    parent:body(),el,button,fmt,names:gunNames,selected:upgradeItem,
    onSelect(id){upgradeItem=id;storePanel(storeFrom)},
    onBuy(id,stat){
     // Rebuilding the list creates a new button under the same fingertip.
     // Reject the second tap of a double press before charging the next rank.
     const now=performance.now();
     if(lastUpgrade?.item===id&&lastUpgrade.stat===stat.id&&now-lastUpgrade.time<350){storePanel();return}
     const result=eco.upgrade(id,stat.id,stat.level);
     if(result.ok)lastUpgrade={item:id,stat:stat.id,time:now};
     storePanel();
     notice(result.msg||(result.ok?'Potenziamento acquistato':'Acquisto non riuscito'));
    }
   });
   if($('upgradeItem')?.value==='m249'){
    const note=body().querySelector('.upgradePicker small');
    if(note)note.textContent='Tre potenziamenti permanenti e una carica monouso';
    sawCard(upgrades);
   }
   upgrades.scrollTop=priorScroll;
   return
  }
  const active=storeFrom==='home'?'pistol':game.weapon;
  const baseline=window.ArcCombat.upgradedStats(active)||cat.stats?.[active];
  if(storeTab==='ARMI'&&baseline)body().append(window.UTCampaign.reference(el,gunNames[active],baseline,storeFrom==='home'));
  const list=el('div','shopList');body().append(list);
  const labels={owned:'Posseduto',active:'Attivo',max:'Massimo',match:'In partita'};
  const row=(id,name,desc,price,st,stats)=>{
   const r=el('div','shopRow');r.dataset.item=id;
   const info=el('div','shopInfo');info.append(el('strong','',name));
   if(stats&&baseline)info.append(window.UTCampaign.comparison(el,stats,baseline,gunNames[active]));
   info.append(el('small','',desc));
   const state=st?.state||'buy';
   const b=button(state==='buy'?fmt(price):labels[state]||'—','shopBuy',()=>{
    if(b.disabled||!b.isConnected)return;
    if(id==='launcher'){
     const restore=()=>{
      const y=list.scrollTop;
      storePanel();
      const items=body().querySelector('.shopList');
      if(items)items.scrollTop=y;
     };
     confirmPurchase(name,desc,price,()=>cb.buy?.(id)||{ok:false,msg:'Non disponibile'},restore);
     return
    }
    b.disabled=true;
    const res=cb.buy?.(id)||{ok:false,msg:'Non disponibile'};
    if(!res.ok)notice(res.msg||'Acquisto non riuscito');
    storePanel()
   });
   b.dataset.buy=id;b.disabled=!st?.can;if(state!=='buy')b.classList.add('owned');
   b.setAttribute('aria-label',name+' · '+b.textContent);
   const action=window.UTCampaign.offer(el,b,st,price,eco?.points||0,fmt,id);
   r.append(info,action);list.append(r)
  };
  if(storeTab==='ARMI'){
   for(const w of cat.weapons){
    const x=window.ArcCombat.upgradedStats(w.id)||w.stats;
    const desc=w.id==='launcher'?'Permanente · Selezionabile con Armi, anche in co-op. Riserva infinita e ricarica normale. Sostituisce il bonus a tempo.':'Riserva '+x.reserve+(x.pen>1?' · Perforazione '+x.pen:'')+(w.id==='m249'?' · No ricarica in Potenziamenti':'');
    row(w.id,w.name,desc,w.price,status[w.id],x)
   }
  }else{
   for(const a of cat.accessories){
    const st=status[a.id];
    row(a.id,a.name+(a.id==='adrenaline'?' ('+(st?.count??eco?.adrenaline??0)+'/'+a.max+')':''),a.text,a.price,st)
   }
  }
  list.scrollTop=priorScroll
 }
 function resume(){
  if(game.mode==='coop'&&$('resumeBtn')?.disabled)return;
  if(game.mode!=='coop')showGame();
  cb.resume?.()
 }
 const number=new Intl.NumberFormat('it-IT',{maximumFractionDigits:0});
 function warnSave(){
  const warning=el('p','saveWarning','Risultato non salvato su questo telefono. Controlla lo spazio disponibile e riprova.');
  warning.setAttribute('role','alert');
  body().prepend(warning);
 }
 function resultGrid(rows,team=false){
  const grid=el('dl','resultGrid'+(team?' teamGrid':''));
  for(const [label,value] of rows){
   const stat=el('div');
   stat.append(el('dt','',label),el('dd','',value));
   grid.append(stat)
  }
  body().append(grid)
 }
 function soloRecap(won,data,completed){
  const points=data.score??game.score??0;
  const best=cb.stageRecord?.(completed)??0;
  const record=won&&points>(data.prevRecord??best)&&points===best;
  const stats=[[record?'Nuovo record':'Punteggio',number.format(points)+' pt'],
   [chapter(completed)?'Record della tappa':'Record del livello',best>0?number.format(best)+' pt':'—'],
   ['Zombie eliminati',number.format(data.kills??game.kills??0)]];
  if(Number.isFinite(data.earnedLek))stats.push(['Incassati',fmt(data.earnedLek)]);
  if(data.spentLek>0)stats.push(['Spesi',fmt(data.spentLek)]);
  stats.push(['Saldo',fmt(window.ArcEconomy.points)]);
  resultGrid(stats);
  if(game.mode!=='arcade'||data.saved===false)return;
  const next=heroRoster.find(h=>!h.unlocked&&!h.price);
  if(next)body().append(el('p','sceneNote','Prossimo eroe · '+next.name+' in '+datasets[maps[next.world-1]][0]));
  else{
   const legend=heroRoster.filter(h=>!h.unlocked&&h.price).sort((a,b)=>a.price-b.price)[0];
   if(legend){
    const gap=legend.price-window.ArcEconomy.points;
    body().append(el('p','sceneNote',gap>0?'Per '+legend.name+' mancano '+fmt(gap)+'.':legend.name+' è disponibile in Personaggio.'));
   }
  }
 }
 function finish(won,data={}){
  finishLesson();
  if(data.mode==='tirana'){
   panel('result',won?'Tirana liberata':'Tirana · Fine partita');
   const best=Math.max(data.score||0,data.prevRecord||0);
   body().append(el('p','stageCard sceneNote',won?'Hai superato tutte e sei le ondate.':'Hai raggiunto l’ondata '+(data.wave||1)+' di 6.'));
   resultGrid([['Zombie',String(data.kills||0)+' / 480'],['Punteggio',String(data.score||0)],['Record',String(best)]]);
   if(data.saved===false)body().append(el('p','hint','Record non salvato'));
   body().append(optsRow('Menu principale','exit',exitToMenu));
   footer('Rigioca a Tirana',()=>cb.retry?.(),'retryBtn').append(icon('retry'));return
  }
  if(data.trial||game.trial){
   panel('result','Prova conclusa');
   body().append(el('p','sceneNote','Puoi riprovare la combo o tornare alla scelta del personaggio.'));
   footer('Personaggi',()=>{exitToMenu();heroPanel()},'returnHeroes').append(icon('figure'));
   body().append(optsRow('Riprova per 45 s','retry',()=>startSession({mode:'training',world:'house',level:1,trial:true}),'trialAgain'));
   body().append(optsRow('Menu principale','exit',exitToMenu));
   return
  }
  if((data.mode||game.mode)==='coop'){
   const completed=data.level??game.level,finale=won&&completed===totals.length;
   panel('coopResult',finale?'Seduta conclusa':won?'Mondo completato':'Squadra sconfitta');
   const result=el('div','stageCard sceneNote');
   const kills=data.kills??game.kills??0;
   result.append(el('strong','',coopTitle(completed)),el('p','sceneNote',kills+(kills===1?' zombie eliminato':' zombie eliminati')+' in squadra.'));
   body().append(result);
   if([data.personalKills,data.mateKills,data.rescues,data.mateRescues].every(Number.isFinite)){
    const summary=(count,aid)=>count+' zombie · '+aid+(aid===1?' soccorso':' soccorsi');
    resultGrid([['Tu',summary(data.personalKills,data.rescues)],
     ['Compagno',summary(data.mateKills,data.mateRescues)]],true);
   }
   if(data.saved===false)warnSave();
   else if(won&&coopUnlocked<completed)
    body().append(el('p','sceneNote','Riprendi la tua campagna co-op da '+coopTitle(coopUnlocked)+'.'));
   if(finale){
    body().append(el('p','coopSignal','Il Parlamento è libero!'));
    footer('Scegli mondo',()=>leaveCoop(),'coopRetry').prepend(icon('retry'))
   }else{
    const target=won?completed+1:completed;
    const note=el('p','coopSignal','Confermate tutti per giocare.');
    note.id='coopReadyNote';note.setAttribute('role','status');
    const prompt=el('strong','',won?'Prossima tappa · '+coopTitle(target):'Riprova in questa stanza');
    prompt.id='coopNextPrompt';body().append(prompt,note);
    const next=footer((won?'Continua · ':'Riprova · ')+travelTitle(target),()=>{
     if(screen!=='coopResult'||next.disabled)return;
     next.disabled=true;note.textContent='In attesa della squadra';
     if(cb.coopNext?.()===false&&screen==='coopResult'){
      next.disabled=false;note.textContent='Conferma non inviata. Riprova.'
     }
    },'coopNext');
    next.append(icon(won?'arrow':'retry'))
   }
   body().append(optsRow('Menu principale','exit',()=>leaveCoop(true),'coopHome'));
   return
  }
  const completed=(data.level??game.level??1);
  const c=chapter(completed);
  panel('result',won?completed===totals.length?'Campagna completata':c?.final?'Mondo completato':'Tappa superata':'Partita terminata');
  if(c&&game.mode==='arcade')body().append(el('strong','stageCard sceneNote',c.world+' · '+c.title));
  soloRecap(won,data,completed);
  if(data.saved===false){
   warnSave();
   footer('Riprova la tappa',()=>cb.retry?.(),'retryBtn').append(icon('retry'));
   foot().prepend(button('Menu principale','soft',exitToMenu,'finishHome'));
   return
  }
  if(won&&completed===totals.length){
   if(cb.replayEnding)body().append(optsRow('Rivedi il finale','play',()=>cb.replayEnding(),'replayEnding'));
   body().append(el('p','sceneNote','Hai sconfitto Idramo e Saliveriscia. Quattro mondi completati!'));
  }
  if(won&&completed===9)body().append(el('p','sceneNote','Mondo 4 sbloccato · Parlamento'));
  if(won&&completed<totals.length&&game.mode==='arcade'){
   body().append(optsRow('Rigioca la tappa','retry',()=>cb.retry?.()));
   footer('Continua · '+(chapter(completed+1)?.world||travelTitle(completed+1)),()=>{if(screen==='result')cb.next?.()},'nextBtn').append(icon('arrow'))
  }else{footer(c&&game.mode==='arcade'?'Riprova · '+c.title:'Riprova',()=>cb.retry?.(),'retryBtn').append(icon('retry'))}
  body().append(optsRow('Menu principale','exit',exitToMenu))
 }
 function back(){
  if(window.UTTouchLayout?.cancelEditor?.())return true;
  if(!$('reconnect').hidden)return true; // Leaving requires the explicit overlay action.
  if(screen==='customHero'){window.UTCustom.back();return true}
  if(document.body.dataset.story){cb.skipStory?.();return true}
  if(screen==='confirmExit'){openPause();return true}
  if(screen==='heroOffer'){closeOffer();return true}
  if(screen==='heroBoost'){heroPanel();return true}
  if(screen==='boostConfirm'){cancelPurchase();return true}
  if(screen==='coop'){leaveCoop(true);return true}
  if(screen==='coopJoin'||screen==='coopSetup'){openCoop(onlineRoom);return true}
  if(screen==='coopLink'||screen==='coopClosed'||screen==='coopResult'){leaveCoop();return true}
  if(game.mode==='coop'&&(screen==='loading'||screen==='interlude')){leaveCoop();return true}
  if(screen==='boot'||screen==='loading'||screen==='interlude')return true;
  if(screen==='play'){
   if(armed)closeArms();else pause();return true
  }
  if(screen==='pause'){resume();return true}
  if(screen==='store'){if(storeFrom==='hud')resume();else if(storeFrom==='home')openMenu();else openPause();return true}
  if(screen==='privacy'||screen==='touchLayout'){settingsPanel(settingsFrom);return true}
  if(screen==='settings'){if(settingsFrom==='pause')openPause();else openMenu();return true}
  if(screen==='result'){exitToMenu();return true}
  if(screen==='setup'||screen==='city'||screen==='heroes'){openMenu();return true}
  return false
 }
 function textIf(id,value){const n=$(id),s=String(value);if(n.textContent!==s)n.textContent=s}
 function pulse(node,frames,ms){
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches||!node.animate)return;
  for(const old of node.getAnimations())old.cancel();
  node.animate(frames,{duration:ms,easing:'ease-out'})
 }
 // Blood on the lens: a red vignette that jumps to the hit's strength and fades in about a second.
 let lensLevel=0,lensAt=0;
 function lens(amount){
  const cap=(game.mateDown||game.crossing||game.exitRequired) ? .18 : .48;
  const a=Math.max(0,Math.min(cap,Number(amount)||0));if(!a||screen!=='play')return;
  const now=performance.now(),left=lensLevel*Math.max(0,1-(now-lensAt)/1000),level=Math.max(a,left);
  lensLevel=level;lensAt=now;
  const n=$('bloodLens');if(!n)return;
  if(n.getAnimations)for(const old of n.getAnimations())old.cancel();
  if(!n.animate){n.style.opacity='0';return}
  n.animate([{opacity:level},{opacity:level*.85,offset:.15},{opacity:0}],{duration:1000,easing:'ease-out'});
 }
 function feedback(type,data={}){
  if(screen!=='play')return;
  if(type==='hurt'){
   pulse($('damageEdge'),[{opacity:.64},{opacity:0}],270);
   return
  }
  if(type!=='pickup')return;
  const kind=data.lastPickup,medical=kind==='health',akAmmo=kind==='akAmmo';
  if(swordReady()&&!medical&&kind!=='lek')return;
  if(!medical&&kind!=='shotgun'&&!akAmmo&&kind!=='lek'&&kind!=='ammo')return;
  const note=$('pickupMessage');note.dataset.kind=akAmmo?'shotgun':kind;
  $('pickupHealthIcon').hidden=!medical;$('pickupWeaponIcon').hidden=medical||kind==='lek';
  $('pickupCoinIcon').hidden=kind!=='lek';
  if(medical){
   const pct=Math.round(1000*data.pickupGain/data.maxHp)/10;
   textIf('pickupText',(data.pickupFood?.label||'Cibo').toUpperCase()+' +'+pct.toLocaleString('it-IT')+'% VITA');
  }else if(kind==='lek')textIf('pickupText','+'+fmt(data.pickupGain));
  else if(kind==='ammo'||akAmmo)textIf('pickupText',(akAmmo?'AK-47':'Munizioni')+' · +'+(data.pickupGain||0)+' colpi');
  else textIf('pickupText','Shotgun raccolto · '+data.specialAmmo+(data.specialAmmo===1?' carica':' cariche'));
  note.hidden=false;clearTimeout(pickupTimer);
  pickupTimer=setTimeout(()=>{note.hidden=true},2300);
  if(medical)pulse($('healthMeter'),[{filter:'brightness(1.7)'},{filter:'brightness(1)'}],400)
 }
 function swordHUD(sword,flaming,seconds){
  const hud=$('hud'),action=$('fire');
  if((hud.dataset.sword==='1')!==sword){
   hud.dataset.sword=sword?'1':'0';
   textIf('fireLabel',sword?'Attacca':'Fuoco');
   if(sword)textIf('waveTag','ONDA · '+waveRange);
   delete action.dataset.strike;
   $('slashOrder').hidden=$('swordCharge').hidden=!sword;
   $('ammoIcon').hidden=$('ammoValue').hidden=sword;
   $('pickupMessage').hidden=true
  }
  if(hud.dataset.flame!==(flaming?'1':'0'))hud.dataset.flame=flaming?'1':'0';
  // Preview the next strike as soon as recovery begins. Holding Attacca
  // can skip every idle frame between two consecutive HUD updates.
  const strike=Number.isInteger(game.slash)?game.slash:strikeCount-1;
  const swinging=game.slashProgress>=0&&game.slashProgress<.72;
  if(game.trial&&swinging&&strike===strikeCount-1)finishLesson();
  const index=sword?String(swinging?strike:(strike+1)%strikeCount):'';
  const tier=sword&&!game.trial?progression.skTier():0;
  window.UTWaveHUD?.update(tier===3?'3':index,!game.down&&game.hp>0);
  if(action.dataset.strike!==index||action.dataset.tier!==String(tier)){
   action.dataset.tier=String(tier);
   action.dataset.strike=index;
   const wave=tier===3||index===String(strikeCount-1),name=wave?'wave':sword?'sword':'aim',symbol=$('attackIcon');
   if(symbol.dataset.icon!==name){symbol.dataset.icon=name;makeIcon(symbol)}
   $('waveTag').hidden=!wave;
   action.setAttribute('aria-label',wave?'Attacca con onda d’urto fino a '+waveRange:sword?'Attacca con la spada':'Fuoco e mira')
  }
  if(!sword)return;
  // Do not count down to a second bonus that cannot occur during the demo.
  $('swordCharge').hidden=!!game.trial&&!flaming&&game.overdriveIn>game.trialSeconds;
  const countdown=flaming?seconds:game.overdriveIn??60;
  textIf('swordTimeLabel',flaming?'Fuoco per':'Fuoco fra');
  textIf('swordTimer',Math.ceil(Math.max(0,countdown))+' s')
 }
 function updateHUD(state){
  game=Object.assign(game,state);
  if(screen!=='play')return;
  coopHUD();
  updateLesson();
  const bossMeter=$('bossMeter'),bossActive=game.bossHp>0&&game.bossMaxHp>0;
  if(bossActive&&bossMeter.hidden){
   // Do not carry a previous objective over the arrival animation.
   clearTimeout(bannerTimer);bannerTimer=0;bannerQueue.length=0;$('banner').hidden=true;
  }
  const rival=$('rivalMeter'),duel=bossActive&&game.rivalHp>0&&game.rivalMaxHp>0;
  const finalBoss=game.level===totals.length&&bossActive;
  const sigil=finalBoss?(game.bossId==='parliament_saliveriscia'?'▲ ':'◆ '):'';
  bossMeter.hidden=!bossActive;rival.hidden=!duel;
  bossMeter.classList.toggle('duel',duel);
  if(duel){
   const hp=Math.ceil(game.rivalHp),max=game.rivalMaxHp;
   if(rival.getAttribute('aria-valuenow')!==String(hp)||rival.getAttribute('aria-valuemax')!==String(max)){
    rival.setAttribute('aria-valuenow',String(hp));rival.setAttribute('aria-valuemax',String(max));
    $('rivalBar').style.transform='scaleX('+limit(hp/max,0,1)+')';
    textIf('rivalValue',hp+' / '+max);
   }
   textIf('rivalName','▲ '+game.rivalName);
   textIf('duelGold','◆ '+game.bossName);textIf('duelSilver','▲ '+game.rivalName);
   textIf('rivalPhase',game.rivalFalling?'IN ARRIVO':game.rivalCharging?'CARICA':'');
   rival.classList.toggle('charging',game.rivalCharging);
  }
  if(bossActive){
   const current=Math.ceil(game.bossHp),max=game.bossMaxHp;
   const newMax=bossMeter.getAttribute('aria-valuemax')!==String(max);
   if(newMax)bossMeter.setAttribute('aria-valuemax',String(max));
   if(newMax||bossMeter.getAttribute('aria-valuenow')!==String(current)){
    bossMeter.setAttribute('aria-valuenow',String(current));
    $('bossBar').style.transform='scaleX('+limit(current/max,0,1)+')';
   }
   textIf('bossValue',current+' / '+max);
   textIf('bossName',sigil+(game.bossName||'Boss'));
   const changing=game.level===6&&game.bossPhase===1&&current<=max*.65;
   const phase=changing?'LA MASCHERA SI INCRINA':game.bossPhase===2?'FASE II':finalBoss&&!duel?'FURIA':'';
   textIf('bossPhase',game.bossFalling?'IN ARRIVO':game.bossCharging?'CARICA':phase);
   bossMeter.classList.toggle('changing',changing);
   bossMeter.classList.toggle('charging',game.bossCharging);
  }
  const maxHp=game.maxHp||100;
  const hp=limit(Number(game.hp)||0,0,maxHp);
  if(hp!==shownHp||maxHp!==shownMaxHp){
   if(maxHp===shownMaxHp&&hp<shownHp)feedback('hurt');
   const meter=$('healthMeter'),fraction=hp/maxHp;
   meter.setAttribute('aria-valuemax',String(maxHp));
   meter.setAttribute('aria-valuenow',String(Math.ceil(hp)));
   textIf('hpValue',Math.ceil(hp)+'/'+maxHp);
   meter.dataset.condition=fraction<=.3?'critico':fraction<=.6?'basso':'buono';
   const scale='scaleX('+fraction+')';
   $('hpBar').style.transform=scale;$('hpTrail').style.transform=scale;
   shownHp=hp;shownMaxHp=maxHp;
  }
  const serial=Number(game.pickupSerial)||0;
  if(serial!==seenPickup){if(serial>seenPickup)feedback('pickup',game);seenPickup=serial}
  const ammo=game.weapon==='shotgun'?game.specialAmmo:game.weapon==='m249'&&game.sawActive?Infinity:game.ammo;
  const reserve=game.weapon==='shotgun'||ammo===Infinity?'':' / '+(game.reserve===Infinity||game.reserve===undefined?'∞':game.reserve);
  textIf('ammoValue',game.reloading?'…':ammo===Infinity?'∞':(ammo??'–')+reserve);
  textIf('pointsValue',fmt(game.points));
  const armor=limit(Math.round(Number(game.armor)||0),0,100),armorMeter=$('armorMeter');
  armorMeter.hidden=armor<=0;
  if(!armorMeter.hidden){const sc='scaleX('+armor/100+')';if($('armorBar').style.transform!==sc){$('armorBar').style.transform=sc;armorMeter.setAttribute('aria-valuenow',String(armor))}}
  const canReload=!game.rolling&&game.weapon!=='shotgun'&&ammo!==Infinity&&!game.reloading&&game.reserve!==0&&game.ammo<(game.capacity||0);
  const fill=(id,ratio)=>{const a=$(id),s='scaleX('+limit(ratio,0,1).toFixed(3)+')';if(a.style.transform!==s)a.style.transform=s};
  const energy=Math.round(limit((game.stamina??6)/6,0,1)*100),track=$('staminaTrack');
  if(track.dataset.energy!==String(energy)){
   track.dataset.energy=String(energy);
   track.setAttribute('aria-valuenow',String(energy));
   track.classList.toggle('spent',energy===0);
   $('staminaBar').style.backgroundColor='hsl('+Math.max(0,Math.round((energy-8)*1.57))+'deg 77% 63%)';
   fill('staminaBar',energy/100)
  }
  fill('rollBar',1-(game.rollCooldown||0)/1.15);
  $('rollBtn').classList.toggle('cooling',game.rollCooldown>0);
  $('rollBtn').setAttribute('aria-disabled',String(game.rollCooldown>0));
  $('reloadBar').parentElement.hidden=!game.reloading;
  if(game.reloading)fill('reloadBar',game.reloadProgress||0);
  $('reloadBtn').classList.toggle('dim',!canReload);
  const shots=game.mode==='coop'||game.trial?0:Number(game.adrenaline)||0;$('adrenalineBtn').hidden=shots<=0;
  if(shots>0)textIf('adrenalineText','Adrenalina ('+shots+')');
  const od=Number(game.overdrive)||0,odNode=$('overdrive'),sword=swordReady();
  const flaming=sword&&(game.flaming===true||od>0);
  swordHUD(sword,flaming,od);
  odNode.hidden=!(od>0||flaming);
  if(!odNode.hidden){
   textIf('overdriveText',flaming?'SPADA INFUOCATA · '+od.toFixed(1).replace('.',',')+' s':'LANCIAGRANATE  '+od.toFixed(1)+' / 15.0 s');
   fill('overdriveBar',od/15)
  }
  // AK-47 unlocks per stage after 5 pistol kills in the current level.
  const tracker=$('akTracker');tracker.hidden=sword||game.akUnlocked!==false||(game.weapons||[]).includes('ak');
  if(!tracker.hidden)textIf('akTracker','AK-47 · '+Math.min(5,Number(game.akKills)||0)+'/5'+(game.mode==='coop'?' in squadra':'')+' con pistola');
  document.body.classList.toggle('slowmo',(Number(game.bulletTime)||0)>0);
  textIf('weaponName',gunNames[game.weapon]||'Pistola');
  const ammoRead=$('weaponName').parentElement,special=String(game.weapon==='shotgun');
  if(ammoRead.dataset.special!==special)ammoRead.dataset.special=special;
  if(armed)renderWeaponOptions();
  textIf('roomText',game.room||datasets[game.world]?.[0]||'Training');
  const zone=game.zoneName||game.room||'',c=game.mode==='training'||game.mode==='tirana'?null:chapter(game.level);
  textIf('levelTag',game.mode==='tirana'?'Tirana  /  Ondata '+(game.wave||1)+' di 6':game.trial?'Prova di Skanderbeg':game.mode==='training'?(game.targetsOn?'Training  /  Bersagli colpiti '+(game.targetHits||0):'Training'):(c?(c.duel?'Duello':c.world+' · '+c.part+'/3'):'Liv. '+(game.level||1)+'  /  '+zone)+(game.wave?'  /  Ondata '+game.wave:''));
  const score=$('hudScore');score.hidden=game.mode!=='arcade'&&game.mode!=='tirana';if(!score.hidden)textIf('hudScore',(game.score||0)+' pt');
  $('hud').classList.toggle('inTrial',!!game.trial);
  if(game.trial){
   textIf('countLabel','Fine prova');
   textIf('countValue',Math.max(0,Math.ceil(game.trialSeconds??45))+' s');
   $('countIcon').hidden=$('exitArrow').hidden=$('exitFloor').hidden=true;
   return
  }
  // The elevator signal applies to both clients. Keep the route visible
  // for the player who still has to enter the cabin.
  const waiting=game.mode==='coop'&&game.waitingMate&&!game.crossing;
  const guiding=game.exitRequired||game.crossing||bossActive||waiting;
  const locked=game.mode!=='training'&&game.sectorHalf&&game.kills<game.sectorHalf;
  textIf('countLabel',waiting?'Attendi la squadra':game.exitRequired?(c?.objective||'Raggiungi l’uscita'):game.crossing?'Obiettivo':duel?'Sconfiggi entrambi':bossActive?'Sconfiggi il boss':locked?'Quota da raggiungere':game.mode==='training'?'In scena':'Rimasti');
  textIf('countValue',waiting||game.crossing?'':game.exitRequired?(Number.isFinite(game.exitDistance)?Math.ceil(game.exitDistance)+' m':''):bossActive||locked?'':game.remaining??0);
  const arrow=$('exitArrow'),floor=$('exitFloor');
  $('countIcon').hidden=!!guiding;
  arrow.hidden=!guiding||!!waiting||!Number.isFinite(game.exitBearing)||(game.crossing&&game.destination===null);
  if(!arrow.hidden){
   const rotation='rotate('+Math.round(game.exitBearing*180/Math.PI)+'deg)';
   if(arrow.style.transform!==rotation)arrow.style.transform=rotation
  }
  if('exitRequired' in state && !('exitFloorHint' in state))game.exitFloorHint='';
  const hint=waiting?'':game.crossing?game.objective?.replace(' -> ',' · '):locked?game.kills+' / '+game.sectorHalf+' eliminati':
   game.exitRequired&&['Sali','Scendi'].includes(game.exitFloorHint)?game.exitFloorHint:'';
  floor.hidden=!hint;
  if(hint)textIf('exitFloor',hint)
 }
 function equip(id){
  if(swordReady()||id==='sword'||game.mode==='coop'&&$('armsBtn').hidden)return;
  if(id==='launcher'&&!(game.weapons||[]).includes(id)){
   if(game.overdrive>0&&game.weapon==='launcher'){closeArms();return}
   notice('Bonus di 15 s ogni minuto. Sbloccalo per sempre in Armeria.');
   return
  }
  if((game.weapons||[]).includes(id)){
   if(cb.equip?.(id)===false&&game.overdrive>0)notice('Lanciagranate illimitato attivo');
   closeArms()
  }
 }
 function renderWeaponOptions(){
  // The permanent launcher appears in this player's authoritative inventory.
  const od=game.overdrive>0&&game.weapon==='launcher';
  const available=game.weapons||[],table=game.ammoTable||{};
  const finite=available.filter(id=>table[id]&&table[id][1]!==Infinity);
  const signature=[available.join(','),od,game.weapon,game.specialAmmo,game.sawActive,progression.sawArmed(),finite.map(id=>table[id].join('/')).join(',')].join('|');
  if(signature===weaponSignature)return;
  weaponSignature=signature;
  const wrap=$('weaponOptions');wrap.replaceChildren();
  for(const id of gunOrder){
   const title=gunNames[id]||id,can=available.includes(id);
   // Store guns appear once bought; the base set shows its locks.
   if((id==='shotgun'||!['pistol','ak','launcher'].includes(id))&&!can)continue;
   const b=button('','choice',()=>equip(id));b.dataset.equip=id;b.disabled=!can;b.append(icon(can?(game.weapon===id?'check':'ammo'):'lock'),el('span','',title));
   if(id==='launcher')b.append(el('small','specialCharges',can?'Permanente':od?'Attivo':'15 s / 60 s'));
   else if(id==='m249'&&(game.sawActive||game.mode!=='training'&&progression.sawArmed()))b.append(el('small','specialCharges',game.sawActive?'∞ No ricarica':'∞ Al primo colpo'));
   else if(id==='shotgun')b.append(el('small','specialCharges',game.specialAmmo+' '+(game.specialAmmo===1?'carica':'cariche')));
   else if(finite.includes(id))b.append(el('small','specialCharges',table[id][0]+'/'+table[id][1]));
   if(!can)b.setAttribute('aria-label',title+' bloccata');selected(b,id===game.weapon);wrap.append(b)
  }
 }
 function openArms(){
  if(swordReady()||game.mode==='coop'&&$('armsBtn').hidden)return;
  if(armed){closeArms();return}
  clearInput();armed=true;$('armsBtn').setAttribute('aria-expanded','true');$('weaponPanel').hidden=false;renderWeaponOptions()
 }
 function bindControls(){
  function dragControl(node,state,start,move,stop){
   node.addEventListener('pointerdown',e=>{
    if(screen!=='play'||bulletCam||!$('reconnect').hidden||game.mode==='coop'&&game.down||state.id!==null||(e.pointerType==='mouse'&&e.button!==0))return;
    if(armed){closeArms();e.preventDefault();return}
    state.id=e.pointerId;state.x=e.clientX;state.y=e.clientY;
    try{node.setPointerCapture(e.pointerId)}catch(_){}
    start?.(e);e.preventDefault()
   });
   node.addEventListener('pointermove',e=>{
    if(state.id!==e.pointerId||screen!=='play')return;
    move(e,e.clientX-state.x,e.clientY-state.y);
    if(state!==joyState){state.x=e.clientX;state.y=e.clientY}
    e.preventDefault()
   });
   const release=e=>{
    if(state.id!==e.pointerId)return;
    if(e.type!=='pointerup'){
     if(state===fireTouch&&!fireKey)input.attackTap=false;
     if(state===rollTouch)input.roll=false;
    }
    state.id=null;stop?.(e)
   };
   for(const event of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(event,release)
  }
  function positionJoy(e){
   const b=$('joy').getBoundingClientRect(),r=Math.max(28,b.width*.37);
   const dx=e.clientX-b.left-b.width/2,dy=e.clientY-b.top-b.height/2;
   const length=Math.hypot(dx,dy),capped=Math.min(1,length/r);
   const mapped=Math.max(0,(capped-.09)/.91),nx=length?dx/length:0,ny=length?dy/length:0;
   joyState.x=nx*mapped;joyState.y=-ny*mapped;
   $('knob').style.transform='translate('+(nx*capped*r*.68).toFixed(1)+'px,'+(ny*capped*r*.68).toFixed(1)+'px)';
   movement()
  }
  const addLook=(e,dx,dy)=>{
   input.lookX+=dx;input.lookY+=dy;
   if(Math.abs(dx)+Math.abs(dy)>1)gesture('look');
  };
  dragControl($('joy'),joyState,positionJoy,positionJoy,()=>{joyState.x=joyState.y=0;$('knob').style.transform='';movement()});
  dragControl($('lookzone'),drag,null,addLook,null);
  // Keep quick taps even if touch down and up both fall between simulation ticks.
  const touchAttack=()=>{input.attackTap=true;movement()};
  dragControl($('fire'),fireTouch,touchAttack,addLook,movement);
  const startRoll=()=>{
   if(screen!=='play'||bulletCam||armed||!$('reconnect').hidden||game.down)return;
   input.roll=true;
   gesture('roll');
  };
  dragControl($('rollBtn'),rollTouch,startRoll,()=>{},null);
  $('rollBtn').addEventListener('click',e=>{if(e.detail===0)startRoll()});
  const moveCodes=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'];
  window.addEventListener('keydown',e=>{
   if(e.key==='Escape'){if(!e.repeat&&back())e.preventDefault();return}
   if(screen!=='play'||bulletCam||!$('reconnect').hidden||game.mode==='coop'&&game.down||e.ctrlKey||e.altKey||e.metaKey)return;
   if(moveCodes.includes(e.code)){
    keys.add(e.code);movement();e.preventDefault()
   }else if(e.code==='Space'){
    if(e.repeat&&!fireKey)return;
    if(!fireKey)input.attackTap=true;
    fireKey=true;movement();e.preventDefault()
   }
   else if(/^Digit[0-9]$/.test(e.code)){if(!e.repeat){const n=Number(e.code[5]);equip(gunOrder[(n+9)%10])}e.preventDefault()}
   else if(e.code==='KeyC'&&!e.repeat){startRoll();e.preventDefault()}
   else if(e.code==='KeyR'&&!e.repeat&&!swordReady()){cb.reload?.();e.preventDefault()}
   else if(e.code==='KeyB'&&!e.repeat){openStore();e.preventDefault()}
   else if(e.code==='KeyF'&&game.mode!=='coop'&&!game.trial&&!e.repeat){cb.adrenaline?.();e.preventDefault()}
   else if(e.code==='KeyQ'&&!e.repeat){openArms();e.preventDefault()}
  });
  window.addEventListener('keyup',e=>{
   if(moveCodes.includes(e.code)){keys.delete(e.code);movement()}
   else if(e.code==='Space'){fireKey=false;movement()}
  });
  const interrupt=()=>{clearInput();if(screen==='play'&&$('reconnect').hidden)pause()};
  window.addEventListener('blur',interrupt);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt()});
  $('hud').addEventListener('contextmenu',e=>e.preventDefault());
  $('backBtn').onclick=back;$('pauseBtn').onclick=pause;$('armsBtn').onclick=openArms;$('closeArms').onclick=closeArms;
  $('storeBtn').onclick=openStore;$('reloadBtn').onclick=()=>{if(swordReady()||game.mode==='coop'&&game.down)return;closeArms();cb.reload?.()};
  $('adrenalineBtn').onclick=()=>{if(game.mode==='coop'||game.trial)return;closeArms();cb.adrenaline?.()};
  $('skipLesson').onclick=finishLesson;
  $('leaveReconnect').onclick=()=>leaveCoop();
  $('homeCoop').onclick=()=>openCoop();
  $('cancelCoopLoad').onclick=$('cancelCoopInterlude').onclick=()=>{
   if(game.mode==='coop'&&(screen==='loading'||screen==='interlude'))leaveCoop();
  };
  $('homeContinue').onclick=continueCampaign;
  $('homeCity').onclick=()=>{
   panel('city','Tirana');
   const go=footer('Entra a Tirana',()=>{if(screen==='city'&&!go.disabled)startSession({mode:'tirana',world:'tirana',level:1})},'startCity');
   go.append(icon('play'));
   window.UTOpenWorld.preview(body(),go,el)
  };
  $('homeTraining').onclick=()=>enterSetup('training');$('homeArcade').onclick=()=>enterSetup('arcade');
  $('homeHeroes').onclick=heroPanel;$('homeStore').onclick=()=>storePanel('home');
  $('homeSettings').onclick=()=>settingsPanel('home')
 }
 function init(callbacks){cb=callbacks||{};if(!persistControls){bindControls();persistControls=true}renderHeroes();syncSettings();setScreen('boot')}
 function setProgress(value){
  const n=Number(value);if(!Number.isFinite(n))return;
  maxLevel=limit(Math.floor(n),1,totals.length);campaignLabel();
  if(screen==='setup'&&setupMode==='arcade')setupPanel()
 }
 window.ArcUI={checkpoint,init,setAutoQuality,openCoop,coopStatus,setCoopProgress,setProgress,setHeroes,input,resetInput:clearInput,setBulletCam,updateHUD,feedback,lens,finish,openPause,confirmPause,openMenu,fadeBoot,revealMenu,showInterlude,showLoading,showGame,back,notice,banner,openStore,
  shipMotion(){return config.shipMotion},get settings(){return copy(config)},get screen(){return screen}}
})();
