import {buildRoom,importScene,readRoomCatalog,withRoomSave} from '../room-catalog.js'
import {createRoomManager} from '../room-manager.js'
import {createOnlineHost} from './online.js'

const root=document.querySelector('#bg3vtt-root')
const status=document.querySelector('#bg3vtt-status')
const note=document.querySelector('#bg3vtt-note')
const slot='bg3vtt-desktop-rooms',host='desktop-gm'
let catalog,loadError,frame,room,client,epoch,noteTimer

try{catalog=readRoomCatalog(JSON.parse(localStorage.getItem(slot)))}
catch(e){loadError=e}

function commit(data){
  try{localStorage.setItem(slot,JSON.stringify(data))}
  catch(e){throw Error('本机存档写入失败，请检查磁盘空间。',{cause:e})}
  catalog=data
  loadError=null
}

function checkpoint(){return room?withRoomSave(catalog,room.save()):catalog}

function say(text){
  note.textContent=text
  note.hidden=false
  clearTimeout(noteTimer)
  noteTimer=setTimeout(()=>note.hidden=true,6500)
}

function switchRoom(target,source=checkpoint()){
  const entry=source.rooms.find(entry=>entry.id===target)
  const next=buildRoom(entry,{
    send(id,data){
      if(room!==next)return
      if(id===host)client?.onmessage?.({data:JSON.stringify(data)})
      else online.send(id,epoch,data)
    },
    persist(saved){
      if(room!==next)return
      try{commit(withRoomSave(catalog,saved))}catch(e){say(e.message)}
    }
  })
  try{commit({...source,active:target})}
  catch(e){next.close();throw e}
  clearBoard()
  room=next
  epoch=crypto.randomUUID()
  status.hidden=false
  status.textContent='正在打开 '+entry.title+'…'
  frame=document.createElement('iframe')
  frame.title=entry.title
  frame.src='../public/index.html'
  root.prepend(frame)
  online.joinAll()
}

function clearBoard(){
  room?.close()
  frame?.remove()
  room=frame=client=null
  status.hidden=true
}

function keys(win){
  win.addEventListener('keydown',event=>{
    if(event.code!=='F10')return
    event.preventDefault()
    if(event.repeat)return
    if(manager.open&&client)manager.close()
    else manager.show()
  },true)
}

// A failed child module must not leave the host stuck behind the loading overlay.
let checkIndex=-1
globalThis.bg3vttDesktop={
  check(index){
    if(!globalThis.bg3vttIsolatedCheck)return false
    if(checkIndex!==index){
      switchRoom(catalog.rooms[index].id)
      checkIndex=index
      return false
    }
    const doc=frame?.contentDocument
    return !!(status.hidden&&doc?.querySelector('footer button')&&doc?.querySelector('#lobby')?.hidden&&doc.querySelector('canvas'))
  },
  failed(win,reason){
    if(win!==frame?.contentWindow)return
    frame.remove()
    frame=client=null
    status.hidden=true
    manager.show()
    manager.report('房间加载失败，可重新进入。'+String(reason).slice(0,180))
  },
  connect(win){
    if(!room||win!==frame?.contentWindow)throw Error('无效的战术桌连接')
    keys(win)
    const connection={readyState:1,send(raw){
      if(client===connection)room.receive(host,JSON.parse(raw))
    }}
    client=connection
    queueMicrotask(()=>{
      if(client!==connection)return
      try{
        if(!connection.onmessage)throw Error('战术桌未完成初始化')
        room.join(host,true)
        status.hidden=true
        if(!manager.open)frame.focus()
      }catch(error){
        console.error(error)
        globalThis.bg3vttDesktop.failed(win,error.message)
      }
    })
    return connection
  }
}

function exportBackup(){
  if(!catalog)throw Error('当前存档无法读取。')
  const url=URL.createObjectURL(new Blob([JSON.stringify(checkpoint())],{type:'application/json'}))
  const link=document.createElement('a')
  link.href=url
  link.download='BG3VTT-rooms-'+new Date().toISOString().slice(0,10)+'.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),3000)
}

function restoreBackup(data){
  if(data?.version!==2&&!((data?.version===1)&&Array.isArray(data.state?.units)))throw Error('请选择 BG3VTT 的 JSON 备份。')
  const restored=readRoomCatalog(data)
  const ids=new Set()
  for(const entry of restored.rooms){
    if(typeof entry?.id!=='string'||!entry.id||ids.has(entry.id)||typeof entry.title!=='string'||
       (!entry.scene&&!['training','relics','wave-echo','gracklstugh','whorlstone'].includes(entry.id)))throw Error('备份中的房间记录无效。')
    buildRoom(entry).close()
    ids.add(entry.id)
  }
  if(!ids.has(restored.active))throw Error('备份中的当前房间无效。')
  if(localStorage.getItem(slot)&&!window.confirm('恢复备份将替换这个桌面版的房间列表与进度。继续吗？'))return false
  if(online.running)switchRoom(restored.active,restored)
  else{commit(restored);clearBoard()}
}

const manager=createRoomManager(root,{
  read(){if(loadError)throw loadError;return catalog},
  canManage:()=>!!catalog,
  importRoom(scene,filename){
    const entry=importScene(scene,filename,crypto.randomUUID())
    const data=checkpoint()
    commit({...data,rooms:[...data.rooms,entry]})
  },
  switchRoom(target){if(room&&client&&catalog.active===target)return;switchRoom(target)},
  focusBoard:()=>frame?.focus(),
  desktop:{canClose:()=>!!client,exportBackup,restoreBackup,online:true}
})
const online=createOnlineHost(manager.onlinePanel,{
  prepare(){
    if(!catalog)throw Error('当前存档无法读取。')
    if(!room)switchRoom(catalog.active)
    manager.refresh()
  },
  join:id=>room?.join(id,false),
  leave:id=>room?.leave(id),
  action:msg=>{if(msg.epoch===epoch)room?.receive(msg.id,msg.data)}
})

status.hidden=true
keys(window)
manager.show()
