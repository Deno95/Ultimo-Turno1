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
 function shade(T){
  if(!matte){
   matte=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
   matte.userData.tiranaShared=true;
  }
  return matte;
 }
 function dye(T,c,v=1){return new T.Color(c).multiplyScalar(v)}
 // Coherent indexed rings share normals along a curved part but never blur
 // across a seam in the paint, glass, door or wheel.
 function kit(T){
  const pos=[],rgb=[],idx=[],col=new T.Color();
  function add(p,c,scale=1){
   col.set(c).multiplyScalar(scale);
   rgb.push(col.r,col.g,col.b);pos.push(p[0],p[1],p[2]);
   return pos.length/3-1;
  }
  function face(p,c,v=1){
   const start=pos.length/3;
   for(const a of p)add(a,c,v);
   for(let j=2;j<p.length;j++)idx.push(start,start+j-1,start+j);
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
  function post(x,y,z,x1,y1,z1,r,r1,c,n=7){
   const a=new T.Vector3(x1-x,y1-y,z1-z).normalize();
   const b=new T.Vector3(...(Math.abs(a.z)<.8?[0,0,1]:[1,0,0])).cross(a).normalize();
   const d=a.clone().cross(b);
   const coords=(x,y,z,r)=>Array.from({length:n},(_,i)=>{
    const u=Math.cos(TAU*i/n)*r,v=Math.sin(TAU*i/n)*r;
    return [x+u*b.x+v*d.x,y+u*b.y+v*d.y,z+u*b.z+v*d.z];
   });
   loft([coords(x,y,z,r),coords(x1,y1,z1,r1)],c,true,true);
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
   geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();
   return geo;
  }
  return {face,loft,post,box,blob,finish};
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
  const {post,blob,finish}=kit(T),pine=id===2;
  const bark=0x71503c,tones=[0x648641,0x718742,0x385e42],leaves=tones[id];
  post(0,0,0,-.055,2.04,.08,.173,.108,bark,7);
  post(-.055,2.04,.08,.14,3.8,.14,.123,.062,0x705543,6);
  for(let i=0;i<(lite?3:5);i++){
   const a=i*2.39+id*.53,r=pine?.34:.95;
   const x=r*Math.cos(a),z=r*Math.sin(a),y=3.10+(i%3)*.33;
   if(!lite)post(-.05,1.8+i*.19,.08,x,y,z,.075,.038,bark,5);
   const d=pine?.63:1.19;
   blob(x,y,z,d,pine?1.73:1.14,d,dye(T,leaves,.68+.085*i),lite?5:7,lite?3:5,.39,764+i*135);
  }
  blob(.07,pine?4.7:4.29,-.13,pine?.7:1.38,pine?2.16:1.38,pine?.76:1.45,dye(T,leaves,1.23),lite?6:8,lite?4:6,.38,327);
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
   post(x,y,0,u,v,0,.055,.055,0x536774,6);x=u;y=v;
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
 function geometry(T,kind,id,lite){
  // A single shell per body style. Paint is marked with a saturated
  // channel during construction, then replaced in the streamed tile.
  const key=kind+'-'+(kind==='car'?(id===6?'taxi':id>=palette.length?'wagon':'sedan'):id)+'-'+Number(lite);
  let geo=models.get(key);
  if(!geo){
   geo=kind==='car'?saloon(T,0xff00ff,id>=palette.length,lite,id===6):
    kind==='tree'?tree(T,id,lite):kind==='lamp'?lamp(T,lite):bench(T,lite);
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
   if(!isFree(x,z,radius+.13)||nearJunction?.(x,z,length?length*.52:radius+.3))return;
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
  const side=rand()<.5?-1:1;
  if(s.width>=6.5&&L>=9.6&&rand()<(s.width>17?.25:.54)){
   const id=Math.floor(rand()*palette.length)+(rand()<.27?palette.length:0);
   place('car',id,side*(half-1.18),(rand()-.5)*(L-6.5),side,.91,id>=palette.length?1.56:1.47,'metal',4.42);
  }
  const curb=half+.74;
  if(main?rand()<.77:(s.id%4===0&&L>12))place('lamp',0,-side*curb,-L*.20,side,.13,5.74,'metal');
  if(rand()<(main?.94:.48))place('tree',Math.floor(rand()*3),side*curb,L*.15,-side,.19,4.35,'wood');
  if(L>=15&&rand()<.33)place('bench',0,-side*(curb+.29),L*.22,side,.313,.91,'wood',1.85);
  if(L>=21&&main&&rand()<.57)place('tree',Math.floor(rand()*3),-side*curb,L*.37,side,.19,4.35,'wood');
 }
 function finishStreetTile(group){
  const tile=tiles.get(group);if(!tile)return;
  tiles.delete(group);
  const {T,marks,draw}=tile,n=tile.nv+4*marks.length;
  if(!n)return;
  const geometry=new T.BufferGeometry(),col=new T.Color();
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
   for(const j of [0,1,2,3]){
    const p=j>1?w:-w,q=j===1||j===2?d:-d;
    pos[h]=x+p*cs+q*sn;pos[h+1]=.021;pos[h+2]=z-p*sn+q*cs;
    nor[h+1]=127;col.toArray(rgb,h);h+=3;
   }
   idx[k++]=a;idx[k++]=a+1;idx[k++]=a+2;idx[k++]=a;idx[k++]=a+2;idx[k++]=a+3;
  }
  geometry.setAttribute('position',new T.BufferAttribute(pos,3));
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
  models.clear();painted.clear();matte?.dispose();matte=null;
 }});
})(typeof window==='undefined'?globalThis:window);
