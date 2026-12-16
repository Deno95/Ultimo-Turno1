/* Ultimo Turno · approaches to the Compagnia and Parliament.
   Local t runs from the opening yard to the door of the original map.
   Ground is continuous. All scenery uses the world's own breakable batches. */
(function(host){
 'use strict';
 function build({kind,H,lamp,ground,box,block,cyl,post,shape,roof,sign,zone,spawn,glass,plant,prop,parkedCar}){
  if(kind!=='office'&&kind!=='parliament')return;
  const office=kind==='office',pi=Math.PI,sides=[-1,1];
  const brass='#cd9650',iron='#313e49',black='#17242d',steel='#647987',concrete='#93a0a4',
   amber='#ffc059',ice='#6fe4fc',gold='#ffd08a',paint='#e2d9be',cream='#e7d2ab',wine='#9c1830';
  // The navigation stripe sits below the fracture plane. Keep this paint
  // on the foundation even after the surrounding structures come down.
  function stripe(c,x,t,w,d,yaw=0){box(c,x,.004,t,w,.007,d,'matte',yaw)}
  function pool(x,t,r){cyl(amber,x,.039,t,r,.023,r,'lampPool')}
  function column(x,t,h,w,c){
   post(c,x,0,t,w,h,w,'plaster');
   for(const y of [.15,h-.15])cyl(cream,x,y,t,w*1.35,.30,w*1.35,'plaster');
   for(const y of [.35,h-.35])cyl(brass,x,y,t,w*1.18,.096,w*1.18,'metal');
  }
  function streetLamp(x,t){
   const h=office?5.3:4.15,s=Math.sign(x),u=x-s*.83;
   post(iron,x,0,t,.16,h,.16,'metal');
   lamp(x,h-.3,t,office?'Scalo e centro dati':'Viale');
   cyl(iron,x,.28,t,.36,.56,.36,'metal');
   cyl(brass,x,.57,t,.29,.097,.29,'metal');
   if(office){
    box(iron,u,h,t,1.8,.12,.17,'metal');
    box(amber,u-.42*s,h-.13,t,.88,.13,.43,'glow');
    box(steel,x-.38*s,h-.39,t,1.05,.05,.083,'metal',0,-.78*s);
   }else{
    for(const i of sides){
     const x1=x+i*.46;
     box(iron,x+i*.23,h-.76,t,.57,.07,.07,'metal');
     cyl(brass,x1,h-.70,t,.41,.13,.41,'metal');
     cyl(gold,x1,h-.39,t,.31,.51,.31,'glow');
     shape('cone','metal',iron,x1,h-.045,t,.52,.21,.52);
    }
    shape('leaf','metal',brass,x,h+.09,t,.21,.25,.21);
   }
   pool(x-(office?s:0),t,5.1);
  }
  function anchors(list){for(const [x,t] of list)spawn(x,t)}
  if(office){
   // Freight sidings. A single rail spur crosses the handling yard parallel
   // to the road. Opposed loading docks afford a wide route behind the cars.
   zone('Scalo merci',-20,20,0,52);
   zone('Centro dati',-20,20,52,104);
   ground(-20,-12,0,52,'#828783');
   ground(-12,11,0,52,'#525e64','matte');
   ground(11,20,0,52,'#828783');
   ground(-20,-7,52,104,'#707e83');
   ground(-7,7,52,104,'#536372','metal');
   ground(7,20,52,104,'#707e83');
   block(iron,0,0,.24,39.97,2.38,.42,'metal');
   for(const s of sides){
    stripe('#cc9e42',s*3.25,26,.1,51);
    for(let i=0;i<9;i++)stripe(paint,s*3.56,2+i*6,.082,2.3);
    for(let i=0;i<4;i++)stripe('#cb9e51',s*1.01,8+i*12,2.25,.25,-s*.43);
    for(const t of [3.7,26.8,49])streetLamp(s*10.9,t);
    block('#60717a',s*19.81,0,26,.32,1.6,52,'metal');
    for(let t=3;t<52;t+=6)box('#e9a546',s*19.57,1.26,t,.18,.46,.88);
   }
   for(let j=0;j<52;j++)box('#383a36',7,.012,j+.5,2.57,.018,.17,'walnut');
   for(const s of sides)box('#99a3a6',7+s*.83,.036,26,.119,.06,52,'metal');
   // Ribbed warehouse walls with folded eaves and traffic lights per bay.
   function shed(s,t,id){
     block('#798e92',18.35*s,0,t,2.63,6.12,21,'metal');
    box(iron,18.3*s,6.24,t,3.21,.26,21.32,'metal');
    box('#874e37',16.91*s,4.59,t,.15,.65,21);
    for(let i=0;i<12;i++){
     box('#132f40',16.91*s,5.45,t-9.57+i*1.74,.19,.88,1.58);
     if((i+id)%4===0)box('#edb672',16.8*s,5.45,t-9.57+i*1.74,.043,.77,1.42,'glow');
    }
    for(const j of [-1,0,1]){
     const z=t+6.85*j;
     box('#22313b',16.93*s,1.72,z,.27,3.44,4.4,'metal');
     for(let q=0;q<7;q++)box('#5a7376',16.765*s,1.68+q*.244,z,.13,.21,4.15,'metal');
     box(black,16.75*s,.7,z,.14,1.32,4.15);
     box(gold,16.72*s,3.26,z,.14,.12,3.22,'glow');
     for(const a of sides){
      box('#d79b45',16.8*s,1.61,z+2.03*a,.35,3.22,.13,'metal');
      box(a===s?'#85ffb7':'#ff623e',16.7*s,1.42,z+2.34*a,.16,.29,.19,'beacon');
     }
     post('#b97728',12.23*s,0,z-2.27,.28,3.64,.28,'metal');
     for(const y of [.26,.64])cyl(black,12.23*s,y,z-2.27,.30,.15,.30);
     for(const a of sides)stripe('#e6b45e',s*13.9,z+a*2.35,5.09,.1);
    }
    post('#b97728',12.23*s,0,t+9.28,.28,3.64,.28,'metal');
    roof(s<0?-17:12,s<0?-12:17,t-10.2,t+10.2,steel);
    box(iron,s*12.07,3.55,t,.24,.31,20.42,'metal');
    sign('BAIA 0'+id,11.925*s,3.59,t,-s*pi/2,2.12);
   }
   shed(-1,15,1);shed(1,36,2);
   function gantry(t){
    const ochre='#d49037';
    for(const s of sides){
     const x=4.82*s;
     block(ochre,x,0,t,.48,5.14,.66,'metal');
     block(iron,x,0,t,1.06,.53,1.02,'metal');
     box(iron,x,2.67,t-.34,.22,4.19,.06,'metal');
     for(let i=0;i<3;i++)box(amber,x,.89+i*.36,t-.375,.49,.14,.05,'glow',0,.35);
     box(ochre,x-s*.73,4.31,t,2.05,.23,.42,'metal',0,-s*.79);
     box(amber,x,5.86,t,.31,.19,.51,'beacon');
    }
    for(const h of [5.1,5.98])box(ochre,0,h,t,10.48,.24,.77,'metal');
    for(let i=0;i<12;i++)box(steel,(i-5.5)*.8,5.54,t,1.11,.12,.28,'metal',0,i%2?.79:-.79);
    box(black,-2.36,4.88,t,1.94,.39,1.02,'metal');
    box(amber,-2.36,4.64,t,1.54,.1,.76,'glow');
    box(iron,0,5.54,t-.415,3.55,1,.12,'metal');
    sign(t<20?'Scalo merci':'Settore D',0,5.54,t-.49,0,3.24);
   }
   gantry(11);gantry(44);
   function crate(x,t,h,w,d,color){
    prop('wood',59,p=>{
     p.tint=color;
     block(color,x,.05,t,w,h,d,'teak');
     for(const s of sides){
      box(iron,x+w*.29*s,h/2+.033,t,.065,h+.1,d+.025,'metal');
      box('#947353',x+w*.31*s,.075,t,.16,.15,d+.08,'walnut');
      box(paint,x-.2*w,h*.65,t+s*(d/2+.021),w*.27,.21,.025);
     }
    });
   }
   // The flatcar and forklift are scenery, anchored to their collision volumes.
   block('#6d382d',7,0,15,2.69,.99,11.5,'metal');
   for(const t of [11.4,18.6])for(const a of sides){
    for(const b of sides)shape('cyl','metal',black,7+a*1.344,.36,t+b*.65,.72,.24,.72,0,0,pi/2);
    box(steel,7+a*1.4,.51,t,.19,.22,1.77,'metal');
   }
   for(const t of [11.55,15,18.45]){
    block(t===15?'#b16e37':'#386761',7,.99,t,2.53,t===15?1.38:2.26,3.33,'metal');
    for(const a of sides)for(let i=-3;i<=3;i++)
     box('#304849',7+1.275*a,t===15?1.67:2.12,t+i*.418,.061,t===15?1.26:2.15,.087,'metal');
   }
   function forklift(x,t){
    prop('metal',165,p=>{
     p.tint=amber;
     const yellow='#dc8f2f';
     block(yellow,x,0,t,1.48,1.1,2.88,'metal');
     box(iron,x,2.41,t-.16,1.49,.14,1.69,'metal');
     box(black,x,1.44,t+.17,.86,.75,.33);
     box(black,x,1.18,t-.11,.87,.23,.73);
     for(const a of sides){
      for(const b of sides){
       box(iron,x+a*.64,1.73,t+b*.74-.15,.089,1.35,.09,'metal');
       shape('cyl','matte',black,x+a*.76,.37,t+b*.91,.72,.33,.72,0,0,pi/2);
       shape('cyl','metal',steel,x+a*.94,.37,t+b*.91,.34,.06,.34,0,0,pi/2);
      }
      block(iron,x+a*.54,0,t-1.42,.19,2.95,.19,'metal');
      box(steel,x+a*.54,.12,t-2.01,.17,.10,1.24,'metal');
      box(amber,x+a*.53,.86,t-1.457,.29,.19,.16,'glow');
     }
     cyl('#ff6839',x+.49,2.58,t+.44,.2,.26,.2,'beacon');
    });
   }
   forklift(-5.42,19.5);
   for(const [x,t,h,w,d,c] of [
    [-7,6,1.44,2.24,2.25,'#c38b44'],[-9.55,6.8,.96,2.44,1.94,'#ce9e66'],
    [-10,22,1.56,2,2.71,'#a8794a'],[-4.5,31,1.16,2.6,2.28,'#b7793c'],
    [-7,30.5,1.81,2.12,2.22,'#cd975d'],[10,35.9,1.51,2.35,2.48,'#a37952'],
    [5.7,40,.96,2.3,1.76,'#cf9858'],[-12.68,42,1.35,2,3.88,'#bf8144']
   ])crate(x,t,h,w,d,c);
   // Cooling tanks, expansion joints and external compressor cages.
   function coolingBank(s,t){
    for(const j of [-1,0,1]){
     const u=t+j*3.71,x=16.48*s;
     post(j===0?'#84a4a8':steel,x,0,u,3.25,5.31,3.25,'metal');
     shape('leaf','metal',concrete,x,5.31,u,3.25,1.26,3.25);
     for(const h of [.31,1.82,3.69,5.19])cyl(iron,x,h,u,3.38,.14,3.38,'metal');
     cyl(t<52?amber:ice,x,4.76,u,3.32,.08,3.32,'glow');
     cyl(black,x-s*1.73,2.81,u,.18,5.64,.18,'metal');
    }
    shape('cyl','metal',steel,14.75*s,5.57,t,.27,8.05,.27,pi/2);
   }
   coolingBank(1,10.7);coolingBank(-1,34.9);
   anchors([[-8.37,2.77],[6.8,5],[-4.75,14.1],[12,17.5],[-8.75,17.3],[5,24],
    [-13.5,27.5],[13.84,30.75],[5.41,33.5],[-9.15,38.2],[-4.34,47.5],[7.56,47.51]]);
   // Research campus. Cyan lines on the dark steel walk lead through
   // backlit access portals to the lift entrance, with alternate side aisles.
   for(const s of sides){
    block(iron,s*19.88,0,78,.2,2.19,52,'metal');
    for(let t=54;t<104;t+=4){
     stripe(black,3.6*s,t,6.75,.058);
     stripe(paint,6.67*s,t,1,.14);
    }
    for(let t=54;t<104;t+=8)box(ice,2.82*s,.006,t,.082,.009,3.74,'glow');
    for(const t of [56,76,99])streetLamp(s*11.01,t);
    for(const [t,h] of [[65,7.8],[91,10.6]]){
     block('#384b5b',17.94*s,0,t,3.64,h,16,'metal');
     box('#728e93',17.94*s,h+.17,t,3.89,.34,16.42,'metal');
     for(let i=0;i<3;i++){
      const y=1.54+i*(h-2.6)/2;
      box(black,16.05*s,y,t,.21,1.41,15.92);
      for(let j=-3;j<=3;j++)box((j+2*i+4+s)%4?'#406473':'#7da9ba',15.929*s,y,t+2.21*j,.05,1.16,2.04,(j+2*i+4+s)%4?'metal':'glow');
     }
     for(const j of [-1,0,1])box('#739097',15.79*s,h*.5,t+j*7.55,.59,h,.36,'metal');
     box(ice,15.79*s,h-.56,t,.66,.095,15.31,'glow');
    }
   }
   function portal(t,label){
    for(const s of sides){
     block(iron,4.31*s,0,t,.59,3.64,1.09,'metal');
     box('#e3ebe9',4.31*s,1.72,t-.568,.47,3.44,.09,'metal');
     box(ice,4.03*s,1.72,t-.58,.113,3.44,.11,'glow');
     box(black,4.31*s,1.23,t-.65,.4,.7,.11);
     box(ice,4.31*s,1.41,t-.72,.29,.17,.04,'glow');
     plant(s*5.19,t-.68);
    }
    roof(-4.65,4.65,t-.65,t+.65,steel);
    box(iron,0,3.54,t-.69,9.26,.94,.18,'metal');
    box(ice,0,3.06,t-.72,8.12,.069,.11,'glow');
    sign(label,0,3.53,t-.789,0,3.54);
    lamp(0,2.98,t,label);
   }
   portal(55,'Centro dati');portal(101,'Compagnia');
   function rack(x,t){
    prop('metal',108,p=>{
     p.tint=steel;
     const s=Math.sign(x);
     block('#243342',x,0,t,1.29,2.64,2.45,'metal');
     for(const h of [.14,2.45])box(steel,x,h,t,1.33,.16,2.51,'metal');
     for(const u of [-.57,.57]){
      box(black,x-.65*s,1.31,t+u,.089,2.23,1.03);
      for(let i=0;i<5;i++){
       box(steel,x-.71*s,.44+.41*i,t+u,.064,.30,.94,'metal');
       box(i===3?'#ffc760':ice,x-.75*s,.43+.41*i,t+u,.032,.057,i%2?.37:.69,'glow');
      }
     }
     box(ice,x,2.66,t,.72,.059,2.09,'glow');
    });
   }
   for(const s of sides){
    for(const t of [64.5,68.1,86.2,89.8])rack(s*5.8,t);
    for(const t of [66,88]){
     const side=s*9.01;
     for(const j of sides)block(steel,side,0,t+4*j,.28,3.61,.28,'metal');
     glass('#8eddef',side,0,t, .098,3.02,7.72);
     roof(s<0?-9.24:4.58,s<0?-4.58:9.24,t-4.2,t+4.2,steel);
     box(ice,s*4.62,3.53,t,.076,.117,8.4,'glow');
    }
   }
   // The exchanger is the shared source of the coolant mains that cross
   // the centre aisle. Two diagonal braces support the exposed pipework.
   coolingBank(-1,77.9);
   for(const a of sides){
    block('#495e6d',a*4.29,0,78,.31,4.56,1.21,'metal');
    box(ice,a*4.29,1.57,77.351,.18,2.73,.088,'glow');
    box('#869392',a*3.54,3.47,78,2.01,.22,.29,'metal',0,.78*a);
    const t=78+a*.33;
    for(let i=0;i<10;i++){
     const x=-14.75+i*2.072;
     shape('cyl','metal',a>0?'#344d5c':'#b38659',x+1.036,4.27,t,.45,2.073,.45,0,0,pi/2);
     shape('cyl','metal',steel,x,4.27,t,.53,.17,.53,0,0,pi/2);
    }
   }
   block('#495e6d',-9.60,0,78,.31,4.56,1.21,'metal');
   for(const x of [-14.45,-9.6,-4.29,0,4.29])box(black,x,3.98,78,.19,.17,1.33,'metal');
   box(ice,0,4.01,77.331,4.11,.082,.062,'glow');
   for(const t of [73.61,82.39])for(const a of sides){
    prop('metal',54,p=>{
     p.tint=steel;
     post('#6b8790',a*3.87,0,t,.85,1.08,.85,'metal');
     for(const y of [.22,.86])cyl(black,a*3.87,y,t,.89,.074,.89,'metal');
     cyl(ice,a*3.87,.743,t,.86,.084,.86,'glow');
    });
   }
   for(const x of [6.79,11.75]){
    block('#445960',x,0,78,2.2,1.6,4.98,'metal');
    for(const a of [-1,1]){
     cyl('#233441',x,1.66,78+a*1.13,1.86,.18,1.86,'metal');
     for(let i=0;i<4;i++)box('#8a9c9b',x,1.75,78+a*1.13,1.66,.08,.28,'metal',i*pi/4);
     cyl(ice,x,1.83,78+a*1.13,.37,.09,.37,'glow');
    }
    for(let i=0;i<8;i++)box(black,x-1.11,.29+.147*i,78,.046,.09,4.52);
   }
   anchors([[-8,56.9],[14.12,58],[-3.63,62.21],[13.76,66.1],[-12.7,68.17],[3.77,70.87],
    [-6.43,78.96],[10.78,82.8],[-11.6,84.19],[-5.28,94.31],[8.65,94.8],[13.19,100.51]]);
   return;
  }
  // The axis of the boulevard frames the portico of the Parliament in the
  // distance. Alternating colonnades and two courtyards leave the avenue open.
  zone('Viale dei Ministeri',-26,26,0,52);
  zone('Piazza delle Aquile',-26,26,52,104);
  ground(-26,-6,0,52,'#a19383');
  ground(-6,6,0,52,'#505158','matte');
  ground(6,26,0,52,'#a19383');
  ground(-26,-14,52,104,'#8e837a');
  ground(-14,-4,52,104,'#b3a091');
  ground(-4,4,52,104,'#bdad9e');
  ground(4,14,52,104,'#b3a091');
  ground(14,26,52,104,'#8e837a');
  const sand='#b88d69',charcoal='#353448';
  block(sand,0,0,.24,51.95,1.33,.46,'plaster');
  for(const s of sides){
   block(sand,s*25.8,0,52,.35,1.24,104,'plaster');
   stripe('#d5b66e',s*.14,26,.093,51.74);
   stripe(paint,s*5.41,26,.09,51.8);
   for(let j=0;j<13;j++){
    box('#afa28e',s*6.14,.043,j*4+2,.28,.086,3.98,'plaster');
    stripe('#776d64',s*10.15,j*4+.08,7.77,.035);
   }
   for(const t of [5,17,28,40,50,59,96])streetLamp(s*6.71,t);
   for(const t of [26,44])for(let i=0;i<6;i++)stripe(paint,s*(.63+.86*i),t,.45,3.15);
  }
  // Slim evergreen trees give the boulevard a distinct silhouette at night.
  function cypress(x,t,h){
   prop('wood',80,p=>{
    p.tint='#453a30';
    post('#655444',x,0,t,.33,1.48,.33,'walnut');
    cyl('#554737',x,.036,t,1.21,.045,1.21);
    for(const [u,w,c] of [[.33,1.79,'#28463d'],[.56,1.52,'#366054'],[.79,1.03,'#467153']])
     shape('leaf','matte',c,x+.08*Math.sin(t*u),.66+u*h,t,w,h*.62,w*.91);
   });
  }
  function bench(s,t){
   prop('wood',56,p=>{
    p.tint='#9e6843';
    const x=s*8.92;
    block('#825737',x,0,t,.75,.49,2.52,'walnut');
    for(const j of [0,1,2])box('#a3784d',x+s*.34,.63+j*.15,t,.109,.126,2.53,'walnut');
    for(const j of sides)box(charcoal,x,.56,t+j*1.15,.85,.39,.09,'metal');
   });
  }
  // The abandoned saloons belong to the same breakable groups as the
  // wheels and cabin. Park them on opposite curbs to leave a moving lane.
  function saloon(x,t,tone,dir){
   if(parkedCar?.(x,t,tone,-dir,176))return;
   prop('metal',176,p=>{
    p.tint=tone;
    block(tone,x,.22,t,1.94,.76,4.71,'metal');
    block('#243746',x,.98,t+.13*dir,1.78,.65,2.25,'metal');
    box(tone,x,1.64,t+.13*dir,1.88,.12,2.32,'metal');
    for(const s of sides){
     const u=t+(s*1.35+.13)*dir;
     box('#314c5e',x,1.28,u,1.76,.083,.82,'metal',0,0,-s*dir*.84);
     box(tone,x+s*.914,1.31,t+.13*dir,.12,.65,.14,'metal');
     box('#778586',x+s*.979,.43,t,.044,.078,4.48,'metal');
     box('#999384',x,.42,t+2.35*s,1.89,.12,.093,'metal');
     for(const a of sides){
      const z=t+1.53*a;
      shape('cyl','matte',black,x+s*.951,.351,z,.69,.18,.69,0,0,pi/2);
      shape('cyl','metal',steel,x+s*1.05,.351,z,.41,.057,.41,0,0,pi/2);
      shape('cyl','metal',black,x+s*1.085,.351,z,.17,.052,.17,0,0,pi/2);
      box(steel,x+s*.98,.866,t+.57*a,.044,.055,.25,'metal');
      box(a===dir?'#c23931':'#dddba9',x+s*.71,.79,t+a*2.365,.475,.19,.076,'glow');
      box(tone,x+s*.86,1.27,t+(.13+a*1.35)*dir,.099,.085,.85,'metal',0,0,-a*dir*.84);
     }
    }
    box(black,x,.72,t-2.37*dir,.88,.32,.067);
    for(let i=0;i<5;i++)box(steel,x+.14*(i-2),.72,t-2.41*dir,.049,.27,.03,'metal');
    for(const a of sides)box(paint,x,.525,t+2.395*a,.46,.11,.031);
   });
  }
  saloon(-4.27,10.36,'#455963',1);saloon(4.09,36.98,'#753840',-1);
  // A glass shelter near the first crosswalk is cover on the sidewalk.
  for(const a of sides)block(iron,5.75,0,21.68+a*2.11,.16,2.77,.16,'metal');
  glass('#98bac9',5.75,.12,21.68,.083,2.53,4.06);
  box(iron,4.98,2.82,21.68,1.93,.19,4.52,'metal');
  box(gold,4.11,2.71,21.68,.085,.097,3.98,'glow');
  block(black,5.28,0,21.68,.54,.48,3.04,'metal');
  box(brass,5.28,.49,21.68,.59,.071,3.07,'metal');
  sign('Ministeri',4.98,2.77,19.36,0,1.9);
  // Palazzi with projecting loggias. Each bay has its own portico, window
  // treatment and a coloured civic standard above the central entrance.
  function palazzo(s,t,tone,roofline,label){
   const height=roofline,piers=[-9,-4.5,0,4.5,9];
   block(tone,23.42*s,0,t,4.38,height,19.86,'plaster');
   for(const [y,w,h,c] of [[.34,.53,.68,cream],[4.02,.58,.34,cream],[8.02,.38,.29,cream],[height,.82,.39,cream],[height+.28,.42,.18,brass]])
    box(c,21.21*s,y,t,w,h,20.05,'plaster');
   for(const j of piers){
    const u=t+j;
    box(cream,21.18*s,height*.5,u,.44,height,.62,'plaster');
    column(s*15.46,u,H-.21,.79,cream);
    box(tone,15.46*s,1.26,u,1.28,2.52,1.28,'plaster');
    box(brass,15.46*s,2.64,u,1.49,.24,1.49,'metal');
    box(gold,15.46*s,9.44,u,1.04,.119,1.04,'glow');
   }
   roof(s<0?-21.25:14.66,s<0?-14.66:21.25,t-9.78,t+9.78,cream);
   box(tone,14.67*s,9.81,t,.57,1.04,19.56,'plaster');
   box(gold,14.51*s,9.38,t,.31,.095,19.49,'glow');
   box(cream,14.58*s,10.43,t,.91,.26,19.79,'plaster');
   for(let i=0;i<4;i++){
    const u=t+(i-1.5)*4.5;
    for(let n=0;n<3;n++){
     const y=2.08+4*n;
     box(cream,s*21.05,y,u,.33,3.15,2.41,'plaster');
     box(charcoal,s*20.85,y,u,.21,2.93,2.21);
     const color=(i+2*n+(s<0?1:0))%3?'#3e4c61':'#bc8756';
     box(color,20.725*s,y,u,.075,2.69,1.96,n===0||color==='#bc8756'?'glow':'matte');
     box(iron,s*20.65,y,u,.12,2.82,.095,'metal');
     box(iron,s*20.65,y+.48,u,.12,.099,2.08,'metal');
    }
    if(i===1||i===2){
     box(wine,s*15.02,6.82,u,.12,4.94,1.82);
     for(const a of sides)box(brass,s*14.94,6.84,u+a*.78,.05,4.86,.058,'metal');
     box(brass,s*14.93,4.53,u,.06,.12,1.74,'metal');
     box(gold,s*14.92,7.05,u,.06,.81,.81,'glow',0,0,pi/4);
    }
   }
   sign(label,14.318*s,9.91,t,-s*pi/2,4.48);
  }
  for(const s of sides){
   palazzo(s,12.1,s<0?'#a56b47':'#b99275',s<0?12.14:13.45,s<0?'Archivio':'Ministero');
   palazzo(s,38.38,s<0?'#c19875':'#994a36',s<0?14.1:12.03,s<0?'Tribunale':'Municipio');
   for(const t of [4,14.2,21.3,30.1,38,47.9])cypress(11.45*s,t,4.24+.18*(Math.floor(t+s)%7));
   for(const t of [10.1,34.67])bench(s,t);
   // A narrow pause in the colonnade opens on a pair of small news kiosks.
   const u=s*19.08;
   block('#304849',u,0,25.22,3.12,2.7,3.65,'metal');
   box('#a56b41',u,2.89,25.22,3.71,.38,4.13,'metal');
   box(black,u-s*1.57,1.68,25.22,.098,1.7,3.02);
   box('#e2b474',u-s*1.641,1.68,25.22,.064,1.37,2.72,'glow');
   box('#563831',u-s*1.82,.94,25.22,.75,.14,3.21,'walnut');
   for(let i=0;i<6;i++)box(['#ac3430','#573b39','#304a61'][i%3],u-s*1.72,1.23,24+i*.47,.11,.44,.39);
   sign('Stampa',u-s*1.88,2.8,25.22,-s*pi/2,2.32);
  }
  anchors([[9.34,2],[-17.87,5.4],[3.77,13.4],[-8.63,16.9],[17.74,18.9],
   [-13.84,25],[-3.13,29.24],[11.68,32.86],[-18.02,37.93],[-7.87,43.3],[18.12,47.4],[3.32,48]]);
  // Alternating stone and brass bands lead to the double-headed eagle.
  for(let i=0;i<13;i++)stripe('#73645a',0,52.07+4*i,28,.044);
  for(const s of sides){
   for(const x of [3.7,4.4,13.26])stripe('#745739',s*x,78,.17,51.81);
   for(let i=0;i<13;i++)stripe(brass,s*4.05,54+i*4,.42,.42,pi/4);
  }
  // Low reflecting basins and split jets flank the central rose. The
  // shallow water is contained by a single solid plinth per fountain.
  function fountain(x,t){
   block('#a18b72',x,0,t,5.94,.76,9.96,'plaster');
   for(const s of sides){
    box(cream,x+2.86*s,.84,t,.36,.25,10.25,'plaster');
    box(cream,x,.84,t+4.92*s,5.58,.25,.36,'plaster');
    box('#88bbbe',x+s*2.65,.799,t,.078,.05,9.4,'glow');
   }
   box('#3f8e98',x,.765,t,5.45,.057,9.43,'metal');
   box('#99d5ea',x,.8,t,5.45,.047,9.43,'glass');
   for(const u of [-2.95,0,2.95]){
    const h=u?1.26:2.11;
    cyl(brass,x,.95,t+u,.52,.33,.52,'metal');
    cyl(ice,x,1.07,t+u,.34,.12,.34,'glow');
    shape('leaf','glass','#bdedfe',x,1.09+h*.5,t+u,.23,h,.23);
    for(const j of sides)
     shape('leaf','glass','#e4fbff',x+j*.25,1.09+h*.34,t+u,.12,h*.78,.12,0,0,-j*.41);
    for(let j=0;j<2;j++)shape('ring','matte','#97bdc0',x,.856,t+u,1.41+j*.76,1.73+j*.76,.026,pi/2);
   }
  }
  // Each stylised bird is a small assembly of gilded quills. The paired
  // heads and spread wings remain readable against the dark stone backing.
  function eagle(x,t){
   block(charcoal,x,0,t,4.33,1.39,3.13,'plaster');
   block('#6e5f4e',x,1.39,t,3.76,4.97,1.72,'plaster');
   for(const h of [.31,1.41,6.32])box(brass,x,h,t,4.49,.14,h===6.32?2.12:3.24,'metal');
   box(wine,x,3.88,t-.899,3.39,4.65,.09);
   const v=t-1.01;
   shape('leaf','metal',brass,x,3.83,v,.86,1.77,.22);
   for(const s of sides){
    const q=(c,u,y,w,h,angle)=>box(c,x+s*u,y,v-.036,w,h,.14,'metal',0,s*angle);
    for(let i=0;i<5;i++){
     q(i%2?'#e6bb65':'#ffd584',.89,4.64-i*.33,1.43-i*.12,.21,.53-i*.21);
     q('#d09c52',.514-i*.067,2.71,.15,1.11-i*.045,.52-i*.08);
    }
    q('#e2b157',.24,4.7,.26,.88,-.48);
    q('#ffd795',.54,5.13,.53,.3,0);
    q('#ecb967',.87,5.02,.32,.13,-.59);
    box(black,x+s*.54,5.15,v-.129,.066,.059,.059);
    box(cream,x+s*1.85,3.9,t-.94,.18,4.85,.29,'plaster');
    box(gold,x+s*1.85,4.39,t-1.12,.08,3.49,.062,'glow');
   }
   pool(x,t-1.82,5);
  }
  for(const s of sides){
   eagle(9.46*s,62);
   fountain(9.02*s,78);
   for(const t of [69.45,86.55,94.78])cypress(13.45*s,t,5.9);
   for(const t of [70.2,86.3])bench(s,t);
   for(const t of [55.44,67,89,101.26])streetLamp(18.47*s,t);
   // A stepped arcade follows the outer curve of the square.
   for(let i=0;i<9;i++){
    const u=54.72+i*5.77,x=s*(17.18+5.3*Math.sin(pi*i/8)),height=5.45+1.9*Math.sin(pi*i/8);
    column(x,u,height,.95,cream);
    box('#d7ba90',x,height+.19,u,1.43,.34,1.43,'plaster');
    cyl(brass,x,height+.51,u,.89,.24,.89,'metal');
    shape('leaf','glow',gold,x,height+.95,u,.77,.77,.77);
    if(i>0){
     const x0=s*(17.18+5.3*Math.sin(pi*(i-1)/8)),h0=5.45+1.9*Math.sin(pi*(i-1)/8);
     const length=Math.hypot(x-x0,5.77),angle=-Math.atan2(x-x0,5.77);
     box(sand,(x+x0)/2,(h0+height)*.5-.42,u-2.885,.91,.77,length,'plaster',angle,0,Math.atan2(height-h0,length));
     box(brass,(x+x0)/2,(h0+height)*.5-.1,u-2.885,1.01,.094,length,'metal',angle,0,Math.atan2(height-h0,length));
    }
   }
  }
  // A low-profile sunburst uses only horizontal geometry. Its paint is part
  // of the plaza, leaving the boss and the entire party free to cross it.
  for(let i=0;i<16;i++){
   const a=pi*i/8;
   stripe(i%2?'#77614c':'#b78847',Math.sin(a)*2.12,78-Math.cos(a)*2.12,.22,i%2?1.02:2.12,a);
  }
  cyl('#75583f',0,.006,78,2.76,.004,2.76);
  cyl('#d3ae6d',0,.009,78,2.46,.003,2.46);
  stripe('#896244',0,78,1.4,1.4,pi*.25);
  anchors([[-15.17,54.16],[4.66,56],[-4.12,61.78],[13.17,65.35],[4.02,70.78],[-17,72],
    [16.8,77.24],[-3.61,81.4],[-10.86,85.8],[5.19,89.76],[15.96,94.62],[-13.65,100.38]]);
 }
 host.UTCapital={build};
})(typeof window==='undefined'?globalThis:window);
