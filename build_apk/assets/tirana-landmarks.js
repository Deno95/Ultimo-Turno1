/* Streetscape studies for Tirana. Local architecture built from primitives.
 * A recognisable silhouette at each mapped site, baked into one vertex-colour
 * batch per building. All geometry belongs to the collapsible parent. */
(function(host){
 'use strict';
 const decor=host.UTTiranaDecor=host.UTTiranaDecor||{};
 const TAU=Math.PI*2;
 decor.addBuilding=function({THREE:T,group,building:b,quality}){
  const key=b.landmark, lite=quality==='minimal'||quality==='low', pos=[],norm=[],col=[],idx=[];
  if(!['kuvendi','piramida','ethem','sahati','namazgja','plaza','downtown','alban','kultura','sky','arena','eyes','toptani','bank','twin'].includes(key))return false;
  const H=b.h,W=b.maxX-b.minX,D=b.maxZ-b.minZ;
  const v=new T.Vector3(),m=new T.Matrix4(),n=new T.Matrix3(),q=new T.Quaternion(),e=new T.Euler(),tint=new T.Color();
  const cream=0xf2e5cb,ivory=0xfff6df,stone=0xc4b49e,sand=0xdfc9ab,night=0x293740,bronze=0xb88b4d,glass=0x3f626d,light=0x8cadba,red=0xbe2835,slate=0x505664;
  const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(.5,.5,1,lite?10:18),dome=new T.SphereGeometry(.5,lite?14:24,8,0,TAU,0,Math.PI/2),cone=new T.ConeGeometry(.5,1,14);
  let angle=0;
  function put(g,c,x,y,z,w,h,d,yaw=0,pitch=0,roll=0){
   const {position,normal}=g.attributes,offset=pos.length/3;
   e.set(pitch,yaw,roll,'YXZ');q.setFromEuler(e);
   m.compose(new T.Vector3(x,y,z),q,new T.Vector3(w,h,d));n.getNormalMatrix(m);tint.set(c);
   for(let i=0;i<position.count;i++){
    v.fromBufferAttribute(position,i).applyMatrix4(m);pos.push(v.x,v.y,v.z);
    v.fromBufferAttribute(normal,i).applyNormalMatrix(n);norm.push(v.x,v.y,v.z);col.push(tint.r,tint.g,tint.b);
   }
   for(let i=0;i<g.index.count;i++)idx.push(offset+g.index.array[i]);
  }
  const box=(...a)=>put(cube,...a),drum=(c,x,y,z,w,h)=>put(round,c,x,y,z,w,h,w);
  function mast(x,y,z,h=5){
   drum(0x9f9e94,x,y+h*.5,z,.12,h);
   for(let i=0;i<6;i++)box(i%2?0xb30f24:0xdd1527,x+.22+i*.43,y+h-.91+i*.024,z+.11*Math.sin(i),.48,1.56,.04,Math.cos(i)*.27);
   box(0x231e21,x+1.3,y+h-.82,z+.185,.46,.54,.035,0,0,.72);
  }
  function windowAt(x,y,z,w,h,s=1){
   box(stone,x,y,z,w+.36,h+.38,.18);
   box(night,x,y,z+.13*s,w,h,.14);
   box(glass,x,y+.05,z+.19*s,w*.86,h*.89,.06);
   box(cream,x,y-h/2-.14,z+.26*s,w+.55,.18,.55);
   {box(0xa78a69,x,y,z+.26*s,.074,h,.07);box(0x907f6a,x,y+.36,z+.26*s,w,.072,.07)}
  }
  function column(x,z,h,y=0){
   drum(0xd0bea8,x,y+h*.50,z,1.02,h);drum(cream,x,y+h*.52,z,1.08,h*.81);
   for(const v of [.08,.92]){box(ivory,x,y+v*h,z,1.57,.32,1.57);drum(sand,x,y+v*h+.3,z,1.3,.28)}
  }
  function label(value,y,z,width){
   if(!host.document?.createElement)return;
   const c=host.document.createElement('canvas');if(!c.getContext)return;
   c.width=1024;c.height=80;const ctx=c.getContext('2d');if(!ctx?.fillText)return;
   ctx.fillStyle='#59452d';ctx.font='bold 45px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(value,512,44,996);
   const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
   const mesh=new T.Mesh(new T.PlaneGeometry(width,width*80/1024),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
   mesh.position.set(0,y,z);group.add(mesh);
  }
  function spire(x,z,h){
   drum(cream,x,h*.4,z,h*.045,h*.8);
   for(const f of [.48,.6,.71]){drum(stone,x,h*f,z,h*.081,.5);drum(cream,x,h*f+.43,z,h*.075,.42)}
   put(cone,slate,x,h*.9,z,h*.05,h*.21,h*.05);
   drum(bronze,x,h,z,.16,2.4);
  }
  function cupola(x,z,y,d){
   drum(cream,x,y,z,d,d*.20);drum(stone,x,y+d*.10,z,d*1.04,.4);
   put(dome,0x69757c,x,y+d*.11,z,d,d*.87,d);
   drum(bronze,x,y+d*.54,z,.18,d*.18);
   if(!lite)for(let i=0;i<22;i++){
    const a=TAU*i/22;
    box(night,x+Math.sin(a)*d*.495,y,z+Math.cos(a)*d*.495,d*.045,d*.115,.18,a);
   }
  }
  if(key==='kuvendi'){
   angle=Math.atan2(45,20);
   box(stone,0,.74,-1,35.6,1.48,37);
   box(0xe6d4bb,0,6.35,-2,34.4,11.0,33.2);
   box(0xb78d74,0,11.9,-4,34.7,.58,30.5);
   box(cream,0,13,-4,25,2.2,21);
   for(const s of [-1,1]){
    box(sand,s*13.85,6.28,12.2,7.2,10.75,7.85);
    for(let i=0;i<2;i++)for(let row=0;row<2;row++)windowAt(s*(12.35+i*2.9),4.15+row*4.65,16.18,1.48,2.92);
    for(const y of [1.32,6.23,11.14,11.76])box(ivory,s*13.87,y,12.3,7.6,.24,8.43);
    for(let i=0;i<7;i++){
     const z=-16+i*4.25;
     box(0xc8b59b,17.29*s,6.24,z,.3,10.08,2.48);
     for(const y of [4,8.75])box(0x435762,17.48*s,y,z,.22,2.92,1.68);
     box(cream,17.55*s,6.25,z+1.95,.42,10.9,.45);
    }
   }
   for(let i=-3;i<=3;i++){
    const x=i*2.87;
    if(Math.abs(i)<2){box(0x4d3023,x,3.54,14.74,2.2,4.6,.42);box(0x231e1a,x,3.52,15.01,.07,4.45,.14);
     for(const s of [-1,1])box(0x88603a,x+s*.54,3.26,14.988,.82,3.44,.07)}
    else windowAt(x,4.13,14.8,1.65,3.25);
    windowAt(x,8.58,14.8,1.66,2.91)
   }
   box(stone,0,.79,17.18,21.3,1.58,5.22);
   for(let i=0;i<7;i++){
    box(i%2?0xd9cbb9:0xe6d8c6,0,1.34-i*.192,19.5+i*.44,18.55,.29,.62);
    box(red,0,1.5-i*.192,19.58+i*.44,4.52,.045,.58);
   }
   for(const x of [-9.36,-6.22,-3.11,3.11,6.22,9.36])column(x,18.07,9.1,1.38);
   for(const [w,y,h,c] of [[21.1,10.65,.45,stone],[21.5,11,.36,ivory],[21.0,11.91,1.52,cream],[21.7,12.78,.27,stone],[22.08,13.13,.42,ivory]])box(c,0,y,16.57,w,h,6.2);
   label('KUVENDI I REPUBLIKËS SË SHQIPËRISË',11.92,19.71,19.6);
   box(0x992d21,0,9.94,15.4,1.38,1.64,.27);box(bronze,0,10.01,15.61,.91,.89,.24,0,0,.79);
   mast(0,13.42,16.1,5.58);
   for(const s of [-1,1]){
    for(let j=0;j<8;j++)box(j%2?sand:cream,s*17.02,1.93+j*1.22,16.37,.96,1.16,.5);
    for(let j=0;j<4;j++)box(sand,s*14,2+j*2.7,16.19,7.3,.09,.15);
    drum(bronze,8.15*s,2.52,20.06,.105,4.52);
    put(dome,ivory,8.15*s,4.72,20.06,.63,.94,.63);
    if(s===1)for(let j=0;j<7;j++)box(0x9d2629,0,1.396-j*.192,19.82+j*.44,4.58,.2,.08);
   }
  }else if(key==='piramida'){
   const k=lite?12:18;
   drum(0x475865,0,6.6,0,33,13.2);drum(ivory,0,19.4,0,14.4,1.64);
   for(let i=0;i<k;i++){
    const a=TAU*i/k,dx=Math.sin(a),dz=Math.cos(a),r=34+5*Math.sin(3*a),len=Math.hypot(r,20);
    const slope=Math.atan2(20,r);
    box(0x42545d,dx*(r/2+5),9.16,dz*(r/2+5),10,1.8,len,a,slope);
    box(ivory,dx*(r/2+5),10,dz*(r/2+5),lite?6:4.7,1.9,len,a,slope);
    if(!lite)for(let j=1;j<=20;j++){
     const f=j/20;
     box(j%2?cream:ivory,dx*(r*f+5),20.96-20*f,dz*(r*f+5),4.05,.42,r/20+.25,a);
    }
    if(i%3===0)box([0xe6ab23,0xcb6044,0x278c99,0x95bd57][i%4],dx*27,6.1,dz*27,9,10,11,a+.12)
   }
  }else if(key==='sahati'){
   box(sand,0,13,0,5.4,26,5.4);
   for(let i=0;i<4;i++){
    const a=i*TAU/4,dx=Math.sin(a),dz=Math.cos(a);
    box(cream,dx*2.76,13,dz*2.76,4.05,23,.19,a);
    box(night,dx*2.81,22.5,dz*2.81,2.1,4.1,.19,a);
    put(round,ivory,dx*2.92,28.28,dz*2.92,3.31,.17,3.31,a,Math.PI/2);
    box(night,dx*3.03,28.5,dz*3.03,.12,1.69,.13,a,0,.52);
    box(night,dx*3.05,28.27,dz*3.05,1.54,.12,.13,a);
   }
   box(stone,0,26,0,6.9,.6,6.9);box(0xb18866,0,28.4,0,5.75,4.4,5.75);
   box(cream,0,30.8,0,6.8,.4,6.8);const cap=new T.ConeGeometry(.5,1,4);
   put(cap,0x4e5e62,0,33,0,9.4,4.3,9.4,Math.PI/4);cap.dispose();
  }else if(key==='ethem'||key==='namazgja'){
   const large=key==='namazgja',w=large?62:16,h=large?16:7;
   angle=large?-.7:.14;
   box(0xe4d8c6,0,h/2,0,w,h,w);
   for(const s of [-1,1]){
    for(let i=-2;i<=2;i++){
     const x=w*i/5;
     box(0x434a4d,x,h*.47,s*w*.501,w*.08,h*.53,.34);
     box(cream,x+w*.093,h*.5,s*w*.507,w*.037,h,.6)
    }
    if(large)for(const d of [-1,1]){
     cupola(w*.32*s,w*.32*d,h,17);spire(w*.51*s,w*.51*d,53)
    }
   }
   if(!large)spire(-9,6,32);
   cupola(0,0,h,large?35:13);
  }else{
   const tower={plaza:[30,30,.20],downtown:[54,25.9,.68],alban:[25,27,.19],sky:[25,25,.15],arena:[27,26,.17],eyes:[31,57,.15],twin:[24,25,.2],toptani:[94,60,.35],bank:[40,45,.1],kultura:[83,87,.16]};
   const [w,d,yaw]=tower[key];angle=yaw;
   const floors=Math.floor(H/3.78),hasArcade=key==='kultura'||key==='bank';
   const shell=hasArcade?b.color:key==='alban'?0xb3846d:key==='arena'?0x9e4042:0x436075;
   box(shell,0,H*.5,0,w,H,d);
   for(const s of [-1,1]){
    for(let k=0;k<floors;k++){
     const y=H*(k+.57)/floors;
     const c=hasArcade?0x60493d:[glass,0x435a6d,0x557183,0x718290][(k+3)%4];
     box(c,0,y,d*.502*s,w,.68*H/floors,.22);
     box(c,w*.502*s,y,0,.23,.68*H/floors,d);
     if(key==='plaza'||key==='alban'||key==='sky'||key==='eyes')box(key==='alban'?0xac654a:0xb5b9b8,0,y-1.42,s*d*.49,w*(1+.07*Math.sin(k*.5)),.44,2.51);
    }
    if(key==='downtown'){
     for(let k=0;k<16;k++)for(let j=-5;j<=5;j++){
      if(Math.abs(j-Math.sin(k*.44)*1.3)>2+2*Math.abs(Math.sin(k*.7))||(j*23+17*k)%5===0)continue;
      box((j+k)%3?0x98a9af:0xc2cbca,j*4.24,21+k*7.31,d*.5*s,4.24,6.9,1.5+Math.abs(4*Math.sin(k*j+1)))
     }
    }
    const steps=hasArcade?15:lite?6:11;
    for(let k=0;k<=steps;k++){
     const x=w*(k/steps-.5);
     box(hasArcade?cream:key==='arena'?0xaa4137:0x88a1ad,x,H*.5,(d/2+.24)*s,hasArcade?w*.035:.19,H,hasArcade?3.2:.26);
    }
   }
   box(hasArcade?cream:slate,0,H,0,w+.9,.9,d+.9);
   if(key==='sky'){drum(slate,0,H,0,w*1.14,4);drum(light,0,H+3.1,0,w*1.19,2.47)}
   if(key==='toptani')label('TOPTANI',H-5,d/2+.72,33);
   if(key==='kultura')mast(0,H,0,7);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(idx);geo.computeBoundingSphere();
  const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true}));
  mesh.name=key;mesh.receiveShadow=!lite;group.add(mesh);
  group.position.set(b.x,0,b.z);group.rotation.y=angle;
  for(const g of [cube,round,dome,cone])g.dispose();
  return true;
 };
})(typeof window==='undefined'?globalThis:window);
