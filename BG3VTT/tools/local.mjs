import http from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.hdr':'application/octet-stream','.bin':'application/octet-stream','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary'}
const root=await fs.realpath('.')
const host='127.0.0.1:32109'
http.createServer(async(req,res)=>{
 try{
  if(req.headers.host!==host||req.method!=='GET')throw Error()
  const name=decodeURIComponent(new URL(req.url,'http://'+host).pathname.slice(1)); if(!name){res.writeHead(302,{Location:'/desktop/index.html'});res.end();return}
  const asset=/^public\/(?:ui|textures)\/[^/\\\x00-\x1f]+\.(?:png|webp|jpg)$/i.test(name)
  if((!asset&&!/^[\w./-]+$/.test(name))||name.split('/').some(x=>x.startsWith('.'))||name.includes('node_modules'))throw Error()
  const file=await fs.realpath(name),type=types[path.extname(file)]
  if(!file.startsWith(root+path.sep)||!type)throw Error()
  const data=await fs.readFile(file)
  res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','Cross-Origin-Resource-Policy':'same-origin'})
  res.end(data)
 }catch{res.writeHead(404);res.end()}
}).listen(32109,'127.0.0.1',()=>console.log('http://'+host+'/desktop/index.html'))
