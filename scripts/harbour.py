from xml.etree import ElementTree as ET
import sys,json,re,collections
import numpy as np
from scipy.ndimage import grey_opening,gaussian_filter
from shapely import Polygon,constrained_delaunay_triangles
from shapely.geometry.polygon import orient

dem=np.fromfile(sys.argv[1],dtype='<f4').reshape(481,721)
low=grey_opening(dem,size=7)
ground=np.maximum(0,np.where(dem<=40,np.minimum(dem,low+.9),dem))
ground=gaussian_filter(ground,.45)
ground.round().astype('<i2').tofile('public/gibraltar.bin')
ways={}
nodes={}
for path in sys.argv[2:]:
 root=ET.parse(path).getroot()
 for n in root.findall('node'):
  nodes[n.get('id')]=[round(float(n.get('lon')),7),round(float(n.get('lat')),7)]
 for w in root.findall('way'):
  ways[int(w.get('id'))]=([v.get('ref') for v in w.findall('nd')],{v.get('k'):v.get('v') for v in w.findall('tag')})
buildings=[]
roads=[]
def number(value):
 m=re.match(r'^([0-9.]+)\s*m?$',value or '')
 return float(m[1]) if m else 0
for id,(refs,tags) in sorted(ways.items()):
 if any(v not in nodes for v in refs):continue
 points=[nodes[v] for v in refs]
 kind=tags.get('building')
 if tags.get('highway') in ('primary','secondary','trunk','residential','tertiary','service','unclassified','living_street') and 'tunnel' not in tags:
  roads.append([id,tags['highway'],points])
 if not kind or kind in ('no','roof','ruins','construction') or len(points)<4 or refs[0]!=refs[-1]:continue
 p=Polygon(points)
 if not p.is_valid:continue
 p=orient(p.simplify(.000006),sign=1)
 area=p.area*9.97e9
 if area<16:continue
 x,y=p.centroid.coords[0]
 if x<-5.366 or x>-5.337 or y<36.106 or y>36.15:continue
 ring=list(p.exterior.coords)[:-1]
 tri=[ring.index(v) for f in constrained_delaunay_triangles(p).geoms for v in list(f.exterior.coords)[:3]]
 height=number(tags.get('height'))
 levels=number(tags.get('building:levels'))
 if height:method='height'
 elif levels:height=levels*3.1;method='levels'
 else:
  method='estimate'
  height=3.5 if kind in ('garage','garages','shed','hut') or area<45 else 9 if kind in ('industrial','warehouse','hangar') else 6.2 if kind in ('house','detached','terrace') else 18.6 if kind in ('hotel','apartments') else 12.4 if area>240 else 9.3
 buildings.append(dict(id=id,name=tags.get('name:fr',tags.get('name','')),kind=kind,height=round(height,1),levels=levels,area=round(area),method=method,ring=ring,tri=tri))
print(len(buildings),len(roads),collections.Counter(b['method'] for b in buildings),collections.Counter(b['kind'] for b in buildings).most_common(10))
from shapely import LineString,line_merge,MultiLineString
from PIL import Image,ImageDraw,ImageFilter
ls=[LineString([nodes[r] for r in refs]) for refs,t in ways.values() if t.get('natural')=='coastline']
lines=sorted(line_merge(MultiLineString(ls),directed=True).geoms,key=lambda a:a.length,reverse=True)
coast=list(lines[0].coords)+[(-5.3389,36.154),(-5.3565,36.154)]+list(lines[1].coords)
piers=[[tags['man_made'],[nodes[r] for r in refs]] for refs,tags in ways.values() if tags.get('man_made') in ('pier','breakwater','quay')]
islands=[coast]+[list(l.coords) for l in lines[2:]]
json.dump(dict(buildings=buildings,roads=roads,islands=islands,piers=piers),open('public/harbour.json','w'),separators=(',',':'),ensure_ascii=False)
size=(3200,4000)
def pixel(p):return round((p[0]+5.37)*80000),round((36.153-p[1])*80000)
mask=Image.new('L',size)
for ring in islands:ImageDraw.Draw(mask).polygon(list(map(pixel,ring)),255)
base=Image.open('public/gibraltar.jpg').crop((700,400,1100,900)).resize(size,Image.Resampling.BICUBIC)
base=base.filter(ImageFilter.UnsharpMask(16,155,1))
elev=np.array(Image.fromarray(ground.astype('f')).resize(size,Image.Resampling.BILINEAR,box=(280.5,160.5,440.5,360.5)))
rng=np.random.default_rng(42)
grain=rng.normal(0,5,elev.shape).astype('f')
for f in [4,9,16,30]:
 grain+=np.array(Image.fromarray(rng.normal(0,4,(4000//f,3200//f)).astype('f')).resize(size,Image.Resampling.BICUBIC))
dy,dx=np.gradient(elev)
light=np.clip((.87+.85*dx+.64*dy)/np.sqrt(1+dx*dx+dy*dy),.3,1.34)
land=np.array(base,dtype='f')
built=np.clip(1-elev/85,0,1)
for k,c in enumerate([175,165,146]):
 land[:,:,k]=(land[:,:,k]*(1-.69*built)+c*.69*built)*(.4+.68*light)+grain*(1.2-.84*built)
sea=np.zeros_like(land)
edge=np.array(mask.filter(ImageFilter.GaussianBlur(25)),dtype='f')/255
waves=np.array(Image.fromarray(rng.normal(0,4,(3000,850)).astype('f')).resize(size))
for k,c in enumerate([12,90,111]):sea[:,:,k]=c+waves+grain*.32+edge*[17,74,73][k]
im=Image.composite(Image.fromarray(land.clip(0,255).astype('B')),Image.fromarray(sea.clip(0,255).astype('B')),mask)
draw=ImageDraw.Draw(im,'RGBA')
for ring in islands:draw.line(list(map(pixel,ring)),(234,232,210,220),3)
for t,pts in piers:
 line=list(map(pixel,pts))
 if len(line)>3 and line[0]==line[-1]:draw.polygon(line,(162,156,140),outline=(231,226,210))
 else:
  width=9 if t=='breakwater' else 3
  draw.line(line,(19,53,60),width+2)
  draw.line(line,(210,201,178),width)
for _,t,pts in roads:
 line=list(map(pixel,pts))
 width=4 if t=='service' else 6 if t=='residential' else 9
 draw.line(line,(218,213,194,225),width+2,joint='curve')
 draw.line(line,(90,94,94,230),width,joint='curve')
 if width>=9:draw.line(line,(226,219,192,170),1)
shade=Image.new('L',size)
for b in buildings:
 line=list(map(pixel,b['ring']))
 d=b['height']*.85
 hull=[(x+d,y-d*.5) for x,y in line]
 pen=ImageDraw.Draw(shade)
 pen.polygon(hull,122)
 for j in range(len(line)):pen.polygon([line[j-1],line[j],hull[j],hull[j-1]],122)
im.paste((15,31,42),(0,0,*size),shade.filter(ImageFilter.GaussianBlur(1.2)))
im.save('public/quays.jpg',quality=90)
