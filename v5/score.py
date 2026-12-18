"""Meniscus. Original sampler and score. Run with Python, numpy and scipy."""
import numpy as np, json, wave
from scipy.signal import butter, sosfilt, fftconvolve
from pathlib import Path
root=Path(__file__).resolve().parent
sr=48000
beat=60/100
bar=beat*4
duration=bar*8
N=round(sr*duration)
rng=np.random.default_rng(1290)
tau=2*np.pi
sin=np.sin
exp=np.exp
def time(d): return np.arange(round(sr*d))/sr
def hz(note): return 440*2**((note-69)/12)
def noise(t): return rng.standard_normal(t.size)
def filt(x,f,kind='lowpass',n=2): return sosfilt(butter(n,f,kind,fs=sr,output='sos'),x,axis=0)
def env(t,a,d): return (1-exp(-t/a))*exp(-t/d)
def sample(x):
    x=x*np.minimum(1,np.arange(len(x))[::-1]/300)
    return x/np.max(np.abs(x))
dr,low,keys,pad,fx=[np.zeros((N,2)) for i in range(5)]
def put(bus,start,x,vel=1,pan=0):
    i=round(sr*start)
    if i>=N: return
    a=max(0,-i); b=min(N-i,len(x))
    bus[i+a:i+b]+=x[a:b,None]*vel*np.sqrt([1-pan,1+pan])
# A synthesized kit, sampled once, then sequenced with accents.
t=time(.85)
p=tau*(49*t+101*.035*(1-exp(-t/.035))+380*.003*(1-exp(-t/.003)))
kick=sample(np.tanh(1.85*(sin(p)+.14*sin(2*p))*env(t,.0007,.117))+filt(noise(t),4900)*.34*exp(-t/.005))
t=time(.46)
shell=tau*(184*t+2.7*(1-exp(-t/.009)))
snap=sample(.56*sin(shell)*env(t,.00035,.044)+.24*sin(shell*1.7)*env(t,.0005,.031)+
            filt(noise(t),[950,10800],'bandpass')*(env(t,.0002,.06)*.57+sum(.35*env(np.maximum(0,t-d),.0001,.007) for d in [0,.011,.019])))
t=time(.33)
metal=sum(np.sign(sin(tau*f*t)) for f in (3371,4461,5902,6821,8421,11173))
hat=filt(noise(t)+.14*metal,[7200,15600],'bandpass')
hh=sample(hat*env(t,.00045,.021))
oh=sample(hat*env(t,.001,.081))
rim=sample(sin(tau*842*t+1.2*exp(-t/.004))*env(t,.00022,.012)+.41*sin(tau*1417*t)*env(t,.0003,.031)+.38*noise(t)*exp(-t/.007))
def droplet(f):
    t=time(.32)
    ph=tau*f*(t-.018*(1-exp(-t/.026)))
    return sample((sin(ph)+.17*sin(2.07*ph))*env(t,.00095,.018)+.035*noise(t)*env(t,.0001,.008))
def mallet(m):
    t=time(1.95)
    p=tau*hz(m)*t
    x=sin(p+1.4*exp(-t/.083)*sin(p*2.003))+.36*sin(p*2.002)+.24*sin(3.013*p)*exp(-t/.135)
    return sample(x*env(t,.0028,.31)+.11*sin(4.195*p)*env(t,.001,.047))
def bass(m,d,glide=0):
    t=time(d+.16)
    p=tau*hz(m)*(t+(.013*glide)*(1-exp(-t/.037)))+.05*sin(tau*4*t)
    sub=sin(p+.33*sin(2*p)*exp(-t/.16))+.23*sin(2*p+.23)+.095*sin(3*p)+.055*sin(4*p)
    buzz=filt(np.arcsin(sin(p*2.009+.4*sin(p*3))),590)
    return sample(np.tanh(1.42*sub+.39*buzz)*(1-exp(-t/.019))*exp(-np.maximum(t-d,0)/.033)*(.72+.28*exp(-t/.21)))
def air(start,d,a,reverse=False,pan=0):
    t=time(d)
    x=filt(noise(t),[1450,10800],'bandpass')*.74+filt(noise(t),850)
    s=env(t,.002,.15*d)*x
    put(fx,start,s[::-1] if reverse else s,a,pan)
# Form in F minor. Silences are part of the rhythm.
events=[]
pattern=[[],[(0,.72),(2.75,.5)],[(0,1),(1.5,.76),(3.25,.69)],[(0,.95),(1.75,.69),(2.5,.83)],[(0,1),(1.5,.73),(3,.78),(3.5,.53)],[(0,.97),(2.75,.75),(3.25,.67)],[(0,1),(1.5,.74),(2.5,.8),(3.25,.62)],[(0,1)]]
roots=[29,29,29,25,32,27,29,29]
chords=[[53,60,63,68,72],[53,60,63,68,72],[53,60,63,68,72],[49,56,60,65,68],[56,60,63,70,72],[51,58,65,67,70],[53,60,63,68,72],[41,53,60,67,68]]
for i in range(8):
    off=i*bar
    for j,m in enumerate(chords[i]):
        for side in (-1,1):
            t=time(bar+1.35)
            ph=tau*hz(m)*t*(1+side*.002+rng.uniform(-.001,.001))+rng.random()*6
            voice=sin(ph)+.29*sin(ph*2)+.1*sin(ph*3)+.04*sin(ph*4)
            e=(1-exp(-t/.37))*exp(-np.maximum(0,t-bar+.24)/.41)
            put(pad,off-.19,voice*e,.025*(1 if i<2 else .8),side*.73)
    if i in [0,1,4,6]: air(off+.87,1.53,.081,True,-.4 if i%2 else .4)
    for k,(b,force) in enumerate(pattern[i]):
        start=off+b*beat
        events.append([round(start,5),force])
        put(dr,start,kick,.83*force)
        nextBeat=pattern[i][k+1][0] if k+1<len(pattern[i]) else 4
        length=min(nextBeat-b-.25,(2.6 if i==7 else 1.28 if k==0 else .67))
        put(low,start+.053,bass(roots[i]+(7 if k==2 and i in [3,6] else 0),length*beat,k%2),.47*force)
        air(start+.016,.59,.062*force,False,rng.uniform(-.65,.65))
        for a in range(round(14*force)):
            put(fx,start+.052+rng.uniform(0,.35),droplet(rng.uniform(880,4500)),rng.uniform(.002,.018),rng.uniform(-.93,.93))
    if 1<=i<7:
        put(dr,off+1.2,snap,.39 if i>1 else .25)
        put(fx,off+1.213,snap,.065,.67)
        put(fx,off+1.226,snap,.055,-.68)
        for j in ([3,7,11,14] if i==1 else [0,2,3,5,6,7,9,10,12,14,15]):
            x=(j+.089*(j%2))*beat/4
            put(dr,off+x,oh if j in [6,14] else hh,(.092 if j%2==0 else .04)*rng.uniform(.7,1.13),.45*sin(j*7))
        for j in ([3.5] if i==1 else [.75,2.27,3.75]): put(keys,off+j*beat,rim,.071,rng.uniform(-.8,.8))
seq=[[(2,84,.24),(3.5,79,.09)],[(.5,72,.19),(1.25,75,.11),(2.5,79,.18),(3.5,77,.12)],[(0,72,.225),(.75,84,.118),(1.5,79,.155),(2.5,75,.17),(3.25,72,.137)],[(.5,68,.19),(1.25,72,.136),(2.5,79,.185),(3,77,.13)],[(0,75,.212),(.75,84,.128),(1.5,82,.178),(2.5,79,.167),(3.5,75,.13)],[(.5,70,.171),(1.25,77,.16),(2.75,75,.15),(3.25,67,.11)],[(0,72,.22),(.75,84,.13),(1.5,79,.177),(2.5,75,.163),(3.25,70,.15)],[(0,65,.235),(.5,72,.124),(1.25,79,.11)]]
for i,notes in enumerate(seq):
    for b,m,v in notes: put(keys,i*bar+b*beat,mallet(m),v,rng.uniform(-.5,.5))
put(fx,1.194,droplet(1060),.245)
put(fx,1.262,droplet(1550),.061,.4)
air(.16,1.04,.061,True); air(1.19,.85,.052)
# Dotted eighth ping-pong and a synthesized diffuse stereo impulse response.
mix=keys.copy()
for i in range(1,5):
    delay=round(.45*i*sr)
    mix[delay:]+=filt(keys[:-delay,::(-1 if i%2 else 1)],4100)*(.37**i)
t=time(2.1)
send=mix+.32*pad+.47*fx+.15*filt(dr,900,'highpass')
for ch in [0,1]:
    ir=filt(noise(t),[350,7800],'bandpass')*env(t,.018,.39)
    ir/=np.linalg.norm(ir)
    mix[:,ch]+=.34*fftconvolve(send[:,ch],ir)[:N]
t=time(duration)
duck=np.ones(N)
for s,v in events:
    u=t-s
    duck*=1-.67*v*exp(-np.maximum(u,0)/.14)*np.clip((u+.006)/.006,0,1)
out=dr+low*duck[:,None]+(mix+pad)*(.4+.6*duck[:,None])+fx
out=filt(out,25,'highpass')
out=np.tanh(1.43*out)*np.clip(t/.12,0,1)[:,None]*np.clip((duration-t)/.77,0,1)[:,None]**1.45
out*=.903/np.max(np.abs(out))
with wave.open(str(root/'Meniscus.wav'),'wb') as f:
    f.setparams((2,2,sr,N,'NONE','NONE'))
    f.writeframes(np.round(out*32767).astype('<i2').tobytes())
(root/'events.json').write_text(json.dumps(events))
