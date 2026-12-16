/* Tirana. Map distances are metres east/south from the centre of the district.
 * The lightweight polygon index is permanent. Rendering uses local batches and
 * the damage ledger survives eviction, including partially damaged facades. */
(function(host){
'use strict';
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n)), sq=n=>n*n;
const TILE=64,CELL=16,RADIUS=1500,HALF=Math.SQRT2*TILE/2;
const VIEW={minimal:82,low:110,medium:144,high:184};
const zero=()=>0,noop=()=>{},floorPoint=(x,z)=>({x,y:0,z});
const frameKey=(x,z)=>(x+512)*1024+z;
function rng(seed){
 let x=(seed|0)^0x3def6482;
 return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296};
}
function sqSegment(x,z,a,b,c,d,out){
 const dx=c-a,dz=d-b,t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1),0,1);
 const px=a+dx*t,pz=b+dz*t;
 if(out){out.x=px;out.z=pz}
 return sq(x-px)+sq(z-pz);
}
function polygon(p){
 if(!p||p.length<6)return null;
 const q=[],n=p.length;
 let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity,cross=0;
 for(let i=0;i<n;i+=2){
  const x=p[i],z=p[i+1];
  if(!Number.isFinite(x+z))return null;
  if(q.length&&sq(x-q[q.length-2])+sq(z-q[q.length-1])<.0004)continue;
  if(i===n-2&&sq(x-p[0])+sq(z-p[1])<.0004)break;
  minX=Math.min(minX,x);maxX=Math.max(maxX,x);
  minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);q.push(x,z);
 }
 for(let i=0,j=q.length-2;i<q.length;j=i,i+=2)cross+=q[j]*q[i+1]-q[j+1]*q[i];
 if(q.length<6||Math.abs(cross)<.4)return null;
 if(cross<0)for(let i=0,j=q.length-2;i<j;i+=2,j-=2){
  [q[i],q[j]]=[q[j],q[i]];[q[i+1],q[j+1]]=[q[j+1],q[i+1]];
 }
 return {minX,maxX,minZ,maxZ,x:(minX+maxX)/2,z:(minZ+maxZ)/2,points:q,area:Math.abs(cross)*.5};
}
function inside(x,z,b,r=0){
 if(x<b.minX-r||x>b.maxX+r||z<b.minZ-r||z>b.maxZ+r)return false;
 if(b.prop&&!b.points)return sq(x-b.x)+sq(z-b.z)<sq(b.radius+r);
 const p=b.points,rr=r*r;
 let odd=false;
 for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
  const a=p[j],u=p[j+1],c=p[i],v=p[i+1];
  if((u>z)!==(v>z)&&x<(c-a)*(z-u)/(v-u)+a)odd=!odd;
  if(r>0&&sqSegment(x,z,a,u,c,v)<rr)return true;
 }
 return odd;
}
const plaster=['#efc59b','#e2c2a8','#d3c7b9','#d89878','#dbb262','#dbceb9','#e5dac8','#cbc7c0','#bd7258','#d6c6a9','#a4b9b8','#e6d3ac','#d7d2c4'];
// One repeatable facade bay per atlas slot. All stores, apartment blocks,
// glazing, paving and roofs share a single draw and a single texture binding.
// Fictional local shopfronts. The last number picks a related display, not
// a random label painted onto each repeating window. Layout is stable across
// render profiles, damage, and a return to a previously streamed block.
const shops=[
 ['KAFE BORA',      '#14534f','#fff2c7',0],
 ['BUKË E NGROHTË', '#973c28','#fff0bd',1],
 ['LIBRARI FLETA',  '#143a51','#f5e1ad',2],
 ['LULE MAJI',      '#803451','#ffeac6',3],
 ['FRUTA • PERIME', '#286338','#ffefa2',4],
 ['FARMACI',        '#086952','#ffffff',5],
 ['MËNDAFSH',       '#282432','#f6d5aa',6],
 ['BYREKTORE',      '#9e481c','#fff0c7',1],
 ['Bar Kafe Hana',  '#533323','#ffdf94',0],
 ['ËMBËLTORJA',     '#ffdfbe','#792e38',1],
 ['ALBUM',          '#232f42','#f5c655',2],
 ['BUQETA',         '#eee4cc','#7a2c39',3],
 ['TREGU I VOGËL',  '#1f4d45','#ffeac9',4],
 ['PARFUMERI',      '#553a50','#ffdfa0',5],
 ['ATELIE  •  ARTA','#ebd2b2','#332938',6],
 ['PJEKTORE',       '#772c2c','#ffddab',1],
 ['Kafe Dy Oborre', '#32566a','#fff3d3',0],
 ['PASTIÇERI',      '#7a2742','#ffecdd',1],
 ['LIBRA & ART',    '#584132','#ffdda4',2],
 ['LULISHTJA',      '#194e42','#f6e1ca',3],
 ['MARKET BLIRI',   '#b23333','#fff7cc',4],
 ['KOZMETIKË',      '#e0cfbf','#53384b',5],
 ['BUTIK DIELLI',   '#322834','#fbd790',6],
 ['Buka e Shtëpisë','#e8c996','#502717',1],
 ['BAR LAGJJA',     '#36492e','#ffeeda',0],
 ['Piceri Drita',   '#9f3826','#ffedb9',1],
 ['PAPIRUS',        '#29375a','#f7bd4c',2],
 ['LULE & DHURATA', '#8d4258','#fff5e3',3],
 ['USHQIMORE',      '#6a822a','#fffde8',4],
 ['OPTIKA',         '#174764','#f1f8fb',5],
 ['RROBAQEPËSI',    '#39343f','#edd2b5',6],
 ['KAFE TE URA',    '#5e3028','#f8ca83',0]
];
function paintMarket(g,box,shade,rand){
 const TAU=Math.PI*2;
 function oval(x,y,rx,ry,c,angle=0){
  g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,angle,0,TAU);g.fill();
 }
 function shape(c,...p){
  g.fillStyle=c;g.beginPath();g.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
  g.closePath();g.fill();
 }
 function lamp(x,y,wire){
  box(x-1,0,2,y,wire);
  const a=g.createRadialGradient(x,y+6,3,x,y+6,44);
  a.addColorStop(0,'#ffb647ab');a.addColorStop(1,'#ffae4100');
  box(x-45,y-40,90,90,a);oval(x,y+7,5,7,'#fff3b9');
  shape(wire,x-5,y-7,x+5,y-7,x+17,y+7,x-17,y+7);box(x-15,y+7,30,2,'#fcc66d');
 }
 function leaves(x,y,s){
  for(let i=0;i<14;i++){
   const a=rand()*TAU,r=rand()*s;
   oval(x+Math.cos(a)*r,y+Math.sin(a)*r,s*.18,s*.45,rand()<.4?'#6c8133':'#344e34',a+1);
  }
  shape('#a45b40',x-s*.63,y+s*.5,x+s*.63,y+s*.5,x+s*.46,y+s*1.35,x-s*.46,y+s*1.35);
  box(x-s*.7,y+s*.4,s*1.4,s*.2,'#c67a54');
 }
 // Seven display interiors and a ribbed shutter in the top right half.
 for(let k=0;k<8;k++){
  g.save();g.translate(1024+(k%4)*256,(1-(k>>2))*256);
  g.beginPath();g.rect(0,0,256,256);g.clip();
  const metal=k%2?'#31252a':'#202f36';
  box(0,0,256,256,metal);
  if(k===7){
   shade(9,6,238,240,'#48555b','#919a9c');
   for(let y=13;y<246;y+=9){box(9,y,238,2,'#1017228c');box(9,y+2,238,1,'#e1eadc74')}
   box(105,216,46,8,metal);box(108,217,40,2,'#e9dcc2');box(124,231,8,10,'#4d5152');
  }else{
   const warm=k===0||k===1||k===2;
   shade(7,6,242,219,warm?'#b3773e':'#d7c6ab',warm?'#321e1c':'#293642');
   for(const a of [0,256]){
    const f=a===0?1:-1;
    shape('#2c202377',a,0,a+f*35,52,a+f*35,182,a,224);
   }
   shape(warm?'#433229':'#42454a',8,5,249,5,221,49,35,49);
   shape(warm?'#996446':'#8a847a',9,229,35,181,221,181,247,229);
   if(k===0){
    // Timber cafe, small wall menu and a pair of chairs.
    for(let i=0;i<17;i++)box(35+i*11,49,3,142,'#442e2744');
    box(75,58,98,68,'#bd8a55');box(78,61,92,62,'#183734');
    g.font='bold 14px serif';g.fillStyle='#ffeaca';g.textAlign='center';g.fillText('KAFE',124,79);
    for(let i=0;i<4;i++){box(88,86+i*8,25+rand()*22,2,'#c4c6a9');box(148,86+i*8,12,2,'#c4c6a9')}
    for(const x of [36,179]){
     for(let i=0;i<2;i++)box(x+i*34,136,4,79,'#28211d');
     box(x,141,37,11,'#481f14');box(x,178,42,6,'#542c20');
    }
    leaves(219,165,14);
    box(114,157,7,60,metal);oval(118,216,25,4,metal);
    oval(118,159,62,7,'#532c19');oval(118,155,62,6,'#c1864d');
    for(const x of [91,136]){oval(x,152,12,2,'#dbcfac');box(x-7,142,14,9,'#efe0c2');oval(x,142,7,2,'#572f20')}
    lamp(59,63,metal);lamp(196,49,metal);
   }else if(k===1){
    // Baskets of loaves, rolls, and an illuminated counter.
    for(let row=0;row<3;row++){
     const y=94+row*34;
     for(let x=28;x<236;x+=22){
      const size=12+rand()*8;
      oval(x,y-8,8,size,'#c17b38',.42);
      oval(x-2,y-9,6,size*.91,'#efbe68',.42);
      for(let j=0;j<3;j++)oval(x-2+(j-1)*3,y-9+(1-j)*7,4,1.3,'#b67033',.26);
     }
     box(24,y,208,6,metal);box(25,y-1,207,2,'#f8cb7d');
    }
    shade(9,175,238,53,'#884425','#35221c');box(9,173,238,5,'#ffcf8c');
    for(let x=20;x<244;x+=22)box(x,186,3,39,'#dda05060');
    lamp(69,36,'#33343c');lamp(183,36,'#33343c');
   }else if(k===2||k===5){
    const swatches=k===2?['#a23f36','#d9be85','#deb668','#6b7b68','#274251','#804f41']:['#e1ecdd','#bdd7cf','#eee6d4','#cce0ec','#f2dcbc'];
    const step=k===2?28:34;
    for(let row=0;row<5;row++){
     const y=81+row*step;
     for(let x=31;x<225;){
      const w=k===2?3+rand()*7:9+rand()*6,h=step*(.46+rand()*.41);
      box(x,y-h,w,h,swatches[Math.floor(rand()*swatches.length)]);
      box(x+1,y-h+4,w-2,k===2?1:4,k===2?'#c3ab84':'#428084');x+=w+1;
     }
     box(26,y,204,4,k===2?'#562e21':'#d3d4c8');box(26,y+4,204,4,'#09081738');
    }
    if(k===2)for(const x of [80,174])lamp(x,43,metal);
    else box(36,38,184,6,'#fdfff4');
   }else if(k===3||k===4){
    for(let row=0;row<3;row++){
     const y=104+row*45;
     if(k===3){
      for(let i=0;i<5;i++){
       const x=36+i*46;
       leaves(x,y-15,16);
       for(let j=0;j<10;j++)oval(x-11+rand()*22,y-36+rand()*19,3,3,['#fff0cb','#f1a5b7','#c93e48','#ecb84a'][i%4]);
      }
     }else{
      for(let i=0;i<4;i++){
       const x=24+i*52;
       for(let j=0;j<23;j++)oval(x+2+rand()*44,y-24+rand()*26,5,5,['#b4412f','#81953a','#cd7331','#e0b93c'][(row+i)%4]);
       box(x,y,49,9,'#9b653b');box(x+14,y+1,19,6,'#f2dfb6');
      }
     }
     box(16,y+9,224,4,'#3b3029');
    }
    box(18,34,220,3,'#fae2ab');
   }else{
    for(let i=0;i<16;i++)box(34+12*i,51,3,127,'#f2dda732');
    for(const [x,c] of [[78,'#b75644'],[164,'#ebe2c6']]){
     oval(x,73,11,16,'#e4d7b6');box(x-3,88,6,10,'#e4d7b6');box(x-3,154,6,57,metal);box(x-19,207,38,5,metal);
     shape(c,x-24,98,x-8,91,x,106,x+8,91,x+24,98,x+11,124,x+34,184,x-34,184,x-11,124);
     box(x-13,123,26,4,'#452e25');box(x-4,122,8,6,'#c19c60');
    }
    leaves(224,175,17);lamp(124,37,metal);
   }
   // Skyline and oblique streaks reflected in the glass.
   shade(7,5,242,217,'#8dc6eb51','#29425329');
   for(let x=9;x<240;x+=21)box(x,64+rand()*49,21,94,'#13304524');
   shape('#fff9dc25',21,227,144,6,175,6,52,227);
   shape('#fff9dc19',65,227,188,6,195,6,72,227);
   box(9,7,238,4,'#d7d4be');box(9,220,238,5,'#c3b39c');
   box(9,226,238,29,'#948679');box(8,226,240,5,'#5b5248');
   box(12,10,3,209,'#fff9e854');box(242,10,3,209,'#090b0f87');
   if(k===2||k===5){box(124,9,7,213,metal);box(125,10,1,210,'#e2cbab')}
  }
  shade(5,2,246,48,'#0e1114b1','#0e111400');g.restore();
 }
 // Each name gets a reserved fascia with a contrasting, trade-specific icon.
 for(let i=0;i<shops.length;i++){
  const [name,bg,fg,display]=shops[i];
  g.save();g.translate(1024+(i%4)*256,960-64*(i>>2));
  g.beginPath();g.rect(0,0,256,64);g.clip();
  box(0,0,256,64,bg);
  shade(0,0,256,64,'#fcf3d921','#11112226');
  const serif=i%3===0||i%5===1;
  if(serif){box(8,6,240,1,fg);box(8,57,240,1,fg)}
  const logo=(name.length<12);
  if(logo){
   const x=28,y=32;
   if(display===0){
    oval(x+11,y+2,8,7,fg);oval(x+11,y+2,5,4,bg);box(x-12,y-5,23,11,fg);
    oval(x,y+6,11,4,fg);box(x-14,y+12,29,2,fg);
    for(let j=-1;j<2;j++)box(x+j*6,y-15,2,7,fg);
   }else if(display===1){
    oval(x,y,15,8,fg,-.51);for(let j=-1;j<2;j++)oval(x+j*6,y-j*4,1,4,bg,.46);
   }else if(display===2){
    shape(fg,x-15,20,x-2,24,x-2,45,x-15,41);shape(fg,x+15,20,x+2,24,x+2,45,x+15,41);
   }else if(display===5&&name==='FARMACI'){box(x-5,17,10,30,fg);box(x-15,27,30,10,fg)}
   else{
    for(let j=0;j<6;j++)oval(x+9*Math.sin(j*TAU/6),y+9*Math.cos(j*TAU/6),4,7,fg,-j*TAU/6);
    oval(x,y,4,4,bg);
   }
  }
  g.font=(serif?'bold 30px serif':'bold 31px sans-serif');g.textAlign='center';g.textBaseline='middle';
  const x=logo?146:128,w=logo?192:230;
  g.fillStyle='#1c170e48';g.fillText(name,x+1,35,w);
  g.fillStyle=fg;g.fillText(name,x,33,w);
  g.restore();
 }
}
function atlas(T,profile){
 const doc=host.document;if(!doc?.createElement)return null;
 const cv=doc.createElement('canvas'),S=256;
 const scale=profile==='minimal'?.5:1;
 cv.width=S*8*scale;cv.height=S*4*scale;
 const g=cv.getContext?.('2d');if(!g?.createLinearGradient)return null;
 if(scale!==1)g.scale(scale,scale);
 const rand=rng(78463);
 function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
 function shade(x,y,w,h,a,b,across=false){
  const v=g.createLinearGradient(x,y,x+(across?w:0),y+(across?0:h));
  v.addColorStop(0,a);v.addColorStop(1,b);box(x,y,w,h,v);
 }
 function glass(x,y,w,h,c,light=false){
  box(x-6,y-6,w+12,h+13,'#fff6e5');
  box(x-3,y-3,w+6,h+6,'#3b454e');
  shade(x,y,w,h,light?'#f5bc7b':'#8197a7',light?'#f0d7b4':'#203447');
  if(light){
   for(let k=x+3;k<x+w;k+=8)box(k,y,3,h,'#64312228');
   shade(x,y,w*.18,h,'#6941278f','#40160916',true);
   shade(x+w*.82,y,w*.18,h,'#40160916','#6941278f',true);
  }else{
   // A reflection is baked into the pane, not into the surrounding wall.
   for(let u=0;u<7;u++){
    const level=.29+rand()*.32;
    box(x+u*w/7,y+level*h,w/7,h*(1-level),'#ffe5cd19');
    for(let v=level+.04;v<.92;v+=.09)box(x+(u+.13)*w/7,y+v*h,w*.065,3,'#0e22325c');
   }
  }
  shade(x,y,w,12,'#0e1a328f','#11151e00');
  for(let i=1;i<c;i++)box(x+w*i/c-2,y,4,h,'#c8d0d5');
  box(x,y+h*.32,w,3,'#b3c5cd');
  // Store facade pigment strength in the alpha channel. The shader is
  // opaque, so cream frames and reflected sky stay neutral against ochre.
  g.globalCompositeOperation='destination-out';
  box(x-6,y-6,w+12,h+13,'rgba(0,0,0,.79)');
  g.globalCompositeOperation='source-over';
  box(x-8,y+h+4,w+16,6,'#eee8df');
  shade(x-8,y+h+10,w+16,16,'#0f182048','#181e2900');
 }
 for(let tile=0;tile<16;tile++){
  g.save();g.translate((tile%4)*S,(3-(tile>>2))*S);g.beginPath();g.rect(0,0,S,S);g.clip();
  box(0,0,S,S,'white');
  if(tile<8){
   shade(0,0,S,S,'#e1dbd6','#fffefc');
   if(tile===2||tile===6){
    glass(7,11,242,231,3,tile===6);
    box(0,204,S,43,'#273749cf');box(0,248,S,8,'#89969b');
   }else{
    const balcony=tile===1||tile===4||tile===7;
    const narrow=tile===3||tile===5;
    glass(narrow?75:46,43,narrow?106:164,balcony?178:131,narrow?2:3,tile===4||tile===5);
    if(balcony){
     box(11,154,234,63,'#233c5737');
     for(let x=14;x<245;x+=15)box(x,151,3,69,'#404a4e');
     box(10,149,236,6,'#34393f');box(6,217,244,12,'#d4d2c6');
     shade(5,229,246,27,'#2728358c','#131b2706');
    }
    if(tile===3||tile===7)for(const x of [6,193]){
     box(x,39,57,142,'#435856');for(let y=43;y<178;y+=5)box(x+3,y,51,2,'#809388');
    }
   }
   box(0,0,S,3,'#4e4b496a');
  }else if(tile===8||tile===9){
   const bronze=tile===8;
   box(0,0,S,S,bronze?'#3e2a24':'#21353c');
   shade(18,9,220,229,bronze?'#876747':'#7695a6','#202932');
   for(let i=0;i<5;i++){
    box(25+37*i,42+rand()*65,32,115,'#182a3b46');
    box(29+37*i,178,25,7,'#ebd79757');
   }
   for(let i=0;i<2;i++){
    box(17+211*i,9,5,229,'#a8a398');box(28+188*i,13,3,200,'#c7c7b33d');
    box(21,46+171*i,214,3,'#d7dbc69a');
   }
   box(14,11,220,2,'#deccaa');box(16,49,224,5,'#252629');
   const plate=bronze?124:196;
   box(128-plate/2,88,plate,25,'#f8e6bf');g.font='bold 16px sans-serif';g.textAlign='center';g.fillStyle='#24252d';
   g.fillText(bronze?'HAPUR':'MIRË SE VINI',128,106,plate-11);
   const handle=bronze?193:59;
   box(handle-3,133,12,43,'#151616');box(handle-3,133,5,44,'#ecdbb8');box(handle+3,133,3,44,'#9b7955');
   shade(16,228,224,27,'#474a49','#201e1f');
  }else if(tile===10||tile===11||tile===12){
   const w=tile===12?16:tile===10?64:32,h=tile===12?32:tile===10?32:16;
   for(let y=0;y<S;y+=h)for(let x=(y/h%2)*w*.5-w;x<S;x+=w){
    box(x,y,w,h,'#a8a8a8');box(x+1,y+1,w-2,h-2,'rgba(255,255,255,'+(.6+rand()*.4)+')');
    if(tile===12)shade(x+1,y+1,w-2,h-2,'#ffffff00','#19333d67',true);
   }
  }else if(tile===13){
   box(0,0,S,S,'#d9d9d9');
   for(let n=0;n<1700;n++)box(rand()*S,rand()*S,1+rand()*3,1+rand()*3,rand()>.5?'#29292930':'#ffffff53');
  }else if(tile===14){
   for(let n=0;n<110;n++)box(rand()*S,rand()*S,1+rand()*24,1+rand()*2,'#111f3130');
  }
  if(tile!==15){
   for(let n=0;n<3900;n++)box(rand()*S,rand()*S,1+rand()*1.7,1+rand()*2,'#251d1712');
   if(tile<10)for(let n=0;n<22;n++)shade(rand()*S,rand()*S,rand()*6,rand()*100,'#1c17201a','#00000000');
  }
  g.restore();
 }
 paintMarket(g,box,shade,rand);
 const texture=new T.CanvasTexture(cv);texture.colorSpace=T.SRGBColorSpace;
 if(profile!=='minimal'&&profile!=='low')texture.anisotropy=2;
 return texture;
}
function surface(T,map){
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map});
 if(map)mat.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec2 districtCell;\nvarying vec2 tileOffset;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\ntileOffset = districtCell;');
  shader.fragmentShader='varying vec2 tileOffset;\n'+shader.fragmentShader.replace('#include <map_fragment>',[
   'vec2 extent = vec2(0.125, (tileOffset.x > 3.5 && tileOffset.y < 1.9) ? 0.0625 : 0.25);',
   'vec2 inset = vec2(0.0015,0.003);',
   'vec2 usable = extent - 2.0 * inset;',
   'vec2 dUV = vMapUv * usable;',
   'vec2 atlasUV = tileOffset * vec2(0.125,0.25) + inset + usable * fract(vMapUv);',
   '#if __VERSION__ >= 300',
   'vec4 shopTexel = textureGrad(map, atlasUV, dFdx(dUV), dFdy(dUV));',
   '#else',
   'vec4 shopTexel = texture2D(map, atlasUV);',
   '#endif',
   'diffuseColor.rgb = shopTexel.rgb * mix(vec3(1.0),diffuseColor.rgb,shopTexel.a);'
  ].join('\n'));
 };
 mat.userData.tiranaShared=true;
 return mat;
}
// Indexed, flat-shaded batches. Ranges can be detached in place, so breaking
// one facade never requires rebuilding the street or changing its neighbours.
function batch(T,mat){
 const pos=[],uv=[],rgb=[],idx=[],slots=[],col=new T.Color();
 function point(x,y,z,u,v,slot){
  pos.push(x,y,z);uv.push(u,v);rgb.push(col.r,col.g,col.b);
  if(slot<16)slots.push(slot%4,slot>>2);
  else if(slot<24)slots.push(4+slot%4,2+((slot-16)>>2));
  else slots.push(4+slot%4,((slot-24)>>2)*.25);
 }
 function face(a,b,c,d,color,slot=15,u=1,v=1,shade=1,v0=0){
  col.set(color).multiplyScalar(shade);
  const i=pos.length/3;
  point(a[0],a[1],a[2],0,v0,slot);point(b[0],b[1],b[2],u,v0,slot);
  point(c[0],c[1],c[2],u,v0+v,slot);
  idx.push(i,i+1,i+2);
  if(d){point(d[0],d[1],d[2],0,v0+v,slot);idx.push(i,i+2,i+3)}
 }
 function pavement(b,y,color,slot,size=4){
  const p=b.points,offset=pos.length/3,poly=[];
  col.set(color);
  for(let i=0;i<p.length;i+=2){
   point(p[i],y,p[i+1],(p[i]-b.x)/size,(p[i+1]-b.z)/size,slot);
   poly.push(new T.Vector2(p[i],p[i+1]));
  }
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(poly,[]))idx.push(offset+c,offset+b,offset+a);
 }
 function strip(x1,z1,x2,z2,w,y,color,slot=13,extension=.3){
  let dx=x2-x1,dz=z2-z1;
  const len=Math.hypot(dx,dz);if(len<.01)return;
  dx/=len;dz/=len;
  x1-=dx*extension;z1-=dz*extension;x2+=dx*extension;z2+=dz*extension;
  const x=dz*w*.5,z=-dx*w*.5;
  face([x1-x,y,z1-z],[x2-x,y,z2-z],[x2+x,y,z2+z],[x1+x,y,z1+z],color,slot,(len+extension*2)/4,w/4);
 }
 function stone(x,y,z,w,h,d,c,a=0){
  const u=Math.cos(a)*w*.5,v=Math.sin(a)*w*.5,s=Math.sin(a)*d*.5,t=Math.cos(a)*d*.5;
  const p=[[x-u-s,y,z+v-t],[x+u-s,y,z-v-t],[x+u+s,y,z-v+t],[x-u+s,y,z+v+t]];
  const q=p.map(f=>[f[0],y+h,f[2]]);
  for(let i=0;i<4;i++){const j=(i+1)%4;face(p[j],p[i],q[i],q[j],c,15,1,1,.75)}
  face(q[3],q[2],q[1],q[0],c);
 }
 function finish(parent){
  if(!idx.length)return null;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setAttribute('districtCell',new T.Float32BufferAttribute(slots,2));
  geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();
  const mesh=new T.Mesh(geo,mat);parent.add(mesh);return mesh;
 }
 return {face,pavement,stone,strip,finish,offset:()=>idx.length};
}

// Divide a street wall into individual leases. A lease gets one sign and
// one door, even when its display spans several windows. Local u follows the
// viewer's right (the footprint edges themselves run the other way).
function shopfront(mesh,b,j,length,unit,quality,open){
 const low=quality==='minimal'||quality==='low',simple=quality==='minimal',p=b.points;
 const i=(j+2)%p.length,x=p[i],z=p[i+1],tx=(p[j]-x)/length,tz=(p[j+1]-z)/length,nx=-tz,nz=tx;
 const local=(u,y,v=0)=>[x+tx*u+nx*v,y,z+tz*u+nz*v];
 const quad=(u,u2,y,y2,v,tone,slot=15,repeats=1)=>{
  if(u2>u&&y2>y)mesh.face(local(u,y,v),local(u2,y,v),local(u2,y2,v),local(u,y2,v),tone,slot,repeats);
 };
 const count=Math.max(1,Math.round(length/5.65)),width=length/count;
 const available=unit>=2.76&&width>=3.88;
 const centre=Math.hypot(x+tx*length*.5,z+tz*length*.5);
 const plaza=centre<40&&count===3&&nx>.8;
 const hash=(Math.imul(b.id,0x45d9f3b)^Math.imul(j+1,0x27d4eb2d))>>>0;
 const seed=(hash^(hash>>>16))&31;
 const rand=rng(hash);
 const frontage=(b.shopPlan??=[])[j]??=new Uint8Array(count);
 for(let k=0;k<count;k++){
  const left=k*width,right=left+width,middle=left+width*.5;
  // Test both jambs as well as the centre. Do not mount glass and lettering
  // across a party wall, or invent a new shop when a neighbour comes down.
  if(!frontage[k]){
   const exposed=u=>open(x+tx*u+nx*.79,z+tz*u+nz*.79,.21,true);
   frontage[k]=available&&exposed(middle)&&exposed(left+.42)&&exposed(right-.42)?2:1;
  }
  const clear=frontage[k]===2;
  if(!clear){
   quad(left,right,0,unit,0,b.color,length>2.2?23:15);
   continue;
  }
  const pick=plaza?[0,1,3][k]:(seed+k*11)&31;
  const [,paint,letters,display]=shops[pick];
  const doorRight=(hash+k)%2===0;
  const trim=k%2?'#d7c8b3':'#abb3aa',base=display===2?'#553527':'#233139';
  const recess=.12,door=clamp(width*.22,1.04,1.28);
  const x0=left+recess,x1=right-recess;
  const shopHeight=clamp(unit-.06,2.7,3.54),fascia=clamp(width*.142,.63,.84);
  const ceiling=shopHeight-fascia,doorX=doorRight?x1-door:x0;
  const w0=doorRight?x0:x0+door,w1=doorRight?x1-door:x1;
  const awning=ceiling>2.26&&(display===0||display===1||display===4||display===3&&rand()>.42);
  // Projecting panels and awnings remain part of the ground floor chunk.
  // High-quality details stay above eye level and behind the sidewalk edge.
  quad(left,x0,0,unit,0,trim);
  quad(x1,right,0,unit,0,trim);
  quad(x0,x1,shopHeight,unit,0,base);
  quad(doorX,doorX+door,0,ceiling,0,'#ffffff',doorRight?8:9);
  quad(w0,w1,0,ceiling,0,'#ffffff',16+display,Math.round((w1-w0)/2.69)||1);
  quad(x0,x1,ceiling,shopHeight,0,paint);
  const labelW=Math.min(width-.47,fascia*5.36),u=middle-labelW*.5,v=middle+labelW*.5;
  const depth=low?.042:.108;
  quad(u,v,ceiling+.017,shopHeight-.017,depth,'#ffffff',24+pick);
  if(simple)continue;
  if(!low){
   // Metal shop frame, return edges at both ends of a raised lightbox,
   // fine brass reveal and a narrow threshold under the door.
   for(const at of [x0,x1,doorRight?doorX:doorX+door]){
    quad(at-.036,at+.036,0,ceiling,.038,base);
    quad(at-.017,at-.005,0,ceiling,.041,'#d7c6a9');
   }
   for(const at of [u,v])mesh.face(local(at,ceiling,0),local(at,ceiling,depth),local(at,shopHeight,depth),local(at,shopHeight,0),base);
   for(const y of [ceiling,shopHeight])mesh.face(local(u,y,0),local(v,y,0),local(v,y,depth),local(u,y,depth),base);
   quad(x0,x1,ceiling-.041,ceiling,.04,base);
   quad(doorX,doorX+door,0,.066,.023,'#817267');
   if(quality==='high')for(const at of [left+.057,right-.057]){
    const wide=.066;
    mesh.face(local(at-wide,0,0),local(at+wide,0,.081),local(at+wide,unit,.081),local(at-wide,unit,0),trim);
    mesh.face(local(at+wide,0,.081),local(at+wide,0,0),local(at+wide,unit,0),local(at+wide,unit,.081),'#79716b');
   }
  }
  const reach=awning?Math.min(.88,.52+rand()*.36):.22;
  const a=x0+.055,d=x1-.055,front=Math.max(2.21,ceiling-(awning?.215:.046));
  if(front>=ceiling)continue;
  if(awning&&!low){
   const spans=quality==='high'?11:7;
   for(let c=0;c<spans;c++){
    const start=a+(d-a)*c/spans,end=a+(d-a)*(c+1)/spans;
    const tone=c%2?letters:paint;
    mesh.face(local(start,ceiling,.024),local(end,ceiling,.024),local(end,front,reach),local(start,front,reach),tone);
    quad(start,end,front-.085,front,reach,tone);
   }
   for(const at of [a,d])mesh.face(local(at,ceiling,0),local(at,front,reach),local(at,front-.081,0),null,paint);
  }else{
   mesh.face(local(a,ceiling,.022),local(d,ceiling,.022),local(d,front,reach),local(a,front,reach),awning?paint:base);
   quad(a,d,front-.073,front,reach,awning?paint:base);
  }
 }
}
function facade(a,b,quality,fall,open,isFrontage){
 const p=b.points,n=p.length,r=rng(b.id+39),walls=b.color;
 const modern=b.h>26||b.style===2,low=quality==='minimal'||quality==='low';
 const h=b.h,levels=Math.max(1,Math.round(h/3.28)),unit=h/levels;
 const groups=fall?Math.min(levels,low?3:6):1;
 const retail=(levels>1||b.area>45)&&(modern||r()>.29||Math.hypot(b.x,b.z)<50);
 const roof=levels<5&&!modern&&n===8&&r()>.27;
 const trim=modern?'#657d86':'#d7c8b3';
 for(let i=0,j=n-2;i<n;j=i,i+=2){
  const x1=p[j],z1=p[j+1],x2=p[i],z2=p[i+1],dx=x2-x1,dz=z2-z1;
  const length=Math.hypot(dx,dz);if(length<.025)continue;
  const nx=dz/length,nz=-dx/length;
  const commercial=retail&&length>=3.9&&isFrontage(b,j,(x1+x2)*.5,(z1+z2)*.5,nx,nz);
  const columns=Math.max(1,Math.round(length/(modern?2.45:3.72)));
  const style=modern?(b.id%8===0?6:2):b.style;
  const window=length>1.3;
  const course=(i,slot,y1,y2,color=walls,d=.0,u=columns,sh=1)=>{
   const builder=fall?fall[i]:a;
   if(y2<=y1+.002)return;
   builder.face([x2+nx*d,y1,z2+nz*d],[x1+nx*d,y1,z1+nz*d],
    [x1+nx*d,y2,z1+nz*d],[x2+nx*d,y2,z2+nz*d],color,
    window?slot:15,u,Math.max(1,Math.round((y2-y1)/unit)),sh);
  };
  if(commercial)shopfront(fall?fall[0]:a,b,j,length,unit,quality,open);
  for(let k=0;k<groups;k++){
   const y1=unit*Math.max(+commercial,Math.round(k*levels/groups));
   const y2=unit*Math.round((k+1)*levels/groups);
   if(style===5||style===4||style===6){
    // Occasional warm lights among neutral glass. Never paint every window
    // of an entire block in the same bright orange.
    const dark=style===4?1:style===5?0:2;
    const accent=1+(b.id%Math.max(1,levels-1));
    const cut=clamp(accent*unit,y1,y2),end=clamp((accent+1)*unit,y1,y2);
    course(k,dark,y1,cut);course(k,style,cut,end);course(k,dark,end,y2);
   }else course(k,style,y1,y2);
  }
  if(!low){
   if(!commercial)course(0,15,0,.33,'#72675e',.025);
   course(groups-1,15,h-.15,h+.12,trim,.04);
   if((style===1||style===4||style===7)&&length>3){
    for(let k=commercial?1:0;k<Math.min(levels,6);k++){
     const y=(k+.1)*unit,layer=clamp(Math.floor((k+.5)*groups/levels),0,groups-1),t=fall?fall[layer]:a;
     t.face([x2,y,z2],[x1,y,z1],[x1+nx*.65,y,z1+nz*.65],[x2+nx*.65,y,z2+nz*.65],trim,15);
     course(layer,15,y-.12,y,trim,.65,1,.69);
    }
   }
   if(!modern&&quality==='high'&&commercial&&levels>1&&length>5){
    // The thin storefront fascia casts a narrow reveal at the first floor.
    // A projecting sill sits below each front window, with a second side
    // return. Keep both attached to the same floor when that wall detaches.
    const loc=(u,y,v)=>[x2-dx*u/length+nx*v,y,z2-dz*u/length+nz*v];
    const layer=clamp(Math.floor(1.5*groups/levels),0,groups-1),t=fall?fall[layer]:a;
    const bay=length/columns;
    for(let k=0;k<columns;k++){
     const l=(k+.148)*bay,r=(k+.852)*bay,y=unit*(style===1||style===4||style===7?1.09:1.272);
     t.face(loc(l,y,0),loc(r,y,0),loc(r,y,.235),loc(l,y,.235),'#d0c3ac');
     t.face(loc(l,y-.088,.235),loc(r,y-.088,.235),loc(r,y,.235),loc(l,y,.235),'#ad9983');
     t.face(loc(l,y-.088,0),loc(r,y-.088,0),loc(r,y-.088,.235),loc(l,y-.088,.235),'#75695a');
    }
   }
  }
  if(roof){
   (fall?fall[groups-1]:a).face([x2,h,z2],[x1,h,z1],[b.x,h+Math.min(3,Math.sqrt(b.area)*.19),b.z],null,'#b86c4e',12,length/1.5,4);
  }
 }
 if(!roof){
  const top=fall?fall[groups-1]:a;
  top.pavement(b,h,modern?'#757f84':'#a39585',10);
  if(!low&&b.area>50&&inside(b.x,b.z,b,0)){
   const wide=Math.min(5,Math.sqrt(b.area)*.22);
   top.stone(b.x,h,b.z,wide,modern?2.35:.86,wide*.72,'#b0a698');
   top.stone(b.x,h+(modern?2.35:.86),b.z,wide+.15,.1,wide*.72+.14,'#635e5a');
  }
 }
}
function release(group){
 if(!group)return;
 const visited=new Set();
 function drop(x){
  if(!x||x.userData?.tiranaShared||visited.has(x))return;
  visited.add(x);x.dispose?.();
 }
 group.traverse(o=>{
  drop(o.geometry);
  if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material]){
   if(!m.userData?.tiranaShared)drop(m.map);drop(m);
  }
  if(o.isInstancedMesh)drop(o);
 });
 group.removeFromParent();group.clear();
}
// Building collision is indexed independently of the visible tile set. Both
// simulation and shots therefore honor the same full-resolution footprint at
// level changes and during a stream transition.
function spatial(){
 const cells=new Map();let sequence=0;
 function add(b,erase=false){
  const x0=Math.floor(b.minX/CELL),x1=Math.floor(b.maxX/CELL);
  const z0=Math.floor(b.minZ/CELL),z1=Math.floor(b.maxZ/CELL);
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
   const k=frameKey(x,z);let list=cells.get(k);
   if(erase){
    if(!list)continue;
    const i=list.indexOf(b);if(i!==-1)list.splice(i,1);
    if(!list.length)cells.delete(k);
   }else{
    if(!list)cells.set(k,list=[]);list.push(b);
   }
  }
 }
 function each(x1,z1,x2,z2,fn){
  const x0=Math.floor(x1/CELL),xN=Math.floor(x2/CELL);
  const z0=Math.floor(z1/CELL),zN=Math.floor(z2/CELL),token=++sequence;
  for(let z=z0;z<=zN;z++)for(let x=x0;x<=xN;x++){
   const list=cells.get(frameKey(x,z));if(!list)continue;
   for(let i=0;i<list.length;i++){
    const b=list[i];
    if(b.destroyed||b.token===token||b.minX>x2||b.maxX<x1||b.minZ>z2||b.maxZ<z1)continue;
    b.token=token;if(fn(b))return true;
   }
  }
  return false;
 }
 function free(x,z,r=.34,ignoreProps=false,y=0){
  if(!Number.isFinite(x+z)||x*x+z*z>sq(RADIUS-r))return false;
  const x0=Math.floor((x-r)/CELL),xN=Math.floor((x+r)/CELL);
  const z0=Math.floor((z-r)/CELL),zN=Math.floor((z+r)/CELL);
  for(let i=z0;i<=zN;i++)for(let j=x0;j<=xN;j++){
   const list=cells.get(frameKey(j,i));if(!list)continue;
   for(let k=0;k<list.length;k++){
    const b=list[k];
    if(!b.destroyed&&(!ignoreProps||!b.prop)&&b.h>=y&&inside(x,z,b,r))return false;
   }
  }
  return true;
 }
 function move(p,dx,dz,r=.30){
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.16)),sx=dx/n,sz=dz/n;
  let x=p.x,z=p.z;
  for(let i=0;i<n;i++){
   if(free(x+sx,z+sz,r)){x+=sx;z+=sz;continue}
   // Slide along any oblique frontage. Axis-only resolution snags the
   // player's shoulder at nearly every bend of a non-orthogonal street.
   let best=0,bx=x,bz=z;
   each(x-r-.17,z-r-.17,x+r+.17,z+r+.17,b=>{
    if(!inside(x+sx,z+sz,b,r))return;
    if(b.prop&&!b.points){
     trySlide(x-b.x,z-b.z);
    }else{
     const p=b.points;
     for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
      if(sqSegment(x+sx,z+sz,p[i],p[i+1],p[j],p[j+1])>r*r)continue;
      trySlide(p[i+1]-p[j+1],p[j]-p[i]);
     }
    }
   });
   function trySlide(nx,nz){
    const dot=(sx*nx+sz*nz)/(nx*nx+nz*nz||1);
    const ax=sx-dot*nx,az=sz-dot*nz,dist=ax*ax+az*az;
    if(dist>best&&free(x+ax,z+az,r)){bx=x+ax;bz=z+az;best=dist}
   }
   if(best>0){x=bx;z=bz}
   else if(Math.abs(sx)>Math.abs(sz)&&free(x+sx,z,r))x+=sx;
   else if(sz&&free(x,z+sz,r))z+=sz;
   else if(sx&&free(x+sx,z,r))x+=sx;
   else break;
  }
  return floorPoint(x,z);
 }
 function pushOut(o,from,r){
  if(free(o.x,o.z,r,false,o.y-r))return false;
  const q=move(from,o.x-from.x,o.z-from.z,r);o.x=q.x;o.z=q.z;return true;
 }
 // Sweep a line (or a circular photo lens) against the edges and caps of
 // the candidate footprints. Return the parametric distance in [0,1].
 function sweep(a,dx,dy,dz,r=0,hit=null,ignoreProps=false,ground=true){
  const ax=a.x,ay=a.y,az=a.z,ex=ax+dx,ez=az+dz;
  let nearest=1,owner=null,nx=0,ny=0,nz=0,depth=0,found=false;
  const low=Math.min(ay,ay+dy)-r;
  const lengthSq=dx*dx+dz*dz;
  function choose(b,t,x,y,z,push=0){
   if(t<0||t>=nearest)return;
   if(b&&(ay+dy*t< -r||ay+dy*t>b.h+r))return;
   nearest=t;owner=b;nx=x;ny=y;nz=z;found=true;depth=push;
  }
  if(ground&&dy<0)choose(null,Math.max(0,(r-ay)/dy),0,1,0,Math.max(0,r-ay));
  function circle(b,x,z,rad){
   const u=ax-x,v=az-z,d=u*u+v*v,w=u*dx+v*dz;
   if(d<rad*rad){const l=Math.sqrt(d)||.00001;choose(b,0,u/l,0,v/l,rad-l);return}
   if(lengthSq<1e-10||w>0)return;
   const ds=w*w-lengthSq*(d-rad*rad);if(ds<0)return;
   const t=(-w-Math.sqrt(ds))/lengthSq;
   choose(b,t,(u+t*dx)/rad,0,(v+t*dz)/rad);
  }
  each(Math.min(ax,ex)-r,Math.min(az,ez)-r,Math.max(ax,ex)+r,Math.max(az,ez)+r,b=>{
   if((ignoreProps&&b.prop)||b.h<low)return;
   if(dy<0&&ay>b.h+r){
    const t=(b.h+r-ay)/dy;
    if(t<nearest&&inside(ax+t*dx,az+t*dz,b,r))choose(b,t,0,1,0);
   }
   if(b.prop&&!b.points){circle(b,b.x,b.z,r+b.radius);return}
   const p=b.points;
   for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const u=p[j],v=p[j+1],x=p[i]-u,z=p[i+1]-v,L=Math.hypot(x,z);
    if(L<.001)continue;
    if(r>0)circle(b,u,v,r);
    const h=(dx*z-dz*x)/L;
    if(h>=-1e-7)continue;
    const offset=((ax-u)*z-(az-v)*x)/L;
    const t=(r-offset)/h;
    if(t>=nearest||offset<-.00001)continue;
    const along=((ax-u+dx*Math.max(0,t))*x+(az-v+dz*Math.max(0,t))*z)/(L*L);
    if(along>=0&&along<=1)choose(b,Math.max(0,t),z/L,0,-x/L,Math.max(0,r-offset));
   }
  });
  if(hit){
   hit.x=nx;hit.y=ny;hit.z=nz;hit.depth=depth;hit.owner=owner;hit.found=found;
  }
  return nearest;
 }
 const canSpawnAt=(p,r=.34)=>free(p.x,p.z,r);
 const clearLine=(a,b)=>sweep(a,b.x-a.x,b.y-a.y,b.z-a.z,0,null,false,false)===1;
 const cameraCast=(a,b,r=.14,hit)=>sweep(a,b.x-a.x,b.y-a.y,b.z-a.z,r,hit);
 const rayDistance=(a,d,range)=>range*sweep(a,d.x*range,d.y*range,d.z*range);
 const wavePath=(a,b)=>sweep(a,b.x-a.x,b.y-a.y,b.z-a.z,0,null,true,false);
 const gap=(x,z,u,v,r)=>sweep({x,y:.45,z},u-x,0,v-z,r,null,false,false)===1;
 const floor={y1:-.2,y2:0,exact:true};
 const info={};
 function probe(a,d,range){
  if(!(range>0))return null;
  const t=sweep(a,d.x*range,d.y*range,d.z*range,0,info);
  if(!info.found)return null;
  const b=info.owner,distance=t*range;
  return {point:{x:a.x+d.x*distance,y:a.y+d.y*distance,z:a.z+d.z*distance},
   normal:{x:info.x,y:info.y,z:info.z},distance,kind:b?b.prop?'prop':'solid':'slab',solid:b||floor,prop:b?.prop?b:null};
 }
 return {add,each,clearLine,sweep,rayDistance,wavePath,probe,cameraCast,
         free,canSpawnAt,move,pushOut,gap,dispose:()=>cells.clear()};
}

// Short paths are tested as swept segments. Moving enemies share the same
// lazy local passability cache, not a 3 km scene-wide graph or a navmesh bake.
function navigation(spatial){
 const N=98,COUNT=N*N,STEP=1.6;
 const state=new Uint8Array(COUNT),visited=new Int32Array(COUNT),cost=new Float32Array(COUNT),prev=new Int32Array(COUNT);
 const checks=new Uint8Array(COUNT),passes=new Uint8Array(COUNT);
 const heap=new Int32Array(COUNT*2),rank=new Float32Array(COUNT*2);
 let ix0=0,iz0=0,invalid=true,cachedR=0,serial=0,len=0;
 const dirs=[[0,1],[1,0],[0,-1],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]];
 const X=id=>(id%N+ix0)*STEP,Z=id=>(Math.floor(id/N)+iz0)*STEP;
 function push(id,f){
  let i=len++;
  while(i>0){
   const j=(i-1)>>1;if(rank[j]<=f)break;
   heap[i]=heap[j];rank[i]=rank[j];i=j;
  }
  heap[i]=id;rank[i]=f;
 }
 function pop(){
  const item=heap[0],last=heap[--len],f=rank[len];let i=0;
  while(i*2+1<len){
   let j=i*2+1;if(j+1<len&&rank[j+1]<rank[j])j++;
   if(rank[j]>=f)break;
   heap[i]=heap[j];rank[i]=rank[j];i=j;
  }
  heap[i]=last;rank[i]=f;return item;
 }
 function free(id){
  if(!state[id])state[id]=spatial.free(X(id),Z(id),cachedR)?2:1;
  return state[id]===2;
 }
 function nearest(p){
  const u=Math.round(p.x/STEP)-ix0,v=Math.round(p.z/STEP)-iz0;
  let best=-1,d=Infinity;
  for(let i=0;i<3;i++){
   for(let z=v-i;z<=v+i;z++)for(let x=u-i;x<=u+i;x++){
    if(x<0||x>=N||z<0||z>=N)continue;
    const id=z*N+x;
    const q=sq(X(id)-p.x)+sq(Z(id)-p.z);
    if(q<d&&free(id)&&spatial.gap(p.x,p.z,X(id),Z(id),cachedR)){d=q;best=id}
   }
   if(best>=0)return best;
  }
  return -1;
 }
 function route(a,b,r=.29){
  if(!a||!b||!Number.isFinite(a.x+a.z+b.x+b.z))return [];
  if(spatial.gap(a.x,a.z,b.x,b.z,r))return [floorPoint(b.x,b.z)];
  if(Math.abs(a.x-b.x)>135||Math.abs(a.z-b.z)>135)return [];
  const valid=p=>Math.abs(p.x/STEP-ix0-N/2)<N/2-5&&Math.abs(p.z/STEP-iz0-N/2)<N/2-5;
  if(invalid||r!==cachedR||!valid(a)||!valid(b)){
   state.fill(0);checks.fill(0);passes.fill(0);cachedR=r;invalid=false;
   ix0=Math.round((a.x+b.x)/(2*STEP))-N/2;
   iz0=Math.round((a.z+b.z)/(2*STEP))-N/2;
  }
  const start=nearest(a),end=nearest(b);if(start<0||end<0)return [];
  const tx=end%N,tz=Math.floor(end/N);
  const mark=++serial;
  len=0;push(start,0);visited[start]=mark;cost[start]=0;prev[start]=-1;
  let exhausted=true,iterations=0;
  while(len&&++iterations<=1100){
   const id=pop();
   if(id===end){exhausted=false;break}
   if(visited[id]===-mark)continue;
   visited[id]=-mark;
   const x=id%N,z=Math.floor(id/N);
   for(let k=0;k<8;k++){
    const u=x+dirs[k][0],v=z+dirs[k][1];if(u<0||u>=N||v<0||v>=N)continue;
    const j=v*N+u,f=cost[id]+(k<4?1:Math.SQRT2);
    if(visited[j]===-mark||visited[j]===mark&&cost[j]<=f+.0001||!free(j))continue;
    if(!(checks[id]&(1<<k))){
     checks[id]|=1<<k;
     if(spatial.gap(X(id),Z(id),X(j),Z(j),cachedR))passes[id]|=1<<k;
    }
    if(!(passes[id]&(1<<k)))continue;
    const dx=Math.abs(u-tx),dz=Math.abs(v-tz);
    cost[j]=f;prev[j]=id;visited[j]=mark;
    push(j,f+1.12*(Math.max(dx,dz)+.414*Math.min(dx,dz)));
   }
  }
  if(exhausted)return [];
  const back=[floorPoint(b.x,b.z)],points=[];
  for(let k=end;k!==-1;k=prev[k])back.push(floorPoint(X(k),Z(k)));
  let q=a;
  for(let i=back.length-1;i>=0;){
   let next=i;
   while(next>0&&i-next<10&&spatial.gap(q.x,q.z,back[next-1].x,back[next-1].z,r))next--;
   q=back[next];points.push(q);i=next-1;
  }
  return points;
 }
 return {route,invalidate:()=>invalid=true};
}
function decalSet(T,root){
 const sphere=new T.CircleGeometry(.5,11),mat=new T.MeshBasicMaterial({depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3});
 const mark=new T.InstancedMesh(sphere,mat,256),dummy=new T.Object3D(),axis=new T.Vector3(0,0,1),n=new T.Vector3();
 const owners=[];let i=0;mark.count=0;mark.frustumCulled=false;root.add(mark);
 function stamp(p,normal,w,h,color,owner=null){
  if(!p||!normal||owner?.destroyed||!Number.isFinite(p.x+p.y+p.z+w+h))return false;
  n.copy(normal).normalize();dummy.position.copy(p).addScaledVector(n,n.y>.95?.024:.008);
  dummy.scale.set(w,h,1);dummy.quaternion.setFromUnitVectors(axis,n);dummy.updateMatrix();
  const slot=i++%256;owners[slot]=owner;
  mark.count=Math.min(256,i);mark.setMatrixAt(slot,dummy.matrix);mark.setColorAt(slot,new T.Color(color));
  mark.instanceMatrix.needsUpdate=mark.instanceColor.needsUpdate=true;
  return true;
 }
 function forget(o){
  for(let j=0;j<owners.length;j++)if(owners[j]===o){
   dummy.scale.set(0,0,0);dummy.updateMatrix();mark.setMatrixAt(j,dummy.matrix);mark.instanceMatrix.needsUpdate=true;owners[j]=null;
  }
 }
 const up={x:0,y:1,z:0};
 return {stamp,forget,
  bloodMark:(hit,s,a=1)=>stamp(hit.point,hit.normal,s,s*a,'#590b09',hit.solid),
  bloodStain:(p,s)=>stamp(p,up,s,s*.8,'#58070b'),
  bloodStreak:(hit,w=.34,h=1.2)=>{
   if(!hit?.point||!hit.normal||Math.abs(hit.normal.y)>.2)return false;
   h=Math.min(h,hit.point.y);
   return stamp({...hit.point,y:hit.point.y-h*.39},hit.normal,w*.67,h,'#4e0908',hit.solid);
  },
  scorch:(p,n,size)=>stamp(p,n,size,size,'#262221')
 };
}
function create(scene,options={}){
 const T=host.THREE,map=options.data||host.UTTiranaMap;
 if(!map?.roads||!map?.buildings)throw new Error('Dati della mappa Tirana non disponibili');
 const root=new T.Group();root.name='Tirana';scene.add(root);
 let atlasMap=atlas(T,options.quality);
 const material=surface(T,atlasMap);
 const decor=host.UTTiranaDecor||{},spatialIndex=spatial(),nav=navigation(spatialIndex);
 const {free,canSpawnAt,move,pushOut,gap,probe,rayDistance,wavePath,cameraCast,clearLine}=spatialIndex;
 const tiles=new Map(),residents=new Set(),pending=[],falling=[],broken=new Set(),wear=new Map();
 const buildings=[],segments=[],bikeSites=[],spawns=[],akAmmoSpawns=[],props=[],propIndex=new Map();
 const marks=decalSet(T,root);
 const areaColors={park:'#7d9560',forest:'#5d7954',pitch:'#6c9860',plaza:'#cbbfb0',water:'#487380'};
 let quality=options.quality in VIEW?options.quality:'medium',revision=0,disposed=false;
 let countGone=0,streamX=Infinity,streamZ=Infinity,lastSiteX=Infinity,lastSiteZ=Infinity,player=null;
 function setSky(){
  const view=VIEW[quality];
  scene.fog=new T.Fog(0xe8c5ac,view*.24,view);
 }
 function tileAt(x,z,create){
  const ix=Math.floor(x/TILE),iz=Math.floor(z/TILE),id=frameKey(ix,iz);
  let tile=tiles.get(id);
  if(!tile&&create){
   tile={id,x:(ix+.5)*TILE,z:(iz+.5)*TILE,pad:HALF,buildings:[],segments:[],props:[],group:null};
   tiles.set(id,tile);
  }
  return tile;
 }
 for(let i=0;i<map.buildings.length;i++){
  const [height,color,landmark,points]=map.buildings[i],b=polygon(points);if(!b)continue;
  const rand=rng(i+1661),floors=b.area<37?1:b.area<100?2+Math.floor(rand()*2):2+Math.floor(rand()*5);
  b.h=clamp(height||floors*3.13,2.4,285);
  b.color=typeof color==='string'&&/^#[a-fA-F0-9]{6}$/.test(color)?color:
    b.h>26?'#bbc7ce':plaster[Math.floor(rand()*plaster.length)];
  b.style=[0,1,3,7,0,1,3,4,0,5][Math.floor(rand()*10)];b.id=i+1;
  b.landmark=landmark;b.hp=1+Math.min(3.2,b.h*.046+Math.sqrt(b.area)*.023);
  b.tile=tileAt(b.x,b.z,true);b.tile.buildings.push(b);buildings.push(b);
  b.tile.pad=Math.max(b.tile.pad,Math.hypot(b.x-b.tile.x,b.z-b.tile.z)+.5*Math.hypot(b.maxX-b.minX,b.maxZ-b.minZ));
  spatialIndex.add(b);
 }
 for(let r=0;r<map.roads.length;r++){
  const [width,name,line]=map.roads[r];if(!line)continue;
  for(let i=2;i<line.length;i+=2){
   const a=line[i-2],b=line[i-1],dx=line[i]-a,dz=line[i+1]-b,L=Math.hypot(dx,dz);
   if(!(L>.1))continue;
   const n=Math.max(1,Math.ceil(L/30));
   for(let k=0;k<n;k++){
    const x1=a+dx*k/n,z1=b+dz*k/n,x2=a+dx*(k+1)/n,z2=b+dz*(k+1)/n;
    const x=(x1+x2)*.5,z=(z1+z2)*.5;
    const s={id:segments.length+1,x,z,x1,z1,x2,z2,width:clamp(width||6,1.3,36),name:name||'',length:L/n,
     yaw:Math.atan2(dx,dz),road:r};
    tileAt(x,z,true).segments.push(s);segments.push(s);
   }
  }
 }
 const allTiles=[...tiles.values()];
 function nearRoads(x,z,r,visit){
  const ix0=Math.floor((x-r-16)/TILE),iz0=Math.floor((z-r-16)/TILE);
  const ix1=Math.floor((x+r+16)/TILE),iz1=Math.floor((z+r+16)/TILE);
  for(let i=ix0;i<=ix1;i++)for(let j=iz0;j<=iz1;j++){
   const t=tiles.get(frameKey(i,j));if(!t)continue;
   for(const s of t.segments)if(visit(s))return true;
  }
  return false;
 }
 function nearestStreet(x,z,named=true){
  const result={x,z,d2:Infinity,name:'Tirana',yaw:0},q={};
  nearRoads(x,z,115,s=>{
   if(named&&!s.name||!named&&s.width<3)return;
   const d=sqSegment(x,z,s.x1,s.z1,s.x2,s.z2,q);
   if(d<result.d2&&(named||free(q.x,q.z,2,true)))Object.assign(result,{d2:d,x:q.x,z:q.z,yaw:s.yaw,name:s.name});
  });
  return result;
 }
 // Only accessible street-facing ground floors and central plaza edges
 // should advertise businesses. Cache the classification on first sight.
 function isFrontage(b,j,x,z,nx,nz){
  if(x*x+z*z<50*50)return true;
  const sides=b.retailSides??=new Int8Array(b.points.length>>1),index=j>>1;
  if(!sides[index]){
   const point={};
   const frontage=nearRoads(x,z,24,s=>{
    if(s.width<2.8)return false;
    const gap=sqSegment(x,z,s.x1,s.z1,s.x2,s.z2,point);
    return gap<sq(s.width*.5+10.5)&&(point.x-x)*nx+(point.z-z)*nz>.5;
   });
   sides[index]=frontage?1:-1;
  }
  return sides[index]>0;
 }
 const streetName=p=>forecourt&&sq(p.x)+sq(p.z)<56*56?'Kuvendi i Shqipërisë':nearestStreet(p.x,p.z).name;
 function junction(s,x,z,r=1){
  return nearRoads(x,z,19+r,t=>t.road!==s.road&&sqSegment(x,z,t.x1,t.z1,t.x2,t.z2)<sq(t.width*.5+r));
 }
 function safeStart(){
  if(buildings.some(b=>b.landmark==='kuvendi')&&free(45,20,4.7,true)){
   return {x:45,y:0,z:20,yaw:Math.atan2(-45,-20)};
  }
  const s=nearestStreet(0,0,false);
  if(s.d2<Infinity)return {x:s.x,z:s.z,y:0,yaw:s.yaw};
  for(let r=0;r<200;r+=1.2)for(let i=0;i<44;i++){
   const angle=i*Math.PI/22,x=r*Math.sin(angle),z=r*Math.cos(angle);
   if(free(x,z,1.6,true))return {x,y:0,z,yaw:angle+Math.PI};
  }
  throw Error('Tirana, ingresso non valido');
 }
 const spawn=safeStart();
 // A paved arrival forecourt with clear space for the first bicycle.
 const forecourt=spawn.x===45&&spawn.z===20;
 const groundBatch=batch(T,material);
 // Keep the paving texture in short local spans rather than interpolating
 // kilometre-wide triangles near the lens. One shared draw follows the tiles.
 for(let x=-5*TILE;x<5*TILE;x+=TILE)for(let z=-5*TILE;z<5*TILE;z+=TILE){
  groundBatch.face([x,-.013,z],[x,-.013,z+TILE],[x+TILE,-.013,z+TILE],[x+TILE,-.013,z],'#afa799',10,TILE/4,TILE/4);
 }
 const paving=groundBatch.finish(root);
 const layer=batch(T,material);
 for(const [type,points] of map.areas||[]){
  const p=polygon(points);
  if(p&&areaColors[type])layer.pavement(p,type==='water'?.002:0,areaColors[type],type==='water'?14:type==='plaza'?10:13);
 }
 if(forecourt){
  layer.strip(16.2,7.2,48.6,21.6,21.6,.004,'#b9aa93',11,0);
  layer.strip(16.2,7.2,48.6,21.6,9.3,.0055,'#cfc2af',10,0);
  for(const side of [-1,1])for(const offset of [4.6,5.04,9.9]){
   const x=-offset*.406*side,z=offset*.914*side;
   layer.strip(16.2+x,7.2+z,48.6+x,21.6+z,.19,.007,'#776457',11,0);
  }
 }
 layer.finish(root);
 // Render the tallest silhouettes beyond the local tile budget. The
 // geometry is a light shell built from the same footprint and heights,
 // faded as it approaches the fully modelled version and on demolition.
 const skyline=[];
 for(const b of buildings){
  if(b.h<44)continue;
  const far=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,
    transparent:true,depthWrite:false,fog:false,toneMapped:false});
  if(b.landmark&&decor.addSkyline){
   const mesh=decor.addSkyline(T,b,far);
   if(mesh){root.add(mesh);skyline.push({b,mesh});continue}
  }
  const shell=batch(T,far),p=b.points;
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
   const x=p[j],z=p[j+1],u=p[i],v=p[i+1];
   const offset=.78+.18*(u-x)/(Math.hypot(u-x,v-z)||1);
   shell.face([x,0,z],[u,0,v],[u,b.h,v],[x,b.h,z],'#8293a5',15,1,1,offset);
   if(b.landmark&&Math.hypot(x-u,z-v)>3){
    for(let y=18;y<b.h-1;y+=5)shell.face([x,y,z],[u,y,v],[u,y+.65,v],[x,y+.65,z],'#e8c5ac');
   }
  }
  skyline.push({b,mesh:shell.finish(root)});
 }
 const ridges=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,fog:false,toneMapped:false});
 const hills=batch(T,ridges);
 for(let band=0;band<2;band++){
  const radius=band===0?810:766;
  const high=a=>(band===0?90:48)+(54+46*Math.sin(a))*(1+.25*Math.sin(a*7)+.13*Math.sin(a*20)+.1*Math.sin(a*63)+.052*Math.sin(a*111));
  for(let i=0;i<320;i++){
   const a=i/320*2*Math.PI,b=(i+1)/320*2*Math.PI;
   const x=radius*Math.sin(a),z=radius*Math.cos(a),u=radius*Math.sin(b),v=radius*Math.cos(b);
   hills.face([x,-130,z],[u,-130,v],[u,high(b),v],[x,high(a),z],band===0?'#d2bcae':'#c6b5b0');
  }
 }
 const ridge=hills.finish(root);
 function horizon(x,z){
  const near=VIEW[quality];
  ridge.position.set(x,0,z);
  for(const {b,mesh} of skyline){
   const d=Math.hypot(x-b.x,z-b.z);
   mesh.visible=!b.destroyed&&!b.falling&&d>near*.84&&d<735;
   if(mesh.visible)mesh.material.opacity=.67*clamp((d-near*.84)/(near*.39),0,1)*clamp((735-d)/550,0,1);
  }
 }
 const perimeter=new T.Mesh(new T.RingGeometry(RADIUS-1,RADIUS,720),new T.MeshBasicMaterial({side:T.DoubleSide,color:0xe9aa56}));
 perimeter.rotation.x=-Math.PI*.5;perimeter.position.y=.024;root.add(perimeter);
 const halo=new T.Mesh(new T.CylinderGeometry(RADIUS,RADIUS,1.3,720,1,true),new T.MeshBasicMaterial({side:T.DoubleSide,color:0xff9a5d,transparent:true,opacity:.37,depthWrite:false}));
 halo.position.y=.65;root.add(halo);


 function nearestFree(x,z,r=.34){
  if(free(x,z,r))return floorPoint(x,z);
  for(let n=1;n<80;n++)for(let i=0;i<24;i++){
   const a=i*Math.PI/12,u=x+.68*n*Math.sin(a),v=z+.68*n*Math.cos(a);
   if(free(u,v,r))return floorPoint(u,v);
  }
  return floorPoint(spawn.x,spawn.z);
 }
 function solidFor(tile,segment){
  let seq=0;
  return function(x,z,radius,h,object,materialType='metal'){
   const label=object.userData?.tiranaId||object.name||String(seq++);
   const id=segment.id+'_'+label;
   if(broken.has(id)){object.visible=false;return null}
   const b={x,z,minX:x-radius,maxX:x+radius,minZ:z-radius,maxZ:z+radius,id,radius,h,
    hp:wear.get(id)??(materialType==='metal'&&radius>.65?1.12:.45),materialType,prop:true,object,tile};
   const length=object.userData?.solidLength;
   if(length>0){
    const yaw=object.rotation.y,c=Math.cos(yaw),s=Math.sin(yaw);
    const p=[];
    for(const [across,along] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
     p.push(x+across*radius*c+along*length*.5*s,z-across*radius*s+along*length*.5*c);
    }
    const shape=polygon(p);if(shape)Object.assign(b,shape);
   }
   b.bounds={x1:b.minX,x2:b.maxX,y1:0,y2:h,z1:b.minZ,z2:b.maxZ};
   tile.props.push(b);props.push(b);propIndex.set(id,b);spatialIndex.add(b);
   return b;
  };
 }
 // Keep the exact rotated stone tops for the wheel-contact sampler. Their
 // lifetime follows the tile, including when a quality change rebuilds it.
 const debrisTiles=new Set();
 function nearGround(x,z,r,visit){
  if(!(r>=0)||typeof visit!=='function')return;
  for(const tile of debrisTiles){
   if(sq(x-tile.x)+sq(z-tile.z)>sq(tile.pad+2+r))continue;
   const a=tile.rubble;
   for(let i=0;i<a.length;i+=6){
    const dx=x-a[i],dz=z-a[i+1],w=a[i+2],d=a[i+3],az=a[i+4];
    if(dx*dx+dz*dz>sq(r+(w+d)*.5))continue;
    const c=Math.cos(az),s=Math.sin(az);
    if(sq(Math.max(0,Math.abs(c*dx-s*dz)-w*.5))+sq(Math.max(0,Math.abs(s*dx+c*dz)-d*.5))<=r*r)
     visit(a[i],a[i+1],w,d,az,a[i+5]);
   }
  }
 }
 function rubble(builder,b){
  const stones=b.tile.rubble??=[];debrisTiles.add(b.tile);
  const rand=rng(b.id*83+11),n=quality==='minimal'?10:quality==='low'?18:42;
  const w=Math.min(1.7,.3+Math.sqrt(b.area)*.035);
  for(let i=0;i<n;i++){
   const x=b.minX+(b.maxX-b.minX)*rand(),z=b.minZ+(b.maxZ-b.minZ)*rand();
   if(!inside(x,z,b,.5))continue;
   const size=(.18+rand()*.82)*w;
   const height=.05+rand()*.19,depth=size*(.38+.28*rand()),heading=rand()*Math.PI;
   stones.push(x,z,size,depth,heading,height);
   builder.stone(x,0,z,size,height,depth,
    i%4===0?'#807974':i%4===1?'#a99a8a':i%4===2?b.color:'#875341',heading);
  }
 }
 // A single translucent batch per nearby district. Fade from the wall
 // footprint towards the trailing edge of the afternoon shadow. The same
 // cut-out mechanism handles collapsed facades and individual street props.
 const ink=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,
  depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 ink.userData.tiranaShared=true;
 function cityShadows(tile){
  if(quality==='minimal'||quality==='low')return;
  const xyz=[],color=[],idx=[];
  const point=(x,z,a)=>{xyz.push(x,.022,z);color.push(.036,.039,.049,a)};
  for(const b of [...tile.buildings,...tile.props]){
   if(b.destroyed||b.falling)continue;
   b.shadowAt=idx.length;
   const d=Math.min(11,b.h*.675),e=d*.66;
   if(b.prop){
    const c=b.object.rotation.y,sn=Math.sin(c),cs=Math.cos(c);
    const rx=b.radius*1.35,rz=b.object.userData.solidLength*.58||rx;
    const i=xyz.length/3;
    point(b.x+.17,b.z+.13,.53);
    for(let k=0;k<8;k++){
     const x=rx*Math.sin(k*Math.PI/4),z=rz*Math.cos(k*Math.PI/4);
     point(b.x+cs*x+sn*z+.17,b.z+cs*z-sn*x+.13,.015);
     idx.push(i,i+1+k,i+1+(k+1)%8);
    }
    if(b.materialType==='wood'&&b.h>2){
     const n=xyz.length/3;
     point(b.x+d,b.z+e,.32);
     for(let k=0;k<10;k++){
      point(b.x+d+2.6*Math.sin(k*.2*Math.PI),b.z+e+1.9*Math.cos(k*.2*Math.PI),.0);
      idx.push(n,n+k+1,n+1+(k+1)%10);
     }
    }
   }else{
    const p=b.points;
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
     const x=p[j],z=p[j+1],u=p[i],v=p[i+1];
     if((v-z)*d-(u-x)*e<=0)continue;
     const n=xyz.length/3;
     point(x,z,.44);point(u,v,.44);point(u+d,v+e,.04);point(x+d,z+e,.04);
     idx.push(n,n+1,n+2,n+2,n+3,n);
    }
   }
   b.shadowEnd=idx.length;
  }
  if(idx.length){
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(color,4));
   geo.setIndex(idx);geo.computeBoundingSphere();
   tile.ink=new T.Mesh(geo,ink);tile.group.add(tile.ink);
  }
 }
 function removeShadow(b){
  if(b.tile.ink&&b.shadowAt<b.shadowEnd){
   const idx=b.tile.ink.geometry.index;
   idx.array.fill(0,b.shadowAt,b.shadowEnd);idx.needsUpdate=true;
  }
 }
 const dust=[];
 let smoke=null;
 function dustTexture(){
  if(smoke||!host.document?.createElement)return smoke;
  const canvas=host.document.createElement('canvas');canvas.width=canvas.height=96;
  const g=canvas.getContext('2d');if(!g?.createRadialGradient)return null;
  const rand=rng(5986);
  for(let i=0;i<60;i++){
   const a=rand()*Math.PI*2,r=rand()*27,x=48+Math.cos(a)*r,y=48+Math.sin(a)*r;
   const grad=g.createRadialGradient(x,y,0,x,y,9+rand()*12);
   grad.addColorStop(0,'rgba(255,255,255,.66)');grad.addColorStop(1,'rgba(255,255,255,0)');
   g.fillStyle=grad;g.fillRect(0,0,96,96);
  }
  smoke=new T.CanvasTexture(canvas);smoke.userData.tiranaShared=true;return smoke;
 }
 function plume(f){
  const max=quality==='minimal'?1:4;
  if(dust.length>=max)return;
  const {p,b}=f,random=rng(5676+b.id),lite=quality==='minimal'||quality==='low',n=lite?10:28;
  const group=new T.Group();root.add(group);
  const fragments=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial(),n);
  fragments.frustumCulled=false;group.add(fragments);
  const initial=[],center={x:p.x,z:p.z};
  for(let i=0;i<n;i++){
   const a=Math.PI*2*random(),speed=random()*3+.65;
   initial.push({x:Math.cos(a)*speed,z:Math.sin(a)*speed,y:random()*3.75+1.4,w:.15+random()*.29,h:.08+random()*.11});
   fragments.setColorAt(i,new T.Color(i%3===0?b.color:i%3===1?'#8f8275':'#b3ada3'));
  }
  const sprites=[],tex=dustTexture();
  if(tex)for(let i=0;i<(lite?3:8);i++){
   const sprite=new T.Sprite(new T.SpriteMaterial({map:tex,color:i%2?'#b4a58c':'#d7c6a9',transparent:true,opacity:.35,depthWrite:false}));
   sprite.material.rotation=random()*Math.PI*2;
   sprites.push(sprite);group.add(sprite);
  }
  dust.push({group,fragments,initial,center,sprites,time:0});
 }
 const grain=new T.Object3D();
 function drift(dt){
  for(let i=dust.length-1;i>=0;i--){
   const f=dust[i],t=f.time+=dt;
   if(t>2){release(f.group);dust.splice(i,1);continue}
   for(let j=0;j<f.initial.length;j++){
    const p=f.initial[j],tt=Math.min(t,p.y/5.5+.13);
    const bounce=Math.max(.0,tt*p.y-5.5*tt*tt);
    grain.position.set(f.center.x+p.x*tt,.08+bounce,f.center.z+p.z*tt);
    grain.rotation.set(tt*4,j+tt*2.7,tt*5.2);
    grain.scale.set(p.w,p.h,p.w*.53).multiplyScalar(Math.min(1,2-t));
    grain.updateMatrix();f.fragments.setMatrixAt(j,grain.matrix);
   }
   f.fragments.instanceMatrix.needsUpdate=true;
   for(let j=0;j<f.sprites.length;j++){
    const p=f.initial[j],sprite=f.sprites[j];
    sprite.position.set(f.center.x+p.x*(.34+t),.56+.42*p.y*t,f.center.z+p.z*(.34+t));
    sprite.scale.setScalar(1.7+t*3.55+p.w);sprite.material.opacity=.58*clamp((2-t)*.76,0,1);
   }
  }
 }
 function renderTile(tile){
  if(tile.group)return;
  const group=tile.group=new T.Group();root.add(group);group.name='Tirana · '+tile.id;
  const builder=batch(T,material);
  for(const s of tile.segments){
   const {x1,z1,x2,z2,width}=s;
   const walkway=width<3.1;
   builder.strip(x1,z1,x2,z2,width+3.3,.008,'#ccc4ba',10,.44*width);
   builder.strip(x1,z1,x2,z2,width,.012,walkway?'#aaa59e':'#65676b',walkway?10:13,.30*width);
   decor.addStreet?.({THREE:T,group,segment:s,quality,solid:solidFor(tile,s),
    isFree:(x,z,r=.3)=>free(x,z,r,true)&&sq(x-spawn.x)+sq(z-spawn.z)>sq(r+2.55),
    nearJunction:(x,z,r=1)=>junction(s,x,z,r)});
  }
  if(forecourt&&tile===tileAt(spawn.x,spawn.z)){
   for(let j=0;j<4;j++)for(const side of [-1,1]){
    const L=26.2+j*6.2,s={id:90015+3*j+side,width:5.7,length:8.1,yaw:spawn.yaw,
     x:.914*L-.406*side*9.15,z:.406*L+.914*side*9.15};
    decor.addStreet?.({THREE:T,group,segment:s,quality,solid:solidFor(tile,s),
     isFree:(x,z,r=.3)=>free(x,z,r,true)&&Math.hypot(x-spawn.x,z-spawn.z)>3,nearJunction:()=>false});
   }
  }
  decor.finishStreetTile?.(group);
  for(const b of tile.buildings){
   b.custom=null;b.first=b.end=builder.offset();
   if(b.destroyed){rubble(builder,b);continue}
   if(b.falling)continue;
   if(b.landmark&&decor.addBuilding){
    const custom=new T.Group();
    if(decor.addBuilding({THREE:T,group:custom,building:b,quality})){
     group.add(custom);b.custom=custom;continue;
    }else release(custom);
   }
   facade(builder,b,quality,null,free,isFrontage);b.end=builder.offset();
  }
  tile.batch=builder.finish(group);cityShadows(tile);residents.add(tile);nav.invalidate();
 }
 function removeTile(tile){
  if(!tile.group)return;
  if(debrisTiles.delete(tile))tile.rubble=null;
  for(const b of tile.props){
   spatialIndex.add(b,true);propIndex.delete(b.id);
   const i=props.indexOf(b);if(i!==-1){props[i]=props[props.length-1];props.pop()}
   marks.forget(b);b.object=null;
  }
  for(const b of tile.buildings)b.custom=null;
  tile.props.length=0;
  decor.releaseStreetTile?.(tile.group);
  release(tile.group);tile.group=null;tile.batch=null;tile.ink=null;residents.delete(tile);nav.invalidate();
 }
 function stream(p,full=false){
  if(full||sq(p.x-streamX)+sq(p.z-streamZ)>36){
   streamX=p.x;streamZ=p.z;horizon(p.x,p.z);
   paving.position.set(Math.round(p.x/TILE)*TILE,0,Math.round(p.z/TILE)*TILE);
   const range=VIEW[quality];pending.length=0;
   for(const tile of allTiles){
    const distance=Math.hypot(tile.x-p.x,tile.z-p.z)-tile.pad;
    if(tile.group){
     if(distance>range+27)removeTile(tile);
    }else if(distance<=range+10){
     tile.distance=distance;pending.push(tile);
    }
   }
   pending.sort((a,b)=>b.distance-a.distance);
  }
  // Props within any reachable encounter radius have to be live before the
  // next route query. More distant street furniture rolls in over time.
  let added=0;
  while(pending.length){
   const t=pending[pending.length-1];
   if(!full&&added&&t.distance>51)break;
   pending.pop();renderTile(t);added++;
  }
 }
 function sites(p,reset=false){
  if(!reset&&sq(p.x-lastSiteX)+sq(p.z-lastSiteZ)<64)return;
  lastSiteX=p.x;lastSiteZ=p.z;
  spawns.length=akAmmoSpawns.length=bikeSites.length=0;
  if(sq(p.x-spawn.x)+sq(p.z-spawn.z)<72*72){
   const x=spawn.x+1.17*Math.sin(spawn.yaw)-.94*Math.cos(spawn.yaw),z=spawn.z+1.17*Math.cos(spawn.yaw)+.94*Math.sin(spawn.yaw);
   const b=nearestFree(x,z,.85);bikeSites.push({...b,id:0,yaw:spawn.yaw+Math.PI*.35});
  }
  nearRoads(p.x,p.z,70,s=>{
   const d=sq(p.x-s.x)+sq(p.z-s.z);
   if(d<sq(68)&&s.width>=3&&s.length>4&&s.id%4===1){
    const side=s.id%3===0?1:-1;
    const x=s.x+Math.cos(s.yaw)*s.width*.31*side,z=s.z-Math.sin(s.yaw)*s.width*.31*side;
    if(sq(x-spawn.x)+sq(z-spawn.z)>64&&free(x,z,1.05)&&!junction(s,x,z,.4))bikeSites.push({x,y:0,z,yaw:s.yaw,id:s.id});
   }
   if(d>sq(6)&&d<sq(31)&&free(s.x,s.z,.5))spawns.push(floorPoint(s.x,s.z));
  });
  for(let i=0;i<72&&spawns.length<32;i++){
   const a=i*2.39996323,r=6.3+(i%9)*2.65,x=p.x+r*Math.sin(a),z=p.z+r*Math.cos(a);
   if(free(x,z,.46))spawns.push(floorPoint(x,z));
  }
  for(let i=0;i<spawns.length&&akAmmoSpawns.length<9;i+=3)akAmmoSpawns.push(spawns[i]);
  bikeSites.sort((a,b)=>sq(a.x-p.x)+sq(a.z-p.z)-sq(b.x-p.x)-sq(b.z-p.z));
 }
 const blank=()=>({cells:[],propBreaks:[],floorBroken:[],count:0,walls:0,doors:0});
 function releaseProp(id){
  const b=propIndex.get(id);if(!b||b.destroyed)return null;
  b.destroyed=true;wear.delete(id);broken.add(id);
  b.object.visible=false;removeShadow(b);revision++;nav.invalidate();marks.forget(b);
  const event={center:{x:b.x,y:Math.min(b.h*.42,1.2),z:b.z},materialType:b.materialType,count:b.radius>.65?30:14,kind:'street'};
  options.onPropBreak?.(event);return event;
 }
 function cue(f,phase,energy){
  options.onCollapse?.({phase,energy,x:f.p.x,y:phase==='impact'?.15:Math.min(f.b.h*.5,4),z:f.p.z,material:'masonry'});
 }
 // Pull the original wall courses out of their batch, with identical UVs.
 // Lower courses tilt first; the floors above follow with their own inertia.
 function detach(b,p){
  if(b.falling||b.destroyed)return;
  const tile=b.tile;if(!tile.group)renderTile(tile);
  const span=b.end-b.first;
  if(tile.batch&&span>0){
   const idx=tile.batch.geometry.index;
   idx.array.fill(0,b.first,b.end);idx.needsUpdate=true;
  }
  const n=b.custom?1:Math.min(Math.max(1,Math.round(b.h/3.28)),quality==='minimal'||quality==='low'?3:6);
  const chunks=Array.from({length:n},()=>batch(T,material));
  if(!b.custom)facade(null,b,quality,chunks,free,isFrontage);
  const dx=p.x-b.x,dz=p.z-b.z,dist=Math.hypot(dx,dz)||1;
  const axis=new T.Vector3(dz/dist,0,-dx/dist);if(axis.lengthSq()<.001)axis.set(0,0,1);else axis.normalize();
  const segments=[];
  for(let i=0;i<n;i++){
   const pivot=new T.Group();root.add(pivot);
   const object=b.custom||chunks[i].finish(pivot);
   if(!object){release(pivot);continue}
   pivot.position.set(b.x,0,b.z);object.position.x-=b.x;object.position.z-=b.z;
   if(b.custom)pivot.add(object);
   segments.push(pivot);
  }
  b.custom=null;b.falling=true;removeShadow(b);marks.forget(b);
  const f={b,p,axis,segments,t:0,hit:false,split:false,duration:Math.sqrt(2*b.h/17)+.26,
   tilt:Math.min(.9,.15+12/b.h),spread:Math.min(3,Math.sqrt(b.area)*.16)};
  falling.push(f);cue(f,'detach',.8);
 }
 function land(f){
  const b=f.b;if(!f.hit)cue(f,'impact',1);
  b.destroyed=true;b.falling=false;countGone++;revision++;
  for(const part of f.segments)release(part);
  nav.invalidate();marks.forget(b);
  if(b.tile.group){const pieces=batch(T,material);rubble(pieces,b);pieces.finish(b.tile.group)}
 }
 function tickFall(dt){
  for(let i=falling.length-1;i>=0;i--){
   const f=falling[i],b=f.b;
   f.t+=dt;const fraction=f.t/f.duration,n=f.segments.length;
   if(fraction>.16&&!f.split){f.split=true;cue(f,'fracture',.92)}
   if(fraction>.78&&!f.hit){f.hit=true;cue(f,'impact',1);plume(f)}
   for(let j=0;j<n;j++){
    const t=clamp((fraction-.12*j/n)/.88,0,1),p=f.segments[j],g=t*t;
    const breakAway=Math.max(0,t-.28)*1.3*(j%2?1:-1);
    p.quaternion.setFromAxisAngle(f.axis,f.tilt*g*(1.15-.33*j/n));
    p.rotateY(breakAway*.086);
    p.position.set(b.x+f.axis.x*breakAway*f.spread,-(b.h+.82+f.tilt*Math.sqrt(b.area))*g,b.z+f.axis.z*breakAway*f.spread);
   }
   if(fraction>=1){land(f);falling.splice(i,1)}
  }
 }
 function harm(b,p,power,out){
  if(!b||b.destroyed||b.falling||!b.h)return;
  b.hp-=power;
  if(b.prop){
   if(b.hp<=0){const e=releaseProp(b.id);if(e)out.propBreaks.push(e)}
   else wear.set(b.id,b.hp);
  }else if(b.hp<=0)detach(b,p);
  const color=new T.Color(b.color||'#837a6b'),n=b.falling?24:Math.min(10,Math.ceil(power*7));
  out.color=color;out.count+=n;out.walls+=+!b.prop;
  const rand=rng(b.id+revision+out.count);
  for(let i=0;i<n&&out.cells.length<56;i++)out.cells.push({
   x:p.x+(rand()-.5)*.8,y:Math.max(.05,p.y+(rand()-.5)*.88),z:p.z+(rand()-.5)*.8,size:.08+.17*rand(),color,floor:0
  });
 }
 function shoot(hit,weapon,dist,power=1){
  const out=blank();if(!hit)return out;
  const {point:p,normal:n,solid:b}=hit;
  const amount=({launcher:1.75,melee:.93,barrett:.87,shotgun:.51,python:.43,m249:.29,ak:.24,scar:.28})[weapon]||.19;
  harm(b,p,amount*power,out);
  if(!b?.falling&&!b?.destroyed)marks.stamp(p,n,.13,.15,'#2d2521',b);
  return out;
 }
 function blast(c,power=1){
  const out=blank(),r=Math.max(1.15,3.8*power);
  spatialIndex.each(c.x-r,c.z-r,c.x+r,c.z+r,b=>{
   if(c.y<=b.h+r&&inside(c.x,c.z,b,r))harm(b,c,1.68*power,out);
  });
  return out;
 }
 function structuralStrike(origin,d,range,power=1){
  const hit=probe(origin,d,range),out=shoot(hit,'melee',range,power);
  if(hit)out.point=hit.point;return out;
 }
 function setQuality(profile){
  if(!VIEW[profile]||profile===quality||disposed)return;
  if(atlasMap&&(quality==='minimal')!==(profile==='minimal')){
   const next=atlas(T,profile);
   if(next){material.map=next;atlasMap.dispose();atlasMap=next}
  }
  quality=profile;setSky();
  for(const t of residents)removeTile(t);
  stream(player||spawn,true);sites(player||spawn,true);
 }
 function update(dt,actors){
  if(disposed)return;
  player=actors?.[0]||player||spawn;
  tickFall(dt);drift(dt);stream(player);sites(player);
 }
 function dispose(){
  if(disposed)return;disposed=true;
  for(const t of residents)removeTile(t);
  spatialIndex.dispose();release(root);ink.dispose();smoke?.dispose();atlasMap?.dispose();material.dispose();decor.dispose?.();
  tiles.clear();allTiles.length=0;segments.length=0;buildings.length=0;
  falling.length=0;dust.length=0;pending.length=0;broken.clear();wear.clear();
 }
 function stats(){
  return {buildings:buildings.length,segments:segments.length,visibleTiles:residents.size,queued:pending.length,
   activeProps:props.length,quality,view:VIEW[quality],falling:falling.length,destroyed:countGone,brokenProps:broken.size};
 }
 setSky();stream(spawn,true);sites(spawn,true);
 return {kind:'tirana',spawn,bikeSites,spawns,akAmmoSpawns,foodSites:[spawns],rooms:[],stairs:[],doors:[],landmarks:[],lightSites:[],
  storeys:1,storeyHeight:3.6,R_PLAYER:.28,activeStage:0,sectorGate:{open:true},sectorAt:()=>'A',
  exit:{...spawn},radius:RADIUS,room:streetName,streetName,nearestFree,update,dispose,setSky,setQuality,
  setLowQuality:(low,profile)=>setQuality(profile||(low?'low':'medium')),setGlow:noop,prepareRoutes:noop,
  route:nav.route,move,pushOut,canSpawnAt,nearGround,canPlant:(x,y,z,r)=>free(x,z,r,false,y),support:zero,footHeight:zero,projectGround:p=>floorPoint(p.x,p.z),
  recoverLanding:noop,hasCeiling:()=>false,isHoleAt:()=>false,floorIndexAt:zero,clearLine,rayDistance,wavePath,cameraCast,
  probe,shoot,blast,structuralStrike,breakProp:releaseProp,_props:props,
  bloodFloor:zero,bloodPoolRadius:(x,y,z,r)=>r,bloodDistance:rayDistance,bloodProbe:probe,
  bloodMark:marks.bloodMark,bloodStain:marks.bloodStain,bloodStreak:marks.bloodStreak,scorch:marks.scorch,
  get destructionActive(){return !!(revision||falling.length)},get topologyRevision(){return revision},floorRevision:0,
  destructionStats:stats,stats};
}
host.UTTirana={create};
})(typeof window==='undefined'?globalThis:window);
