import json, base64, io, os
import numpy as np
from PIL import Image
import os
S=os.environ.get('SPRITES','build/sprites/').rstrip('/')+'/'
def load(sheet,i):
    m=json.load(open(S+sheet+'/manifest.json'))
    return Image.open(S+sheet+'/'+m[i]['file']).convert('RGBA')
def trim_frame(im):
    a=np.asarray(im)[:,:,3]>128
    rows=np.where(a.mean(1)>0.5)[0]
    if len(rows): im=im.crop((0,rows[0],im.size[0],rows[-1]+1))
    return im
def enc(im,maxdim,q=82):
    s=min(1.0,maxdim/max(im.size))
    if s<1: im=im.resize((max(1,round(im.size[0]*s)),max(1,round(im.size[1]*s))),Image.LANCZOS)
    b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=6)
    return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
def count(sheet): return len(json.load(open(S+sheet+'/manifest.json')))
A={}
A['mon']=[enc(load(sh,i),128) for sh in ['m01','m00','m02','m03','m04','m05'] for i in range(count(sh))]
A['hero']=[enc(load('eroi',i),128) for i in range(48)]
A['vend']=[enc(load('venditori',i),260) for i in range(18)]
A['spell']=[enc(trim_frame(load(sh,i)),88) for sh in ['magie1','magie2'] for i in range(31)]
A['floor']=[enc(load('pavimenti',i),220) for i in range(11)]
A['wall']=[enc(load('muri',i),220) for i in list(range(1,9))+list(range(10,18))]
A['mapobj']=[enc(load('oggetti_mappa',i),96) for i in range(count('oggetti_mappa'))]
items={}
for sh in ['amuleti','anelli','armature','books','cappelli','cibo','gemme','melee1','melee2','missile','picconi','pozioni1','pozioni2','scarpe','scroll','scudi','staff','wand']:
    items[sh]=[enc(load(sh,i),96) for i in range(count(sh))]
A['items']=items
A['itemmap']=json.load(open(os.path.join(os.environ.get('SPRITES','build/sprites/'),'itemmap.json')))
print(len(A['mon']),len(A['spell']))
s=json.dumps(A)
open('web/assets.json','w').write(s)
print(len(s)/1e6,'MB')
