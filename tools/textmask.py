import re, numpy as np, pytesseract
from PIL import Image
def textmask(path,shape):
    im=Image.open(path).convert('RGB')
    tm=np.zeros(shape,bool)
    for sc in (1.0,1.5):
        J=im.resize((int(im.size[0]*sc),int(im.size[1]*sc)),Image.LANCZOS) if sc!=1 else im
        d=pytesseract.image_to_data(J,config='--psm 11',output_type=pytesseract.Output.DICT)
        for i,t in enumerate(d['text']):
            t=t.strip(); c=float(d['conf'][i])
            if not t or c<70: continue
            if len(re.sub(r'[^A-Za-z]','',t))<2: continue
            x,y,w,h=[int(v/sc) for v in (d['left'][i],d['top'][i],d['width'][i],d['height'][i])]
            if h<9 or h>45 or w>400: continue
            tm[max(0,y-3):y+h+3,max(0,x-3):x+w+3]=True
    return tm
