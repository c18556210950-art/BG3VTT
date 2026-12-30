export function createOnlineHost(panel,{prepare,join,leave,action}){
  const native=globalThis.chrome?.webview
  const players=new Set()
  panel.innerHTML=`
    <h3>浏览器联机</h3>
    <div class="host-row">
      <label>端口 <input data-port type="number" required inputmode="numeric" min="1024" max="65535" value="32104"></label>
      <button type="button" data-host>开启联机</button>
      <output data-online-status aria-live="polite">联机未开启</output>
    </div>
    <div data-invite hidden><label hidden><input disabled type="checkbox" data-cloud> 通过云服务器发布玩家入口</label>
      <label>访问地址 <select data-address></select></label>
      <div class="host-row">
        <input data-link type="text" readonly aria-label="玩家邀请链接">
        <button type="button" data-copy>复制链接</button>
      </div>
      <small>玩家用浏览器打开链接。请选择玩家能访问的局域网或组网地址。</small>
    </div>`
  const el=selector=>panel.querySelector(selector)
  const toggle=el('[data-host]'),port=el('[data-port]'),output=el('[data-online-status]')
  const invite=el('[data-invite]'),address=el('[data-address]'),link=el('[data-link]')
  let active,starting=false

  function setLink(){
    link.value=address.value==='cloud'?'https://example.invalid/#'+active.invite:'http://'+address.value+':'+active.port+'/#'+active.invite
  }

  function update(message){
    toggle.textContent=active?'关闭联机':'开启联机'
    toggle.disabled=starting||!native
    port.disabled=!!active||starting||!native
    invite.hidden=!active
    output.textContent=message||(active?'在线玩家 '+players.size+' 人':'联机未开启')
  }

  function reset(message){
    active=null;starting=false;cloud.checked=false
    for(const id of players)leave(id)
    players.clear()
    update(message)
  }

  native?.addEventListener('message',({data:msg})=>{
    if(msg.type==='cloud'&&active){
      if(msg.ok&&cloud.checked){address.add(new Option('云服务器 · HTTPS','cloud'));address.value='cloud';setLink();update()}
      else{cloud.checked=false;clearCloud();update('云端未连接，仍可使用本地地址')}
    }else if(msg.type==='ready'&&starting){
      active=msg;starting=false
      address.replaceChildren(...msg.addresses.map(({name,ip})=>new Option(name+' · '+ip,ip)))
      setLink();update()
    }else if(msg.type==='failed'){
      native.postMessage({type:'stop'})
      reset(msg.code==='EADDRINUSE'?'端口已被占用，请换一个端口。':'无法开启联机，请重试。')
    }else if(msg.type==='stopped'){
      if(active||starting)reset('联机已关闭。')
    }else if(active&&msg.type==='join'){
      players.add(msg.id);join(msg.id);update()
    }else if(active&&msg.type==='leave'){
      if(players.delete(msg.id))leave(msg.id)
      update()
    }else if(active&&msg.type==='action'&&players.has(msg.id))action(msg)
  })

  toggle.onclick=()=>{
    if(active){
      native.postMessage({type:'stop'})
      reset('联机已关闭。')
      return
    }
    if(!port.reportValidity()||!port.value)return update('请输入端口号。')
    try{
      prepare()
      starting=true;update('正在开启联机…')
      native.postMessage({type:'start',port:Number(port.value)})
    }catch(e){reset(e.message)}
  }
  const cloud=el('[data-cloud]')
  function clearCloud(){address.querySelector('[value=cloud]')?.remove();if(active)setLink()}
  cloud.onchange=()=>{
    clearCloud()
    native.postMessage({type:'cloud',enable:cloud.checked})
    update(cloud.checked?'云端连接中…':'')
  }
  address.onchange=setLink
  el('[data-copy]').onclick=async()=>{
    try{await navigator.clipboard.writeText(link.value);update('链接已复制。')}
    catch{link.focus();link.select();update('请按 Ctrl+C 复制链接。')}
  }

  update(native?'':'请使用桌面 EXE 开启联机。')
  return {
    get running(){return !!active},
    joinAll(){for(const id of players)join(id)},
    send(id,epoch,data){if(active&&players.has(id))native.postMessage({type:'packet',id,epoch,data})}
  }
}
