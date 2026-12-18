// Shared indexed water mesh. Derive normals after the sheet curls and the
// necks contract so the light follows the local thickness and tangent.
const fanVAO=vao([],[3,3]),fanBuffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
const fanIndex=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,fanIndex);
let verts=new Float32Array(6*190000),indices=new Uint32Array(6*190000),vn=0,en=0;
function drawFans(){
 if(!en)return;
 gl.bindVertexArray(fanVAO);gl.bindBuffer(gl.ARRAY_BUFFER,fanBuffer);
 gl.bufferData(gl.ARRAY_BUFFER,verts.subarray(0,vn),gl.DYNAMIC_DRAW);
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices.subarray(0,en),gl.DYNAMIC_DRAW);
 gl.drawElements(gl.TRIANGLES,en,gl.UNSIGNED_INT,0);
}
function point3(p){
 verts[vn]=p[0];verts[vn+1]=p[1];verts[vn+2]=p[2];vn+=6;
}
function gridFaces(start,n,m,closed){
 if(vn>verts.length||en+n*m*6>indices.length)throw Error('Splash mesh overflow');
 const stride=6*(m+1);
 for(let j=0;j<=n;j++){
   for(let i=0;i<=m;i++){
     const k=start+j*stride+i*6;
     let a=min(k+6,start+j*stride+m*6),b=max(start+j*stride,k-6);
     if(closed){if(!i)b=k+(m-1)*6;if(i===m)a=k-(m-1)*6}
     const c=j===n?k:k+stride,d=!j?k:k-stride;
     const ax=verts[a]-verts[b],ay=verts[a+1]-verts[b+1],az=verts[a+2]-verts[b+2];
     const bx=verts[c]-verts[d],by=verts[c+1]-verts[d+1],bz=verts[c+2]-verts[d+2];
     const X=ay*bz-az*by,Y=az*bx-ax*bz,Z=ax*by-ay*bx,L=1/(sqrt(X*X+Y*Y+Z*Z)||1);
     verts[k+3]=X*L;verts[k+4]=Y*L;verts[k+5]=Z*L;
     if(i*j){
       const v=k/6;
       indices[en++]=v-m-2;indices[en++]=v-m-1;indices[en++]=v;
       indices[en++]=v-m-2;indices[en++]=v;indices[en++]=v-1;
     }
   }
 }
}
const cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function norm3(a){
 const len=sqrt(a[0]**2+a[1]**2+a[2]**2)||1;
 return [a[0]/len,a[1]/len,a[2]/len];
}
function hose(path,radii,sides=10,flat=1){
 let start=vn,axis=[1,0,0];
 for(let j=0;j<path.length;j++){
   const p=path[j],a=path[max(0,j-1)],b=path[min(path.length-1,j+1)];
   const tangent=norm3([b[0]-a[0],b[1]-a[1],b[2]-a[2]]);
   if(!j&&abs(tangent[0])>.9)axis=[0,0,1];
   const up=norm3(cross3(tangent,axis));axis=cross3(up,tangent);
   for(let i=0;i<=sides;i++){
     const angle=TAU*i/sides,c=radii[j]*cos(angle)*flat,s=radii[j]*sin(angle)/flat;
     for(let d=0;d<3;d++)verts[vn+d]=p[d]+c*axis[d]+s*up[d];
     vn+=6;
   }
 }
 gridFaces(start,path.length-1,sides,true);
}
function finger(q,l){
 const {age,f}=l,span=l.Y-l.y;
 if(span<.002)return;
 const phase=age/f.duration;
 const snap=smooth((phase-.61)/.26),pull=smooth((phase-.72)/.275);
 const thickness=min(.026,f.rad)*min(1.27,sqrt(.096/max(.038,span)));
 const growth=smooth(span/.048);
 const parts=f.parts;
 // The bottom retracts into the pool while the upper ligament continues.
 const cut=.18+.095*sin(q.phase);
 const begin=(cut+(parts.at(-1).u-cut)*pull)*smooth((phase-.77)/.13);
 const path=[],radii=[];
 const neck=(u)=>1-.988*snap*exp(-(((u-cut)*16)**2));
 function radius(u){
   const ripple=1+.24*sin(18*u+q.phase+age*18)+.12*cos(36*u+f.phase-17*age);
   let a=thickness*(.59+.91*exp(-u*10)+.16*cos(6*u+f.phase))*ripple*neck(u);
   let f1=smooth((phase-.48)/.52);
   a*=1-.87*f1;
   for(let j=0;j<parts.length;j++){
     const p=parts[j],du=(u-p.u)*span;
     const width=max(.0037,p.r*(1.04+.19*f1));
     const length=width*(1.28+.55*(1-f1));
     const lobe=width*exp(-.79*(du/length)**2)*(j?sqrt(f1):.49+.51*f1);
     a=sqrt(a*a+lobe*lobe);
   }
   return a*(.42+.58*growth);
 }
 for(let i=0;i<=42;i++){
   const u=mix(begin,1,i/42);
   let v=radius(u);
   if(i<5)v*=mix(1,sqrt(1-(1-i/5)**2),smooth((phase-.77)/.15));
   path.push(locationOnJet(l,u));radii.push(v);
 }
 const last=path.at(-1),prev=path.at(-3);
 const dir=norm3(last.map((x,i)=>x-prev[i])),r=radii.at(-1);
 for(let k=1;k<=6;k++){
   let a=PI/2*k/6;
   path.push(last.map((x,i)=>x+dir[i]*r*1.26*sin(a)));radii.push(r*cos(a));
 }
 hose(path,radii,12,1+.105*sin(f.phase));
 if(begin>0&&pull<1){
   const pts=[],rr=[];
   for(let j=0;j<=10;j++){
     const v=j/10,u=cut*(1-pull)*v;
     pts.push(locationOnJet(l,u));rr.push(radius(u)*sqrt(1-v*v)*(1-pull));
   }
   hose(pts,rr,9);
 }
}
function curtain(a,b){
 const f=a.f,g=b.f,age=a.age;
 const life=age/min(f.web,g.web,.91*f.duration,.91*g.duration);
 if(life>=1)return;
 const low=min(a.Y-a.y,b.Y-b.y);
 if(low<.003)return;
 const rise=smooth(low/.042),retreat=1-smooth((life-.64)/.36);
 const n=16,m=20,start=vn,lip=[],rr=[];
 const phi=f.phase+f.j*1.32;
 const bow=.24+.16*sin(phi);
 function web(s,k){
   const fold=sin(PI*s),v=fold*fold;
   const edge=.974-bow*fold-.118*v*sin(phi+6*s+life*4)-.072*v*sin(13*s+phi);
   const h=min(.992,edge)*retreat*k;
   const A=locationOnJet(a,h),B=locationOnJet(b,h);
   const flute=fold*rise*(.014*sin(4*s+phi+k*5+age*15)+.005*sin(s*12+k*4-phi)+.0025*sin(s*19-8*k+phi)+.0013*cos(s*27+14*k+18*age));
   const r=flute*sqrt(k)*retreat+fold*.026*k**4*retreat;
   const p=[mix(A[0],B[0],s)+a.sx*r,mix(A[1],B[1],s)+v*k*.009*sin(3*phi+k*6)*retreat,mix(A[2],B[2],s)+a.sz*r];
   p[1]-=.009*(1-k)**3;
   return p;
 }
 // A membrane opens around a receding curved rim, then collapses back.
 const hole=smooth((life-.42-.137*sin(phi*4.42))/.36);
 if(hole>.012&&cos(phi*3.8)<.12){
   const ring=[],rim=[];
   const cx=.5+.104*sin(phi),cy=.55+.091*cos(phi*1.45);
   for(let j=0;j<=11;j++){
     for(let i=0;i<=64;i++){
       const d=i/16;
       const x=d<1?d:d<2?1:d<3?3-d:0;
       const y=d<1?0:d<2?d-1:d<3?1:4-d;
       const a=Math.atan2(y-cy,x-cx);
       const r=hole*(1+.13*sin(3*a+phi+life*6));
       const s=mix(cx+.29*cos(a)*r,x,j/11),k=mix(cy+.23*sin(a)*r,y,j/11);
       const p=web(s,k);
       point3(p);
       if(!j){ring.push(p);rim.push(.0034*rise*retreat*sqrt(hole)*(1+.42*cos(4*a+phi)))}
     }
   }
   gridFaces(start,11,64,true);hose(ring,rim,8);
 }else{
   for(let j=0;j<=n;j++)for(let i=0;i<=m;i++)point3(web(i/m,j/n));
   gridFaces(start,n,m,false);
 }
 for(let i=0;i<=m;i++){
   const s=i/m;
   lip.push(web(s,1));rr.push((.0059+.0029*cos(11*s+phi)+.0021*sin(phi+23*s+age*12))*sqrt(retreat)*rise);
 }
 hose(lip,rr,10);
}
function renderFans(list,t,m){
 vn=0;en=0;
 let prev=null;
 const map=new Map();
 for(const p of list){
   if(!p.flying)continue;
   if(p.jet){
     const l=jetLine(p,m,t);finger(p,l);
     if(prev&&prev.f.group===l.f.group&&prev.f.j+1===l.f.j)curtain(prev,l);
     prev=l;
   }else if(t-p.broken<.075){
     map.set(p.id,p);
     const other=map.get(p.trail);
     if(!other)continue;
     let k=(t-p.broken)/p.thin;
     if(k>=1)continue;
     const pts=[],rr=[];
     for(let i=0;i<=10;i++){
       let v=i/10;
       pts.push([mix(p.x,other.x,v),mix(p.y,other.y,v),mix(p.z,other.z,v)]);
       rr.push(min(.007,min(other.r,p.r)*.72)*(.41+.58*cos(PI*v)**2)*(1-smooth(k)));
     }
     hose(pts,rr,8);
   }
 }
}
// Opening macro. A swelling end on a falling filament retracts as the
// capillary necks break. The trailing lobes join the impact crown in order.
function opening(t){
 if(t>1.85)return;
 const beads=[[1.19,.041,.001,0],[1.399,.011,.008,-.006],[1.518,.019,-.008,.008],[1.635,.006,-.009,.001],[1.788,.014,-.003,-.015]];
 const curve=beads.map(([impact,r,x,z],i)=>{
   const age=t-impact,s=smooth(age/.053),dt=min(t,impact);
   const wob=sin(6.4*t+i*2.1);
   const h=(1+.223*wob+.33*(1-smooth((t-.65)/.42)))*(1-.84*s);
   const width=r*(1-.84*s)/sqrt(h);
   const y=.011+(1-s)*h*r+.216*(impact*impact-dt*dt)/(1.19*1.19)-.018*s;
   return {x:x+.007*sin(4.5*t+i*.87)*(1-t/impact),y,z,rx:width,ry:h*r,s,wob,impact};
 });
 // Blend the axial profiles before revolving. As the neck vanishes it
 // splits the contour into disjoint surfaces without overlapping spheres.
 let path=[],rr=[];
 const finish=()=>{
   if(path.length>2){
     const width=min(10,Math.floor(rr.length*.12));
     for(let pass=0;pass<2;pass++){
       const src=rr.slice();
       for(let j=1;j<src.length-1;j++){
         const half=min(width,j,src.length-1-j);
         let total=0,v=0;
         for(let k=-half;k<=half;k++){
           const w=(half+1-abs(k))**2;total+=w;v+=src[j+k]*w;
         }
         rr[j]=v/total;
       }
     }
     hose(path,rr,48,1+.026*sin(7*t));
   }
   path=[];rr=[];
 };
 let j=0;
 for(let i=0;i<=660;i++){
   const y=curve[0].y-curve[0].ry+i*.00081;
   while(j+1<curve.length&&curve[j+1].y<y)j++;
   const a=curve[j],b=curve[min(4,j+1)];
   const s=clamp((y-a.y)/max(.0001,b.y-a.y));
   let r2=-1;
   for(const p of curve){
     const v=(y-p.y)/p.ry;
     if(abs(v)>1.6)continue;
     const taper=1-(.12*p.wob+.142*(1-smooth((t-.64)/.36)))*v;
     r2=max(r2,(p.rx*taper)**2*(1-v*v));
   }
   if(y>=a.y&&j<4){
     const progress=smooth((t-.55-j*.127)/.414);
     const base=(.011+.0017*sin(4*s+8*t+j)+.0018*cos(9*s-6*t))*(1-.235*j);
     const gapA=a.y+a.ry,gapB=b.y-b.ry;
     const u=clamp((y-gapA)/max(.0002,gapB-gapA));
     const tube=(base**2)*(1-1.08*progress-1.04*progress*exp(-(((u-.53)*3.2)**2)));
     const w=.00031*(1-progress)**2+.000014;
     r2=max(r2,tube)+w*.25*max(0,1-abs(r2-tube)/w)**2;
   }
   if(r2<=0){if(path.length){path.push([path.at(-1)[0],y,path.at(-1)[2]]);rr.push(.00003);finish()}continue}
   const x=mix(a.x,b.x,smooth(s))+.0016*sin(41*y+3*t),z=mix(a.z,b.z,smooth(s));
   if(!path.length){path.push([x,y-.00074,z]);rr.push(.00003)}
   path.push([x,y,z]);rr.push(sqrt(r2));
 }
 finish();
}
