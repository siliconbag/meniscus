// CPU mesh test, no GL or browser required. Run after score.py.
const fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8');
const src=read('scene.js');
const pre=src.split('function shot(')[0].replace('__BEATS__',read('events.json'));
const geom=read('ligaments.js');
const sim=read('water.js').replace('function pinch(q,t,m){','function pinch(q,t,m){ audit(q,t,m);');
const checks=`
let minHeight=Infinity,maxHeight=0,minRatio=Infinity,maxRatio=0,minAge=Infinity,maxAge=0;
function audit(q,t,m){
 if(!q.jet)throw Error('No ligament');
 let age=t-q.launch;
 const h=q.y-freeSurface(q.x,q.z,m);
 if(h<=.045||age<q.jet.duration-1e-8)throw Error('Premature rupture');
 const radii=q.jet.parts.map(x=>x.r);
 let ratio=max(...radii)/min(...radii);
 if(radii.length<2||abs(radii.reduce((s,r)=>s+r**3,0)/q.r**3-1)>1e-8)throw Error('Mass of satellites');
 minAge=min(minAge,age);maxAge=max(maxAge,age);minHeight=min(minHeight,h);maxHeight=max(maxHeight,h);minRatio=min(minRatio,ratio);maxRatio=max(maxRatio,ratio);
}
let peak=0,peakIndices=0,checks=0;
function sample(t){
 const list=atTime(t),time=stepNo/HZ;
 renderFans(list,time,excursion(t)[0]);opening(t);
 if(vn%6||en%3||!Number.isFinite(vn+en))throw Error('Bad buffer');
 if(!en)return;
 for(let j=0;j<vn;j++)if(!Number.isFinite(verts[j]))throw Error('Invalid vertex at '+t);
 for(let j=0;j<en;j++)if(indices[j]*6>=vn)throw Error('Index exceeds mesh');
 peak=max(peak,vn/6);peakIndices=max(peakIndices,en);checks++;
}
for(let i=0;i<1152;i++)sample(splashTime((i+.35)/60));
console.log({peak,peakIndices,checks,minAge,maxAge,minHeight,maxHeight,minRatio,maxRatio,fans:stats.fans,streams:stats.fingers,fragments:stats.fragments});
if(!peak||!stats.fans||stats.fragments<stats.fingers||maxRatio<2)throw Error('No breakup');
const observed=JSON.stringify(drops);
for(let i=0;i<180;i++)sample((1724+i)/240);
sample(splashTime((1151+.35)/60));
if(JSON.stringify(drops)!==observed)throw Error('Seek inconsistency');
console.log('Macro and full film meshes OK');
`;
new Function(pre+read('motion.js')+sim+geom.slice(geom.indexOf('let verts='))+src.slice(src.indexOf('function splashTime('),src.indexOf('function render(t,'))+checks)();
