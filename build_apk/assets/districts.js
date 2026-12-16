/* World-space adapter for the two contiguous 52 m districts. Meshes, hits,
 * decals and sleeping debris use the same arena coordinates as the old maps. */
(function(host){
 'use strict';
 function build(a){
  const {kind,H,route:{Z},paint,STONE,ground,slabs,box,shape,solidBox,addSolid,zone,sign,registerProp}=a;
  const banks=[[],[]],rooms=[[],[]];
  const range=(t1,t2)=>[Math.min(Z(t1),Z(t2)),Math.max(Z(t1),Z(t2))];
  const api={
   kind,H,
   parkedCar:(x,t,color,dir,hp)=>a.parkedCar?.(x,Z(t),color,Z(t+dir)-Z(t),hp),
   lamp:(x,y,t,label)=>a.lamp(x,y,Z(t),label),
   ground(x1,x2,t1,t2,c,type='plaster'){
    const [z1,z2]=range(t1,t2);
    paint(0,x1,x2,z1,z2,STONE);ground(0,x1,x2,z1,z2,c,type);
   },
   roof(x1,x2,t1,t2,c){
    const [z1,z2]=range(t1,t2),cy=H-.202;
    box(0,c,(x1+x2)/2,cy,(z1+z2)/2,x2-x1,.064,z2-z1);
    slabs.push({x1,x2,z1,z2,y1:cy-.032,y2:cy+.032,k:0,broken:false});
   },
   shape:(geo,type,c,x,y,t,w,h,d,rx=0,ry=0,rz=0)=>shape(0,geo,type,c,x,y,Z(t),w,h,d,rx,ry,rz),
   box:(c,x,y,t,w,h,d,type='matte',yaw=0,roll=0,pitch=0)=>shape(0,'box',type,c,x,y,Z(t),w,h,d,pitch,yaw,roll),
   block:(c,x,y,t,w,h,d,type='matte')=>solidBox(0,c,x,y,Z(t),w,h,d,type),
   cyl:(c,x,y,t,w,h,d=w,type='matte')=>a.cyl(0,c,x,y,Z(t),w,h,d,type),
   post(c,x,y,t,w,h,d=w,type='matte'){
    a.cyl(0,c,x,y+h*.5,Z(t),w,h,d,type);
    return addSolid(x,y,Z(t),w,h,d);
   },
   sign:(title,x,y,t,angle=0,width=2)=>sign(0,title,x,y,Z(t),angle,width),
   zone(name,x1,x2,t1,t2,covered=false){
    const room=zone(0,name,x1,x2,...range(t1,t2),covered);
    room.sector='A';rooms[+(t1+t2>=104)].push(room);
   },
   spawn(x,t){banks[+(t>=52)].push({x,y:0,z:Z(t)})},
   wall:(axis,x1,x2,fix,c,h=H-.1,thick=.16,finish='plaster')=>axis==='x'?
    a.wall(0,'x',x1,x2,Z(fix),c,h,thick,finish):a.wall(0,'z',...range(x1,x2),fix,c,h,thick,finish),
   glass:(c,x,y,t,w,h,d)=>a.glassPane(0,c,x,y,Z(t),w,h,d),
   plant:(x,t)=>a.plant(0,x,Z(t)),
   prop:(material,hp,fn)=>registerProp(0,hp,material,null,fn)
  };
  (kind==='house'||kind==='ship'?host.UTCoast:host.UTCapital).build(api);
  // Render the visible destination posts in the same instanced batches.
  for(const [index,list] of banks.entries())for(const p of list){
   p.label=rooms[index].find(r=>p.x>=r.x1&&p.x<=r.x2&&p.z>=r.z1&&p.z<=r.z2)?.name||'Accesso';
  }
  return {banks,rooms};
 }
 host.UTDistricts={build};
})(typeof window==='undefined'?globalThis:window);
