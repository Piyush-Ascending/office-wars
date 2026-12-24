import numpy as np
from PIL import Image
ims=[]
for k in ('in_lamp','in_sky','out_lamp','out_sky'):
    a=np.load('/tmp/owbake/'+k+'.npy'); print(k,'mean',a.mean(),'p50',np.percentile(a,50),'p90',np.percentile(a,90),'p99',np.percentile(a,99),'max',a.max())
    s=np.percentile(a,97); ims.append((np.clip(a[::-2,::2]/s,0,1)**.45*255).astype(np.uint8))
Image.fromarray(np.concatenate([np.concatenate(ims[:2],1),np.concatenate(ims[2:],1)],0)).save('/tmp/owbake/view.png')
