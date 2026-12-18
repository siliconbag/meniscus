// Surface water. Project mobile parcels and their trailing film to a common
// thickness map, then displace a welded grid so adjoining lobes share a surface.
const deposit=program(`
layout(location=0) in vec2 corner;
layout(location=1) in vec4 center;
layout(location=2) in vec4 shape;
layout(location=3) in vec2 detail;
out vec2 q;
flat out vec4 props;
void main(){
 q=corner*2.-1.;
 vec2 axis=shape.xy;
 vec2 side=vec2(-axis.y,axis.x);
 vec2 x=center.xy+axis*q.x*center.z+side*q.y*center.w;
 props=vec4(shape.zw,detail);
 gl_Position=vec4(x/.92,0.,1.);
}`,`in vec2 q;flat in vec4 props;out vec4 color;
void main(){
 float b=props.y;
 vec2 p=q;
 p.y+=.103*sin(4.17*q.x+b)+.045*sin(b*3.1+9.*q.x);
 p.x+=.062*sin(5.2*q.y+1.41*b);
 p.y*=1.-.30*q.x;
 float d=dot(p,p);
 float k=max(0.,1.-d);
 float thickness=props.x*k*k*(1.+.16*p.x);
 float wave=props.z*cos(10.*sqrt(d)-props.w*28.)*k*k;
 color=vec4(12.*thickness,thickness*12.*wave,0.,0.);
}`);
const layers=`
uniform sampler2D filmMap;
float nois(vec2 x){
 vec2 p=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(hash(p),hash(p+vec2(1,0)),f.x),mix(hash(p+vec2(0,1)),hash(p+1.),f.x),f.y);
}
vec2 deformUV(vec2 x){
 vec2 u=vec2(nois(x*31.),nois(x*27.+13.))-.5;
 vec2 v=vec2(nois(x*99.+7.),nois(x*105.+5.))-.5;
 return x+.0043*u+.00096*v;
}
uniform sampler2D displacement;
uniform vec4 wk,amp,quad;
float standing(vec2 x,float depth){
 // Superpose radial modes pinned to the circular seam and two crossed
 // standing waves. Phase speeds in the scattered component vary with depth.
 float r=length(x),a=atan(x.y,x.x);
 float z=r-.327;
 vec4 ring=cos(wk*z+.26*sin(6.*a));
 vec4 n=vec4(10.,14.,17.,22.);
 vec4 lobes=cos(n*a+.38)*cos(z*sqrt(max(vec4(10.),wk*wk-n*n/0.1069)));
 vec2 axis=mat2(.866,.5,-.5,.866)*x;
 vec4 cells=cos(wk*axis.x)*.54+cos(wk*axis.y+.57)*.46;
 float resonant=dot(ring*.8+lobes*.46+cells*.57,amp)+.28*dot(lobes-cells,quad);
 float returned=textureLod(displacement,.5+x/1.84,0.).r;
 float h=.0051*resonant+.0024*tanh(returned);
 return .0064*tanh(h/.0064)*smoothstep(.00025,.0055,depth);
}
vec2 liquid(vec2 x){
 vec2 v=textureLod(filmMap,.5+deformUV(x)/1.84,0.).rg/12.;
 float r=length(x);
 float h=max(0.,v.x-.00032);
 float depth=channel(x);
 float bulk=.029*(1.-exp(-h*26.));
 bulk=mix(bulk,max(depth+.084*bulk,bulk*.59),smoothstep(.0,.005,depth));
 h=max(h,depth);
 float edge=smoothstep(.0,.0029,h);
 float crest=standing(x,bulk)+.085*v.y;
 float profile=bulk+.00091*sqrt(edge)+edge*crest;
 return vec2(max(0.,profile),h);
}
`;
const poolShader=program(layers+`
layout(location=0) in vec2 pos;
out vec3 P;
void main(){
 float r=length(pos);
 float h=hgt(r)+liquid(pos).x;
 P=vec3(pos.x,h+.00031,pos.y);
 gl_Position=project(P);
}`,layers+`
in vec3 P;
out vec4 color;
// Estimate the intersection with the dry cone by marching a refracted ray
// to the same analytic profile used for the mechanical collision model.
vec3 traceBottom(vec3 p,vec3 ray,float thickness){
 float dist=0.;
 for(int i=0;i<4;i++){
   vec3 q=p+ray*dist;
   float r=length(q.xz);
   float gradient=r<.324?-1.10154*pow(r/.324,1.15):.335;
   float slope=gradient*dot(q.xz,ray.xz)/max(.0001,r);
   dist=clamp(dist+(q.y-hgt(r))/max(.26,slope-ray.y),0.,3.25*thickness+.0005);
 }
 return p+dist*ray;
}
float fibres(vec2 loc){
 vec2 q=mat2(.781,.625,-.625,.781)*loc*137.;
 float lod=1.-smoothstep(.46,1.72,max(fwidth(q.x),fwidth(q.y)));
 float over=step(2.,mod(floor(q.x)+floor(q.y),4.));
 float d=mix(q.x,q.y,over);
 float yarn=.38+.76*sin(PI*fract(d));
 float dir=.87+.26*over;
 return mix(1.,yarn*dir,lod);
}
void main(){
 vec2 u=P.xz;
 vec2 drop=liquid(u);
 float r=length(u);
 if(drop.y<.00002||r>.872)discard;
 vec2 d=vec2(.00205,0.);
 float h1=liquid(u+d).x,h2=liquid(u-d).x,h3=liquid(u+d.yx).x,h4=liquid(u-d.yx).x;
 vec2 slope=vec2(h1-h2,h3-h4)/(2.*d.x);
 float grad=r<.324?-1.10154*pow(r/.324,1.15):.335;
 vec2 ground=grad*P.xz/max(.00001,r);
 vec3 n=normalize(vec3(-ground.x-slope.x,1.,-ground.y-slope.y));
 vec3 v=normalize(eye-P),s=reflect(-v,n);
 if(dot(v,n)<0.)n=-n;
 float ci=sat(dot(v,n)),ct=sqrt(1.-(1.-ci*ci)/(1.333*1.333));
 float fr=.5*(sq((ci-1.333*ct)/(ci+1.333*ct))+sq((ct-1.333*ci)/(ct+1.333*ci)));
 vec3 dir=refract(-v,n,1./1.333);
 vec3 bottom=traceBottom(P,dir,drop.x);
 vec4 pp=project(bottom);
 vec2 uv=gl_FragCoord.xy/sz;
 vec2 coord=clamp(.5+.5*pp.xy/pp.w,vec2(.001),vec2(.999));
 vec3 original=texture(scene,uv).rgb;
 vec3 substrate=texture(scene,coord).rgb;
 float woven=smoothstep(.325,.35,length(bottom.xz));
 float weave=fibres(bottom.xz);
 // Shadows at grazing incidence and partial screen-space occlusion.
 substrate=mix(substrate,original,.19+.12*(1.-ci));
 substrate*=mix(1.,.58+.46*weave,woven);
 float curve=(h1+h2+h3+h4-4.*drop.x)/(d.x*d.x);
 float jacobian=drop.x*curve*.58;
 float caustic=clamp(1./max(.34,1.+jacobian),.58,2.38);
 vec3 transmission=substrate*exp(-vec3(.83,.27,.18)*distance(P,bottom))*caustic;
 vec3 light=studio(s,.075);
 light+=vec3(.63,.9,1.)*panel(s,normalize(vec3(-.9,.42,-.25)),.65,.013,.026)*7.5;
 light+=vec3(.73,.92,1.)*panel(s,normalize(vec3(-.84,.56,-.21)),.81,.024,.018)*3.3;
 light+=vec3(.72,.9,1.)*panel(s,normalize(vec3(-.35,.92,.09)),.51,.029,.025)*2.55;
 light=light/(1.+.22*light)*(.47+.49*smoothstep(.0002,.006,drop.x));
 float glint=pow(sat(dot(s,D1)),510.)*.48+pow(sat(dot(s,D2)),380.)*.31;
 // The soft strip is focused on the moving wave crests.
 float crestLight=panel(s,normalize(vec3(-.56,.78,-.39)),.78,.038,.037)
               +.55*panel(s,normalize(vec3(.12,.95,-.26)),.84,.026,.022);
 float pool=smoothstep(.003,.019,drop.x);
 light+=ice*crestLight*pool*3.8;
 vec3 c=mix(transmission,light,fr)+glint*ice;
 c+=ice*(.019*pool*max(0.,caustic-1.));
 float rim=1.-smoothstep(.00018,.00140,drop.y);
 c+=ice*rim*(.016+.18*max(0.,dot(slope,vec2(.6,.8))));
 c=mix(original*.74,c,smoothstep(.0,.00030,drop.y));
 color=vec4(c,coc(P));
}`);
function surfaceMesh(n){
 const a=new Float32Array((n+1)*(n+1)*2),idx=new Uint32Array(n*n*6);
 let k=0;
 for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
   const v=i*(n+1)+j;
   a[2*v]=(i/n-.5)*1.76;a[2*v+1]=(j/n-.5)*1.76;
   if(i&&j){
     idx[k++]=v-n-2;idx[k++]=v-n-1;idx[k++]=v;
     idx[k++]=v-n-2;idx[k++]=v;idx[k++]=v-1;
   }
 }
 const arr=vao(a,[2]);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);
 return ()=>{gl.bindVertexArray(arr);gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_INT,0)};
}
const drawPool=surfaceMesh(matchMedia('(pointer:coarse)').matches?396:708);
const filmLayer=target(matchMedia('(pointer:coarse)').matches?960:1536,matchMedia('(pointer:coarse)').matches?960:1536,false);
function parcel(list,p,age,contact){
 const r=p.r,dx=p.x-p.pathX,dz=p.z-p.pathZ,dist=hypot(dx,dz);
 const u=dist>.001?dx/dist:cos(p.phase),v=dist>.001?dz/dist:sin(p.phase);
 const reach=min(3.5*r,dist);
 const spread=.89+.27*contact+.21*(.5+.5*sin(1.32*p.phase));
 const width=r*(2.85+.47*rndFixed(p.phase))*spread;
 const length=width*(1.16+.26*sin(p.phase))+.81*reach;
 const bulk=4*r*r*r/(length*width);
 list.push(p.x-u*reach*.32,p.z-v*reach*.32,length,width,u,v,bulk*.91,p.phase,contact,age);
 if(reach>.36*r){
  list.push(p.x-u*reach*.92,p.z-v*reach*.92,reach*.83+1.4*r,width*.58,u,v,bulk*.34,p.phase+1.,.0,age);
 }
}
function rndFixed(a){return .5+.5*cos(13.3*a)}
