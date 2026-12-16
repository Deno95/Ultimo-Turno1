/* Graphics only. No identifying hardware strings, network access or saved benchmark.
 * The initial guess is a ceiling. The warmed level can lower it before the menu. */
(function(host){
 'use strict';
 const profiles={
  minimal:{dpr:.94,pixels:320000,min:.45,window:1,slow:32,fast:22},
  low:    {dpr:1.30,pixels:850000,min:.68,window:1.5,slow:27,fast:20},
  medium: {dpr:1.65,pixels:1350000,min:.72,window:2,slow:26,fast:19},
  high:   {dpr:2.25,pixels:Infinity,min:.72,window:4,slow:29,fast:17.3}
 };
 function preference(value){
  return value==='minimal'||value==='low'||value==='medium'||value==='high'?value:'auto';
 }
 function ceiling(nav={},caps={}){
  const cores=Number(nav.hardwareConcurrency)||0,ram=Number(nav.deviceMemory)||0;
  const tex=Number(caps.maxTextureSize)||0;
  if((ram>0&&ram<=1)||(cores>0&&cores<=1)||
     (ram>0&&ram<=2&&cores>0&&cores<=4)||(tex>0&&tex<2048))return 'minimal';
  if((ram>0&&ram<=2)||(cores>0&&cores<=2)||(tex>0&&tex<4096))return 'low';
  if(!caps.isWebGL2||tex<8192||(ram>0&&ram<=4)||(cores>0&&cores<=4)||
    (cores===0&&ram===0))return 'medium';
  return 'high';
 }
 function limit(level,w,h,dpr){
  const p=profiles[level];
  return Math.min(dpr||1,p.dpr,Math.sqrt(p.pixels/Math.max(1,w*h)));
 }
 function adapt(level,ms,scale,max){
  const p=profiles[level];
  if(level==='minimal'){
   // Keep the 3D framebuffer responsive without resizing the DOM or the aim plane.
   // Scale against the pixel ceiling on very large displays, not just CSS width.
   const floor=Math.min(max,Math.max(max*.61,Math.min(p.min,max*.77)));
   if(ms>p.slow)return Math.max(floor,Math.min(max,scale-max*(ms>44?.17:.09)));
   return Math.min(max,scale+(ms<p.fast?max*.055:0));
  }
  if(ms>p.slow){
   const step=level==='high' ? .12 : ms>38 ? .18 : .10;
   return Math.min(max,Math.max(Math.min(p.min,max),scale-step));
  }
  return Math.min(max,scale+(ms<p.fast?(level==='high' ? .05 : .04):0));
 }
 function classify(candidate,samples){
  if(candidate==='minimal'||candidate==='low')return candidate;
  const times=samples.filter(t=>Number.isFinite(t)&&t>=2).sort((a,b)=>a-b);
  if(times.length>=3&&times[Math.floor(times.length/2)]>83)return 'minimal';
  if(times.length<5)return 'low';
  // Ignore a single decode or scheduling hiccup. Repeated missed frames count.
  const typical=times[Math.floor(times.length/2)],tail=times[Math.floor((times.length-1)*.8)];
  if(candidate==='high'){
   if(typical<=20&&tail<=25)return 'high';
   return typical<=44&&tail<=55?'medium':'low';
  }
  return typical<=29&&tail<=36?'medium':'low';
 }
 function sample(candidate,draw,available,raf=host.requestAnimationFrame.bind(host),now=()=>performance.now()){
  // Work is limited to the intro. Never stall the menu waiting for a background tab,
  // query graphics driver strings or block the render thread with a GPU readback.
  if(candidate==='minimal'||candidate==='low')return Promise.resolve(candidate);
  return new Promise(resolve=>{
   let done=false,previous=0,warm=2;
   const samples=[],deadline=now()+550;
   function finish(failed=false){
    if(done)return;
    done=true;clearTimeout(timer);
    resolve(failed?'low':classify(candidate,samples));
   }
   function step(){
    if(done)return;
    const t=now();
    if(t>=deadline||!available()){finish();return}
    if(warm>0)warm--;
    else if(previous&&t>previous)samples.push(t-previous);
    if(samples.length>=10){finish();return}
    try{draw()}catch(error){console.warn('Prova grafica interrotta',error);finish(true);return}
    previous=t;raf(step);
   }
   const timer=setTimeout(finish,600);
   raf(step);
  });
 }
 // Bounded histogram of frame durations. Read only on request, never upload.
 function frameMeter(){
  const buckets=new Uint32Array(1002);
  let frames=0,elapsed=0,slow=0,longest=0;
  function reset(){
   buckets.fill(0);
   frames=elapsed=slow=longest=0;
  }
  function push(ms){
   if(!Number.isFinite(ms)||ms<=0)return;
   frames++;elapsed+=ms;
   longest=Math.max(longest,ms);
   if(ms>40)slow++;
   buckets[Math.min(1001,Math.ceil(ms))]++;
  }
  function summary(){
   let n=0,p95=0;
   while(n<frames*.95&&p95<1001)n+=buckets[++p95];
   return {frames,seconds:elapsed/1000,fps:frames?1000*frames/elapsed:0,
    p95Ms:p95,over40Ms:slow,worstMs:longest};
  }
  return {push,reset,summary};
 }
 // Antialiasing of the default framebuffer is fixed by WebGL at creation.
 // Rendering budgets switch live, including mid-round. An already selected
 // minimal profile can additionally skip the MSAA buffers on the next launch.
 function antialias(mode,nav){
  return mode!=='minimal'&&(preference(mode)!=='auto'||ceiling(nav)!=='minimal');
 }
 // Identity must survive role swaps, the damage material clones, and the menu.
 // Neutral data maps avoid decoding large PBR inputs on entry-level devices.
 // Source art is never changed. Reload the original image on leaving the preset.
 const maps=new Set();
 function resized(image,limit){
  if(!image||Math.max(image.width,image.height)<=limit)return image;
  const scale=limit/Math.max(image.width,image.height);
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(image.width*scale));
  canvas.height=Math.max(1,Math.round(image.height*scale));
  const c=canvas.getContext('2d');
  if(!c||typeof c.drawImage!=='function')return image;
  c.drawImage(image,0,0,canvas.width,canvas.height);
  return canvas;
 }
 function compactMap(T,url,colour,resources){
  const loader=new T.TextureLoader();
  if(typeof document==='undefined'||typeof T.Texture!=='function'||!document.createElement)
   return loader.load(url);
  const tex=new T.Texture();
  let serial=0,compact=null,small=false,disposed=false;
  function apply(image,token,reduced){
   if(!image||token!==serial||disposed)return;
   if(tex.image!==image){
    if(tex.image)tex.dispose();
    tex.image=image;
    tex.needsUpdate=true;
   }
   small=reduced;
  }
  function set(on){
   if(compact===on||disposed)return;
   compact=on;
   const token=++serial;
   if(on&&!colour){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=1;
    const c=canvas.getContext?.('2d');
    if(c?.fillRect){
     c.fillStyle=url.includes('-normal.')?'#8080ff':url.includes('-roughness.')?'#d8d8d8':'#fff';
     c.fillRect(0,0,1,1);
     apply(canvas,token,true);return;
    }
   }
   function install(image){
    if(disposed||token!==serial||!image)return;
    const next=on?resized(image,512):image;
    apply(next,token,next!==image);
   }
   if(tex.image&&!small){install(tex.image);return}
   if(on&&small)return;
   loader.load(url,asset=>install(asset.image));
  }
  maps.add(set);
  if(resources)resources.push({dispose(){disposed=true;maps.delete(set)}});
  set(!!host.UTQuality?.minimal);
  return tex;
 }
 function qualityTextures(minimal){for(const set of maps)set(!!minimal)}
 host.UTGraphics={frameMeter,preference,ceiling,limit,adapt,classify,sample,profiles,
  antialias,compactMap,qualityTextures};
})(typeof window==='undefined'?globalThis:window);
