/* Ultimo Turno — load paths between destructible storeys.
 * Only missing structural bays are replicated. Fracture animation and rubble are local.
 * The ground slab is deliberately absent from the load graph. */
(function(host){
'use strict';
function create(env){
 const {T,kind,W,D,H,count,batches,panels,props,solids,slabs,doors,verticalRefs,verticalSolids}=env;
 const parliament=kind==='parliament',ship=kind==='ship';
 const length=D+(env.front??D);
 const nx=Math.ceil(2*W/3),nz=Math.ceil(length/3),dx=2*W/nx,dz=length/nz,N=nx*nz;
 const grid={nx,nz,dx,dz,x0:-W,z0:-D},clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
 const ix=x=>clamp(Math.floor((x+W)/dx),0,nx-1),iz=z=>clamp(Math.floor((z+D)/dz),0,nz-1);
 const level=y=>parliament?+(y>=6.8):clamp(Math.floor((y+.34)/H),0,count);
 const cells=Array.from({length:N*(count+1)},(_,i)=>{
  const u=i%nx,v=Math.floor(i/nx)%nz,k=Math.floor(i/N);
  return {i,u,v,k,x:(u+.5)*dx-W,z:(v+.5)*dz-D,score:0,load:false,lost:false,at:Infinity,
   refs:[],solids:[],strips:[],props:[],doors:[],nodes:[],sites:[],hull:null,anchors:[],rays:[]};
 });
 const at=(x,k,z)=>cells[k*N+iz(z)*nx+ix(x)];
 const gone=(x,y,z)=>at(x,level(y),z).lost;
 const fx=host.UTCollapseFX?.create({T,root:env.root,kind,ground:env.ground,low:env.low,onCollapse:env.onCollapse});
 const key=r=>r.k+'|'+r.key+'|'+r.index,owned=new Set(),children=new Map();
 let time=0,broken=0,ruins=false,cache=null,pending=[],nextImpact=0;
 const damaged=new Set(),base=[],dirtyPanels=new Set(),dirtyBounds=new Set();
 function parts(x1,x2,z1,z2,sliceX,sliceZ,fn){
  const u=ix(x1+.00001),v=iz(z1+.00001);
  const a=sliceX?ix(x2-.00001):u,b=sliceZ?iz(z2-.00001):v;
  for(let i=u;i<=a;i++)for(let j=v;j<=b;j++){
   const l=i===u?x1:i*dx-W,r=i===a?x2:(i+1)*dx-W;
   const f=j===v?z1:j*dz-D,t=j===b?z2:(j+1)*dz-D;
   if(r>l&&t>f)fn((l+r)*.5,(f+t)*.5,r-l,t-f);
  }
 }
 // Only split long runs of static scenery. Keep original IDs for doors, panel
 // perforations, local floor holes and the publisher's hand-built objects.
 for(const P of panels){
  owned.add(key(P.body));owned.add(key(P.trim));
  let last=null;
  for(let c=0;c<P.cols;c++){
   const u=P.a+P.cw*(c+.5),b=at(P.along?u:P.fix,P.k,P.along?P.fix:u);
   if(last!==b){b.strips.push({P,first:c,end:c+1});last=b}
   else b.strips[b.strips.length-1].end=c+1;
   if(P.h>H*.46)b.load=true;
  }
 }
 for(const p of props){
  for(const r of p.instanceRefs)owned.add(key(r));
  const q=p.bounds,ref=p.instanceRefs[0],m=ref&&batches[ref.k].get(ref.key)[ref.index][0].elements;
  if(!q&&!m)continue;
  const x=q?(q.x1+q.x2)*.5:m[12],z=q?(q.z1+q.z2)*.5:m[14];
  at(x,p.k,z).props.push(p);
 }
 for(const d of doors)at(d.x,level(d.y),d.z).doors.push(d);
 for(const q of solids){
  if(q.prop||q.panel||verticalSolids.has(q))continue;
  const w=q.x2-q.x1,d=q.z2-q.z1,h=q.y2-q.y1;
  const k=level(q.y1+.01),pieces=[];
  parts(q.x1,q.x2,q.z1,q.z2,w>1.55,d>1.55,(x,z,w,d)=>{
   const b=q.rigidAnchor?at(q.rigidAnchor.x,k,q.rigidAnchor.z):at(x,k,z);
   if(q.rigidAnchor)q.bay=b.i;
   const part={x1:x-w/2,x2:x+w/2,z1:z-d/2,z2:z+d/2,y1:q.y1,y2:q.y2};
   pieces.push(part);b.solids.push({q,part,pieces});
   if(q.wallAlong!==undefined||h>H*.60||q.sectorGate)b.load=true;
  });
 }
 // Exact footprints for the falling pieces. The ceiling and walking surface
 // above it have a shared body, even if the original art uses two meshes.
 for(const s of slabs){
  if(s.y2<2.1)continue;
  const k=level(s.y2);if(!k)continue;
  parts(s.x1,s.x2,s.z1,s.z2,true,true,(x,z,w,d)=>{
   const b=at(x,k,z),q=b.hull||(b.hull={x1:Infinity,x2:-Infinity,z1:Infinity,z2:-Infinity,y1:Infinity,y2:-Infinity});
   q.x1=Math.min(q.x1,x-w/2);q.x2=Math.max(q.x2,x+w/2);
   q.z1=Math.min(q.z1,z-d/2);q.z2=Math.max(q.z2,z+d/2);
   q.y1=Math.min(s.y1,q.y1);q.y2=Math.max(s.y2,q.y2);
  });
 }
 for(let k=0;k<batches.length;k++)for(const [name,list] of batches[k]){
  if(k===count)continue; // horizon, outside the playable footprint
  const n=list.length,box=name.startsWith('box:'),type=name.split(':')[1];
  for(let i=0;i<n;i++){
   const original={k,key:name,index:i},id=key(original);
   if(owned.has(id)||verticalRefs.has(id))continue;
   const anchor=list[i].rigidAnchor;
   const [matrix,color]=list[i],m=matrix.elements,x=m[12],y=m[13],z=m[14];
   const w=Math.abs(m[0])+Math.abs(m[4])+Math.abs(m[8]),h=Math.abs(m[1])+Math.abs(m[5])+Math.abs(m[9]),
    d=Math.abs(m[2])+Math.abs(m[6])+Math.abs(m[10]);
   if(y+h*.5<.009||type==='grass'||type==='street')continue;
   const upright=box&&Math.abs(m[1])+Math.abs(m[2])+Math.abs(m[4])+Math.abs(m[6])+Math.abs(m[8])+Math.abs(m[9])<.00001;
   const pipe=name.startsWith('cyl:')&&d>4&&Math.abs(m[6])>d-.001;
   const slab=box&&h<=.34&&y>2.1&&(Math.abs(y-(k+1)*H+.202)<.003||
    Math.abs(y-k*H+.085)<.003||parliament&&y>6.8&&Math.abs(h-.32)<.01);
   const storey=slab?level(y):Math.min(k,count-1);
   let first=true;
   parts(x-w/2,x+w/2,z-d/2,z+d/2,upright&&(slab||w>1.55),pipe||upright&&(slab||d>1.55),(cx,cz,cw,cd)=>{
    let index=i;
    if(!first){index=list.length;(children.get(id)||children.set(id,[]).get(id)).push({k,key:name,index})}
    if(!first||Math.abs(cx-x)+Math.abs(cz-z)>.00001){
     const ms=matrix.clone();ms.elements[12]=cx;ms.elements[14]=cz;
     if(pipe)ms.elements[6]*=cd/d;
     else{ms.elements[0]*=cw/w;ms.elements[10]*=cd/d}
     list[index]=[ms,color];
    }
    first=false;
    const hanging=!slab&&y>H*(storey+1)-.55&&h<.55&&!ship;
    const b=anchor?at(anchor.x,storey,anchor.z):at(cx,hanging&&at(cx,storey+1,cz).hull?storey+1:storey,cz);
    const ref={k,key:name,index};
    b.refs.push({ref,x:cx,y,z:cz,w:cw,h,d:cd,color,type,slab,anchor});
    if(!slab&&upright&&h>H*.78&&type!=='glass')b.load=true;
    // Unregistered scenery (trim, shelves, ceiling fittings) can also
    // receive direct hits. Soft effects and paper-thin floor decals cannot.
    if(!slab&&!(parliament&&h>.319&&h<.321&&y<1.6)&&y>.06&&h>.045&&cw*cd*h>.008&&type!=='lampPool'&&type!=='glow'&&(upright||name.startsWith('cyl:'))){
     b.rays.push({x1:cx-cw/2,x2:cx+cw/2,y1:y-h/2,y2:y+h/2,z1:cz-cd/2,z2:cz+cd/2,ref,tint:color,bay:b.i});
    }
   });
  }
 }
 const anchors=Array.from({length:count},()=>[]);
 for(const b of cells)if(b.load&&b.k<count){anchors[b.k].push(b);if(!b.k&&(kind==='empty'||cells[b.i+N]?.hull||parliament))base.push(b)}
 const dist2=(a,b)=>(a.u-b.u)**2+(a.v-b.v)**2;
 // A slab spans to its local supports. Record its initial load distribution
 // once so unsupported wings cannot magically transfer to the opposite facade.
 for(const b of cells)if(b.k&&b.hull){
  const pool=anchors[b.k-1].filter(a=>!env.district||env.district(a.z)===env.district(b.z)).sort((a,c)=>dist2(b,a)-dist2(b,c));
  if(!pool.length)continue;
  const limit=dist2(pool[0],b)+3.5;
  for(const a of pool.slice(0,8)){
   const r=dist2(b,a);if(r>limit)break;
   b.anchors.push({a,weight:1/(.4+r)});
  }
 }
 const rayCells=cells.filter(b=>b.rays.length);
 function trace(from,to,near,entry){
  let solid=null;
  for(const b of rayCells){
   if(b.lost)continue;
   if(b.x+dx<Math.min(from.x,to.x)||b.x-dx>Math.max(from.x,to.x)||
      b.z+dz<Math.min(from.z,to.z)||b.z-dz>Math.max(from.z,to.z))continue;
   for(const q of b.rays){
    const t=entry(from,to,q);
    if(t>=near-.002||t<0||!env.visible(q.ref))continue;
    near=t;solid=q;
   }
  }
  return solid?{t:near,solid}:null;
 }
 function bindNodes(nodes,lights){
  for(const node of nodes){
   const {x,y,z}=node.position;
   at(x,level(y),z).nodes.push(node);
  }
  for(const L of lights){
   const b=at(L.x,L.k+1,L.z);
   (b?.hull?b:at(L.x,L.k,L.z)).sites.push(L);
  }
 }
 function schedule(b,delay,x,z){
  if(!b||b.lost||b.at<=time+delay)return;
  if(!Number.isFinite(b.at))pending.push(b);
  b.at=time+delay;
  const length=Math.hypot(x,z);
  b.dx=length>.001?x/length:1;b.dz=length>.001?z/length:0;
 }
 function hurt(b,n,x,z){
  if(b.lost)return;
  b.score+=n;
  if(b.score>=1)schedule(b,0,x,z);
 }
 function hit(q,force){
  if(!q||q.kind==='flag'||q.kind==='prop'||q.kind==='door')return;
  const p=q.point;
  if(!p||q.kind==='slab'&&q.solid?.y2<=.01)return;
  const k=q.solid?.panel?.k??level(q.kind==='slab'?q.solid.y2:q.solid?.y1??p.y);
  const b=q.solid?.bay!==undefined?cells[q.solid.bay]:at(p.x,k,p.z);
  hurt(b,force*(q.kind==='slab'?.72:1),b.x||-q.normal?.x||1,b.z||-q.normal?.z||0);
 }
 function blast(p,power){
  const radius=2.9*power;
  if(!(radius>0))return;
  for(const b of cells){
   if(b.lost)continue;
   if(!b.hull&&!b.load&&!b.refs.length&&!b.solids.length&&!b.nodes.length&&!b.props.length&&!b.doors.length)continue;
   const x=Math.max(0,Math.abs(b.x-p.x)-dx/2),z=Math.max(0,Math.abs(b.z-p.z)-dz/2);
   const y=b.k===count&&!b.load?(b.hull?.y1??H*b.k)-p.y:
    p.y-clamp(p.y,b.k*H,(b.k+1)*H-.22);
   const r=Math.hypot(x,y,z);
   if(r<radius)hurt(b,1.34*power*(1-r/radius),p.x-b.x,p.z-b.z);
  }
 }
 function checkPanel(P){
  // A cut that completely severs the lower portion must remove the support
  // even when the last impact was a small one.
  if(P.lost)damaged.add(P);
 }
 function scanCuts(){
  for(const b of cells)if(!b.lost)for(const {P,first,end} of b.strips){
   if(!damaged.has(P))continue;
   const n=end-first;if(n<3&&n<P.cols)continue;
   for(let r=0;r<P.rows*.45;r++){
    let left=0;
    for(let i=r*P.cols+first;i<r*P.cols+end;i++)left+=P.alive[i];
    if(left<=n*.12){schedule(b,0,b.x,b.z);break}
   }
  }
  damaged.clear();
 }
 function solve(origin){
  const flatten=base.length&&base.every(a=>a.lost)&&(!env.district||anchors[0].every(a=>a.lost));
  for(const b of cells){
   if(b.lost||!b.k&&!flatten)continue;
   const under=cells[b.i-N];
   const dist=Math.sqrt(dist2(origin,b));
   if(flatten){
    schedule(b,.028*dist+.065*b.k,origin.dx,origin.dz);continue;
   }
   if(under?.lost){
    schedule(b,.065,under.dx,under.dz);continue;
   }
   if(!b.hull||!b.anchors.length)continue;
   let lost=0,total=0,x=0,z=0;
   for(const {a,weight} of b.anchors){
    total+=weight;
    if(a.lost){lost+=weight;x+=(a.x-b.x)*weight;z+=(a.z-b.z)*weight}
   }
   if(lost/total>=.56){
    // Pivot at the sound edge. The failed bearings define the downhill side.
    schedule(b,.09+Math.min(.44,.07*dist),x||origin.dx*.01,z||origin.dz*.01);
   }
  }
 }
 // Determine the unsupported side from the same structural map on host
 // and guest. Adjacent healthy floor edges act as temporary hinges.
 function tilt(b){
  let x=0,z=0;
  if(b.hull){
   for(const {a,weight} of b.anchors)if(!a.lost){
    x+=(b.x-a.x)*weight;z+=(b.z-a.z)*weight;
   }
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    if(!i&&!j||b.u+i<0||b.u+i>=nx||b.v+j<0||b.v+j>=nz)continue;
    const edge=cells[b.i+i+j*nx];
    if(edge.hull&&!edge.lost){x-=i/(i*i+j*j);z-=j/(i*i+j*j)}
   }
   if(Math.hypot(x,z)<.02){
    const lower=cells[b.i-N];
    if(lower?.lost){x=lower.dx;z=lower.dz}
   }
  }
  if(Math.hypot(x,z)<.02){
   // A multi-bay shear without an immediate hinge still tips away
   // from the centre of the remaining supports.
   const standing=anchors[Math.max(0,b.k-(b.hull?1:0))];
   if(standing)for(const a of standing)if(!a.lost){x+=b.x-a.x;z+=b.z-a.z}
  }
  const r=Math.hypot(x,z);
  if(r>.001){b.dx=x/r;b.dz=z/r}
 }
 // The baked matrices never change when hide() removes a collision owner.
 // Snapshot those matrices, including their original tint, before detaching.
 function surface(ref,matrix){
  if(!ref)return;
  const source=env.instanceMesh?.(ref),row=batches[ref.k]?.get(ref.key)?.[ref.index];
  if(!source||!row)return;
  return {source,key:ref.key.split(':',2).join(':'),matrix:matrix||row[0],color:new T.Color(row[1])};
 }
 function face(ref,x,y,z,w,h,d){
  return surface(ref,new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
 }
 function strip(P,first,end){
  const start=P.a+P.cw*first,stop=P.a+P.cw*end,skin=[];
  // Reuse the surviving rectangles computed for collision by the last
  // perforation. This keeps holes, the baseboard and the exact opening.
  for(const a of P.solid.parts||[P.solid]){
   const l=Math.max(start,P.along?a.x1:a.z1),r=Math.min(stop,P.along?a.x2:a.z2);
   if(r-l<.0001)continue;
   const u=(l+r)/2,x=P.along?u:P.fix,z=P.along?P.fix:u;
   skin.push(face(P.body,x,(a.y1+a.y2)*.5,z,P.along?r-l:P.thick,a.y2-a.y1,P.along?P.thick:r-l));
   if(a.y1<=P.y0+.001){
    const h=P.converted?P.ch:.075;
    skin.push(face(P.trim,x,P.y0+(P.converted?h*.5:.1),z,P.along?r-l:P.thick+.052,h,P.along?P.thick+.052:r-l));
   }
  }
  return skin;
 }
 // Keep adjoining pieces together, so narrow details like rail posts,
 // facade sills and piping aren't converted to individual plain blocks.
 function assemblies(b,drop){
  const cargo=new Map(),groups=[],plate=[];
  for(const a of b.refs){
   if(!env.visible(a.ref))continue;
   const {anchor,x,y,z,w,h,d}=a;
   if(anchor){
    let items=cargo.get(anchor);
    if(!items){items=[];cargo.set(anchor,items)}
    items.push(a);continue;
   }
   if(a.slab||b.hull&&y-h/2>=b.hull.y1-.52&&y+h/2<=b.hull.y2+1.3&&
      (h<.17||Math.min(w,d)<.13)){
    plate.push(a);continue;
   }
   if(a.type==='lampPool')continue;
   const l=x-w/2,r=x+w/2,f=z-d/2,t=z+d/2,lo=y-h/2,hi=y+h/2;
   let group=groups.find(g=>l<g.r+.18&&r>g.l-.18&&f<g.t+.18&&t>g.f-.18&&lo<g.hi+.22&&hi>g.lo-.22);
   if(!group){
    group={l,r,f,t,lo,hi,dominant:a,volume:0,skin:[]};groups.push(group);
   }
   group.skin.push(surface(a.ref));
   if(w*h*d>group.volume){group.dominant=a;group.volume=w*h*d}
   group.l=Math.min(group.l,l);group.r=Math.max(group.r,r);
   group.f=Math.min(group.f,f);group.t=Math.max(group.t,t);
   group.lo=Math.min(group.lo,lo);group.hi=Math.max(group.hi,hi);
  }
  if(b.hull&&plate.length){
   const s=b.hull,w=s.x2-s.x1,d=s.z2-s.z1;
   const top=plate.find(a=>a.type.startsWith('floor_'))||plate[0];
   drop('slab',(s.x1+s.x2)/2,(s.y1+s.y2)/2,(s.z1+s.z2)/2,w,Math.max(.15,s.y2-s.y1),d,
    top.color,ship?'metal':top.type,plate.map(a=>surface(a.ref)));
  }
  for(const [a,items] of cargo){
   const center=items[0];
   drop(a.d>1?'prop':'wall',a.x,center.y,a.z,a.w,a.h,a.d,center.color,'metal',
    items.map(item=>surface(item.ref)),null,a.angle);
  }
  for(const g of groups){
   const {l,r,f,t,lo,hi,dominant:a,skin}=g;
   drop(hi-lo>1.3?'wall':'prop',(l+r)/2,(lo+hi)/2,(f+t)/2,r-l,hi-lo,t-f,a.color,a.type,skin);
  }
 }
 function collapse(b,animate,replica){
  let order=0;
  const drop=(kind,x,y,z,w,h,d,color,material,skin,node,yaw=0)=>{
   if(animate&&(w*h*d>.005||node))fx?.drop({x,y,z,w,h,d,color,material,kind,skin,node,yaw,dx:b.dx,dz:b.dz,seed:9173*(b.i+1)+ ++order});
  };
  if(animate&&fx)assemblies(b,drop);
  if(b.hull){
   const s=b.hull;
   const lower=cells[b.i-N];
   if(!replica&&lower&&!lower.lost&&!lower.load){
    // Impact on unsupported contents, timed to the fall of the slab.
    schedule(lower,Math.sqrt(2*Math.max(.1,s.y1-lower.k*H)/9.81)+.12,b.dx,b.dz);
   }
  }
  for(const {P,first,end} of b.strips){
   let removed=0;
   for(let r=0;r<P.rows;r++)for(let i=r*P.cols+first;i<r*P.cols+end;i++){
    if(P.alive[i]){P.alive[i]=0;P.lost++;removed++}
   }
   if(!removed)continue;
   const w=(end-first)*P.cw,u=P.a+(first+end)*.5*P.cw;
   drop('wall',P.along?u:P.fix,P.y0+P.h/2,P.along?P.fix:u,P.along?w:P.thick,P.h,P.along?P.thick:w,
    P.color,P.finish,animate?strip(P,first,end):null);
   dirtyPanels.add(P);
  }
  for(const entry of b.solids){
   const {q,part}=entry;part.gone=true;
   dirtyBounds.add(entry);
  }
  for(const q of b.props){
   const a=q.bounds;
   if(animate&&!q.destroyed&&a)drop('prop',(a.x1+a.x2)/2,(a.y1+a.y2)/2,(a.z1+a.z2)/2,
    a.x2-a.x1,a.y2-a.y1,a.z2-a.z1,q.tint??0x88664f,q.materialType,q.instanceRefs.map(ref=>surface(ref)),q.meshRoot);
   env.removeProp(q);
  }
  for(const d of b.doors)for(const l of d.leaves)if(!l.broken){
   const yaw=l.pivot.rotation.y;
   drop('wall',l.px+Math.cos(yaw)*l.lw/2,d.y+1.15,l.pz-Math.sin(yaw)*l.lw/2,l.lw,2.3,.105,
    l.tone,l.wood?'wood':'metal',null,l.pivot,yaw);
   env.removeDoor(l);
  }
  for(const {ref} of b.refs)if(env.visible(ref))env.hide(ref);
  for(const node of b.nodes){
   if(animate&&node.visible){
    const {x,y,z}=node.position;
    drop('prop',x,y,z,.95,.32,.045,node.material?.color??0x917d65,'metal',null,node);
   }
   node.visible=false;
  }
  for(const L of b.sites)L.destroyed=true;
 }
 function commit(batch,replica){
  if(!batch.length)return;
  // Hide geometry first, then rebuild the exact collision strips only once
  // per affected panel and frame, including rays and walking bounds.
  cache=null;
  for(const b of batch){b.lost=true;broken++}
  const instant=replica&&batch.length>64;
  for(const b of batch){tilt(b);collapse(b,!instant,replica)}
  for(const {q,pieces} of dirtyBounds){
   q.parts=pieces.filter(p=>!p.gone);
   if(!q.parts.length)q.destroyed=true;
  }
  dirtyBounds.clear();
  for(const P of dirtyPanels)env.rebuild(P);
  dirtyPanels.clear();
  const origin=batch[0];
  if(!replica)solve(origin);
  ruins=broken===cells.length;
  env.refresh();
  // On reconnect, seed resting rubble without replaying the entire history.
  if(instant)for(const b of batch)if(b.hull||b.load||b.props.length||b.strips.length){
   fx?.restore?.(b.x,b.k*H,b.z,dx,dz,b.i+1);
  }
  if(!env.onCollapse&&time>=nextImpact&&batch.length<48){
   const q=batch.find(b=>b.hull||b.load);
   if(q){env.noise(q.x,q.k*H,q.z);nextImpact=time+.14}
  }
 }
 function update(dt,replica){
  time+=dt;
  if(!replica){
   if(damaged.size)scanCuts();
   if(pending.length){
    const batch=[],left=[];
    for(const b of pending)(b.at<=time?batch:left).push(b);
    pending=left;commit(batch,false);
   }
  }
  fx?.update(dt);
 }
 function encode(){
  if(cache!==null)return cache;
  let s='';
  for(let i=0;i<cells.length;i+=4){
   let v=0;
   for(let j=0;j<4;j++)if(cells[i+j]?.lost)v|=1<<j;
   s+=v.toString(16);
  }
  return cache=s;
 }
 function valid(s){
  const n=cells.length%4;
  return typeof s==='string'&&s.length===Math.ceil(cells.length/4)&&/^[0-9a-f]+$/.test(s)&&
   (!n||parseInt(s[s.length-1],16)<1<<n);
 }
 function apply(s){
  if(s===cache||!valid(s))return;
  const batch=[];
  for(const b of cells)if(!b.lost&&(parseInt(s[b.i>>2],16)&(1<<(b.i&3)))){
   b.dx=b.x;b.dz=b.z;batch.push(b);
  }
  commit(batch,true);encode();
 }
 function stats(){
  return {broken,total:cells.length,loads:base.length,standing:base.filter(b=>!b.lost).length,
    fallenSlabs:cells.filter(b=>b.hull&&b.lost).length,queued:pending.length,...fx?.stats()};
 }
 function drop(spec){
  if(spec.ref)spec.skin=[face(spec.ref,spec.x,spec.y,spec.z,spec.w,spec.h,spec.d)];
  fx?.drop(spec);
 }
 return {grid,gone,hit,drop,blast,trace,bindNodes,checkPanel,update,encode,apply,valid,stats,
  children:r=>children.get(key(r)),get active(){return broken>0},get ruins(){return ruins},dispose:()=>fx?.dispose()};
}
host.UTDemolition={create};
})(typeof window==='undefined'?globalThis:window);
