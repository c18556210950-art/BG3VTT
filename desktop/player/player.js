const board=document.querySelector('#board'),status=document.querySelector('#status')
const invite=location.hash.slice(1),key='bg3vtt-player:'+invite
let ticket,stream,frame,client,epoch,pending=[],connected=false,actions=Promise.resolve()

function say(text){status.textContent=text;status.hidden=!text}

function deliver(data){client.onmessage?.({data:JSON.stringify(data)})}

function packet({epoch:roomEpoch,data}){
  if(roomEpoch!==epoch){
    if(!data.board)return
    epoch=roomEpoch;client=null;pending=[]
    say('正在进入 '+(data.board.title||'房间')+'…')
    frame=document.createElement('iframe')
    frame.title=data.board.title||'BG3VTT'
    frame.src='./public/index.html'
    board.replaceChildren(frame)
  }
  if(client){
    if(data.board){delete data.board;say('')}
    deliver(data)
    return
  }
  if(pending.length>=80)pending.splice(1,1)
  pending.push(data)
}

globalThis.bg3vttDesktop={
  connect(win){
    if(win!==frame?.contentWindow)throw Error('无效的玩家连接')
    const connection={readyState:1,send(raw){
      if(client!==connection||!connected)return
      const message=JSON.stringify({epoch,data:JSON.parse(raw)})
      actions=actions.then(async()=>{
        if(client!==connection||!connected)return
        await fetch('./api/action',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+ticket},body:message})
      }).catch(()=>{})
    }}
    client=connection
    queueMicrotask(()=>{
      if(client!==connection)return
      for(const data of pending)deliver(data)
      pending=[]
      if(connected){say('');frame.focus()}
    })
    return connection
  }
}

async function connect(){
  if(!invite)return say('请使用 GM 发给你的邀请链接。')
  try{
    const previous=sessionStorage.getItem(key)
    const reply=await fetch('./api/join',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({invite,ticket:previous})})
    const data=await reply.json()
    if(!reply.ok)return say(data.error||'无法加入房间。')
    ticket=data.ticket
    sessionStorage.setItem(key,ticket)
    stream=new EventSource('./api/events?ticket='+encodeURIComponent(ticket))
    stream.onopen=()=>{connected=true;say('正在同步房间…')}
    stream.onmessage=event=>packet(JSON.parse(event.data))
    stream.addEventListener('replaced',()=>{
      connected=false;stream.close()
      say('此玩家连接已在另一个标签页打开。刷新可切回当前标签页。')
    })
    stream.addEventListener('closed',()=>{
      connected=false;stream.close()
      say('GM 已结束联机。请向 GM 索取新的邀请链接。')
    })
    stream.onerror=()=>{
      connected=false
      if(stream.readyState===EventSource.CLOSED){
        say('连接已结束。请刷新页面，或向 GM 索取新链接。')
      }else say('连接已中断，正在重连…')
    }
  }catch{say('无法连接 GM。请检查网络后刷新页面。')}
}

connect()
