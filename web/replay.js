// Frame numbers and edit points follow math/export.py. The sound never stops.
const lengthSec=2*D, stops=[50,156,302,458,605,749,883], holds=[65,72,90,94,84,89,91];
const timeline=[];
let srcFrame=0;
for(let f=0;f<1152;f++){
  if([144,240,280,425,576,713,857,1000].includes(f))srcFrame=f;
  const k=stops.findIndex((start,i)=>f>=start&&f<start+holds[i]);
  if(k>=0)srcFrame=stops[k];
  timeline.push({source:srcFrame++,k,age:f-stops[k]});
}
const diagramLayers=stops.map((_,i)=>['grid','text'].map(kind=>{
  const el=new Image();
  el.alt=''; el.className=kind;
  el.src='assets/'+kind+i+'.webp';
  return el;
}));
const diagram=qs('#diagram'), scan=qs('#scan'), pen=scan.getContext('2d');
let visible=-1, renderedTime=-1, renderedWidth=0;
function drawScene(t,width){
  const f=Math.min(1151,Math.floor((t-D)*60+1e-6));
  const {source,k,age}=timeline[f]||{k:-1};
  const time=f<0?t:(source+.35)/60;
  if(time!==renderedTime||width!==renderedWidth){
    render(time,width);
    renderedTime=time;renderedWidth=width;
  }
  if(k!==visible){
    diagram.replaceChildren(...(diagramLayers[k]||[]));
    visible=k;
    player.classList.toggle('reading',k>=0);
  }
  if(k>=0){
    const [grid,label]=diagramLayers[k], left=holds[k]-1-age;
    const edge=age*10-30;
    grid.style.opacity=smooth((age+.5)/6)*smooth(left/6);
    grid.style.maskImage=age>=13?'none':'linear-gradient(to '+([0,3,5].includes(k)?'bottom':'top')+', black '+edge+'%, transparent '+(edge+30)+'%)';
    label.style.opacity=smooth((age-2)/9)*smooth((left-2)/7);
  }
  scan.hidden=!(source>=1001&&source<=1120);
  if(!scan.hidden)drawScan(splashTime(time),(source-1001)/119);
}

// Draw the closing sweep from the current lens, diaphragm and airborne particles.
function drawScan(t,progress){
  const {eye,fw,up,right,lens}=shot(t), m=excursion(t)[0];
  const project=(x,y,z)=>{
    const dot=a=>(x-eye[0])*a[0]+(y-eye[1])*a[1]+(z-eye[2])*a[2];
    const s=960*lens[0]/dot(fw);
    return [960+s*dot(right),540-s*dot(up),s];
  };
  pen.clearRect(0,0,1920,1080);
  pen.fillStyle='rgba(0,9,10,.61)';pen.fillRect(0,0,1920,1080);
  pen.strokeStyle='rgba(61,255,156,.53)';pen.lineWidth=1.35;
  pen.beginPath();
  const vertex=(r,a,first)=>{
    const [x,y]=project(r*cos(a),surface(r,0,m),r*sin(a));
    if(first)pen.moveTo(x,y);else pen.lineTo(x,y);
  };
  for(let j=0;j<100;j++)for(let i=0;i<=100;i++)vertex(1.255*i/100,TAU*j/100,!i);
  const rings=[1.085,1.114,1.23,1.255];
  for(let r=.023;r<1.061;r+=r<.324?.023:r<.875?.041:.014)rings.push(r);
  for(const r of rings)for(let i=0;i<=220;i++)vertex(r,TAU*i/220,!i);
  pen.stroke();pen.beginPath();pen.strokeStyle='#77ffbb';
  for(const p of atTime(t))if(p.flying){
    const [x,y,s]=project(p.x,p.y,p.z),r=max(1,p.r*s*.85);
    pen.moveTo(x+r,y);pen.arc(x,y,r,0,TAU);
  }
  pen.stroke();
  const x=progress*205;
  scan.style.maskImage='linear-gradient(to right, transparent '+(x-105)+'%,black '+(x-80)+'%,black '+(x-22)+'%,transparent '+x+'%)';
}
