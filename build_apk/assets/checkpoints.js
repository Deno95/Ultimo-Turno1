/* One stable progress key per milestone. Existing solo and team profiles keep
 * their unlocks, scores and inventory, including the final confrontation. */
(function(host){
 'use strict';
 const worlds=['Casa','Nave','Compagnia','Parlamento'],kinds=['house','ship','office','parliament'];
 const titles=['Villa e giardino','Via del Porto','Porto','Ponte di carico','Sala turbine','Stiva e prua',
  'Scalo merci','Centro dati','Torre','Viale dei Ministeri','Piazza delle Aquile','Emiciclo','Duello finale'];
 const orders=['Attraversa il giardino','Raggiungi il porto','Raggiungi il molo',
  'Entra nella sala turbine','Raggiungi la stiva','Raggiungi la prua',
  'Raggiungi il centro dati','Entra nella torre','Raggiungi il laboratorio',
  'Raggiungi la piazza','Attraversa il portico','Entra nell’emiciclo','Raggiungi il viale'];
 const all=titles.map((title,i)=>{
  const wi=Math.min(3,Math.floor(i/3)),level=i+1,part=Math.min(3,i-3*wi+1);
  return Object.freeze({level,title,part,kind:kinds[wi],world:worlds[wi],number:wi+1,
   objective:orders[i],final:[3,6,9,13].includes(level),duel:level===13,next:level<13?level+1:0});
 });
 const get=level=>all[level-1]||null;
 function district(kind){
  const first=1+kinds.indexOf(kind)*3;
  if(first<1)return null;
  const dir=kind==='house'||kind==='ship'?1:-1;
  const start={house:21,ship:-130.5,office:121,parliament:137}[kind];
  const Z=t=>start+dir*t,T=z=>(z-start)*dir;
  return {first,Z,T,dir,join:kind==='house'?21:Z(104),local(z){return T(z)>=0&&T(z)<=104}};
 }
 // Stations are shared between the two adjoining chapters. Walking across
 // a checkpoint does not reload the scene or roll back changes to buildings.
 function station(level,initial,goal){
  const info=get(level),{kind,part}=info,d=district(kind),house=kind==='house';
  const zone=house?part-2:part-1,extension=zone>=0&&zone<2&&!info.duel;
  const place=(z,yaw=d.dir>0?0:Math.PI)=>({x:0,y:0,z,yaw});
  const from=extension?place(d.Z(zone?53.5:house?1.5:3)):
   house?{...initial}:place(info.duel?5.3:d.Z(106.5));
  const target=extension?place(d.Z(zone?house?101:106.5:53.5)):
   house?place(d.Z(1.5)):level===12?place(5.3):{...goal};
  if(info.duel)from.yaw=Math.PI;
  return {...info,extension,zone,from,target};
 }
 host.UTChapters=Object.freeze({get,district,station,all:Object.freeze(all)});
})(typeof window==='undefined'?globalThis:window);
