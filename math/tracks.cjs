// Reproduce the exact sampling times and camera of the exported V5 film.
const fs=require('fs'),path=require('path'),dir=process.argv[2]||'../v5';
const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
let scene=read('scene.js'),geom=read('ligaments.js');
let code=scene.slice(0,scene.indexOf('__MOTION__')).replace('__BEATS__',read('events.json'))+read('motion.js')+
  scene.slice(scene.indexOf('function splashTime('),scene.indexOf('function render(t,'))+
  read('water.js').replace('q.jet=null;q.broken=t;', 'ruptures.push({time:t,parent:q.id,radius:r,ids:[q.id,...drops.slice(-count).map(v=>v.id)],radii:pieces.map(p=>p.r)});q.jet=null;q.broken=t;')+
  geom.slice(geom.indexOf('let verts='))+
  read('waves.js').split('const side=')[0].replace('__SPECTRUM__',read('preview.html').split('const spectrum=')[1].split(';')[0]);
new Function('fs',code+`
const ruptures=[],frames=[];
for(let i=0;i<1152;i++){
 const t=splashTime((i+.35)/60),cam=shot(t),m=excursion(t)[0];
 const list=atTime(t),time=stepNo/HZ,frame={t,m,cam,drive:driveAt(t),air:[],small:[],jets:{},open:[]};
 function screen([x,y,z]){
  const dx=x-cam.eye[0],dy=y-cam.eye[1],dz=z-cam.eye[2];
  const dot=q=>dx*q[0]+dy*q[1]+dz*q[2],L=960*cam.lens[0]/dot(cam.fw);
  return [960+L*dot(cam.right),540-L*dot(cam.up),L];
 }
 if(t<1.81){
   vn=0;en=0;opening(t);
   const cols=49;
   for(let j=0;j<vn/6/cols;j+=2){
     const band=[];
     for(let a=0;a<48;a+=2){
       const k=6*(j*cols+a);
       band.push(screen(verts.slice(k,k+3)).slice(0,2));
     }
     frame.open.push(band);
   }
 }
 for(let p of list){
  if(p.flying){
   const [x,y,L]=screen([p.x,p.y,p.z]);
   frame.air.push([p.id,x,y,p.r*L,p.r*145,p.vy,p.jet?1:0,p.launch,p.x,p.y,p.z]);
   if(p.jet&&t>7&&t<9.6){
     const l=jetLine(p,m,time);
     frame.jets[p.id]=Array.from({length:25},(_,i)=>screen(locationOnJet(l,i/24)).slice(0,2));
   }
  }else if(t>14.26){
    frame.small.push([...screen([p.x,p.y,p.z]).slice(0,2),p.r*145]);
  }
 }
 frames.push(frame);
}
fs.writeFileSync('data.json',JSON.stringify({frames,ruptures,modes:spectrum.modes},(k,v)=>typeof v==='number'?Math.round(v*1000000)/1000000:v));
`)(fs)
