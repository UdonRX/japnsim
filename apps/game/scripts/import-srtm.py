"""Convert a NASA SRTM GL1 GeoTIFF into the game's versioned sample grid.
Input is the original N35E135.tif from OpenTopography. Requires Python Pillow;
not part of the runtime/build. Uses no API or credentials.
"""
import json,math,sys,hashlib,pathlib
from PIL import Image
path=pathlib.Path(sys.argv[1])
im=Image.open(path)
assert im.size==(3601,3601) and im.mode=='I'
west,east,south,north=135.6618,135.6782,35.0098,35.0232
N=65
def sample(lon,lat):
    x=(lon-135)*3600;y=(36-lat)*3600
    ix,iy=math.floor(x),math.floor(y);a,b=x-ix,y-iy
    vals=[im.getpixel((ix,iy)),im.getpixel((ix+1,iy)),im.getpixel((ix,iy+1)),im.getpixel((ix+1,iy+1))]
    if min(vals)<=-32768:raise ValueError('no-data in region')
    return round(vals[0]*(1-a)*(1-b)+vals[1]*a*(1-b)+vals[2]*(1-a)*b+vals[3]*a*b)
elevations=[sample(west+(east-west)*x/(N-1),north-(north-south)*y/(N-1)) for y in range(N) for x in range(N)]
data={'id':'arashiyama-v1','label':'京都西部・嵐山付近','grid':N,'extentMeters':1500,'bounds':[west,south,east,north],'source':'NASA SRTM GL1 v3 / OpenTopography','doi':'https://doi.org/10.5069/G9445JDF','sourceUrl':'https://opentopography.s3.sdsc.edu/raster/SRTM_GL1/SRTM_GL1_srtm/N35E135.tif','sourceSha256':hashlib.sha256(path.read_bytes()).hexdigest(),'min':min(elevations),'max':max(elevations),'elevations':elevations}
out=pathlib.Path('src/terrain/arashiyama-v1.json');out.write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False)+'\n');print('wrote',out,data['min'],data['max'],len(elevations))
