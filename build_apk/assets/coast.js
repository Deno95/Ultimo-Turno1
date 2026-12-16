/* Ultimo Turno 2.4 | Waterfront and engine decks.
 * The two joined stretches use metres along the route (t), with no physics
 * seam at the checkpoint. All solid props and fixtures use the world batches. */
(function(host){
 'use strict';
 function build({kind,H,lamp:illuminate,ground,box,block,cyl,post,shape,sign,zone,spawn,wall,glass,plant,prop,roof,parkedCar}){
  const PI=Math.PI,half=PI/2,sides=[-1,1],ship=kind==='ship';
  const steel='#2a404b',ink='#192735',rail='#778a89',ivory='#efe3bf',gold='#e2a339',
    rust='#bc5530',sea='#197676',amber='#ffca6c',ice='#9ae8fa',red='#ff5938';
  const metal=(c,x,y,t,w,h,d)=>box(c,x,y,t,w,h,d,'metal');
  const lit=(c,x,y,t,w,h,d)=>box(c,x,y,t,w,h,d,'glow');
  const line=(c,x,t,w,d,yaw=0)=>box(c,x,.004,t,w,.006,d,'matte',yaw);
  const drum=(c,x,y,t,w,h)=>cyl(c,x,y,t,w,h,w,'metal');
  const alongT=(c,x,y,t,w,len)=>shape('cyl','metal',c,x,y,t,w,len,w,half);
  const alongX=(c,x,y,t,w,len)=>shape('cyl','metal',c,x,y,t,w,len,w,0,0,half);
  const ring=(c,x,y,t,r)=>shape('ring','metal',c,x,y,t,r,r,r);
  // Two endpoint beams for visible outriggers, cables and braces.
  function brace(c,x0,y0,x1,y1,t,gauge,depth=gauge){
   const dx=x1-x0,dy=y1-y0;
   shape('box','metal',c,(x0+x1)/2,(y0+y1)/2,t,Math.hypot(dx,dy),gauge,depth,0,0,Math.atan2(dy,dx));
  }
  function path(points){for(const [x,t] of points)spawn(x,t)}
  function drumRack(x,t,c){
   for(const s of sides)prop('metal',66,()=>{
    const u=x+.34*s;
    post(c,u,0,t,.64,.94,.64,'metal');
    for(const y of [.05,.34,.64,.93])drum(steel,u,y,t,.66,.04);
    drum(ivory,u,.48,t,.65,.1);
    drum(ink,u+.16,.97,t,.12,.042);
   });
  }
  function crate(x,t,high=false){
   const h=high?1.98:1;
   prop('wood',high?92:58,()=>{
    block('#a87548',x,0,t,1.22,h,1.22,'teak');
    for(let i=0;i<h-.1;i++){
     for(const edge of sides){
      metal('#594133',x+.49*edge,i+.5,t,.07,1,1.26);
      box('#d7a975',x,i+.48,t+.63*edge,1.26,.105,.055,'teak');
      box('#704a33',x,i+.91,t,1.27,.12,1.24,'teak');
     }
     box(ivory,x+.22,i+.7,t-.62,.22,.11,.015);
    }
   });
  }
  function cargo(x,t,c){
   prop('metal',205,()=>{
    block(c,x,0,t,2.4,2.48,6,'metal');
    for(const s of sides){
     const u=x+1.21*s;
     for(let i=0;i<12;i++)metal(c,u,1.24,t-2.64+i*.48,.094,2.28,.116);
     for(const y of [.09,2.4])metal(steel,u,y,t,.11,.13,6.08);
     for(const edge of sides){
      const v=t+edge*3.014;
      metal(steel,u,1.24,v,.118,2.48,.086);
      metal(rail,x+s*.47,1.21,v,.046,2.31,.06);
      metal(ink,x+s*.61,1,v+.04*edge,.33,.06,.062);
      metal(gold,u,2.35,v,.126,.22,.104);
     }
    }
    for(const edge of sides)metal(ink,x,1.24,t+edge*3.018,.044,2.46,.06);
    box(ivory,x+.86,1.73,t-3.024,.36,.25,.02);
    box(ink,x+.86,1.75,t-3.04,.28,.036,.014);
   });
  }
  function lamp(side,t,x,height){
   const u=side*x,head=u-side*1.05;
   prop('metal',81,()=>{
    post(steel,u,0,t,.17,height,.17,'metal');
    drum(ink,u,.43,t,.38,.86);
    drum(gold,u,.74,t,.39,.085);
    brace(steel,u,height-.78,head,height+.03,t,.1);
    metal(steel,head,height,t,.88,.15,.41);
    lit(amber,head,height-.085,t,.8,.046,.34);
    illuminate(head,height-.20,t,ship?"Ponte di carico":t<52?"Via del Porto":"Porto");
    box(amber,head,.009,t,5,.005,5,'lampPool');
   });
  }
  function bollard(x,t){
   prop('metal',95,()=>{
    block(ink,x,0,t,.84,.12,.67,'metal');
    drum(gold,x,.36,t,.43,.48);
    drum(steel,x,.64,t,.63,.1);
    drum(gold,x,.71,t,.57,.055);
   });
  }
  function railRun(x,from,to){
   // Short runs can detach independently, with their posts still attached.
   const n=Math.ceil((to-from)/4.5),step=(to-from)/n;
   for(let i=0;i<n;i++)prop('metal',84,()=>{
    const t=from+step*(i+.5);
    block(rail,x,.91,t,.078,.086,step,'metal');
    metal(steel,x,.48,t,.052,.054,step);
    for(const side of sides)metal(rail,x,.48,t+side*(step/2-.05),.082,.96,.082);
   });
  }
  function crane(x,t,side){
   // An asymmetric dockside luffing jib. Its load hangs clear of the street.
   const end=x-side*10.4,back=x+side*2.35;
   prop('metal',248,()=>{
    block(steel,x,0,t,2.48,.43,2.46,'metal');
    post(gold,x,.43,t,1.78,5.75,1.78,'metal');
    for(const y of [.53,1.05,5.73,6.05]) drum(steel,x,y,t,2.01,.22);
    metal(gold,x+side*.4,6.61,t,5.45,.9,1.84);
    metal(ink,back,7.27,t,1.35,1.4,2.18);
    metal(steel,x-.53*side,7.88,t-1.11,1.72,2.05,1.44);
    lit('#74bcce',x-.53*side,8.15,t-1.84,1.43,.97,.04);
    metal(ink,x-.53*side,8.15,t-1.87,.074,1,.04);
    metal(gold,x-.53*side,8.97,t-1.11,1.97,.13,1.71);
    for(const v of [t-.5,t+.5]){
     brace(gold,x,7.1,end,11,v,.23);
     brace(gold,x,8.18,end,11.67,v,.18);
     for(let i=0;i<9;i++){
      const a=i/9,b=(i+1)/9;
      brace(gold,x-side*10.4*a,7.1+3.9*a+(i%2)*(1.08-.41*a),
       x-side*10.4*b,7.1+3.9*b+(1-i%2)*(1.08-.41*b),v,.083);
     }
    }
    brace(steel,x,7.08,back,12,t,.28);
    brace(rail,back,12,end,11.61,t,.053);
    brace(rail,back,12,x-4*side,9.52,t,.055);
    metal(ink,end,11.27,t,.48,.9,1.31);
    lit(red,back,12.05,t,.21,.23,.21);
    for(const v of [t-.22,t+.22])metal(steel,end,8.15,v,.05,5.89,.05);
    metal(gold,end,5.16,t,.55,.72,.72);
    ring(steel,end,4.59,t,.77);
   });
  }

  function shop(side,from,to,facade,accent,name,floors,variant){
   const t=(from+to)/2,len=to-from,face=10.7+variant*.44,x=face*side;
   const front=(c,offset,y,v,w,h,d,type)=>box(c,x-side*offset,y,v,w,h,d,type);
   const height=3.64+2.86*floors;
   block(facade,side*(19+face)/2,0,t,19-face,height,len,'plaster');
   front('#514645',.055,.44,t,.11,.89,len,'plaster');
   front('#f7dec3',.105,3.55,t,.21,.23,len+.14);
   front('#443e40',.13,height,t,.26,.23,len+.21);
   box('#a96041',side*(19+face)/2,height+.14,t,19-face+.36,.2,len+.37,'plaster');
   for(const edge of sides){
    const v=t+edge*(len*.5-.25);
    front('#e4cdb0',.095,height/2,v,.21,height-.12,.36,'plaster');
    const dt=t+edge*len*.218;
    front(steel,.12,1.49,dt,.18,2.53,len*.389,'metal');
    front('#436072',.221,1.58,dt,.033,2.13,len*.366,'glow');
    for(const f of [-1,0,1])front(steel,.255,1.53,dt+f*len*.097,.05,2.35,.072,'metal');
    glass('#99def0',x-side*.294,.49,dt,.046,2.12,len*.366);
    front(amber,.31,2.64,dt,.062,.047,len*.365,'glow');
   }
   for(let floor=0;floor<floors;floor++){
    const y=5+floor*2.86;
    const windows=Math.floor(len/3.15);
    for(let j=0;j<windows;j++){
     const v=from+len*(j+.5)/windows,on=(j*7+variant*3+floor*2+(side+1))%5===0;
     front('#514840',.083,y,v,.16,1.91,1.65);
     front(on?'#f8be70':'#2b424f',.184,y,v,.066,1.64,1.43,on?'glow':'metal');
     front(ink,.23,y,v,.043,1.68,.076);
     front('#ebd6b8',.22,y-.93,v,.46,.12,1.96);
     if((floor+j+variant)%3===0){
      front(steel,.59,y-1.08,v,1.21,.15,2.29);
      for(const h of [-.67,-.29])front(rail,1.18,y+h,v,.056,.06,2.2,'metal');
      for(const e of sides)front(rail,1.18,y-.66,v+e*1.08,.06,.86,.06,'metal');
      for(const e of sides)front(rail,.67,y-.29,v+e*1.08,1.06,.06,.063,'metal');
     }
    }
   }
   const width=Math.min(6.7,len-.75);
   for(let i=0;i<13;i++){
    const v=t+(i-6)*width/13,c=i%2?ivory:accent;
    shape('box','matte',c,x-side*.87,2.86,v,1.81,.079,width/13,.0,0,.235*side);
    front(c,1.72,2.53,v,.08,.26,width/13);
   }
   sign(name,x-side*.3,3.25,t,-side*half,3.03);
  }
  function car(x,t,color,s){
   if(parkedCar?.(x,t,color,s,134))return;
   prop('metal',134,()=>{
    block(color,x,.18,t,1.81,.74,4.19,'metal');
    metal('#283841',x,1.17,t-.24*s,1.67,.6,2.18);
    metal(color,x,1.52,t-.24*s,1.69,.13,2.17);
    for(const side of sides){
     metal(color,x+side*.83,1.19,t-.25*s,.069,.58,.11);
     for(const end of sides){
      metal(color,x+side*.83,1.19,t-.24*s+end*1.06,.07,.63,.107);
      alongX(ink,x+side*.864,.365,t+end*1.35,.71,.24);
      alongX(rail,x+side*.994,.365,t+end*1.35,.36,.044);
     }
     lit(ivory,x+.58*side,.71,t+2.104*s,.43,.22,.035);
     lit('#f4573d',x+.64*side,.63,t-2.104*s,.32,.23,.035);
     metal(steel,x,.35,t+side*2.11,1.84,.17,.13);
     box(ivory,x,.58,t+side*2.13,.46,.13,.021);
     metal(color,x+.96*side,1.14,t+.58*s,.29,.135,.19);
    }
    shape('box','metal','#334c59',x,1.17,t+.99*s,1.55,.71,.12,-.52*s);
    metal(ink,x,.74,t+2.107*s,.66,.083,.05);
   });
  }
  function crossing(t){
   for(let j=-7;j<=7;j++)line('#d4cdb9',j*.687,t,.387,1.94);
   for(const s of sides){
    const x=6.48*s,v=t-s*1.24;
    prop('metal',54,()=>{
     post(steel,x,0,v,.099,3.03,.099,'metal');
     metal(ink,x,3.05,v,.4,.99,.33);
     for(let i=0;i<3;i++)alongT(steel,x,3.35-i*.3,v-s*.148,.253,.061);
     lit(s<0?red:'#7fe7ac',x,s<0?3.35:2.75,v-s*.194,.185,.184,.016);
    });
   }
  }
  function busStop(){
   // Glass on three sides with a sheltered bench. Leave a second passable
   // pavement between the kiosk and the building beyond it.
   const x=-8.51,t=27.54;
   for(const s of sides){
    const v=t+1.92*s;
    block(steel,x,0,v,.12,2.52,.11,'metal');
    glass('#80b9cf',x+.73,.31,v,1.31,1.96,.053);
   }
   glass('#8bc2cd',x,.26,t,.057,2.09,3.71);
   metal(steel,x+.68,2.5,t,1.94,.17,4.37);
   lit(ice,x+1.57,2.46,t,.05,.067,3.72);
   metal(gold,x,1.12,t,.074,.1,3.76);
   sign('Stazione · 04',x+.77,2.44,t-2.21,PI,1.69);
   prop('wood',58,()=>{
    block('#794c34',x+.45,.46,t,.53,.127,2.75,'teak');
    for(const s of sides)metal(ink,x+.45,.24,t+s,.42,.49,.088);
    box('#794c34',x+.21,.76,t,.096,.34,2.74,'teak');
   });
  }
  function road(){
   ground(-6,6,0,52,'#4e5860','matte');
   ground(-19,-6,0,52,'#bbad99');ground(6,19,0,52,'#bbad99');
   zone('Via del Porto',-19,19,0,52);
   // Broken retail frontage leaves three alleys on each pavement.
   shop(-1,0,11.5,'#c28663','#9c3532','Caffè',2,1);
   shop(-1,16,30.5,'#dfc99e','#126e67','Farmacia',3,2);
   shop(-1,35.5,48.5,'#a6b0a7','#315589','Riviera',2,0);
   shop(1,0,9.5,'#d7b889','#38625b','Forno',3,0);
   shop(1,14,26,'#a6b4c1','#b74e35','Mercato',2,1);
   shop(1,31,45,'#bc795e','#6e4545','Hotel',3,2);
   for(const s of sides){
    line(ivory,s*5.77,26,.093,51.9);
    box('#cec6b6',s*6.02,.024,26,.18,.044,52,'plaster');
    for(let i=0;i<16;i++)line('#736965',s*9,1.5+3.15*i,5.88,.038);
    for(const t of [3.5,20,37.5,47])lamp(s,t,6.68,4.36);
   }
   for(const t of [2,6,16,20,24,28,36,40,44,48])line(ivory,0,t,.134,2.35);
   for(const t of [11,32])crossing(t);
   busStop();
   // Drain covers, curb drains, hanging light strings and a few scattered
   // leaves. Surface marks are beneath the destruction threshold.
   for(const t of [8.44,26.01,42.33]){
    cyl(ink,1.95,.001,t,.71,.005,.71,'metal');
    cyl(rail,1.95,.0035,t,.61,.003,.61,'metal');
    for(let i=-2;i<=2;i++)line(ink,1.95+i*.084,t,.046,.414,.008);
   }
   for(const s of sides)for(const t of [4,14,25,37,44]){
    box(ink,5.48*s,.003,t,.35,.006,.86);
    for(let j=0;j<6;j++)box(rail,5.48*s,.0063,t-.33+j*.13,.33,.0035,.031);
    for(let j=0;j<5;j++)line(j%2?'#73604c':'#af8554',s*(4.71+Math.sin(j*23+t)*.46),t+Math.sin(j*12+t)*1.66,.073,.125,j+t);
   }
   for(const t of [7.6,22.94,39.6])for(const s of sides){
    brace(ink,0,6.42,11.67*s,7.24,t,.032);
    for(let j=0;j<6;j++){
     const x=s*(.87+1.78*j),y=6.42+Math.abs(x)*.07;
     drum(steel,x,y-.08,t,.037,.16);
     cyl(j%4===0?'#b85c35':amber,x,y-.198,t,.1,.132,.1,'glow');
    }
   }
   for(const [x,t] of [[-18.2,13.7],[-18.2,33],[18.2,11.8],[18.2,28.5]]){
    block('#695f56',x,0,t,.19,2.64,5.1,'plaster');
    crate(x-Math.sign(x)*2.1,t+.92,true);
   }
   car(-4.27,19,'#9b3933',-1);car(4.29,26,'#8ea597',1);car(-4.3,40.5,'#406389',1);
   for(const [x,t] of [[9,6.2],[-9.95,17.4],[9.63,23.5],[-9.4,37.2],[9.42,42.4]])plant(x,t);
   // Quayside customs portal, comfortably higher than a standing player.
   for(const s of sides){
    block(steel,s*5.85,0,50.75,.41,4.95,.43,'metal');
    block('#a58973',s*12.48,0,50.75,12.92,1.46,.43,'plaster');
    for(let j=0;j<4;j++)metal(j%2?ink:gold,s*5.85,.32+j*.29,50.75,.437,.29,.46);
    lit(red,s*5.85,5.05,50.75,.25,.27,.25);
   }
   metal(steel,0,4.48,50.75,11.74,.81,.41);
   sign('Porto   ↑',0,4.47,50.52,PI,3.54);
   path([[-3.4,5],[4.12,8],[-14,13.76],[13.74,11.25],[8.6,17.25],[-8.75,23],
     [13.48,28],[-13.55,33],[3.79,35],[8.6,39.7],[-8.34,43.32],[3.15,47.5]]);
  }
  function pilotBoat(){
   // A narrow wheelhouse, exposed afterdeck and rubber bow fenders. The
   // boat sits alongside the quay. It is not a second walking surface.
   const x=14.75,t=91.91;
   prop('metal',234,()=>{
    block(steel,x,-1.92,t,4.63,2.36,11.54,'metal');
    metal('#d6d2b7',x,.59,t,4.77,.33,11.61);
    for(const s of sides){
     metal(rust,x+s*2.35,.15,t,.14,.29,11.56);
     for(const j of [-3.6,0,3.6])shape('ring','metal',ink,x+s*2.41,.03,t+j,.98,.98,.98,0,half);
     for(const j of [-5.64,-3.18,3.18,5.64])metal(rail,x+s*2.19,1.23,t+j,.061,.95,.061);
     metal(rail,x+s*2.19,1.68,t,.067,.067,11.3);
    }
    block(ivory,x,.72,t+1.36,3.1,2.83,4.38,'metal');
    metal('#dc562d',x,3.59,t+1.36,3.54,.19,4.68);
    for(const s of sides){
     lit('#377795',x+s*.71,2.74,t-.85,1.28,1.09,.06);
     for(const j of [-.03,1.44,2.91])lit('#377795',x+s*1.553,2.74,t+j,.05,1.08,1.29);
     lit(s<0?red:'#6effcf',x+s*1.51,3.77,t-.67,.22,.21,.23);
    }
    metal(ink,x,3.81,t+1.63,.69,.38,.59);
    drum(steel,x,5,t+1.63,.148,2.47);
    alongX(rail,x,5.61,t+1.63,.089,2.55);
    metal(ivory,x,6.28,t+1.63,2.01,.22,.22);
    lit(red,x,6.51,t+1.63,.18,.22,.18);
    drum(rust,x,1.23,t-3.54,1.53,.92);
    drum(ink,x,1.71,t-3.54,1.63,.13);
    for(const s of sides)metal(steel,x+1.51*s,1.11,t-4.43,.31,.77,.34);
    ring(rust,x,1.77,t-.89,.74);
   });
  }
  function port(){
   ground(-19,19,52,84,'#889293');ground(-11,11,84,97,'#8a9495');
   ground(-6,6,97,104,'#7c6550','teak');
   zone('Porto',-19,19,52,84);zone('Molo d’imbarco',-11,11,84,104);
   for(const side of sides){
    line(gold,side*3.24,74,.129,43.7);
    line(ivory,side*18.62,68,.101,31.8);
    line(ivory,side*10.62,90.5,.101,12.8);
    for(const t of [55,64,72,81])bollard(side*18.14,t);
    for(const t of [86,94])bollard(side*10.18,t);
    for(const t of [53.45,82.48])lamp(side,t,16.75,5.84);
    railRun(side*5.81,97.14,103.81);
    for(const t of [98,103.24]){
     post(steel,side*5.27,0,t,.31,1.34,.31,'metal');
     lit(side>0?red:'#66ffc6',side*5.27,1.39,t,.27,.16,.27);
    }
   }
   for(let i=0;i<14;i++){
    for(const s of sides)line(gold,s*(3.92+i*.47),96.6,.18,.63,-.43);
   }
   for(const [x,t,c] of [[-12.5,57.4,sea],[8.1,57.4,rust],[11.3,57.4,steel],[14.5,68,sea],
    [6.45,75.2,'#b64532'],[-9.7,79,steel],[-6.58,79,rust],[5.69,88.45,sea]])cargo(x,t,c);
   crane(-13.83,69,-1);
   pilotBoat();
   for(const side of sides){
    for(let j=0;j<6;j++){
     line(ivory,side*10.48,53.35+5.88*j,10.82,.094);
     line(ivory,side*15.88,55.55+5.88*j,.091,4.49);
    }
    for(const t of [57.35,69.78,81.29]){
     line(steel,side*7.58,t,4.28,.071);
     for(let i=0;i<5;i++)line(gold,side*(5.78+i*.33),t+.4,.166,.63,.58*side);
    }
   }
   for(const [x,t,h] of [[-4.54,60],[-5.79,60,true],[10.23,66,true],[10.23,67.3],
    [12,78.39],[-5.53,88.5,true],[-6.78,88.5]])crate(x,t,h);
   drumRack(-7.3,67.8,rust);drumRack(10.73,79.8,sea);
   for(const t of [55,67,79,91]){
    for(const s of sides)line(ivory,s*.51,t,.19,1.47,-s*.79);
   }
   path([[-8.4,55.33],[4.8,56.9],[14.7,60.65],[-10,64],[6,64.68],
    [-3.23,70.5],[10.2,73.85],[-14.64,78.15],[3.4,81.98],[-4.34,85.5],
    [-8,92.2],[3.83,94.7],[.06,101.4]]);
  }
  function winch(x,t){
   prop('metal',106,()=>{
    block(steel,x,0,t,2.77,.28,1.87,'metal');
    for(const s of sides){
     block(gold,x+s*1.12,.28,t,.24,.98,1.55,'metal');
     alongX(steel,x+s*1.11,1.16,t,.73,.32);
    }
    block(ink,x,.3,t,1.98,.86,1.3,'metal');
    alongX(steel,x,1.08,t,1.17,2);
    for(let i=0;i<11;i++)alongX('#806342',x+(i-5)*.167,1.08,t,1.24,.13);
   });
  }
  function loading(){
   ground(-8.5,8.5,0,4,'#526776','metal');ground(-10.5,10.5,4,52,'#516979','metal');
   zone('Ponte di carico',-10.5,10.5,0,52);
   for(const side of sides){
    railRun(side*10.31,4,51.9);
    line(gold,side*2.9,32,.11,35.6);
    line(ivory,side*8.46,27.8,.092,47.37);
    for(const t of [5,23,42,49])lamp(side,t,9.42,4.2);
    for(let i=0;i<18;i++)line(gold,side*3.47,15.78+i*1.87,.66,.17,.57*side);
    for(const t of [9.5,29.3,46.6])bollard(side*9.52,t);
    winch(side*6.53,7);
    line(ivory,side*1.38,8.8,.44,4.83);
   }
   line(ivory,0,8.8,2.88,.46);
   for(let j=0;j<40;j++){
    const theta=j*PI/20,u=Math.sin(theta),v=Math.cos(theta);
    line(j%10===0?gold:ivory,4.95*u,8.8+4.95*v,.798,.19,theta);
    if(!(j%5))lit(ice,u*5.31,.02,8.8+5.31*v,.18,.038,.18);
   }
   for(const [x,t,c] of [[-5.34,17,sea],[5,21,rust],[7.83,21,steel],[-6.3,26,gold],
    [5.26,32,'#315989'],[5.26,39.6,sea],[-4.82,42,rust]])cargo(x,t,c);
   crane(-7.13,34.4,-1);
   drumRack(-4.65,22.26,rust);drumRack(4.44,47.7,sea);
   for(const [x,t,h] of [[4.13,15.3,true],[5.41,15.3],[-4,27.2],[5,27.4,true],
    [-7.1,43.38],[-7.1,42.06,true]])crate(x,t,h);
   path([[-3.97,3.8],[3.27,5.7],[8.52,12],[-8.37,16.75],[2.18,18.64],[-2.2,23],
    [8.14,26.86],[-6.93,30.96],[2.48,33.13],[-2.78,37.41],[8.35,39.9],[-3.5,47.7]]);
  }
  function portal(t,label){
   for(const side of sides){
    wall('x',side<0?-10.45:3.28,side<0?-3.28:10.45,t,'#395565',H-.19,.22,'metal');
    block(steel,side*3.27,0,t,.33,H-.19,.41,'metal');
    for(let j=0;j<6;j++)metal(j%2?ink:gold,side*3.27,.23+j*.239,t,.35,.238,.44);
    brace(steel,2.56*side,H-.35,3.27*side,H-1.08,t,.21,.34);
    lit(ice,side*2.35,H-.57,t-.17,.66,.05,.067);
    ring(gold,side*6.83,1.56,t-.14,1.21);
    alongT('#407f92',side*6.83,1.56,t-.135,.98,.05);
   }
   block(steel,0,H-.57,t,6.34,.38,.35,'metal');
   sign(label,0,H-.388,t-.197,PI,2.11);
  }
  function turbine(side,t,i){
   const x=side*6.26,col=i%2?sea:'#376487';
   prop('metal',208,()=>{
    block(ink,x,0,t,3.17,.25,5.74,'metal');
    block(steel,x,.25,t,2.22,2.17,5.42,'metal');
    alongT(col,x,1.45,t,2.53,5.56);
    for(let j=0;j<7;j++){
     const v=t+(.79*(j-3));
     alongT(j===0||j===6?gold:'#28424c',x,1.45,v,2.72,.123);
    }
    for(const edge of sides){
     const u=t+edge*2.8;
     ring(rail,x,1.45,u,2.61);
     alongT(ink,x,1.45,u,2.03,.095);
     for(let j=0;j<9;j++){
      const a=2*PI*j/9;
      shape('box','metal','#788d8c',x+.6*Math.sin(a),1.45+.6*Math.cos(a),u+.075*edge,.21,.73,.113,
       0,.22,-a+.31);
     }
     alongT(steel,x,1.45,u+.14*edge,.84,.21);
     alongT(gold,x,1.45,u+.26*edge,.51,.074);
     lit('#fc8342',x,1.45,u+.31*edge,.12,.12,.055);
    }
    alongT(rust,x-side*1.35,1.9,t,.17,4.94);
    for(const off of [-2.3,2.3]){
     drum(rust,x-side*1.35,1.17,t+off,.17,1.43);
     alongX(steel,x-side*1.38,1.24,t+off,.26,.54);
     shape('ring','metal','#d65d39',x-side*1.69,1.24,t+off,.54,.54,.54,0,half);
    }
   });
   // Separate pedestals shatter even if the machine remains operable.
   prop('metal',64,()=>{
    const u=x-side*2.53,v=t-.52;
    block(steel,u,0,v,.72,1.33,1.74,'metal');
    metal(rail,u,1.38,v,.78,.2,1.83);
    lit('#67ddc7',u-side*.399,1.4,v,.028,.12,.89);
    for(let j=0;j<4;j++)lit(j===0?red:amber,u-side*.371,1.12,v-.45+j*.28,.027,.077,.113);
    metal(gold,u,.28,v,.746,.079,1.77);
   });
  }
  function turbines(){
   ground(-10.5,10.5,52,104,'#435464','metal');
   zone('Sala turbine',-10.5,10.5,52,104,true);
   roof(-10.5,10.5,52,104,'#415765');
   portal(52.15,'Sala turbine');portal(103.83,'Stiva');
   for(const s of sides){
    wall('t',52.26,103.72,s*10.39,'#577783',H-.19,.2,'metal');
    line(gold,s*2.7,78,.15,51.36);
    line(ivory,s*2.51,78,.042,51.36);
    for(let j=0;j<6;j++){
     const t=56.59+8.54*j;
     shape('ring','metal',gold,s*10.15,1.71,t,1.17,1.17,1.17,0,half);
     alongX('#305165',s*10.16,1.71,t,.91,.109);
     lit('#4899ac',s*10.08,1.71,t,.041,.44,.47);
     for(const [x,h,d,col] of [[8.81,2.81,.38,rust],[9.42,2.82,.31,rail],[9.87,.77,.34,steel]]){
      alongT(col,s*x,h,t,d,8.56);
      for(const dt of [-3.35,3.35])alongT(steel,s*x,h,t+dt,d+.083,.12);
     }
    }
    for(let i=0;i<3;i++){
     const t=62.15+15.9*i;
     turbine(s,t,i+(s>0?1:0));
     line(i===1?'#b74929':'#7a8b8b',s*2.14,t,.54,4.48);
     for(let j=0;j<14;j++)line(ink,s*2.14,t-2.11+j*.322,.42,.152);
    }
    for(let i=0;i<8;i++){
     const t=54.61+i*6.71;
     block(steel,s*9.8,0,t,.68,H-.25,.36,'metal');
     metal(gold,s*9.8,1.23,t,.735,.23,.417);
     metal(steel,s*5.11,H-.34,t,10.24,.19,.27);
     metal(ink,s*1.49,H-.49,t,.45,.16,2.28);
     lit(i%3===0?amber:ice,s*1.49,H-.59,t,.36,.065,2.15);
     illuminate(s*1.49,H-.64,t,"Sala turbine");
     lit(i%3===0?amber:ice,s*2.31,.012,t,.081,.013,.73);
    }
    for(const t of [70.1,86.1]){
     block(steel,s*6.29,0,t,.53,H-.24,.53,'metal');
     for(let j=0;j<6;j++)metal(j%2?ink:gold,s*6.29,.29+j*.24,t,.56,.236,.56);
     brace(steel,s*6.3,2.24,s*5.43,H-.36,t,.18,.22);
    }
   }
   for(const t of [70.1,86.1]){
    const heat=t>80;
    const c=heat?'#fc5b2b':ice;
    for(const s of sides){
     for(let j=0;j<8;j++)line(gold,s*(3.28+j*.31),t,.133,.62,s*.52);
     lit(c,4.06*s,H-.42,t,3.79,.058,.11);
     metal(steel,4.06*s,H-.33,t,4.14,.11,.17);
     alongX(heat?rust:sea,3.26*s,H-.43,t+.25,.22,6.61);
     for(const j of [1.32,2.71,4.1,5.49])alongX(steel,j*s,H-.43,t+.25,.29,.12);
    }
    metal(steel,0,H-.42,t,2.78,.41,.19);
    sign(heat?'03 · Stiva':'02 · Compressori',0,H-.43,t-.115,PI,2.37);
   }
   drumRack(4.33,69.16,rust);drumRack(-4.28,85.1,sea);
   crate(-4.91,55.8);crate(5.47,99.32,true);
   path([[-2.6,55.32],[7.19,56.15],[-3.12,59.22],[2.61,64.78],[-7.6,67.26],
    [3.15,72.04],[-3.1,75.03],[7.94,82.48],[-2.99,89.07],[2.52,90.34],[-6.76,99.33],[2.44,101.04]]);
  }
  if(ship){loading();turbines()}else if(kind==='house'){road();port()}
 }
 host.UTCoast={build};
})(typeof window==='undefined'?globalThis:window);
