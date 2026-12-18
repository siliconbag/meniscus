// Headless physics regression test. Run with Node, no GPU or packages needed.
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8');
const prelude=read('scene.js').split('function shot(')[0].replace('__BEATS__',read('events.json'));
const physics=read('water.js').replace('stats.land++;','stats.land++;measure(t,p);');
const checks=`
const mass=()=>drops.reduce((v,p)=>v+(p.dead?0:p.r**3),0);
const start=mass()+.046**3;
let nearly=0,total=0,maxError=0,maxAir=0;
const basin=()=>drops.reduce((v,p)=>v+((!p.flying&&abs(hypot(p.x,p.z)-.324)<.08)?p.r**3:0),0)/mass();
const basinAtStart=basin();
let basinBeforeBeat=0,lo=0,hi=0,releaseRatio=0;

function measure(t,p){
 if(t<2.4||p.r<.010||t-p.launch<.20)return;
 const error=Math.abs(t-.15*Math.round(t/.15));
 if(error<.024)nearly++;
 total++;
}
for(let j=0;j<=Math.round(D*HZ);j++){
 atTime(j/HZ);
 if(j===552)basinBeforeBeat=basin();
 if(j>=1152&&j<1190){
    let stroke=excursion(j/HZ)[0];lo=min(lo,stroke);hi=max(hi,stroke);
    releaseRatio=max(releaseRatio,drops.reduce((v,p)=>v+(p.flying?p.r**3:0),0)/mass());
 }
 if(j>=286)maxError=max(maxError,abs((mass()+stats.escaped)/start-1));
 let air=0;
 for(const p of drops){
   if(!Number.isFinite(p.x+p.y+p.z+p.vy+p.vx+p.vz+p.r)||p.r<=0)throw Error('Invalid particle at '+j);
   if(p.flying&&!p.dead)air++;
 }
 maxAir=max(air,maxAir);
}
if(basinBeforeBeat<=basinAtStart)throw Error('No downhill flow');
if(hi-lo<.19)throw Error('Insufficient excursion');
if(releaseRatio<=0||releaseRatio>.95)throw Error('Partial shedding failed');
console.log({basinAtStart,basinBeforeBeat,stroke:hi-lo,releaseRatio});
if(drops.some(p=>p.flying))throw Error('Water still in flight');
if(maxError>1e-8)throw Error('Volume drift: '+maxError);
if(!stats.airSplit||stats.airSplit===stats.split||!stats.bounce||!stats.merge)throw Error('Missing interaction');
const end=JSON.stringify(drops),measured={...stats};
atTime(12.34);atTime(1.1);atTime(6.45);atTime(D);
if(end!==JSON.stringify(drops))throw Error('Non-repeatable seek');
console.log({maxError,escapedFraction:stats.escaped/start,maxAir,nearly,total,percent:Math.round(nearly*100/total),...measured,repeatable:true});
`;
vm.runInNewContext(prelude+read('motion.js')+physics+checks,{console,Math,Number,JSON,Object,Int32Array});
