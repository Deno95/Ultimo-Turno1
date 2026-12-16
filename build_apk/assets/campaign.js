/* Arcade and armory panels. The scene still belongs to the home screen.
   Only the selected stage's WebP is attached; no second 3D world is built. */
(function(host){
 'use strict';
 const titles=['La villa','Sala da pranzo','Giardino','Stiva','Ponte scoperto','Prua',
  'Sala macchine','Server farm','Laboratorio attico','Emiciclo','Corridoi','Viale del Parlamento','Seduta finale'];
 const number=new Intl.NumberFormat('it-IT',{maximumFractionDigits:0});
 const statNumber=new Intl.NumberFormat('it-IT',{maximumFractionDigits:2});
 // A textured plan stays usable even in a developer checkout without WebP stills.
 // One local SVG per selection, no network requests or WebGL context.
 const plans=[
  ['M55 34H345V252H55Z M104 56H292V183H104Z M165 56V133M229 56V133M104 117H165M229 117H292M165 183V161H229V183M165 117V142M229 117V142 M78 210h28v18H78Z M300 195h18v27h-18Z',
   'M195 74V151H255V131M195 151V217',[[195,74],[255,131],[195,217]]],
  ['M135 234V103L148 69L178 37L200 24L222 37L252 69L265 103V234Z M151 220H249V105L227 62H173L151 105Z M162 173h30v32h-30Z M208 166h27v34h-27Z M158 117h25v38h-25Z M205 121h33v28h-33Z M184 86h32v10h-32Z',
   'M200 225V160L194 115V69',[[200,225],[200,160],[194,69]]],
  ['M68 113L200 50L332 113L200 176Z M68 113V137L200 200L332 137V113 M68 162L200 225L332 162M68 186L200 249L332 186 M103 130L235 67 M146 150L278 88 M103 97L235 159M148 76L280 138',
   'M103 203L221 148L270 125L200 92',[[103,203],[221,148],[200,92]]],
  ['M64 46H336V245H64Z M94 69H306V226H94Z M127 69V205H273V69 M94 115H127M94 175H127M273 115H306M273 175H306 M168 88H232V109H168Z M143 111A57 52 0 0 0 257 111M143 133A57 52 0 0 0 257 133M143 155A57 52 0 0 0 257 155',
   'M200 157L132 169H108V93L65 92H51V44H200V96',[[200,157],[108,93],[51,44],[200,96]]]
 ];
 function plan(index,stage){
  const [rooms,route,points]=plans[index],[x,y]=points[stage];
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 400 300');
  svg.setAttribute('aria-hidden','true');
  svg.classList.add('stagePlan');
  const shape=(tag,attrs)=>{
   const node=document.createElementNS(svg.namespaceURI,tag);
   for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
   svg.append(node);
  };
  shape('path',{d:rooms,fill:'none',stroke:'#c2deee','stroke-width':1.7});
  shape('path',{d:route,fill:'none',stroke:'#ffcc7c','stroke-dasharray':'4 4','stroke-width':2});
  for(const [cx,cy] of points)shape('circle',{cx,cy,r:3,fill:'#fff2d6'});
  shape('circle',{cx:x,cy:y,r:13,fill:'#ee3c4655',stroke:'#ff7076'});
  shape('circle',{cx:x,cy:y,r:6,fill:'#ef2835',stroke:'#fff'});
  return svg;
 }
 // A drawn itinerary, independent from the renderer. The art uses a fixed
 // vocabulary of buildings so the three stops share a single skyline. The
 // only variable SVG inputs are local coordinates, indices and palette colors.
 function panorama(index,part,duel){
  const [ink,far,mist,beam,glow]=[
   ['#18191f','#67383a','#b4614f','#ffb56d','#ffe5ae'],
   ['#111e29','#285166','#488192','#84dcda','#ffdd8f'],
   ['#16192a','#383953','#5a6386','#9ecff9','#ffb170'],
   ['#221723','#633043','#b54d50','#ff946a','#ffe2a3']
  ][index];
  const rect=(x,y,w,h,fill)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
  const line=(d,stroke,w=2)=>`<path d="${d}" stroke="${stroke}" stroke-width="${w}" fill="none"/>`;
  const path=(d,fill=ink)=>`<path d="${d}" fill="${fill}"/>`;
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const place=(art,x,y,scale=1)=>`<g transform="translate(${x} ${y}) scale(${scale})">${art}</g>`;
  const windowRow=(x,y,n,pitch,width,h,seed)=>repeat(n,i=>rect(x+i*pitch,y,width,h,(i*5+seed)%7<2?glow:far));
  const flag=line('M0 0v-52',ink,3)+path('M1 -50c11 -6 21 5 35 0v20c-10 5-27 -6-35 0z','#ed343f');
  function block(x,w,h,roof=0){
   const top=216-h;
   return rect(x,top,w,h,ink)+rect(x+w-8,top,8,h,'#101620')+
    rect(x-3,top,w+6,3,ink)+rect(x+5,top-5,roof,5,ink)+
    repeat(Math.floor((h-14)/15),r=>windowRow(x+6,top+8+r*15,Math.floor((w-10)/11),11,7,9,r+x+100))+
    rect(x+1,top,w-10,1.4,beam);
  }
  const lamp=line('M0 0v-78l7 -8h19',ink,3)+rect(17,-86,10,3,glow)+
   path('M17 -83L0 0H63L27 -83Z','url(#stray)');
  const fir=path('M0 0h4v-19C29 -24 9 -78 1 -112C-11 -64 -25 -29 0 -19Z');
  const crane=line('M-16 0l11 -114h14L20 0M-12 -22L14 -55l-22 -35H9L-10 -57l25 31M-32 -101L3 -148L89 -101M3 -148v38M80 -101v42',ink,4)+
   rect(-35,-110,131,12,ink)+rect(-19,-123,32,12,ink)+rect(-15,-121,13,6,glow)+rect(73,-61,14,9,ink);
  const crate=rect(0,-29,55,29,ink)+rect(2,-27,51,25,far)+repeat(8,i=>rect(5+i*6,-25,3,22,ink));
  const truck=rect(-42,-33,61,29,ink)+path('M20 -23H38L48 -9v7H20Z')+
   path('M24 -20h11l6 9H24Z',beam)+line('M-38 -28H15',glow,2)+
   '<circle cx="-24" cy="-4" r="8"/><circle cx="32" cy="-4" r="8"/>';
  function landmark(id){
   switch(id){
    case 0: // Villa and cypress trees
     return place(fir,-98,219,1.25)+place(fir,-114,219,.82)+place(fir,96,217,1.02)+
      rect(-75,143,150,76,ink)+path('M-90 147l32 -26H53l35 26Z')+path('M-50 150L0 97l50 53Z')+
      line('M-47 151L0 100l47 51',beam,3)+rect(40,108,14,24,ink)+
      '<circle cy="132" r="8" fill="'+glow+'"/>'+windowRow(-63,158,5,27,17,18,3)+
      rect(-15,187,30,31,far)+rect(-11,189,22,28,glow)+rect(-2,188,4,29,ink)+
      line('M-75 181H75',mist,3)+rect(-29,184,5,35,beam)+rect(24,184,5,35,beam);
    case 1: // Residential street
     return block(-107,55,99,15)+block(-46,74,148,34)+block(41,58,87,20)+
      line('M-101 121q73 49 165 12M-14 80V43m-12 9H-3',ink,2)+place(lamp,-81,218,.8)+
      rect(-54,184,91,9,'#bc3e3a')+rect(-39,194,41,20,glow)+rect(-21,194,3,21,ink);
    case 2: // Quay
     return place(crane,-42,218,1.15)+place(crane,61,218,.64)+place(crate,-98,218)+
      place(crate,-40,218)+place(crate,-62,188)+rect(-117,215,230,8,ink)+line('M-128 227H53M-48 233H86',beam);
    case 3: // Cargo deck
     return place(crane,-20,211,.88)+place(crate,-103,182)+place(crate,-88,153)+place(crate,-46,182)+
      place(crate,13,182)+path('M-126 178H127l-35 40H-99Z')+line('M-114 193H112',mist,4)+
      windowRow(-88,184,16,12,5,4,5)+line('M-128 223H109M-108 229H75',beam);
    case 4: // Turbine hall
     return rect(-103,128,209,90,ink)+path('M-103 129v-33l64 32V96l64 32V96l65 32Z')+
      rect(53,76,21,52,ink)+rect(78,48,20,80,ink)+rect(78,58,20,7,'#cb3e3e')+
      windowRow(-94,135,13,15,10,17,1)+line('M-115 208h21v-40h40v40h27v-36H15',mist,6)+
      repeat(2,i=>`<circle cx="${i*59+8}" cy="189" r="24" fill="${far}" stroke="${beam}" stroke-width="3"/>`+
       place(repeat(6,r=>`<path transform="rotate(${r*60})" d="M-1 -5l-4 -14l11 1L4 -5Z" fill="${ink}"/>`),i*59+8,189));
    case 5: // Bridge and prow
     return path('M-118 157H79l43 -16l-25 55l-33 22H-95Z')+
      rect(-86,111,83,49,ink)+rect(-96,91,104,30,ink)+rect(-101,87,112,5,ink)+
      windowRow(-90,98,8,12,9,14,5)+line('M-43 90V35m-23 23h48m-81 127H98',ink,4)+
      place(flag,-43,82,.85)+line('M-111 188H100',mist,6)+windowRow(-90,168,12,15,6,6,4)+
      line('M-141 227H86M-89 233H109',beam);
    case 6: // Freight depot
     return path('M-109 215v-86l56 -31l61 31l55 -31l53 31v86Z')+
      repeat(2,i=>rect(-94+i*109,143,83,72,far)+windowRow(-87+i*109,132,5,14,11,7,2)+
       line('M'+(-94+i*109)+' 151h82m-82 10h82m-82 10h82',ink,3))+
      place(lamp,-120,217,1.4)+place(truck,-52,217)+place(crate,53,218);
    case 7: // Data centre
     return block(-99,185,96,54)+rect(-103,127,202,9,ink)+rect(-100,135,192,3,beam)+
      repeat(6,i=>rect(-91+29*i,145,24,71,'#111424')+repeat(7,j=>rect(-89+29*i,151+8*j,20,4,far)+
       rect(-88+29*i,151+8*j,3,4,j%3?beam:glow)))+
      line('M-56 116V65l14 51M-83 96h50m-28 -19h25m91 42V72m-20 1h40',ink,3)+
      path('M30 56q-5 41 45 14Z');
    case 8: // Tower
     return block(-87,47,83,20)+block(49,56,123,30)+block(-44,97,166,43)+
      rect(-48,60,106,5,beam)+rect(-48,109,106,5,beam)+rect(-48,157,106,5,beam)+
      line('M-16 52V19m12 34V36',ink,3)+rect(-18,20,6,6,'#ff4242');
    case 9: // Boulevard
     return block(-108,45,91,27)+block(-60,124,111,41)+block(66,48,91,30)+
      place(lamp,-94,219,1.5)+place(lamp,97,219,1)+place(fir,-46,218,.7)+place(fir,44,218,.7)+
      rect(-66,157,130,61,ink)+repeat(7,i=>rect(-58+i*18,162,9,53,far))+line('M-65 157H64',beam,4)+place(flag,0,105);
    case 10: // Plaza and memorial
     return place(fir,-85,218,.75)+place(fir,84,218,.75)+place(lamp,-110,219,.82)+
      path('M-80 217v-10h26v-12h25v-13h11l12 -84H6l13 84h11v13h25v12h26v10Z')+
      path('M0 112V80l-14 -14l-42 -15l16 27l16 7l-6 7l20 5l10 15l10 -15l20 -5l-6 -7l16 -7l16 -27l-42 15L0 80Z')+
      line('M-18 181H18M-54 196H54',beam,3);
    default: // Chamber
     return place(flag,-1,69)+path('M-113 116L0 61l113 55v13h-226Z')+rect(-100,131,200,82,far)+
      path('M-103 113L0 66l103 47Z',mist)+path('M-90 112L0 73l90 39Z')+
      repeat(8,i=>rect(-99+i*26,131,16,73,ink)+rect(-98+i*26,135,3,62,mist)+rect(-102+i*26,130,21,6,ink))+
      rect(-105,202,210,7,ink)+rect(-115,210,230,10,ink)+line('M-111 120H111',beam,2);
   }
  }
  const back=repeat(36,i=>{
   const x=i*24-8,h=30+((i*37+index*17)%90);
   return rect(x,222-h,28,h,far)+rect(x+7,215-h,9,9,far)+rect(x+3,227-h,5,8,glow);
  });
  const selected=140+260*(part-1);
  const city=repeat(3,i=>place(landmark(index*3+i),140+260*i,0));
  const tracks=repeat(3,i=>{
   const x=140+260*i,active=part===i+1,filled=part>i+1;
   const stroke=active?'#ff3e48':filled?'#fed793':'#8794a2';
   return `<g transform="translate(${x} 278)">
    ${active?'<circle r="35" fill="#ff3e48" fill-opacity=".26" stroke="#ff5c62" stroke-width="1.5"/>':''}
    <circle r="25" fill="${active?'#da2532':'#1c1e26'}" stroke="${active?'#ffe9de':stroke}" stroke-width="3"/>
    <text text-anchor="middle" y="9" font-size="26" font-family="Barlow Condensed, sans-serif" font-weight="700" fill="${active?'white':stroke}">0${i+1}</text></g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="0 0 800 324">
   <defs>
    <linearGradient id="chapSky" x2="0" y2="1"><stop stop-color="#131722" offset="0"/><stop stop-color="${far}" offset=".37"/><stop stop-color="${mist}" offset=".63"/><stop stop-color="${beam}" offset=".76"/></linearGradient>
    <linearGradient id="stray" x2="0" y2="1"><stop stop-color="${glow}" stop-opacity=".58" offset="0"/><stop stop-color="${glow}" stop-opacity="0" offset="1"/></linearGradient>
    <radialGradient id="chapLight"><stop stop-color="${duel?'#f93133':glow}" offset="0"/><stop stop-color="${glow}" stop-opacity="0" offset="1"/></radialGradient>
    <pattern id="chapGrid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#fff" stroke-opacity=".16"/></pattern>
   </defs>
   ${rect(0,0,800,230,'url(#chapSky)')}
   <ellipse cx="${selected}" cy="140" rx="214" ry="155" fill="url(#chapLight)"/>
   <circle cx="${selected+31}" cy="98" r="59" fill="${duel?'#ef4033':glow}" opacity=".71"/>
   <g opacity=".43">${back}</g>
   ${rect(0,0,800,226,'url(#chapGrid)')}${rect(0,215,800,109,'#101116')}
   ${city}
   ${line('M20 278H780','#7f8a99',2)}
   ${line('M20 278H'+selected,'#fa3f46',5)}
   ${repeat(2,i=>line('M'+(264+i*260)+' 271l8 7l-8 7','#d6d7dc',3))}
   ${tracks}
   </svg>`;
 }
 function routePreview({chapter:c,level,index,worldName,locked,quota,duel,record,el,icon,party}){
  const panel=document.getElementById('panelView'),scene=el('aside','routeScene');
  panel.classList.add('campaign');panel.classList.add('macro');
  scene.id='stageView';scene.setAttribute('aria-live','polite');
  const head=el('div','routeHead'),art=el('div','routeArt');
  const place=el('span'),best=el('span','routeBest');
  place.append(icon(c.kind),el('b','','0'+c.number+'  /  '+worldName));
  const label=locked?'Bloccato':party?party+' giocatori':record>0?'Record · '+number.format(record)+' pt':'';
  if(label)best.append(icon(locked?'lock':party?'figures':'flag'),el('b','',label));
  head.append(place,best);
  art.innerHTML=panorama(index,c.part,duel);
  const info=el('div','routeInfo');
  const meta=el('div','routeMeta'),boss=host.UTRoster?.levelBosses?.[level-1];
  const rival=duel?'Idramo e Saliveriscia':boss?.hudName||boss?.displayName;
  meta.append(el('span','',duel?'Finale':'Checkpoint '+c.part+'/3'),el('span','',quota+' zombie'));
  if(host.ArcCombat?.hasElite?.(level))meta.append(el('b','','Élite'));
  if(party)meta.append(el('span','','Vita boss +20%'));
  info.append(meta,el('h2','',c.title),el('p','',c.objective));
  if(rival){
   const rivalTag=el('div','routeRival');
   rivalTag.append(icon('aim'),el('span','',(duel?'Boss finali':'Boss')+' · '+rival));
   info.append(rivalTag);
  }
  scene.append(head,art,info);
  document.getElementById('stageView')?.remove();
  panel.append(scene);
 }
 function close(){
  document.getElementById('stageView')?.remove();
  document.getElementById('panelView').classList.remove('campaign');
  document.getElementById('panelView').classList.remove('macro');
 }
 function preview(options){
  if(options.chapter)return routePreview(options);
  const {level,index,start,end,worldName,locked,quota,duel,record,el,icon}=options;
  const panel=document.getElementById('panelView'),body=document.getElementById('panelBody');
  panel.classList.add('campaign');
  const boss=host.UTRoster.levelBosses[level-1];
  const target=duel?boss.displayName+' e '+host.UTRoster.finalRival.displayName:boss.hudName||boss.displayName;
  const goal=[
   'Elimina '+Math.ceil(quota/2)+' zombie nella villa e raggiungi il giardino.',
   'Elimina '+Math.ceil(quota/2)+' zombie nella stiva e sali sul ponte scoperto.',
   'Sali in ascensore fino al laboratorio del terzo piano.',
   ['Difendi l’aula tra i seggi e la tribuna.','Esplora le sale interne e i corridoi laterali.',
    'Esci in strada e rientra da uno degli ingressi.','Sconfiggi entrambi i boss e raggiungi l’uscita.'][level-start]
  ][index];
  const info=el('div','stageBrief'),main=el('div','stageTargets');
  const total=el('div'),rival=el('div');
  total.append(el('small','','Zombie'),el('strong','',quota));
  rival.append(el('small','',duel?'Boss finali':'Boss'),el('strong','',target));
  main.append(total,rival);
  info.append(main,el('p','',goal));
  const threat=el('small','stageThreat','Danno '+Math.round(10*Math.pow(1.12,level-1))+
   (level>1?'  ·  Velocità +'+Math.round((Math.pow(1.09,level-1)-1)*100)+'%':'  ·  Velocità base')+
   (host.ArcCombat?.hasElite?.(level)?'  ·  Élite':''));
  info.append(threat);
  body.append(info);
  const scene=el('aside',''),img=el('img'),caption=el('div','stageCaption');
  scene.id='stageView';scene.setAttribute('aria-live','polite');
  const fallback=()=>img.replaceWith(plan(index,level-start));
  const position=el('div','stagePosition'),world=el('span','',worldName);
  position.append(world,el('span','','Tappa '+(level-start+1)+' di '+(end-start)));
  const stops=el('span','stageStops');
  stops.setAttribute('aria-hidden','true');
  for(let n=start;n<end;n++)stops.append(el('b',n===level?'current':n<level?'past':''));
  position.append(stops);
  caption.append(position,el('h2','',titles[level-1]));
  const tag=el('div','stageBest');
  tag.append(icon(locked?'lock':'flag'),el('strong','',locked?'Livello bloccato':
   'Record  '+(Number.isFinite(record)&&record>0?number.format(record)+' pt':'—')));
  scene.append(img,tag,caption);
  if(host.UTCampaignStills?.includes(level)){
   img.alt='';img.onerror=fallback;img.decoding='async';img.src='ui-media/arcade-'+level+'.webp';
  }else fallback();
  document.getElementById('stageView')?.remove();
  panel.append(scene);
 }
 function reference(el,name,data,home){
  const row=el('div','shopCompare');
  row.append(el('strong','',(home?'Base · ':'In uso · ')+name),
   el('span','','Danno '+statNumber.format(data.damage)+'  ·  '+data.rpm+' colpi/min  ·  Caricatore '+data.clip));
  return row;
 }
 function comparison(el,stats,baseline,name){
  const block=el('div','compareStats');
  block.setAttribute('role','group');block.setAttribute('aria-label','Confronto con '+name);
  for(const [key,label] of [['damage','Danno'],['rpm','Colpi/min'],['clip','Caricatore']]){
   const line=el('span'),delta=Math.round((stats[key]-baseline[key])*100)/100;
   const diff=el('b',delta>0?'gain':delta<0?'loss':'same',delta===0?'=':(delta>0?'+':'−')+statNumber.format(Math.abs(delta)));
   line.append(el('small','',label),el('strong','',statNumber.format(stats[key])),diff);
   block.append(line);
  }
  return block;
 }
 function offer(el,button,st,price,points,fmt,id){
  const group=el('div','shopOffer');
  group.append(button);
  const reason=el('small','');reason.id='shopReason-'+id;
  if(st?.state==='match'){
   reason.textContent=fmt(price)+' · '+(id==='hollow'?host.UTChapters?'Solo nel checkpoint in corso':'Solo nel livello in corso':'Solo a partita avviata');
  }else if(st?.state==='buy'){
   if(points<price){
    reason.classList.add('short');
    reason.append(el('span','','Mancano '),el('strong','',fmt(price-points)));
   }else if(st.can)reason.textContent='Restano '+fmt(points-price);
   else reason.textContent='Partita terminata';
  }
  if(reason.textContent){
   button.setAttribute('aria-describedby',reason.id);
   group.append(reason);
  }
  return group;
 }
 function upgradeList({parent,el,button,fmt,names,selected,onSelect,onBuy}){
  const eco=host.ArcEconomy;
  const items=['pistol',...eco.owned];
  const id=items.includes(selected)?selected:items[0];
  const picker=el('label','upgradePicker');
  const select=el('select');
  select.id='upgradeItem';
  for(const key of items){
   const option=el('option','',names[key]);
   option.value=key;
   select.append(option);
  }
  select.value=id;
  select.onchange=()=>onSelect(select.value);
  picker.append(el('span','','Oggetto'),select,el('small','','Potenziamenti permanenti in singolo'));
  const grid=el('div','shopList upgradeList');
  for(const stat of eco.gearStats(id)){
   const atMax=stat.level>=stat.max;
   const row=el('div','shopRow upgradeRow');
   row.dataset.upgrade=stat.id;
   const title=el('div','shopInfo');
   const steps=el('span','upgradeSteps');
   steps.setAttribute('aria-hidden','true');
   for(let i=0;i<stat.max;i++)steps.append(el('b',i<stat.level?'filled':''));
   const level=el('small','','Liv. '+stat.level+'/'+stat.max+' · +'+stat.percent+'%');
   if(!atMax)level.append(el('strong','',' → +'+stat.nextPercent+'%'));
   title.append(el('strong','',stat.name),steps,level);
   const cost=button(atMax?'Massimo':fmt(stat.price),'shopBuy',()=>{
    if(cost.disabled||!cost.isConnected)return;
    cost.disabled=true;
    onBuy(id,stat);
   });
   cost.disabled=atMax||!stat.can;
   cost.dataset.gear=stat.id;
   cost.setAttribute('aria-label',names[id]+' · '+stat.name+' · '+(atMax?'Massimo':'Passa a +'+stat.nextPercent+'% per '+fmt(stat.price)));
   if(atMax)cost.classList.add('owned');
   const state={state:atMax?'max':'buy',can:stat.can};
   row.append(title,offer(el,cost,state,stat.price,eco.points,fmt,'upgrade-'+stat.id));
   grid.append(row);
  }
  parent.append(picker,grid);
  return grid;
 }
 host.UTCampaign={preview,close,reference,comparison,offer,upgradeList};
})(window);
