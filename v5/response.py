"""Modal drive from the actual master. The optical sweep is deliberately slowed."""
from pathlib import Path
from math import pi, tanh, sin, exp
import numpy as np
import wave,json
RADIUS=.145
DENSITY=998.
SIGMA=.0728
G=9.81
SLOW=6.4
BANDS=np.array([34.65, 42.2, 51.9, 64.9])
def k_for(f,depth):
    # Principal Faraday response: (pi*f)^2 = (g*k + sigma/rho*k^3)*tanh(k*h)
    lo,hi=0.,1e4
    for _ in range(60):
        k=(lo+hi)*.5
        if (G*k+SIGMA/DENSITY*k**3)*tanh(k*depth)<(pi*f)**2: lo=k
        else: hi=k
    return k
def analyse(root):
    with wave.open(str(root/'Meniscus.wav')) as f:
        rate=f.getframerate()
        x=np.frombuffer(f.readframes(f.getnframes()),'<i2').reshape(-1,2).mean(1)/32768
    # Hann-windowed spectrum, 120 envelopes/s. A smooth filterbank keeps
    # the modal amplitudes continuous when the bass glides between notes.
    l=round(.076*rate)
    xx=np.pad(x,(l,l+2))
    window=np.hanning(l*2)
    centers=np.arange(0,len(x)+1,rate//120)
    freqs=np.arange(28.,75.)
    kernels=np.exp(-2j*pi*freqs[:,None]*np.arange(2*l)/rate)*(2*window/window.sum())
    bank=np.maximum(0,1-abs(np.log2(freqs[None,:]/BANDS[:,None]))/.315)
    bank/=np.maximum(1,bank.sum(0))
    mat=np.lib.stride_tricks.sliding_window_view(xx,2*l)[centers]
    energy=np.sqrt(((abs(mat@kernels.T)**2)@bank.T)/9.9)
    A=np.zeros(len(BANDS)); drive=[]
    for i,level in enumerate(energy):
        t=i/120
        goal=np.maximum(0,(level-.044)/.49)**.73
        A+=(goal-A)*np.where(goal>A,.145,.031)
        drive.append([round(float(v),5) for v in A])
    modes=[]
    for f in BANDS:
        k=k_for(f,.0028)
        modes.append([round(k*RADIUS,5),round(pi*f/SLOW,5),round((pi*f/k)/SLOW/RADIUS,6)])
    return json.dumps(dict(modes=modes,drive=drive),separators=(',',':'))
if __name__=='__main__':
    for f in BANDS:print(f,'Hz: wavelength (mm)',round(2000*pi/k_for(f,.0028),2))
