"""Pack the intermediate map from tirana_extract.py as a standalone ODbL database."""
import gzip,json,re,sys,math,collections
from pathlib import Path
src=json.load(gzip.open(sys.argv[1]))
M=dict(attribution=src['license'],terms="https://opendatacommons.org/licenses/odbl/1-0/",source=src['source'],sourceSHA256=src['sha256'],centre=src['center'],radius=1500,roads=[],buildings=[],areas=[])
landmarks={
 256162012:('kuvendi',16,'#e7d4be'),174510408:('piramida',21,'#eee7d7'),
 175108083:('ethem',14,'#dbc9b0'),233519333:('sahati',35,'#e4d8c0'),
 461375120:('namazgja',37,'#e2ddcc'),469424840:('plaza',85,'#889ca5'),
 1255594721:('downtown',144,'#8196a6'),381061196:('alban',107,'#916253'),
 1249637844:('kultura',22,'#ddcfb3'),465295338:('sky',76,'#55667b'),
 795642504:('arena',112,'#914446'),885643060:('eyes',135,'#65798c'),
 177186612:('toptani',36,'#877876'),236566880:('bank',18,'#c68660'),
 295492165:('twin',58,'#6b8793'),470567604:('twin',58,'#6b8793')}
def num(t,k):
 m=re.match('([0-9.]+)',t.get(k,''))
 try:return float(m[1]) if m else 0
 except ValueError:return 0
roads={'primary':10,'secondary':8,'tertiary':7,'residential':5.6,'service':3.7,'living_street':4.4,'pedestrian':5,'cycleway':1.9,'footway':1.8,'path':1.6,'steps':1.5}
areas={'park':'park','wood':'forest','forest':'forest','water':'water','grass':'park','garden':'park','pitch':'pitch','square':'plaza','recreation_ground':'park','village_green':'park','playground':'park','meadow':'park','scrub':'park'}
inside=0;named=set();levels=0
for i,t,pos,closed in src['rows']:
 p=[int(n) if int(n)==n else n for n in pos]
 d=min((x*x+z*z)**.5 for x,z in zip(p[::2],p[1::2]))
 if d>1660 and len(p)<6:continue
 if t.get('building','no') not in ('no','roof','carport','ruins','bridge','greenhouse','shed','bunker') and closed:
  h=num(t,'height') or num(t,'building:levels')*3.2
  if h and d<=1500:levels+=1
  if not h and t.get('building') in ('house','garage','garages','kiosk','detached','hut'):h=6.3 if t['building'] in ('house','detached') else 3.25
  if h:h=round(min(180,max(2.5,h)),1)
  color=t.get('building:colour','')
  if not re.fullmatch('#[a-fA-F0-9]{6}',color):color=''
  lid,h,color=landmarks.get(i,('',h,color))
  if len(p)>=6 and d<1660:
   M['buildings'].append([h,color,lid,p]);inside+=int(d<=1500)
 elif t.get('highway','').replace('_link','') in roads and t.get('tunnel','no') in ('no','false') and num(t,'layer')==0 and t.get('area','no')!='yes':
  if t.get('layer','').startswith('-'):continue
  kind=t['highway'].replace('_link','')
  if not closed or len(p)<140:
   if closed:p=p+p[:2]
   w=num(t,'width') or (min(5,num(t,'lanes'))*3.2+1 if num(t,'lanes') else roads[kind])
   if kind in ('footway','path','cycleway','steps') and (d>1530 or sum(math.hypot(p[a]-p[a-2],p[a+1]-p[a-1]) for a in range(2,len(p),2))<5):continue
   name=t.get('name','')
   if d<1500 and name:named.add(name)
   M['roads'].append([round(max(1.3,min(18,w)),1),name,p])
 elif closed:
  area=next((areas[t[k]] for k in ('place','natural','leisure','landuse') if t.get(k) in areas),None)
  if t.get('water')=='river':area='water'
  if t.get('highway')=='pedestrian' and t.get('area')=='yes':area='plaza'
  if area:M['areas'].append([area,p])
assert len(M['buildings'])>3000 and len(M['roads'])>2000 and any(b[2]=='kuvendi' for b in M['buildings'])
out=Path('build_apk/assets/tirana-map.js')
out.write_text('// © OpenStreetMap contributors · Open Database License 1.0 · https://www.openstreetmap.org/copyright\nwindow.UTTiranaMap='+json.dumps(M,separators=(',',':'),ensure_ascii=False)+';\n',encoding='utf-8')
print('Build',len(M['buildings']),inside,'in range,',levels,'with height or levels;',len(M['roads']),'road sections,',len(named),'named streets and paths;',len(M['areas']),'areas',out.stat().st_size)
