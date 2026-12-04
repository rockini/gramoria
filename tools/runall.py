import sys, os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from seg3 import *
import os
P=os.environ.get('SHEETS','/mnt/project-files/').rstrip('/')+'/'
O=os.environ.get('SPRITES','build/sprites/').rstrip('/')+'/'
cfg={
 'm00':('auto',{},128),'m01':('auto',{},128),'m02':('auto',{},128),'m03':('auto',{},128),'m04':('auto',{},128),'m05':('auto',{},128),
 'eroi':('grid',dict(cols=6,rows=8,bands=[(0,123),(147,255),(279,392),(416,509),(533,620),(648,738),(762,862),(886,994)]),128),
 'melee1':('grid',dict(cols=7,rows=3,counts=[6,6,7],spread=True,bands=[(0,225),(290,545),(630,895)]),160),
 'melee2':('grid',dict(cols=7,rows=4,bands=[(0,240),(245,490),(495,735),(740,1010)]),160),
 'wand':('grid',dict(cols=6,rows=4),160),
 'staff':('grid',dict(cols=6,rows=4,counts=[6,6,6,5],left=True,bands=[(0,245),(250,495),(500,745),(750,1010)]),160),
 'magie1':('auto',dict(notext=True),128),'magie2':('auto',dict(notext=True),128),
 'venditori':('grid',dict(cols=6,rows=3,notext=True),300),
 'pavimenti':('auto',dict(notext=True,k=11),256),'muri':('auto',dict(notext=True,k=11),256),
 'm05':('auto',dict(k=11),128),
}
names=sys.argv[1:] or list(cfg)
for n in names:
    kind,kw,md=cfg.get(n,('auto',{},160))
    res=auto(P+n+'.png',**kw) if kind=='auto' else grid(P+n+'.png',**kw)
    man=save(res,O+n,md); contact(O+n)
    if n not in ('eroi','venditori') and not n.startswith('m0'):
        labs=ocr_labels(P+n+'.png',man)
        for e,l in zip(man,labs):
            if e: e['label']=l
        json.dump(man,open(O+n+'/manifest.json','w'),indent=0)
    print(n,len(man))
