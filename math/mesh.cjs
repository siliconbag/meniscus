const fs=require('fs'),path=require('path'),dir=process.argv[2]||'../v5';
const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
let scene=read('scene.js'),geom=read('ligaments.js');
let code=scene.slice(0,scene.indexOf('__MOTION__')).replace('__BEATS__',read('events.json'))+read('motion.js')+
  scene.slice(scene.indexOf('function splashTime('),scene.indexOf('function render(t,'))+
  read('water.js')+geom.slice(geom.indexOf('let verts=')).replace('const stride=6*(m+1);','meshes.push([start,n,m,closed]);const stride=6*(m+1);')+
  scene.slice(scene.indexOf('function mode('),scene.indexOf('const glowP=')).replace('parcel(wetList,p,after,contact);','').replace('   bead(x,y,z,r,1/sqrt(bulge)','   indicesById[p.id]=[x,y,z,r,1/sqrt(bulge),bulge,tilt*p.vx,tilt*p.vz,max(-.235,odd)*lift,shear];bead(x,y,z,r,1/sqrt(bulge)');
new Function('fs',code+`
let meshes=[],indicesById={};
for(const i of [50,156,302,458,605,749,883]){
 meshes=[];indicesById={};
 const t=splashTime((i+.35)/60),m=excursion(t)[0],cam=shot(t);
 particles(t,m);
 const shapes=[];
 for(const [start,n,cols,closed] of meshes){
  const rows=[];
  for(let j=0;j<=n;j++){
    let row=[];
    for(let a=0;a<=cols;a++){
      const k=start+6*(j*(cols+1)+a);
      row.push(Array.from(verts.slice(k,k+3)));
    }
    rows.push(row);
  }
  shapes.push(rows);
 }
 fs.writeFileSync('mesh'+i+'.json',JSON.stringify({shapes,indicesById},(k,v)=>typeof v==='number'?Math.round(v*1000000)/1000000:v));
 console.log(i,shapes.length,Object.keys(indicesById).length,cam.lens[0]);
}
`)(fs);
