/* Scenic cues follow the simulation. They never advance an objective or modify network state. */
(function(host){
 'use strict';
 const PI=Math.PI;
 const warm='#ffbb6e',ice='#6ae6f3',mint='#91f9bd',red='#ff5a47';
 const floorNames=['SALA MACCHINE','SERVER FARM','LABORATORIO'];
 const floorColors=[warm,ice,mint];

 // The latch of the gate and the ship's foghorn.
 function effectBuffer(context,type){
  const rate=24000,duration=type==='horn'?1.52:.32;
  const buffer=context.createBuffer(1,Math.ceil(rate*duration),rate);
  const samples=buffer.getChannelData(0);
  let seed=12731,filtered=0;
  for(let i=0;i<samples.length;i++){
   const t=i/rate,end=Math.min(1,(duration-t)*24);
   seed=(Math.imul(seed,48271)>>>0);
   filtered=filtered*.77+.23*(seed/2147483648-1);
   if(type==='horn'){
    const phase=2*PI*(111*t+1.1*(1-Math.exp(-11*t)));
    const pressure=Math.min(1,t*9,Math.max(0,(duration-t)*2.1));
    samples[i]=pressure*(.070*Math.sin(phase)+.045*Math.sin(phase*2.013)+.029*Math.sin(phase*3)+.048*filtered);
   }else{
    samples[i]=(.7*filtered+.18*Math.sin(t*1290))*(Math.exp(-33*t)+.7*Math.exp(-52*Math.abs(t-.105)))*end;
   }
  }
  return buffer;
 }

 // The same slow wave moves the horizon in the prologue and on deck.
 // Local camera roll only, capped under half a degree. No player or aim offset.
 const motion=host.matchMedia?.('(prefers-reduced-motion: reduce)');
 function shipRollAt(t){
  if(motion?.matches||host.ArcUI?.shipMotion?.()===false)return 0;
  const amount=host.UTAccess?.shake??1;
  const u=Math.min(1,Math.max(0,t*.5));
  return amount*u*u*(3-2*u)*(.0062*Math.sin(.76*t)+.0022*Math.sin(1.23*t));
 }

 function create({T,kind,layers,resources,H,spawn,free,doors,roomTelevision,sectorGate,lift,parliamentStage,low,enableTextures}){
  if(kind==='empty')return null;
  const origin={...spawn};
  const plane=new T.PlaneGeometry(1,1);
  resources.push(plane);
  let active=false,paused=false,level=0,time=0,config=null;
  let exitTime=-1,phaseTime=-1,opened=false;
  let assembly,cabin,officeScreen,pressScreen,studio,gateSign,wrapping,papers;
  const beacons=[],pennants=[],spots=[],fixtures=[];
  let papersLost=false;
  function fixture(mesh,storey,x=mesh.position.x,z=mesh.position.z){
   mesh.userData.anchoredDecor=true;
   fixtures.push({mesh,x,y:storey*H,z});
  }
  const playing=new Set();

  function sound(type){
   const audio=config?.audio,output=config?.bus?.effects;
   if(!output||audio?.state!=='running')return;
   const source=audio.createBufferSource();
   source.buffer=effectBuffer(audio,type);source.connect(output);
   playing.add(source);
   source.onended=()=>{playing.delete(source);source.disconnect()};
   source.start();
  }

  // Repaint only when the displayed value changes. Image memory follows the world.
  function display(parent,name,x,y,z,width,height,angle=PI){
   if(!enableTextures)return null;
   const canvas=document.createElement('canvas');
   canvas.width=512;canvas.height=Math.round(512*height/width);
   const g=canvas.getContext('2d');
   if(!g)return null;
   const texture=new T.CanvasTexture(canvas);
   texture.colorSpace=T.SRGBColorSpace;
   texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
   const material=new T.MeshBasicMaterial({map:texture,toneMapped:false});
   const mesh=new T.Mesh(plane,material);
   mesh.name=name;mesh.scale.set(width,height,1);
   mesh.position.set(x,y,z);mesh.rotation.y=angle;
   // The cabin already moves and disappears with the elevator car.
   const storey=layers.indexOf(parent);
   if(storey>=0)fixture(mesh,storey);
   parent.add(mesh);resources.push(material,texture);
   const w=canvas.width,h=canvas.height;
   let key,broadcastBackdrop,content;
   function show(heading,main,tone=ice,icon=-1){
    const next=heading+'|'+main+'|'+tone+'|'+icon;
    if(mesh.userData.detached||next===key)return;
    key=next;
    content=[heading,main,tone,icon];
    if(broadcastBackdrop){
     const clipH=broadcastBackdrop.width*h/w;
     g.drawImage(broadcastBackdrop,0,(broadcastBackdrop.height-clipH)*.42,broadcastBackdrop.width,clipH,0,0,w,h);
     g.fillStyle='#061227df';g.fillRect(0,h*.66,w,h*.34);
     g.fillStyle=tone;g.fillRect(0,h*.66,8,h*.34);
     g.fillStyle='#b32235';g.fillRect(13,13,185,35);
     g.textBaseline='middle';g.textAlign='left';g.fillStyle='white';
     g.font='bold 19px sans-serif';g.fillText(heading,23,31,164);
     g.font='bold 44px sans-serif';g.fillText(main,25,h*.84,w-46);
     texture.needsUpdate=true;
     return;
    }
    const bg=g.createLinearGradient(0,0,w,h);
    bg.addColorStop(0,'#1c3037');bg.addColorStop(.8,'#0a111a');
    g.fillStyle=bg;g.fillRect(0,0,w,h);
    g.strokeStyle=tone;g.lineWidth=5;g.strokeRect(4,4,w-8,h-8);
    g.fillStyle=tone;g.fillRect(19,h*.15,7,h*.7);
    g.textBaseline='middle';g.textAlign='left';
    g.font='bold '+Math.floor(h*.20)+'px sans-serif';
    g.fillText(heading,44,h*.27,442);
    const tx=icon===-1?44:h*.55+44;
    g.font='bold '+Math.floor(h*.40)+'px sans-serif';
    g.fillStyle='#fffbec';g.fillText(main,tx,h*.651,w-tx-20);
    if(icon!==-1){
     const x=45+h*.2,y=h*.65,r=h*.172;
     g.lineWidth=Math.max(4,h*.036);g.strokeStyle=tone;g.beginPath();
     if(icon===0)g.arc(x,y,r,0,2*PI);
     if(icon===1)g.rect(x-r,y-r,2*r,2*r);
     if(icon===2){g.moveTo(x,y-r);g.lineTo(x+r,y+r);g.lineTo(x-r,y+r);g.closePath()}
     g.stroke();
    }
    texture.needsUpdate=true;
   }
   if(name==='TV 7'&&typeof host.Image==='function'){
    const still=new host.Image();
    still.onload=()=>{
     if(!mesh.parent)return;
     broadcastBackdrop=still;key=null;
     if(content)show(...content);
    };
    still.src='ui-media/arcade-10.webp';
   }
   return {mesh,show};
  }

  // A single instanced mesh carries all the ground lights for an exit.
  function path(parent,points){
   const mat=new T.MeshBasicMaterial({color:0x9effc7,toneMapped:false});
   const ribbon=new T.InstancedMesh(plane,mat,points.length*2);
   ribbon.name='Luci verso l’uscita';
   const stamp=new T.Object3D();
   let index=0;
   for(const [x,y,z] of points){
    for(const side of [-1,1]){
     stamp.position.set(x+side*.16,y+.038,z);
     stamp.scale.set(.4,.082,1);
     stamp.rotation.set(-PI/2,0,side*.54);
     stamp.updateMatrix();ribbon.setMatrixAt(index++,stamp.matrix);
    }
   }
   ribbon.visible=false;parent.add(ribbon);resources.push(mat);
   ribbon.userData.anchoredDecor=true;
   beacons.push({ribbon,max:index,points});
  }

  function house(){
   const screen=roomTelevision?.screen;
   if(screen){
    const television=display(layers[0],'TV 7',screen.x,screen.y,screen.z,2.72,1.48);
    if(television){
     roomTelevision.meshRoot=television.mesh;
     television.show('TV 7   /   KUVENDI','FINE DIRETTA',ice);
    }
   }
   const door=doors.find(d=>d.x===-5&&d.z===-4);
   if(door){
    const doorSign=display(layers[0],'Ingresso',-5.118,2.67,-4,1.85,.56,-PI/2);
    doorSign?.show('VILLA','INGRESSO',warm);
   }
   gateSign=display(layers[0],'Giardino',0,3.04,1.835,2.65,.68);
   gateSign?.show('PORTA SUL RETRO','GIARDINO',red);
   wrapping=display(layers[0],'Inaugurazione',0,1.48,1.802,2.38,.67);
   if(wrapping){
    wrapping.show('NON APRIRE PRIMA DEL VOTO','INAUGURAZIONE',warm);
    wrapping.mesh.rotation.z=-.055;wrapping.mesh.visible=false;
   }
   path(layers[0],Array.from({length:11},(_,i)=>[0,0,6.35+i*1.04]));
  }

  function ship(){
   gateSign=display(layers[0],'Scala verso il ponte',-5.18,3.04,-15,2.94,.69,-PI/2);
   gateSign?.show('BOCCAPORTO','PONTE',red);
   for(const side of [-1,1]){
    for(const [i,z] of [1,-8].entries()){
     const bulkhead=display(layers[0],'Paratia',side*3.59,2.07,z,1.4,.84,-side*PI/2);
     bulkhead?.show('PARATIA','0'+(i+1),warm);
    }
   }
   // Fabric is pinned along the upper edge to a line on the bridge.
   const rope=new T.MeshBasicMaterial({color:0xb6ac9e});
   const line=new T.Mesh(plane,rope);
   line.position.set(0,H+4.68,-20.84);line.scale.set(4.05,.034,1);
   fixture(line,1,0,-21);
   layers[1].add(line);resources.push(rope);
   const triangle=new T.BufferGeometry();
   triangle.setAttribute('position',new T.Float32BufferAttribute([-.23,0,0,.23,0,0,0,-.8,0],3));
   resources.push(triangle);
   for(const [i,color] of [0xe28240,0xffeed3,0xd03135].entries()){
    const material=new T.MeshBasicMaterial({color,side:T.DoubleSide});
    resources.push(material);
    const cloth=new T.InstancedMesh(triangle,material,2);
    cloth.name='Gagliardetti';
    fixture(cloth,1,0,-21);
    layers[1].add(cloth);pennants.push({cloth,i});
   }
   for(const side of [-1,1]){
    const lamp=new T.MeshBasicMaterial({color:0xffe6be,toneMapped:false});
    const beam=new T.Mesh(plane,lamp);beam.scale.set(1.78,.14,1);
    beam.position.set(1.32*side,H+2.63,-19.05);layers[1].add(beam);
    fixture(beam,1);
    resources.push(lamp);spots.push(beam);
   }
   const paperStock=new T.MeshBasicMaterial({color:0xd9d3be,side:T.DoubleSide});
   papers=new T.InstancedMesh(plane,paperStock,6);
   papers.name='Documenti sul ponte';
   papers.userData.anchoredDecor=true;
   papers.visible=false;
   layers[1].add(papers);resources.push(paperStock);
   path(layers[1],Array.from({length:10},(_,i)=>[0,H,14+i]));
  }

  function office(){
   for(let floor=0;floor<3;floor++){
    const y=floor*H;
    const placard=display(layers[floor],'Ascensore',0,y+3.33,-10.82,2.61,.80,0);
    placard?.show('ASCENSORE   /   '+floorNames[floor],'PIANO 0'+(floor+1),floorColors[floor],floor);
    for(const side of [-1,1]){
     const marker=display(layers[floor],'Indicazione piano',side*11,y+2.17,-7.59,.70,.70,0);
     marker?.show('PIANO','0'+(floor+1),floorColors[floor],floor);
    }
   }
   cabin=display(lift.car,'Piano in cabina',0,2.05,-14.74,2.23,.87,0);
   officeScreen=display(layers[2],'Schermo laboratorio',0,H*2+1.69,-2.68,2.68,.98);
   officeScreen?.show('DIREZIONE','ACCESSO RISERVATO',mint);
   path(layers[2],Array.from({length:7},(_,i)=>[0,H*2,7+i]));
  }

  function parliament(){
   assembly=display(layers[0],'Tabellone dei presenti',-6.30,5.51,11.91,2.93,1.85);
   pressScreen=display(layers[0],'Diretta parlamentare',6.30,5.51,11.91,2.93,1.85);
   const notice=['VOTAZIONE','SIGILLI','SALA STAMPA','SEDUTA FINALE'][parliamentStage-1];
   pressScreen?.show('TV 7   /   '+notice,'IN DIRETTA',red);
   if(parliamentStage>=2){
    studio=display(layers[0],'Studio della stampa',-25,2.52,5.84,3.54,1.81);
    studio?.show('TV 7   /   SALA STAMPA','IN DIRETTA',ice);
   }
  }

  if(kind==='house')house();
  if(kind==='ship')ship();
  if(kind==='office')office();
  if(kind==='parliament')parliament();

  function prepare(number,mode){
   // The intro owns only the very first position. All subsequent areas
   // use the actual crossing point selected by world.resumeCheckpoint().
   if(kind!=='house'||number!==1&&mode!=='training')return;
   Object.assign(spawn,origin);
   if(mode==='training')return;
   // Validate all three origins including the client-side co-op offsets.
   const x=-8.95,z=-3.85;
   if([-.55,0,.55].every(d=>free(x+d,0,z,.34,false))){
    Object.assign(spawn,{x,z,yaw:.49});
   }
  }

  function start(options){
   if(active)stop();
   config=options;active=true;paused=false;level=options.level;
   opened=false;exitTime=phaseTime=-1;time=0;
   if(wrapping)wrapping.mesh.visible=!wrapping.mesh.userData.detached&&level===3&&!sectorGate.open;
   if(options.mode==='training')return;
   if(level===4)sound('horn');
  }

  function sync(state){
   if(!active)return;
   if(sectorGate.open&&!opened&&gateSign){
    opened=true;
    gateSign.show('PASSAGGIO APERTO',kind==='house'?'GIARDINO  ↑':'PONTE  ↑',mint);
    if(wrapping)wrapping.mesh.visible=false;
    if(config.mode!=='training')sound('latch');
   }
   if(state.exitRequired&&exitTime<0){
    exitTime=time;
    if(level===3)sound('horn');
    if(level===9)officeScreen?.show('COLLEGAMENTO   /   TV 7','PARLAMENTO',warm);
   }
   if(level===6&&state.bossPhase===2&&phaseTime<0)phaseTime=time;
   if(assembly){
    const count=Math.max(0,state.total-state.kills);
    if(Number.isFinite(count))assembly.show('PRESENTI',String(count).padStart(2,'0'),warm);
    if(state.bossName){
     if(level===11)pressScreen?.show('VOTO SOSPESO','GUARDIA DEI SIGILLI',warm);
     if(level===12){
      pressScreen?.show('TV 7','DIRETTA SOSPESA',red);
      studio?.show('TV 7   /   SALA STAMPA','DIRETTA SOSPESA',red);
     }
     if(level===13)pressScreen?.show('SEDUTA FINALE',state.rivalName?'DUELLO':'ULTIMO ATTO',red);
    }
   }
  }

  const flagStamp=new T.Object3D();
  let lastWind=-1;
  function tick(dt){
   if(!active||paused)return;
   time+=Math.max(0,Math.min(dt,.25));
   if(cabin){
    const index=Math.max(0,Math.min(2,lift.floor));
    cabin.show(lift.phase==='moving'?'IN SALITA':'ASCENSORE','PIANO 0'+(index+1),floorColors[index],index);
   }
   if(exitTime>=0){
    for(const {ribbon,max} of beacons){
     ribbon.visible=true;
     ribbon.count=motion?.matches?max:Math.min(max,2*(1+Math.floor((time-exitTime)*6)));
    }
   }
   if(!pennants.length)return;
   const wind=motion?.matches?0:Math.floor(time*(low()?8:20));
   if(wind===lastWind)return;
   lastWind=wind;
   for(const {cloth,i} of pennants){
    for(let n=0;n<2;n++){
     const x=(i+3*n-2.5)*.615;
     flagStamp.position.set(x,H+4.68,-20.84);
     flagStamp.rotation.set(.41+.24*Math.cos(time*4+x),0,.15+.09*Math.sin(time*5-x));
     flagStamp.updateMatrix();cloth.setMatrixAt(n,flagStamp.matrix);
    }
    cloth.instanceMatrix.needsUpdate=true;
   }
   papers.visible=!papersLost&&level===5&&!motion?.matches&&!low();
   if(papers.visible){
    // Paper crosses an open section of the bow. At both ends it lies on the deck.
    flagStamp.scale.set(.24,.32,1);
    for(let i=0;i<papers.count;i++){
     const travel=(time*.142+i*.354)%1;
     const height=Math.sin(travel*PI);
     flagStamp.position.set((travel-.5)*8.2,H+.018+.65*height*height,13+i*.81+.29*Math.sin(time+i));
     flagStamp.rotation.set(-PI/2+.5*height*Math.cos(time*4+i),height*.62,time+i);
     flagStamp.updateMatrix();papers.setMatrixAt(i,flagStamp.matrix);
    }
    papers.instanceMatrix.needsUpdate=true;
    flagStamp.scale.set(1,1,1);
   }
   if(phaseTime>=0&&!motion?.matches){
    const brightness=Math.min(1,.27+Math.abs(time-phaseTime-.38)*2);
    for(const spot of spots)spot.material.color.setRGB(brightness,.77*brightness,.53*brightness);
   }
  }
  function refreshDecor(demolition,projectGround,upperInaccessible){
   for(const {mesh,x,y,z} of fixtures){
    if(mesh.userData.detached)continue;
    const lostTransfer=upperInaccessible&&(mesh===gateSign?.mesh||mesh.name==='Ascensore');
    if(demolition.ruins||lostTransfer||demolition.gone(x,y,z)){
     mesh.userData.detached=true;
     mesh.visible=false;
    }
   }
   if(papers&&!papersLost){
    // The looping animation is only valid while its entire deck strip exists.
    papersLost=demolition.ruins;
    for(let i=0;i<6&&!papersLost;i++)for(let x=-4;x<=4;x+=2){
     if(demolition.gone(x,H,13+i*.81)){papersLost=true;break}
    }
    if(papersLost)papers.visible=false;
   }
   // Exit chevrons remain usable after the mission moves to the foundation.
   for(const {ribbon,points} of beacons){
    if(!points[0][1])continue;
    const matrix=new T.Matrix4();
    let index=0,changed=false;
    for(const [x,y,z] of points)for(const side of [-1,1]){
     const py=upperInaccessible||demolition.ruins?0:projectGround({x:x+side*.16,y,z}).y;
     ribbon.getMatrixAt(index,matrix);
     if(Math.abs(matrix.elements[13]-py-.038)>.001){
      matrix.elements[13]=py+.038;ribbon.setMatrixAt(index,matrix);changed=true;
     }
     index++;
    }
    if(changed){
     ribbon.instanceMatrix.needsUpdate=true;
     ribbon.frustumCulled=false;
     layers[layers.length-1].add(ribbon);
    }
   }
  }
  function pause(){
   paused=true;
   for(const source of playing){source.stop();source.disconnect()}
   playing.clear();
  }
  function resume(){paused=false}
  function stop(){pause();active=false;config=null}
  function shipRoll(){return active&&kind==='ship'?shipRollAt(time):0}
  return {prepare,start,tick,sync,pause,resume,stop,shipRoll,refreshDecor};
 }
 host.UTDirection={create,shipRollAt};
})(typeof window==='undefined'?globalThis:window);
