// The simulated clock is slow motion. Length is measured in diaphragm radii.
// A smooth compression, a fast positive stroke and an underdamped return.
function excursion(t){
 let m=0,l=0;
 for(let i=0;i<beats.length;i++){
   const u=t-beats[i][0],v=beats[i][1];
   if(u<-.092||u>1.55)continue;
   if(u<0)m-=.087*v*smooth(1+u/.092);
   else {
     l+=v*exp(-6.3*u);
     if(u<.094)m+=v*(.0165-.1035*cos(PI*u/.094));
     else{
       const a=u-.094;
       m+=v*.120*exp(-5.85*a)*(cos(27.2*a)+.21507*sin(27.2*a));
     }
   }
 }
 return [m,l];
}
function surface(x,z,m){
 let r=sqrt(x*x+z*z);
 if(r<.324)return m+.011-.166*pow(r/.324,2.15);
 if(r<.875)return m-.155+.335*(r-.324);
 if(r<1.061){let f=(r-.875)/.186;return .029585+.085*sin(PI*f)**.74+.016*f+m*(1-smooth(f))}
 return .057;
}
function slope(r){
 if(r<.324)return -1.10154*pow(r/.324,1.15);
 if(r<.875)return .335;
 if(r<1.061)return 1.15*cos(PI*(r-.875)/.186);
 return 0;
}
function flex(r){return 1-smooth((r-.875)/.186)}

// Same residual free surface as channel() in the optical shader.
// Small ripples are below the resolution of the parcel contact model.
function freeSurface(x,z,m){
 const r=hypot(x,z),ground=surface(x,z,m);
 if(r<.24||r>.52)return ground;
 const a=Math.atan2(z,x);
 const level=.048+.0075*sin(5*a)+.0043*cos(9*a+.19)+.0016*sin(22*a);
 return max(ground,m-.155+level);
}
