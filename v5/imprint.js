// Hand-drawn Cyrillic lettering for the mounting ring. Paths are in a
// 100-unit x-height. No OS font, SVG asset or network request is needed.
function makeStamp(){
 const C=document.createElement('canvas');C.width=3072;C.height=384;
 const c=C.getContext('2d',{willReadFrequently:true});
 const glyphs={
 'с':[91,'M80 31Q77 10 48 10H40Q11 10 11 42V58Q11 90 40 90H48Q76 90 80 68'],
 'и':[97,'M11 0V86Q11 90 15 90H20L79 11Q86 6 86 14V100'],
 'л':[99,'M0 90H6Q20 90 23 71L34 10H87V100'],
 'к':[96,'M11 0V100M12 51H42Q53 51 61 39L84 5M43 51Q56 51 64 65L85 96'],
 'о':[96,'M42 10H54Q85 10 85 42V58Q85 90 54 90H42Q11 90 11 58V42Q11 10 42 10Z'],
 'н':[96,'M11 0V100M85 0V100M12 50H85'],
 'в':[94,'M11 10H58Q80 10 80 29Q80 49 59 49H11H60Q83 49 83 69Q83 90 60 90H11Z'],
 'ы':[125,'M11 0V90H50Q75 90 75 65Q75 42 50 42H11M114 0V100'],
 'й':[97,'M11 0V86Q11 90 15 90H20L79 11Q86 6 86 14V100M30 -35Q30 -20 48 -20Q66 -20 66 -35'],
 'м':[118,'M11 100V11H17L58 72H60L101 11H107V100'],
 'е':[92,'M11 50H81V42Q81 10 51 10H41Q11 10 11 42V58Q11 90 41 90H52Q76 90 81 73'],
 'ш':[129,'M11 0V90H118V0M64.5 0V90'],
 ' ':[43,'']};
 const text='силиконовый мешок';
 let width=0;
 for(let ch of text)width+=glyphs[ch][0]+19;
 c.fillStyle='#000';c.fillRect(0,0,C.width,C.height);
 c.save();c.translate(61,109);c.scale(2950/width,1.89);c.transform(1,0,-.165,1,17,0);
 c.strokeStyle='#fff';c.lineWidth=21.8;c.lineJoin='round';c.lineCap='butt';
 for(let ch of text){const [w,d]=glyphs[ch];if(d)c.stroke(new Path2D(d));c.translate(w+19,0)}
 c.restore();
 const pixels=c.getImageData(0,0,C.width,C.height),buf=pixels.data;
 // A softened signed rim, a separate pigment pass, and random pinholes.
 const W=C.width,H=C.height,alpha=new Float32Array(W*H),value=new Float32Array(W*H);
 for(let i=0;i<alpha.length;i++)alpha[i]=value[i]=buf[4*i]/255;
 const tmp=new Float32Array(W*H);
 for(let pass=0;pass<3;pass++){
  for(let y=0;y<H;y++){
   let sum=0;
   for(let x=0;x<W;x++){if(x+3<W)sum+=value[x+3+y*W];if(x>=4)sum-=value[x-4+y*W];tmp[x+y*W]=sum/7}
  }
  for(let x=0;x<W;x++){
   let sum=0;
   for(let y=0;y<H;y++){if(y+3<H)sum+=tmp[x+(y+3)*W];if(y>=4)sum-=tmp[x+(y-4)*W];value[x+y*W]=sum/7}
  }
 }
 let state=741;
 function random(){state=(state*16807)%2147483647;return state/2147483647}
 const paint=new Float32Array(W*H).fill(1);
 for(let i=0;i<5200;i++){
   let x=8+Math.floor(random()*(W-16)),y=40+Math.floor(random()*(H-80));
   let radius=.57+4.79*pow(random(),6),depth=.38+.62*random();
   for(let j=-6;j<=6;j++)for(let k=-6;k<=6;k++){
     const d=hypot(j*(.74+.61*random()),k*(.85+.44*random()));
     if(d<radius)paint[x+j+(y+k)*W]*=1-depth;
   }
 }
 for(let i=0;i<alpha.length;i++){
   const coat=smooth((value[i]-.51)/.36);
   buf[4*i]=255*value[i];buf[4*i+1]=255*alpha[i]*coat*paint[i];buf[4*i+2]=255*random();buf[4*i+3]=255;
 }
 for(let y=0;y<H;y++)for(let x=W-20;x<W;x++){buf[(y*W+x)*4]=0;buf[(y*W+x)*4+1]=0}
 const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,buf);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 for(let k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
 gl.generateMipmap(gl.TEXTURE_2D);
 const ext=gl.getExtension('EXT_texture_filter_anisotropic');
 if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
 gl.activeTexture(gl.TEXTURE0);return tex;
}
const stampTexture=makeStamp();
