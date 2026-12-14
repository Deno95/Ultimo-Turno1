/* A compact set of palette indices is the only data persisted or sent to a peer. */
(function(host){
 'use strict';
 const price=5000000;
 const defaults=Object.freeze({
  build:1,skin:1,hair:1,hairColor:0,face:0,shirt:0,jacket:0,trousers:0,shoes:0,chain:0
 });
 const options={
  build:['Snella','Media','Robusta'],
  face:['Ovale','Squadrato','Affusolato'],
  skin:['Chiara','Dorata','Ambrata','Scura'],
  hair:['Calvo','Corto','Sfumato','Coda','Mosso'],
  hairColor:['Nero','Castano','Rame','Biondo','Argento'],
  shirt:['Rosso','Nero','Avorio','Blu','Verde','Ambra','Bordeaux','Azzurro'],
  jacket:['T-shirt','Bomber','Sportiva'],
  trousers:['Jeans','Antracite','Sabbia','Oliva','Indaco'],
  shoes:['Classiche','Avorio','Rosse','Alte'],
  chain:['Nessuna','Oro']
 };
 const colors={
  skin:['#f0cbb3','#cc946d','#956044','#5d382a'],
  hairColor:['#211c1c','#603721','#ac4c25','#d6ae6e','#d4d7dc'],
  shirt:['#d21b2b','#1d2027','#f0eadc','#213961','#185745','#efad39','#74172b','#67bbe3'],
  trousers:['#334554','#292a31','#c5ad84','#535637','#212e4e'],
  shoes:['#41454c','#eee7d9','#c12635','#201c1a']
 };
 const keys=Object.keys(defaults);
 function valid(d){
  return !!d&&typeof d==='object'&&!Array.isArray(d)&&Object.keys(d).length===keys.length&&
   keys.every(key=>Object.prototype.hasOwnProperty.call(d,key)&&Number.isInteger(d[key])&&
     d[key]>=0&&d[key]<options[key].length);
 }
 function look(d){
  const design=valid(d)?Object.freeze({...d}):null;
  const traits=design||defaults;
  return {
   id:'custom',name:'Personalizzato',price,design,bonus:0,world:0,sex:'Uomo',
   build:traits.build,widthScale:[.9,1,1.08][traits.build],scaleY:1,
   skin:[1,0,2,3][traits.skin],face:traits.face,hair:traits.hair===1?1:0,
   hairColorHex:colors.hairColor[traits.hairColor],whiteHair:traits.hairColor===4,
   shirtColor:colors.shirt[traits.shirt],trouserColor:colors.trousers[traits.trousers],
   backEagle:true,lightEagle:[1,3,4,6].includes(traits.shirt),
   goldChain:traits.chain===1,gait:'incerto'
  };
 }

 const pages=[
  {name:'Corpo',fields:['build','face','skin']},
  {name:'Capelli',fields:['hair','hairColor']},
  {name:'Abiti',fields:['shirt','jacket','chain']},
  {name:'Scarpe',fields:['trousers','shoes']}
 ];
 const labels={build:'Corporatura',face:'Viso',skin:'Carnagione',hair:'Taglio',
  hairColor:'Colore dei capelli',shirt:'Maglietta',jacket:'Stile',trousers:'Pantaloni',
  shoes:'Scarpe',chain:'Catena'};
 const focusFor={face:'face',skin:'face',hair:'face',hairColor:'face',shoes:'shoes',chain:'chest'};
 const amount=n=>new Intl.NumberFormat('it-IT').format(n)+' Lek';
 function element(tag,className,text){
  const el=document.createElement(tag);
  el.className=className;
  if(text!==undefined)el.textContent=text;
  return el;
 }
 function button(label,className,action){
  const el=element('button',className,label);
  el.type='button';
  el.addEventListener('click',action);
  return el;
 }
 let session=null;
 function open({body,foot,cancel,purchase,done}){
  if(valid(host.ArcEconomy?.customHero)){done();return}
  const draft={...defaults};
  let page=0,reviewing=false,busy=false;
  const editor=element('section','customEditor');
  const tabs=element('nav','customTabs');
  tabs.setAttribute('aria-label','Personalizzazione');
  const fields=element('div','customFields');
  const status=element('p','customStatus');
  status.setAttribute('role','status');
  editor.append(tabs,fields,status);
  body.replaceChildren(editor);
  foot.hidden=false;
  const active=()=>session===controller&&editor.isConnected;
  function showPreview(focus='full',angle){
   host.UTHeroPreview.edit(draft,focus,angle);
  }
  function select(key,n,group,caption){
   if(!active()||busy||reviewing)return;
   draft[key]=n;
   const buttons=group.children;
   for(let i=0;i<buttons.length;i++)buttons[i].setAttribute('aria-pressed',String(i===n));
   caption.textContent=options[key][n];
   if(key==='hair')toggleTint();
   showPreview(focusFor[key]||'full');
  }
  function toggleTint(){
   const tint=fields.querySelector('[data-field="hairColor"]');
   if(tint)tint.hidden=draft.hair===0;
  }
  function addField(key){
   const palette=colors[key];
   const block=element('section','customField');
   block.dataset.field=key;
   const title=element('div','customLabel');
   const value=element('span','customValue',options[key][draft[key]]);
   title.append(element('strong','',labels[key]),value);
   const group=element('div',palette?'customSwatches':'customOptions');
   group.setAttribute('role','group');
   group.setAttribute('aria-label',labels[key]);
   if(palette)group.style.setProperty('--swatches',options[key].length);
   for(const [i,name] of options[key].entries()){
    const pick=button(palette?'':name,'customPick',()=>select(key,i,group,value));
    pick.setAttribute('aria-label',name);
    pick.setAttribute('aria-pressed',String(i===draft[key]));
    pick.dataset.value=String(i);
    if(palette){
     const paint=element('span','customSample');
     paint.style.backgroundColor=palette[i];
     pick.append(paint);
     if(key==='shoes')pick.append(element('small','',name));
    }
    group.append(pick);
   }
   block.append(title,group);
   fields.append(block);
  }
  function displayPage(index,resetCamera=true){
   page=index;reviewing=false;
   tabs.hidden=false;
   for(const [i,tab] of Array.from(tabs.children).entries()){
    tab.setAttribute('aria-pressed',String(i===index));
   }
   fields.replaceChildren();
   for(const key of pages[index].fields)addField(key);
   toggleTint();
   if(index===2){
    fields.append(element('p','customEagle','L’aquila è sempre sulla schiena.'));
   }
   body.scrollTop=0;
   status.textContent='';
   const review=button('Riepilogo','primary',confirmDesign);
   review.id='customReview';
   foot.replaceChildren(button('Annulla','soft',leave),review);
   // A back view makes the emblem visible while choosing the shirt.
   if(resetCamera)showPreview(index===1?'face':'full',index===2?Math.PI:-.28);
  }
  function commit(){
   if(!active()||!reviewing||busy)return;
   busy=true;
   const confirm=foot.querySelector('#customConfirm');
   confirm.disabled=true;
   let result;
   try{result=purchase({...draft})}catch(_){result=null}
   if(result?.ok){
    session=null;
    done();
    return;
   }
   busy=false;
   confirm.disabled=false;
   status.textContent=result?.message||'Acquisto non riuscito. Controlla il saldo e riprova.';
   status.scrollIntoView?.({block:'nearest'});
  }
  function confirmDesign(){
   if(!active()||busy||reviewing)return;
   reviewing=true;
   tabs.hidden=true;
   fields.replaceChildren();
   const warning=element('div','customWarning');
   warning.append(element('strong','','Aspetto definitivo'),
    element('p','','Dopo la conferma il personaggio manterrà per sempre queste caratteristiche.'));
   const recap=element('dl','customRecap');
   for(const {fields:group} of pages)for(const key of group){
    if(key==='hairColor'&&draft.hair===0)continue;
    recap.append(element('dt','',labels[key]),element('dd','',options[key][draft[key]]));
   }
   fields.append(warning,recap);
   const balance=host.ArcEconomy?.points||0;
   const confirm=button('Crea · '+amount(price),'primary',commit);
   confirm.id='customConfirm';
   confirm.disabled=balance<price;
   const edit=button('Modifica','soft',back);
   edit.id='customEdit';
   foot.replaceChildren(edit,confirm);
   status.textContent=balance<price?'Ti mancano '+amount(price-balance)+'.':'Saldo dopo l’acquisto · '+amount(balance-price);
   body.scrollTop=0;
   showPreview('full',-.28);
   edit.focus?.({preventScroll:true});
  }
  function leave(){
   if(!active()||busy)return;
   session=null;
   cancel();
  }
  const controller={
   back(){
    if(!active()||busy)return;
    if(reviewing)displayPage(page);
    else leave();
   }
  };
  session=controller;
  for(const [i,item] of pages.entries()){
   const tab=button(item.name,'customTab',()=>{if(active()&&!reviewing)displayPage(i)});
   tab.dataset.page=String(i);
   tabs.append(tab);
  }
  displayPage(0);
 }
 function back(){
  if(!session)return false;
  session.back();
  return true;
 }
 host.UTCustom=Object.freeze({price,defaults,valid,look,open,back});
})(typeof window==='undefined'?globalThis:window);
