import sys, os, json
import numpy as np
from PIL import Image
import cv2
from scipy import ndimage as ndi
from seg2 import masks
from textmask import textmask
import functools
DIL=[9]
def crop(a,dist,mfill,region,thr=38):
    ys,xs=np.where(region)
    y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    reg=cv2.dilate(region.astype(np.uint8),np.ones((DIL[0],DIL[0]),np.uint8)).astype(bool)
    sel=reg & mfill.astype(bool)
    if DIL[0]==4:
        clip=np.zeros_like(sel); clip[max(0,y0-4):y1+4,max(0,x0-4):x1+4]=True; sel&=clip
    ys,xs=np.where(sel)
    y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    s=sel[y0:y1,x0:x1]
    l2,n2=ndi.label(s)
    if n2>1:
        ar2=ndi.sum(s,l2,range(1,n2+1)); s=np.isin(l2,[i+1 for i in range(n2) if ar2[i]>=ar2.max()*0.08])
    soft=np.clip((dist[y0:y1,x0:x1]-thr*0.4)/(thr*0.9),0,1)
    inner=cv2.erode(s.astype(np.uint8),np.ones((3,3),np.uint8)).astype(bool)
    alpha=np.where(inner,1.0,np.where(s,soft,0))
    rgba=np.dstack([a[y0:y1,x0:x1].astype(np.uint8),(alpha*255).astype(np.uint8)])
    return Image.fromarray(rgba,'RGBA'),[int(x0),int(y0),int(x1),int(y1)]
def tmasks(path,k,notext=False):
    a,dist,m,f,op=masks(path,k=k)
    if notext: return a,dist,m,f,op
    tm=textmask(path,op.shape)
    m=m&~tm; f=ndi.binary_fill_holes(m).astype(np.uint8)
    f=f&~tm
    op=cv2.morphologyEx(f.astype(np.uint8),cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k)))
    return a,dist,m,f,op
def auto(path,k=7,minfrac=0.12,rowtol=70,notext=False):
    a,dist,m,f,op=tmasks(path,k,notext)
    DIL[0]=4 if notext else 9
    lab,n=ndi.label(op)
    ar=ndi.sum(op,lab,range(1,n+1))
    objs=ndi.find_objects(lab)
    idx=np.argsort(-ar)
    ref=np.median(ar[idx[:min(len(idx),max(3,int((ar>1500).sum()*0.6)))]])
    big=[i for i in range(n) if ar[i]>=ref*minfrac]
    small=[i for i in range(n) if 60<=ar[i]<ref*minfrac]
    groups={i:[i] for i in big}
    def box(i): sl=objs[i]; return sl[1].start,sl[0].start,sl[1].stop,sl[0].stop
    for s in small:
        sx0,sy0,sx1,sy1=box(s); best=None;bd=1e9
        for b in big:
            x0,y0,x1,y1=box(b)
            dx=max(x0-sx1,0,sx0-x1); dy=max(y0-sy1,0,sy0-y1); d=max(dx,dy)
            if d<bd: bd=d;best=b
        if bd<18 and not notext: groups[best].append(s)
    items=[]
    for b,g in groups.items():
        reg=np.isin(lab,[x+1 for x in g])
        x0,y0,x1,y1=box(b)
        items.append(dict(reg=reg,cy=(y0+y1)/2,cx=(x0+x1)/2,y0=y0))
    ws=sorted([ np.ptp(t['reg'].any(0).nonzero()[0])+1 for t in items])
    medw=ws[len(ws)//2] if ws else 1
    ext=[]
    for t in items:
        cols=t['reg'].any(0).nonzero()[0]; x0,x1=cols.min(),cols.max()+1
        w=x1-x0; nsplit=int(round(w/medw)) if w>2.2*medw else 1
        if nsplit<=1: ext.append(t); continue
        prof=t['reg'][:,x0:x1].sum(0).astype(float)
        cuts=[x0]
        for k in range(1,nsplit):
            c=int(w*k/nsplit); lo=int(c-w*0.15/nsplit*2); hi=int(c+w*0.15/nsplit*2)
            cuts.append(x0+lo+int(np.argmin(prof[lo:hi])))
        cuts.append(x1)
        for a_,b_ in zip(cuts[:-1],cuts[1:]):
            r=np.zeros_like(t['reg']); r[:,a_:b_]=t['reg'][:,a_:b_]
            rows_=r.any(1).nonzero()[0]
            ext.append(dict(reg=r,cy=(rows_.min()+rows_.max())/2,cx=(a_+b_)/2,y0=rows_.min(),split=True))
    items=ext
    items.sort(key=lambda t:t['cy'])
    rows=[]
    for t in items:
        for r in rows:
            if abs(r['cy']-t['cy'])<rowtol: r['m'].append(t); break
        else: rows.append(dict(cy=t['cy'],m=[t]))
    out=[]
    for r in rows:
        for t in sorted(r['m'],key=lambda t:t['cx']):
            ff=f
            if t.get('split'):
                cs=t['reg'].any(0).nonzero()[0]; ff=np.zeros_like(f); ff[:,cs.min():cs.max()+1]=f[:,cs.min():cs.max()+1]
            out.append(crop(a,dist,ff,t['reg']))
    return out
def grid(path,cols,rows,k=7,top=0.0,bottom=1.0,x0=0,y0=0,x1=None,y1=None,counts=None,bands=None,spread=False,left=False,notext=False):
    a,dist,m,f,op=tmasks(path,k,notext)
    DIL[0]=4 if notext else 9
    H,W=op.shape; x1=x1 or W; y1=y1 or H
    out=[]
    ch=(y1-y0)/rows
    for r in range(rows):
        n=counts[r] if counts else cols
        cw=(x1-x0)/cols; off=x0+(cols-n)*cw/2
        if spread: cw=(x1-x0)/n; off=x0
        if left: off=x0
        for c in range(n):
            cx0=int(off+c*cw); cx1=int(off+(c+1)*cw)
            cy0=int(y0+r*ch+top*ch); cy1=int(y0+r*ch+bottom*ch)
            if bands: cy0,cy1=bands[r]
            sub=np.zeros_like(op); sub[cy0:cy1,cx0:cx1]=op[cy0:cy1,cx0:cx1]
            lab,nn=ndi.label(sub)
            if nn==0: out.append(None); continue
            ar=ndi.sum(sub,lab,range(1,nn+1)); mx=ar.max()
            keep=[i+1 for i in range(nn) if ar[i]>mx*0.08]
            reg=np.isin(lab,keep)
            # restrict f to cell
            ff=np.zeros_like(f); ff[cy0:cy1,cx0:cx1]=f[cy0:cy1,cx0:cx1]
            out.append(crop(a,dist,ff,reg))
    return out
def save(res,outdir,maxdim):
    os.makedirs(outdir,exist_ok=True)
    man=[]
    for i,r in enumerate(res):
        if r is None: man.append(None); continue
        im,b=r
        s=min(1.0,maxdim/max(im.size))
        if s<1: im=im.resize((max(1,round(im.size[0]*s)),max(1,round(im.size[1]*s))),Image.LANCZOS)
        fn=f"{i:03d}.png"; im.save(os.path.join(outdir,fn)); man.append(dict(file=fn,box=b,size=im.size))
    json.dump(man,open(os.path.join(outdir,'manifest.json'),'w'))
    return man
def contact(outdir,cols=10,cell=110):
    man=json.load(open(os.path.join(outdir,'manifest.json')))
    rows=(len(man)+cols-1)//cols
    sheet=Image.new('RGB',(cols*cell,rows*cell),(255,0,255))
    from PIL import ImageDraw
    d=ImageDraw.Draw(sheet)
    for i,e in enumerate(man):
        x=(i%cols)*cell;y=(i//cols)*cell
        if e:
            im=Image.open(os.path.join(outdir,e['file']))
            im.thumbnail((cell-4,cell-14))
            sheet.paste(im,(x+2,y+12),im)
        d.text((x+2,y),str(i),fill=(0,0,0))
    sheet.save(outdir+'_contact.png')

import pytesseract,re
def ocr_labels(path,man):
    im=Image.open(path).convert('L')
    W,H=im.size
    boxes=[e['box'] if e else None for e in man]
    out=[]
    for i,b in enumerate(boxes):
        if not b: out.append(None); continue
        x0,y0,x1,y1=b; cx=(x0+x1)/2
        ny=H-10
        for j,o in enumerate(boxes):
            if o and j!=i and o[1]>y1-5 and o[0]<x1 and o[2]>x0: ny=min(ny,o[1])
        ny=min(ny,y1+110)
        w=max(x1-x0,170)
        rx0=int(max(0,cx-w/2-25)); rx1=int(min(W,cx+w/2+25))
        reg=im.crop((rx0,int(y1-30),rx1,int(ny)))
        reg=reg.resize((reg.size[0]*2,reg.size[1]*2),Image.LANCZOS)
        t=pytesseract.image_to_string(reg,config='--psm 6')
        lines=[l.strip() for l in t.split('\n') if len(re.sub('[^A-Za-z]','',l))>=2]
        out.append(' '.join(lines))
    return out
