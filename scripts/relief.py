import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image
import sys
a=np.fromfile(sys.argv[1],dtype='<f4').reshape(2892,4326)
a=np.clip(a[:-6],0,3000)
a=gaussian_filter(a,.65)
dy,dx=np.gradient(a,77.,62.)
light=(.66+.96*dx+.62*dy)/np.sqrt(1+2.7*(dx**2+dy**2))
horizon=np.zeros_like(a)
for d in [1,2,4,8,12,16,24,32,48]:
    slope=(np.roll(a,(d,d),(0,1))-a)/(95*d)
    np.maximum(slope,horizon,out=horizon)
shade=(.65+.54*light)*np.clip(1.12-.72*horizon,.54,1)
shade+=np.clip((a-gaussian_filter(a,7))*.0018,-.16,.16)
shade=np.clip(shade,.32,1.42)
shade[a==0]=1
Image.fromarray(np.round(shade*165).astype('uint8')).save('public/shade.png')
a.reshape(481,6,721,6).mean(axis=(1,3)).round().astype('<i2').tofile('public/land.bin')
