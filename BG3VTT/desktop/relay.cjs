const {createServer}=require('node:http')
const {createReadStream}=require('node:fs')
const {stat}=require('node:fs/promises')
const {randomBytes}=require('node:crypto')
const {networkInterfaces}=require('node:os')
const {createInterface}=require('node:readline')
const path=require('node:path')

const root=path.resolve(__dirname,'..')
const port=Number(process.argv[2])
const secret=()=>randomBytes(24).toString('base64url')
const invite=secret(),sessions=new Map(),peers=new Map()
const tell=msg=>process.stdout.write(JSON.stringify(msg)+'\n')
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp',
  '.svg':'image/svg+xml','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.hdr':'application/octet-stream','.bin':'application/octet-stream',
  '.woff2':'font/woff2','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav'}
const staticDirs={player:'desktop/player',public:'public',three:'three'}

function reply(res,code,data){
  res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'})
  res.end(JSON.stringify(data))
}

async function body(req){
  if(!req.headers['content-type']?.startsWith('application/json'))return null
  if(Number(req.headers['content-length'])>4096)return null
  const chunks=[]
  let size=0
  for await(const chunk of req){
    size+=chunk.length
    if(size>4096)return null
    chunks.push(chunk)
  }
  try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{return null}
}

function stream(session,res){
  const old=session.res
  session.res=res
  old?.end('event: replaced\ndata: {}\n\n')
  res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-cache, no-transform','X-Accel-Buffering':'no'})
  res.write(': connected\n\n')
  res.on('close',()=>{
    if(session.res!==res)return
    session.res=null
    session.seen=Date.now()
    tell({type:'leave',id:session.id})
  })
  tell({type:'join',id:session.id})
}

async function staticFile(req,res,pathname){
  if(pathname==='/')pathname='/player/index.html'
  const [,scope,...parts]=decodeURIComponent(pathname).split('/')
  if(!Object.hasOwn(staticDirs,scope)||parts.some(part=>!part||part==='.'||part==='..'||/[:\\]/.test(part)))return reply(res,404,{})
  const base=path.join(root,staticDirs[scope]),file=path.resolve(base,...parts)
  const type=mime[path.extname(file).toLowerCase()]
  if(!file.startsWith(base+path.sep)||!type)return reply(res,404,{})
  const info=await stat(file).catch(()=>null)
  if(!info?.isFile())return reply(res,404,{})
  res.writeHead(200,{'Content-Type':type,'Content-Length':info.size,'Cache-Control':'no-cache'})
  if(req.method==='HEAD')return res.end()
  const source=createReadStream(file)
  source.on('error',()=>res.destroy())
  res.on('close',()=>source.destroy())
  source.pipe(res)
}

const server=createServer({requestTimeout:10000,headersTimeout:8000},async(req,res)=>{
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('X-Frame-Options','SAMEORIGIN')
  try{
    const url=new URL(req.url,'http://localhost'),pathname=url.pathname
    if(pathname==='/api/ready'){res.setHeader('Cache-Control','no-store');return res.end(proof)}
    if(req.method==='POST'&&pathname==='/api/join'){
      const data=await body(req)
      if(data?.invite!==invite)return reply(res,403,{error:'邀请链接已失效，请向 GM 索取新链接。'})
      if(sessions.has(data.ticket))return reply(res,200,{ticket:data.ticket})
      if(sessions.size>=64)return reply(res,429,{error:'当前加入人数已达上限。'})
      const ticket=secret(),id='player-'+secret()
      const session={id,ticket,res:null,seen:Date.now(),windowStart:0,actions:0}
      sessions.set(ticket,session);peers.set(id,session)
      return reply(res,200,{ticket})
    }
    if(req.method==='GET'&&pathname==='/api/events'){
      const session=sessions.get(url.searchParams.get('ticket'))
      if(!session)return reply(res,401,{})
      return stream(session,res)
    }
    if(req.method==='POST'&&pathname==='/api/action'){
      const session=sessions.get(req.headers.authorization?.replace(/^Bearer /,''))
      if(!session?.res)return reply(res,401,{})
      const now=Date.now()
      if(now-session.windowStart>=1000){session.windowStart=now;session.actions=0}
      if(++session.actions>20)return reply(res,429,{})
      const msg=await body(req)
      if(typeof msg?.epoch!=='string'||typeof msg.data?.op!=='string')return reply(res,400,{})
      tell({type:'action',id:session.id,epoch:msg.epoch,data:msg.data})
      return reply(res,200,{})
    }
    if(['GET','HEAD'].includes(req.method))return await staticFile(req,res,pathname)
    reply(res,404,{})
  }catch{
    if(!res.headersSent)reply(res,400,{})
    else res.destroy()
  }
})

const heartbeat=setInterval(()=>{
  for(const session of sessions.values()){
    if(session.res)session.res.write(': keepalive\n\n')
    else if(Date.now()-session.seen>900000){sessions.delete(session.ticket);peers.delete(session.id)}
  }
},12000)

function cloud(){tell({type:'cloud',ok:false})}
const proof=secret()
const commands=createInterface({input:process.stdin})
commands.on('line',line=>{
  let msg
  try{msg=JSON.parse(line)}catch{return}
  if(msg?.type==='cloud')return cloud(msg.enable===true)
  if(msg?.type!=='packet')return
  const res=peers.get(msg.id)?.res
  if(!res)return
  if(res.writableLength>8*1024*1024)return res.destroy()
  res.write('data: '+JSON.stringify({epoch:msg.epoch,data:msg.data})+'\n\n')
})
commands.on('close',()=>{
  cloud(false)
  clearInterval(heartbeat)
  for(const session of sessions.values())session.res?.end('event: closed\ndata: {}\n\n')
  server.close(()=>process.exit(0))
})

server.once('error',e=>tell({type:'failed',code:e.code}))
server.listen(port,'0.0.0.0',()=>{
  const rank=name=>/^(以太网|无线|Ethernet|Wi-Fi|WLAN)/i.test(name)?0:/vmware|virtualbox|vethernet|hyper-v|wsl|^meta$/i.test(name)?2:1
  const addresses=Object.entries(networkInterfaces()).flatMap(([name,nets])=>nets
    .filter(net=>net.family==='IPv4'&&!net.internal&&!net.address.startsWith('169.254.'))
    .map(net=>({name,ip:net.address})))
  addresses.sort((a,b)=>rank(a.name)-rank(b.name))
  addresses.push({name:'本机测试',ip:'127.0.0.1'})
  tell({type:'ready',port:server.address().port,invite,addresses})
})
