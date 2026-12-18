// Resonant part: frequencies and phase speeds computed from the WAV and
// finite-depth gravity/capillary dispersion. The score plays at normal speed.
const spectrum=__SPECTRUM__;
function driveAt(t){
 const n=clamp(t/D)*(spectrum.drive.length-1),i=Math.floor(n);
 const v=spectrum.drive[i],w=spectrum.drive[min(i+1,spectrum.drive.length-1)];
 return v.map((a,j)=>mix(a,w[j],n-i));
}
// A second, transient field scatters off the instantaneous banks of the film.
// Reconstruct the last 400 ms from a frozen outline for seekable playback.
// The operator is div(c² grad(eta)), with no wet-dry flux and contact losses.
const side=matchMedia('(pointer:coarse)').matches?224:320,steps=48;
const wavesA=target(side,side),wavesB=target(side,side),inputWaves=target(side,side);
const waveInit=program(tri,`in vec2 uv;out vec4 color;
uniform sampler2D filmMap;
uniform vec4 wk;
void main(){
 vec2 p=(uv-.5)*1.84;
 vec4 f=texture(filmMap,uv);
 float thick=.041*(1.-exp(-24.*max(0.,f.x/12.-.00046)));
 float H=max(channel(p),thick)*.145;
 float wet=smoothstep(.000025,.00040,H);
 // The dominant angular frequency sets the local phase velocity.
 float k=wk.x/.145;
 float c2=(9.81/k+.0728*k/998.)*tanh(k*H)/(.145*.145*6.4*6.4);
 float mobility=clamp(c2*wk.y,.0,.41)*wet;
 float b=length(p)-.324;
 float forcing=exp(-sq(b*91.))-.39*exp(-sq(b*35.));
 forcing+=.38*(4.*f.x-texture(filmMap,uv+vec2(.005,0)).x-texture(filmMap,uv-vec2(.005,0)).x-texture(filmMap,uv+vec2(0,.005)).x-texture(filmMap,uv-vec2(0,.005)).x);
 color=vec4(0.,0.,mobility,forcing);
}`);
const scatter=program(tri,`in vec2 uv;out vec4 color;
uniform sampler2D impulse;uniform vec4 pulse;
float flux(ivec2 p,vec4 x){
 vec4 y=texelFetch(scene,p,0);
 return (y.r-x.r)*min(x.b,y.b);
}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 vec4 x=texelFetch(scene,p,0);
 if(x.b<.00001){color=vec4(0.);return;}
 float lap=flux(p+ivec2(0,1),x)+flux(p-ivec2(0,1),x)+flux(p+ivec2(1,0),x)+flux(p-ivec2(1,0),x);
 vec2 s=texelFetch(impulse,p,0).xy;
 float lag=s.y/max(.000001,s.x)-pulse.x;
 float strike=clamp(s.x,0.,1.5)*exp(-sq(lag*75.));
 float damping=.974-.115*(1.-smoothstep(.001,.072,x.b));
 float velocity=(x.g+lap+pulse.y*x.a-.14*strike)*damping;
 color=vec4((x.r+velocity)*.996,velocity,x.ba);
}`);
const strike=program(`
layout(location=0) in vec2 xy;layout(location=1) in vec4 cr;layout(location=2) in vec4 data;
out vec2 offset;flat out vec2 strength;
void main(){
 offset=2.*xy-1.;strength=data.xy;
 gl_Position=vec4((cr.xy+offset*cr.z)/.92,0.,1.);
}`,`in vec2 offset;flat in vec2 strength;out vec4 color;
void main(){
 float p=strength.x*exp(-5.8*dot(offset,offset));
 color=vec4(p,p*strength.y,0,0);
}`);
function scatterWaves(t,use,full){
 const energy=driveAt(t),k=spectrum.modes.map(q=>q[0]),omega=spectrum.modes.map(q=>q[1]);
 let K=0,total=0;
 for(let j=0;j<4;j++){K+=k[j]*energy[j];total+=energy[j]}
 K=(K+81*.16)/(total+.16);
 if(hdr){
   inputWaves.bind();gl.clear(gl.COLOR_BUFFER_BIT);
   const hits=[];
   for(const a of impacts){
     let age=t-a[0];if(age<0||age>.4)continue;
     hits.push(a[1],a[2],max(.016,1.56*a[3]),0,a[4],age,0,0,0,0);
   }
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);use(strike);drawShadows(hits);gl.disable(gl.BLEND);
   filmLayer.sample(2);wavesA.bind();
   let u=use(waveInit);gl.uniform4f(u.wk,K,(side/1.84/120)**2,0,0);full();
   u=use(scatter);inputWaves.sample(5);gl.uniform1i(u.impulse,5);
   let curr=wavesA,dest=wavesB;
   for(let i=0;i<steps;i++){
     const age=(steps-1-i)/120,s=t-age,amp=driveAt(s);
     let drive=0;
     for(let j=0;j<4;j++)drive+=amp[j]*sin(omega[j]*s+j*.77);
     const f=.098*drive+.12*(excursion(s+.004)[0]+excursion(s-.004)[0]-2*excursion(s)[0])/(.004*.004*100);
     dest.bind();curr.sample();gl.uniform4f(u.pulse,age,f*smooth(i/10),0,0);full();
     let tmp=curr;curr=dest;dest=tmp;
   }
   curr.sample(4);
 }else{wavesA.bind();gl.clear(gl.COLOR_BUFFER_BIT);wavesA.sample(4)}
 return {k,amp:energy.map((a,j)=>a*sin(omega[j]*t+.77*j)),quad:energy.map((a,j)=>a*cos(omega[j]*t+.77*j))};
}
