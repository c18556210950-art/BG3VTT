const modal=document.querySelector('#story')
let current
export function closeStory(){current=null;modal.hidden=true}
export function showStory(id,state,actor,button){
  current=id
  const quest=state.quest
  let title,text,options=[]
  const option=(label,value)=>options.push(button('interact',label,value))
  if(id==='short'||id==='long'){
    const short=id==='short'
    title=short?'短休':'长休'
    text=short?'受伤角色自动消耗可用生命骰，法师在缺少法术位时自动使用可用的奥术回想。':'恢复全队生命、生命骰、法术位、圣疗池和奥术回想。'
    options.push(button('rest','确认'+title,id,'','',!!state.turn))
  }else{
    const o=quest?.objects.find(x=>x.id===id)
    if(!o)return closeStory()
    title=o.name
    const near=Math.hypot(o.x-actor.x,o.z-actor.z,(actor.altitude||0)/5)<=2
    if(!near)return closeStory()
    else if(id==='wagon'){
      text=quest.driver?'驾驶者 · '+state.units.find(u=>u.id===quest.driver)?.name:'未驾驶'
      option(quest.driver===actor.id?'放开缰绳':'握住缰绳','drive')
    }else if(id.startsWith('horse')){
      text='黑羽箭伤　·　死亡约一天　·　鞍囊已空'
    }else if(o.action==='door'){
      text=o.open?'门已打开。':o.dc&&!o.unlocked?'需要通过检定 · DC '+o.dc:'门已关闭。'
      if(o.pickDC&&!o.unlocked){
        text=o.text
        option('盗贼工具 DC '+o.pickDC,'pick')
      }
      option(o.open?'关门':o.pickDC&&!o.unlocked?'破门 DC '+o.dc:'开门','door')
    }else if(o.action==='rest'){
      text='可以在这里休息。'
      options.push(button('camp','短休','short'),button('camp','长休','long'))
    }else if(o.item){
      text='数量 × '+(o.count||1)
      option('拾取','take')
    }else{
      text=o.text||''
      if(o.pickDC&&!o.unlocked)option('盗贼工具 DC '+o.pickDC,'pick')
      const label={freeWorkers:'解开长链',relicChest:'强开宝箱',inspect:'查看',talk:'交涉',rescue:'解除束缚',hazard:'穿过真菌',trap:'撬下宝石',torch:'点燃火把'}[o.action]
      if(label&&o.action!=='inspect')option(label,o.action)
    }
  }
  modal.hidden=false
  modal.querySelector('article').innerHTML=button('dismiss','×','','','close')+'<small>✦　'+(quest?.title||document.title)+'　✦</small><h2>'+title+'</h2><p>'+text+'</p>'+options.join('')+button('dismiss','返回')
}
export const inspecting=()=>current