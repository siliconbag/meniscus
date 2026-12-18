"""Build a Pages player from the scene, score and transparent illustration layers."""
from pathlib import Path
import subprocess, sys, re
from PIL import Image
import cv2 as cv
import numpy as np
web = Path(__file__).resolve().parent
root = web.parent
v5, math, out = (root / d for d in ('v5', 'math', 'docs'))
assets = out / 'assets'
assets.mkdir(exist_ok=True, parents=True)
(out/'.nojekyll').touch()

def run(cwd, *args):
    subprocess.run(args, cwd=cwd, check=True)

def make_layers():
    # Reuse the contrast, masks and glow of the film without storing any frames.
    sys.path.insert(0, str(math))
    from compose import glow, smooth, u8, W, H
    X = np.arange(W, dtype='f')[None,:]
    Y = np.arange(H, dtype='f')[:,None]
    for k in range(7):
        def mono(name):
            return cv.imread(str(math / f'{name}{k}.png'), 0).astype('f') / 255
        g = mono('net')
        height = [388,254,255,333,351,258,240][k]
        corner = 1 - smooth((X-[340,370,365,299,304,330,455][k])/552)*.94
        left = (1-smooth((abs(Y-height)-133)/438))*corner
        edge = (1-smooth((X-200)/504))*smooth((Y-686)/315)
        strength = (.792-.601*left-.44*edge)*np.maximum(.14,1-mono('mask')*.99)
        if k==3: strength *= 1-.57*smooth((X-1210)/370)
        if k==4:
            fade = smooth((X-426)/196)
            strength *= .29+.71*fade
            g *= fade
        if k==6:
            fade = 1-(1-smooth((X-573)/230))*(1-smooth((Y-423)/135))
            strength *= .24+.76*fade
            g *= .09+.91*fade
        if k==1: g *= .85
        if k==0: g *= .96
        light = glow(g)
        color = (g[:,:,None]*np.float32([57,240,148]) +
                 light[:,:,None]*np.float32([8,118,60]) + np.float32([1,7,7]))
        alpha = np.maximum(1-np.maximum(.05,strength),color.max(axis=2)/255).clip(.2,1)
        rgba = np.dstack((color / alpha[:,:,None], 255*alpha))
        Image.fromarray(u8(rgba)).save(assets/f'grid{k}.webp', quality=92, method=4)
        labels = Image.alpha_composite(*[Image.open(math/f'{s}{k}.png').convert('RGBA')
                                         for s in ('ann','type')])
        labels.save(assets/f'text{k}.webp', lossless=True, method=4)

def page():
    offline = (v5/'outputs/Meniscus-v5.html').read_text()
    envelope = re.search(r'id="amplitude" d="([^"]+)"',offline)[1]
    source = (v5/'preview.html').read_text().split('<script>')[1].split('</script>')[0]
    html = (web/'template.html').read_text().replace('__ENVELOPE__',envelope)
    html = html.replace('__SCRIPT__',source).replace('__REPLAY__',(web/'replay.js').read_text())
    (out/'index.html').write_text(html)

if __name__=='__main__':
    if '--page-only' not in sys.argv:
        run(v5, sys.executable, 'score.py')
        run(v5, sys.executable, 'build.py')
        run(v5, 'ffmpeg','-v','error','-y','-stream_loop','1','-i','Meniscus.wav',
            '-c:a','libmp3lame','-b:a','192k', str(assets/'meniscus.mp3'))
        run(math,'node','tracks.cjs')
        run(math,'node','mesh.cjs')
        run(math,sys.executable,'plates.py')
        make_layers()
    page()
