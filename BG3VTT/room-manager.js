export function createRoomManager(root,{read,canManage,importRoom,switchRoom,focusBoard,desktop}){
  const trigger=document.createElement('button')
  trigger.id='bg3vtt-room-trigger'
  trigger.type='button'
  trigger.textContent='房间管理'
  trigger.title='F10 房间管理'
  trigger.setAttribute('aria-haspopup','dialog')
  const dialog=document.createElement('dialog')
  dialog.id='bg3vtt-rooms'
  dialog.setAttribute('aria-labelledby','bg3vtt-rooms-title')
  dialog.innerHTML=`
    <header>
      <h2 id="bg3vtt-rooms-title">房间管理</h2>
      <button type="button" data-close autofocus>关闭</button>
    </header>
    <ul aria-label="房间列表"></ul>
    <footer>
      <button type="button" data-import>导入房间 JSON</button>
      <input data-scene type="file" accept=".json,application/json" hidden>
      <small>Scene v1 · 切换时保存本房间进度，并带全员进入所选房间。</small>
    </footer>
    ${desktop?`<div class="desktop-backups">
      <button type="button" data-export>导出备份</button>
      <button type="button" data-restore>恢复备份</button>
      <input data-backup type="file" accept=".json,application/json" hidden>
    </div>`:''}
    ${desktop?.online?'<section class="desktop-online" aria-label="浏览器联机"></section>':''}
    <p role="status" hidden></p>`
  root.append(trigger,dialog)
  const list=dialog.querySelector('ul'), file=dialog.querySelector('[data-scene]')
  const upload=dialog.querySelector('[data-import]'), feedback=dialog.querySelector('[role=status]')
  const closeButton=dialog.querySelector('[data-close]')
  const report=message=>{
    feedback.textContent=message
    feedback.hidden=!message
  }
  function refresh(){
    if(!dialog.open)return
    list.replaceChildren()
    const allowed=canManage()
    upload.disabled=!allowed
    closeButton.hidden=desktop&&!desktop.canClose()
    if(!allowed)report('等待在线主 GM。')
    try{
      const {rooms,active}=read()
      for(const entry of rooms){
        const row=document.createElement('li')
        const title=document.createElement('strong')
        const detail=document.createElement('small')
        const label=document.createElement('div')
        title.textContent=entry.title
        detail.textContent=['training','relics','wave-echo','gracklstugh','whorlstone'].includes(entry.id)?'内置房间':'已导入房间'
        label.append(title,detail)
        row.append(label)
        if(entry.id===active){
          const current=document.createElement('span')
          current.textContent='当前房间'
          row.setAttribute('aria-current','true')
          row.append(current)
        }
        if(desktop||entry.id!==active){
          const enter=document.createElement('button')
          enter.type='button'
          const action=desktop?'进入':'切换'
          enter.textContent=action
          enter.disabled=!allowed
          enter.setAttribute('aria-label',action+'到 '+entry.title)
          enter.onclick=()=>{
            try{switchRoom(entry.id);dialog.close()}
            catch(e){report(e.message)}
          }
          row.append(enter)
        }
        list.append(row)
      }
    }catch(e){report('房间列表读取失败：'+e.message)}
  }
  function show(){
    if(dialog.open)return
    report('')
    dialog.showModal()
    refresh()
  }
  trigger.onclick=show
  closeButton.onclick=()=>dialog.close()
  dialog.addEventListener('close',()=>{if(!dialog.open)focusBoard()})
  upload.onclick=()=>file.click()
  async function useFile(input,action,success){
    const source=input.files[0]
    input.value=''
    if(!source)return
    try{
      if(await action(JSON.parse(await source.text()),source.name)===false)return
      refresh()
      report(success)
    }catch(e){report('导入失败：'+e.message)}
  }
  file.onchange=()=>useFile(file,importRoom,'房间已加入列表。')
  if(desktop){
    const backup=dialog.querySelector('[data-backup]')
    dialog.querySelector('footer small').textContent='Scene v1 · 每个房间独立保存战局。'
    dialog.querySelector('[data-export]').onclick=()=>{
      try{desktop.exportBackup()}catch(e){report(e.message)}
    }
    dialog.querySelector('[data-restore]').onclick=()=>backup.click()
    backup.onchange=()=>useFile(backup,desktop.restoreBackup,'备份已恢复。')
    dialog.addEventListener('cancel',event=>{if(!desktop.canClose())event.preventDefault()})
  }
  return {show,refresh,report,close:()=>dialog.close(),onlinePanel:dialog.querySelector('.desktop-online'),get open(){return dialog.open}}
}
