#!/usr/bin/env python3
"""Build a self-contained offline character viewer from this checkout.

python tools/skanderbeg_preview.py [--assets build_apk/assets] [--fallback image.png]
    [--gallery gallery.json] [--output dist/preview.html]
Gallery format: [{"file":"a.png", "title":"Title", "caption":"Text"}].
Relative filenames resolve beside gallery.json. A list of [file,title,caption]
rows or a mapping of filename to caption also works.
"""
import argparse
import base64
import html
import json
from pathlib import Path
import re
import subprocess

HERE=Path(__file__).resolve().parent
PROJECT=HERE.parent
args=argparse.ArgumentParser(description=__doc__)
args.add_argument('--assets',type=Path,default=PROJECT/'build_apk'/'assets')
args.add_argument('--gallery',type=Path)
args.add_argument('--fallback',type=Path)
args.add_argument('--output',type=Path,default=PROJECT/'dist'/'preview.html')
opt=args.parse_args()
A=opt.assets.resolve()
# Derive the exact variants and texture files from the live game code. No
# unrelated characters, monsters, audio or maps are embedded in this file.
probe=r"""
const fs=require('node:fs');
const names=['actor-data','sword-pose','skanderbeg','actors','hero-preview'];
const lib=id=>require('./'+id+'.js');
global.window=global;global.THREE=lib('three');
let tier=0;global.UTProfile={skTier:()=>tier};
const urls=new Set();
THREE.TextureLoader.prototype.load=url=>{urls.add(url);return new THREE.Texture()};
names.forEach(lib);
const source=fs.readFileSync('main.js','utf8');
const item=source.match(/\{id:'skanderbeg',name:'Skanderbeg',[^{]*?\}/);
if(!item)throw Error('Missing hero descriptor');
const look=JSON.parse(item[0].replace(/([a-zA-Z0-9_]+):/g,'"$1":').replace(/'/g,'"'));
const raw=window.ARCADE_BODIES;
const data={keys:raw.keys,parents:raw.parents,mouth:raw.mouth};
for(const name of ['variants','accessories']){
 const needed=data[name]={};
 raw[name]=new Proxy(raw[name],{get(map,k){if(k in map)needed[k]=map[k];return map[k]}});
}
const studio=window.UTHeroPreview.studio(THREE);studio.select(look);
let r=0,top=0,boot=0,poses=0;
const v=new THREE.Vector3();
for(tier of [0,1,3]){
 const duration=UTSword.durationFor(tier);
 for(let i=0;i<160;i++){
  studio.frame(duration/40,1.3,i/40,true,'full',true);
  studio.scene.updateMatrixWorld(true);
  for(const name of ['footL','footR','head','hips','handL','handR']){
   const b=studio.pivot.getObjectByName(name);
   if(!b||!b.matrixWorld.elements.every(Number.isFinite))throw Error('Missing joint '+name);
  }
  studio.pivot.traverseVisible(o=>{
   if(!o.geometry||o.isSkinnedMesh||o.material.isShaderMaterial)return;
   const attr=o.geometry.getAttribute('position');
   for(let j=0;j<attr.count;j+=4){
    v.fromBufferAttribute(attr,j).applyMatrix4(o.matrixWorld);
    const dist=Math.hypot(v.x,v.z);
    r=Math.max(r,dist);top=Math.max(top,v.y+.13*dist);boot=Math.max(boot,.13*dist-v.y);
   }
  });
  const sword=studio.pivot.getObjectByName('Seconda spada');
  if(!!sword?.visible!==!!tier)throw Error('Wrong tier');
  poses++;
 }
}
studio.release();
if(!(top>2&&r>1&&Number.isFinite(top+r+boot)))throw Error('Bad rig bounds');
console.log(JSON.stringify({data,look,urls:[...urls],r,top,boot,poses}));
"""
meta=json.loads(subprocess.run(['node','-e',probe],cwd=A,text=True,stdout=subprocess.PIPE,check=True).stdout)
assert list(meta['data']['variants'])==['male1']
assert 'ui-media/albanian_eagle.webp' in meta['urls']
def uri(file):
    file=Path(file)
    raw=file.read_bytes()
    mime={'.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.ttf':'font/ttf'}[file.suffix.lower()]
    if mime.startswith('image/'):
        assert raw.startswith((b'\x89PNG\r\n',b'\xff\xd8',b'RIFF')),file
    return 'data:'+mime+';base64,'+base64.b64encode(raw).decode('ascii')
def compact(value):
    return json.dumps(value,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
def script(text):
    return '<script>\n'+re.sub(r'</script',r'<\\/script',text,flags=re.I)+'\n</script>'
def source(name):
    return (A/name).read_text(encoding='utf-8')
def gallery(path):
    if not path:return ''
    src=json.loads(path.read_text())
    if isinstance(src,dict):
        src=src['screens'] if 'screens' in src else [[k,'',v] for k,v in src.items()]
    if not src:return ''
    esc=html.escape
    controls,labels,figs,rules=[],[],[],[]
    for i,rec in enumerate(src):
        if isinstance(rec,str):rec=[rec]
        if isinstance(rec,dict):rec=[rec.get('file') or rec.get('path') or rec.get('filename'),rec.get('title',''),rec.get('caption','')]
        filename=Path(rec[0])
        if not filename.is_absolute():
            local=path.parent/filename
            if local.is_file() or not filename.is_file():filename=local
        title=esc(rec[1] if len(rec)>1 and rec[1] else f'Scena {i+1}')
        caption=esc(rec[2] if len(rec)>2 else '')
        code=f'view{i}'
        controls.append(f'<input type="radio" name="photos" id="{code}" {"checked" if not i else ""}>')
        labels.append(f'<label for="{code}"><b>{i+1:02}</b> {title}</label>')
        figs.append(f'<figure class="{code}"><img alt="{title}" loading="lazy" src="{uri(filename)}"><figcaption><b>{title}</b>{caption}</figcaption></figure>')
        rules.append(f'#{code}:checked~.{code}{{display:block}}#{code}:checked~.select label[for={code}]{{background:#eee5d3;color:#181917}}#{code}:focus-visible~.select label[for={code}]{{outline:2px solid #ffc669}}')
    return '<section id="galleria"><style>'+''.join(rules)+'</style><div class="sectionhead"><h2>Dal gioco</h2><span class="kicker">Galleria</span></div>'+''.join(controls)+'<div class="select">'+''.join(labels)+'</div>'+''.join(figs)+'</section>'
gallery_html=gallery(opt.gallery)
fallback=opt.fallback or (A/'ui-media/hero-skanderbeg.webp')
element=' '
page=r"""<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; media-src 'none'; base-uri 'none'; form-action 'none'">
<title>Ultimo Turno 2.6.0 Beta</title>
<style>
@font-face{font-family:Turno;src:url("@@FONT@@") format("truetype");font-weight:700;font-display:swap}
:root{--ink:#f7f0e2;--honey:#ffd48b;--steel:#aeb1b9;--line:#ffffff22;--red:#ed3c47;--display:Turno,Impact,'Arial Narrow',sans-serif}
*{box-sizing:border-box}
body{margin:0;background:#0d0e10;color:var(--ink);font:16px/1.48 system-ui,-apple-system,sans-serif}
main{width:min(1200px,100%);margin:auto;padding:0 clamp(14px,3.8vw,52px) max(30px,env(safe-area-inset-bottom))}
header,footer,.sectionhead,.toprow,.transport,.toolbar,.meta,.timing,.angles,.tiers{display:flex;align-items:center}
header,footer,.sectionhead,.toprow,.meta,.timing{justify-content:space-between}
header{height:74px;border-bottom:1px solid var(--line);margin-bottom:26px;gap:12px}
.brand{font:700 italic 32px/.86 var(--display);letter-spacing:-.025em;white-space:nowrap;transform:skewX(-3deg)}
.brand span{color:#ff4851}
.kicker,.edition,.step,.angle,.badge,.number{font-size:11px;font-weight:780;letter-spacing:.13em;text-transform:uppercase;line-height:1.26}
.edition{color:#c3bdb3;margin-left:auto}
a{color:inherit;text-underline-offset:.25em}
header a{color:var(--honey);font-size:14px;font-weight:650;padding:12px 0 12px 8px;white-space:nowrap}
.toprow{margin-bottom:17px}
h1,h2,h3,p,figure{margin:0}
h1,h2{text-transform:uppercase;font:700 clamp(38px,5vw,62px)/1 var(--display);letter-spacing:-.015em}
h2{font-size:36px}
.kicker{color:var(--honey)}
.sectionhead{margin-bottom:20px}
.badge{color:#f2c487;border:1px solid #ac855e88;border-radius:4px;padding:8px 11px;text-align:right}
.player{display:grid;grid-template-columns:minmax(0,1fr) clamp(284px,29vw,350px);border:1px solid var(--line);border-radius:8px;overflow:hidden;background:#151619;box-shadow:0 12px 38px #0002}
.display{min-width:0;display:flex;flex-direction:column;background:#101114}
.stage{position:relative;isolation:isolate;overflow:hidden;flex:1;min-height:clamp(420px,41vw,522px);background:radial-gradient(ellipse at 50% 86%,#7f412a66 0%,transparent 55%),radial-gradient(ellipse at 50% 42%,#464240 0,#2b2c31 34%,#181b20 68%,#101114 99%)}
.stage:before{content:"";position:absolute;inset:0;z-index:-1;background:repeating-linear-gradient(90deg,transparent 0,transparent calc(12.5% - 1px),#f7e7c206 12.5%),linear-gradient(112deg,transparent 32%,#ffb3550b 49%,transparent 49.2%)}
.stage:after{content:"";position:absolute;inset:12px;pointer-events:none;background:linear-gradient(#c9ab7f,#c9ab7f) left top/12px 1px,linear-gradient(#c9ab7f,#c9ab7f) left top/1px 12px,linear-gradient(#c9ab7f,#c9ab7f) right top/12px 1px,linear-gradient(#c9ab7f,#c9ab7f) right top/1px 12px,linear-gradient(#c9ab7f,#c9ab7f) left bottom/12px 1px,linear-gradient(#c9ab7f,#c9ab7f) left bottom/1px 12px,linear-gradient(#c9ab7f,#c9ab7f) right bottom/12px 1px,linear-gradient(#c9ab7f,#c9ab7f) right bottom/1px 12px;background-repeat:no-repeat;opacity:.63}
.stage canvas,.stage .still{position:absolute;inset:0;width:100%;height:100%;display:block}
.still{object-fit:contain;object-position:center}
canvas{touch-action:none;cursor:grab}
canvas:active{cursor:grabbing}
.overlay{position:absolute;top:24px;left:25px;right:25px;display:flex;justify-content:space-between;align-items:center;pointer-events:none}
.angle,.step,.number{font-variant-numeric:tabular-nums}
.step{color:#ffd9a3}
.angle{color:#e1dace}
.tip{font-size:13px;text-align:center;background:#101114c9;border-radius:20px;padding:6px 12px;position:absolute;bottom:15px;left:50%;transform:translateX(-50%);white-space:nowrap;pointer-events:none;color:#f0e8d6}
.controls{padding:10px 20px 14px;border-top:1px solid var(--line);background:#151619}
.toolbar,.transport{gap:7px}
.toolbar{justify-content:space-between}
button,.select label{appearance:none;outline-offset:3px;border:1px solid var(--line);color:inherit;background:#202227;font:inherit;font-size:14px;font-weight:650;line-height:1.25;cursor:pointer;min-height:44px;padding:9px 14px;border-radius:5px;user-select:none;touch-action:manipulation;display:inline-flex;align-items:center;justify-content:center;gap:8px}
button:first-letter{text-transform:uppercase}
button:focus-visible,canvas:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid var(--honey)}
canvas:focus-visible{outline-offset:-4px}
button:hover,.select label:hover{border-color:#f6dfa18c}
button:active{transform:translateY(1px)}
button:disabled,button:disabled:hover{opacity:.5;pointer-events:none}
button svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}
.square{padding:10px;width:44px}
#play{background:#c91e2d;border-color:#ee4754;min-width:121px;color:white}
#flame{min-width:68px;font-variant-numeric:tabular-nums}
button[aria-pressed=true]:not([data-tier]){color:var(--honey);border-color:#d29550a8;background:#32271f}
.timeline{position:relative;height:34px;display:flex;align-items:center}
.rail{display:flex;gap:4px;width:100%;height:5px;pointer-events:none}
.rail i{overflow:hidden;position:relative;border-radius:2px;flex:1;background:#47494d}
.rail i:before{content:"";display:block;width:100%;height:100%;background:var(--honey);transform:scaleX(var(--x,0));transform-origin:left}
input[type=range]{appearance:none;display:block;margin:0;padding:0;position:absolute;inset:0;width:100%;height:34px;cursor:pointer;background:transparent;touch-action:none}
input[type=range]::-webkit-slider-thumb{appearance:none;width:14px;height:14px;border-radius:50%;background:#fff3d4;box-shadow:0 0 0 2px #4e321b}
input[type=range]::-moz-range-thumb{width:14px;height:14px;border-radius:50%;background:#fff3d4;border:0}
.timing{font-size:12px;color:#c1bdb7;font-variant-numeric:tabular-nums;padding-top:1px}
aside{display:flex;flex-direction:column;padding:clamp(19px,2.1vw,31px);border-left:1px solid var(--line);gap:22px}
aside h3{font:700 26px/1 var(--display);text-transform:uppercase;margin-bottom:12px}
.tiers{display:grid;gap:8px}
.tiers button{justify-content:start;padding:13px 15px;min-height:58px;gap:12px}
.tiers button:after{content:"";width:12px;height:12px;border:1.5px solid #aaa49a;border-radius:50%;margin-left:auto}
.tiers button[aria-pressed=true]{background:linear-gradient(95deg,#4c2626,#2b2023);border-color:#d8595c;color:#fff4e3}
.tiers [aria-pressed=true]:after{background:#ffd48b;box-shadow:inset 0 0 0 3px #442727;border-color:var(--honey)}
.number{color:#f4c38a;min-width:23px}
.variant{font-size:17px}
#explain{color:#dfdacf;font-size:15px;min-height:69px;margin-top:12px}
.actionBlock{border-top:1px solid var(--line);padding-top:20px}
.angles{gap:6px;flex-wrap:wrap}
.angles button{flex:1;font-size:13px;padding:7px 10px}
.note{font-size:14px;color:#c2c2c9;margin-top:12px}
#detail{width:100%;margin-top:8px}
#unavailable{color:#fbdbb5;padding:20px}
[hidden],.fallback .only-live{display:none!important}
.fallback .still{z-index:2;background-color:#1b1b1d}
.fallback .stage{aspect-ratio:16/9;min-height:0}
.fallback .player{display:block}
.fallback .overlay,.fallback .tip,.fallback canvas{display:none}
#galleria{padding:35px 0 0}
#galleria input{position:absolute;width:1px;height:1px;opacity:0}
.select{display:flex;gap:7px;flex-wrap:wrap;margin-bottom:14px}
.select label{font-size:14px;min-height:46px}
.select b{opacity:.66;font-size:11px;letter-spacing:.12em}
figure{display:none}
figure img{display:block;width:100%;max-height:76vh;object-fit:contain;border-radius:6px;border:1px solid var(--line);background:#111215}
figcaption{color:#bbbcc2;padding:13px 0 0;font-size:15px}
figcaption b{display:block;font:700 25px/1.2 var(--display);color:var(--ink);margin-bottom:4px}
footer{padding-top:17px;margin-top:28px;border-top:1px solid var(--line);color:#a7a4a8;font-size:13px;gap:9px;flex-wrap:wrap}
@media(max-width:820px) and (orientation:portrait),(max-width:660px){
header{height:55px;margin-bottom:16px}
.brand{font-size:25px}.edition{font-size:10px}.toprow{margin-bottom:10px}
.badge{font-size:10px;padding:6px 8px}.player{display:flex;flex-direction:column}
.stage{flex:none;min-height:0;height:clamp(300px,92vw,480px)}
aside{border-left:0;border-top:1px solid var(--line);padding:16px;gap:14px}
.tiers{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
.tiers button{min-height:58px;padding:7px 3px;flex-direction:column;justify-content:center;gap:5px}
.tiers button:after{display:none}
.variant{font-size:14px}.number{font-size:10px}
aside h3{font-size:21px;margin-bottom:10px}
#explain{font-size:14px;min-height:42px}
.controls{padding:5px 12px 12px}
#play{min-width:99px;padding:8px}
#flame{padding:8px;min-width:44px}
#flame span{display:none}
.actionBlock{padding-top:14px}
.fallback .stage{height:auto}
}
@media(max-height:560px) and (min-width:661px) and (orientation:landscape){
main{padding:0 14px 20px}header{height:42px;margin-bottom:7px}header a{font-size:12px}
.toprow{margin-bottom:7px}h1{font-size:30px}
.brand{font-size:23px}.player{grid-template-columns:1fr clamp(230px,32vw,304px)}
.stage{min-height:clamp(215px,62vh,360px)}
.controls{padding:3px 12px 9px}.timing{display:none}
aside{padding:12px;gap:11px}
aside h3{font-size:18px;margin-bottom:7px}
.tiers{gap:5px}.tiers button{min-height:40px;padding:7px}
.angles{gap:5px}.angles button{padding:5px}
#detail{min-height:39px;margin-top:5px}.actionBlock{padding-top:11px}
#explain,.note{font-size:12px;min-height:0;margin-top:7px}
.variant{font-size:14px}#flame span{display:none}.tip{font-size:11px;bottom:8px}
}
@media(max-width:360px){main{padding-inline:9px}header a{font-size:12px;padding-left:0}header{gap:5px}.toolbar,.transport{gap:4px}.badge{display:none}.square,#flame{width:42px;min-width:42px!important}.variant{font-size:13px}.tip{font-size:12px}.brand{font-size:22px}}
</style>
</head>
<body class="fallback">
<main>
<header><div class="brand">ULTIMO <span>TURNO</span></div><div class="edition">2.6.0 Beta</div>@@GALLERY_LINK@@</header>
<div class="toprow"><h1>Skanderbeg</h1><span class="badge only-live">Anteprima 3D</span></div>
<section class="player" aria-label="Anteprima di Skanderbeg">
<div class="display">
<div class="stage" id="stage">
<img class="still" id="fallback" alt="Skanderbeg in Ultimo Turno" src="@@STILL@@">
<canvas id="model" tabindex="0" role="slider" aria-label="Ruota il personaggio" aria-valuemin="0" aria-valuemax="359" aria-valuenow="0"></canvas>
<div class="overlay"><span class="step" id="stroke">Colpo 1 / 4</span><span class="angle" id="angle">0°</span></div>
<div class="tip">Trascina per ruotare il personaggio</div>
</div>
<div class="controls only-live">
<div class="timing"><span id="current">0,00 s</span><span id="total"></span></div>
<div class="timeline"><div class="rail" aria-hidden="true"><i></i><i></i><i></i><i></i></div><input id="seek" type="range" min="0" max="4000" step="1" value="0" aria-label="Momento della combo"></div>
<div class="toolbar">
<div class="transport">
<button id="play" type="button" aria-label="Pausa"><svg viewBox="0 0 24 24" aria-hidden="true"><path id="playGlyph" d="M8 5v14M16 5v14" stroke-width="4"/></svg><span id="playWord">Pausa</span></button>
<button type="button" id="restart" class="square" title="Ricomincia" aria-label="Ricomincia"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1 6M4 4v6h6"/></svg></button>
</div>
<button id="flame" type="button" aria-label="Fiamme" aria-pressed="false" title="Attiva o disattiva le fiamme"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2c1 6 8 8 7 14a8 8 0 0 1-16-2q0-2 2-5 0 4 3 4C8 8 14 6 13 2Zm-1 11c0 3 5 5 2 8q-5 2-5-3 0-2 3-5Z"/></svg><span>Fiamme</span></button>
</div>
</div>
</div>
<aside class="only-live">
<div><h3>Maestria</h3>
<div class="tiers" role="group" aria-label="Scegli la variante">
<button data-tier="0" aria-pressed="false"><span class="number">00</span><span class="variant">Base</span></button>
<button data-tier="1" aria-pressed="false"><span class="number">01</span><span class="variant">Due spade</span></button>
<button data-tier="3" aria-pressed="true"><span class="number">03</span><span class="variant">Massima</span></button>
</div>
<p id="explain" aria-live="polite"></p></div>
<div class="actionBlock"><h3>Inquadratura</h3><div class="angles" role="group" aria-label="Viste rapide">
<button data-angle="0">Fronte</button><button data-angle="-90">Profilo</button><button data-angle="180">Schiena</button></div>
<button id="detail" aria-pressed="false">Dettaglio dei passi</button>
<p class="note">Guarda come il peso passa da un piede all’altro e come le spalle seguono la rotazione del bacino.</p>
</div></aside>
<div id="unavailable" role="status">Vista statica. Per ruotare Skanderbeg, apri questo file in un browser con WebGL attivo.</div>
</section>
@@GALLERY@@
<footer><span>Ultimo Turno 2.6.0 Beta</span><span>Anteprima offline</span></footer>
</main>
@@CODE@@
</body>
</html>"""
player=r"""(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const body=document.body,canvas=$('model'),stage=$('stage'),seek=$('seek');
 const T=window.THREE,source=@@LOOK@@,textureFiles=@@IMAGES@@;
 let t=0,last=null,playing=true,angle=-.63,fire=false,rank=3,detail=false;
 let waiting=false,visible=true,ready=false,failed=false,handle=0;
 const tierButtons=Array.from(document.querySelectorAll('button[data-tier]'));
 const views=Array.from(document.querySelectorAll('button[data-angle]'));
 const segments=Array.from(document.querySelectorAll('.rail i'));
 const tau=Math.PI*2;
 const text=(node,value)=>{if(node.textContent!==value)node.textContent=value};
 const mark=(node,on)=>node.setAttribute('aria-pressed',String(!!on));
 const sec=value=>value.toFixed(2).replace('.',',')+' s';
 const cycle=()=>window.UTSword.durationFor(rank)*window.UTSword.count;
 const labels={
  0:'Una spada a due mani. Segui il cambio di appoggio fra i quattro colpi.',
  1:'Una spada per mano. Le due lame si aprono al terzo colpo e si incrociano al quarto.',
  3:'Maestria 3 su 3. Le due spade seguono un arco più ampio e la sequenza accelera.'
 };
 function fallback(reason){
  if(failed)return;
  failed=true;ready=false;
  window.cancelAnimationFrame(handle);
  body.classList.add('fallback');$('fallback').hidden=false;
  $('unavailable').hidden=false;
  console.warn('Anteprima statica',reason);
 }
 canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();fallback('WebGL')});
 canvas.addEventListener('webglcontextrestored',()=>location.reload());
 try{
  if(!T||!window.UTSword||!window.UTHeroPreview||!window.ArcActors)throw Error('Modello non disponibile');
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setClearColor(0x000000,0);
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.03;
  T.DefaultLoadingManager.setURLModifier(url=>{
   if(Object.prototype.hasOwnProperty.call(textureFiles,url))return textureFiles[url];
   throw Error('Texture mancante');
  });
  T.DefaultLoadingManager.onError=()=>fallback('Decodifica delle texture');
  T.DefaultLoadingManager.onLoad=()=>request();
  window.UTProfile=Object.freeze({skTier:()=>rank});
  const studio=window.UTHeroPreview.studio(T);
  studio.select(source);
  const scene=studio.scene,camera=studio.camera;
  // A fixed platform keeps the projected foot contacts readable as the
  // shoulders, blade tips and cape travel independently across the frame.
  const disc=new T.Mesh(new T.CircleGeometry(3.35,112),new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`
    varying vec2 p;
    void main(){
     float d=length(p);
     float a=atan(p.y,p.x);
     float marks=step(.73,cos(40.*a))*(smoothstep(1.65,1.74,d)-smoothstep(1.76,1.79,d));
     float circle=1.-smoothstep(.0,.015,abs(d-1.82));
     float guide=1.-smoothstep(.0,.018,abs(d-1.54));
     float shine=exp(-d*d*.93);
     vec3 tone=vec3(.11,.105,.116)+shine*vec3(.19,.147,.10);
     tone+=vec3(.52,.38,.21)*(.68*circle+.21*guide+.43*marks);
     gl_FragColor=vec4(tone,1.-smoothstep(1.92,3.35,d));
    }`}));
  disc.rotation.x=-Math.PI*.5;disc.position.y=-.018;disc.renderOrder=-2;scene.add(disc);
  let width=0,height=0,aspect=1;
  function fit(){
   const w=Math.max(2,stage.clientWidth),h=Math.max(2,stage.clientHeight);
   if(w===width&&h===height)return;
   width=w;height=h;aspect=w/h;
   renderer.setPixelRatio(Math.max(.5,Math.min(window.devicePixelRatio||1,2.25,Math.sqrt(1500000/(w*h)))));
   renderer.setSize(w,h,false);
  }
  function frame(dt){
   const progress=Math.min(3.999999,Math.max(0,4*t/cycle()));
   studio.pivot.rotation.y=angle;
   studio.frame(dt,aspect,progress,fire,'full',true);
  }
  function compose(){
   // Measure all three variants at generation time, then use one constant
   // scale across the four beats. This removes camera pumping between blows.
   const half=detail?Math.max(.85,1.15/aspect):Math.max(@@HALF@@,@@HALFW@@/aspect);
   const target=detail?.52:@@CENTER@@;
   camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;
   camera.position.set(0,target+(detail?1.39:.93),7.4);camera.lookAt(0,target,0);
   camera.updateProjectionMatrix();renderer.render(scene,camera);
  }
  function timeBar(){
   const f=t/cycle(),i=Math.min(3,Math.floor(f*4));
   text($('stroke'),'Colpo '+(i+1)+' / 4');
   text($('total'),sec(cycle()));text($('current'),sec(t));
   seek.value=Math.round(f*4000);
   seek.setAttribute('aria-valuetext','Colpo '+(i+1)+' di 4, '+sec(t));
   for(let j=0;j<4;j++)segments[j].style.setProperty('--x',Math.max(0,Math.min(1,f*4-j)));
  }
  function loop(now){
   waiting=false;
   if(!ready||failed||document.hidden||!visible){last=null;return}
   try{
    fit();
    const elapsed=last==null?0:Math.max(0,(now-last)*.001);
    last=playing?now:null;
    if(playing&&elapsed>0){
     // Animate by elapsed seconds, not by frame count. Divide long frames
     // for the original cloth spring, without slowing the combo clock.
     const count=Math.max(1,Math.min(6,Math.ceil(elapsed/.032)));
     for(let i=0;i<count;i++){
      t=(t+elapsed/count)%cycle();
      frame(Math.min(.035,elapsed/count));
     }
    }else frame(0);
    compose();timeBar();
    if(playing)request();
   }catch(error){fallback(error)}
  }
  function request(){
   if(waiting||!ready||failed||document.hidden||!visible)return;
   waiting=true;handle=window.requestAnimationFrame(loop);
  }
  function pause(on){
   playing=!on;last=null;
   if(playing&&t>=cycle())t=0;
   const name=playing?'Pausa':'Riprendi';
   text($('playWord'),name);$('play').setAttribute('aria-label',name);
   $('playGlyph').setAttribute('d',playing?'M8 5v14M16 5v14':'M6 4l13 8-13 8Z');
   $('playGlyph').setAttribute('stroke-width',playing?4:2);
   $('playGlyph').setAttribute('fill',playing?'none':'currentColor');
   request();
  }
  function turn(value){
   angle=((value%tau)+tau)%tau;
   const degrees=Math.round(angle*360/tau)%360;
   text($('angle'),degrees+'°');
   canvas.setAttribute('aria-valuenow',degrees);
   canvas.setAttribute('aria-valuetext',degrees+' gradi');
   for(const node of views)mark(node,degrees===(Number(node.dataset.angle)+360)%360);
   request();
  }
  function choose(n){
   const fraction=t/cycle();
   rank=n;t=fraction*cycle();last=null;
   for(const node of tierButtons)mark(node,+node.dataset.tier===rank);
   text($('explain'),labels[rank]);
   request();
  }
  for(const node of tierButtons)node.onclick=()=>choose(+node.dataset.tier);
  for(const node of views)node.onclick=()=>turn(Number(node.dataset.angle)*tau/360);
  $('detail').onclick=()=>{
   detail=!detail;mark($('detail'),detail);
   text($('detail'),detail?'Figura intera':'Dettaglio dei passi');
   request();
  };
  $('play').onclick=()=>pause(playing);
  $('restart').onclick=()=>{t=0;pause(false)};
  $('flame').onclick=()=>{fire=!fire;mark($('flame'),fire);request()};
  seek.oninput=()=>{pause(true);t=cycle()*Number(seek.value)/4000;request()};
  let drag=null;
  canvas.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0)return;
   canvas.setPointerCapture(e.pointerId);
   drag={x:e.clientX,angle,id:e.pointerId};
  });
  canvas.addEventListener('pointermove',e=>{
   if(drag?.id===e.pointerId)turn(drag.angle+(e.clientX-drag.x)*tau/Math.max(210,width*.88));
  });
  for(const e of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(e,ev=>{
   if(drag?.id===ev.pointerId)drag=null;
  });
  canvas.addEventListener('keydown',e=>{
   if(e.key==='Home')turn(0);
   else if(e.key==='End')turn(Math.PI);
   else if(e.key==='ArrowRight'||e.key==='ArrowLeft')turn(angle+(e.key==='ArrowRight'?1:-1)*Math.PI/12);
   else if(e.key===' ')pause(playing);
   else return;
   e.preventDefault();
  });
  document.addEventListener('visibilitychange',()=>{last=null;request()});
  window.addEventListener('resize',request);
  if(window.ResizeObserver)new ResizeObserver(request).observe(stage);
  if(window.IntersectionObserver)new IntersectionObserver(items=>{
   visible=items[0].isIntersecting;last=null;request();
  }).observe(stage);
  $('unavailable').hidden=true;$('fallback').hidden=true;
  body.classList.remove('fallback');
  ready=true;choose(rank);turn(angle);pause(!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
 }catch(error){fallback(error)}
})();"""
# Include only the three.js studio. The game's menu and persistent profile
# are deliberately not booted. This viewer cannot read or change a save.
studio=source('hero-preview.js')
if '\n function create(looks,quality)' in studio:
    studio=studio.split('\n function create(looks,quality)')[0]+'\n host.UTHeroPreview={studio};\n})(window);'
libs=['THREE-LICENSE.txt','ui-fonts/OFL-Barlow.txt','actor-media/CREDITS.txt']
licences='\n\n'.join(source(f) for f in libs)
assert '*/' not in licences
parts=['/*\n'+licences+'\n*/',source('three.js'),'window.ARCADE_BODIES='+compact(meta['data'])+';',
       source('sword-pose.js'),source('skanderbeg.js'),source('actors.js'),studio]
textures={name:uri(A/name) for name in meta['urls']}
# Leave room for the original shader's flame extension and the contact feet.
ceiling=meta['top']+.36
bottom=max(.68,meta['boot']+.40)
player=player.replace('@@LOOK@@',compact(meta['look'])).replace('@@IMAGES@@',compact(textures))
player=player.replace('@@HALF@@',str(round((ceiling+bottom)*.5,4))).replace('@@HALFW@@',str(round(meta['r']+.15,4)))
player=player.replace('@@CENTER@@',str(round((ceiling-bottom)*.5,4)))
parts.append(player)
page=page.replace('@@FONT@@',uri(A/'ui-fonts/BarlowCondensed-Bold.ttf')).replace('@@STILL@@',uri(fallback))
page=page.replace('@@GALLERY_LINK@@','<a href="#galleria">Galleria ↓</a>' if gallery_html else '')
page=page.replace('@@GALLERY@@',gallery_html).replace('@@CODE@@','\n'.join(map(script,parts)))
assert not re.search('@@[A-Z_]+@@',page)
assert not re.search(r'<(audio|video|iframe|script\s+src)\b',page,re.I)
assert page.count('<script>')==page.count('</script>')==len(parts)
subprocess.run(['node','--check'],input='\n;\n'.join(parts),text=True,check=True)
opt.output.parent.mkdir(exist_ok=True,parents=True)
opt.output.write_text(page,encoding='utf-8')
print(opt.output,opt.output.stat().st_size,'bytes',meta['poses'],'poses',len(textures),'textures',page.count('<figure '),'screens')
