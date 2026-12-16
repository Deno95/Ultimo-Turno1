"""Generate an intermediate ODbL extract for the offline Tirana map.
Run manually with Python 3, osmium and shapely. Uses only public geographic
data from OpenStreetMap via Geofabrik. No personal metadata or imagery.
"""
from pathlib import Path
import math, json, hashlib, subprocess, tempfile, gzip

def extract(dest):
    import osmium
    from shapely.geometry import Polygon,LineString,Point
    import shapely
    url='https://download.geofabrik.de/europe/albania-latest.osm.pbf'
    with tempfile.TemporaryDirectory() as d:
        path=Path(d)/'albania.osm.pbf'
        subprocess.run(['curl','-fsSL','--retry','3','--max-time','150','--proto','=https','--proto-redir','=https',url,'-o',str(path)],check=True)
        coord=(41.3259852,19.823048)
        pbf=hashlib.sha256(path.read_bytes()).hexdigest()
        rows=[]
        class Roads(osmium.SimpleHandler):
            def way(self,w):
                t=w.tags
                if not any(k in t for k in ('building','highway','landuse','waterway','leisure','natural','building:part','water','place')):return
                if not w.nodes or not w.nodes[0].location.valid():return
                first=w.nodes[0]
                if abs(first.lat-coord[0])>.035 or abs(first.lon-coord[1])>.05:return
                ll=[(p.lon,p.lat) for p in w.nodes if p.location.valid()]
                if len(ll)<2:return
                tags={k:t[k][:120] for k in ('building','highway','landuse','waterway','leisure','natural','building:part','water','place','name','name:en','height','building:levels','building:colour','roof:colour','building:material','lanes','width','bridge','tunnel','layer','area','amenity') if k in t}
                rows.append([w.id,tags,ll])
        Roads().apply_file(str(path),locations=True,idx='flex_mem')
        candidates=[(i,t.get('name')) for i,t,ll in rows if 'kuvendi' in t.get('name','').lower() or i==256162012]
        print('Assembly', candidates,flush=True)
        center=next((Polygon(ll).centroid for i,t,ll in rows if i==256162012),Point(coord[1],coord[0]))
        xscale=111320*math.cos(math.radians(center.y))
        ring=Point(0,0).buffer(1700,quad_segs=96)
        selected=[]
        for i,t,ll in rows:
            poly=ll[0]==ll[-1] and len(ll)>3
            points=[((x-center.x)*xscale,(center.y-y)*111100) for x,y in ll]
            geom=(Polygon(points) if poly else LineString(points))
            if not geom.is_valid:geom=shapely.make_valid(geom)
            if not geom.intersects(ring):continue
            for cut in shapely.get_parts(geom.intersection(ring).simplify(.32,preserve_topology=True)):
                if cut.geom_type not in ('LineString','Polygon'):continue
                if cut.geom_type=='Polygon':
                    if cut.area<5:continue
                    pts=list(cut.exterior.coords)[:-1]
                else:pts=list(cut.coords)
                selected.append([i,t,[round(z,1) for p in pts for z in p],cut.geom_type=='Polygon'])
        print(len(selected),'map features',pbf,flush=True)
        dest.write_bytes(gzip.compress(json.dumps(dict(source=url,license='© OpenStreetMap contributors · ODbL 1.0 https://www.openstreetmap.org/copyright',sha256=pbf,center=[center.y,center.x],rows=selected),separators=(',',':'),ensure_ascii=False).encode(),mtime=0))
if __name__=='__main__':
    import sys
    extract(Path(sys.argv[1]))
