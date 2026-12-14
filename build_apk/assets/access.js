/* One post-mix gain per category. Controls and speech stay local to each phone. */
(function(host){
 'use strict';
 const KEY='turno.access.1',names={music:'Musica',voices:'Voci',effects:'Effetti',ambient:'Ambiente'};
 const defaults={music:100,voices:100,effects:100,ambient:100,muted:false,
  shake:2,bulletCam:true,captions:'boss',direction:true,italian:true};
 const prefs={...defaults};
 try{
  const saved=host.UTProfile.read(KEY,{});
  for(const k in defaults){
   const v=saved[k];
   if(typeof defaults[k]==='boolean'&&typeof v==='boolean')prefs[k]=v;
   if(k in names&&Number.isFinite(v))prefs[k]=Math.max(0,Math.min(100,Math.round(v)));
  }
  if([0,1,2].includes(saved.shake))prefs.shake=saved.shake;
  if(['off','boss','all'].includes(saved.captions))prefs.captions=saved.captions;
 }catch(_){}
 function save(){host.UTProfile.write(KEY,prefs)}
 let context=null,sources=null,current=null;
 const outputs=Object.create(null);
 let focused=false,storyActive=false;
 function gain(k){
  if(prefs.muted)return 0;
  return prefs[k]/100*(k==='ambient'&&focused&&prefs.voices>0?.44:1);
 }
 // Keep the user's slider unchanged. The ambient bus recovers more slowly
 // than it ducks, so short pauses in a sentence do not pump the background.
 function focusSpeech(active){
  storyActive=!!active;
  refreshFocus();
 }
 function refreshFocus(){
  const target=storyActive||cues.some(c=>c.kind!=='zombie');
  if(focused===target)return;
  focused=target;
  if(!context||context.state==='closed')return;
  const level=outputs.ambient.gain;
  level.cancelScheduledValues(context.currentTime);
  level.setTargetAtTime(gain('ambient'),context.currentTime,focused?.04:.24);
 }
 function bus(ctx,k){
  if(ctx!==context){
   context=ctx;
   for(const name in names){
    const g=ctx.createGain();g.gain.value=gain(name);
    g.connect(ctx.destination);outputs[name]=g;
   }
  }
  return outputs[k];
 }
 function refresh(){
  if(!context||context.state==='closed')return;
  for(const k in names){
   const param=outputs[k].gain,t=context.currentTime;
   param.cancelScheduledValues(t);
   param.setTargetAtTime(gain(k),t,.009);
  }
 }
 function samples(ctx,bank){bus(ctx,'music');sources=bank}
 function stopPreview(){
  if(!current)return;
  const old=current;current=null;
  const t=context.currentTime;
  old.level.gain.cancelScheduledValues(t);
  old.level.gain.setTargetAtTime(0,t,.006);
  old.src.stop(t+.03);
 }
 function preview(k){
  stopPreview();
  if(!gain(k)||!sources||context.state!=='running')return;
  const buf=sources[k]();
  // On the main screen the live menu score previews music without a second loop.
  if(!buf)return;
  const src=context.createBufferSource(),level=context.createGain();
  const t=context.currentTime,len=Math.min(buf.duration,k==='music'?1.65:1.16);
  src.buffer=buf;src.connect(level);level.connect(outputs[k]);
  const peak=k==='music'?.20:k==='voices'?.92:1;
  level.gain.setValueAtTime(0,t);level.gain.linearRampToValueAtTime(peak,t+.008);
  level.gain.setValueAtTime(peak,t+len-.09);level.gain.linearRampToValueAtTime(0,t+len);
  current={src,level};
  src.onended=()=>{src.disconnect();level.disconnect();if(current?.src===src)current=null};
  src.start(t,0,len);
 }

 // Prefer a small disclosure to a second settings screen. Native range inputs
 // work for taps, swipes and keyboard changes, even with no Web Audio context.
 function controls(panel,{el,button,selected,section}){
  function group(id,title){
   const box=el('details','accessGroup'),head=el('summary','',title);
   box.id=id;box.append(head);panel.append(box);
   box.ontoggle=()=>{
    if(!box.open){if(id==='audioControls')stopPreview();return}
    const other=box===mixer?visual:mixer;
    other.open=false;
    // Keep the title and first controls in reach on a small landscape screen.
    if(box.offsetHeight>panel.clientHeight)panel.scrollTop+=box.getBoundingClientRect().top-panel.getBoundingClientRect().top;
    else box.scrollIntoView({block:'nearest'});
   };
   return box;
  }
  const mixer=group('audioControls','Audio e volumi'),visual=group('cameraControls','Visuale e sottotitoli');
  const sliders={},values={},actions=el('div','choiceGrid');
  function paint(){
   for(const k in names){
    sliders[k].value=String(prefs[k]);values[k].textContent=prefs[k]+'%';
    sliders[k].setAttribute('aria-valuetext',values[k].textContent);
   }
   selected(mute,prefs.muted);mute.textContent=prefs.muted?'Riattiva audio':'Muto';
   mixer.classList.toggle('muted',prefs.muted);
  }
  for(const k in names){
   const row=el('div','mixRow'),id='volume-'+k;
   const input=sliders[k]=el('input'),out=values[k]=el('output'),label=el('label','',names[k]);
   label.htmlFor=id;out.setAttribute('for',id);
   input.id=id;input.type='range';input.min='0';input.max='100';input.step='1';
   input.oninput=()=>{
    prefs[k]=Number(input.value);out.textContent=prefs[k]+'%';
    input.setAttribute('aria-valuetext',out.textContent);refresh();
   };
   input.onchange=()=>{input.oninput();save();preview(k)};
   row.append(label,input,out);mixer.append(row);
  }
  const mute=button('Muto','soft',()=>{
   prefs.muted=!prefs.muted;stopPreview();paint();refresh();save();
  },'muteAll');
  const reset=button('Ripristina','soft',()=>{
   for(const k in names)prefs[k]=defaults[k];
   prefs.muted=false;stopPreview();paint();refresh();save();
  },'resetAudio');
  reset.setAttribute('aria-label','Ripristina i volumi');
  mute.setAttribute('aria-label','Muto');
  actions.append(mute,reset);mixer.append(actions);paint();
  function choice(key,label,items){
   const line=el('div','accessChoice');
   line.setAttribute('role','group');line.setAttribute('aria-label',label);
   section(label,visual).append(line);
   for(const [id,title] of items){
    const b=button(title,'choice',()=>{
     prefs[key]=id;
     for(const other of line.children)selected(other,other===b);
     if(key==='captions')directions.disabled=language.disabled=id==='off';
     save();
    },key+'-'+id);
    selected(b,id===prefs[key]);line.append(b);
   }
  }
  function toggle(key,title){
   const label=el('label','checkRow'),input=el('input');
   input.type='checkbox';input.id=key;input.checked=prefs[key];
   input.onchange=()=>{prefs[key]=input.checked;save()};
   label.append(el('span','',title),input);visual.append(label);
   return input;
  }
  choice('shake','Scuotimento della visuale',[[0,'Nullo'],[1,'Lieve'],[2,'Pieno']]);
  visual.append(el('p','hint reducedNote','Il dispositivo ha disattivato lo scuotimento.'));
  toggle('bulletCam','Bullet Cam in singolo');
  choice('captions','Sottotitoli',[['off','No'],['boss','Solo boss'],['all','Tutti']]);
  const language=toggle('italian','Traduci i dialoghi in italiano');
  const directions=toggle('direction','Direzione delle voci');
  language.disabled=directions.disabled=prefs.captions==='off';
 }

 // Times are local to the supplied recordings, including the opening growls.
 const words={
  hero:{
   1:[0,'Po të qifsha robt!'],
   2:[0,'O, më hëngsh mutin!'],
   3:[0,'I robqiri i mutit!'],
   4:[0,'Pë, bythqir!'],
   5:[0,'Ho ho ho! Pu pu pu pu pu!'],
   6:[0,'Ah, mut muti!'],
   7:[0,'Eh… puf!'],
   8:[0,'Robqirat e mutit!',1.56,'Më hëngsh mutin!',2.56,'Bythqirat e mutit!']
  },
  zombie:{
   1:[0,'[Grugnito]',1.18,'Vi darò i soldi! Vi darò i soldi!',3.43,'Le tasse… taglio le tasse!'],
   2:[0,'[Ringhia]',2.07,'Lekët, lekët!',3.14,'Do t’ju premtoj një pension më të lartë!'],
   3:[0,'Një Shqipëri më të fortë!',2.42,'Një Shqipëri më të fortë!'],
   4:[0,'Do bëheni të pasur me ne!',1.83,'Do bëheni me ne të pasur!',3.36,'Të pasur do bëheni!',5.06,'[Ringhia]'],
   5:[0,'Taksa zero!',1.63,'Zero taksa për të gjithë!',3.72,'Zero taksa për aktivitetet!',5.87,'Zero!']
  }
 };
 const italian=new Map([
  ['Po këta bythqirat…','E questi stronzi…'],
  ['Ça mutin po thotë bythqiri?','Che cazzo sta dicendo quello stronzo?'],
  ['Bythqirat e mutit!','Stronzi di merda!'],
  ['Po të qifsha robt!','Maledetto bastardo!'],
  ['O, më hëngsh mutin!','Ma vai a cagare!'],
  ['I robqiri i mutit!','Lurido bastardo!'],
  ['Pë, bythqir!','Puh, stronzo!'],
  ['Ah, mut muti!','Ah, pezzo di merda!'],
  ['Robqirat e mutit!','Bastardi di merda!'],
  ['Më hëngsh mutin!','Vai a cagare!'],
  ['Lekët, lekët!','I soldi, i soldi!'],
  ['Do t’ju premtoj një pension më të lartë!','Vi prometto una pensione più alta!'],
  ['Një Shqipëri më të fortë!','Un’Albania più forte!'],
  ['Do bëheni të pasur me ne!','Con noi diventerete ricchi!'],
  ['Do bëheni me ne të pasur!','Diventerete ricchi con noi!'],
  ['Të pasur do bëheni!','Ricchi, diventerete!'],
  ['Taksa zero!','Zero tasse!'],
  ['Zero taksa për të gjithë!','Zero tasse per tutti!'],
  ['Zero taksa për aktivitetet!','Zero tasse per le imprese!'],
  ['Gjithçka ka një çmim!','Tutto ha un prezzo!'],
  ['Merrni lekët!','Prendete i soldi!'],
  ['Nuk më shpëton dot!','Non mi sfuggi!'],
  ['Një prerje e pastër!','Un taglio netto!'],
  ['Radha jote tani!','Ora tocca a te!'],
  ['Miliarda në erë!','Miliardi in fumo!'],
  ['Asnjë provë nuk mbetet!','Nessuna prova resterà!'],
  ['Nein! Nein! Nein!','No! No! No!'],
  ['Das war ein Befehl!','Era un ordine!']
 ]);
 function translate(text){return prefs.italian?(italian.get(text)||text):text}
 const cues=[],rank={zombie:1,hero:2,world:3,boss:3};
 let visible=null,lastPhrase='',lastBearing='',bubble,label,phrase,bearing;
 const arrows=['↑','↗','→','↘','↓','↙','←','↖'];
 const bearings=['davanti','davanti a destra','a destra','dietro a destra','dietro','dietro a sinistra','a sinistra','davanti a sinistra'];
 function now(){return context?.state==='running'?context.currentTime:host.performance.now()/1000}
 function hide(){
  if(!visible)return;
  visible=null;bubble.hidden=true;
 }
 function finish(owner){
  if(!owner)return;
  for(let i=cues.length-1;i>=0;i--)if(cues[i].owner===owner){
   if(cues[i]===visible)hide();
   cues.splice(i,1);
  }
  refreshFocus();
 }
 function clear(){cues.length=0;hide();focusSpeech(false)}
 function speak(owner,kind,id,name,position,duration,delay=0){
  if(kind==='zombie'&&prefs.captions!=='all')return;
  const lines=kind==='boss'?[0,id]:words[kind]?.[id];
  if(!lines||!owner||!lines[1])return;
  finish(owner);
  const start=now()+Math.max(0,delay);
  cues.push({owner,kind,name:name||'Boss',position,start,end:start+duration,lines});
  refreshFocus();
 }
 // Called with the existing 20 Hz dialogue tick. Simultaneous lines share one
 // caption. Bosses have priority, then heroes, then the nearest speaking enemy.
 function update(player,yaw){
  if(!cues.length)return;
  const t=now();
  let best=null,priority=0,dist=Infinity;
  for(let i=cues.length-1;i>=0;i--){
   const item=cues[i];
   if(t>=item.end){if(visible===item)hide();cues.splice(i,1);continue}
   if(t<item.start||prefs.captions==='off'||prefs.captions==='boss'&&rank[item.kind]<3)continue;
   const p=item.position,r=rank[item.kind];
   const d=p?Math.hypot(p.x-player.x,p.y-player.y-1.6,p.z-player.z):0;
   if(item.kind==='zombie'&&d>=40)continue;
   if(r>priority||r===priority&&(d<dist-.9||item===visible&&d<dist+.9)){
    priority=r;dist=d;best=item;
   }
  }
  refreshFocus();
  if(!best){hide();return}
  if(!bubble){
   bubble=host.document.getElementById('bossSpeech');label=host.document.getElementById('speechName');
   phrase=host.document.getElementById('speechText');bearing=host.document.getElementById('speechDirection');
  }
  if(best!==visible){
   visible=best;label.textContent=best.name;bubble.dataset.speaker=best.kind;
   bubble.hidden=false;
  }
  let i=0;
  while(i+2<best.lines.length&&best.lines[i+2]<=t-best.start)i+=2;
  const line=translate(best.lines[i+1]);
  if(lastPhrase!==line)phrase.textContent=lastPhrase=line;
  const p=best.position;
  let dir=-1;
  if(p&&prefs.direction){
   const dx=p.x-player.x,dz=p.z-player.z;
   dir=(Math.round((yaw-Math.atan2(dx,dz))*4/Math.PI)%8+8)%8;
  }
  if(lastBearing!==dir){
   lastBearing=dir;bearing.hidden=dir===-1;
   if(dir!==-1){
    bearing.textContent=arrows[dir];bearing.setAttribute('aria-label',bearings[dir]);
   }
  }
 }
 host.UTAccess={bus,translate,focusSpeech,samples,controls,stopPreview,speak,finish,update,clear,
  get bulletCam(){return prefs.bulletCam},get shake(){return prefs.shake===1?.38:prefs.shake/2},
  get captions(){return prefs.captions},
  get voicesAudible(){return gain('voices')>0}
 };
})(typeof window==='undefined'?globalThis:window);
