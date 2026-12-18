import numpy as np,cv2 as cv,math,sys,os,subprocess as sp
cv.setNumThreads(3)
W,H=1920,1080
stops=[50,156,302,458,605,749,883]
holds=[65,72,90,94,84,89,91]
def smooth(v):
 v=np.clip(v,0.,1.);return v*v*(3.-2.*v)
def u8(a):return np.clip(a,0,255).astype(np.uint8)
def blend(a,b,alpha):
 return u8(a.astype('f')+(b.astype('f')-a)*alpha[:,:,None])
def mix(a,b,t):
 if t<=0:return a
 if t>=1:return b
 return cv.addWeighted(a,1-t,b,t,0)
def src(i):return cv.imread(f'src{i}.png')
def glow(g):
 small=cv.resize(g,(480,270),interpolation=cv.INTER_AREA)
 return cv.resize(cv.GaussianBlur(small,(0,0),4.8)*1.26,(W,H))+cv.GaussianBlur(g,(0,0),3.1)*.82
def prepare(k):
 X=np.arange(W,dtype='f')[None,:];Y=np.arange(H,dtype='f')[:,None]
 p=src(stops[k])
 dark=cv.imread(f'mask{k}.png',0).astype('f')/255
 g=cv.imread(f'net{k}.png',0).astype('f')/255
 height=[388,254,255,333,351,258,240][k]
 corner=1.-smooth((X-[340,370,365,299,304,330,455][k])/552)*.94
 left=(1-smooth((abs(Y-height)-133)/438))*corner
 edge=(1-smooth((X-200)/504))*smooth((Y-686)/315)
 strength=(.792-.601*left-.44*edge)*np.maximum(.14,1.-dark*.99)
 if k==3:strength*=1-.57*smooth((X-1210)/370)
 if k==4:
  fade=smooth((X-426)/196);strength*=(.29+.71*fade);g*=fade
 if k==6:
  fade=1-(1-smooth((X-573)/230))*(1-smooth((Y-423)/135));strength*=.24+.76*fade;g*=.09+.91*fade
 if k==1:g*=.85
 if k==0:g*=.96
 base=u8(p.astype('f')*np.maximum(.05,strength[:,:,None])+np.array([7.,7.,1.],dtype='f'))
 base[::3]=cv.convertScaleAbs(base[::3],alpha=.96)
 light=glow(g)
 add=g[:,:,None]*np.float32([148,240,57])+light[:,:,None]*np.float32([60,118,8])
 net=cv.add(base,u8(add))
 stages=[p,base,net]
 for name in ['ann','type']:
  over=cv.imread(f'{name}{k}.png',-1);alpha=over[:,:,3].astype('f')/255
  net=blend(net,over[:,:,:3],alpha)
  stages.append(net)
 return stages
if __name__=='__main__':
 for k in (map(int,sys.argv[1:]) if sys.argv[1:] else range(7)):
  final=prepare(k)[-1]
  cv.imwrite(f'look{k}.jpg',cv.resize(final,(1120,630),interpolation=cv.INTER_AREA),[1,95])
