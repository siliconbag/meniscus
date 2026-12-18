from compose import *
import plates as vg,time
from pathlib import Path
start=time.time()
master=Path(sys.argv[1] if len(sys.argv)>1 else '../v5/Meniscus-v5.mp4').resolve()
def frames_on_hold(k,n):
 original,bg,net,detail,final=prepare(k)
 yy=np.arange(H,dtype='f')
 def wipe(a,b,t):
  if t<=0:return a
  if t>=1:return b
  u=clamp1((t*1.27-yy/H)*3.72) if k in [0,3,5] else clamp1((t*1.27-1+yy/H)*3.72)
  return cv.blendLinear(a,b,cv.repeat((1-u)[:,None],1,W),cv.repeat(u[:,None],1,W))
 # The mesh sweeps along the photographed subject. Text settles immediately
 # afterwards. The film itself stays completely still under the light.
 for j in range(n):
  if j<17:
   under=wipe(bg,net,j/13)
   under=mix(under,detail,smooth((j-7)/9))
   out=mix(original,under,smooth((j+.5)/6))
   # Add just the typeset layer; relative differences retain alpha at edges.
   title=smooth((j-1)/9)
   out=cv.addWeighted(out,1,cv.subtract(final,detail),float(title),0)
   out=cv.addWeighted(out,1,cv.subtract(detail,final),-float(title),0)
   if j>=16:out=final
  elif j<n-10:
   y=round((j-16)/(n-26)*1220-70)
   a,b=max(y-68,0),min(y+68,H)
   if a<b:
    out=final.copy()
    power=(np.exp(-((np.arange(a,b,dtype='f')-y)/29)**2)*.23)
    diff=cv.subtract(net[a:b],bg[a:b])
    out[a:b]=cv.add(out[a:b],u8(diff*power[:,None,None]))
   else:out=final
  else:
   u=(n-1-j)/9.
   out=mix(mix(original,net,smooth(u*1.48)),final,smooth((u-.22)/.78))
  yield out
def clamp1(v):return np.clip(v,0,1)
def closing(bgr,i):
 # Final travelling section, drawn in the same moving projection as the film.
 f=vg.frames[i];cam=f['cam']
 vg.eye,vg.fw,vg.up,vg.right=[np.array(cam[a]) for a in ['eye','fw','up','right']]
 vg.foc=960*cam['lens'][0];vg.m=f['m']
 vg.ink=np.zeros((H*2,W*2),np.uint8)
 vg.cone(-math.pi,math.pi,.74)
 for a in f['air']:
  if 0<a[1]<W and 0<a[2]<H:
   cv.circle(vg.ink,(round(2*a[1]),round(2*a[2])),round(max(2,a[3]*1.7)),237,2,cv.LINE_AA)
 mask=cv.resize(vg.ink,(W,H),interpolation=cv.INTER_AREA).astype('f')/255
 peak=cv.resize(cv.GaussianBlur(cv.resize(mask,(480,270),interpolation=cv.INTER_AREA),(0,0),1.45),(W,H))
 u=(i-1001)/119
 X=np.arange(W,dtype='f')/W
 w=(smooth((2.05*u-X)/.22)*smooth((X-2.05*u+1.05)/.25))[None,:]
 wire=mask[:,:,None]*np.float32([130.,222.,45.])+peak[:,:,None]*np.float32([75.,147.,12.])
 return u8(bgr*(1-.61*w[:,:,None])+wire*w[:,:,None])
# Keep the bass onsets of each shot, trim the release before the next cut.
order=[];latest=0
for k,(i,n) in enumerate(zip(stops,holds)):
 while len(order)<i:
  out=len(order)
  if out in [144,240,280,425,576,713,857]:latest=out
  order.append(latest);latest+=1
 order.extend([i]*n)
 latest=i+1
while len(order)<1152:
 out=len(order)
 if out==1000:latest=out
 order.append(latest);latest+=1
assert all(a<=b for a,b in zip(order,order[1:]))
dec=sp.Popen(['ffmpeg','-v','error','-i',str(master),'-an','-vf','scale=in_color_matrix=bt709:in_range=tv:out_range=full','-pix_fmt','bgr24','-f','rawvideo','pipe:1'],stdout=sp.PIPE)
enc=sp.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-video_size','1920x1080','-framerate','60','-i','pipe:0','-an','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-crf','14','-preset','fast','-threads','6','-g','120','-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-video_track_timescale','15360','replay.mp4'],stdin=sp.PIPE)
cur=-1
for n,idx in enumerate(order):
 while cur<idx:
  raw=dec.stdout.read(H*W*3);assert len(raw)==H*W*3
  cur+=1
 if n in stops:
  k=stops.index(n)
  assert abs(np.frombuffer(raw,np.uint8).reshape(H,W,3).astype('f')-src(n)).mean()<1
  pause=frames_on_hold(k,holds[k])
 if idx in stops:out=next(pause).tobytes()
 elif 1001<=idx<=1120:out=closing(np.frombuffer(raw,np.uint8).reshape(H,W,3),idx).tobytes()
 else:out=raw
 enc.stdin.write(out)
 if n%120==0:print(n,idx,round(time.time()-start,2),flush=True)
enc.stdin.close()
assert enc.wait()==0 and dec.wait()==0
print('Replay ready',len(order),flush=True)
