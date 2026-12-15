/* A single live turntable in the menu's existing WebGL canvas. */
(function(host){
 'use strict';
 let current=null;
 const fullTurn=2*Math.PI;
 const tier=()=>host.UTProfile?.skTier?.()||0;
 const wrap=angle=>((angle%fullTurn)+fullTurn)%fullTurn;
 function studio(T){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,18);
  const pivot=new T.Group();
  scene.add(pivot,new T.HemisphereLight(0xfff0e2,0xa5adcf,1.42));
  function light(rgb,power,x,y,z){
   const key=new T.DirectionalLight(rgb,power);
   key.position.set(x,y,z);scene.add(key);
  }
  light(0xffe6c6,2.38,-3,4,4);
  light(0xa6cfff,1.07,3,.6,3);
  light(0xffbf84,4.35,2.5,2,-3);
  const pose={slash:3,slashProgress:-1,flaming:false};
  let actor=null,key='',baseHeight=2,knight=false,mask=null,halo=null;
  function release(){
   actor?.dispose();actor=null;key='';
   if(halo){
    scene.remove(halo);
    halo.geometry.dispose();halo.material.dispose();halo=null;
   }
   mask?.dispose();mask=null;
   pose.slashProgress=-1;
  }
  function silhouette(){
   mask=new T.MeshBasicMaterial({color:0x000000,side:T.DoubleSide,toneMapped:false});
   actor.root.traverse(node=>{
    if(!node.isMesh)return;
    if(node.material.isShaderMaterial)node.visible=false; // contact shadow
    else node.material=mask;
   });
   // A dim halo behind the silhouette keeps its edges visible on the black flag.
   halo=new T.Mesh(new T.PlaneGeometry(2.1,2.4),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 p; void main(){p=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 p; void main(){float a=1.-smoothstep(.2,1.,length(p)); gl_FragColor=vec4(.9,.6,.51,.65*a);}'
   }));
   halo.position.set(0,.84,-.61);halo.renderOrder=-2;scene.add(halo);
  }
  function select(look){
   const next=look.id==='custom'?look.id+JSON.stringify(look.design):look.id;
   if(key===next)return;
   release();
   knight=!!look.sword;
   pose.skTier=knight?tier():0;
   actor=host.ArcActors.create(look,false,1,{preview:true});
   key=next;
   pivot.add(actor.root);
   if(look.id==='custom'&&!look.design)silhouette();
   baseHeight=actor.eyeHeight+(knight?.53:.21);
   pivot.rotation.y=knight?-.19:-.37;
   actor.update(0,pose);
  }
  function frame(dt,aspect,progress,flame=false,focus='full',combo=false){
   pose.skTier=knight?tier():0;
   pose.slash=combo&&progress>=0?Math.min(3,Math.floor(progress)):3;
   pose.slashProgress=combo&&progress>=0?progress-pose.slash:progress;
   pose.flaming=flame;
   actor.update(dt,pose);
   // One pullback for the full chain avoids four rapid zooms on the turntable.
   const p=progress<0?0:Math.min(1,progress/.26,((combo?4:1)-progress)/.23);
   const zoom=p*p*(3-2*p);
   const span=Math.max(baseHeight*1.07,(pose.skTier?3.68:knight?2.16:1.04)/aspect);
   const full=Math.max(span,3.55,(pose.skTier?4.65:3.8)/aspect);
   let half=(span+(full-span)*zoom)/2;
   let centre=baseHeight*.5+(1.54-baseHeight*.5)*zoom;
   if(focus==='face'){
    centre=actor.eyeHeight-.036;
    half=Math.max(.31,.245/aspect);
   }else if(focus==='shoes'){
    centre=.235;
    half=Math.max(.315,.43/aspect);
   }else if(focus==='chest'){
    centre=actor.eyeHeight-.335;
    half=Math.max(.45,.525/aspect);
   }
   if(half!==camera.top||half*aspect!==camera.right){
    camera.left=-half*aspect;camera.right=half*aspect;
    camera.top=half;camera.bottom=-half;
    camera.updateProjectionMatrix();
   }
   const elevation=focus==='shoes'?2.15:focus==='face'?.05:.65;
   camera.position.set(0,centre+elevation,7);
   camera.lookAt(0,centre,0);
  }
  return {scene,camera,pivot,select,release,frame};
 }
 function create(looks,quality){
  const $=id=>document.getElementById(id);
  const box=$('heroPreview'),turn=$('heroTurn'),photo=$('heroStill'),demo=$('heroDemo');
  const panel=$('panelView'),name=$('previewName'),hint=$('previewHint');
  const T=host.THREE,viewport=new T.Vector4(),clip=new T.Vector4();
  const r={x:0,y:0,w:0,h:0};
  let live=null,selected=null,previous=0,elapsed=-1,origin=null,focus='full';
  photo.hidden=true;
  const controls=document.createElement('div');
  controls.id='heroOrbit';
  function action(id,symbol,label,fn){
   const node=document.createElement('button');
   node.type='button';node.id=id;node.textContent=symbol;
   node.setAttribute('aria-label',label);
   node.addEventListener('click',()=>{if(live&&elapsed<0)fn()});
   controls.append(node);return node;
  }
  action('heroRotateLeft','‹','Ruota a sinistra di 45 gradi',()=>rotate(live.pivot.rotation.y-Math.PI/4));
  action('heroRotateRight','›','Ruota a destra di 45 gradi',()=>rotate(live.pivot.rotation.y+Math.PI/4));
  const reverse=action('heroReverse','Schiena','Mostra la schiena',()=>{
   rotate(Math.cos(live.pivot.rotation.y)<0?0:Math.PI);
  });
  const wide=action('heroFull','Figura intera','Mostra la figura intera',()=>{
   focus='full';wide.hidden=true;
  });
  wide.hidden=true;
  box.append(controls);
  function layout(){
   const rect=turn.getBoundingClientRect();
   r.x=rect.left;r.y=host.innerHeight-rect.bottom;r.w=rect.width;r.h=rect.height;
   controls.style.height=r.h+'px';
  }
  function rotate(angle){
   const a=wrap(angle);
   live.pivot.rotation.y=a;
   const deg=Math.round(a*180/Math.PI)%360;
   turn.setAttribute('aria-valuenow',String(deg));
   turn.setAttribute('aria-valuetext',deg+' gradi');
   const back=Math.cos(a)<0;
   reverse.textContent=back?'Fronte':'Schiena';
   reverse.setAttribute('aria-label',back?'Mostra il davanti':'Mostra la schiena');
  }
  function finishDemo(){
   elapsed=-1;demo.disabled=false;controls.hidden=false;
  }
  function renderLook(look,title,focusMode,angle){
   panel.classList.add('showingHero');
   box.hidden=false;box.dataset.hero=look.id;
   name.textContent=title;
   hint.textContent='Trascina per ruotare';
   demo.hidden=!look.sword;
   if(look.sword&&demo.lastChild)demo.lastChild.nodeValue=tier()?'Prova combo':'Prova fendente';
   turn.tabIndex=0;
   turn.setAttribute('role','slider');
   turn.setAttribute('aria-label','Ruota '+title);
   const prior=live?.pivot.rotation.y;
   finishDemo();origin=null;selected=look.id;previous=0;
   if(!live)live=studio(T);
   live.select(look);
   focus=focusMode;
   wide.hidden=focus==='full';
   rotate(angle??prior??live.pivot.rotation.y);
   layout();
  }
  function show(h){
   let look=h&&looks.find(v=>v.id===h.id);
   if(!look)return;
   if(h.id==='custom'){
    const design=h.unlocked?(host.ArcEconomy?.customHero||look.design):null;
    look=host.UTCustom.look(design);
   }
   for(const b of document.querySelectorAll('#heroChoices .heroCard')){
    b.classList.toggle('inspected',b.dataset.hero===h.id&&!h.unlocked);
   }
   renderLook(look,h.name,'full',selected===h.id?undefined:look.sword?-.19:-.37);
  }
  function edit(design,focusMode,angle){
   if(!host.UTCustom.valid(design))return;
   renderLook(host.UTCustom.look(design),'Anteprima',focusMode,angle);
  }
  function hide(){
   if(!selected)return;
   box.hidden=true;panel.classList.remove('showingHero');
   selected=null;origin=null;finishDemo();
   live?.release();live=null;delete box.dataset.hero;
  }
  function draw(renderer,time){
   if(!live||r.w<1||r.h<1)return;
   const dt=previous?Math.min(.06,(time-previous)/1000):0;previous=time;
   const rank=selected==='skanderbeg'?tier():0;
   const duration=host.UTSword.durationFor(rank);
   if(elapsed>=0){
    elapsed+=dt;
    if(elapsed>=duration*(rank?4:1))finishDemo();
   }
   // The menu already limits low quality to 30 Hz. Keep rotation available there too.
   live.frame(dt,r.w/r.h,elapsed<0?-1:elapsed/duration,elapsed>=0,focus,rank>0);
   const clear=renderer.autoClear,exposure=renderer.toneMappingExposure;
   const clipping=renderer.getScissorTest();
   renderer.getViewport(viewport);renderer.getScissor(clip);
   try{
    renderer.autoClear=false;
    renderer.toneMappingExposure=1.03;
    renderer.setViewport(r.x,r.y,r.w,r.h);
    renderer.setScissor(r.x,r.y,r.w,r.h);renderer.setScissorTest(true);
    renderer.clearDepth();
    renderer.render(live.scene,live.camera);
   }finally{
    renderer.setScissor(clip);renderer.setScissorTest(clipping);
    renderer.setViewport(viewport);
    renderer.autoClear=clear;renderer.toneMappingExposure=exposure;
   }
  }
  turn.addEventListener('pointerdown',e=>{
   if(!live||!e.isPrimary||elapsed>=0||e.button!==0)return;
   layout();turn.setPointerCapture(e.pointerId);
   origin={x:e.clientX,angle:live.pivot.rotation.y,id:e.pointerId};
  });
  turn.addEventListener('pointermove',e=>{
   if(live&&origin?.id===e.pointerId)rotate(origin.angle+(e.clientX-origin.x)*fullTurn/Math.max(120,r.w*.78));
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
   turn.addEventListener(event,e=>{if(origin?.id===e.pointerId)origin=null});
  }
  turn.addEventListener('keydown',e=>{
   if(!live||elapsed>=0)return;
   if(e.key==='Home')rotate(0);
   else if(e.key==='End')rotate(359*Math.PI/180);
   else if(e.key==='ArrowRight'||e.key==='ArrowLeft')rotate(live.pivot.rotation.y+(e.key==='ArrowRight'?1:-1)*Math.PI/12);
   else return;
   e.preventDefault();
  });
  demo.addEventListener('click',()=>{
   if(!live||demo.hidden||elapsed>=0)return;
   origin=null;rotate(-.47);elapsed=0;demo.disabled=true;controls.hidden=true;
  });
  if(host.ResizeObserver)new host.ResizeObserver(layout).observe(turn);
  host.addEventListener('resize',layout);
  current={show,edit,hide,draw,get visible(){return !!selected}};
  return current;
 }
 host.UTHeroPreview={create,studio,show:h=>current?.show(h),
  edit:(design,focus,angle)=>current?.edit(design,focus,angle),hide:()=>current?.hide()};
})(window);
