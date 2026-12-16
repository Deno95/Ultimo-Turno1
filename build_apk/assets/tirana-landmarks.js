/* Tirana · authored architecture, in metres relative to each map footprint.
 * Bake static details into a single indexed vertex-colour mesh. Text and
 * the shell share the tile's local frame when it detaches or is evicted. */
(function(host){
 'use strict';
 const decor=host.UTTiranaDecor=host.UTTiranaDecor||{},TAU=Math.PI*2;
 const tower={plaza:[30,30,.20],downtown:[54,25.9,.68],alban:[25,27,.19],sky:[25,25,.15],
  arena:[23,24,.17],eyes:[31,57,.15],twin:[24,25,.2]};
 const keys=new Set(['kuvendi','piramida','ethem','sahati','namazgja','kultura','toptani','bank',...Object.keys(tower)]);
 function assemble(T,b,group,lite,far){
  const key=b.landmark,H=b.h,pos=[],norm=[],col=[],idx=[],owned=[];
  const v=new T.Vector3(),m=new T.Matrix4(),n=new T.Matrix3(),q=new T.Quaternion(),e=new T.Euler(),tint=new T.Color();
  const pivot=v.clone(),size=v.clone(),a0=v.clone(),a1=v.clone(),a2=v.clone();
  const cream=0xf2e5cb,ivory=0xfff6df,stone=0xc4b49e,sand=0xdfc9ab,night=0x293740,bronze=0xb88b4d,
   glass=0x3f626d,light=0x8cadba,red=0xcd1a2e,slate=0x505664,gold=0xdea94d,iron=0x243239,coal=0x171b22;
  const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(.5,.5,1,lite?9:16);
  const dome=new T.SphereGeometry(.5,lite?12:22,lite?5:8,0,TAU,0,Math.PI/2),cone=new T.ConeGeometry(.5,1,14);
  let angle=0;
  function put(g,c,x,y,z,w,h,d,yaw=0,pitch=0,roll=0){
   const {position,normal}=g.attributes,offset=pos.length/3;
   e.set(pitch,yaw,roll,'YXZ');q.setFromEuler(e);
   m.compose(pivot.set(x,y,z),q,size.set(w,h,d));n.getNormalMatrix(m);tint.set(c);
   for(let i=0;i<position.count;i++){
    v.fromBufferAttribute(position,i).applyMatrix4(m);pos.push(v.x,v.y,v.z);
    const shade=far?.8+.13*v.y/H:1;
    v.fromBufferAttribute(normal,i).applyNormalMatrix(n);norm.push(v.x,v.y,v.z);
    col.push(tint.r*shade,tint.g*shade,tint.b*shade);
   }
   for(let i=0;i<g.index.count;i++)idx.push(offset+g.index.array[i]);
  }
  function face(c,A,B,C,D=null,two=false){
   a0.fromArray(A);a1.fromArray(B).sub(a0);a2.fromArray(C).sub(a0);a1.cross(a2);
   if(a1.lengthSq()<1e-14)return;
   a1.normalize();tint.set(c);
   const p=pos.length/3;
   for(const at of D?[A,B,C,D]:[A,B,C]){
    pos.push(...at);norm.push(a1.x,a1.y,a1.z);col.push(tint.r,tint.g,tint.b);
   }
   idx.push(p,p+1,p+2);if(D)idx.push(p,p+2,p+3);
   if(two){idx.push(p,p+2,p+1);if(D)idx.push(p,p+3,p+2)}
  }
  const box=(...a)=>put(cube,...a),drum=(c,x,y,z,w,h)=>put(round,c,x,y,z,w,h,w);
  const local=(u,y,r,a)=>[u*Math.cos(a)+r*Math.sin(a),y,r*Math.cos(a)-u*Math.sin(a)];
  function plane(c,x,y,z,w,h,a=0){
   face(c,local(x-w/2,y-h/2,z,a),local(x+w/2,y-h/2,z,a),local(x+w/2,y+h/2,z,a),local(x-w/2,y+h/2,z,a));
  }
  function trim(c,x,y,z,w,h,d,a=0,roll=0){box(c,...local(x,y,z,a),w,h,d,a,0,roll)}
  // Twin heads, stepped primary feathers, spread claws and a fan of tail
  // feathers. Draw the same relief on the entrance shield and fabric folds.
  function eagle(point){
   function draw(p){
    for(const s of [-1,1]){
     const P=i=>point(p[i*2]*s,p[i*2+1]);
     face(0x0d0e12,P(0),P(1),P(2),p.length===8?P(3):null,true);
    }
   }
   draw([0,.27,.15,.13,.09,-.17,0,-.32]);
   draw([.03,.22,.11,.41,.19,.41,.12,.19]);
   draw([.09,.36,.15,.47,.29,.43,.33,.36]);
   draw([.05,.11,.40,.34,.36,-.02,.08,-.14]);
   for(let i=0;i<5;i++){
    const y=.32-i*.076;
    draw([.19,y-.05,.5-i*.018,y+.12,.46-i*.018,y+.015,.19,y-.116]);
   }
   draw([.024,-.12,.36,-.22,.31,-.27,.063,-.192]);
   draw([.29,-.19,.43,-.25,.32,-.24,.26,-.33]);
   draw([0,-.15,.18,-.34,.1,-.38,0,-.25]);
   draw([0,-.25,.12,-.39,0,-.51]);
  }
  function flag(x,y,z,w,h){
   const map=(u,v,bias=0)=>[x+w*u,y+h*(v-.5-.085*u+.035*Math.sin(u*6)),z+.083*w*Math.sin(u*6.28)+bias];
   for(let i=0;i<14;i++){
    const u=i/14,t=(i+1)/14;
    face([0xe1262a,0xd91329,0xbb081d,0xc80a20][Math.floor(i/3.5)],map(u,0),map(t,0),map(t,1),map(u,1),true);
   }
   for(const s of [-1,1])eagle((u,v)=>map(.5+u*.415,.5+v*.65,s*w*.045));
  }
  function mast(x,y,z,h=5){
   drum(0x807d72,x,y+h*.5,z,.1,h);put(dome,gold,x,y+h,z,.24,.28,.24);
   flag(x,y+h-1.08,z,3.65,2.38);
  }
  function label(value,y,z,width,color='#5a4430'){
   if(!host.document?.createElement)return;
   const c=host.document.createElement('canvas');if(!c.getContext)return;
   c.width=1024;c.height=96;const ctx=c.getContext('2d');if(!ctx?.fillText)return;
   ctx.fillStyle=color;ctx.font='bold 49px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(value,512,50,992);
   const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
   const mesh=new T.Mesh(new T.PlaneGeometry(width,width*96/1024),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
   mesh.position.set(0,y,z);group.add(mesh);
  }
  function windowAt(x,y,z,w,h,s=1){
   box(stone,x,y,z,w+.36,h+.38,.18);
   box(night,x,y,z+.13*s,w,h,.14);
   box(glass,x,y+.05,z+.19*s,w*.86,h*.89,.06);
   plane(0x608390,x,y+h*.25,z+.23*s,w*.84,h*.38,s===1?0:Math.PI);
   box(cream,x,y-h/2-.14,z+.26*s,w+.55,.18,.55);
   box(0xa78a69,x,y,z+.26*s,.074,h,.07);box(0x907f6a,x,y+.36,z+.26*s,w,.072,.07);
   if(!lite){box(cream,x,y+h/2+.18,z+.20*s,w+.54,.16,.51);box(0xb9ae9d,x,y-.41,z+.26*s,w,.04,.05)}
  }
  function column(x,z,h,y=0){
   drum(stone,x,y+h*.5,z,1.05,h);drum(0xf8f2e6,x,y+h*.5,z,1.1,h*.79);
   for(const s of [-1,1]){
    const center=y+h*(s===1?.93:.07);
    box(ivory,x,center+.23*s,z,1.57,.32,1.57);
    drum(sand,x,center-.08*s,z,1.35,.31);
    drum(bronze,x,center-.26*s,z,1.21,.11);
    drum(cream,x,center-.4*s,z,1.2,.15);
   }
   if(!lite)for(let k=0;k<8;k++){
    const a=TAU*(k-3.5)/18;
    box(0xd7d1c6,x+.548*Math.sin(a),y+.5*h,z+.548*Math.cos(a),.048,h*.744,.012,a);
   }
  }
  function palm(x,y,z,s){
   drum(0x9a785c,x,y+.42,z,1.28,.84);drum(0xc29d71,x,y+.83,z,1.41,.2);
   drum(0x6a4833,x,y+1.6,z,.26,1.6);if(!lite)for(let j=0;j<7;j++)drum(0x886343,x,y+1+j*.21,z,.31,.11);
   const count=lite?10:17;
   for(let i=0;i<count;i++){
    const a=i*2.4+s,r=1.48-.37*(i%3),rise=.63+.42*(i%3),c=[0x33612f,0x538140,0x7d9842][i%3];
    const p=(u,v)=>[x+Math.sin(a)*r*u+Math.cos(a)*v,y+2.35+rise*u*1.9-1.8*u*u,z+Math.cos(a)*r*u-Math.sin(a)*v];
    for(let k=0;k<6;k++){
     const u=k/6,t=(k+1)/6;
     for(const side of [-1,1])face(c,p(u,0),p(t,0),p(t+.10,.12*side*Math.sin(t*2.81)),p(u+.14,.12*side*Math.sin(t*2.81)),true);
    }
   }
  }
  function entrance(){
   angle=Math.atan2(45,20);
   box(stone,0,.74,-1,35.6,1.48,37);
   box(0xe4ddcd,0,6.35,-2,34.4,11.0,33.2);
   box(0x997565,0,11.9,-4,34.7,.58,30.5);
   box(cream,0,13,-4,25,2.2,21);
   for(const s of [-1,1]){
    box(0xf0e9db,s*13.85,6.28,12.2,7.2,10.75,7.85);
    for(let i=0;i<2;i++)for(let row=0;row<2;row++)windowAt(s*(12.35+i*2.9),4.15+row*4.65,16.18,1.48,2.92);
    for(const y of [1.32,6.23,11.14,11.76])box(ivory,s*13.87,y,12.3,7.6,.24,8.43);
    for(let i=0;i<7;i++){
     const z=-16+i*4.25;
     box(0xc8b59b,17.29*s,6.24,z,.3,10.08,2.48);
     for(const y of [4,8.75])box(0x435762,17.48*s,y,z,.22,2.92,1.68);
     box(cream,17.55*s,6.25,z+1.95,.42,10.9,.45);
    }
    for(let i=0;i<4;i++)for(const y of [4.1,8.6])windowAt(s*(2.1+4*i),y,-18.68,1.74,2.7,-1);
    palm(s*7.7,1.58,18.79,s);
   }
   for(let i=-3;i<=3;i++){
    const x=i*2.87;
    if(Math.abs(i)<2){
     box(0x583524,x,3.54,14.74,2.35,4.6,.42);
     box(0x211c19,x,3.52,15.01,.07,4.45,.14);
     for(const s of [-1,1]){
      const u=x+s*.556;
      for(let j=0;j<3;j++){
       box(0x93603c,u,2.22+j*1.2,15,.88,1.09,.13);
       plane(0x673c25,u,2.25+j*1.2,15.07,.72,.92);
      }
      box(gold,x+s*.134,3.14,15.16,.06,.5,.13);
      plane(night,u,5.43,15.06,.87,.49);
     }
    }else windowAt(x,4.13,14.8,1.65,3.25);
    if(i)windowAt(x,8.58,14.8,1.66,2.91);
   }
   box(stone,0,.72,17.07,21.3,1.44,4.92);
   for(let i=0;i<7;i++){
    const y=1.44-i*.204,z=19.48+i*.46;
    box(i%2?0xd9cbb9:0xe6d8c6,0,y-.125,z,18.55,.25,.49);
    box(0xa90f25,0,y-.093,z+.014,4.52,.23,.50);
    box(0xe22232,0,y+.024,z,4.52,.03,.537);
    if(!lite)for(const s of [-1,1])box(gold,2.1*s,y+.043,z,.04,.014,.457);
   }
   box(red,0,1.468,17,4.52,.052,4.57);
   for(const x of [-9.36,-6.22,-3.11,3.11,6.22,9.36])column(x,18.07,9.1,1.38);
   for(const [w,y,h,c] of [[21.1,10.65,.45,stone],[21.5,11,.36,ivory],[21,11.91,1.52,cream],[21.7,12.78,.27,stone],[22.08,13.13,.42,ivory]])box(c,0,y,16.57,w,h,6.2);
   if(!lite)for(let i=-17;i<=17;i++)box(0xffffff,i*.597,12.73,19.73,.27,.21,.23);
   for(const y of [11.22,12.56])box(bronze,0,y,19.69,20.87,.05,.077);
   label('KUVENDI I REPUBLIKËS SË SHQIPËRISË',11.92,19.77,18.65);
   // The emblem sits clear of the upper windows inside the portico.
   for(const [c,w,z] of [[gold,1.5,15.3],[0xc90822,1.4,15.34]]){
    face(c,[-w,9.94,z],[-w,7.69,z],[w,7.69,z],[w,9.94,z]);
    face(c,[-w,7.7,z],[0,7.7-w*.67,z],[w,7.7,z]);
   }
   eagle((u,v)=>[u*2.28,8.53+v*2.26,15.41]);
   mast(0,13.1,16.1,5.58);
   for(const s of [-1,1]){
    for(let j=0;j<8;j++)box(j%2?sand:cream,s*17.02,1.93+j*1.22,16.37,.96,1.16,.5);
    for(let j=0;j<4;j++)box(sand,s*14,2+j*2.7,16.19,7.3,.09,.15);
    drum(bronze,8.15*s,2.32,20.06,.105,4.52);
    put(dome,ivory,8.15*s,4.52,20.06,.63,.94,.63);
    flag(s*10.08-1.25,8.23,19.41,2.38,1.69);
    drum(0x716756,s*10.08-1.24,7.77,19.41,.068,2.58);
    box(0x62584f,s*10.08-1.24,6.49,17.41,.081,.093,4.14);
   }
  }
  function pyramid(){
   // Radial stair ribbons and glazed slots meet in an open, octagonal oculus.
   // Use actual treads and risers, keeping the pitch continuous on the low LOD.
   const N=16,steps=lite?28:88,top=H-.74;
   drum(0x46525b,0,4.2,0,34,8.4);
   drum(iron,0,top-.58,0,14.4,.75);drum(cream,0,top-.18,0,15,.39);
   drum(glass,0,top+.035,0,11,.14);drum(light,0,top+.126,0,7.9,.05);
   const length=a=>31+4*Math.cos(a)**2+1.25*Math.sin(a*3);
   for(let i=0;i<N;i++){
    const a=TAU*(i+.22)/N,L=length(a),pitch=Math.atan2(top,L),span=Math.hypot(L,top);
    const width=i%4===0?2.54:i%2?1.87:2.33;
    const P=(u,y,t)=>local(u,y,6.8+L*t,a);
    for(const s of [-1,1]){
     const x=s*(width+.12);
     box(0xece7df,...P(x,top/2-.08,.5),.29,.94,span,a,pitch);
     if(!lite)box(0xa6a7a5,...P(x,top/2+.39,.5),.08,.12,span,a,pitch);
     face(0x989d99,P(x,top,0),P(x,0,1),P(x,0,.98),P(x,top-1.6,0),true);
    }
    const half=t=>width*(.51+.49*Math.min(1,t*3));
    face(0x9ca6a8,P(-half(0),top-.23,0),P(-width,.02,1),P(width,.02,1),P(half(0),top-.23,0));
    // Preserve one historical slide alongside the stairs.
    if(i===2)box(ivory,...P(0,top/2,.5),width*1.65,.21,span,a,pitch);
    else for(let j=0;j<steps;j++){
     const t=j/steps,u=(j+1)/steps,y=top*(1-t),y2=top*(1-u),w=half(t),w2=half(u);
     face(j%9===8?0xe1ded7:0xfffdf4,P(-w,y,t),P(-w2,y,u),P(w2,y,u),P(w,y,t));
     face(j%9===8?0xc0bcb2:0xe9e5e0,P(-w2,y2,u),P(w2,y2,u),P(w2,y,u),P(-w2,y,u));
    }
    const next=a+TAU/N,K=length(next);
    const nextPoint=(t,h)=>local(0,h,6.8+t*K,next);
    const rows=lite?5:12;
    for(let j=0;j<rows;j++){
     const t=j/rows,u=(j+1)/rows,y=(top-.92)*(1-t),b=(top-.92)*(1-u);
     face([0x4d7180,0x405964,0x587381,0x385564][(i+j)%4],P(0,y,t),P(0,b,u),nextPoint(u,b),nextPoint(t,y),true);
     const z=6.8+t*(L+K)*.5;
     trim(iron,0,y+.04,z*Math.cos(Math.PI/N),Math.max(.15,2*z*Math.sin(Math.PI/N)-width*2.15),.11,.16,a+Math.PI/N);
    }
    box(slate,...local(0,(top-.86)*.5,6.68+(K+L)*.24,a+Math.PI/N),.14,.20,span,a+Math.PI/N,pitch);
    if(i%2!==0)continue;
    const j=i>>1,colours=[0xf59027,0xd54768,0x18a8ce,0xe5cc29,0x6959ca,0x49b755,0xde4637,0xf6b922];
    const c=colours[j],height=4.2+(j%3)*.51,r=[31,19,30,27,34,21,32,28][j],
     h=Math.max(0,top*(1-(r-6.8)/L)-height*.31),yaw=a+Math.PI/N+.14*Math.sin(7*i),w=6.7+j%3;
    const block=(color,x,y,z,W,Y,D)=>trim(color,x,h+y,r+z,W,Y,D,yaw);
    block(c,0,0,0,w,height+2.7,7.1);
    block(c,0,height*.5+1.42,0,w+.30,.21,7.38);
    block(night,0,.4,3.575,w-.8,height-.15,.18);
    for(let k=0;k<4;k++)block(k%2?0x4d717d:0x355561,(k-1.5)*(w-.96)/4,.43,3.68,(w-.96)/4-.085,height-.39,.09);
    block(c,0,1.08,3.74,w-.78,.13,.12);
    if(!lite)for(const s of [-1,1])block(glass,w*.5*s,.41,0,.15,height-.41,5.6);
   }
  }
  function arch(x,y,z,w,h,angle,frame=stone,fill=glass){
   const radius=w/2,base=y+h-radius,count=lite?6:10;
   plane(fill,x,(base+y)*.5,z,w,base-y,angle);
   for(let k=0;k<count;k++){
    const p=(j,r)=>local(x+Math.cos(Math.PI*j/count)*r,base+Math.sin(Math.PI*j/count)*r,z,angle);
    face(fill,local(x,base,z,angle),p(k,radius),p(k+1,radius));
    face(k%2?frame:sand,p(k,radius),p(k,radius*1.19),p(k+1,radius*1.19),p(k+1,radius));
   }
   for(const s of [-1,1])plane(frame,x+s*w*.546,(base+y)*.5,z,w*.095,base-y,angle);
   if(!lite)for(const u of [-.25,0,.25])plane(bronze,x+w*u,y+h*.435,z+.012,.042,h*.87,angle);
  }
  function clocktower(){
   angle=.10;
   box(0xbca888,0,10,0,4.91,20,4.71);
   box(0xe9e3d8,0,23.1,0,5.15,7,5.15);
   box(0xfaf2df,0,28.94,0,5.35,5.3,5.35);
   for(const [w,y,h,c] of [[5.36,1.21,2.4,stone],[5.6,19.5,.57,sand],[5.89,20,.43,cream],[5.81,25.17,.54,stone],[6.67,25.64,.52,cream],[5.75,26.38,.26,stone],[6.36,31.48,.31,cream],[6.9,31.77,.23,iron]])box(c,0,y,0,w,h,w);
   for(let i=0;i<4;i++){
    const a=i*TAU/4;
    for(let j=0;j<3;j++)plane(night,0,5.04+j*4.68,2.465,.5,1.13,a);
    if(!lite)for(let k=0;k<21;k++)plane(k%2?0xb7a58d:0xad9b84,0,2.55+k*.79,2.469,4.82,.029,a);
    arch(0,20.72,2.62,2.31,4.18,a,ivory,iron);
    for(const x of [-2.14,2.14])trim(ivory,x,22.58,2.61,.5,4.82,.36,a);
    for(let j=0;j<=9;j++)trim(0x474440,(j-4.5)*.705,26.41,3.19,.079,1.18,.076,a);
    trim(iron,0,26.96,3.19,6.47,.1,.1,a);
    const disc=(color,rad,z)=>put(round,color,...local(0,29.03,z,a),rad,.13,rad,a,Math.PI/2);
    disc(night,3.83,2.77);disc(ivory,3.47,2.88);
    for(let j=0;j<12;j++){
     const t=TAU*j/12;
     trim(coal,1.46*Math.sin(t),29.03+1.46*Math.cos(t),3.01,j%3===0?.14:.093,.33,.06,a,-t);
    }
    trim(iron,-.414,29.29,3.08,.14,1.14,.11,a,.993);
    trim(iron,.53,29.52,3.11,.12,1.54,.11,a,-.835);
   }
   const roof=new T.ConeGeometry(.5,1,4);owned.push(roof);
   put(roof,0x475865,0,33.29,0,9.42,3.1,9.42,Math.PI/4);drum(bronze,0,35,0,.124,1.05);
  }
  function spire(x,z,h,big){
   const d=big?2.47:1.55;
   drum(sand,x,h*.145,z,d*1.36,h*.29);
   drum(cream,x,h*.526,z,d,h*.55);
   for(const f of big?[.45,.58,.705]:[.67]){
    for(const [w,k,c] of [[1.12,-.78,stone],[1.37,-.52,cream],[1.6,-.21,stone],[1.72,.04,ivory],[1.56,.36,sand],[1.63,.69,cream]])
     drum(c,x,h*f+k,z,d*w,.315);
   }
   put(cone,0x405466,x,h*.898,z,d*1.15,h*.214,d*1.15);
   drum(gold,x,h,z,.15,1.54);put(dome,gold,x,h+.68,z,.45,.62,.45);
  }
  function cupola(x,z,y,d){
   drum(cream,x,y,z,d,d*.2);drum(stone,x,y+d*.10,z,d*1.04,.39);
   put(dome,0x5c737d,x,y+d*.11,z,d,d*.86,d);
   drum(bronze,x,y+d*.54,z,.18,d*.18);
   put(dome,gold,x,y+d*.61,z,d*.041,d*.065,d*.041);
   if(d<6)return;
   const cols=lite?12:24;
   for(let i=0;i<cols;i++){
    const a=TAU*i/cols;
    plane(iron,x*Math.cos(a)-z*Math.sin(a),y,x*Math.sin(a)+z*Math.cos(a)+d*.503,d*.049,d*.108,a);
    if(!lite&&d>=12&&i%2===0)for(let j=0;j<5;j++){
     const t=TAU*(j+.5)/24,r=d*.503*Math.cos(t);
     box(0x485c68,x+Math.sin(a)*r,y+d*(.112+.433*Math.sin(t)),z+Math.cos(a)*r,d*.006,.135*d,.083,a,-t);
    }
   }
  }
  function mosque(big){
   angle=big?-.72:.12;
   const w=big?49.5:15.24,h=big?13.5:8.1,n=big?8:4;
   box(0xe1dad0,0,h*.5,0,w,h,w);
   box(stone,0,.54,0,w+.48,1.1,w+.48);
   box(0xb5997a,0,h-.4,0,w+.55,.39,w+.55);
   box(cream,0,h,0,w+1.26,.5,w+1.26);
   if(big){
    for(const s of [-1,1])for(const d of [-1,1]){
     cupola(17*s,17*d,h+.49,14);spire(29*s,29*d,50,true);
    }
    for(const s of [-1,1]){cupola(0,19*s,h+1.48,19.1);cupola(19*s,0,h+1.48,19.1)}
    cupola(0,0,h+4.82,33.7);
   }else{spire(-8.14,-4.88,32.5,false);cupola(0,0,h+.64,13.71)}
   for(let j=0;j<4;j++){
    const a=j*TAU/4,front=j===0||(!big&&j===3);
    const step=w/n;
    for(let i=0;i<n;i++){
     const x=step*(i-(n-1)*.5);
     arch(x,1.15,w*.5+.047,step*.41,h*.55,a,big?ivory:0x995337);
     if(big)arch(x,9,w*.5+.059,step*.34,3.2,a,ivory,night);
     if(!front)continue;
     const r=w*.5+(big?5.7:2.34),c=big?cream:0x995d40;
     arch(x,.5,r-.15,step*.73,big?8.51:5.07,a,c,0x463b32);
     for(const s of [-1,1])trim(cream,x+step*s*.462,big?4.6:2.85,r,step*.079,big?8.8:5.7,.5,a);
     if(big){
      const [cx,,cz]=local(x,0,r-1.6,a);
      put(dome,0x617581,cx,9.3,cz,5.5,4.44,5.5);
     }
     else for(let k=-2;k<=2;k++)trim(k%2?0x547269:0xb26b46,x+k*.62,6.16,r+.1,.33,.33,.26,a,.785);
    }
    if(!front)continue;
    const y=big?9.12:6.55,r=w*.5+(big?3.14:1.4);
    trim(big?ivory:0x805239,0,y,r,w+.84,.42,big?6.6:3.98,a);
    trim(cream,0,y-.34,r,w+.42,.37,big?5.99:3.48,a);
    if(!big)trim(slate,0,y+.23,r,w+1.03,.22,4.06,a);
   }
  }
  const panes=[0x436075,0x557183,0x688393,0x57839a,0x7394a3,0x4e7387];
  function glazed(x,z,y0,y1,w,d,edge,bays,levels){
   const h=y1-y0;
   box(far?0x7491a2:0x345264,x,(y0+y1)/2,z,w,h,d);
   box(edge,x,y1-.21,z,w+.45,.42,d+.45);
   if(far)return;
   for(const s of [-1,1]){
    const floors=lite?Math.max(3,Math.round(levels*.64)):levels;
    for(let i=0;i<floors;i++){
     const y=y0+(i+.52)*h/floors,hp=.78*h/floors;
     box(panes[(i*3+2+s)%6],x,y,z+s*d/2,w-.17,hp,.13);
     box(panes[(i*5+4-s)%6],x+s*w/2,y,z,.13,hp,d-.21);
    }
    const nx=lite?Math.max(3,Math.floor(bays*.64)):bays,nz=Math.max(3,Math.round(nx*d/w));
    for(let i=0;i<=nx;i++)box(edge,x+w*(i/nx-.5),(y0+y1)/2,z+s*(d/2+.11),.16,h,.25);
    for(let i=0;i<=nz;i++)box(edge,x+s*(w/2+.11),(y0+y1)/2,z+d*(i/nz-.5),.25,h,.16);
   }
  }
  function plaza(){
   // TID Tower: circular foot transitioning into a square crown. The sill
   // panels fold in opposite directions from each jamb, catching the sun.
   const N=far?16:lite?24:40,F=far?5:lite?13:22;
   function P(i,y,s=0){
    const a=TAU*i/N+Math.PI/4,u=Math.sin(a),v=Math.cos(a),r=y/H;
    const d=1+r*(1/Math.max(Math.abs(u),Math.abs(v))-1);
    return [u*((14+r*1.6)*d+s),y,v*((13+r*2.7)*d+s)];
   }
   for(let i=0;i<N;i++){
    for(let k=0;k<F;k++){
     const y=H*k/F,h=H/F,Y=y+h;
     face(far?0x8496a0:panes[(i+2*k)%6],P(i,y),P(i+1,y),P(i+1,Y),P(i,Y));
     if(far)continue;
     const r=i%2?.18:.61,s=i%2?.61:.18;
     const a=P(i,y+.05,r),b=P(i+1,y+.05,s),c=P(i+1,y+.21*h,s),d=P(i,y+.21*h,r);
     face(0xd1c9b8,a,b,c,d);
     const top=P(i+(i%2?.17:.83),Y-.06,.43);
     face(i%2?0xb7b8b2:0xe9dfca,d,c,top);
     if(!lite)face(0xd0cec5,P(i,y,.19),P(i+.038,y,.19),P(i+.038,Y,.19),P(i,Y,.19));
    }
    face(slate,P(i,H),P(i+1,H),[0,H,0]);
   }
   if(!far)box(0x757b80,0,H+.95,0,14.4,1.9,16.3);
  }
  function downtown(w,d){
   glazed(0,0,0,H,w,d,0xb0b9ba,20,37);
   // Relief of the Albanian coastline. Each row has a pair of boundary
   // positions in the local 13-bay grid. Projections carry their own glazing.
   const map=[[4,5],[3,7],[3,9],[3,9],[4,10],[4,10],[3,11],[3,11],
    [3,10],[4,10],[3,9],[3,10],[4,8],[4,9],[3,10],[2,11],[2,10],[2,9],[2,7],[2,6],[1,5],[3,6],[4,5]];
   const bay=w/14,height=(H-14)/map.length;
   for(const s of [-1,1]){
    for(let j=0;j<map.length;j+=far?3:1){
     const [a,b]=map[j],y=H-height*(j+.5);
     if(far){
      box(0x97a6ad,(a+b-12)*.5*bay*s,y-height,d*.5*s,(b-a+1)*bay,height*2.78,4.2);continue;
     }
     for(let i=a;i<=b;i+=lite?2:1){
      if((j+2*i)%17===0||(j===1||j===2)&&i===6)continue;
      const span=lite&&i<b?2:1;
      const x=(i-6+(span-1)*.5)*bay*s,n=(j*31+i*59+i*j*7)%7,out=1.16+n*.48;
      const c=[0xb2bcbf,0x6a858d,0x94a9b4,0xb6b8b7,0xa4b9c3][n%5];
      box(c,x,y,(d/2+out*.5)*s,bay*.996*span,height*.988,out+.04);
      const z=(d/2+out+.045)*s;
      box(panes[(n+i)%6],x,y+.16,z,bay*.81*span,height*.73,.084);
      if(!lite)box(0xc5cace,x,y+.16,z+.061*s,.093,height*.74,.089);
     }
    }
   }
   if(!far){
    box(iron,0,8.35,0,w+1.6,.68,d+1.28);
    box(0xc3b6a8,0,6.51,0,w+1.42,.16,d+1.07);
    for(let j=-5;j<=5;j++)for(const s of [-1,1])box(slate,j*5,4,d*.5*s,.53,8,.9);
   }
  }
  function alban(){
   // Four unequal volumes, each narrow at ground level and cantilevering
   // at the crown. The vertical ceramic stripes vary by quarter.
   const colors=[[0x946549,0xd5985b,0xbe8053],[0x007c83,0x38b2ad,0x9cc2b6],
    [0x568b86,0x7dc6bb,0x25736a],[0x315e81,0x247db2,0x6694af]];
   for(let j=0;j<4;j++){
    const sx=j%2?1:-1,sz=j<2?1:-1,h=H*[.81,1,.93,.87][j];
    const c=colors[j],sections=far?3:5;
    for(let k=0;k<sections;k++){
     const base=h*k/sections,top=h*(k+1)/sections,w=10.6+4.4*(k/(sections-1))**1.65;
     box(far?c[2]:0x385964,w*.5*sx,(top+base)*.5,w*.5*sz,w,top-base,w);
     if(far)continue;
     const strips=lite?4:11;
     for(let i=0;i<strips;i++){
      const u=w*(i+.5)/strips,p=(i+2*k+j)%3;
      for(let m=0;m<2;m++){
       const height=(top-base)*.5,y=base+height*(m+.5);
       const material=(i+k+m)%4?c[(p+m)%3]:night;
       box(material,u*sx,y,(w+.052)*sz,.82*w/strips,height-.18,.26);
       box(material,(w+.052)*sx,y,u*sz,.26,height-.18,.82*w/strips);
      }
     }
     for(let i=1;i<=5;i++)box(c[0],w*.5*sx,base+(top-base)*i/5-.17,w*.5*sz,w+.49,.28,w+.49);
    }
   }
  }
  function skyline(){
   const [w,d,yaw]=tower[key];angle=yaw;
   if(key==='downtown')return downtown(w,d);
   if(key==='plaza')return plaza();
   if(key==='alban')return alban();
   if(key==='eyes'){
    glazed(0,0,0,.24*H,w,d,0xaf9273,13,9);
    for(let k=0;k<5;k++){
     const y0=H*(.24+k*.152),y1=y0+.152*H,x=[.7,-1.7,1.2,-2.5,1.7][k];
     glazed(x,11,y0,y1,w-3.1,29,0x826957,13,5);
     glazed(-x,-9,y0,k===4?y1-7:y1,w-5.8,20,0x937763,11,5);
     if(!far){
      box(0x718471,0,y1+.22,23,w*.88,.69,1.81);
      box(0x644a38,x,y0+.64,10,w-2.73,1.21,32.35);
     }
    }
   }else if(key==='arena'){
    glazed(0,0,0,H,w,d,0x742f35,16,24);
    const n=far?5:lite?9:19;
    for(const s of [-1,1])for(let i=0;i<=n;i++){
     const x=w*(i/n-.5),z=d*(i/n-.5),red=i%3?0xac3d3b:0xde5041;
     box(red,x,H*.504,s*(d/2+.58),w/n*.38,.99*H,1.21,.39*s);
     box(red,s*(w/2+.56),H*.504,z,1.18,.99*H,d/n*.38,.27*s);
    }
    box(0x972d32,0,H-1.42,0,w+2.35,2.83,d+2.35);
   }else if(key==='sky'){
    glazed(0,0,0,H-8,w,d,0xa5adac,10,19);
    drum(night,0,H-6.4,0,12,4.3);
    drum(cream,0,H-4.9,0,29,.89);drum(0x416579,0,H-2.53,0,28.2,4.08);
    drum(0xbfc6bf,0,H-.22,0,30.5,.71);drum(iron,0,H+1.5,0,7,3.8);
    drum(0x8e8d86,0,H+6.5,0,.35,11.8);
    if(!far)for(let i=0;i<22;i++)trim(ivory,0,H-2.62,14,.12,4.38,.26,i*TAU/22);
   }else{
    glazed(0,0,0,H-2,w,d,0x6e817d,9,15);
    box(slate,0,H-1,0,w+.57,2,d+.6);
    for(const s of [-1,1]){
     box(0x429daf,0,H*.52,s*d*.489,w*.48,H*.91,1.83);
     for(const x of [-1,1])box(0xc0c6c7,x*w*.253,H*.52,s*d*.514,.4,H*.91,1.29);
     for(let j=0;j<14;j+=far?3:1)box(iron,0,H*(j+1.35)/16,s*d*.536,w*.49,.3,.28);
    }
   }
  }
  function civic(){
   if(key==='kultura'){
    // The white colonnade of the opera house faces Skanderbeg Square.
    angle=-1.38;
    box(0xcaac96,0,H*.5,-4,88,H,70);
    box(cream,0,H*.65,-10,41,H*.87,45);
    box(0x544238,0,H*.5,33,87,H*.85,8.12);
    for(let j=-9;j<=9;j++){
     const x=j*4.52;
     box(0xfee8c9,x,11.4,39,1.25,18.3,1.84);
     if(!lite)box(0xccb59b,x-.41,11.4,40.02,.16,18.41,.2);
     if(j===9)continue;
     for(let k=0;k<=2;k++)plane(k?0x445661:night,x+2.26,5.23+k*5,37.14,3.75,4.87);
    }
    for(let j=0;j<9;j++)box(j%2?0xb39284:0xdaafa6,0,1.94-.22*j,39+j*.68,86,.27,.87);
    box(cream,0,20.72,31,89,3.18,19.5);
    box(0xc4b49f,0,22.53,31,89.9,.46,19.95);
    label('O P E R A',20.85,40.87,34,'#ac1632');mast(0,22.7,36,7);
   }else if(key==='bank'){
    angle=1.75;
    box(0xad5437,0,H*.5,-2,49,H,41);
    for(let i=-6;i<=6;i++){
     const a=i*.068;
     const arc=(c,y,z,w,h,d)=>box(c,Math.sin(a)*(z+37),y,Math.cos(a)*(z+37)-37,w,h,d,a);
     arc(0xc67553,H*.5,19,4.2,H,9.3);
     if(Math.abs(i)>1){
      for(const y of [4.1,10.22])arc(iron,y,23.72,2.18,4.16,.19);
      arc(cream,7.3,23.9,.1,10.31,.1);
     }
     arc(sand,.47,19.2,4.39,.95,9.5);arc(cream,H-.71,19,4.48,1.37,9.77);
    }
    box(ivory,0,8.21,23.4,15.88,16.4,2.02);
    box(night,0,6.13,24.53,9.42,12.4,.33);
    for(let i=-3;i<=3;i++)if(i)box(cream,i*2.18,6.8,24.85,.54,13.7,1.2);
    label('BANKA E SHQIPËRISË',14.46,24.53,14.5);mast(-7,1,25.9,12);
   }else{
    // Bowed glass atrium and continuous storey bands.
    angle=.33;
    box(0x454451,0,H*.5,-6,91,H,47);
    const panels=lite?15:31;
    const pt=(t,y,r=0)=>[91*t-45.5,y,28-8*Math.sin(t*TAU-.7)+r];
    for(let i=0;i<panels;i++){
     const u=i/panels,v=(i+1)/panels;
     for(let j=0;j<8;j++){
      const y=j*H/8,h=(j+1)*H/8;
      face(panes[(i+j*3)%6],pt(u,y),pt(v,y),pt(v,h),pt(u,h));
      face(0xd2c7af,pt(u,h-.54,.12),pt(v,h-.54,.12),pt(v,h,.12),pt(u,h,.12));
     }
     face(0x635e65,pt(u,H),pt(v,H),[91*v-45.5,H,17.1],[91*u-45.5,H,17.1]);
     const [x,y,z]=pt(u,H*.5);box(slate,x,y,z,.13,H,.28);
    }
    for(const s of [-1,1])box(0x484055,s*45.49,H/2,23,.39,H,21);
    box(0x422c2a,0,H-4,30,31,4,10.2);
    label('T O P T A N I',H-4,35.22,29,'#fff6dd');
   }
  }
  if(key==='kuvendi')entrance();
  else if(key==='piramida')pyramid();
  else if(key==='sahati')clocktower();
  else if(key==='namazgja'||key==='ethem')mosque(key==='namazgja');
  else if(tower[key])skyline();
  else civic();
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(idx);geo.computeBoundingSphere();
  const mesh=new T.Mesh(geo,far||new T.MeshLambertMaterial({vertexColors:true}));
  mesh.name=far?key+' · orizzonte':key;mesh.receiveShadow=!lite;
  if(group)group.add(mesh);
  const pivotNode=group||mesh;
  pivotNode.position.set(b.x,0,b.z);pivotNode.rotation.y=angle;
  for(const g of [cube,round,dome,cone,...owned])g.dispose();
  return mesh;
 }
 decor.addBuilding=function({THREE:T,group,building:b,quality}){
  if(!keys.has(b.landmark))return false;
  assemble(T,b,group,quality==='minimal'||quality==='low',null);
  return true;
 };
 decor.addSkyline=function(T,b,material){
  if(!Object.prototype.hasOwnProperty.call(tower,b.landmark))return null;
  return assemble(T,b,null,true,material);
 };
})(typeof window==='undefined'?globalThis:window);
