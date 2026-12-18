// Fixed-step particle dynamics. Mass is proportional to radius cubed.
// Checkpoints allow exact backwards seeking without rewinding the music.
const HZ=240,dt=1/HZ,gravity=7.82;
const scaleM=.145, rhoWater=998, sigma=.0728, nuWater=1.004e-6;
const timeStretch=sqrt(9.81/(scaleM*gravity));
function dragRate(radius,speed){
 const Re=max(.01,2*radius*scaleM*speed*scaleM*timeStretch/1.51e-5);
 const cd=Re<1000?24/Re*(1+.15*Re**.687):.44;
 return 3*1.204*cd*speed/(8*rhoWater*radius);
}
let seed=74741,stepNo=0,drops=[],springs=[],nextId=0;
function rnd(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
let impacts=[];
const checkpoints=[],cell=.064,grid=new Int32Array(64*64);
const cellOf=(x,z)=>((x/cell+32)|0)+64*((z/cell+32)|0);
const stats={fans:0,fingers:0,fragments:0,escaped:0,takeoff:0,land:0,split:0,merge:0,bounce:0,airSplit:0};
function make(x,z,r){
 return {id:nextId++,x,z,r,y:0,vx:0,vz:0,vy:0,phase:rnd()*TAU,adh:.48+.83*rnd(),flying:false,launch:-1,impact:-1,shock:0,split:0,splitTime:0,landTime:0,parent:-1,broken:-1,dead:false,next:-1,f0:0,lastKick:-1,mobility:.5+.5*rnd(),pathX:x,pathZ:z};
}
function place(){
 // Material parcels within a patch overlap. The free surface is reconstructed
 // from their combined thickness rather than drawn as individual ellipsoids.
 for(let j=0;j<15;j++){
   let a=TAU*j/15+.085*sin(j*8.2),r=.42+.33*rnd();
   if(j%4===0)r=.286+.055*rnd();
   for(let i=0;i<13;i++){
     let b=a+.042*(i-6)+.029*(rnd()-.5),R=r+.037*sin(19*b)+.08*(rnd()-.5);
     let p=make(sin(b)*R,cos(b)*R,.0145+.0105*rnd());
     p.y=freeSurface(p.x,p.z,0);drops.push(p);
   }
 }
 for(let j=0;j<9;j++){
   let a=j*TAU/9+.25*rnd(),R=.13+.068*rnd();
   for(let k=0;k<6;k++){
     let b=a+.069*k;
     drops.push(make(sin(b)*R,cos(b)*R,.011+.008*rnd()));
     R+=.01;
   }
 }
 for(let j=0;j<440;j++){
   const a=TAU*rnd(),r=.834*sqrt(rnd());
   if(r<.11)continue;
   drops.push(make(sin(a)*r,cos(a)*r,.0024+.012*rnd()**3));
 }
}
function save(){
 checkpoints[stepNo/144]={seed,nextId,impacts:impacts.slice(),drops:drops.map(p=>({...p})),springs:springs.map(q=>({...q})),stats:{...stats}};
}
function restore(index){
 const c=checkpoints[index];seed=c.seed;impacts=c.impacts.slice();nextId=c.nextId;drops=c.drops.map(p=>({...p}));springs=c.springs.map(q=>({...q}));stepNo=index*144;Object.assign(stats,c.stats);
}
const splashes=[{time:1.19,x:0,z:0,scale:.78,vel:.57,spokes:10,seed:.419}];
function initialImpact(t,m){
 impacts.push([t,0,0,.041,1.6]);
 const pool=make(.007,0,.046);pool.impact=t;pool.shock=1;pool.y=.011;drops.push(pool);
 // The crown feeds small jets and leaves a larger, persistent central bead.
 let volume=pool.r**3;
 for(let i=0;i<53;i++){
    const a=.419+TAU*(.25+i%10)/10+(rnd()-.5)*.21;
    const r=.0018+.0078*rnd()**2,d=.038+.021*rnd(),v=.105+.36*rnd();
    const p=make(cos(a)*d,sin(a)*d,r);
    volume-=r**3;p.flying=true;p.launch=t;p.vy=.49+.72*rnd();p.vx=cos(a)*v;p.vz=sin(a)*v;
    p.y=freeSurface(p.x,p.z,m)+r;drops.push(p);
 }
 pool.r=Math.cbrt(volume/13);
 for(let k=0;k<12;k++){
   let a=k*2.39996,d=.024+.029*rnd(),p=make(cos(a)*d,sin(a)*d,pool.r);
   p.vx=.21*cos(a);p.vz=.21*sin(a);p.impact=t;p.shock=.86;drops.push(p);
 }
}
function breakup(p,t,m,speed,air){
 // Secondary drops carry away mass and momentum. Equal and opposite recoil
 // keeps the centre of mass of the parent and fragments on its previous arc.
 if(p.r<.008||drops.length>1850)return;
 const amount=min(.55,.15+.15*rnd()+.088*speed);
 const n=min(11,2+Math.floor((p.r*125+speed)*(.55+.97*rnd())));
 const volume=p.r**3;
 let left=volume,dx=0,dy=0,dz=0,turn=p.phase+rnd()*TAU;
 for(let j=0;j<n;j++){
   const a=turn+2.39996*j+rnd()*.56;
   const v=volume*amount/n*(.38+.99*rnd()),rad=Math.cbrt(v);
   let f=(air?.73:.89)*p.r;
   let xx=p.x+f*cos(a),zz=p.z+f*sin(a);
   const kid=make(xx,zz,rad);
   const lateral=(.12+.57*rnd())*min(1.42,speed*.58);
   kid.vx=p.vx+cos(a)*lateral;kid.vz=p.vz+sin(a)*lateral;
   kid.vy=air?p.vy+(rnd()-.63)*.79:Math.max(.34,(.21+.38*rnd())*speed)+.09;
   kid.y=max(freeSurface(xx,zz,m)+.7*rad,p.y+(air?(rnd()-.5)*2*p.r:0));
   kid.parent=p.id;kid.broken=t;kid.launch=t;kid.flying=true;kid.f0=kid.vy;
   dx+=v*(kid.vx-p.vx);dz+=v*(kid.vz-p.vz);dy+=v*(kid.vy-p.vy);
   left-=v;drops.push(kid);
 }
 p.broken=t;p.parent=-1;p.r=Math.cbrt(left);p.vx-=dx/left;p.vz-=dz/left;
 if(air){p.vy-=dy/left;stats.airSplit++}
 stats.split++;
}
// At 100 BPM a sixteenth lasts 150 ms. For the larger drops, bias the
// takeoff coefficient toward a nearby physically reachable landing time.
// Once the bead has separated, only dynamics and collisions affect its flight.
function musicalSpeed(p,t,raw){
 if(p.r<.006||raw<.79)return raw;
 const estimates=2*raw/gravity;
 let best=1e9,result=raw;
 const grid=.15;
 for(let i=Math.round((t+estimates)/grid)-1;i<=Math.round((t+estimates)/grid)+1;i++){
   const when=i*grid,flight=when-t;
   if(flight<.205||flight>.87)continue;
   const x=p.x+p.vx*flight,z=p.z+p.vz*flight;
   if(x*x+z*z>.86*.86)continue;
   const end=freeSurface(x,z,excursion(when)[0])+.77*p.r;
   const correction=dragRate(p.r,raw)*raw*flight/8;
   const v=(end-p.y)/flight+gravity*(flight+dt)*.5+correction;
   const delta=abs(v-raw)/raw;
   if(delta>.205||v>2.46)continue;
   let score=delta+(i%2?.03:0);
   for(let j=0;j<beats.length;j++)if(abs(beats[j][0]-when)<.001)score-=.14;
   if(score<best){best=score;result=v}
 }
 return mix(raw,result,.84+.12*sin(p.phase));
}
function launch(p,t,m,vel,rad){
 const ease=clamp((p.r-.002)/.018),q=min(2.64,vel*(.336+.213*ease+.24*rnd())/(.98+.064*p.adh));
 const az=rnd()*TAU;
 const lateral=(.041+.188*rnd())*q;
 const normalKick=-slope(rad)*q*(.136+.16*rnd())/max(.001,rad);
 p.vx=.61*p.vx+lateral*cos(az)+normalKick*p.x;
 p.vz=.61*p.vz+lateral*sin(az)+normalKick*p.z;
 p.launch=t;p.flying=true;p.neck=0;
 p.y=freeSurface(p.x,p.z,m)+p.r*.70;
 p.vy=musicalSpeed(p,t,q);p.f0=p.vy;
 p.split=p.r>.010&&q*q*p.r>.025&&rnd()<.57?1:0;
 p.splitTime=t+.065+rnd()*.105;
 if(p.r>.007&&q>.78){
   const span=min(.144,.024+2.44*p.r+.032*rnd()+.008*p.adh);
   p.neck=span*.71;
   springs.push({x:p.x,z:p.z,start:t,span,id:p.id,rad:p.r});
 }
 stats.takeoff++;
}
// Each contiguous arc of the wet trough feeds a fan. The mass of a finger
// travels with its leading parcel until the ligament pinches in the air.
// Immutable launch parameters are shared across seek checkpoints.
function liftFans(kick,t,m,vel){
 const power=beats[kick][1],count=5+Math.floor(3.7*power);
 const offset=.17*kick+.16*sin(kick*9.7),arc=TAU/count;
 const buckets=Array.from({length:count},()=>[]);
 for(const p of drops){
   if(p.flying||p.dead||t-p.landTime<.044)continue;
   const r=hypot(p.x,p.z);
   if(r<.239||r>.512||p.r<.004)continue;
   const sector=Math.round((Math.atan2(p.x,p.z)-offset)/arc);
   buckets[(sector%count+count)%count].push(p);
 }
 for(let i=0;i<count;i++){
   const wet=buckets[i],mass=wet.reduce((s,p)=>s+p.r**3,0);
   if(mass<.000013)continue;
   const c=offset+i*arc;
   const peak=power*(.77+.25*rnd());
   const fraction=min(.335,(.12+.192*peak)*(.79+.36*rnd()));
   const v=min(.000054,mass*fraction);
   const n=max(2,min(7,Math.round(v/.0000105+1.4*rnd())));
   const spread=arc*(.45+.49*rnd()),center=c+arc*(rnd()-.5)*.15;
   const dir=rnd()<.19?-1:1,rad=.335+.041*rnd(),sweep=.16*(rnd()-.5);
   const p0=TAU*rnd(),push=dir*(.32+.42*rnd()),tilt=(rnd()-.5)*.68;
   const gain=.69+.41*rnd();
   const weights=Array.from({length:n},()=>.06+1.84*rnd()**2.2);
   const sum=weights.reduce((s,x)=>s+x,0);
   for(const p of wet){
     p.r*=Math.cbrt(1-v/mass);p.lastKick=kick;
     p.shock=peak;p.impact=t;
     p.vx+=(rnd()-.5)*.31;p.vz+=(rnd()-.5)*.31;
   }
   for(let j=0;j<n;j++){
     const u=(j+.29*(rnd()-.5))/(n-1),a=center+(u-.5)*spread;
     const r=rad+.016*sin(p0+5*u)+.008*(rnd()-.5),sx=sin(a),sz=cos(a);
     const q=make(sx*r,sz*r,Math.cbrt(v*weights[j]/sum));
     const outward=push*(.75+.45*rnd())+.14*sin(7*u+p0),cross=sweep+tilt+(u-.5)*.39;
     q.vx=outward*sx+cross*sz;q.vz=outward*sz-cross*sx;
     q.y=freeSurface(q.x,q.z,m)+.008;
     const crest=.53+.25*sin(PI*clamp(u))+.19*sin(u*7.1+p0)+.34*rnd();
     const speed=min(2.85,max(.98,(.42+.665*vel)*gain*crest));
     q.vy=mix(speed,musicalSpeed(q,t,speed),.52);
     q.f0=q.vy;q.launch=t;q.flying=true;q.lastKick=kick;
     const duration=min(.274,.066+.029*q.vy+q.r*2.9+.068*rnd());
     const nb=4+Math.floor(3.5*rnd()),parts=[];
     let total=0;
     for(let l=0;l<nb;l++){
       const f=l/(nb-1);
       const weight=l===0?.52+.57*rnd():.071+.74*rnd()**1.48;
       parts.push({u:1-.46*f+(l>0&&l<nb-1?.032*(rnd()-.5):0),weight});
       total+=weight**3;
     }
     for(const b of parts)b.r=q.r*b.weight/Math.cbrt(total);
     q.jet={x:q.x,z:q.z,a,group:kick*16+i,j,n,parts,duration,
       bend:(rnd()-.5)*.044,phase:p0+u*4.8,rad:q.r,
       web:.176+.024*peak+.026*sin(p0)+.027*rnd()};
     q.splitTime=t+duration;
     drops.push(q);stats.takeoff++;stats.fingers++;
   }
   stats.fans++;
 }
}
// Curve through the moving root and a ballistically advected tip. Twist
// and radial bowing vanish at both ends. The root follows the membrane.
function jetLine(q,m,t){
 const f=q.jet,age=t-q.launch;
 return {f,age,x:f.x,z:f.z,y:freeSurface(f.x,f.z,m)-.003,
   X:q.x,Y:q.y,Z:q.z,sx:sin(f.a),sz:cos(f.a),
   twist:age*8.5+f.phase,stretch:smooth(age/.115)};
}
function locationOnJet(l,u){
 const {x,y,z,X,Y,Z,f,sx,sz,twist,stretch}=l;
 const w=sin(PI*u)*stretch;
 const r=w*(f.bend+.0105*sin(twist+4.6*u)+.0024*cos(13*u+twist));
 const k=w*.009*sin(twist*1.8-5.8*u);
 return [mix(x,X,u)+sx*r+sz*k,mix(y,Y,u),mix(z,Z,u)+sz*r-sx*k];
}
function pinch(q,t,m){
 const f=q.jet,l=jetLine(q,m,t),pieces=f.parts;
 const vx=q.vx,vy=q.vy,vz=q.vz,r=q.r;
 let dx=0,dy=0,dz=0;
 const gap=max(.025,l.Y-l.y);
 let prev=q;
 for(let j=1;j<pieces.length;j++){
   const b=pieces[j],[x,y,z]=locationOnJet(l,b.u);
   const kid=make(x,z,b.r),inv=1-b.u;
   kid.y=y;kid.vx=vx*(1-inv)+.44*(rnd()-.5);kid.vz=vz*(1-inv)+.44*(rnd()-.5);
   kid.vy=vy-(.16+gap*1.18)*inv+.32*(rnd()-.5);
   kid.launch=t;kid.flying=true;kid.broken=t;kid.f0=q.f0;
   kid.trail=prev.id;kid.thin=.019+.040*rnd();kid.lastKick=q.lastKick;
   const w=b.r**3;
   dx+=w*(kid.vx-vx);dy+=w*(kid.vy-vy);dz+=w*(kid.vz-vz);
   drops.push(kid);prev=kid;stats.fragments++;
 }
 q.r=pieces[0].r;
 const v=q.r**3;
 // Share a uniform correction to keep the volume-weighted momentum.
 const count=pieces.length-1;
 for(let j=drops.length-count;j<drops.length;j++){
   drops[j].vx-=dx/(r**3);drops[j].vy-=dy/(r**3);drops[j].vz-=dz/(r**3);
 }
 q.vx-=dx/(r**3);q.vy-=dy/(r**3);q.vz-=dz/(r**3);
 q.jet=null;q.broken=t;q.launch=t;q.released=true;q.neck=0;
 stats.airSplit++;stats.split++;
}

function land(p,t,m,vel,r){
 // Collision in the moving surface frame. Retain some tangential speed.
 const grad=freeSurface(p.x,p.z,m)>surface(p.x,p.z,m)+.0001?0:slope(r),gx=grad*p.x/max(r,.0001),gz=grad*p.z/max(r,.0001);
 const incoming=vel-p.vy+gx*p.vx+gz*p.vz;
 if(incoming<=0)return;
 const vn=incoming/sqrt(1+grad*grad);
 const impulse=incoming/(1+grad*grad);
 p.jet=null;p.trail=null;p.released=false;p.impact=t;p.shock=min(1.45,vn*.63);p.landTime=t;
 p.vx=.48*p.vx-.31*gx*impulse;p.vz=.48*p.vz-.31*gz*impulse;
 p.y=freeSurface(p.x,p.z,m)+p.r*.34;p.split=0;stats.land++;
 if(p.r>.006&&vn>.66)impacts.push([t,p.x,p.z,p.r,min(1.4,p.r*vn*27)]);
 const energetic=p.r>.011&&vn*vn*p.r>.045;
 const bounce=(vn>1.22+.44*p.adh&&p.r>.0051&&rnd()<.12)||(vel>2.25&&rnd()<.14);
 p.vy=min(2.50,max(0,vel+(.15+.185*rnd())*impulse));
 if(energetic&&rnd()<.29)breakup(p,t,m,vn,false);
 if(bounce&&p.vy>.34){
   p.vy=musicalSpeed(p,t,p.vy);p.launch=t;p.neck=0;p.f0=p.vy;p.flying=true;
   stats.bounce++;
 }else{
   p.flying=false;p.vy=0;p.vx*=.67;p.vz*=.67;p.pathX=p.x;p.pathZ=p.z;
 }
}
function unite(a,b){
 const u=a.r**3,v=b.r**3,k=v/(u+v);
 a.x=mix(a.x,b.x,k);a.z=mix(a.z,b.z,k);a.y=mix(a.y,b.y,k);
 a.vx=mix(a.vx,b.vx,k);a.vz=mix(a.vz,b.vz,k);a.vy=mix(a.vy,b.vy,k);
 a.r=Math.cbrt(u+v);b.dead=true;
 if(a.flying){a.join=stepNo*dt;a.joinAmp=2.6*k*(1-k)}stats.merge++;
}
function coalesce(){
 grid.fill(-1);
 for(let i=0;i<drops.length;i++){
   let p=drops[i];if(p.dead)continue;
   const key=cellOf(p.x,p.z);
   if(key<65||key>4030)continue;
   scan:for(let j=-64;j<=64;j+=64)for(let k=-1;k<=1;k++){
     for(let o=grid[key+j+k];o!==-1;o=drops[o].next){
       const q=drops[o];if(q.dead||p.flying!==q.flying)continue;
       const sum=p.r+q.r;let d=(p.x-q.x)**2+(p.z-q.z)**2;
       if(!p.flying){
         // Short-range pressure in the wet layer, adhesion and viscous drag.
         // Keep large neighbours as separate parcels so a lake can change shape.
         if(d>6.25*sum*sum)continue;
         if(d>.60*sum*sum||p.r**3+q.r**3>.024**3){
           let L=sqrt(d+.00000001),u=L/sum;
           const impulse=(.82-u)*.024*min(1.,(2.5-u)*.8),inertia=q.r**3/(q.r**3+p.r**3);
           let fx=(p.x-q.x)/L*impulse+(q.vx-p.vx)*.148;
           let fz=(p.z-q.z)/L*impulse+(q.vz-p.vz)*.148;
           p.vx+=fx*inertia;p.vz+=fz*inertia;q.vx-=fx*(1-inertia);q.vz-=fz*(1-inertia);
           continue;
         }
       }
       if(d>1.27*sum*sum)continue;
       if(p.flying){
         if(p.jet||q.jet)continue;
         d+=(p.y-q.y)**2;
         if(d>.49*sum*sum||hypot(p.vy-q.vy,p.vx-q.vx,p.vz-q.vz)>.51||stepNo*dt-max(p.launch,q.launch)<.058)continue;
       }
       if(p.r>q.r)unite(p,q);else {unite(q,p);break scan}
     }
   }
   if(!p.dead){p.next=grid[key];grid[key]=i}
 }
 drops=drops.filter(p=>!p.dead);
}
function advance(){
 const t=++stepNo*dt;
 const m=excursion(t)[0],last=excursion(t-dt)[0],next=excursion(t+dt)[0];
 const vel=(next-last)*HZ*.5,acc=(next+last-2*m)*HZ*HZ;
 if(stepNo===286)initialImpact(t,m);
 for(let j=0;j<beats.length;j++){
   if(stepNo===Math.round((beats[j][0]+.063)*HZ))liftFans(j,t,m,vel);
 }
 let n=drops.length;
 let kick=-1;
 if(vel>.85&&acc<-12){
   for(let j=0;j<beats.length;j++)if(t>beats[j][0]&&t-beats[j][0]<.102){kick=j;break}
 }
 for(let i=0;i<n;i++){
   const p=drops[i];if(p.dead)continue;
   if(p.flying){
     // Semi-implicit gravity and quadratic drag are stronger on small droplets.
     const drag=dragRate(p.r,sqrt(p.vy*p.vy+p.vx*p.vx+p.vz*p.vz));
     let decay=1/(1+drag*dt);
     p.vx*=decay;p.vz*=decay;p.vy=p.vy*decay-gravity*dt;
     p.x+=dt*p.vx;p.z+=dt*p.vz;p.y+=dt*p.vy;
     let r=sqrt(p.x*p.x+p.z*p.z);
     if(r>1.254){if(p.y<-.84){stats.escaped+=p.r**3;p.dead=true;}continue}
     if(p.jet&&t>=p.splitTime&&p.y>freeSurface(p.x,p.z,m)+.045)pinch(p,t,m);
     if(p.split&&t>=p.splitTime){p.split=0;breakup(p,t,m,p.f0,true)}
     if(t-p.launch>(p.jet?.065:.029)&&p.y<freeSurface(p.x,p.z,m)+p.r*.75)land(p,t,m,vel*flex(r),r);
   }else{
     let r=sqrt(p.x*p.x+p.z*p.z),w=flex(r);
     // Tangential gravity and apparent gravity in the accelerating cone frame.
     // Pinning increases for thin films. The rounded root collects runoff.
     let k=slope(r);
     if(abs(r-.326)<.032)k=mix(-.83,.335,smooth((r-.294)/.064));
     const rr=max(.002,r),cap=clamp((p.r-.002)*60);
     const down=-k/(1+k*k)*(gravity+.103*acc*w);
     const creep=(.022+.978*cap)*p.mobility;
     const pin=1/(1+(9.8+6*p.adh+5*(1-cap))*dt);
     let along=down*creep/rr;
     let shear=.31*sin(18*p.x-23*p.z+2.1*t)+.17*cos(49*p.z+t);
     p.vx=pin*(p.vx+dt*(p.x*along+p.z*shear*creep));
     p.vz=pin*(p.vz+dt*(p.z*along-p.x*shear*creep));
     p.x+=p.vx*dt;p.z+=p.vz*dt;
     p.pathX+=dt*6.3*(p.x-p.pathX);p.pathZ+=dt*6.3*(p.z-p.pathZ);
     p.y=freeSurface(p.x,p.z,m)+p.r*.31;
     if(kick>=0&&p.lastKick!==kick&&w>.35&&t-p.landTime>.052&&-acc*w>gravity+.36*p.adh/max(.003,p.r)){
       p.lastKick=kick;
       const strength=beats[kick][1];
       // Local rupture of the film. Only part of its volume takes off.
       if((r<.239||r>.512)&&p.r>.006&&rnd()<(.046+.128*strength)*cap**.36&&drops.length<1480){
         const available=p.r**3;
         const fraction=(.048+.15*rnd())*strength;
         const n=p.r>.017&&rnd()<.41?2:1;
         for(let j=0;j<n;j++){
           const a=TAU*rnd(),f=.72*p.r*rnd();
           const q=make(p.x+cos(a)*f,p.z+sin(a)*f,Math.cbrt(available*fraction/n));
           q.vx=p.vx;q.vz=p.vz;q.lastKick=kick;
           launch(q,t,m,vel*w,r);drops.push(q);
         }
         p.r=Math.cbrt(available*(1-fraction));
         p.vx+=(rnd()-.5)*.72;p.vz+=(rnd()-.5)*.72;
         p.impact=t;p.shock=.84;
       }
     }
   }
 }
 if(stepNo%5===0){coalesce();impacts=impacts.filter(a=>t-a[0]<.415)}
 if(springs.length)springs=springs.filter(q=>t-q.start<q.span);
 if(stepNo%144===0)save();
}
function atTime(t){
 const target=Math.round(t*HZ);
 if(target<stepNo||target-stepNo>144){
   let i=Math.floor(target/144);
   while(i&&!checkpoints[i])i--;
   if(target<stepNo||i*144>stepNo)restore(i);
 }
 while(stepNo<target)advance();
 return drops;
}
place();save();
