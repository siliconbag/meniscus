"""Pack JS, the score and its actual envelope into a single offline page."""
from pathlib import Path
from response import analyse
import base64,subprocess,wave,array,sys
p=Path(__file__).resolve().parent
out=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else p/'outputs'
out.mkdir(exist_ok=True)
src=(p/'scene.js').read_text().replace('__MOTION__',(p/'motion.js').read_text()).replace('__WATER__',(p/'water.js').read_text()).replace('__IMPRINT__',(p/'imprint.js').read_text()).replace('__FANS__',(p/'ligaments.js').read_text()).replace('__FILM__',(p/'film.js').read_text()).replace('__WAVES__',(p/'waves.js').read_text()).replace('__SPECTRUM__',analyse(p)).replace('__BEATS__',(p/'events.json').read_text())
(p/'preview.html').write_text('<!doctype html><meta charset="UTF-8"><link rel="icon" href="data:,"><canvas></canvas><script>'+src+'</script>')
subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(p/'Meniscus.wav'),'-c:a','libmp3lame','-b:a','256k',str(p/'music.mp3')],check=True)
with wave.open(str(p/'Meniscus.wav')) as wav:
    env=[]
    for i in range(240):
        x=array.array('h',wav.readframes(wav.getnframes()//240))
        env.append((sum(k*k for k in x)/len(x))**.5)
path=''
for i,v in enumerate(env):
    h=round(1+16*(v/max(env))**.75)
    path+=f'M{i*4} {18-h}h2v{h*2}h-2Z'
(out/'Meniscus-v5.html').write_text((p/'player.html').read_text().replace('__SCRIPT__',src).replace('__ENVELOPE__',path).replace('__MUSIC__',base64.b64encode((p/'music.mp3').read_bytes()).decode()))
