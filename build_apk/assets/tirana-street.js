/* Ultimo Turno · original street models in metres. Lofts keep car silhouettes
   and wheel arches continuous. Static street props share a single indexed
   draw per streaming tile, with individually removable index ranges. */
(function(host){
 'use strict';
 const PI=Math.PI,TAU=PI*2,sides=[-1,1],ink=0x17212b,steel=0x637581;
 const palette=[0xe9e5d7,0x537a84,0x355579,0x973b39,0x434d5b,0xb6b8b3,0xecc140,0x708978];
 const decor=host.UTTiranaDecor=host.UTTiranaDecor||{};
 const tiles=new WeakMap(),models=new Map(),painted=new Map();
 let matte;
 // Shared cutouts for a dense spray and a finer branch, a local taxi
 // stop sign, and a white quarter reserved for untextured street models.
 // Branches are grown on the canvas just once per level, never per tile.
 function atlas(T){
  if(!host.document?.createElement)return null;
  const c=host.document.createElement('canvas');c.width=c.height=512;
  const g=c.getContext?.('2d');if(!g?.ellipse||!g.quadraticCurveTo)return null;
  let state=405072;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  g.fillStyle='white';g.fillRect(256,256,256,256);
  g.fillStyle='#252830';g.fillRect(0,256,256,256);
  g.fillStyle='#f9c543';g.fillRect(7,263,242,242);
  g.fillStyle='#292622';g.textAlign='center';g.font='900 79px sans-serif';g.fillText('TAXI',128,398,216);
  for(let i=0;i<11;i++)for(const y of [286,430])g.fillRect(18+i*20,y+(i%2)*19,20,19);
  const leafTones=Array.from({length:28},(_,i)=>{
   const k=108+i*5;return 'rgb('+(k+4)+','+(k+10)+','+(k-12)+')';
  });
  for(let dense=0;dense<=1;dense++){
   g.save();g.translate(dense?0:256,0);
   g.beginPath();g.rect(3,3,250,250);g.clip();
   g.lineCap='round';
   const twigs=[];
   for(let j=0;j<(dense?29:19);j++){
    const u=j/(dense?28:18),a=(u-.5)*2.65;
    const x=127+Math.sin(a)*(67+rand()*36),y=141-Math.cos(a)*(76+rand()*41)+rand()*17;
    const v=118+rand()*21,m=200+35*rand(),cx=116+rand()*24,cy=y+(m-y)*.34;
    g.strokeStyle='#7c6347';g.lineWidth=.85+rand()*1.28;
    g.beginPath();g.moveTo(128,244);g.quadraticCurveTo(v,m,cx*.5+64,m*.5+y*.5);
    g.quadraticCurveTo(cx,cy,x,y);g.stroke();
    twigs.push({x,y,cx,cy});
   }
   // Lower shaded leaves first, then clusters and a few bright tips.
   for(let layer=0;layer<3;layer++)for(const p of twigs){
    const u=.27+.35*layer;
    const cx=p.cx+u*(p.x-p.cx),cy=p.cy+u*(p.y-p.cy);
    for(let i=0;i<(dense?14:10);i++){
     const a=rand()*TAU,r=(dense?26:19)*Math.sqrt(rand());
     const x=cx+Math.sin(a)*r,y=cy+Math.cos(a)*r;
     const tint=Math.min(27,Math.floor(10*(1-y/256)+layer*4+10*rand()));
     g.fillStyle=leafTones[tint];
     const h=3+rand()*(dense?4:2.5);
     g.beginPath();g.ellipse(x,y,h*1.52,h*.72,a+rand(),0,TAU);g.fill();
    }
   }
   g.restore();
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  tex.userData.tiranaShared=true;return tex;
 }
 function shade(T){
  if(!matte){
   const map=atlas(T);
   matte=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map,alphaTest:map?.31:0});
   matte.userData.tiranaShared=true;
  }
  return matte;
 }
 function dye(T,c,v=1){return new T.Color(c).multiplyScalar(v)}
 // Coherent indexed rings share normals along a curved part but never blur
 // across a seam in the paint, glass, door or wheel.
 function kit(T){
  const pos=[],rgb=[],idx=[],uv=[],col=new T.Color();
  function add(p,c,scale=1,u=192,v=64){
   col.set(c).multiplyScalar(scale);
   uv.push(u,v);
   rgb.push(col.r,col.g,col.b);pos.push(p[0],p[1],p[2]);
   return pos.length/3-1;
  }
  function face(p,c,v=1){
   const start=pos.length/3;
   for(const a of p)add(a,c,v);
   for(let j=2;j<p.length;j++)idx.push(start,start+j-1,start+j);
  }
  function card(a,b,d,e,c,cell=0){
   const n=pos.length/3,u=cell===1?128:0,v=cell===2?0:128;
   add(a,c,cell===2?1:.72,u+1,v+1);add(b,c,cell===2?1:.78,u+126,v+1);
   add(d,c,cell===2?1:1.28,u+126,v+126);add(e,c,cell===2?1:1.17,u+1,v+126);
   idx.push(n,n+1,n+2,n,n+2,n+3);
  }
  function loft(rows,c,closed=true,caps=false){
   const n=rows[0].length;
   let prev;
   for(const row of rows){
    const base=pos.length/3;
    for(const p of row)add(p,c,p[3]);
    if(prev!=null)for(let j=0;j<n-1+Number(closed);j++){
     const a=prev+j,b=prev+(j+1)%n;
     idx.push(a,b,b+n,a,b+n,a+n);
    }
    prev=base;
   }
   if(caps){face([...rows[0]].reverse(),c,.85);face(rows[rows.length-1],c)}
  }
  function box(x,y,z,w,h,d,c){
   const u=w/2,v=h/2,t=d/2;
   const ends=sides.map(s=>[[x-u,y-v,z+s*t],[x+u,y-v,z+s*t],[x+u,y+v,z+s*t],[x-u,y+v,z+s*t]]);
   face(ends[1],c);face([...ends[0]].reverse(),c,.9);
   for(let j=0;j<4;j++){const k=(j+1)%4;face([ends[0][j],ends[0][k],ends[1][k],ends[1][j]],c,j===2?1.14:j?.9:.45)}
  }
  function post(x,y,z,x1,y1,z1,r,r1,c,n=7,caps=true){
   const a=new T.Vector3(x1-x,y1-y,z1-z).normalize();
   const b=new T.Vector3(...(Math.abs(a.z)<.8?[0,0,1]:[1,0,0])).cross(a).normalize();
   const d=a.clone().cross(b);
   const coords=(x,y,z,r)=>Array.from({length:n},(_,i)=>{
    const u=Math.cos(TAU*i/n)*r,v=Math.sin(TAU*i/n)*r;
    return [x+u*b.x+v*d.x,y+u*b.y+v*d.y,z+u*b.z+v*d.z];
   });
   loft([coords(x,y,z,r),coords(x1,y1,z1,r1)],c,true,caps);
  }
  function blob(x,y,z,rx,ry,rz,c,n=7,h=4,fuzz=0,seed=12){
   const rows=[];
   for(let j=0;j<=h;j++){
    const a=PI*(j/h-.5),r=Math.cos(a),e=Math.sin(a),row=[];
    for(let i=0;i<n;i++){
     seed=Math.imul(seed,1664525)+1013904223>>>0;
     const b=TAU*(i+.33*(j%2))/n,noise=seed/4294967296-.5;
     const jitter=1+fuzz*noise;
     row.push([x+r*rx*jitter*Math.cos(b),y+e*ry+r*fuzz*ry*noise*.6,z-r*rz*jitter*Math.sin(b),.84+.32*e+noise*fuzz]);
    }
    rows.push(row);
   }
   loft(rows,c);
  }
  function finish(){
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
   geo.setAttribute('uv',new T.Uint8BufferAttribute(uv,2,true));
   geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();
   return geo;
  }
  return {face,loft,post,box,blob,card,finish};
 }
 function saloon(T,c,wagon,lite,taxi=false){
  const {face,loft,post,box,blob,finish}=kit(T);
  const mid=0x4c697a,tyre=0x18202a,rim=0x9ca8a9;
  const zHalf=lite?[0,.93,1.065,1.43,1.795,1.94,2.13,2.20]:
    [0,.9,1.037,1.095,1.22,1.43,1.64,1.765,1.823,1.96,2.09,2.17,2.2];
  const sections=[...zHalf.slice(1).reverse().map(v=>-v),...zHalf];
  loft(sections.map(z=>{
   const a=Math.abs(z),nose=Math.max(0,(a-1.48)/.72);
   const flare=Math.max(0,1-Math.abs(1.43-a)*1.8);
   const w=.89+.041*flare-.16*nose**4;
   const high=.96+.025*flare-(z>0?.19:.071)*nose;
   const arch=Math.sqrt(Math.max(0,.399**2-(a-1.43)**2));
   const sill=arch ? .334+arch : .21;
   const ring=[[w-.08,sill,z,.53],[w-.009,sill+.026,z,.73]];
   if(!lite)ring.push([w,Math.max(sill+.04,.615),z,1]);
   ring.push([w-.011,high-.12,z,1.13],[w-.065,high-.021,z,1.29],[w*.67,high,z,1.35]);
   return ring.concat([...ring].reverse().map(([x,y,a,v])=>[-x,y,a,v]));
  }),c,true,true);
  // A low swept windscreen, side-light trim and a higher rear hatch option.
  const rear=wagon?-1.91:-1.59,back=wagon?-1.54:-.95,top=wagon?1.54:1.45;
  box(0,.278,0,1.33,.16,3.82,ink);
  const windowRows=[[rear,.946,.795,.32],[back-.11,top-.097,.682,.94],[back,top-.019,.665,1.25],
   [-.23,top,.66,1.3],[.446,top-.04,.667,1.5],[.55,top-.098,.683,1.33],[1.206,.94,.792,.68]];
  loft(windowRows.map(([z,y,w,v])=>{
   const base=.899;
   return [[.827,base,z,.31],[w,y-.027,z,v],[w*.68,y+.008,z,1.33*v],
    [-w*.68,y+.008,z,1.33*v],[-w,y-.027,z,v],[-.827,base,z,.31]];
  }),mid,true,true);
  const roof=windowRows.slice(1,-1);
  loft(roof.map(([z,y,w])=>[[w+.03,y-.055,z],[w+.025,y+.005,z],[.47,y+.031,z],[-.47,y+.031,z],[-w-.025,y+.005,z],[-w-.03,y-.055,z]]),c,false);
  for(const s of sides){
   // Slim pillars follow the taper of the cabin. Rear pillar is broader.
   for(const [z0,z1,tone,d] of [[rear,back-.08,c,.16],[-.24,-.24,ink,.095],[1.23,.54,c,.08]]){
    const y=top-(z1===-.24?.02:.10);
    face([[s*.84,.937,z0-d/2],[s*.84,.937,z0+d/2],[s*.694,y,z1+d/2],[s*.694,y,z1-d/2]],tone);
   }
   face([[s*.84,.948,rear],[s*.84,.95,1.21],[s*.84,.981,1.18],[s*.84,.978,rear+.025]],rim);
   box(s*.895,.31,0,.026,.057,1.98,ink);
   if(!lite){
    for(const z of [-.868,.035])box(s*.904,.803,z,.033,.039,.174,rim);
    // Door shut lines follow the raised shoulder and inset sill.
    for(const z of [-.951,-.202,.925]){
     const w=s*(.89+.041*Math.max(0,1-Math.abs(1.43-Math.abs(z))*1.8));
     const a=[[w+s*.003,.345,z],[w+s*.011,.615,z],[w+s*.003,.852,z],[w-s*.051,.944,z]];
     loft(a.map(([u,v,f])=>[[u,v,f],[u,v,f+.009]]),dye(T,c,.32),false);
    }
    post(s*.81,.981,.751,s*.98,1.09,.73,.027,.036,ink,5);
    blob(s*1.014,1.089,.744,.13,.062,.088,c,8,4);
    if(wagon)post(s*.53,top+.011,-1.37,s*.53,top+.04,.235,.029,.026,steel,5);
   }
   // Optics wrap from the bumper into the fender.
   face([[s*.324,.597,2.211],[s*.732,.568,2.211],[s*.732,.716,2.211],[s*.357,.713,2.211]],ink);
   face([[s*.336,.618,2.217],[s*.712,.596,2.217],[s*.713,.692,2.217],[s*.378,.694,2.217]],dye(T,0xfff0c1,1.7));
   face([[s*.416,.615,-2.211],[s*.727,.594,-2.211],[s*.725,.782,-2.211],[s*.384,.755,-2.211]],dye(T,0xce3329,1.64));
   if(!lite)box(s*.673,.694,-2.213,.146,.039,.014,0xf2bc74);
   for(const end of sides){
    const z=1.43*end,n=lite?10:16,cy=.35;
    const ring=(x,r,v)=>Array.from({length:n},(_,i)=>{
     const a=TAU*i/n;return [s*x,cy+r*Math.cos(a),z+s*r*Math.sin(a),v];
    });
    loft(lite?[ring(.679,.343,.76),ring(.929,.343,1),ring(.933,.201,.69)]:
      [ring(.669,.263,.58),ring(.693,.347,.89),ring(.899,.347,1),ring(.935,.318,1.2),ring(.946,.238,.86),ring(.936,.21,.61)],tyre,true,true);
    const outer=ring(.953,.213,1.18);
    face(outer,rim);
    if(lite){face(ring(.956,.154,1),steel);face(ring(.958,.069,1),ink)}
    else{
     face(ring(.956,.182,1),0x29323a);
     for(let i=0;i<5;i++){
      const a=i*TAU/5;
      const p=(u,r)=>[s*.961,cy+Math.cos(u)*r,z+Math.sin(u)*r];
      face([p(a-.45,.05),p(a+.45,.05),p(a+.19,.193),p(a-.064,.193)],rim);
     }
     face(ring(.966,.064,1),steel);
    }
   }
  }
  for(const s of sides){
   face([[-.766,.316,2.208*s],[.766,.316,2.208*s],[.654,.397,2.209*s],[-.654,.397,2.209*s]],ink);
   box(0,.474,2.208*s,.492,.113,.024,0xf0f0dd);
   if(!lite){
    box(0,.287,2.204*s,1.373,.036,.027,steel);
    box(0,.234,2.205*s,1.235,.046,.023,ink);
    box(0,.472,2.222*s,.329,.017,.007,steel);
   }
   box(-.221,.474,2.223*s,.041,.107,.008,0x2d61aa);
  }
  face([[-.38,.702,2.212],[.38,.702,2.212],[.266,.581,2.212],[-.266,.581,2.212]],ink);
  if(!lite)for(const y of [.611,.655,.695])box(0,y,2.215,.605,.009,.009,steel);
  if(!lite){
   box(0,.798,-2.209,1.126,.029,.026,rim);
   box(0,.768,-2.215,.105,.094,.035,steel);
   box(0,.421,-2.21,.533,.026,.031,ink);
  }
  if(taxi)box(0,top+.09,-.24,.43,.127,.211,dye(T,0xffbe47,1.65));
  return finish();
 }
 function tree(T,id,lite){
  const {post,card,finish}=kit(T),pine=id===2;
  const bark=0x71503c,base=[0x83a96b,0xb7bd65,0x61907b,0xd89554,0x739659,0xb3bb85][id];
  const tips=[0xc4c57c,0xd1d07c,0x88af79,0xe5b760,0x99ac54,0x95b790][id];
  let state=Math.imul(id+5,18639);
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const height=pine?6.95:5.03+rand()*1.14+id*.10,spread=pine?.84:2.08+rand()*.45;
  const split=pine?1.35:1.82+rand()*.44,peak=height-(pine?1.59:1.27),sc=lite?5:8;
  post(0,0,0,-.062,.8,.034,.185,.141,bark,sc,false);
  post(-.062,.74,.034,.034,split,.04,.147,.122,0x826443,sc,false);
  post(.034,split-.08,.04,.09,peak,-.03,.12,.028,bark,sc,false);
  post(0,0,0,0,.065,0,.39,.39,0x605042,lite?7:13);
  if(!lite)post(0,0,0,0,.053,0,.52,.52,0x918a77,14);
  // Cutouts are rigid distal branches with a shared anchor and
  // varied lean. No camera-facing billboards or per-frame updates.
  function spray(x,y,z,a,r,h,w,tone,cell=0){
   const sn=Math.sin(a),cs=Math.cos(a),u=cs*w*.5,v=-sn*w*.5,fall=w*(rand()-.5)*.24;
   const ox=x+r*sn,oy=y+h,oz=z+r*cs;
   card([x-u,y-.08,z-v],[x+u,y-.08,z+v],[ox+u,oy+fall,oz+v],[ox-u,oy-fall,oz-v],tone,cell);
  }
  const count=lite?5:9;
  for(let i=0;i<count;i++){
   const t=i/count,a=i*2.399+id*.721,r=spread*(pine?.94-.53*t:.82+.16*Math.sin(PI*t));
   const sn=Math.sin(a),cs=Math.cos(a),y=split+(peak-split)*t;
   const u=pine?.12:r*.43,v=pine?.35:.44;
   const x=u*sn,z=u*cs;
   post(.035,y-.11,.018,x,y+v,z,.072-.048*t,.022,bark,lite?4:6,false);
   const tone=dye(T,base,.88+.39*t+.22*rand());
   if(!lite){
    const tx=r*.72*sn,tz=r*.72*cs;
    post(x,y+v,z,tx,y+v+.44,tz,.037,.013,0x886345,4,false);
    spray(tx,y+v+.42,tz,a+.15,r*.35,pine?1.62:.77,r*.82,dye(T,tips,1.08),1);
    spray(x,y+v,z,a-.8,r*.59,pine?1.66:1.09,r*.79,tone);
    spray(x,y+v,z,a+.57,r*.62,pine?1.12:.45,r*.85,dye(T,tips,.94),1);
   }
   spray(x,y+v,z,a,r*(pine?.89:.68),pine?2:1.07,r*(lite?1.57:1.22),tone);
   spray(x,y+v,z,a+1.31,r*.29,pine?1.88:1.44,r*(lite?1.68:1.13),tone);
   if(!lite)spray(x,y+v,z,a+2.36,r*.49,1.31,r*1.04,dye(T,base,1.22));
  }
  for(let i=0;i<(lite?3:6);i++){
   const a=i*2.39+id;
   spray(.09,peak-.55,-.03,a,spread*(pine?.18:.61),height-peak+.34+rand()*.43,
     spread*(pine?.84:1.09),dye(T,i%2?tips:base,1.14),i%3===2?1:0);
  }
  return finish();
 }
 function lamp(T,lite){
  const {post,blob,finish}=kit(T);
  post(0,0,0,0,5.08,0,.098,.054,0x43535b,7);
  post(0,0,0,0,.56,0,.177,.153,ink,7);
  const count=lite?2:5;
  let x=0,y=5.08;
  for(let i=1;i<=count;i++){
   const a=i/count*PI*.5,u=.686*(1-Math.cos(a)),v=5.08+.686*Math.sin(a);
   post(x,y,0,u,v,0,.055,.055,0x536774,6,false);x=u;y=v;
  }
  post(x,y,0,1.44,y,0,.056,.046,steel,6);
  blob(1.56,y,0,.51,.126,.21,ink,7,3);
  blob(1.568,y-.102,0,.414,.075,.18,dye(T,0xffdc92,3.2),7,3);
  return finish();
 }
 function bench(T,lite){
  const {post,box,finish}=kit(T);
  for(const s of sides){
   post(.216,0,s*.71,.215,.49,s*.71,.048,.045,ink,5);
   post(-.20,0,s*.71,-.31,.92,s*.71,.046,.039,ink,5);
   post(-.225,.427,s*.71,.22,.427,s*.71,.043,.039,ink,5);
   if(!lite)post(-.272,.674,s*.71,.25,.665,s*.71,.03,.03,steel,5);
  }
  for(let i=0;i<4;i++)box(-.196+.135*i,.497,0,.122,.061,1.835,i%2?0xa57452:0xb48052);
  for(let i=0;i<3;i++)box(-.207-i*.015,.61+.115*i,0,.065,.102,1.842,0xa56a40);
  return finish();
 }
 // A compact terrace set. The shade is built as alternating scalloped
 // parasol panels with radial seams. Chairs and cups share its collider.
 function terrace(T,id,lite){
  const {face,post,box,finish}=kit(T),cloth=[0xa73539,0x29675c,0xcc7633,0x44567c][id%4];
  const cream=0xf5dfb3,wood=0xb48554,n=lite?8:16;
  post(0,.01,0,0,.076,0,.29,.26,steel,n);
  post(0,.03,0,0,2.52,0,.04,.027,0x665245,6,false);
  post(0,.731,0,0,.804,0,.426,.435,wood,n);
  const canopy=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
  for(let j=0;j<n;j++){
   const k=TAU*j/n,l=TAU*(j+1)/n,b=j%2;
   const c=lite?(b?cloth:cream):(j%4>=2?cloth:cream),e=lite?0:.053;
   const a=canopy(k,1.18,2.10-b*e),d=canopy(l,1.18,2.10-(1-b)*e);
   const inner=canopy(k,.57,2.36-b*e*.4),outer=canopy(l,.57,2.36-(1-b)*e*.4);
   face([[0,2.488,0],inner,outer],c,1.08);face([inner,a,d,outer],c);
   face([a,d,canopy(l,1.19,d[1]-.119),canopy(k,1.19,a[1]-.119)],c,.84);
   if(!lite&&!b)post(0,2.464,0,a[0],a[1]-.012,a[2],.013,.011,0x554633,3,false);
  }
  for(const s of sides){
   const z=s*.786;
   box(0,.442,z,.389,.044,.379,wood);
   for(const u of sides){
    const x=u*.185;
    post(x,.023,z+s*.195,x,.86,z+s*.228,.019,.016,ink,4,false);
    post(x,.013,z-s*.195,x,.45,z-s*.17,.018,.016,ink,4,false);
   }
   for(const y of [.686,.796])box(0,y,z+s*.214,.398,.087,.033,wood);
   if(!lite){
    post(-s*.14,.807,s*.23,-s*.14,.821,s*.23,.085,.081,cream,7);
    post(-s*.14,.822,s*.23,-s*.14,.904,s*.23,.041,.046,0xf5e7d2,7);
    post(-s*.14,.904,s*.23,-s*.14,.907,s*.23,.039,.037,0x452a17,7);
   }
  }
  return finish();
 }
 function planter(T,id,lite){
  const {card,face,post,finish}=kit(T),n=lite?7:13;
  post(0,0,0,0,.56,0,.239,.355,0xac6848,n,false);
  post(0,.47,0,0,.571,0,.367,.372,0xc58254,n);
  post(0,.557,0,0,.577,0,.328,.318,0x664635,lite?6:9);
  const blossoms=[0xea6471,0xf4cb54,0xe279a4,0xf5e7ab];
  for(let i=0;i<(lite?5:12);i++){
   const a=i*2.39,x=Math.cos(a),z=Math.sin(a),r=.412+.057*Math.cos(i*17),y=.88+.16*Math.cos(i);
   const u=z*.277,v=-x*.277;
   card([u,.5,v],[-u,.5,-v],[x*r-u,y,z*r-v],[x*r+u,y+.085,z*r+v],i%2?0x619343:0x9ca74c);
   if(!lite||i<3){
    const u=x*r*.68,v=z*r*.68,h=y-.036;
    const petal=b=>[u+.062*Math.cos(b),h+.057*Math.sin(b),v+.061*Math.cos(b-.9)];
    for(let k=0;k<5;k++)face([[u,h-.021,v],petal(k*TAU/5),petal((k+1)*TAU/5)],blossoms[id],1.05+k*.13);
   }
  }
  return finish();
 }
 function fixture(T,kind,lite){
  const {post,card,box,finish}=kit(T),n=lite?6:11;
  if(kind==='bin'){
   post(0,.04,0,0,.84,0,.197,.256,0x28504c,n,false);
   post(0,.764,0,0,.858,0,.269,.268,0x386661,n);
   post(0,.85,0,0,.864,0,.21,.206,ink,n);
   for(const s of sides)post(0,.83,s*.22,0,1.028,s*.22,.019,.014,steel,4,false);
   post(0,1.02,0,0,1.071,0,.279,.208,0x426563,n);
   if(!lite)for(let i=0;i<n;i++){
    const a=TAU*i/n,x=Math.sin(a),z=Math.cos(a);
    post(.206*x,.087,.206*z,.251*x,.74,.251*z,.012,.014,0x4c7468,3,false);
   }
  }else if(kind==='taxi'){
   post(0,0,0,0,2.61,0,.043,.039,0x677278,n);
   post(0,0,0,0,.18,0,.112,.098,steel,n);
   box(0,2.36,0,.68,.682,.068,ink);
   for(const s of sides)card([-s*.33,2.03,s*.036],[s*.33,2.03,s*.036],
     [s*.33,2.69,s*.036],[-s*.33,2.69,s*.036],0xffffff,2);
  }else{
   post(0,0,0,0,.1,0,.159,.117,ink,n);
   post(0,.076,0,0,.771,0,.099,.085,0x3c4748,n,false);
   post(0,.566,0,0,.647,0,.094,.094,0xd4ad59,n,false);
   post(0,.743,0,0,.804,0,.105,.069,steel,n);
  }
  return finish();
 }
 function geometry(T,kind,id,lite){
  // A single shell per body style. Paint is marked with a saturated
  // channel during construction, then replaced in the streamed tile.
  const key=kind+'-'+(kind==='car'?(id===6?'taxi':id>=palette.length?'wagon':'sedan'):id)+'-'+Number(lite);
  let geo=models.get(key);
  if(!geo){
   geo=kind==='car'?saloon(T,0xff00ff,id>=palette.length,lite,id===6):
    kind==='tree'?tree(T,id,lite):kind==='lamp'?lamp(T,lite):kind==='bench'?bench(T,lite):
    kind==='cafe'?terrace(T,id,lite):kind==='planter'?planter(T,id,lite):fixture(T,kind,lite);
   geo.userData.tiranaShared=true;models.set(key,geo);
  }
  return geo;
 }
 function carColors(T,geo,id,lite){
  const key=id*2+Number(lite);
  let rgb=painted.get(key);
  if(!rgb){
   rgb=geo.attributes.color.array.slice();
   const c=new T.Color(palette[id%palette.length]);
   for(let j=0;j<rgb.length;j+=3)if(rgb[j+1]===0&&rgb[j]===rgb[j+2]){
    const scale=rgb[j];
    rgb[j]=c.r*scale;rgb[j+1]=c.g*scale;rgb[j+2]=c.b*scale;
   }
   painted.set(key,rgb);
  }
  return rgb;
 }
 // Artwork only is simplified. Placement, profile, collision and stable
 // destruction IDs are the same in all four quality tiers.
 function addStreet({THREE:T,group,segment:s,quality,solid,isFree,nearJunction}){
  if(!s||s.width<3.6||s.length<2)return;
  let tile=tiles.get(group);
  if(!tile){tile={T,draw:[],nv:0,ni:0,marks:[]};tiles.set(group,tile)}
  const lite=quality==='minimal'||quality==='low',sn=Math.sin(s.yaw),cs=Math.cos(s.yaw);
  const half=s.width/2,L=s.length;
  let seed=Math.imul(s.id+1,0x243f6a89)>>>0;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const at=(u,t)=>[s.x+cs*u+sn*t,s.z-sn*u+cs*t];
  function mark(u,t,w,d,color=0xd4cbb4){
   const [x,z]=at(u,t);
   tile.marks.push([x,z,cs,sn,w/2,d/2,color]);
  }
  const main=s.width>=5.9;
  if(main){
   const wide=s.width>=12;
   const zebra=L>13&&s.width<18&&rand()<.067;
   if(zebra){
    for(let i=-half+.84;i<half-.5;i+=.83)mark(i,0,.435,2.52);
    for(const side of sides)mark(side*half*.48,side*-2.23,half*.89,.14);
   }
   for(const side of sides){
    if(wide)mark(side*.12,0,.083,L-.018,0xe3bd6c);
    if(!lite||wide)mark(side*(half-.24),0,.085,L-.018,0xc0bcab);
   }
   const count=Math.max(1,Math.round(L/5.5));
   for(let j=0;j<count;j++){
    const t=L*((j+.5)/count-.5);
    if(zebra&&Math.abs(t)<3.45)continue;
    if(wide)for(const side of sides)mark(side*half*.46,t,.103,.38*L/count);
    else mark(0,t,.115,.45*L/count);
   }
   if(zebra)return;
  }
  if(L<7.5)return;
  function place(kind,id,offset,t,dir,radius,height,material,length=0){
   const [x,z]=at(offset,t);
   const clearance=kind==='cafe'?1.34:radius+.13;
   if(!isFree(x,z,clearance)||nearJunction?.(x,z,length?length*.52:radius+.3))return;
   if(length)for(const sign of sides){
    const end=sign*(length/2-.35);
    if(!isFree(x+sn*end,z+cs*end,radius+.13))return;
   }
   const geo=geometry(T,kind,id,lite),mesh=new T.Mesh(geo,shade(T));
   mesh.name='s'+s.id+'-'+kind+(offset<0?'-l':'-r');
   mesh.userData.tiranaId=mesh.name;
   if(length)mesh.userData.solidLength=length;
   mesh.position.set(x,kind==='car'?.014:.009,z);
   mesh.rotation.y=s.yaw+(dir<0?PI:0);
   mesh.updateMatrix();
   const ref={geo,x,y:mesh.position.y,z,sn:sn*dir,cs:cs*dir,start:0,index:null,
    colors:kind==='car'?carColors(T,geo,id,lite):geo.attributes.color.array};
   // The collision system owns this mesh proxy, not the render scene.
   // Setting .visible=false removes exactly its own triangles in the batch.
   let live=true;
   Object.defineProperty(mesh,'visible',{get:()=>live,set:v=>{
    if(!v&&live&&ref.index){
     const n=geo.index.count,a=ref.index;
     a.array.fill(0,ref.start,ref.start+n);
     a.addUpdateRange(ref.start,n);a.needsUpdate=true;
    }
    live=!!v;
   }});
   solid(x,z,radius,height,mesh,material);
   if(!live)return;
   tile.nv+=geo.attributes.position.count;tile.ni+=geo.index.count;tile.draw.push(ref);
  }
  // The furnished edges of the arrival square follow its paired stone
  // inlays. The bicycle and pedestrian axis have nine clear metres.
  if(s.id>=90014&&s.id<=90025&&s.road==null){
   const east=s.id%3===1,j=Math.floor((s.id-90014)/3);
   if(east){
    if(j===1||j===2)place('cafe',0,-.58,.95,-1,.46,2.52,'wood',2.03);
    if(j===0||j===3)place('tree',j===0?5:1,-.76,-.77,-1,.19,4.35,'wood');
    place('planter',j%4,-3.02,1.02,-1,.376,.92,'ceramic_foliage');
    if(j===1||j===2)place('planter',(j+2)%4,.12,-1.69,-1,.376,.92,'ceramic_foliage');
   }else{
    place('tree',[4,1,5,0][j],.95,-.35,1,.19,4.35,'wood');
    if(j===1||j===2)place('bench',0,2.33,-.74,1,.313,.91,'wood',1.85);
    if(j===0||j===2)place('bin',0,1.78,1.2,1,.265,1.07,'metal');
    else place('planter',j,.94,1.58,1,.376,.92,'ceramic_foliage');
   }
   place('bollard',0,east?-3.92:3.92,-1.29,east?-1:1,.11,.80,'metal');
   return;
  }
  const side=rand()<.5?-1:1;
  if(s.width>=6.5&&L>=9.6&&rand()<(s.width>17?.25:.54)){
   const id=Math.floor(rand()*palette.length)+(rand()<.27?palette.length:0);
   place('car',id,side*(half-1.18),(rand()-.5)*(L-6.5),side,.91,id>=palette.length?1.56:1.47,'metal',4.42);
   if(id===6)place('taxi',0,side*(half+.52),-L*.33,side,.135,2.7,'metal');
  }
  const curb=half+.74;
  if(main?rand()<.77:(s.id%4===0&&L>12))place('lamp',0,-side*curb,-L*.20,side,.13,5.74,'metal');
  if(rand()<(main?.94:.48))place('tree',Math.floor(rand()*6),side*curb,L*.15,-side,.19,4.35,'wood');
  if(L>=15&&rand()<.33)place('bench',0,-side*(curb+.29),L*.22,side,.313,.91,'wood',1.85);
  if(L>=21&&main&&rand()<.57)place('tree',Math.floor(rand()*6),-side*curb,L*.37,side,.19,4.35,'wood');
  // Edge furniture is kept off junctions, the road and the central path.
  if(!main&&s.name&&L>14&&s.id%4===0){
   place('cafe',s.id%3,side*(curb+.24),-L*.25,-side,.46,2.52,'wood',2.03);
   place('planter',s.id%3,side*(curb+.13),-L*.25-1.76,-side,.376,.92,'ceramic_foliage');
  }else if(L>9&&s.id%4===1)place('bin',0,side*curb,-L*.15,-side,.265,1.07,'metal');
  else if(L>10&&s.id%4===3)place('planter',s.id%3,side*curb,-L*.22,-side,.376,.92,'ceramic_foliage');
  if(!main&&s.name&&L>14&&s.id%2===1){
   for(const e of sides)place('bollard',0,e*(half+.23),-L*.37,e,.11,.804,'metal');
  }
 }
 function finishStreetTile(group){
  const tile=tiles.get(group);if(!tile)return;
  tiles.delete(group);
  const {T,marks,draw}=tile,n=tile.nv+4*marks.length;
  if(!n)return;
  const geometry=new T.BufferGeometry(),col=new T.Color(),uv=new Uint8Array(2*n);
  const pos=new Float32Array(3*n),rgb=new Float32Array(3*n),nor=new Int8Array(3*n);
  const indices=n>65535?Uint32Array:Uint16Array;
  const idx=new indices(tile.ni+6*marks.length);
  const index=new T.BufferAttribute(idx,1).setUsage(T.DynamicDrawUsage);
  let h=0,k=0;
  for(const item of draw){
   const {geo,x,y,z,sn,cs}=item,attr=geo.attributes;
   const inPos=attr.position.array,inNormal=attr.normal.array,faces=geo.index.array;
   rgb.set(item.colors,h);
   const from=h/3;
   uv.set(attr.uv.array,from*2);
   for(let j=0;j<inPos.length;j+=3,h+=3){
    pos[h]=x+cs*inPos[j]+sn*inPos[j+2];
    pos[h+1]=y+inPos[j+1];
    pos[h+2]=z-sn*inPos[j]+cs*inPos[j+2];
    nor[h]=Math.round(127*(cs*inNormal[j]+sn*inNormal[j+2]));
    nor[h+1]=Math.round(127*inNormal[j+1]);
    nor[h+2]=Math.round(127*(-sn*inNormal[j]+cs*inNormal[j+2]));
   }
   item.start=k;item.index=index;
   for(let i=0;i<faces.length;i++)idx[k++]=from+faces[i];
  }
  for(const [x,z,cs,sn,w,d,c] of marks){
   const a=h/3;col.set(c);
   for(let j=2*a;j<2*a+8;j+=2){uv[j]=192;uv[j+1]=64}
   for(const j of [0,1,2,3]){
    const p=j>1?w:-w,q=j===1||j===2?d:-d;
    pos[h]=x+p*cs+q*sn;pos[h+1]=.021;pos[h+2]=z-p*sn+q*cs;
    nor[h+1]=127;col.toArray(rgb,h);h+=3;
   }
   idx[k++]=a;idx[k++]=a+1;idx[k++]=a+2;idx[k++]=a;idx[k++]=a+2;idx[k++]=a+3;
  }
  geometry.setAttribute('position',new T.BufferAttribute(pos,3));
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2,true));
  geometry.setAttribute('normal',new T.BufferAttribute(nor,3,true));
  geometry.setAttribute('color',new T.BufferAttribute(rgb,3));
  geometry.setIndex(index);geometry.computeBoundingSphere();
  const street=new T.Mesh(geometry,shade(T));
  street.name='Arredo stradale';street.receiveShadow=true;
  group.add(street);
 }
 function parkedCar(T,color,wagon=false){
  const geo=saloon(T,color,wagon,!!host.UTQuality?.minimal);
  const material=new T.MeshPhongMaterial({side:T.DoubleSide,vertexColors:true,shininess:39,specular:0x303337});
  const m=new T.Mesh(geo,material);m.castShadow=!host.UTQuality?.minimal;m.receiveShadow=true;
  m.name='Berlina';m.userData.anchoredDecor=true;
  return m;
 }
 const previousDispose=decor.dispose;
 Object.assign(decor,{addStreet,finishStreetTile,parkedCar,dispose(){
  previousDispose?.call(decor);
  for(const geo of models.values())geo.dispose();
  models.clear();painted.clear();matte?.map?.dispose();matte?.dispose();matte=null;
 }});
})(typeof window==='undefined'?globalThis:window);
