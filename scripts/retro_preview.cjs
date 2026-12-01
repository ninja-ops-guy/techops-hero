// Local-only preview of this checkout, including video byte-range support.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.mp4':'video/mp4','.webm':'video/webm','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
http.createServer((req,res)=>{
 let file;
 try{file=path.resolve(root,'.'+(decodeURIComponent(new URL(req.url,'http://localhost').pathname)||'/'));if(file===root)file=path.join(root,'index.html');}catch{res.writeHead(400).end();return;}
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 fs.stat(file,(err,st)=>{
  if(err||!st.isFile()){res.writeHead(404).end();return;}
  const headers={'Content-Type':types[path.extname(file)]||'application/octet-stream','Accept-Ranges':'bytes','Cache-Control':'no-cache'};
  let start=0,end=st.size-1,status=200;
  if(req.headers.range){
   const match=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
   if(!match){res.writeHead(416,{'Content-Range':`bytes */${st.size}`}).end();return;}
   start=Number(match[1]);end=match[2]?Math.min(Number(match[2]),end):end;
   if(start>end||start>=st.size){res.writeHead(416,{'Content-Range':`bytes */${st.size}`}).end();return;}
   status=206;headers['Content-Range']=`bytes ${start}-${end}/${st.size}`;
  }
  headers['Content-Length']=Math.max(0,end-start+1);res.writeHead(status,headers);
  if(req.method==='HEAD'||!st.size){res.end();return;}
  fs.createReadStream(file,{start,end}).on('error',()=>res.destroy()).pipe(res);
 });
}).listen(4196,'127.0.0.1',()=>console.log('Retro game preview: http://127.0.0.1:4196/'));
