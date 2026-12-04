import sys, os, json
import numpy as np
from PIL import Image
import cv2
from scipy import ndimage as ndi
def bgcolor(a):
    h,w,_=a.shape
    pts=np.concatenate([a[8:14,:].reshape(-1,3),a[h-14:h-8,:].reshape(-1,3),a[:,8:14].reshape(-1,3),a[:,w-14:w-8].reshape(-1,3)])
    return np.median(pts,axis=0)
def masks(path,thr=38,k=7):
    a=np.asarray(Image.open(path).convert('RGB')).astype(np.int32)
    H,W,_=a.shape
    bg=bgcolor(a); dist=np.sqrt(((a-bg)**2).sum(axis=2))
    m=(dist>thr).astype(np.uint8)
    # kill frame lines touching border
    lab,n=ndi.label(m)
    for i,sl in enumerate(ndi.find_objects(lab)):
        if sl[1].stop-sl[1].start>W*0.7 or sl[0].stop-sl[0].start>H*0.7:
            # remove only thin parts: zero pixels of this comp near border
            pass
    m[:12,:]=0;m[-12:,:]=0;m[:,:12]=0;m[:,-12:]=0
    filled=ndi.binary_fill_holes(m).astype(np.uint8)
    op=cv2.morphologyEx(filled,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k)))
    return a,dist,m,filled,op
if __name__=='__main__':
    for p in sys.argv[1:]:
        a,dist,m,f,op=masks(p)
        lab,n=ndi.label(op)
        ar=ndi.sum(op,lab,range(1,n+1))
        print(os.path.basename(p),(ar>800).sum())
