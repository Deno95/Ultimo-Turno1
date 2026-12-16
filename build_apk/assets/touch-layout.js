/* Geometry in CSS pixels. Observers follow safe-area and content changes,
   including the width of the vitals strip, without polling during gameplay. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const hud=$('hud'),joy=$('joy'),roll=$('moveActions'),actions=hud.querySelector('.gunControls');
 const side=actions.querySelector('.gunSide'),fire=$('fire'),vitals=$('vitals');
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const safe=(n,lo,hi,fallback)=>Number.isFinite(n)?clamp(n,lo,hi):fallback;
 const key='turno.touchLayout',defaults={large:false,moveX:0,moveY:0,actX:0,actY:0};
 const prefs={...defaults};
 const items=[
  ['joy','Movimento','arcade'],['fire','Fuoco','aim'],['rollBtn','Rotola','roll'],
  ['armsBtn','Armi','loadout'],['reloadBtn','Ricarica','retry'],
  ['adrenalineBtn','Adrenalina','life'],['bikeBtn','Bici','trail']
 ];
 // The profile format intentionally accepts only flat settings. Store absolute
 // percentages and normalized centres rather than screen-specific CSS pixels.
 const ids=items.map(([id])=>id);
 let cancel=null;
 try{
  const saved=window.UTProfile.read(key,{})||{};
  const prior=safe(window.UTProfile.read('turno.settings',{})?.sensitivity,.45,1.9,1);
  prefs.large=saved.large===true;
  for(const k of ['moveX','moveY','actX','actY'])
   prefs[k]=Math.round(safe(saved[k],-2,3,0));
  for(const k of ['horizontal','vertical'])prefs[k]=safe(saved[k],.25,2.5,prior);
  prefs.custom=saved.custom===true;
  for(const id of ids){
   for(const k of ['X','Y'])if(Number.isFinite(saved[id+k]))prefs[id+k]=clamp(saved[id+k],0,1);
   if(Number.isFinite(saved[id+'Size']))prefs[id+'Size']=clamp(saved[id+'Size'],65,170);
   if(Number.isFinite(saved[id+'Alpha']))prefs[id+'Alpha']=clamp(saved[id+'Alpha'],35,100);
  }
 }catch(_){}
 const save=data=>window.UTProfile.write(key,data);
 const px=(node,prop,value)=>{
  const v=Math.round(value)+'px';
  if(node.style[prop]!==v)node.style[prop]=v;
 };
 function position(node,left,inset,bottom){
  const free=left?'right':'left';
  if(node.style[free]!=='auto')node.style[free]='auto';
  px(node,left?'left':'right',inset);
  px(node,'bottom',bottom);
 }
 // A single geometry solver serves the editor and all three play modes.
 // It works on an inset rectangle, never on the renderer's pixel ratio.
 function region(w,h){
  const top=clamp(Math.round(.14*h),62,94),bottom=clamp(Math.round(.11*h),54,84);
  const a=clamp(Math.round(w*.052),18,46);
  return {w,h,top,floor:h-bottom,reticle:{x:w/2,y:h/2,w:2*a,h:38}};
 }
 function nearest(box,area,used){
  const {w,h}=box,loX=6+w/2,hiX=area.w-loX,loY=area.top+h/2,hiY=area.floor-h/2;
  if(loX>hiX||loY>hiY)return null;
  const x=clamp(box.x,loX,hiX),y=clamp(box.y,loY,hiY);
  const free=(cx,cy)=>!used.some(b=>Math.abs(cx-b.x)<(w+b.w)/2+5&&Math.abs(cy-b.y)<(h+b.h)/2+5);
  if(free(x,y))return {...box,x,y};
  // Every valid closest position is on a boundary of the available space.
  const xs=[x,loX,hiX],ys=[y,loY,hiY];
  for(const b of used){
   const mx=(w+b.w)/2+6,my=(h+b.h)/2+6;
   xs.push(b.x-mx,b.x+mx);ys.push(b.y-my,b.y+my);
  }
  let best=null,dist=Infinity;
  for(const cx of xs)if(cx>=loX&&cx<=hiX)for(const cy of ys)if(cy>=loY&&cy<=hiY){
   const d=(cx-x)**2+(cy-y)**2;
   if(d<dist&&free(cx,cy)){best={...box,x:cx,y:cy};dist=d}
  }
  return best;
 }
 function sizes(w,h,p,shrink=1){
  const tight=w<680||h<324;
  const stick=Math.min(clamp(h*.232,107,164),w*.32),hit=Math.min(clamp(h*.166,73,109),w*.24);
  const scale=clamp(h/480,1,1.22);
  const pills=tight?[52,50]:[103*scale,50*scale];
  const base={joy:[stick,stick],fire:[hit,hit],rollBtn:[62*scale,54*scale],bikeBtn:[62*scale,54*scale],
   armsBtn:pills,reloadBtn:pills,adrenalineBtn:tight?pills:[128*scale,50*scale]};
  const boxes={};
  for(const id of ids){
   const factor=shrink*(p[id+'Size']??(p.large?115:100))*.01;
   const min=id==='joy'?76:id==='fire'?50:44;
   const size=n=>Math.max(min,Math.round(n*factor));
   boxes[id]={w:size(base[id][0]),h:size(base[id][1]),alpha:(p[id+'Alpha']??100)*.01};
  }
  return boxes;
 }
 function layout(area,p,lefty){
  const {w,h,floor}=area,portrait=h>w;
  // Only shrink on unusually small screens where even relocation doesn't fit.
  for(const scale of [1,.86,.72,.56,.4]){
   const b=sizes(w,h,p,scale);
   const mov=clamp(w*.037+p.moveX*clamp(w*.013,6,18),9,90);
   const act=clamp(w*.035+p.actX*clamp(w*.013,6,18),9,90);
   const moveBottom=Math.min(floor,floor-p.moveY*clamp(h*.035,8,24));
   const actBottom=Math.min(floor,floor-p.actY*clamp(h*.035,8,24));
   function anchor(id,x,y){
    const box=b[id];
    box.x=Number.isFinite(p[id+'X'])?w*p[id+'X']:x+box.w/2;
    box.y=Number.isFinite(p[id+'Y'])?h*p[id+'Y']:y-box.h/2;
   }
   anchor('joy',mov,moveBottom);
   anchor('fire',w-act-b.fire.w,actBottom);
   const rollX=portrait?mov:mov+b.joy.w+9,rollY=moveBottom-(portrait?b.joy.h+10:0);
   anchor('rollBtn',rollX,rollY);
   anchor('bikeBtn',rollX,rollY-b.rollBtn.h-8);
   const end=w-act-(portrait?0:b.fire.w+12);
   let level=actBottom-(portrait?b.fire.h+24:0);
   for(const id of ['armsBtn','reloadBtn','adrenalineBtn']){
    anchor(id,end-b[id].w,level); level-=b[id].h+7;
   }
   const used=[area.reticle];
   for(const id of ids){
    const placed=nearest(b[id],area,used);
    if(!placed)break;
    b[id]=placed;used.push(placed);
   }
   if(used.length!==ids.length+1)continue;
   if(lefty)for(const id of ids)b[id].x=w-b[id].x;
   return b;
  }
  // A tiny split-screen window may not have room for arbitrary centres.
  // Reserve two thumb columns per side without shrinking any hitbox below 44.
  if(w>=316&&floor-area.top>=100){
   const b=sizes(w,h,p,0);
   const spots={joy:[44,floor-38],rollBtn:[110,floor-22],bikeBtn:[110,floor-72],
    fire:[w-31,floor-25],armsBtn:[w-84,floor-22],reloadBtn:[w-84,floor-72],adrenalineBtn:[w-31,floor-78]};
   for(const id of ids){
    const [x,y]=spots[id];
    b[id].x=lefty?w-x:x;b[id].y=y;
   }
   return b;
  }
  return null;
 }
 function geometry(node,b){
  const set=(name,num)=>node.style.setProperty('--tc-'+name,Math.round(num)+'px');
  set('x',b.x-b.w*.5);set('y',b.y-b.h*.5);
  set('w',b.w);set('h',b.h);
  set('icon',clamp(b.h*.35,16,36));
  node.style.setProperty('--tc-a',String(b.alpha));
  node.classList.toggle('tcSmall',b.w<90);
  node.classList.toggle('tcTiny',b.w<56);
 }
 function arrange(){
  const w=hud.clientWidth,h=hud.clientHeight;
  if(!w||!h)return;
  const lefty=document.body.classList.contains('lefty');
  const stacked=h>w,short=h<=330,large=prefs.large;
  hud.classList.toggle('touchStacked',stacked);
  hud.classList.toggle('touchCompact',!stacked&&(w<680||w<780&&large));
  hud.classList.toggle('touchLarge',large);
  const placed=(prefs.custom||w<475&&h<=310)&&layout(region(w,h),prefs.custom?prefs:{...defaults,large},lefty);
  hud.classList.toggle('touchCustom',!!placed);
  if(placed){
   let free=w*.48;
   for(const id of ids){
    const n=$(id);if(!n)continue;
    n.dataset.touchSlot=id;
    const b=placed[id];geometry(n,b);
    if(b.y+b.h*.5>h*.64)free=Math.min(free,Math.abs(b.x-w*.5)*2-b.w-14);
   }
   hud.style.setProperty('--free-width',Math.round(Math.max(108,free))+'px');
   return;
  }
  const stepX=clamp(w*.013,6,18),stepY=clamp(h*.035,8,24);
  const reach=w/2-(stacked?8:w<490?12:28);
  const base=short?97:clamp(h*.23,112,165);
  const stick=Math.min(base*(large?1.16:1),reach-(stacked?12:84));
  const hit=Math.min(clamp(h*.16,70,108)*(large?1.21:1),reach-(stacked?10:84));
  const edge=short?12:clamp(h*.054,17,62);
  const low=Math.max(42,h-vitals.offsetTop+6);
  const gutter=Math.max(0,(w-vitals.offsetWidth)/2-8);
  px(joy,'width',stick);px(joy,'height',stick);
  px(fire,'width',hit);px(fire,'height',hit);
  const rollW=roll.offsetWidth,rollH=roll.offsetHeight;
  const pad=clamp(clamp(w*.043,17,84)+stepX*prefs.moveX,9,reach-stick-(stacked?0:rollW+4));
  const right=clamp(clamp(w*.037,15,80)+stepX*prefs.actX,9,reach-actions.offsetWidth);
  const clearWidth=w-2*Math.max(pad+stick+(stacked?0:rollW+4),right+actions.offsetWidth)-14;
  const width=Math.round(Math.max(108,clearWidth))+'px';
  if(hud.style.getPropertyValue('--free-width')!==width)hud.style.setProperty('--free-width',width);
  const maxHeight=h-Math.min(95,h*.30);
  const moveFloor=pad+stick>gutter||stacked?low:9;
  const jy=clamp(edge+stepY*prefs.moveY,moveFloor,maxHeight-stick-(stacked?rollH+12:0));
  const ry=stacked?jy+stick+12:clamp(Math.max(short?50:54,h*.08)+stepY*prefs.moveY,low,maxHeight-rollH);
  const ay=clamp(edge+stepY*prefs.actY,right+hit>gutter||stacked?low:9,maxHeight-(stacked?actions.offsetHeight:Math.max(hit,side.offsetHeight)));
  position(joy,!lefty,pad,jy);
  position(roll,!lefty,stacked?pad:pad+stick+4,ry);
  const bike=$('bikeBtn');
  if(bike)position(bike,!lefty,stacked?pad:pad+stick+4,ry+rollH+7);
  // Auxiliary buttons always clear the health strip, even when fire is lower.
  px(side,'marginBottom',stacked?0:Math.max(3,low-ay));
  position(actions,lefty,right,ay);
 }
 let pending=0;
 function schedule(){
  if(!pending)pending=requestAnimationFrame(()=>{pending=0;arrange()});
 }
 const observe=new ResizeObserver(schedule);
 for(const node of [hud,vitals,side,roll])observe.observe(node);
 const changes=new MutationObserver(arrange);
 changes.observe(document.body,{attributes:true,attributeFilter:['class']});
 changes.observe(hud,{attributes:true,attributeFilter:['hidden']});
 function sensitivityPanel(parent,{el,button,section},prior=1){
  const box=section('Sensibilità della visuale',parent),rows=[];
  for(const [name,title,axis] of [['horizontal','Orizzontale','X'],['vertical','Verticale','Y']]){
   const label=el('label','touchAxis'),slide=el('input'),out=el('output');
   slide.id='sensitivity'+axis;slide.name=slide.id;slide.type='range';slide.min='25';slide.max='250';slide.step='5';
   slide.setAttribute('aria-label','Sensibilità '+title.toLowerCase());
   const paint=()=>{
    slide.value=String(Math.round((prefs[name]??prior)*100));
    out.textContent=slide.value+'%';slide.setAttribute('aria-valuetext',out.textContent);
   };
   slide.oninput=()=>{prefs[name]=Number(slide.value)/100;paint()};
   slide.onchange=()=>{slide.oninput();save(prefs)};
   label.append(el('span','',title),slide,out);box.append(label);paint();rows.push(paint);
  }
  box.append(button('Ripristina al 100%','soft',()=>{
   prefs.horizontal=prefs.vertical=1;rows.forEach(fn=>fn());save(prefs);
  },'touchAimReset'));
 }

 function cancelEditor(){
  if(!cancel)return false;
  cancel();return true;
 }
 function editor({el,button,icon},lefty,onApply){
  if(cancel)return;
  const root=el('section','tcBoard'),menu=$('menuRoot'),host=$('interface');
  root.setAttribute('role','dialog');root.setAttribute('aria-label','Posiziona i comandi');
  root.setAttribute('aria-modal','true');root.id='touchEditor';
  const last=document.activeElement,wasInert=menu.inert;
  const header=el('header','tcBar'),toolbar=el('div','tcBar tcTools');
  const label=el('strong','tcLabel'),title=el('h2','','Trascina i comandi');
  const msg=el('p','tcNote');msg.setAttribute('role','status');
  const fresh=()=>({...defaults,custom:true,horizontal:prefs.horizontal,vertical:prefs.vertical});
  let draft=prefs.custom?{...prefs}:{...fresh(),large:prefs.large,moveX:prefs.moveX,moveY:prefs.moveY,actX:prefs.actX,actY:prefs.actY};
  let area,boxes,active='joy',drag=null;
  const targets={},sliders=[];
  const resize=new ResizeObserver(()=>{
   if(area?.w===root.clientWidth&&area?.h===root.clientHeight)return;
   drag=null;draw();
  });
  const watch=new MutationObserver(()=>{if(document.body.dataset.screen!=='touchLayout')cancelEditor()});
  function close(){
   resize.disconnect();watch.disconnect();cancel=null;root.remove();menu.inert=wasInert;
   if(last?.isConnected)last.focus({preventScroll:true});
  }
  function apply(){
   if(!boxes)return;
   remember();
   if(!save(draft)){msg.textContent='Salvataggio non riuscito. Controlla lo spazio disponibile.';return}
   Object.assign(prefs,draft);close();onApply();
  }
  cancel=close;
  const restore=button('Ripristina','soft',()=>{draft=fresh();draw()},'touchRestore');
  const commit=button('Applica','primary',apply,'touchApply');
  header.append(button('Annulla','soft',close,'touchCancel'),title,restore,commit);
  root.append(header,el('div','tcSight'),msg,toolbar);
  toolbar.append(label);
  for(const [key,name,min,max] of [['Size','Dimensione',65,170],['Alpha','Opacità',35,100]]){
   const row=el('label','tcRange'),input=el('input'),out=el('output');
   input.type='range';input.min=String(min);input.max=String(max);input.step='5';
   input.id='touch'+key;input.setAttribute('aria-label',name);
   input.oninput=()=>{
    if(!boxes)return;
    remember();draft[active+key]=Number(input.value);draw();
   };
   row.append(el('span','',name),input,out);toolbar.append(row);
   sliders.push({key,input,out});
  }
  function remember(){
   if(!boxes)return;
   for(const id of ids){
    const b=boxes[id];
    draft[id+'X']=(lefty?area.w-b.x:b.x)/area.w;
    draft[id+'Y']=b.y/area.h;
    draft[id+'Size']??=draft.large?115:100;
    draft[id+'Alpha']??=100;
   }
  }
  function select(id){
   active=id;label.textContent=targets[id].getAttribute('aria-label');
   for(const [k,n] of Object.entries(targets))n.setAttribute('aria-pressed',String(k===id));
   for(const {key,input,out} of sliders){
    input.value=String(draft[id+key]??(key==='Size'&&draft.large?115:100));
    out.textContent=input.value+'%';input.setAttribute('aria-valuetext',out.textContent);
    input.disabled=!boxes;
   }
  }
  function draw(){
   area=region(root.clientWidth,root.clientHeight);
   boxes=layout(area,draft,lefty);
   commit.disabled=!boxes;
   msg.textContent=boxes?'':'Ingrandisci la finestra per modificare i comandi.';
   for(const id of ids){
    targets[id].hidden=!boxes;
    if(boxes)geometry(targets[id],boxes[id]);
   }
   select(active);
  }
  function move(x,y){
   const others=[area.reticle,...ids.filter(k=>k!==active).map(k=>boxes[k])];
   const b=nearest({...boxes[active],x,y},area,others);
   if(!b)return;
   boxes[active]=b;geometry(targets[active],b);
   remember();
  }
  for(const [id,name,symbol] of items){
   const n=button('','tcGrip',()=>{if(!drag)select(id)});
   targets[id]=n;n.dataset.control=id;
   n.setAttribute('aria-label',name);
   if(id==='joy')n.append(el('span','tcThumb'));
   else{
    const bike=id==='bikeBtn'&&$('bikeBtn')?.querySelector('svg');
    n.append(bike?bike.cloneNode(true):icon(symbol),el('span','',name));
   }
   n.onpointerdown=e=>{
    if(!boxes||drag||e.button!==0)return;
    select(id);n.focus({preventScroll:true});
    const b=boxes[id];
    drag={pointer:e.pointerId,x:e.clientX-b.x,y:e.clientY-b.y,id};
    try{n.setPointerCapture(e.pointerId)}catch(_){}
    e.preventDefault();
   };
   n.onpointermove=e=>{
    if(!drag||drag.pointer!==e.pointerId||drag.id!==id)return;
    move(e.clientX-drag.x,e.clientY-drag.y);e.preventDefault();
   };
   n.onlostpointercapture=n.onpointerup=n.onpointercancel=e=>{
    if(drag?.pointer===e.pointerId)drag=null;
   };
   n.onkeydown=e=>{
    const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
    if(!dir||!boxes)return;
    select(id);const b=boxes[id],d=e.shiftKey?1:6;
    move(b.x+dir[0]*d,b.y+dir[1]*d);e.preventDefault();
   };
   root.append(n);
  }
  host.append(root);menu.inert=true;draw();
  targets.joy.focus({preventScroll:true});
  resize.observe(root);watch.observe(document.body,{attributes:true,attributeFilter:['data-screen']});
 }
 function edit(parent,controls,left,setLeft){
  const {el,button,selected,section,icon}=controls;
  const summary=el('div','touchSummary');
  const reset=button('Ripristina','soft',()=>{
   Object.assign(prefs,defaults,{custom:false});
   for(const id of ids)for(const k of ['X','Y','Size','Alpha'])delete prefs[id+k];
   if(left){left=false;setLeft(left)}
   update();
  },'touchReset');
  const open=()=>editor(controls,left,()=>update(false));
  const advanced=button('Posiziona i comandi','primary',open,'touchAdvanced');
  advanced.prepend(icon('settings'));
  parent.append(advanced,el('p','hint','Trascina un comando, poi regola dimensione e opacità. Tocca Applica per salvare lo schema.'));
  summary.append(el('div','metaLbl','Schema attivo'),reset);parent.append(summary);
  const sizes=el('div','choiceGrid touchSizes');
  const normal=button('Standard','choice',()=>{prefs.custom=prefs.large=false;update()},'touchStandard');
  const big=button('Grandi','choice',()=>{prefs.custom=false;prefs.large=true;update()},'touchLarge');
  const mine=button('Personale','choice',()=>{prefs.custom=true;update()},'touchMine');
  sizes.append(normal,big,mine);parent.append(sizes);
  const mirror=button('','soft',()=>{left=!left;setLeft(left);update()},'touchMirror');
  parent.append(mirror);
  const preview=button('','touchPreview',open,'touchPreview');
  preview.setAttribute('aria-label','Modifica la disposizione dei comandi');
  const specimen=el('div','touchSpecimen');
  specimen.append(el('div','metaLbl','Anteprima · Tocca per modificare'),preview);
  parent.append(specimen);
  const sliders=[],groups=[];
  for(const [group,title] of [['move','Movimento'],['act','Azioni']]){
   const box=section(title);groups.push(box);
   for(const [suffix,caption] of [['X','Dal bordo'],['Y','Altezza']]){
    const label=el('label','touchRange'),out=el('output'),input=el('input');
    const k=group+suffix;
    input.type='range';input.min='-2';input.max='3';input.step='1';input.id='touch'+k;
    input.setAttribute('aria-label',title+' · '+caption);
    input.oninput=()=>{prefs[k]=Number(input.value);update(false)};
    input.onchange=()=>{input.oninput();save(prefs)};
    label.append(el('span','',caption),input,out);box.append(label);
    sliders.push({k,input,out});
   }
  }
  parent.append(el('p','hint','I comandi si adattano allo schermo. La barra della vita e il mirino restano liberi.'));
  function redraw(){
   const w=Math.max(280,$('interface').clientWidth),h=Math.max(220,$('interface').clientHeight);
   preview.style.aspectRatio=w+'/'+h;
   const map=layout(region(w,h),prefs.custom?prefs:{...defaults,large:prefs.large,moveX:prefs.moveX,moveY:prefs.moveY,actX:prefs.actX,actY:prefs.actY},left);
   preview.replaceChildren(el('span','touchHealth'),el('span','tcSight'));
   if(!map)return;
   for(const [id,b] of Object.entries(map)){
    const n=el('span','touchSample');n.dataset.control=id;
    Object.assign(n.style,{left:(b.x-b.w*.5)/w*100+'%',top:(b.y-b.h*.5)/h*100+'%',width:b.w/w*100+'%',height:b.h/h*100+'%',opacity:b.alpha});
    preview.append(n);
   }
  }
  function update(persist=true){
   selected(normal,!prefs.custom&&!prefs.large);selected(big,!prefs.custom&&prefs.large);selected(mine,prefs.custom);
   mine.hidden=!prefs.custom&&prefs.joyX===undefined;
   sizes.classList.toggle('hasCustom',!mine.hidden);
   mirror.textContent=(prefs.custom?(left?'Lati invertiti':'Inverti i lati'):'Joypad a '+(left?'destra':'sinistra'))+'  ⇄';
   mirror.setAttribute('aria-pressed',String(left));
   for(const box of groups)box.hidden=prefs.custom;
   for(const {k,input,out} of sliders){
    const val=prefs[k];
    input.value=val;
    out.textContent=val>0?'+'+val:String(val);
   }
   redraw();
   if(persist)save(prefs);
   arrange();
  }
  update(false);
 }
 window.UTTouchLayout=Object.freeze({
  edit,sensitivityPanel,cancelEditor,refresh:schedule,
  get horizontal(){return prefs.horizontal},get vertical(){return prefs.vertical}
 });
})();
