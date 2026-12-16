// Only load the offline city when it is requested. No network, map API or GPS.
(() => {
 'use strict';
 let loading=null,overview=null;
 const boot=()=>loading||(loading=Promise.all(['tirana-map','tirana-landmarks','tirana'].map(name=>new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src=name+'.js';script.async=false;
  script.onload=resolve;script.onerror=reject;document.head.appendChild(script);
 }))).then(()=>{if(!window.UTTiranaMap?.roads.length||!window.UTTirana||!window.UTBike)throw Error('Missing local city files')})
 .catch(error=>{loading=null;throw error}));
 function atlas(el,snapshot){
  const node=el('div','cityAtlas'),canvas=el('canvas'),size=820,mid=size/2,scale=size/3140;
  canvas.width=canvas.height=size;
  canvas.setAttribute('aria-label','Mappa di Tirana con il Parlamento al centro. Nord in alto.');
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!overview){
   overview=el('canvas');overview.width=overview.height=size;
   const g=overview.getContext('2d',{alpha:false});
   g.fillStyle='#10171c';g.fillRect(0,0,size,size);
   g.translate(mid,mid);g.scale(scale,scale);
   g.beginPath();g.arc(0,0,1500,0,Math.PI*2);g.fillStyle='#1c2930';g.fill();
   g.strokeStyle='#657480';g.lineWidth=7;g.stroke();g.clip();
   const map=window.UTTiranaMap;
   function trace(points){
    g.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
   }
   for(const [type,pts] of map.areas){
    g.beginPath();trace(pts);g.fillStyle=type==='water'?'#3a8db7':type==='plaza'?'#525359':'#2e584d';g.fill();
   }
   g.beginPath();for(const b of map.buildings){trace(b[3]);g.closePath()}
   g.fillStyle='#344349';g.fill('evenodd');
   for(const [w,,pts] of map.roads){
    if(w<2.8)continue;
    g.beginPath();trace(pts);g.strokeStyle=w>=8?'#d8c29a':w>=5?'#859097':'#526368';g.lineWidth=Math.max(2.5,w*1.17);g.stroke()
   }
   for(const b of map.buildings)if(b[2]){g.beginPath();trace(b[3]);g.fillStyle='#f6be67';g.fill()}
  }
  ctx.drawImage(overview,0,0);
  ctx.save();ctx.translate(mid,mid);
  ctx.font='bold 31px Arial,sans-serif';ctx.textAlign='center';ctx.lineJoin='round';
  function name(title,x,y){
   ctx.lineWidth=9;ctx.strokeStyle='#10171c';ctx.strokeText(title,x,y);
   ctx.fillStyle='#fff7e7';ctx.fillText(title,x,y);
  }
  for(const [x,y,text] of [[-111,-111,'Skënderbej'],[-105,157,'Blloku'],[159,23,'Parlamento'],[0,-340,'N']])name(text,x,y);
  const x=snapshot?.player?.x||0,z=snapshot?.player?.z||0;
  if(snapshot){ctx.translate(x*scale,z*scale);ctx.rotate(Math.PI-snapshot.yaw)}
  ctx.fillStyle='#e2253b';ctx.lineWidth=5;ctx.strokeStyle='#fff';
  ctx.beginPath();
  if(snapshot){ctx.moveTo(0,-25);ctx.lineTo(17,17);ctx.lineTo(0,11);ctx.lineTo(-17,17);ctx.closePath()}
  else ctx.arc(0,0,15,0,Math.PI*2);
  ctx.fill();ctx.stroke();ctx.restore();
  node.append(canvas);return node
 }
 const attribution='© OpenStreetMap contributors · ODbL 1.0 · www.openstreetmap.org/copyright';
 async function preview(parent,button,el){
  const profile=window.UTProfile.read('turno.tirana',{best:0,kills:0,wave:0});
  button.disabled=true;
  const box=el('div','cityBrief'),info=el('div','cityIntro'),chart=el('div','cityWaves'),map=el('div','cityMap');
  const status=el('span','cityLoading','Preparo la mappa…');
  map.append(status);
  info.append(el('div','cityKicker','OPEN WORLD   /   SINGOLO'),el('h2','','Sei ondate'),el('p','','Dal Parlamento puoi muoverti in ogni direzione per 1,5 km. Gli zombie ti seguono per le strade della città.'));
  window.ArcCombat.tiranaWaves.forEach((n,i)=>{
   const w=el('div');w.append(el('strong','',n),el('span','','+'+(i+1)*2+'%'));chart.append(w)
  });
  info.append(el('div','cityKicker','Zombie e velocità per ondata'),chart,el('p','','Avvicinati a una bici e tocca «Sali» per raddoppiare la velocità. In pausa puoi controllare la tua posizione.'));
  if(profile.best||profile.kills)info.append(el('strong','cityRecord','Record  ·  '+profile.best+' pt   /   '+profile.kills+' eliminati'));
  info.append(el('small','cityAttribution',attribution));
  box.append(map,info);parent.append(box);
  try{
   await boot();
   if(!box.isConnected)return;
   map.replaceChildren(atlas(el));button.disabled=false;
  }catch(e){status.textContent='Mappa non disponibile. Riapri Tirana dal menu.';console.error('Tirana',e)}
 }
 function pause(el,snap){
  const box=el('div','cityPaused'),info=el('div');
  const c=snap.combat;
  info.append(el('div','cityKicker','ONDATA '+c.wave+' / 6'),el('strong','',snap.room||'Tirana'),
   el('p','',c.waveKills+' / '+c.waveSize+' eliminati · Velocità +'+c.waveSpeed+'%'),
   el('small','cityAttribution',attribution));
  box.append(atlas(el,snap),info);return box
 }
 window.UTOpenWorld={preview,pause};
})();
