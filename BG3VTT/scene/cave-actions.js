import {mod,checkBonus,saveBonus} from '../public/game.js'
import {footprint} from '../public/tactics.js'
import {interact} from '../road.js'

export function updateDoors(quest,props){
  const gates=new Map(quest.objects.filter(o=>o.action==='door').map(o=>[o.id,o.open]))
  for(const p of props)if(p.gate){
    const closed=!gates.get(p.gate)
    p.collision={move:closed,sight:closed}
    p.cover=closed?9:0
  }
}

export function useCaveObject({state,actor,obj,choice,log,dice,hp,props,syncGates}){
  const {units}=state
  if(obj.taken)return '此处已没有该物品'
  if(Math.hypot(actor.x-obj.x,actor.z-obj.z,(actor.altitude||0)/5)>2)return '请先靠近到 10 尺内'
  if(obj.guard&&units.some(u=>u.id===obj.guard&&u.hp&&!u.gone))return '守卫仍在此处'
  if(choice==='pick'&&obj.pickDC&&!obj.unlocked){
    if(!actor.bag.tools)return '需要盗贼工具'
    const total=dice(20)+mod(actor,1)+(actor.training?.includes('盗贼工具')?actor.pb:0)
    log(actor.name+' · 盗贼工具 '+total+' / DC '+obj.pickDC)
    if(total<obj.pickDC)return
    obj.unlocked=true
    choice=obj.action
  }
  if(choice!==(obj.item?'take':obj.action))return '当前无法进行该操作'
  if(choice==='door'&&obj.open){
    const gate=props.filter(p=>p.gate===obj.id)
    if(units.some(u=>u.hp&&!u.gone&&footprint(u).some(c=>gate.some(p=>p.x===c.x&&p.z===c.z))))return '门口有人'
    obj.open=false
    syncGates()
    return log(actor.name+' 关闭了'+obj.name)
  }
  const keyHolder=obj.unlock&&units.some(u=>u.hero&&u.bag.caveKey)
  if(obj.dc&&!obj.unlocked&&!keyHolder){
    if(obj.tool&&!actor.bag[obj.tool])return '需要盗贼工具'
    const stat=obj.stat??0,bonus=obj.check?checkBonus(actor,stat,obj.check):mod(actor,stat)
    const total=dice(20)+bonus
    log(actor.name+' · '+obj.name+' · '+total+' / DC '+obj.dc)
    if(total<obj.dc)return
  }
  if(choice==='door'){obj.open=obj.unlocked=true;syncGates()}
  if(choice==='take')return interact(state,actor,obj.id,choice,log)
  if(choice==='freeWorkers'){
    for(const u of units)if(obj.workers.includes(u.id))delete u.conditions.restrained
    obj.taken=true
    return log('十一名战铸工人的锁链已解开')
  }
  if(choice==='relicChest'){
    obj.unlocked=true
    obj.action='inspect'
    obj.text='十三本密文书籍、三管图纸、光彩夺目宝石（32 次充能）、羽符和 600 金币。'
    return log(actor.name+' 打开宝箱 · '+obj.text)
  }
  if(choice==='torch'){actor.light=40;actor.lit=true}
  if(choice==='rescue'||choice==='talk'&&obj.release){
    const npc=units.find(u=>u.id===obj.release)
    if(npc&&choice==='rescue'){
      delete npc.conditions.unconscious
      delete npc.conditions.restrained
    }else if(npc)npc.gone=true
    obj.taken=true
  }
  if(choice==='hazard'){
    const total=dice(20)+saveBonus(actor,2)
    if(total<11){hp(actor,-dice(6,3));(actor.conditions??={}).poisoned=true}
    return log(actor.name+' · 毒孢子 · '+total+' / DC 11')
  }
  if(choice==='trap'){
    obj.taken=true
    for(const u of units.filter(u=>u.hp&&!u.gone&&u.x>=5&&u.x<=14&&u.z>=7&&u.z<=18)){
      const success=dice(20)+saveBonus(u,1)>=15
      const damage=dice(10,4)
      hp(u,-(success?Math.floor(damage/2):damage))
      if(!success)u.prone=true
    }
  }
  log(actor.name+' · '+obj.name)
}
