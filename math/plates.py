"""Vector plates generated from the exact geometry and camera of seven V5 frames."""
import os,io,math,json
import cv2 as cv,numpy as np
from PIL import Image, ImageFont, ImageDraw
from matplotlib import mathtext,rcParams
from functools import lru_cache
from math import pi,sin,cos,sqrt,exp
rcParams['mathtext.fontset']='stix'
cv.setNumThreads(2)
W,H=1920,1080
stops=[50,156,302,458,605,749,883]
data=json.load(open('data.json'))
frames=data['frames']
base='/System/Library/Fonts/'
mint=(107,255,173); glow=(46,249,133); pale=(222,255,230); white=(250,249,234)
dark=(3,14,17); alt=(169,216,196); gold=(255,202,127)
def clamp(v):return np.clip(v,0,1)
def smooth(v):
 v=clamp(v);return v*v*(3-2*v)
def page(i):
 return json.load(open(f'mesh{i}.json'))
def cc(c,s):return tuple(round(x*s) for x in c)
@lru_cache(None)
def font(sz,style):
 name,idx={'sans':('HelveticaNeue.ttc',0),'bold':('HelveticaNeue.ttc',10),'heavy':('HelveticaNeue.ttc',1),'light':('HelveticaNeue.ttc',7),'mono':('Menlo.ttc',0),'type':('Menlo.ttc',1),'serif':('Supplemental/Georgia Italic.ttf',0)}[style]
 return ImageFont.truetype(base+name,sz*2,index=idx)
def text(x,y,value,sz=28,style='mono',c=mint,align='left',track=0,shadow=False):
 f=font(sz,style)
 widths=[draw.textlength(ch,font=f) for ch in value]
 length=sum(widths)+(len(value)-1)*2*track
 xx=x*2-({'left':0,'center':.5,'right':1}[align])*length
 kwargs=dict(font=f,fill=(*c,255),anchor='ls',stroke_width=4 if shadow else 0,stroke_fill=(0,11,17,184))
 if not track:draw.text((xx,y*2),value,**kwargs)
 else:
  for ch,w in zip(value,widths):
   draw.text((xx,y*2),ch,**kwargs);xx+=w+track*2
def eq(x,y,value,sz=68,limit=760,c=white):
 f=io.BytesIO()
 from matplotlib.font_manager import FontProperties
 mathtext.math_to_image('$'+value+'$',f,prop=FontProperties(size=sz),dpi=144,format='png',color='black')
 alpha=Image.open(f).convert('L').point(lambda x:255-x)
 if alpha.width>limit*2: alpha=alpha.resize((limit*2,round(alpha.height*limit*2/alpha.width)),Image.Resampling.LANCZOS)
 plate.paste((*c,255),(x*2,round(y*2-alpha.height*.5),x*2+alpha.width,round(y*2-alpha.height*.5)+alpha.height),alpha)
def layer():
 global plate,draw
 plate=Image.new('RGBA',(W*2,H*2));draw=ImageDraw.Draw(plate)
def save(name):
 plate.resize((W,H),Image.Resampling.LANCZOS).save(name+'.png',compress_level=1)
def line(pts,c=mint,w=1.6,opacity=255):
 draw.line([tuple(v) for v in 2*np.asarray(pts)],fill=(*c,opacity),width=max(1,round(2*w)),joint='curve')
def dot(x,y,r=4,c=white,outline=False,w=1.4,opacity=255):
 rect=((x-r)*2,(y-r)*2,(x+r)*2,(y+r)*2)
 draw.ellipse(rect,fill=None if outline else (*c,opacity),outline=(*c,opacity),width=max(1,int(2*w)))
def arrow(p,q,c=mint,width=2):
 p=np.array(p);q=np.array(q);d=q-p;d=d/max(1,np.linalg.norm(d));e=d[::-1]*[1,-1]
 line([p,q],c,width);line([q-12*d+6*e,q,q-12*d-6*e],c,width)
def dash(p,q,c=alt,period=14,w=1.25):
 p=np.array(p);q=np.array(q);n=max(1,int(np.linalg.norm(q-p)/period))
 for k in range(n):line([p+(q-p)*k/n,p+(q-p)*(k+.46)/n],c,w,200)
def project(X):
 d=np.asarray(X)-eye
 Z=np.einsum('...i,i->...',d,fw)
 return np.stack((960+foc*np.einsum('...i,i->...',d,right)/Z,540-foc*np.einsum('...i,i->...',d,up)/Z),axis=-1)
def points(r,a,y):
 r,a,y=np.broadcast_arrays(r,a,y)
 return np.stack((r*np.cos(a),y,r*np.sin(a)),axis=-1)
def ring(r,y,start=0,end=pi*2,steps=301):
 return project(points(r,np.linspace(start,end,steps),y))
def wire(pts,v=180,width=1.4):
 p=np.array(pts)
 if len(p)<2:return
 cv.polylines(ink,[np.int32(np.round(p*2))],False,int(v),max(1,round(2*width)),cv.LINE_AA)
def mesh(X,nx=1,ny=1,opacity=1,w=1.45,fill=.8,zoom=None,heading=0):
 X=np.asarray(X)
 uv=project(X)
 if zoom is not None:uv=(uv-zoom[0])*zoom[1]+zoom[2]
 if np.max(uv[:,:,0])<0 or np.min(uv[:,:,0])>W or np.max(uv[:,:,1])<0 or np.min(uv[:,:,1])>H:return
 A=np.gradient(X,axis=0);B=np.gradient(X,axis=1);N=np.cross(A,B)
 v=np.sum(N*(eye-X),axis=-1)
 if heading==0:heading=-1 if np.sum(v>0)>np.sum(v<0) else 1
 front=v*heading>0
 if fill:
  hull=cv.convexHull(np.int32(uv.reshape(-1,2)*2))
  if np.ptp(uv[:,:,1])<440:cv.fillConvexPoly(cover,hull,int(255*fill),cv.LINE_AA)
  else:
   for j in range(1,len(uv)):
    cv.fillConvexPoly(cover,cv.convexHull(np.int32(uv[j-1:j+1].reshape(-1,2)*2)),int(255*fill),cv.LINE_AA)
 for axis,step in [(0,nx),(1,ny)]:
  segs=[]
  for a,b in zip(np.moveaxis(uv,axis,0)[::step],np.moveaxis(front,axis,0)[::step]):
   wire(a,opacity*63,w*.67)
   for path in np.split(a,np.flatnonzero(b[1:]!=b[:-1])+1):
    if len(path)<2:continue
    if b[np.argmin(((a-path[len(path)//2])**2).sum(1))]:segs.append(path)
  for pp in segs:wire(pp,234*opacity,w)
def droplet(params,res=32):
 x,y,z,r,s,h,dx,dz,odd,an=params
 a,b=np.meshgrid(np.linspace(0,2*pi,res+1),np.linspace(-pi/2,pi/2,1+int(.75*res)))
 Y=np.sin(b);g=(1+odd*.5*Y*(5*Y*Y-3))/(1+3*odd**2/7)**(1/3)
 yy=(Y*g-.085*odd)*h
 xx=np.cos(a)*np.cos(b)*g*s*(1+an)+yy*dx
 zz=np.sin(a)*np.cos(b)*g*s/(1+an)+yy*dz
 return np.stack([x+r*xx,y+r*yy,z+r*zz],axis=-1)
def plot_jet(lo=500,hi=1820,alpha=1):
 for sh in M['shapes']:
  X=np.asarray(sh);uv=project(X);cx,cy=np.mean(uv,axis=(0,1))
  if not lo<cx<hi or not -50<cy<1160:continue
  if len(sh)>30:
   mesh(X,4,2,alpha,1.15,.42)
  elif len(sh[0])>14:mesh(X,2,4,alpha*.74,1.2,0)
def profile(r):
 r=np.array(r)
 return np.where(r<.324,m+.011-.166*(r/.324)**2.15,np.where(r<.875,m-.155+.335*(r-.324),np.where(r<1.061,.029585+.085*np.maximum(0,np.sin(pi*(r-.875)/.186))**.74+.016*(r-.875)/.186+m*(1-smooth((r-.875)/.186)),.057)))
def cone(fr=0,to=1,light=1):
 offset=math.atan2(eye[2],eye[0])
 r=np.r_[np.linspace(0,.324,60),np.linspace(.324,.875,15),np.linspace(.875,1.061,45),np.linspace(1.061,1.255,10)]
 for a in np.linspace(fr,to,1+int((to-fr)*16)):
  wire(project(points(r,offset+a,profile(r))),light*117,1.1)
 for r in np.r_[np.arange(.024,.324,.023),np.arange(.324,.875,.041),np.linspace(.875,1.061,14),1.085,1.114,1.23,1.255]:
  wire(ring(r,profile(r),offset+fr,offset+to),light*(247 if r in [.324,1.085,1.255] else 153),1.45)
def mark(p,r=9):
 dot(*p,r,mint,True,1.5);dot(*p,2.8,white)
def leader(p,q,label,sub=None):
 x,y=q
 line([p,(x-37,y),q],mint,1.65);mark(p)
 text(x+15,y+9,label,30,'mono',pale,shadow=True)
 if sub:text(x+15,y+46,sub,20,'mono',mint,track=1.5,shadow=True)
def card(k):
 global ink,cover,eye,fw,up,right,foc,F,m,M
 i=stops[k];M=page(i);F=frames[i];m=F['m']
 cam=F['cam'];eye,fw,up,right=[np.array(cam[a]) for a in ['eye','fw','up','right']];foc=960*cam['lens'][0]
 ink=np.zeros((H*2,W*2),np.uint8);cover=ink.copy()
 layer()
 if k==0:
  sh=np.array(M['shapes'][0]);uv=project(sh)
  mesh(sh,8,2,1,1.8,.88,heading=-1)
  low=uv[:,:,1].max()
  bx=1335;gy=project([0,.011,0])[1]
  dash((965,low),(bx+25,low));dash((956,gy),(bx+25,gy))
  arrow((bx,(gy+low)/2),(bx,low));arrow((bx,(gy+low)/2),(bx,gy))
  val=31.32*(1-(F['t']/1.19)**2)
  text(bx+29,(gy+low)/2+9,('h = %.1f мм'%val).replace('.',','),32,'mono',pale,shadow=True)
  for r in [.03,.065,.107,.153]:
   wire(ring(r,profile(r)),122,1.3)
  for a in np.linspace(0,pi*2,24,endpoint=False):
   r=np.linspace(.01,.153,20);wire(project(points(r,a,profile(r))),89,1.0)
  mark(project([0,.011,0]),8)
 elif k==1:
  cone(-2.95,1.25)
  origin=project([0,m+.011,0]);a=math.atan2(eye[2],eye[0])-.59
  q=project(points(1.25,a,.057))
  line([origin,q],mint,2.6);mark(q,7);mark(origin,6)
  mid=(origin+q)/2;text(mid[0]+8,mid[1]-15,'r',45,'serif',white,shadow=True)
  line(ring(1.25,.057,a-1.86,a),white,2)
  tick=np.linspace(a-1.86,a+.045,40)
  for j,b in enumerate(tick):
   line(project(points([1.25,1.282 if j%5==0 else 1.267],b,.057)),mint,1.5)
  leader(project(points(1.255,a-1.86,.057)),(1510,218),'θ','УГОЛ ПОВОРОТА')
 elif k==2:
  plot_jet(934,1865,.76)
  for r in [.299,.324,.344]:
   wire(ring(r,profile(r)),176,1.45)
  for r in np.arange(.038,.292,.037):
   wire(ring(r,profile(r)),105,1.1)
  xx=np.arange(830,1796,2);a=(xx-830)/965*.74
  amp=np.exp(-5.85*a)*103
  yy=202-amp*(np.cos(27.2*a)+.21507*np.sin(27.2*a))
  dash((816,202),(1818,202),alt,18)
  line(np.c_[xx,yy],mint,3)
  for sign in [1,-1]:line(np.c_[xx,202+sign*amp],alt,1,140)
  j=np.argmin(abs(a-(F['t']-4.894)))
  line([(xx[j],yy[j]),(xx[j],322)],alt,1.5);mark((xx[j],yy[j]),9)
  text(xx[j]+15,316,('%.1f мм'%(145*m)).replace('.',',').replace('-','−'),27,'mono',pale,shadow=True)
  text(1817,242,'t',30,'serif',pale)
 elif k==3:
  ids=[1985,2156,2157,2158,2159];selected=M['indicesById']
  for id in [1984,2179,2180,2181,2182,2183]:
   if str(id) in selected:mesh(droplet(selected[str(id)],24),2,2,.48,1.25,.45,heading=-1)
  for n,id in enumerate(ids):
   p=selected[str(id)]
   o=project(p[:3]);r=p[3]*145
   mesh(droplet(p,20),2,2,1,1.5,.76,heading=-1)
   end=375+n*120
   rad=next(q[3] for q in F['air'] if q[0]==id)
   line([(o[0]+rad+7,o[1]),(1302,o[1]),(1408,end),(1475,end)],mint,1.55)
   dot(1475,end,3.5,white)
   text(1501,end+9,('r'+'₁₂₃₄₅'[n]+' = %.2f мм'%r).replace('.',','),29,'mono',pale,shadow=True)
  text(1500,304,'РАДИУСЫ',22,'bold',mint,track=4,shadow=True)
 elif k==4:
  amp=np.array(F['drive']);wk,omega,_=np.array(data['modes']).T
  arg=omega*F['t']+np.arange(4)*.77
  theta=np.linspace(0,pi*2,530)
  r=np.linspace(.302,.510,41)[:,None]
  a=theta[None,:];z=r-.327
  h=0
  for j,n in enumerate([10,14,17,22]):
   ring1=np.cos(wk[j]*z+.26*np.sin(6*a))
   lobes=np.cos(n*a+.38)*np.cos(z*sqrt(wk[j]**2-n*n/.1069))
   cells=np.cos(wk[j]*r*np.cos(a+pi/6))*.54+np.cos(wk[j]*r*np.sin(a+pi/6)+.57)*.46
   h+=amp[j]*((.8*ring1+.46*lobes+.57*cells)*sin(arg[j])+.28*(lobes-cells)*cos(arg[j]))
  q=project(points(r+.006*h,a,m-.106+.015*h))
  for j,row in enumerate(q[::2]):wire(row,110+110*(.5+.5*cos(j*.66)),1.4)
  for row in q.transpose(1,0,2)[::7]:wire(row,97,1.0)
  leader(q[24,np.argmax(q[24,:,0])],(1490,278),'λ ≈ 9,46 мм','ДЛИНА ВОЛНЫ')
  for j,(v,label) in enumerate(zip(amp,['34,65','42,20','51,90','64,90'])):
   yy=602+48*j
   text(103,yy+7,label+' Гц',22,'mono',pale if j==2 else alt)
   line([(248,yy),(470,yy)],mint,2,92)
   line([(248,yy),(248+220*v,yy)],mint if j==2 else alt,6)
 elif k==5:
  pool=M['indicesById']
  for id in [3561,3842,3788,3912]:
   if str(id) not in pool:continue
   pts=[]
   for f in frames[726:778]:
    row=next((a for a in f['air'] if a[0]==id),None)
    if row and row[6]==0:pts.append(project(row[8:11]))
   if len(pts)>3:
    wire(pts,213 if id==3561 else 109,2 if id==3561 else 1.45)
    for pt in pts[::3]:dot(*pt,2.5,mint)
   mesh(droplet(pool[str(id)],14),2,2,1,1.13,.63,heading=-1)
  p=pool['3561'];o=project(p[:3]);center=np.array([1540,348]);zoom=10
  mark(o,28);line([o+[28,0],(1180,o[1]),(1308,312),(1351,312)],mint,1.6)
  dot(*center,185,alt,True,1.2,174)
  for j in range(60):
   a=pi*j/30;d=np.array([cos(a),sin(a)])
   line([center+d*187,center+d*(200 if j%5==0 else 191)],mint,1.5)
  mesh(droplet(p,48),2,2,1,1.65,.88,(o,zoom,center),-1)
  text(1540,596,'×10    r = 1,53 мм',25,'mono',pale,'center',shadow=True)
  arrow(o+[0,34],o+[0,177],white,2.5);text(o[0]+18,o[1]+160,'g',41,'serif',white,shadow=True)
 elif k==6:
  cone(-pi,pi,.54)
  plot_jet(0,1930,.98)
  for val in M['indicesById'].values():
   if val[3]>.005:mesh(droplet(val,12),2,2,1,1,.5,heading=-1)
  for a in F['air']:
   if 550<a[1]<1810 and 164<a[2]<962:dot(a[1],a[2],2.75,pale)
  text(1816,905,'Δt = 1/240 с',32,'mono',pale,'right',shadow=True)
 save(f'ann{k}')
 cv.imwrite(f'net{k}.png',cv.resize(ink,(W,H),interpolation=cv.INTER_AREA))
 cv.imwrite(f'mask{k}.png',cv.resize(cover,(W,H),interpolation=cv.INTER_AREA))
 make_title(k,i)
def make_title(k,i):
 layer()
 hdr,expr,desc,sz,limit=[
  ('Падение капли',r'h(t)=h_0-\frac{gt^2}{2}', 'Капля падает все быстрее.',82,638),
  ('Форма динамика',r'x=r\cos\theta\quad z=r\sin\theta','Вращение профиля вокруг оси\nзадает форму динамика.',64,691),
  ('После удара',r'x(t)=A e^{-\gamma t}\cos(\omega t-\varphi)','Бас толкает диффузор.\nКолебания затухают.',60,678),
  ('Распад струи',r'V=\sum_{i=1}^{5}V_i','Одна струя, пять капель.\nОбщий объем сохраняется.',66,530),
  ('Стоячая волна',r'51{,}9\,\mathrm{Hz}\;\div\;2=25{,}95\,\mathrm{Hz}','Частота волны вдвое\nниже частоты баса.',51,573),
  ('Полет капли',r'm\vec{a}=m\vec{g}+\vec{F}_{D}','Тяжесть тянет каплю вниз.\nВоздух тормозит ее полет.',74,670),
  ('Для каждой капли',r'\vec{p}_{i}(t+\Delta t)=\vec{p}_{i}(t)+\vec{v}_{i}(t+\Delta t)\,\Delta t','Положение каждой капли\nобновляется 240 раз в секунду.',51,803)
 ][k]
 if k==4:expr=r'f_2=\frac{f_1}{2}';sz=68
 if k==6:expr=r'\Delta\vec p_i=\vec v_i\,\Delta t';sz=73
 x=96;y=139 if k not in [0,3,4] else [251,0,0,228,202][k]
 text(x,y,'0'+str(k+1),29,'type',mint);line([(151,y-10),(212,y-10)],mint,2)
 text(237,y,hdr.upper(),26,'bold',mint,track=3)
 eq(x,y+(123 if k==3 else 108),expr,sz,limit)
 for j,s in enumerate(desc.split('\n')):text(x,y+(267 if k==3 else 221)+j*44,s,34,'sans',white)
 if k==4:text(103,862,'51,90 Гц   →   25,95 Гц',26,'mono',mint)
 if k==5:
  eq(99,y+325,r'F_D',27,60,alt)
  text(150,y+331,'-  сопротивление воздуха',23,'sans',alt)
 text(1825,94,'КАДР   '+str(i+1).zfill(4),21,'mono',alt,'right',1)
 for x0 in [1624,1634]:line([(x0,76),(x0,94)],mint,5)
 text(96,1006,'МАТЕМАТИКА ВОДЫ',20,'bold',pale,track=4)
 for j in range(7):line([(96+j*47,959),(132+j*47,959)],mint,4,255 if j<=k else 76)
 save(f'type{k}')
if __name__=='__main__':
 import sys
 for k in (map(int,sys.argv[1:]) if sys.argv[1:] else range(7)):
  print(k,flush=True);card(k)
