/* Offline renderer. Usage: node macro.cjs [pixelWidth]
   Install Playwright and put ffmpeg on PATH. Chrome reads a local file only. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),{spawn}=require('child_process'),path=require('path');
const width=+(process.argv[2]||2560),fps=60,count=180;
const dest=path.resolve(__dirname,'Meniscus-v5-macro.mp4');
const start=Date.now();
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling',...process.platform==='darwin'?['--use-angle=metal']:[]]});
 const ff=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-map','0:v','-vf','scale=1920:1080:flags=lanczos:in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-crf','15','-preset','fast','-threads','6','-g',String(fps*2),'-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-an','-movflags','+faststart','-shortest',dest],{stdio:['pipe','ignore','inherit']});
 const closed=new Promise((resolve)=>ff.on('close',resolve));
 let frames=0;
 const server=http.createServer((req,res)=>{
   if(req.method==='GET' &&req.url==='/'){res.setHeader('Content-Type','text/html');res.end(fs.readFileSync(__dirname+'/preview.html'));return}
   if(req.method!=='POST'||req.url!='/frame/'+frames||req.headers.origin!==url){res.writeHead(404);res.end();return}
   let parts=[];req.on('data',c=>parts.push(c));req.on('end',()=>{
    frames++;if(frames%30===0)console.log(frames,count,((Date.now()-start)/1000).toFixed(2));
    const data=Buffer.concat(parts);if(data[0]!==255)throw Error('Not JPEG');
    if(ff.stdin.write(data))res.end();else ff.stdin.once('drain',()=>res.end());
   });
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let url='http://127.0.0.1:'+server.address().port;
 try{
 let p=await browser.newPage();p.on('pageerror',e=>console.log(e.message));p.on('console',m=>console.log(m.text().slice(0,300)));
 await p.goto(url);
 await p.evaluate(async([count,width,fps])=>{
    // One video frame per simulation step, without the musical speed ramp.
    window.splashTime=t=>t;
    // The insert tracks the arc of the front fan instead of cutting at its apex.
    window.shot=function(t){
      const u=t-7.2,k=smooth((u-.053)/.31)*(1-smooth((u-.385)/.30));
      const az=1.15+u*.34,el=.46-.145*k,d=2.17;
      const fw=[-sin(az)*cos(el),-sin(el),-cos(az)*cos(el)];
      const right=[cos(az),0,-sin(az)],up=[-sin(az)*sin(el),cos(el),-cos(az)*sin(el)];
      const target=[.368+.12*k,.008+.282*k,.102+.056*k];
      return {eye:target.map((v,i)=>v-fw[i]*d),fw,right,up,lens:[d/(.335+.108*k),d-.012,7,t]};
    };
    let prev=Promise.resolve();
    for(let i=0;i<count;i++){
      render((1724+i)/240,width);
      if(gl.isContextLost())throw Error('context lost');
      let file=await new Promise(res=>canvas.toBlob(res,'image/jpeg',.987));
      await prev;prev=fetch('/frame/'+i,{method:'POST',body:file}).then(r=>{if(!r.ok)throw Error('frame '+i)});
    }
    await prev;
 },[count,width,fps]);
 } finally {ff.stdin.end();server.close();await browser.close();console.log('ffmpeg exit',await closed,'frames',frames)}
})();
