// MENISCUS · All dimensions in cone radii. The optical axis uses -Z in camera space.
const D=19.2, beats=__BEATS__, PI=Math.PI,TAU=PI*2,{cos,sin,sqrt,exp,abs,pow,max,min,hypot}=Math;
const clamp=x=>min(1,max(0,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x)),mix=(a,b,x)=>a+(b-a)*x;
function shot(t) {
  // start, end, azimuth, elevation, target, half frame, dolly distance, focus pull, aperture
  let a=t<2.4?[0,2.4,-.26,.07,.27,.20,0,.07,0,.026,.32,.375,1.94,-.04,0,24]:
    t<4.67?[2.4,4.67,.12,.55,.32,.47,0,.056,.11,.015,1.15,1.48,3.8,-.13,-.24,6]:
    t<7.08?[4.67,7.08,.7,1.07,.25,.155,.028,.18,.12,.116,.72,.57,2.55,-.116,-.19,12]:
    t<9.6?[7.08,9.6,1.02,1.54,.475,.81,.381,.023,.102,-.020,.346,.287,1.77,-.034,.002,7]:
    t<11.875?[9.6,11.875,1.53,2.23,1.315,1.536,0,.0,0,0,.76,1.24,3.95,.0,.0,4]:
    t<14.28?[11.875,14.28,2.13,2.72,.178,.243,0,.235,0,.147,.91,.77,2.79,-.03,-.12,13]:
    [14.28,19.2,2.85,3.49,.28,.65,0,.152,0,.055,.86,1.765,3.82,-.095,-.36,6];
  const u=(t-a[0])/(a[1]-a[0]),k=mix(u,smooth(u),.42),lerp=i=>mix(a[i],a[i+1],k);
  let az=lerp(2),el=lerp(4),target=[a[6],mix(a[7],a[9],k),a[8]],d=a[12];
  if(t>=3.45&&t<4.67){
    // Look across the embossed ring from the face of the driver.
    const f=(t-3.45)/1.22;
    const theta=.28;
    az=theta-.10+.18*f;el=.82+.22*f;
    const shift=mix(-.074,.056,smooth(f));
    target=[sin(theta)*1.006+cos(theta)*shift,.057,cos(theta)*1.006-sin(theta)*shift];
    d=1.95;
    a[10]=a[11]=.875-.137*f;a[13]=a[14]=-.091;a[15]=4.5;
  }
  if(t<2.4) target[1]+=.103*(1-smooth((t-.70)/.97));
  const fw=[-sin(az)*cos(el),-sin(el),-cos(az)*cos(el)],right=[cos(az),0,-sin(az)],up=[-sin(az)*sin(el),cos(el),-cos(az)*sin(el)];
  if(t>=7.08&&t<9.6){
    for(let [start,strength] of beats){
      if(start<7.1||start>9.5)continue;
      const u=t-start;
      target[1]+=strength*.156*smooth((u-.034)/.285)*(1-smooth((u-.36)/.33));
    }
  }
  if(t>=14.28){
    const finish=smooth((t-16.1)/2.05);
    target[1]-=.131*finish;
    target[2]-=.034*finish;
  }
  return {eye:target.map((x,i)=>x-fw[i]*d),fw,right,up,lens:[d/lerp(10),d+lerp(13),a[15],t]};
}
__MOTION__
const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
if(!gl)throw Error('WebGL 2 required');
const hdr=gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float');
const head=`#version 300 es
precision highp float;
precision highp int;
uniform vec3 eye,fw,right,up;
uniform vec4 lens;
uniform vec2 hit,sz;
uniform sampler2D scene;
#define T lens.w
#define PI 3.14159265
#define TAU 6.28318531
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float hash(vec2 p) {
 vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
}
vec4 project(vec3 q){
 vec3 d=q-eye;float z=dot(d,fw);
 return vec4(dot(d,right)*lens.x,dot(d,up)*lens.x*sz.x/sz.y,1.002*z-.06006,z);
}
float coc(vec3 p) {
 float z=dot(fw,p-eye);return min(.98,abs(z-lens.y)*lens.z/max(z,.08)*lens.x*.016);
}
float hgt(float r){
 return hit.x+(r<.324?.011-.166*pow(r/.324,2.15):-.155+.335*(r-.324));
}
// Residual water held in the low channel. Gravity levels its free surface.
float channel(vec2 p){
 float a=atan(p.y,p.x);
 float edge=.048+.0075*sin(5.*a)+.0043*cos(9.*a+.19)+.0016*sin(22.*a);
 return max(.0,edge-(hgt(length(p))-hit.x+.155));
}
vec3 ice=vec3(.52,.835,1.);
vec3 sky=vec3(.172,.49,.74);
vec3 warm=vec3(1.,.53,.202);
vec3 D1=normalize(vec3(-.58,.61,-.81)),D2=normalize(vec3(.93,.39,.23));
float panel(vec3 r,vec3 axis,float w,float h,float soft){
 vec3 v=normalize(cross(axis,vec3(0,1,0)));
 vec2 q=abs(vec2(dot(r,v),dot(r,cross(v,axis))))-vec2(w,h);
 return smoothstep(0.,.2,dot(axis,r))*(1.-smoothstep(-soft,soft,max(q.x,q.y)));
}
vec3 studio(vec3 r,float a){
 float b=a*.48+.006;
 vec3 c=vec3(.006,.010,.016)+vec3(.028,.043,.061)*sat(r.y+.18);
 c+=ice*(6.4*panel(r,D1,.59,.079,b)+1.2*panel(r,D1,.67,.31,b+.23));
 c+=vec3(.95,.965,1.)*panel(r,normalize(vec3(.48,.87,-.31)),.14,.43,b)*3.;
 c+=warm*(4.*panel(r,D2,.079,.5,b)+.56*panel(r,D2,.28,.62,b+.14));
 c+=sky*panel(r,normalize(vec3(-1.,.18,.39)),.092,.42,b)*3.4;
 c+=vec3(.6,.84,1.)*panel(r,normalize(vec3(.1,.13,.96)),.57,.025,b)*2.2;
 return c;
}
vec3 mist(vec3 r){
 float h=r.y+.06;
 vec3 col=vec3(.0015,.003,.0066);
 col+=vec3(.006,.021,.041)*exp(-sq((h-.05)*3.4))*(.21+1.3*pow(sat(dot(r,normalize(vec3(-.63,.04,-.85)))),3.));
 col+=vec3(.075,.031,.011)*exp(-sq((h-.11)*4.))*pow(sat(dot(r,normalize(vec3(.88,.04,.34)))),6.);
 return col*(1.+.32*hit.y);
}
`;
function program(v,f){
  let p=gl.createProgram();
  for(let [type,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
    const sh=gl.createShader(type);gl.shaderSource(sh,head+s);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(p,sh);
  }
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  const un={};for(const n of ['eye','fw','right','up','hit','lens','sz','scene','glow','radius','filmMap','ink','wk','pulse','amp','quad','displacement','impulse'])un[n]=gl.getUniformLocation(p,n);
  return [p,un];
}
const tri=`out vec2 uv;
void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,1.,1.);}`;
const bg=program(tri,`in vec2 uv;out vec4 color;
void main(){
 vec2 p=uv*2.-1.;vec3 dir=normalize(fw*lens.x+right*p.x+up*p.y*sz.y/sz.x);
 color=vec4(mist(dir),.9);
}`);
// Lathed chassis and diaphragm. Profile has independent flex weights along the surround.
__IMPRINT__
const driver=program(`layout(location=0) in vec4 shape;
layout(location=1) in vec4 part;
out vec3 P,N;flat out float id;
void main(){
 float m=hit.x;vec2 radial=vec2(cos(shape.z),sin(shape.z));
 float h=shape.y+m*shape.w;
 float slope=part.x+m*part.y;
 P=vec3(shape.x*radial.x,h,shape.x*radial.y);
 N=normalize(vec3(-slope*radial.x,part.w,-slope*radial.y));
 id=part.z;gl_Position=project(P);
}`,`in vec3 P,N;flat in float id;out vec4 color;
uniform sampler2D ink;
float band(float x,float a,float b,float s){return smoothstep(a-s,a+s,x)*(1.-smoothstep(b-s,b+s,x));}
void main(){
 vec3 n=normalize(N),v=normalize(eye-P);
 float r=length(P.xz),a=atan(P.z,P.x);
 vec3 t=vec3(-sin(a),0.,cos(a)),b=cross(n,t);
 float px=max(.00003,fwidth(r));
 vec3 refl=reflect(-v,n);
 float grain=hash(floor(P.xz*1450.));
 float metal=.04,rough=.32,albedo=.029,ao=1.;
 vec3 tint=vec3(.85,.916,1.);
 float glint=0.,printMask=0.,letter=0.,pigment=0.,rim=0.;
 if(id<.5){ // spun titanium centre
   float freq=r*1050.;
   float rings=sin(freq*3.14)*.5+.5;
   float lathe=hash(vec2(floor(freq),1.));
   float micro=1.-smoothstep(.00035,.0018,px);
   float cut=band(r,.297,.301,px)+band(r,.308,.312,px);
   albedo=.033+.008*rings*micro;rough=.32+.072*lathe*micro;metal=.070;
   n=normalize(n+b*((rings-.5)*.057*micro+.102*cut)+t*(grain-.5)*.014);
   ao=(1.-.43*cut)*(.42+.58*(1.-smoothstep(.185,.331,r)));
   glint=pow(abs(dot(t,normalize(v+D1))),22.)*.09*(.7+.3*rings*micro);
 }else if(id<1.5){ // twill, warp above two wefts
   vec2 q=mat2(.781,.625,-.625,.781)*P.xz*137.;
   vec2 dq=fwidth(q);
   float res=1.-smoothstep(.38,1.45,max(dq.x,dq.y));
   float odd=step(2.,mod(floor(q.x)+floor(q.y),4.));
   float u=mix(q.x,q.y,odd),w=mix(q.y,q.x,odd);
   float ripple=sin(TAU*u),fiber=sin(5.*TAU*u)*.5+.5;
   vec3 dir=mix(vec3(.781,0.,-.625),vec3(.625,0.,.781),odd);
   float weave=.28+.72*sin(PI*fract(u));
   float anis=.3+.7*pow(1.-abs(dot(dir,normalize(D1+v))),2.);
   n=normalize(n+dir*(ripple*.125+.021*sin(5.*TAU*u))*res);
   rough=.53;metal=.023;albedo=.042*mix(.72,weave*(.60+.66*anis)*(.96+.08*fiber),res);
   ao=(.49+.51*band(r,.357,.825,.060))*(.83+.17*grain);
   glint=(.008+.05*anis)*pow(sat(dot(n,normalize(D1+v))),12.)*mix(.7,weave,res);
 }else if(id<2.5){ // elastomer
   rough=.54;albedo=.018+.005*grain;metal=.041;
   ao=.45+.55*band(r,.89,1.04,.035);
   n=normalize(n+b*(grain-.5)*.04);
 }else if(id<3.5){ // flange, recessed bolts
   metal=.119;rough=.34;albedo=.022;
   float phi=atan(P.x,P.z)-.28;
   float sector=mod(phi+PI*.5,PI)-PI*.5;
   float q=mod(phi+PI/10.,TAU/10.)-PI/10.;
   vec2 st=vec2(.5+sector*1.163/1.302,.5+(r-1.163)/.141);
   if(abs(sector)<.56){
     vec2 d0=vec2(.00164,0.),d1=vec2(.0,.0128);
     vec3 pixel=texture(ink,st).rgb;
     float tx=texture(ink,st+d0).r-texture(ink,st-d0).r;
     float ty=texture(ink,st+d1).r-texture(ink,st-d1).r;
     float relief=.86;
     n=normalize(n+relief*(b*ty-t*tx));
     letter=pixel.r;
     printMask=pixel.g*smoothstep(.0,.022,min(st.x,1.-st.x));
     rim=clamp(.54*tx-.76*ty,-1.,1.);
     pigment=pixel.b;
   }
   vec2 g=vec2(r*cos(q)-1.163,r*sin(q));
   float d=length(g),ang=atan(g.y,g.x);
   float hex=d*cos(mod(ang+.523599,1.047198)-.523599);
   float e=max(.00033,fwidth(d));
   float hole=(1.-smoothstep(.046-e,.046+e,d))*step(.33,abs(sector));
   float cut=band(r,1.09,1.096,px)+band(r,1.23,1.234,px);
   float scrape=sin(r*3519.)*(1.-smoothstep(.0003,.002,px));
   n=normalize(n+b*.025*scrape);
   if(hole>.0){
     float screw=1.-smoothstep(.038-e,.038+e,d);
     float socket=1.-smoothstep(.015-e,.015+e,hex);
     vec3 tangent=b*cos(ang)-t*sin(ang);
     vec3 flatN=b*cos(ang-mod(ang+.523599,1.047198)+.523599)-t*sin(ang-mod(ang+.523599,1.047198)+.523599);
     n=normalize(n+tangent*(.44*band(d,.031,.038,.002)-.61*band(d,.042,.046,.002))-flatN*.63*band(hex,.013,.018,.002));
     ao=1.-.94*hole*(1.-screw*(1.-socket));metal+=.24*screw;albedo+=.038*screw;
   }
   ao*=1.-.81*cut;
 }else if(id<4.5){
   metal=.57;albedo=.17;rough=.19;tint=vec3(1.,.76,.505);
 }else if(id<5.5){
   metal=.10;albedo=.012;rough=.34;ao=.26;
 }else{
   metal=.16;albedo=.026;rough=.36;
   ao=.65+.35*step(.5,fract((P.y+.3)*53.));
 }
 float nv=sat(dot(n,v));
 float key=sat(dot(n,D1)),fill=sat(dot(n,D2));
 vec3 base=albedo*tint*(vec3(.081,.109,.16)+ice*key*.82+warm*fill*.45);
 vec3 s=reflect(-v,n);
 float spec=metal+(1.-metal)*pow(1.-nv,5.)*.58;
 vec3 env=studio(s,rough*1.55);
 if(id<1.5)env=env/(1.+.27*env);
 if(id<.5){
   float lathe=.5+.5*sin(1150.*r);
   env*=.86+.14*lathe*(1.-smoothstep(.001,.004,px));
 }
 if(id>1.5&&id<2.5){
   float ridge=sin(455.*r)*.5+.5;
   env*=.9+.1*ridge;
 }
 float e1=pow(sat(dot(s,D1)),mix(45.,5.,rough));
 float e2=pow(sat(dot(s,D2)),mix(65.,8.,rough));
 vec3 col=base+spec*(env*(1.-rough)*.61+ice*e1*.72+warm*e2*.47)*mix(vec3(1),tint,metal)+ice*glint;
 col*=ao*(.985+grain*.03);
 if(id<1.5)col*=.52+.48*smoothstep(.025,.42,nv);
 if(id>2.5&&id<3.5){
     col*=.29;
     col*=1.-.92*letter;
     col+=vec3(.29,.334,.37)*max(0.,rim)*.36;
     col*=1.-.84*max(0.,-rim);
     float fleck=hash(floor(P.xz*2130.));
     vec3 inkColour=vec3(.82,.461,.158)*(.57+.47*pigment+.21*fleck);
     vec3 coat=inkColour*(.33+.19*key+.11*fill+.024*hit.y)+.009*env;
     coat*=clamp(1.-.54*abs(rim)+.40*rim,.21,1.25);
     col=mix(col,coat,printMask);
   }
 col+=.006*sky*sat(1.-nv);
 color=vec4(col*(1.+.17*hit.y),coc(P));
}`);
function vao(data,dim){
 const a=gl.createVertexArray();gl.bindVertexArray(a);
 const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
 let off=0,stride=dim.reduce((a,b)=>a+b)*4;dim.forEach((s,j)=>{gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,s,gl.FLOAT,false,stride,off);off+=s*4});
 return a;
}
function lathe(){
 let data=[],index=[],steps=512;
 function strip(type,n,fn){
   const base=data.length/8;
   for(let j=0;j<=n;j++){
     let f=j/n,[r,h,w=0]=fn(f),[r1,h1,w1=0]=fn(clamp(f-.0001)),[r2,h2,w2=0]=fn(clamp(f+.0001));
     let dr=r2-r1,dh=h2-h1,dw=w2-w1,k=hypot(dr,dh);
     for(let i=0;i<=steps;i++){
       data.push(r,h,i*TAU/steps,w,dh/k,dw/k,type,dr/k);
       if(j&&i){let o=base+j*(steps+1)+i;index.push(o-steps-2,o-1,o,o-steps-2,o,o-steps-1)}
     }
   }
 }
 strip(0,90,f=>[.324*f,.011-.166*pow(f,2.15),1]);
 strip(1,12,f=>[.324+.551*f,-.155+.335*.551*f,1]);
 strip(2,64,f=>[.875+.186*f,.029585+.085*sin(PI*f)**.74+.016*f,1-smooth(f)]);
 function line(id,r,h,r1,h1,w=0){strip(id,1,f=>[mix(r,r1,f),mix(h,h1,f),w])}
 function tube(id,r,h,rr,w=0){strip(id,18,f=>[r-rr*cos(f*PI),h+rr*sin(f*PI),w])}
 tube(5,.326,-.152,.008,1);tube(4,.338,-.15,.0025,1);
 tube(5,.865,.027,.008,1);tube(5,1.058,.044,.007);
 line(3,1.061,.045585,1.078,.057);line(4,1.078,.057,1.085,.057);
 line(3,1.085,.057,1.247,.057);line(4,1.247,.057,1.255,.052);
 line(6,1.255,.052,1.255,.014);line(5,1.255,.014,1.251,.009);
 line(4,1.251,.009,1.251,.002);line(6,1.251,.002,1.252,-.024);
 line(6,1.252,-.024,1.235,-.036);line(5,1.235,-.036,1.19,-.041);
 line(6,1.19,-.041,1.19,-.145);line(6,1.19,-.145,1.181,-.151);
 line(5,1.181,-.151,.98,-.153);line(6,.98,-.153,.75,-.64);
 line(5,.75,-.64,.75,-.74);line(6,.75,-.74,0,-.74);
 let a=vao(data,[4,4]);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(index),gl.STATIC_DRAW);
 return ()=>{gl.bindVertexArray(a);gl.drawElements(gl.TRIANGLES,index.length,gl.UNSIGNED_INT,0)};
}
const chassis=lathe();
const wet=`
in vec3 P,N;
in float depth,phase;
out vec4 color;
void main(){
 vec3 v=normalize(eye-P);
 vec3 n=normalize(N);
 if(dot(n,v)<0.)n=-n;
 float nv=sat(dot(n,v));
 vec3 r=reflect(-v,n);
 vec3 ray=refract(-v,n,.7502);
 vec3 inside=normalize(n+2.*dot(-n,ray)*ray);
 vec3 rd=refract(ray,-inside,1.333);
 vec2 uv=gl_FragCoord.xy/sz;
 vec2 off=vec2(dot(rd,right),dot(rd,up))*vec2(1.,sz.x/sz.y);
 float dist=max(.0,P.y-hgt(min(.875,length(P.xz))));
 vec2 probe=clamp(uv+off*lens.x*(.73*depth+.092*min(.42,dist))/max(.5,length(P-eye)),.001,.999);
 vec3 back=texture(scene,probe).rgb;
 vec3 direct=texture(scene,uv).rgb;
 vec3 refr=mix(back,mist(rd)+.135*studio(rd,.058),.46*smoothstep(-.12,.35,rd.y));
 refr=mix(refr,direct,.26+.19*smoothstep(.64,1.,nv));
 refr*=1.11;
 refr+=vec3(.46,.78,1.)*.074*pow(sat(dot(rd,normalize(vec3(.62,-.64,.33)))),12.);
 refr+=ice*.032*pow(max(0.,dot(-n,D1)),4.);
 if(phase< -5.){
   vec2 bend=vec2(dot(n,right),dot(n,up))*vec2(1.,sz.x/sz.y);
   vec3 under=texture(scene,clamp(uv+.011*lens.x*bend/length(P-eye),.001,.999)).rgb;
   refr=mix(refr,under,.58);
   refr+=.023*ice*pow(sat(dot(n,normalize(v-D1))),5.);
   refr+=.032*ice*pow(sat(dot(-n,normalize(v+D1))),4.);
 }
 vec3 ref=studio(r,.026);
 if(phase< -5.){
   ref+=ice*(5.1*panel(r,normalize(vec3(-.95,.25,-.31)),.075,.62,.021)+
        4.5*panel(r,normalize(vec3(.25,.21,.94)),.056,.69,.018));
 }
 ref+=ice*panel(r,normalize(vec3(-.84,.56,-.21)),.81,.034,.022)*4.2;
 float f=.0204+.9796*pow(1.-nv,5.);
 vec3 col=mix(refr*vec3(.986,.995,1.),ref/(1.+.30*ref),f);
 col+=ice*pow(sat(dot(r,D1)),239.)*.79+warm*pow(sat(dot(r,D2)),190.)*.37;
 col+=vec3(.034,.048,.059)*pow(1.-nv,3.);
 col+=ice*.065*pow(sat(dot(n,normalize(-D1+v*.65))),29.);
 color=vec4(col*(1.+.35*hit.y),coc(P));
}`;
const dropVertex=`layout(location=0) in vec2 xy;
layout(location=1) in vec4 cr;
layout(location=2) in vec4 axes;
layout(location=3) in vec2 motion;
out vec3 P,N;out float depth,phase;
// Deform a unit sphere. A polar third harmonic gives the pinched end
// a different curvature from the leading edge. Keep shear volume-neutral.
vec3 shapeDrop(vec3 q,vec2 gradient){
 float y=q.y;
 float p3=.5*y*(5.*y*y-3.);
 float odd=motion.x;
 vec3 pt=q*(1.+odd*p3)/pow(1.+3.*odd*odd/7.,1./3.);
 pt.y-=.085*odd;
 float anis=1.+motion.y;
 pt*=vec3(axes.x*anis,axes.y,axes.x/anis);
 pt.xz+=pt.y*axes.zw;pt.y+=dot(gradient,pt.xz);
 return pt;
}
void main(){
 float a=TAU*xy.x,b=PI*(xy.y-.5);
 vec3 q=vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b));
 float radius=length(cr.xz);
 float slope=radius<.324?-1.10154*pow(radius/.324,1.15):.335;
 float cling=1.-smoothstep(.64,1.42,(cr.y-hgt(radius))/cr.w);
 vec2 gradient=cr.xz/max(radius,.0001)*slope*cling;
 vec3 pt=shapeDrop(q,gradient);
 vec3 e=normalize(cross(q,abs(q.y)>.95?vec3(1,0,0):vec3(0,1,0)));
 vec3 f=cross(q,e);
 P=cr.xyz+cr.w*pt;
 vec3 A=shapeDrop(normalize(q+.002*e),gradient)-pt;
 vec3 B=shapeDrop(normalize(q+.002*f),gradient)-pt;
 N=normalize(cross(A,B));
 depth=cr.w;phase=motion.x;gl_Position=project(P);
}`;
const water=program(dropVertex,wet);
const shade=program(`layout(location=0) in vec2 xy;
layout(location=1) in vec4 cr;
layout(location=2) in vec4 axes;
out vec2 q;out float str;
void main(){
 q=2.*xy-1.;
 float h=cr.y-hgt(length(cr.xz))-channel(cr.xz);
 str=(1.-smoothstep(.012,.17,h))*.84*min(1.,cr.w*2.6/max(.001,h));
 vec2 p=cr.xz+q*(cr.w*axes.x*1.74+h*.22)-D1.xz*.27*h;
 gl_Position=project(vec3(p.x,hgt(length(p))+.0014,p.y));
}`,`in vec2 q;in float str;out vec4 color;
void main(){
 float r=length(q);
 float darkness=(1.-smoothstep(.12,.94,r))*str;
 color=vec4(vec3(.002,.005,.007)+vec3(.064,.137,.186)*exp(-sq((r-.48)*11.))*max(0.,q.y-q.x),darkness);
}`);
function batch(w,h){
 let a=[],idx=[];
 for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
   a.push(i/w,j/h);
   if(i*j){let k=j*(w+1)+i;idx.push(k-w-2,k-w-1,k,k-w-2,k,k-1)}
 }
 const arr=vao(a,[2]);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
 for(let i=1;i<4;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===3?2:4,gl.FLOAT,false,40,(i-1)*16);gl.vertexAttribDivisor(i,1)}
 return data=>{if(!data.length)return;gl.bindVertexArray(arr); gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);gl.drawElementsInstanced(gl.TRIANGLES,idx.length,gl.UNSIGNED_SHORT,0,data.length/10)};
}
const drawDrops=batch(36,24),drawMist=batch(12,8),drawShadows=batch(1,1);
// Crown splash: a tapered polar membrane with rim fingers and a secondary spray.
const crownShader=program(`layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
out vec3 P,N;out float depth,phase;
void main(){P=pos;N=normal;depth=.008;phase=-10.;gl_Position=project(P);}`,wet);
const crownVAO=vao([],[3,3]),crownBuf=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
function drawSheet(vertices){
 if(!vertices.length)return;
 gl.bindVertexArray(crownVAO);gl.bindBuffer(gl.ARRAY_BUFFER,crownBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.DYNAMIC_DRAW);
 gl.drawArrays(gl.TRIANGLES,0,vertices.length/6);
}
__WATER__
__FANS__
__FILM__
__WAVES__
// Linear Rayleigh-Lamb free modes with viscous decay. Very fast modes
// are attenuated over a shutter interval to avoid aliasing on tiny drops.
function mode(r,age,n,slow,phase=0){
 const R=r*scaleM,w=sqrt(n*(n-1)*(n+2)*sigma/(rhoWater*R**3));
 const beta=(n-1)*(2*n+1)*nuWater/(R*R);
 const wt=sqrt(max(0,w*w-beta*beta))/slow;
 return exp(-beta*age/slow)/(1+(wt/167)**4)*cos(wt*age+phase);
}
function particles(t,m){
 let large=[],small=[],shadows=[],sheet=[],wetList=[];
 function bead(x,y,z,r,w,h,dx,dz,phase,deform,shadow=true){
   if(r<.00029)return;
   const list=r>.0066?large:small;
   list.push(x,y,z,r,w,h,dx,dz,phase,deform);
   if(shadow&&r>.0026&&y<.25&&x*x+z*z<.735)shadows.push(x,y,z,r,w,h,dx,dz,phase,deform);
 }
 const waterState=atTime(t),sources=new Map(),links=[];
 const time=stepNo/HZ;
 renderFans(waterState,time,m);opening(t);
 for(let i=0;i<waterState.length;i++){
   let p=waterState[i],{x,z,r,phase}=p;
   let y=p.y;
   const R=sqrt(x*x+z*z),ground=freeSurface(x,z,m);
   const age=time-p.launch,after=time-p.impact;
   const contact=exp(-after*17)*p.shock;
   if(!p.flying){parcel(wetList,p,after,contact);if(time-p.broken<.07)sources.set(p.id,p);continue}
   if(p.jet)continue;
   const neck=p.neck||0, released=max(0,age-neck);
   const sinceBreak=time-p.broken,sinceJoin=time-(p.join??-2);
   const deformed=min(released,sinceBreak,sinceJoin);
   const excitation=sinceJoin===deformed?p.joinAmp:sinceBreak===deformed?.42:min(.52,.21+.135*p.f0);
   const speed2=(p.vx**2+p.vy**2+p.vz**2)*(scaleM*timeStretch)**2;
   const airWe=1.204*speed2*2*r*scaleM/sigma;
   const relax=exp(-deformed*1.96);
   const osc=mode(r,deformed,2,6.4);
   const stretch=neck?(.28+.21*cos(phase)+.082*p.f0)*exp(-released*38):.18*exp(-released*27);
   let bulge=1+stretch+excitation*osc*relax-min(.19,.114*airWe);
   if(p.split)bulge+=.47*smooth(1-(p.splitTime-time)/.046);
   const odd=-.128*stretch/.49-(.106+.046*cos(phase))*mode(r,deformed,3,6.4)*exp(-deformed*3.4);
   const shear=.12*relax*mode(r,deformed,2,6.4,phase);
   let lift=smooth(age/max(.024,neck));
   if(p.parent>=0||p.trail!=null||p.released)lift=1;
   if(p.trail!=null||p.released)bulge+=.52*exp(-age*29);
   bulge=mix(.45-.18*contact,bulge,lift);
   y=max(ground+.21*r,y);
   if(p.vy<0&&y-ground<r*1.24)bulge*=.55+.45*smooth((y-ground)/r-.24);
   if(springs.length&&age<.2)sources.set(p.id,p);
   bulge=max(.245,bulge);
   if(time-p.broken<.07){
      sources.set(p.id,p);
      if(p.parent>=0&&p.r>.0038)links.push(p);
   }
   const tilt=min(1,age/.036)*(.15+relax*.51)*min(1,.78/max(.01,hypot(p.vx,p.vz)));
   bead(x,y,z,r,1/sqrt(bulge),bulge,tilt*p.vx,tilt*p.vz,max(-.235,odd)*lift,shear);
 }
 // Each satellite pulls a tapered ligament out of the parent before separation.
 for(const b of links){
   const a=sources.get(b.parent);if(!a)continue;
   const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
   const d=hypot(dx,dy,dz),f=(time-b.broken)/.070;
   if(d<a.r*.75||d>6*b.r+a.r)continue;
   const l=hypot(dx,dz)||1,ux=-dz/l,uz=dx/l,vx=-dx*dy/(d*l),vz=-dz*dy/(d*l),vy=l/d;
   let prev=[];
   for(let j=0;j<=7;j++){
     let k=j/7;
     const rad=b.r*(.54+.37*cos(TAU*k))*(1-smooth(f));
     let row=[];
     for(let i=0;i<=8;i++){
        let theta=TAU*i/8,xx=ux*cos(theta)+vx*sin(theta),yy=vy*sin(theta),zz=uz*cos(theta)+vz*sin(theta);
        row.push([a.x+k*dx+xx*rad,a.y+k*dy+yy*rad,a.z+k*dz+zz*rad,xx,yy,zz]);
        if(i*j>0)sheet.push(...prev[i-1],...prev[i],...row[i],...prev[i-1],...row[i],...row[i-1]);
     }
     prev=row;
   }
 }
 // A stretching contact bridge is anchored to the actual point of departure.
 // It narrows at mid-height, pinches and recoils into the lower bead.
 for(const s of springs){
   const p=sources.get(s.id);if(!p)continue;
   const base=freeSurface(s.x,s.z,m),gap=p.y-base;
   if(gap<=s.rad*.47)continue;
   const life=clamp((time-s.start)/s.span),pinch=smooth((life-.47)/.25);
   const length=min(1,(s.rad*2.3)/gap);
   const retreat=smooth((life-.69)/.31);
   const extent=1-retreat*.998;
   // Normal derived from the meridian. The base flares tangent to the pool,
   // the waist contracts and the strand pulls back below the pinch point.
   const waist=.51+.12*sin(p.phase),bulb=.48+.085*cos(p.phase);
   const radiusAt=k=>s.rad*(bulb+.92*exp(-k*8)+.36*k**5)*pow(length,.39)*
       (1-.997*pinch*exp(-((k-waist)**2)*31))*(1-retreat);
   let prev=[];
   for(let j=0;j<=20;j++){
     const k=j/20,u=k*extent;
     let mx=mix(s.x,p.x,u),mz=mix(s.z,p.z,u);
     let my=base+gap*u-.006*pow(1-k,5);
     const width=radiusAt(k);
     const dw=(radiusAt(k+.002)-radiusAt(k-.002))/.004;
     let row=[];
     for(let i=0;i<=16;i++){
       let ang=TAU*i/16,nx=cos(ang),nz=sin(ang);
       let ny=-((nx*(p.x-s.x)+nz*(p.z-s.z))*extent+dw)/(gap*extent+.030*(1-k)**4);
       row.push([mx+nx*width,my,mz+nz*width,nx,ny,nz]);
       if(i*j>0)sheet.push(...prev[i-1],...prev[i],...row[i],...prev[i-1],...row[i],...row[i-1]);
     }
     prev=row;
   }
 }
 for(let {time,x,z,scale,vel,spokes,seed} of splashes){
   if(time>2.)continue;let u=(t-time)/(.38+.066*vel);
   if(u<=0||u>=1)continue;
   const amp=sin(PI*pow(u,.72)),radius=scale*(.017+.129*sqrt(u)),height=.155*amp*vel;
   function pt(a,k){
     const wav=sin((a-seed)*spokes);
     const lip=.58+.19*sin(3*a+seed+u*4)+(.48+.27*cos(5*a+u*7))*pow(.5+.5*wav,3.)+.123*sin(7*a+2*seed)+.049*cos(15*a-7*u);
     let rad=radius*(.56+.41*k*k+.07*sin(5*a+7*u)+.125*sin(3*a+seed)+.14*lip*k);
     let X=x+cos(a)*rad+.004*k*sin(17*a+k*4+u*7),Z=z+sin(a)*rad+.004*k*cos(21*a+k*4+u*6);
     let Y=surface(X,Z,m)+.0008+height*(k*lip+.036*sin(6*a+5*k+3*u)*k);
     return [X,Y,Z];
   }
   let prev=[];
   for(let j=0;j<=9;j++){
     let row=[];
     for(let i=0;i<=144;i++){
       const a=TAU*i/144,k=j/9;
       const p=pt(a,k),v=pt(a+.002,k),w=pt(a,k+.002);
       let A=v.map((x,i)=>x-p[i]),B=w.map((x,i)=>x-p[i]);
       let n=[A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0]],L=hypot(...n)||1;
       row.push([...p,...n.map(x=>x/L)]);
       if(i*j>0)sheet.push(...prev[i-1],...prev[i],...row[i],...prev[i-1],...row[i],...row[i-1]);
     }
     prev=row;
   }
   let lipPts=[],lipR=[];
   for(let j=0;j<=180;j++){
     const a=TAU*j/180;
     lipPts.push(pt(a,1));lipR.push(amp*(.0035+.0013*sin(a*20+u*10)+.00085*cos(a*7)));
   }
   hose(lipPts,lipR,10);
   for(let i=0;i<spokes;i++){
     let a=seed+TAU*(i+.25)/spokes,ptop=pt(a,1);
     bead(...ptop,(.0071+.0025*sin(i*4.73))*amp*scale,.91,1.36,.21*cos(a),.21*sin(a),.095*sin(i*12.+u*7.),.056,false);
   }
 }
 return {large,small,shadows,sheet,wetList};
}
const glowP=program(tri,`in vec2 uv;out vec4 color;uniform vec2 radius;
void main(){
 vec3 sum=vec3(0.);
 for(int i=-5;i<=5;i++)sum+=textureLod(scene,uv+float(i)*radius,0.).rgb*exp(-float(i*i)*.098);
 color=vec4(sum*.181,1.);
}`);
const grade=program(tri,`in vec2 uv;out vec4 color;uniform sampler2D glow;
void main(){
 vec4 s=texture(scene,uv);
 vec2 p=uv*2.-1.;
 vec3 c=s.rgb;
 float r=s.a*.015*sz.x;
 if(r>.48){
 vec3 val=c*.055;float total=.055;
 float theta=hash(gl_FragCoord.xy)*6.283;
 vec2 q=vec2(cos(theta),sin(theta));
 float level=max(0.,log2(r*.32));
 for(int i=0;i<32;i++){
   vec2 pos=uv+q*sqrt((float(i)+.5)/32.)*r/sz;
   vec4 t=textureLod(scene,pos,level);float w=.1+.9*smoothstep(.05,.9,t.a/max(.001,s.a));
   val+=t.rgb*w;total+=w;
   q=mat2(-.73737,.67549,-.67549,-.73737)*q;
 }
 c=mix(c,val/total,smoothstep(.48,1.4,r));}
 c+=texture(glow,uv).rgb*.16;
 c*=1.43*(1.-.203*dot(p,p));
 c=max(vec3(0.),c-vec3(.00095,.00116,.00125));
 c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
 c=pow(clamp(c,0.,1.),vec3(.46));
 c+=.011*(hash(gl_FragCoord.xy+floor(T*60.))-.5);
 c*=smoothstep(0.,.38,T)*(1.-smoothstep(18.39,19.19,T));
 color=vec4(c,1.);
}`);
let w,h,base,film,g1,g2;
function target(w,h,z,mips=false){
 let tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texStorage2D(gl.TEXTURE_2D,mips?5:1,hdr?gl.RGBA16F:gl.RGBA8,w,h);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 for(let k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
 let f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
 let depth;
 if(z){depth=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)}
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer');
 return {f,bind(){gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.viewport(0,0,w,h)},sample(i=0){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex)},free(){gl.deleteFramebuffer(f);gl.deleteTexture(tex);if(depth)gl.deleteRenderbuffer(depth)}};
}
function resize(width){
 if(w===width)return;
 for(let buf of [base,film,g1,g2])buf?.free();
 w=canvas.width=width;h=canvas.height=w*9/16;
 base=target(w,h,true);film=target(w,h,true,true);g1=target(w>>2,h>>2);g2=target(w>>2,h>>2);
}
function splashTime(t){
 for(const start of [4.8,7.2,8.25,12,14.4,16.8]){
   const age=t-start;
   const end=start===8.25?.375:start===14.4?.79:.91;
   const extra=start===8.25?.045:.136;
   if(age>.089&&age<end){
     return t-extra*smooth((age-.089)/(start===8.25?.16:.334))*(1-smooth((age-(start===8.25?.25:.425))/(end-(start===8.25?.25:.425))));
   }
 }
 return t;
}
function render(t,width=1280){
 t=splashTime(t);
 resize(width);
 const camera=shot(t),hit=excursion(t),data=particles(t,hit[0]);
 function use([p,u]){
   gl.useProgram(p);
   for(const k of ['fw','right','up','eye'])gl.uniform3fv(u[k],camera[k]);
   gl.uniform4fv(u.lens,camera.lens);gl.uniform2fv(u.hit,hit);
   gl.uniform2f(u.sz,w,h);gl.uniform1i(u.scene,0);gl.uniform1i(u.glow,1);gl.uniform1i(u.filmMap,2);gl.uniform1i(u.ink,3);return u;
 }
 function full(){gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3)}
 filmLayer.bind();gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
 gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
 use(deposit);drawShadows(data.wetList);gl.disable(gl.BLEND);
 const soundField=scatterWaves(t,use,full);
 base.bind();gl.clear(gl.DEPTH_BUFFER_BIT);
 gl.disable(gl.DEPTH_TEST);use(bg);full();
 gl.enable(gl.DEPTH_TEST);gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,stampTexture);use(driver);chassis();
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
 gl.depthMask(false);use(shade);drawShadows(data.shadows);
 gl.depthMask(true);gl.disable(gl.BLEND);
 gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,film.f);
 gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);
 film.bind();base.sample();filmLayer.sample(2);const wp=use(poolShader);
 gl.uniform4fv(wp.wk,soundField.k);gl.uniform4fv(wp.amp,soundField.amp);gl.uniform4fv(wp.quad,soundField.quad);gl.uniform1i(wp.displacement,4);
 drawPool();
 // Refract through the visible pool as well as the dry cone.
 gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,base.f);
 gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
 film.bind();
 use(crownShader);drawSheet(data.sheet);drawFans();
 use(water);drawDrops(data.large);drawMist(data.small);
 gl.disable(gl.DEPTH_TEST);
 g1.bind();film.sample();gl.generateMipmap(gl.TEXTURE_2D);let u=use(glowP);gl.uniform2f(u.radius,4.3/w,0);full();
 g2.bind();g1.sample();gl.uniform2f(u.radius,0,4.3/w);full();
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
 film.sample();g2.sample(1);use(grade);full();
}
window.render=render;
