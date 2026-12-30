import {guide as relicGuide} from './scene/relics-guide.js'
import {relocate} from './scene/relics.js'
import {records,catalog,grant,featureError,featureLimit,restFeatures,expireMark,afterSpellHit,markUnit,areas} from './phb.js'
import {syncTunnel,themes} from './scene/deep.js'
import {size,controlsUnit,footprint,effects,has,prone,unable,level,dist,team,speed,sourceOf,rollMode,saving,cover,coverNames,attackMode} from './public/tactics.js'
import {weaponChance} from './public/chance.js'
import {wears,highJump,climbPath,waterTiles,slotsAt,pickCount,jumpRange,kit,attuned,dodging,movementLimit} from './public/game.js'
import {entries,traits,gearText} from './book.js'
import {rollText} from './dice.js'
import {interact,travel} from './road.js'
import {lighting} from './sight.js'
import {attributes,checks,saveBonus,checkBonus,armor,items,actions,gridDistance,minorAction,rangeOf,mod,movement,pathfinder} from './public/game.js'
import {compile} from './scene/runtime.js'
import {skills,onDamage,nilbogFeatures} from './rules.js'
import {useCaveObject,updateDoors} from './scene/cave-actions.js'
import {tiny} from './dev/tiny.js'
function randomInt(lo,hi){
  const range=hi-lo, limit=4294967296-4294967296%range
  const a=new Uint32Array(1)
  do crypto.getRandomValues(a);while(a[0]>=limit)
  return lo+a[0]%range
}
const nonce=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('')
export function createRoom({send,persist,saved,scene,training=scene==null}){
scene??=tiny()
const spells={},wss={clients:new Set()},users=new Map()
const timers=new Set()
function later(fn,delay){
  const timer=setTimeout(()=>{timers.delete(timer);if(!reloading)fn()},delay)
  timers.add(timer)
}
const seatsByUser=new Map(saved?.seats||[])
const {floor,units,quest,board:map,opaque,daylight}=compile({...scene,native:true})
const {road,props,ground,lights}=map
const blockers=[...props,...opaque.filter(p=>p.type!=='prop')]
const environment={deep:scene.deep||scene.relics,sky:daylight?'day':'night'}
const {sight,full,key,explored,sees,clear,invalidate}=lighting(ground,opaque,lights,daylight,units,environment)
if(training)for(const u of units)if(u.hero)Object.assign(u.bag,Object.fromEntries(Object.keys(kit).map(k=>[k,1])),{potion:3,salve:2,scroll:1})
function trainingSlots(u){
  if(u.hero&&!u.v7){
    u.v7=true;u.bag.fireScroll=(u.bag.fireScroll||0)+1;u.bag.torch??=1
    u.bag.shortsword??=1;u.bag.dagger??=1
    if(u.id==='sun')u.mastery={sword:'sap',javelin:'slow'}
  }
  if(training&&u.hero&&!u.capacity){u.capacity={2:2,3:1};u.higher={...u.capacity}}
}
units.forEach(trainingSlots)
function afraid(u){
  const source=sourceOf(u,'frightened',units)
  return source&&sees(u,source)
}
function adjustFlight(u){
  if(u.climbing||u.altitude<0||!u.altitude||speed(u)&&!prone(u)&&!unable(u)&&u.hp)return
  const fall=Math.min(20,Math.floor(u.altitude/10))
  u.altitude=0
  if(u.marks?.feather){expireMark(u,'feather');return}
  if(fall){u.prone=true;hp(u,-dice(6,fall));log(u.name+' · 坠落')}
}
function setDrag(a,t){
  if(!t){delete a.dragId;delete a.dragCost;return}
  a.dragId=t.id
  a.dragCost=size(t)===0||size(a)-size(t)>=2?0:1
}
function followGrapple(a,x,z){
  const t=units.find(u=>u.id===a.dragId&&u.conditions?.grappled===a.id)
  if(!t){setDrag(a);return true}
  const next={...a,x,z}
  // Prefer the vacated square. Larger creatures may need a side square.
  const candidates=[]
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
    const p={...t,x:t.x+dx,z:t.z+dz}
    if(dist(p,next)!==1||units.some(u=>u!==a&&u!==t&&u.hp&&!u.gone&&!dist(p,u)))continue
    const fits=q=>footprint(q).every(c=>floor.has(key(c))&&!props.some(b=>b.collision?.move&&key(b)===key(c))&&Math.abs((heights?.get(key(c))||0)-(heights?.get(key(t))||0))<=1.75)
    if(!fits(p)||dx&&dz&&(!fits({...p,x:t.x})||!fits({...p,z:t.z})))continue
    candidates.push(p)
  }
  candidates.sort((l,r)=>Math.hypot(l.x-a.x,l.z-a.z)-Math.hypot(r.x-a.x,r.z-a.z))
  if(!candidates.length)return false
  const p=candidates[0]
  if(t.x!==p.x||t.z!==p.z){
    t.x=p.x;t.z=p.z
    const e=events.find(v=>v.dragged&&v.id===t.id)
    if(e)e.steps.push([t.x,t.z])
    else events.push({id:t.id,steps:[[t.x,t.z]],dragged:true})
  }
  return true
}
function refreshGrapples(){
  for(const u of units){
    if(!dodging(u))delete u.dodging
    const g=sourceOf(u,'grappled',units)
    if(g&&(!g.hp||unable(g)||dist(g,u)>1)){delete u.conditions.grappled;delete u.grappleDC}
  }
  for(const a of units)if(a.dragId&&!units.some(t=>t.id===a.dragId&&t.conditions?.grappled===a.id&&t.hp&&!t.gone))setDrag(a)
}
const heights=scene.cave?new Map(ground.map(o=>[key(o),o.height??0])):null
const water=waterTiles(ground)
const path=pathfinder(floor,props,heights,water)
const state={quest,units,turn:null,round:0,moves:6,minor:false,acted:false,logs:[]}
environment.fields=()=>state.fields||[]
function syncGates(){
  if(!scene.cave)return
  if(scene.deep==='whorlstone')syncTunnel(state,ground,props,heights,water)
  if(state.quest)updateDoors(state.quest,props)
  invalidate()
}
syncGates()
// Place new party members after restoring existing positions, including on live reload.
function seatParty(){
  const anchor=units.find(u=>u.hero&&u.x!=null)
  const occupied=new Set([...props,...units,...(state.quest?.objects||[])].map(key))
  const rank=([x,z])=>Math.max(Math.abs(x-anchor.x),Math.abs(z-anchor.z))
  for(const u of units.filter(u=>u.x==null)){
    const score=u.id==='nilbog'?([x,z])=>Math.max(Math.abs(x-8),Math.abs(z-15)):rank
    const [x,z]=[...floor].filter(k=>!occupied.has(k)).map(k=>k.split(',').map(Number)).sort((a,b)=>score(a)-score(b))[0]
    Object.assign(u,{x,z})
    occupied.add(key(u))
  }
}
const dice=(s,n=1)=>Array.from({length:n},()=>randomInt(1,s+1)).reduce((a,b)=>a+b,0)
const distance=gridDistance
const near=6,dc=15
function reveal(u,why){
  if(!u?.concealed)return
  u.concealed=false
  log(u.name+' · 解除隐匿 · '+why)
}
// A shared discovery belongs to an object, not to the player who rolled.
const needsCheck=o=>o.discovery&&!o.discovered
// The scene defines the rules even for saves created before the objects were hidden.
const hiddenRules=new Map((scene.cave?quest?.objects||[]:[]).filter(o=>o.discovery).map(o=>[o.id,o.discovery]))
const closeEnough=(actor,o)=>Math.hypot(actor.x-o.x,actor.z-o.z,(actor.altitude||0)/5)<=2
function noticeLoot(actor,fog,step){
  if(!hiddenRules.size||!actor.hp||unable(actor))return
  const groups=new Map()
  for(const o of state.quest.objects){
    if(o.taken||!needsCheck(o))continue
    const group=o.discovery.group||o.id
    if(!groups.has(group))groups.set(group,[])
    groups.get(group).push(o)
  }
  const checksByVisit=state.quest.checks??={}
  for(const [group,objects] of groups){
    const visit='loot:'+actor.id+':'+group
    const nearObjects=objects.filter(o=>closeEnough(actor,o))
    if(!nearObjects.length){delete checksByVisit[visit];continue}
    const visible=nearObjects.filter(o=>fog.visible.includes(key(o)))
    if(!visible.length||has(actor,'blinded'))continue
    if(scene.relics&&10+checkBonus(actor,4,'察觉')>=15)checksByVisit[visit]=15
    if(checksByVisit[visit]===undefined){
      const roll=rollMode(dice,false,has(actor,'poisoned')||afraid(actor),actor)
      const bonus=checkBonus(actor,4,'察觉')
      checksByVisit[visit]=roll+bonus
      log(actor.name+' · 自动察觉 '+roll+' + ('+bonus+') = '+(roll+bonus))
    }
    for(const o of visible){
      if(checksByVisit[visit]<o.discovery.dc)continue
      o.discovered=true
      events.push({discovery:o.id,id:actor.id,step})
      log(actor.name+' · 发现了'+o.name)
    }
  }
}
function useHelp(actor,target,skill){
  const helpers=units.filter(u=>u!==actor&&team(u)===team(actor)&&u.helping?.id===target.id&&u.helping.skill===skill)
  for(const u of helpers)delete u.helping
  if(helpers.length)log(actor.name+' · 获得协助优势')
  return !!helpers.length
}
function escape(actor,key){
  const source=sourceOf(actor,key,units)
  const dc=(key==='grappled'?actor.grappleDC:null)??source?.escapeDC??actor.escapeDC??(source?8+(source.pb||2)+(source.stats?mod(source,0):0):15)
  const athletics=checkBonus(actor,0,'运动'),acrobatics=checkBonus(actor,1,'体操')
  const name=athletics>=acrobatics?'运动':'体操'
  const roll=rollMode(dice,key==='grappled'&&actor.powerful||useHelp(actor,actor,name),has(actor,'poisoned')||afraid(actor),actor)
  const total=roll+Math.max(athletics,acrobatics)+(actor.guidedSkill===name?dice(4):0)
  if(total>=dc){delete actor.conditions[key];if(key==='grappled')delete actor.grappleDC}
  log(actor.name+' · '+name+' '+roll+' → '+total+' / DC '+dc+' · 挣脱'+effects[key][0]+(total>=dc?'成功':'失败'))
}
function skillCheck(actor,name,i,target,sense,dm){
  if(unable(actor))return '当前失能'
  if(name==='察觉'&&((sense==='hearing'&&has(actor,'deafened'))||(sense==='vision'&&has(actor,'blinded'))))return log(actor.name+' · 指定感官不可用，察觉自动失败')
  const objects=(state.quest?.objects||[]).filter(o=>!o.taken&&needsCheck(o)&&!hiddenRules.has(o.id)&&o.discovery.skill===name&&distance(actor,o)<=near)
  const exploring=name==='察觉'||objects.length>0
  if(exploring){
    if(!actor.hp||actor.unconscious||actor.laughing)return '当前无法进行探索检定'
    if(state.pending||state.rolling||state.moving)return '请先完成当前结算'
    if(!dm&&state.turn&&(state.turn!==actor.id||state.acted))return '需要自己的回合和一个可用动作'
    if(!dm&&state.turn)state.acted=true
  }
  const social=target?.conditions?.charmed===actor.id&&['游说','欺瞒','威吓'].includes(name)
  const roll=rollMode(dice,useHelp(actor,actor,name)||social,has(actor,'poisoned')||afraid(actor)||name==='隐匿'&&actor.gear.护甲==='mail',actor),bonus=checkBonus(actor,i,name)+(actor.guidedSkill===name?dice(4):0),total=roll+bonus
  log(actor.name+' · '+name+'检定 '+roll+' + ('+bonus+') = '+total)
  if(!exploring)return
  const visible=new Set(sight(actor).visible)
  const inReach=o=>distance(actor,o)<=near&&visible.has(key({x:Math.round(o.x),z:Math.round(o.z)}))
  let found=0
  if(name==='察觉')for(const g of units){
    if(g.concealed&&g.hp&&(sense==='hearing'?distance(actor,g)<=near:inReach(g))&&total>=(g.stealth??dc)){
      reveal(g,'被'+actor.name+'发现')
      found++
    }
  }
  for(const o of objects)if(inReach(o)&&total>=o.discovery.dc){
    o.discovered=true;found++
    log(actor.name+' · '+name+'成功 · '+o.name)
  }
  if(!found)log(actor.name+' · 30 尺内没有新发现')
}
const log=line=>{if(line.privateTo)events.push({notice:line});state.logs.push(line);if(state.logs.length>32)state.logs.shift()}
let events=[]
function fx(a,b,color,model,lane=0){events.push({lane,from:a.id,to:b.id,color,model:model||spells[color]})}
function beginFocus(caster,spell,turns,targets=[]){
  endFocus(caster)
  caster.focusSpell=spell
  caster.focusTurns=turns
  for(const t of targets)if(['faith','bless','guidance'].includes(spell))t[spell]=caster.id
  if(!state.turn){caster.focusEnd=Date.now()+turns*6000;scheduleFocus(caster)}
}
function endFocus(caster){
  if(state.fields)state.fields=state.fields.filter(f=>!f.focus||f.owner!==caster.id)
  for(const t of units)for(const [k,m] of Object.entries(t.marks||{}))if(m.focus&&m.source===caster.id)expireMark(t,k)
  for(const t of units)for(const k of ['faith','bless','guidance'])if(t[k]===caster.id){
    delete t[k]
    if(k==='guidance')delete t.guidedSkill
  }
  delete caster.focusSpell
  for(const t of units)if(t.laughing===caster.id){
    delete t.laughing
    log(t.name+' · 狂笑结束，仍倒地')
  }
  delete caster.focusTurns
  delete caster.focusEnd
}
function scheduleFocus(caster){
  const end=caster.focusEnd
  later(()=>{
    if(reloading||!units.includes(caster)||caster.focusEnd!==end||state.turn||state.rolling)return
    endFocus(caster)
    const p=state.pending
    if(p&&((p.from===caster.id&&p.kind==='save'&&p.reason!=='initial')||(p.id===caster.id&&p.kind==='focus'))){
      state.pending=null
      resume(p)
    }
    for(const c of wss.clients)if(c.role&&c.readyState===1)c.send(JSON.stringify(packet(c.role)))
    checkpoint()
  },Math.max(0,end-Date.now()))
}
// Only plain data goes into pending so undo and live reload can resume a choice.
function resist(u,i,dc,bonus=0){
  const s=saving(u,i,bonus),r=rollMode(dice,i>=3&&u.gnomeCunning||i===1&&(dodging(u)||u.dangerSense&&!unable(u)),s.dis,u)
  if(u.marks?.bane)s.bonus-=dice(4)
  if(u.marks?.mindSliver){s.bonus-=dice(4);expireMark(u,'mindSliver')}
  const total=r+saveBonus(u,i)+s.bonus+(u.bless?dice(4):0)
  log(u.name+' · '+attributes[i]+'豁免 '+total+' / DC '+dc+(s.fail?' 自动失败':''))
  return !s.fail&&total>=dc
}
const decisions={
  contest:{title:'徒手打击',accept:'力量豁免',detail:p=>({push:'推开',trip:'推倒',grapple:'擒抱'})[p.maneuver]+' · DC '+p.dc,
    resolve(p,u,a,strength){
      if(resist(u,strength?0:1,p.dc))return
      if(p.maneuver==='trip')u.prone=true
      else if(p.maneuver==='grapple'){(u.conditions??={}).grappled=a.id;u.grappleDC=p.dc;setDrag(a,u)}
      else{
        const x=u.x+Math.sign(u.x-a.x),z=u.z+Math.sign(u.z-a.z)
        if(path(units,u,x,z)?.length===1){Object.assign(u,{x,z});events.push({id:u.id,steps:[[x,z]]})}
        else log('推开方向有障碍')
      }
    }},
  smite:{title:'至圣斩',accept:'施放',detail:p=>'命中后 · 附赠动作 · 选择环位',
    resolve(p,u,t,yes){
      if(yes){
        const rank=p.rank||1,extra=['skeleton','undead','skull','wraith'].includes(t.mini)||['imp','rat'].includes(t.id)||['undead','fiend','亡灵','邪魔'].includes(t.creatureType)
        const n=dice(8,(1+rank+Number(extra))*(p.h.critical?2:1))
        if(!p.h.free&&!p.free&&p.rank===0){u.freeSmite=false;if(state.turn)state.minor=true}
        else if(!p.h.free&&!p.free){if(rank===1)u.slots--;else u.higher[rank]--;if(state.turn)state.minor=state.casted=true}
        log(u.name+' · 至圣斩 +'+n+' 光耀');fx(u,t,'steel');p.h.damage+=n
      }
      p.h.smiteDone=true;finishHit(t,p.h)
    }},
  swap:{title:'警戒 · 交换先攻',accept:'同意',detail:()=> '仅本次先攻 · 不消耗反应',
    resolve(p,u,a,yes){
      if(!yes||unable(u)||unable(a))return
      const i=units.indexOf(u),j=units.indexOf(a)
      ;[units[i],units[j]]=[a,u];[a.initiative,u.initiative]=[u.initiative,a.initiative]
      log(a.name+' 与 '+u.name+' 交换先攻')
    }},

  save:{title:'塔莎狂笑术',stat:4,dc:12,detail:p=>({initial:'首次豁免',damage:'受伤 · 优势',end:'回合结束'})[p.reason],
    resolve:resolveSave},
  focus:{title:'维持专注',stat:2,detail:p=>'受到 '+p.damage+' 点伤害，失败则失去专注',
    resolve(p,u,source,success){if(!success)endFocus(u)}},
  mock:{title:'嘲弄巧言',stat:4,dc:12,detail:()=> '失败受到 2d4 心灵伤害，下次攻击具有劣势',
    resolve(p,u,source,success){
      if(success)return
      setTurnEffect(u,'mocked',source)
      incoming(source,u,{damage:dice(4,2),direct:true})
    }},
  nilbogism:{title:'林布哥症',stat:5,dc:12,detail:()=> '尝试伤害林布哥，失败则被魅惑并以动作赞美它',
    resolve(p,u,source,success){
      if(success)return execute(u,p.attempt)
      if(!state.turn||state.turn===u.id)praise(u,p.attempt?.free)
      setTurnEffect(u,'charm',source)
      log(u.name+' · 林布哥症阻止伤害')
    }},
  reversal:{title:'逆转命运',accept:'逆转命运',detail:p=>'将 '+p.h.damage+' 点伤害降至 0 并恢复 1d6 HP',
    resolve(p,u,source,accept){
      if(!accept)return finishHit(u,p.h)
      const n=dice(6),before=u.hp
      u.hp=Math.min(u.max,u.hp+n)
      log(u.name+' · 逆转命运抵消 '+p.h.damage+' 点伤害，掷得 '+n+'，恢复 '+(u.hp-before)+' HP')
      fx(u,u,'life')
    }},
  shield:{title:'护盾术',accept:'施放护盾术',detail:(p,u)=>(p.h.missile?'魔法飞弹':'命中值 '+p.h.total)+' · 一环位 · AC '+armor(u)+' → '+(armor(u)+5),
    resolve(p,u,source,accept){
      if(accept){
        if(!p.free)u.slots--
        u.shielded=true
        if(!p.free&&state.turn===u.id)state.casted=true
        fx(u,u,'life');log(u.name+' · 反应施放护盾术，AC +5')
      }
      finishHit(u,p.h)
    }},
  oa:{title:'借机攻击',accept:'借机攻击',detail:()=> '正在离开你的触及范围',
    resolve(p,u,other,accept){
      state.moving.passed.push(u.id)
      if(accept)attempt(u,{free:p.free,skill:u.skills.includes('scepter')?'scepter':'strike',ids:[other.id],oa:true})
    }}
}
function setTurnEffect(u,field,source){
  u[field]={source:source.id,ends:state.turn===u.id?2:1}
  if(!state.turn){
    u[field].until=Date.now()+6000
    expireEffect(u,field)
  }
}
function expireEffect(u,field){
  const effect=u[field]
  later(()=>{
    if(reloading||!units.includes(u)||u[field]!==effect||!effect.until)return
    delete u[field]
    for(const c of wss.clients)if(c.role&&c.readyState===1)c.send(JSON.stringify(packet(c.role)))
    checkpoint()
  },Math.max(0,effect.until-Date.now()))
}
function praise(u,free){
  if(!free&&state.turn)state.acted=true
  reveal(u,'赞美林布哥')
  log(u.name+' · 使用动作赞美林布哥')
}
function ask(kind,u,source,data={}){
  const choice={...data,kind,id:u.id,from:source.id,nonce:nonce()}
  if(state.pending)(state.pending.followups??=[]).push(choice)
  else state.pending=choice
}
function describeChoice(p,shown){
  const def=decisions[p.kind],u=units.find(v=>v.id===p.id)
  const isSave=def.stat!=null
  const source=units.find(t=>t.id===p.from)
  const save=saving(u,def.stat,source?cover(source,u,blockers,units):0)
  return {id:p.id,choice:p.kind,ranks:p.ranks,nonce:p.nonce,kind:isSave?'save':'reaction',title:def.title,detail:def.detail(p,u),
    source:shown(p.from)?units.find(v=>v.id===p.from).name:'隐藏的敌人',accept:def.accept,
    stat:def.stat,autoFail:save.fail,disadvantage:save.dis,bonus:isSave?saveBonus(u,def.stat)+save.bonus:undefined,dc:p.dc??def.dc,advantage:!!(p.kind==='focus'&&u.resources?.includes('ph_eldritchMind')&&!u.disabled?.ph_eldritchMind)||def.stat>=3&&u.gnomeCunning||(p.advantage??(p.reason==='damage'))||def.stat===1&&dodging(u)}
}
function laughSave(caster,target,reason){
  if(reason==='initial')endFocus(caster)
  ask('save',target,caster,{reason,advantage:reason==='damage'})
}
function resolveSave(p,target,caster,success){
  if(success)endFocus(caster)
  else if(p.reason==='initial'){
    beginFocus(caster,'laughter',10)
    if(target.focusTurns)endFocus(target)
    target.laughing=caster.id;target.prone=true
    adjustFlight(target)
    log(target.name+' · 狂笑、失能、倒地')
  }
  if(p.reason==='end')next()
}
function resetDeath(u){
  delete u.death;delete u.stable;delete u.wakeAt;delete u.saveAt
}
function stabilize(u){
  resetDeath(u);u.stable=true;u.wakeAt=Date.now()+dice(4)*3600000
  log(u.name+' · 伤势稳定')
}
function dying(u){return u.hero&&!u.gone&&!u.hp&&!u.dead&&!u.stable}
function deathSave(u){
  const d=rollMode(dice,false,false,u),bonus=(u.bless?dice(4):0)-2*level(u)+Number(wears(u,"charm"))+Number(wears(u,"cloak"))
  log(u.name+' · 死亡豁免 '+d+' + ('+bonus+')')
  if(d===20){hp(u,1);return}
  const count=u.death??={pass:0,fail:0}
  if(d!==1&&d+bonus>=10)count.pass++
  else count.fail+=d===1?2:1
  if(count.pass>=3)stabilize(u)
  else if(count.fail>=3){u.dead=true;log(u.name+' · 死亡')}
  else u.saveAt=Date.now()+6000
}
function hp(target,change,source=target,critical=false,knockout=false,type){
  if(change<0&&type&&(target.ancestry===type||target.resistPoison&&type==='毒素'||target.celestialResist&&['光耀','暗蚀'].includes(type)))change=-Math.floor(-change/2)
  if(change<0&&target.marks?.incapacitated?.sleepDC)expireMark(target,'incapacitated')
  if(change<0&&target.marks?.asleep){expireMark(target,'asleep');if(target.hp)target.unconscious=false}
  if(target.dead||change>0&&target.marks?.healBlock)return
  if(change<0&&has(target,'petrified'))change=-Math.floor(-change/2)
  if(change>0&&target.nilbogism)return log(target.name+' · 林布哥症阻止治疗')
  if(change<0&&target.focusTurns&&target.hp+(target.temp||0)>-change){
    ask('focus',target,source,{damage:-change,dc:Math.min(30,Math.max(10,Math.floor(-change/2)))})
  }
  if(change<0&&target.laughing)laughSave(units.find(u=>u.id===target.laughing),target,'damage')
  if(change<0&&target.temp){
    const absorb=Math.min(-change,target.temp);target.temp-=absorb;change+=absorb
    log(target.name+' · 临时生命吸收 '+absorb+'，剩余 '+target.temp)
    if(!change)return
  }
  if(change>0){delete target.knockedUntil;target.unconscious=false;resetDeath(target)}
  const old=target.hp
  target.hp=Math.max(0,Math.min(target.max,old+change))
  if(!target.hp&&old&&target.endurance&&-change-old<target.max&&!knockout){target.hp=1;target.endurance=false;log(target.name+' · 坚韧不屈')}
  if(!target.hp&&change<0){
    if(knockout&&old){
      target.hp=1;target.unconscious=true;target.prone=true;target.knockedUntil=Date.now()+3600000
      if(target.focusTurns)endFocus(target)
      log(target.name+' · 击昏，保留 1 HP')
    }else if(target.hero){
      target.unconscious=true;target.prone=true;delete target.stable;delete target.wakeAt
      const count=target.death??={pass:0,fail:0}
      if(!old)count.fail+=critical?2:1
      if(-change-old>=target.max||count.fail>=3){target.dead=true;log(target.name+' · 死亡')}
      else target.saveAt??=Date.now()+6000
    }
  }
  log(target.name+' '+(target.hp>=old?'+':'')+(target.hp-old)+' HP')
  if(!target.hp&&target.focusTurns)endFocus(target)
  if(!target.hp)adjustFlight(target)
  if(old>target.hp)onDamage({target,log,fx,units,dice,distance})
}
function initiative(anchor){
  state.clockEnd=null;state.worldTurns=false
  const encounter=new Set()
  if(scene.cave){
    const focus=anchor??units.find(u=>u.hero)
    const nearby=units.filter(u=>u.hp&&!u.gone&&u.encounter&&distance(u,focus)<=12)
    if(focus.encounter)encounter.add(focus.encounter)
    else for(const u of nearby)if(clear(focus,u))encounter.add(u.encounter)
  }
  if(state.quest)state.quest.sprung=true
  state.round=0
  state.turn=null
  for(const u of units){
    for(const effect of [u.charm,u.mocked])if(effect)delete effect.until
    delete u.buffEnd;delete u.swapUsed;delete u.lightAttack;u.runUp=0;delete u.dashing;delete u.dodging;delete u.helping
    delete u.shieldUntil;u.reacted=u.shielded=u.disengaged=false
    if(u.favorEnd){u.favor=Math.max(0,Math.ceil((u.favorEnd-Date.now())/6000));delete u.favorEnd}
    if(u.focusEnd){u.focusTurns=Math.max(1,Math.ceil((u.focusEnd-Date.now())/6000));delete u.focusEnd}
    const bonus=u.hero?mod(u,1)+(u.alert&&!u.disabled?.alert?u.pb:0):u.goblin||u.id==='nilbog'?2:0
    u.initiative=(dying(u)||u.hp&&!u.gone&&!has(u,'unconscious'))&&(!scene.cave||u.hero||encounter.has(u.encounter))?rollMode(dice,has(u,'invisible'),unable(u),u)+bonus-2*level(u):null
    if(u.initiative!=null)log(u.name+' · 先攻 '+(u.initiative-bonus)+' '+(bonus>=0?'+':'')+bonus+' = '+u.initiative)
  }
  units.sort((a,b)=>(b.initiative??-100)-(a.initiative??-100)||(b.stats?.[1]??(b.goblin?14:10))-(a.stats?.[1]??(a.goblin?14:10)))
  state.rolling=units.some(u=>u.initiative!=null)
}
function finishHit(t,h){
  if(t.shielded&&(h.missile||(!h.critical&&h.total<armor(t)+(h.cover||0))))return log(t.name+' · 护盾术挡下攻击')
  const a=units.find(u=>u.id===h.source)
  if(h.melee&&!h.smiteDone&&(a?.id==='sun'||a?.smite)&&!unable(a)&&(!state.turn||state.turn===a.id)&&(h.free||!state.turn||!state.minor&&!state.casted)){
    const pref=a.reactionPrefs?.smite||'ask'
    const ranks=Array.from({length:9},(_,i)=>i+1).filter(i=>slotsAt(a,i)||h.free&&(i===1||a.capacity?.[i]))
    if(a.freeSmite)ranks.unshift(0)
    if(pref!=='off'&&ranks.length){
      const p={h,ranks,rank:ranks[0]}
      if(pref==='auto')return decisions.smite.resolve(p,a,t,true)
      return ask('smite',a,t,p)
    }
  }
  if(h.mastery&&!a?.disabled?.['武器精通']&&(!a?.disabled?.[h.mastery])&&(h.mastery!=='slow'||h.damage>0)){
    if(!state.turn)t[h.mastery+'End']=Date.now()+6000
    t[h.mastery]=h.source;log(t.name+' · '+(h.mastery==='sap'?'削弱':'缓速'))
  }
  if(a?.hero&&h.weaponHit&&!h.smiteDone)a.lastWeaponHit={id:t.id,melee:h.melee,critical:!!h.critical,until:Date.now()+6000}
  if(h.melee&&t.raging)h.damage=Math.floor(h.damage/2)
  if(h.melee&&t.temp&&t.marks?.agathys)hp(a,-t.agathys,t)
  if(h.phbEffect)afterSpellHit(h.phbEffect,a,t,moveTarget)
  if(t.marks?.hex&&t.marks.hex.source===a?.id&&h.phbEffect)h.damage+=dice(6,h.critical?2:1)
  hp(t,-h.damage,a,h.critical,h.melee&&(h.nonlethal||a?.disabled?.nonlethal),h.damageType)
}
function incoming(a,t,h){
  h.source=a.id
  if(a!==t&&t.reversal&&h.damage>0&&!t.reacted&&!t.marks?.noReaction&&!unable(t)&&t.hp)return ask('reversal',t,a,{h})
  if(!h.direct&&!t.shielded&&!t.reacted&&!t.marks?.noReaction&&!unable(t)&&t.hp&&t.slots&&t.prepared?.includes('shieldSpell')&&!(state.turn===t.id&&state.casted)){
    ask('shield',t,a,{h})
  }else finishHit(t,h)
}
function resolveHits(actor,queue){
  while(queue.length){
    const {id,h}=queue.shift()
    incoming(actor,units.find(u=>u.id===id),h)
    if(state.pending){state.pending.remaining=queue;state.pending.attacker=actor.id;return}
  }
}
function continueMove(){
  const move=state.moving,a=units.find(u=>u.id===move.id)
  const walked=[]
  while(a.hp&&!a.unconscious&&move.steps.length){
    const [x,z,altitude=a.altitude||0]=move.steps[0]
    const destination={...a,x,z,altitude:move.landing??altitude}
    if(state.turn&&!state.worldTurns&&!a.disengaged){
      const enemy=units.find(u=>team(u)!==team(a)&&u.hp&&!u.gone&&(!scene.cave||u.initiative!=null)&&!unable(u)&&!u.reacted&&!u.marks?.noReaction&&!u.marks?.noOA&&u.charm?.source!==a.id&&!move.passed.includes(u.id)
        &&distance(u,a)<=1&&distance(u,destination)>1&&!a.concealed
        &&sees(u,a)&&cover(u,a,blockers,units)!==9)
      if(enemy){
        ask('oa',enemy,a)
        break
      }
    }
    if(a.dragId&&!followGrapple(a,x,z)){
      move.follow=null;move.steps=[];log('拖带路径受阻，已停步');break
    }
    move.passed=[]
    const step=move.steps.shift()
    const climb=move.special==='climb'
    const {cost,halfStep}=climb?{cost:step[3],halfStep:!!step[4]}:move.special?{cost:move.cost,halfStep:a.halfStep}:movement(a,[step],water)
    a.runUp=move.special||move.vertical||a.altitude||water.has(x+','+z)?0:Math.min(10,(a.runUp||0)+5)
    if(!state.turn&&a.runUp)a.runUntil=Date.now()+6000
    if(move.special){a.altitude=climb?altitude:move.landing;a.climbing=!!a.altitude;log(a.name+(move.special==='jump'?' · 跳跃':' · 攀爬')+' · 消耗 '+cost*5+' 尺')}
    if(move.vertical){a.altitude=altitude;a.halfStep=halfStep}
    else{walked.push(step);a.halfStep=halfStep}
    if(state.turn&&!move.free){
      state.spent+=cost
      state.moves=Math.max(0,movementLimit(a)-state.spent)
    }
    delete a.climbProgress
    Object.assign(a,{x,z})
    if(move.special==='jump'&&!move.high&&(water.has(key(a))||props.some(p=>p.kind==='rubble'&&key(p)===key(a)))&&rollMode(dice,false,false,a)+checkBonus(a,1,'体操')<10){a.prone=true;log(a.name+' · 体操 DC 10 失败，倒地')}
    if(!move.vertical&&state.fields?.some(f=>f.id==='ph_grease'&&Math.max(Math.abs(x-f.x-.5),Math.abs(z-f.z-.5))<=1&&!resist(a,1,f.dc))){
      a.prone=true;move.steps=[];move.follow=null;log(a.name+' · 油腻术滑倒')
    }
    if(a.hero){
      if(scene.cave&&!scene.deep&&!scene.relics&&x>=31&&x<=42&&z>=75&&z<=80){
        for(const u of units)if(u.encounter===3&&u.concealed){delete u.concealed;delete u.stealth}
      }
      const fog=sight(a)
      noticeLoot(a,fog,walked.length)
    }
  }
  if(walked.length){
    travel(state,a,walked)
    events.push({id:a.id,steps:walked,special:move.special,lift:move.high?move.cost:0})
  }
  if(!state.pending){
    state.moving=null
    if(move.trigger&&a.hp&&!a.unconscious)initiative()
    else if(move.follow&&a.hp&&!a.unconscious){
      const {role,...follow}=move.follow
      const error=act(role,{op:'skill',id:a.id,...follow,arrived:true})
      if(error)log(a.name+' · '+error)
    }
  }
}
function expireShield(u){
  const end=u.shieldUntil
  later(()=>{
    if(reloading||state.turn||state.rolling||u.shieldUntil!==end||!units.includes(u))return
    u.reacted=u.shielded=false;delete u.shieldUntil
    for(const c of wss.clients)if(c.role&&c.readyState===1)c.send(JSON.stringify(packet(c.role)))
    checkpoint()
  },Math.max(0,end-Date.now()))
}
function react(role,value,nonce,rank){
  const p=state.pending
  if(!p||nonce!==p.nonce||typeof value!=='boolean'||!controlsUnit(role,units.find(v=>v.id===p.id)))return '反应已结束或无权操作'
  const u=units.find(v=>v.id===p.id),other=units.find(v=>v.id===p.from)
  if(p.kind==='smite'&&value){
    if(!p.ranks.includes(rank))return '请选择可用环位'
    p.rank=rank
  }
  state.pending=null
  const def=decisions[p.kind]
  let result=value
  if(def.stat!=null){
    const choice=describeChoice(p,()=>true)
    const rolls=value?[dice(20)]:[]
    if(value&&!!choice.advantage!==!!choice.disadvantage)rolls.push(dice(20))
    const total=value?(choice.disadvantage?Math.min:Math.max)(...rolls)+choice.bonus+(u.bless?dice(4):0):0
    result=value&&!choice.autoFail&&total>=choice.dc
    log(u.name+' · '+def.title+' · '+attributes[def.stat]+'豁免 '+(value?'['+rolls.join(', ')+'] + ('+choice.bonus+') = '+total:'自愿失败')+' / DC '+choice.dc+(result?' · 成功':' · 失败'))
  }else if(value&&!['swap','contest','smite'].includes(p.kind)){
    if(role!=='dm')u.reacted=true
    if(!state.turn){u.shieldUntil=Date.now()+6000;expireShield(u)}
  }
  p.free=role==='dm'
  def.resolve(p,u,other,result)
  resume(p)
}
function resume(p){
  if(p.followups?.length){
    state.pending??=p.followups.shift()
    if(p.followups.length)(state.pending.followups??=[]).push(...p.followups)
  }
  if(p.remaining?.length){
    if(state.pending){state.pending.remaining=p.remaining;state.pending.attacker=p.attacker||p.from}
    else resolveHits(units.find(v=>v.id===(p.attacker||p.from)),p.remaining)
  }
  if(!state.pending&&state.moving)continueMove()
  if(!state.pending&&state.turn&&!units.some(v=>v.id===state.turn&&v.hp&&!v.unconscious))next()
}
function next(){
  state.clockEnd=state.worldTurns?Date.now()+6000:null
  const last=units.find(u=>u.id===state.turn)
  if(last){
    delete last.dashing;last.disengaged=false
    delete last.lastWeaponHit
    if(last.marks?.frightened?.dc&&resist(last,4,last.marks.frightened.dc))expireMark(last,'frightened')
    if(last.marks?.incapacitated?.sleepDC){
      const m=last.marks.incapacitated,a=units.find(u=>u.id===m.source)
      expireMark(last,'incapacitated')
      if(a&&!resist(last,4,m.sleepDC)){markUnit(last,'asleep',a,m.turns,true);last.unconscious=true}
    }
    last.lightAttack=false;last.runUp=0
    for(const effect of ['charm','mocked'])if(last[effect]&&!--last[effect].ends)delete last[effect]
  }
  let i=units.findIndex(u=>u.id===state.turn)
  state.turn=null
  for(let n=0;n<units.length;n++){
    i=(i+1)%units.length
    if(i===0)state.round++
    if(units[i].initiative!=null&&dying(units[i]))deathSave(units[i])
    if((!state.worldTurns||units[i].initiative!=null)&&units[i].hp&&!units[i].gone&&(!scene.cave||units[i].initiative!=null)&&!has(units[i],'unconscious')&&(training||!units[i].goblin||!units[i].concealed||state.quest?.sprung)){state.turn=units[i].id;break}
  }
  const current=units.find(u=>u.id===state.turn)
  if(current?.focusTurns&&!--current.focusTurns)endFocus(current)
  for(const u of units){delete u.savageUsed;delete u.sneakUsed}
  if(current)current.shielded=current.reacted=current.disengaged=false
  delete state.surge
  if(current){
    if(state.fields)state.fields=state.fields.filter(f=>f.owner!==current.id||--f.turns>0)
    delete current.reckless
    for(const k of ['innate','raging'])if(current[k])current[k]--
    for(const t of units)for(const [k,m] of Object.entries(t.marks||{}))if(m.source===current.id&&--m.turns<=0)expireMark(t,k)
    if(current.marks?.heroism)current.temp=Math.max(current.temp||0,mod(units.find(u=>u.id===current.marks.heroism.source)||current,5))
  }
  if(current)for(const k of ['searing','thorns']){
    const m=current.marks?.[k]
    if(m){hp(current,-dice(6,m.rank),units.find(u=>u.id===m.source));if(k==='searing'&&resist(current,2,m.dc))expireMark(current,k)}
  }
  if(current?.favor)current.favor--
  if(current)for(const u of units)for(const k of ['sap','slow'])if(u[k]===current.id||u[k]===true&&current.id==='sun')u[k]=false
  if(current){current.halfStep=false;delete current.helping;delete current.dodging;delete current.dashing}
  state.spent=0;state.moves=current?Math.floor(speed(current)/5):0
  state.acted=false;state.minor=false;state.casted=false;delete state.leveled;delete state.quickened;delete state.changedWeapon;delete state.attacked;delete state.reservedAttack
  if(current?.charm&&!current.laughing)praise(current)
  if(!state.turn)state.round=0
}
const seats={dm:'主持人',...Object.fromEntries(units.filter(u=>u.hero).map(u=>[u.id,u.name]))}
function attempt(actor,action){
  const s=skills[action.skill]
  if(s.harmful||s.attack){
    const target=units.find(u=>u!==actor&&u.nilbogism&&action.ids.includes(u.id))
    if(target){
      if(actor.charm?.source===target.id)return
      return ask('nilbogism',actor,target,{attempt:action})
    }
  }
  execute(actor,action)
}
function moveTarget(t,a,n,pull){
 if(pull&&size(t)>3)return
 const steps=[]
 for(let i=0;i<n;i++){
   const x=t.x+Math.sign(t.x-a.x)*(pull?-1:1),z=t.z+Math.sign(t.z-a.z)*(pull?-1:1)
   if(path(units,t,x,z)?.length!==1)break
   steps.push([x,z]);Object.assign(t,{x,z})
 }
 if(steps.length)events.push({id:t.id,steps})
}
function threatened(a){
  return units.some(e=>e!==a&&e.hp&&!e.gone&&team(e)!==team(a)&&!unable(e)&&distance(e,a)<=1&&sees(e,a))
}
function execute(actor,{skill,ids,value,oa,rank=1,free=false,point}){
  const s=skills[skill],targets=ids.map(id=>units.find(u=>u.id===id)),target=targets[0]
  const unseen=!sees(actor,target)
  const shield=cover(actor,target,blockers,units)
  const hidden=!sees(target,actor)
  const mode=attackMode(actor,target,unseen,hidden,afraid(actor))
  if(!postHitSpells.has(skill))delete actor.lastWeaponHit
  if(s.attack){
    if(dodging(target)&&!hidden||(['shoot','throw','bolt','wisp'].includes(skill)||s.level!=null&&s.range>1)&&threatened(actor))mode.dis=true
    if(useHelp(actor,target,null)||actor.lucky||actor.reckless&&['strike','knock','unarmed'].includes(skill)||actor.innate&&s.level!=null)mode.adv=true
    delete actor.lucky;expireMark(target,'guided')
  }
  if(s.attack&&shield)log(target.name+' · '+coverNames[shield])
  if(!free&&s.level&&!(skill==='ph_huntersMark'&&actor.freeMark&&rank===1)){if(rank===1)actor.slots--;else actor.higher[rank]--;if(state.turn===actor.id)state.casted=true}
  log(actor.name+' → '+(oa?'借机攻击':s.name)+' · '+[...new Set(targets)].map(t=>t.name).join('、'))
  if(s.focus)beginFocus(actor,skill,s.focus*(actor.metamagic==='extendedSpell'?2:1),targets)
  if(point&&['ph_fogCloud','ph_grease','ph_entangle','ph_silentImage','ph_faerieFire'].includes(skill)){
    const turns=s.focus||10
    const fields=state.fields??=[]
    if(fields.length>=32)fields.shift()
    fields.push({...point,id:skill,radius:skill==='ph_fogCloud'?4*rank:s.area[1]/2,owner:actor.id,dc:8+actor.pb+mod(actor,actor.casting??3),focus:!!s.focus,turns,until:Date.now()+turns*6000})
  }
  if(!free&&!oa&&state.turn&&attackActions.has(skill)){state.attacked=true;delete state.reservedAttack}
  if(['strike','knock'].includes(skill)&&actor.hero&&items[actor.hands.melee[0]]?.light&&!oa)actor.lightAttack=true
  if(skill==='offhand')actor.lightAttack=false
  s.run({state,resist,endFocus,moveTarget,point,blockers,cover,stabilize,free,rank,actor,target,targets,mode,shield,clear,escape,afraid:afraid(actor),save:laughSave,ask,hits:q=>resolveHits(actor,q),units,dice,hp,log,fx,distance,value,unseen,hit:h=>incoming(actor,target,{...h,free,cover:shield})})
  const minorCost=minorAction(actor,s)
  if(s.level!=null){
    if(!free&&state.turn===actor.id){if(s.level)state.leveled=true;if(actor.metamagic==='quickenedSpell')state.quickened=true}
    delete actor.metamagic
  }
  if(state.turn===actor.id)state.moves=Math.max(0,movementLimit(actor)-state.spent)
  if(s.attack)reveal(actor,'攻击掷骰')
  else if(s.audible||s.verbal||/法术成分：.*V/.test(entries[skill]))reveal(actor,'出声施法或发言')
  if(!state.turn){
    if(actor.raging&&!actor.rageEnd)actor.rageEnd=Date.now()+60000
    if(actor.innate&&!actor.innateEnd)actor.innateEnd=Date.now()+60000
    if(actor.reckless)actor.recklessEnd=Date.now()+6000
    actor.buffEnd=Date.now()+6000
    if(skill==='favor')actor.favorEnd=Date.now()+60000
  }
  if(!free&&state.turn&&!oa&&!s.instant){if(s.reaction)actor.reacted=true;else state[minorCost?'minor':'acted']=true}
}
function castingPath(a,targets,r,dm,roster=units){
 const goal=p=>targets.every(t=>distance(p,t)<=r&&clear(p,t)&&cover(p,t,blockers,roster)!==9)
 if(goal(a))return []
 if(!r||!speed(a)||a.climbing)return
 const known=dm?path:pathfinder([...(explored.get(a.id)||sight(a,true).seen)].filter(k=>floor.has(k)),props,heights,water)
 return known(roster,a,0,0,goal)
}
function preview(a,t,msg,dm){
 const s=Object.hasOwn(skills,msg.skill)&&skills[msg.skill]
 if(!s||!t||t.gone||!dm&&!sees(a,t,sight(a,true)))return null
 const fog=dm?null:sight(a,true)
 const roster=dm?units:units.filter(u=>u.hero||sees(a,u,fog))
 const list=[t,...(Array.isArray(msg.picks)?msg.picks.slice(0,12):[]).map(id=>roster.find(u=>u.id===id)).filter(Boolean)]
 const r=rangeOf(a,msg.skill,s),steps=castingPath(a,list,r,dm,roster)
 if(!steps)return null
 const pos=steps.length?{...a,x:steps.at(-1)[0],z:steps.at(-1)[1]}:a
 const blocked=cover(pos,t,blockers,roster),hidden=!sees(t,pos,sight(t,true))
 const mode=attackMode(pos,t,!dm&&!sees(a,t),hidden,afraid(a))
 if(dodging(t)&&!hidden||(['shoot','throw'].includes(msg.skill)||s.level!=null&&s.range>1)&&roster.some(e=>e.hp&&!e.gone&&team(e)!==team(a)&&!unable(e)&&distance(e,pos)<=1&&sees(e,pos)))mode.dis=true
 if(roster.some(u=>u!==a&&team(u)===team(a)&&u.helping?.id===t.id&&u.helping.skill===null)||a.lucky||s.level!=null&&a.innate)mode.adv=true
 const cost=movement(a,steps,water).cost,base={steps,cost,short:!dm&&!!state.turn&&cost>state.moves}
 if(['strike','shoot','knock','scepter'].includes(msg.skill))return {...base,...weaponChance(pos,t,msg.skill==='shoot',mode,blocked)}
 const stat=msg.skill==='fireball'?1:s.saveStat
 if(stat!=null){
  const sv=saving(t,stat,msg.skill==='ph_sacredFlame'?0:blocked)
  const dc=msg.skill==='fireball'?15:8+(a.pb||2)+mod(a,msg.skill==='sp_Dragonborn_BreathWeapon'?2:a.casting??3)+(a.innate?1:0)
  const edge=Number(!!sv.dis)-Number(stat===1&&(dodging(t)||!!t.dangerSense&&!unable(t)))
  const p=Math.max(0,Math.min(1,(dc-saveBonus(t,stat)-sv.bonus-1)/20))
  return {...base,edge,percent:sv.fail?100:Math.round((edge===1?1-(1-p)**2:edge===-1?p*p:p)*100),save:true}
 }
 if(!s.attack)return {...base,percent:100,edge:0}
 const edge=Number(!!mode.adv)-Number(!!(mode.dis||a.sap||a.mocked))
 const hit=(a.pb||2)+mod(a,s.level!=null?a.casting??3:0)-2*level(a)
 const p=Math.min(.95,Math.max(.05,(21-armor(t)-blocked+hit)/20))
 return {...base,edge,percent:Math.round(100*(edge===1?1-(1-p)**2:edge===-1?p*p:p))}
}
const postHitSpells=new Set(['ph_searingSmite','ph_wrathfulSmite','ph_thunderousSmite','ph_ensnaringStrike','ph_hailofThorns'])
const attackActions=new Set(['strike','shoot','knock','throw','improvise','unarmed','grapple','trip','push','torchAttack','scepter'])
function weaponChange(a,dm){
 if(dm||!state.turn)return
 if(state.turn!==a.id)return '尚未轮到该角色'
 if(state.changedWeapon||state.acted&&!state.attacked)return '本次攻击没有可用的武器装卸机会'
 state.changedWeapon=true
 if(!state.attacked)state.reservedAttack=true
}
function act(role,{op,id,to,x,z,skill,value,nonce,picks,sense,rank=1,arrived=false}){
  const dm=role==='dm', actor=units.find(u=>u.id===id),target=units.find(u=>u.id===to)
  if(op==='phb'&&dm&&actor?.hero&&!state.pending&&!state.turn&&!state.rolling){
    const x=records.get(value)
    if(!x)return '未收录'
    if(skill==='backgroundStats'&&x.kind==='背景'){
      if(actor.originIncrease||actor.increase)return '背景属性已分配'
      const choices=x.text.split('专长')[0],fields=Array.isArray(picks)?picks:[]
      if(fields.length!==3||fields.some(i=>!Number.isInteger(i)||!attributes[i]||!choices.includes(attributes[i]))||new Set(fields).size<2)return '请从背景对应的属性里选择 +2/+1 或三项 +1'
      if(attributes.some((_,i)=>actor.stats[i]+fields.filter(j=>j===i).length>20))return '不能超过 20'
      actor.originIncrease=fields
      const before=mod(actor,2)
      for(const i of fields)actor.stats[i]++
      const hpGain=(mod(actor,2)-before)*(actor.level||1)
      actor.max+=hpGain;if(actor.hp)actor.hp+=hpGain
      actor.increase=[...new Set(fields)].map(i=>attributes[i]+' +'+fields.filter(j=>j===i).length).join('、')
      log(actor.name+' · '+actor.increase);return
    }
    if(skill==='ancestry'&&['龙族血统','伤害抗性','吐息武器'].includes(x.name)&&['强酸','寒冷','火焰','闪电','毒素'].includes(to)){actor.ancestry=to;log(actor.name+' · 龙族血统 '+to);return}
    if(skill==='choice'){
      if(!checks.flat().includes(to))return '技能无效'
      if(['专精','学者','熟练探险家'].includes(x.name)){
        if(!actor.prof.includes(to))return '先选择已熟练的技能'
        actor.expertise=[...new Set([...(actor.expertise||[]),to])]
      }else actor.prof=[...new Set([...actor.prof,to])]
      log(actor.name+' · '+x.name+' · '+to);return
    }
    if(skill==='group'&&['种族','职业'].includes(x.kind)){
      const tier=rank===2?2:1
      if(x.kind==='职业'){
        actor.level=tier;actor.title=x.group
        const stat=({牧师:4,德鲁伊:4,游侠:4,圣武士:5,魔契师:5,吟游诗人:5,术士:5,法师:3})[x.group]
        if(stat!=null){actor.casting=stat;actor.slotMax=tier===2&&!['圣武士','游侠','魔契师'].includes(x.group)?3:x.group==='魔契师'?tier:2;actor.slots=actor.slotMax}
      }else actor.race=x.group
      for(const f of catalog)if(x.kind===f.kind&&f.group===x.group&&(!f.tier||f.tier<=tier)&&!['天启','龙族飞翼','大型形态','云之远迹','火之燃烧','霜之刺骨','山之翻撞','石之坚韧','岚之暴鸣'].includes(f.name))grant(actor,f.id)
    }else grant(actor,value)
    log(actor.name+' · 获得 '+(skill==='group'?x.group:x.name));return
  }
  if(op==='passive'&&actor?.hero&&controlsUnit(role,actor)&&(actor.resources?.includes(value)||['sap','slow','savage','alert','nonlethal'].includes(value)||traits[actor.title]?.some(t=>t[0]===value))){
    const disabled=actor.disabled??={}
    disabled[value]=!disabled[value]
    if(value==='ph_alert')disabled.alert=disabled[value]
    if(value==='ph_savageAttacker')disabled.savage=disabled[value]
    return
  }
  if(dm&&op==='equivalent'&&actor?.hero&&Object.hasOwn(items,to)){
    const options={club:{name:'短棒',die:4},sword:{name:'长剑',die:8},javelin:{name:'标枪',die:6,normal:6}}
    ;(actor.equivalents??={})[to]=Object.hasOwn(options,value)?options[value]:null
    ;(actor.objectTypes??={})[to]=['穿刺','挥砍','钝击','火焰'].includes(value)?value:'钝击'
    return
  }
  if(op==='reactionPref'){
    if(!actor?.hero||!dm&&role!==id||state.pending||!['oa','shieldSpell','smite','alert'].includes(skill)||!['ask','auto','off'].includes(value))return '无法设置该反应'
    if(skill==='shieldSpell'&&!actor.known.includes(skill))return '未习得该反应'
    actor.reactionPrefs={...actor.reactionPrefs,[skill]:value}
    return
  }
  if(op==='noise'&&dm&&actor?.concealed&&!state.pending)return reveal(actor,'发出声响')
  if(op==='check'){
    if(!actor||(!dm&&role!==id)||!actor.hero&&(!dm||!attributes.includes(value)))return '只能为自己的角色检定'
    const i=checks.findIndex(list=>list.includes(value)),j=attributes.indexOf(value)
    if(i<0&&j<0)return '未知检定'
    if(i>=0)return skillCheck(actor,value,i,target,sense,dm)
    const bonusCover=dm&&target?cover(target,actor,blockers,units):0
    if(j===1&&bonusCover===9)return '全掩护，无法直接指定'
    const save=saving(actor,j,bonusCover)
    if(save.fail)return log(actor.name+' · '+value+'豁免自动失败')
    const bonus=saveBonus(actor,j)+save.bonus+(actor.bless?dice(4):0),roll=rollMode(dice,j===1&&dodging(actor),save.dis,actor)
    return log(actor.name+' · '+value+'豁免'+' '+roll+' + ('+bonus+') = '+(roll+bonus))
  }
  if(op==='chat'||op==='roll'){
    const line=typeof value==='string'?value.trim():''
    if(!line||line.length>200)return '请输入 1 至 200 个字'
    if(op==='roll'||/^[.。]r/i.test(line)){
      const result=rollText(line,dice)
      if(!result)return '格式示例 .rd20+3 或 .r2d6+1，最多 30 颗'
      return log(seats[role]+' · '+result)
    }
    const speaker=dm?actor:units.find(u=>u.id===role)
    const message={id:speaker?.id,text:line,name:dm?'主持人 · '+(speaker?.name||'旁白'):speaker.name}
    if(speaker&&unable(speaker))return '失能期间无法说话'
    if(dm&&speaker?.concealed&&!line.startsWith('耳语：'))reveal(speaker,'说话')
    state.chat??=[]
    state.chat.push(message)
    if(state.chat.length>100)state.chat.shift()
    log({chat:message})
    events.push({speech:message})
    return
  }
  if(op==='endFocus'){
    if(!actor||(!dm&&id!==role)||!actor.focusTurns)return '没有可终止的专注'
    if(state.pending)return '请先完成当前结算'
    endFocus(actor);return log(actor.name+' · 终止专注')
  }
  if(op==='react')return react(role,value,nonce,rank)
  if(state.pending)return '请先处理反应，主持人可以代选'
  if(state.rolling){
    if(op==='swap'&&actor?.alert&&controlsUnit(role,actor)&&!actor.disabled?.alert&&!actor.swapUsed&&actor.reactionPrefs?.alert!=='off'&&actor.initiative!=null&&target?.initiative!=null&&actor!==target&&team(actor)===team(target)&&!unable(actor)&&!unable(target)){
      actor.swapUsed=true;return ask('swap',target,actor)
    }
    if(!dm||op!=='start')return '正在等待主持人确认先攻'
    state.rolling=false;next();return
  }
  if(dm&&scene.relics&&op==='relocate'){
    if(state.moving||state.turn&&skill==='party')return '请在探索时集结队伍，战斗中可单独转场'
    const site=scene.markers.find(m=>m.number===value)
    if(!site||!actor||!['party','single'].includes(skill))return '无效地点'
    const group=skill==='party'?units.filter(u=>u.hero&&!u.gone):[actor]
    const error=relocate(site,group,units,floor,props)
    if(error)return error
    return log((skill==='party'?'队伍':actor.name)+' · 转场')
  }
  if(dm&&op==='area'&&scene.deep==='whorlstone'){
    if(!Number.isInteger(value)||value<1||value>14||!['theme','door','bridge','reset'].includes(skill))return '区域操作无效'
    const gate=state.quest.objects.find(o=>o.id==='gate-'+value)
    const before=state.areas[value]||{}
    const flag=skill==='bridge'?'bridge':themes[value-1]
    if(skill==='door'&&!gate||skill==='bridge'&&value!==14)return '此区域没有对应设施'
    const close=skill==='reset'||skill==='door'&&gate?.open
    if(units.some(u=>u.hp&&!u.gone&&footprint(u).some(c=>props.some(p=>p.x===c.x&&p.z===c.z&&(
      gate&&close&&p.gate===gate.id||p.feature===value&&(skill==='reset'||skill==='theme'&&before[flag]))))))return '该位置有角色'
    if((skill==='reset'||skill==='door')&&gate)gate.open=!close
    if(skill!=='door')state.areas[value]=skill==='reset'?{}:{...before,[flag]:!before[flag]}
    syncGates()
    return log(scene.markers[value-1].name+' · '+({theme:'切换环境',door:gate?.open?'开门':'关门',bridge:'切换桥梁',reset:'恢复环境'})[skill])
  }
  if(dm&&op==='slotCapacity'&&!state.turn&&actor?.hero){
    if(!Number.isInteger(rank)||rank<2||rank>9||!Number.isInteger(value)||value<0||value>4)return '法术位数量无效'
    actor.capacity={...actor.capacity,[rank]:value}
    actor.higher={...actor.higher,[rank]:value}
    return log(actor.name+' · 主持人设置 '+rank+' 环法术位 × '+value)
  }
  if(dm&&training&&op==='sky'&&['day','night','blackout'].includes(value)){
    environment.sky=value;explored.clear();return
  }
  if(dm&&op==='condition'&&actor){
    if(value==='clear'){actor.conditions={};actor.prone=actor.unconscious=false;if(state.turn===id)state.moves=Math.max(0,movementLimit(actor)-state.spent);return}
    if(!Object.hasOwn(effects,value))return '未知状态'
    const c=actor.conditions??={}
    if(has(actor,value)&&value!=='exhaustion'){
      delete c[value]
      if(value==='prone'||value==='unconscious')actor[value]=false
    }else if(value==='exhaustion'){
      c.exhaustion=level(actor)+1
      if(c.exhaustion>=6)actor.hp=0
    }else if(['charmed','frightened','grappled'].includes(value)){
      if(!target||target===actor)return '请选择其他来源'
      if(value==='grappled'&&(dist(actor,target)>1||unable(target)))return '擒抱者须在 5 尺内且能行动'
      c[value]=target.id
    }else{
      if(value==='poisoned'&&(actor.id==='wyrm'||has(actor,'petrified')))return '免疫中毒'
      if(value==='petrified')delete c.poisoned
      c[value]=true
    }
    if(unable(actor)&&actor.focusTurns)endFocus(actor)
    adjustFlight(actor)
    if(state.turn===id)state.moves=Math.max(0,movementLimit(actor)-state.spent)
    return
  }
  if(dm&&op==='reveal'&&road){
    const hide=!units.some(u=>u.goblin&&u.concealed)
    if(state.turn&&hide)return '请先脱离战斗'
    for(const u of units)if(u.goblin){u.concealed=hide;if(hide)u.stealth=dice(12)+14}
    state.quest.checks={}
    state.quest.sprung=!hide
    return
  }
  if(dm&&op==='hp'&&target&&Number.isSafeInteger(value)){
    if(target.gone)return '已离场'

    if(!target.hp&&value>0&&units.some(u=>u.hp&&distance(u,target)===0))return '请先移开占位单位'
    if(value>0&&target.dead)delete target.dead
    hp(target,value)
  }else if(op==='world'&&!state.turn&&(dm||actor?.hero&&actor.id===role&&actor.hp)){
    if(!units.some(u=>u.hero&&u.hp&&!u.gone&&!has(u,'unconscious')))return '没有可行动的角色'
    state.worldTurns=true
    state.round=0
    for(const u of units){
      for(const effect of [u.charm,u.mocked])if(effect)delete effect.until
      u.initiative=(u.hero||team(u)==='party')&&(u.hp||dying(u))&&!u.gone?1:null
      if(u.favorEnd){u.favor=Math.max(0,Math.ceil((u.favorEnd-Date.now())/6000));delete u.favorEnd}
    if(u.focusEnd){u.focusTurns=Math.max(1,Math.ceil((u.focusEnd-Date.now())/6000));delete u.focusEnd}
    }
    next()
    log('进入环境回合模式')
  }else if(dm&&op==='combat'||op==='world'&&state.worldTurns&&(dm||actor?.hero&&actor.id===role)){
    const environmentOnly=state.worldTurns
    state.clockEnd=null;state.worldTurns=false
    if(!state.turn)return initiative(actor)
    state.turn=null;state.round=0;state.worldEnd=Date.now()+6000
    for(const u of units){
      if(dying(u))u.saveAt=Date.now()+6000
      if(u.favor)u.favorEnd=Date.now()+u.favor*6000
      for(const k of ['sap','slow'])if(u[k])u[k+'End']=Date.now()+6000
      delete u.lightAttack;delete u.savageUsed;u.runUp=0
      u.halfStep=false;delete u.dodging;delete u.dashing;delete u.helping}
    for(const u of units)if(u.focusTurns){u.focusEnd=Date.now()+6000*u.focusTurns;scheduleFocus(u)}
    for(const u of units){
      for(const field of ['charm','mocked']){
        if(!environmentOnly)delete u[field]
        else if(u[field]){u[field].until=Date.now()+6000*u[field].ends;expireEffect(u,field)}
      }
      u.reacted=u.shielded=u.disengaged=false;delete u.initiative
    }
    log('自由探索')
  }else if(op==='next'&&state.turn&&(controlsUnit(role,units.find(v=>v.id===state.turn)))){
    const ending=units.find(u=>u.id===state.turn)
    if(ending.laughing)return laughSave(units.find(u=>u.id===ending.laughing),ending,'end')
    next()
  }
  else{
    if(!actor||!actor.hp||actor.unconscious||actor.gone||!controlsUnit(role,actor))return '无法控制该单位'
    if(unable(actor)&&op!=='move')return '失能期间无法执行动作'
    if(['drag','release'].includes(op)){
      if(!target||target.conditions?.grappled!==actor.id)return '没有擒抱该目标'
      if(op==='release'){delete target.conditions.grappled;delete target.grappleDC;if(actor.dragId===to)setDrag(actor)}
      else setDrag(actor,actor.dragId===to?null:target)
      return
    }
    if(actor.dragId&&['jump','climb','flight'].includes(op))return '请先停止拖带'
    const depth=water.get(key(actor))||0
    if(op==='flight'&&(actor.fly||depth)){
      if(depth&&value===undefined&&(actor.altitude||0)<=0)return '请使用 R / F 升降'
      const diving=depth&&(actor.altitude||0)<=0&&(actor.altitude<0||value===-5||!actor.fly)
      if(actor.climbing)return '请先离开墙面'
      if(!dm&&state.turn&&state.turn!==id)return '尚未轮到该单位'
      if(prone(actor)||!speed(actor,!diving))return '当前无法飞行'
      const base=actor.altitude||0
      if(value!==undefined&&value!==5&&value!==-5)return '每次升降 5 尺'
      const delta=value??(base?-base:10)
      const cost=Math.abs(delta)/5
      if(diving&&(base+delta>0||base+delta< -depth))return '已到水面或水底'
      if(!diving&&base+delta<0)return '已在地面'
      if(!dm&&state.turn&&state.spent+(diving?movement(actor,[[actor.x,actor.z]],water).cost:cost)>movementLimit(actor,!diving))return '剩余飞行距离不足'
      const steps=[],fear=sourceOf(actor,'frightened',units)
      for(let i=1;i<=cost;i++){
        const altitude=base+Math.sign(delta)*5*i
        const next={...actor,altitude}
        if(units.some(t=>t!==actor&&t.hp&&!t.gone&&!dist(next,t)))return '该高度已有生物'
        if(footprint(actor).some(c=>props.some(p=>p.collision?.move&&p.x===c.x&&p.z===c.z&&altitude<(p.wallHeight??15))))return '下方有障碍物'
        if(fear&&dist(next,fear)<dist(actor,fear))return '不能主动靠近恐慌来源'
        steps.push([actor.x,actor.z,altitude])
      }
      state.moving={free:dm,id,steps,passed:[],vertical:true}
      continueMove()
      return
    }
    if(actor.laughing&&op!=='move')return '狂笑失能中，无法执行动作'
    if(op==='rest'&&actor.hero){
      if(state.turn)return '战斗中无法休息'
      if(!['short','long'].includes(value))return '休息方式无效'
      const long=value==='long'
      for(const u of units){delete u.charm;delete u.mocked;if(u.focusTurns)endFocus(u)}
      log(long?'全队长休':'全队短休')
      for(const u of units)if(u.knockedUntil&&u.hp){delete u.knockedUntil;u.unconscious=false}
      for(const u of units.filter(u=>u.hero&&u.hp&&!u.dead)){
        restFeatures(u,long)
        delete u.raging;delete u.innate;delete u.reckless;delete u.rageEnd;delete u.innateEnd;delete u.recklessEnd
        for(const k of Object.keys(u.marks||{}))expireMark(u,k)
        if(u.mageArmorEnd)u.mageArmorEnd-=long?28800000:3600000
        delete u.favorEnd;delete u.strideEnd;u.shielded=u.reacted=false;u.favor=0;u.stride=false;u.light=0;u.lit=false;delete u.torchEnd;delete u.litEnd;delete u.savedLight;u.sap=u.slow=false
        if(long){
          if(level(u))u.conditions.exhaustion--
          hp(u,u.max);u.hd=u.level||1;u.slots=u.slotMax||2;u.higher={...u.capacity};u.temp=0;u.mageArmor=false
          if(u.poolMax)u.pool=u.poolMax
          if(u.recovery!=null)u.recovery=true
        }else{
          if(u.hd&&u.hp<u.max){u.hd--;hp(u,Math.max(1,dice(u.hitDie)+mod(u,2)))}
          if(u.recovery&&u.slots<2){u.recovery=false;u.slots++;log('奥术回想 · 恢复一环法术位')}
        }
      }
      return
    }
    if(op==='interact'&&state.quest&&actor.hero){
      if(!dm&&state.turn&&state.turn!==id)return '尚未轮到该单位'
      const obj=state.quest.objects.find(o=>o.id===to)
      if(!obj||needsCheck(obj)||!sight(actor).visible.includes(key({x:Math.round(obj.x),z:Math.round(obj.z)})))return '物品不在视野内'
      return scene.cave?useCaveObject({state,actor,obj,choice:value,log,dice,hp,props,syncGates}):interact(state,actor,to,value,log,dice)
    }
    if(op==='weapon'&&['ranged','melee'].includes(value)){
      if(!dm&&state.turn&&state.turn!==id)return '尚未轮到该单位'
      if(!actor.hero&&!actor.skills.includes(value==='ranged'?'shoot':'strike'))return '没有这组攻击'
      if(actor.weapon===value)return '已切换到该武器'
      if(actor.hero&&!actor.hands[value][0])return '该武器栏为空'
      const error=weaponChange(actor,dm)
      if(error)return error
      actor.weapon=value
      return
    }
    if(op==='ritual'&&actor.hero){
      if(state.turn||!skills[skill]?.ritual||!(actor.skills.includes(skill)||actor.prepared.includes(skill)||actor.ritualBook&&actor.known.includes(skill)))return '无法仪式施法'
      if(skills[skill].focus)beginFocus(actor,skill,skills[skill].focus)
      return log(actor.name+' · 仪式施放'+skills[skill].name+'，额外耗时 10 分钟')
    }
    if(op==='prepare'&&actor.hero){
      if(state.turn)return '战斗中不能调整准备法术'
      if(!actor.known.includes(skill))return '尚未习得'
      if(actor.prepared.includes(skill))actor.prepared=actor.prepared.filter(k=>k!==skill)
      else if(actor.prepared.length<actor.limit)actor.prepared.push(skill)
      else return '准备栏已满，请先移除一个法术'
      return
    }
    if(op==='dual'&&actor.hero){
      if(state.turn&&!dm)return '战斗中不能换装'
      const pair=actor.hands.melee
      if(pair.every(k=>items[k]?.light)){
        for(const k of pair)actor.bag[k]=(actor.bag[k]||0)+1
        actor.hands.melee=[null,null];return
      }
      const bag={...actor.bag}
      for(const k of pair)if(k)bag[k]=(bag[k]||0)+1
      if(!bag.shortsword||!bag.dagger)return '需要短剑和匕首'
      for(const k of ['shortsword','dagger'])if(!--bag[k])delete bag[k]
      actor.hands.melee=['shortsword','dagger'];actor.weapon='melee';actor.bag=bag;return
    }
    if((op==='torch'||op==='item'&&value==='torch')&&actor.hero){
      if(!dm&&state.turn&&state.turn!==id)return '尚未轮到该单位'
      if(actor.torchEnd){extinguish(actor);return}
      if(!actor.bag.torch)return '没有火把'
      actor.savedLight=actor.litEnd?0:actor.light;actor.light=Math.max(40,actor.light||0);actor.lit||=true;actor.torchEnd=Date.now()+3600000
      if(!dm&&!--actor.bag.torch)delete actor.bag.torch
      return log(actor.name+' · 点燃火把，一小时')
    }
    if(op==='item'&&actor.hero){
      if(typeof value!=='string'||!Object.hasOwn(items,value))return '未知物品'
      const item=items[value],bag=actor.bag
      const slot=item.slot==='戒指'?(['左戒','右戒'].find(k=>actor.gear[k]===value)||(!actor.gear.左戒?'左戒':'右戒')):item.slot
      if(item.quest)return '这是冒险物品'
      if(item.hand){
        const pair=actor.hands[item.hand]
        if(state.turn&&!dm){
          if(item.off)return '盾牌不能占用武器切换机会'
          if(!pair.includes(value)&&(!bag[value]||pair[0]||item.two&&pair[1]))return '请先卸下占用的武器，再另行装备'
          if(!pair.includes(value)&&units.some(t=>t.conditions?.grappled===id)&&(pair[1]||item.two))return '手正在擒抱'
          const error=weaponChange(actor,dm)
          if(error)return error
        }
        const store=i=>{if(pair[i])bag[pair[i]]=(bag[pair[i]]||0)+1;pair[i]=null}
        if(pair.includes(value)){store(pair.indexOf(value));return}
        if(!bag[value])return '背包中没有该武器'
        if(item.two||items[pair[0]]?.two){store(0);store(1)}
        const index=item.off?1:0
        store(index);pair[index]=value
        if(!--bag[value])delete bag[value]
        return
      }
      if(slot&&state.turn)return '战斗中不能换装'
      if(slot&&actor.gear[slot]===value){
        delete actor.gear[slot];bag[value]=(bag[value]||0)+1
        return
      }
      if(!bag[value])return '背包中没有该物品'
      if(slot){
        const old=actor.gear[slot]
        if(item.attune&&!items[old]?.attune&&attuned(actor).length>=3)return '同调已满（3/3），请先卸下同调装备'
        if(old)bag[old]=(bag[old]||0)+1
        actor.gear[slot]=value
      }else{
        if(!dm&&state.turn&&(state.turn!==id||state.minor))return '当前无法使用物品'
        const targets=(item.group?units.filter(u=>u.hero):[actor]).filter(u=>u.hp&&u.hp<u.max)
        if(!targets.length)return '无需治疗'
        log(actor.name+' 使用了'+item.name)
        for(const u of targets){hp(u,item.heal);fx(actor,u,'life')}
        if(!dm&&state.turn)state.minor=true
      }
      if((slot||!dm)&&!--bag[value])delete bag[value]
      return
    }
    if(!dm&&state.turn&&state.turn!==id&&!(['castPath','skill'].includes(op)&&skills[skill]?.reaction))return '尚未轮到该单位'
    if(op==='handObject'&&actor.skills.includes('hand')){
      if(!dm&&state.turn&&state.acted)return '本回合已使用动作'
      const o=state.quest?.objects.find(v=>v.id===to)
      if(!o||o.taken||needsCheck(o)||!o.item||!items[o.item]||!sight(actor).visible.includes(key(o)))return '请选择可见且能够移动的物品'
      if(distance(actor,o)>skills.hand.range)return '法师之手最远 30 尺'
      if(items[o.item].lb*(o.count||1)>10)return '法师之手不能承载超过 10 磅的物品'
      if(!Number.isInteger(x)||!Number.isInteger(z)||!floor.has(x+','+z)||!sight(actor).visible.includes(x+','+z)||distance(actor,{x,z})>6||distance(o,{x,z})>6)return '请选择施法者和物品 30 尺内的可见落点'
      Object.assign(o,{x,z})
      if(!dm&&state.turn)state.acted=true
      reveal(actor,'言语施法')
      return log(actor.name+' · 法师之手移动了'+o.name)
    }
    if(op==='disengage'){
      if(!dm&&(!state.turn||state.acted))return '需要可用动作'
      return execute(actor,{free:dm,skill:'disengage',ids:[id]})
    }
    if(!dm&&state.turn&&state.reservedAttack&&['castArea','fireball','handObject'].includes(op))return '已为攻击保留动作'
    if(op==='castPath'||op==='castArea'||op==='fireball'){
      if(op==='fireball')skill='fireball'
      if(!Number.isInteger(rank)||rank<1||rank>9)return '环位无效'
      const s=Object.hasOwn(skills,skill)&&skills[skill]
      if(!s||!actor.hero||!actions(actor).includes(skill))return '未获得这项能力'
      if(!dm&&state.turn===id&&s.level!=null&&(state.quickened&&s.level||actor.metamagic==='quickenedSpell'&&(state.leveled||s.minor||s.reaction)))return '瞬发法术要求本回合未施放有环法术，且原施法时间为动作'
      if(!dm&&s.level&&!(skill==='ph_huntersMark'&&rank===1&&actor.freeMark)&&(!slotsAt(actor,rank)||state.turn===actor.id&&state.casted))return '法术位不足'
      if(!dm&&s.feature){const error=featureError(actor,skill,value,state);if(error)return error}
      const ground=op!=='castPath'
      if(op==='castArea'&&(!s.area||s.area[0]==='splash'))return '需要指定生物'
      if(ground&&(!Number.isSafeInteger(x)||!Number.isSafeInteger(z)||!floor.has(key({x,z}))||!dm&&!sight(actor).visible.includes(key({x,z}))))return '落点不可见'
      if(s.picks&&(!Array.isArray(picks)||picks.length>12||picks.length<1))return '请选目标'
      const ts=ground?[{x,z}]:(s.picks?picks:[to]).map(k=>units.find(t=>t.id===k))
      if(!ground&&ts.some(t=>!t||t.gone||!dm&&!sees(actor,t)))return '目标不可见'
      const route=castingPath(actor,ts,skill==='sp_Dragonborn_BreathWeapon'&&value==='line'?6:rangeOf(actor,skill,s),dm)
      if(!route)return '无法到达能覆盖全部目标的位置'
      if(route.length){
        if(arrived)return '目标已移动'
        if(s.reaction)return '反应无法先移动'
        if(!dm&&state.turn&&(movement(actor,route,water).cost>state.moves||(minorAction(actor,s)?state.minor:state.acted)))return '移动力或动作不足'
        const fear=sourceOf(actor,'frightened',units)
        if(fear&&route.some(([x,z])=>dist({...actor,x,z},fear)<dist(actor,fear)))return '不能靠近恐慌来源'
        state.moving={free:dm,id,steps:route,passed:[],follow:{role,op,id,to,x,z,skill,value,picks,rank}}
        continueMove();return
      }
      if(op==='castPath')return act(role,{op:'skill',id,to,skill,value,picks,rank})
      if(op==='castArea'){
        if(!dm&&state.turn&&state.reservedAttack&&!minorAction(actor,s))return '已切换武器，动作须用于攻击'
        if(!dm&&state.turn&&(minorAction(actor,s)?state.minor:state.acted))return '已消耗动作'
        if(s.level&&(!Number.isInteger(rank)||rank<1||rank>9||!dm&&(!slotsAt(actor,rank)||state.turn===actor.id&&state.casted)))return '法术位不足'
        if(!dm&&s.feature){const err=featureError(actor,skill,value,state);if(err)return err}
        if(!dm&&!s.feature&&(actor.raging||state.turn&&state.surge&&!minorAction(actor,s)))return '当前不能使用魔法动作'
        execute(actor,{free:dm,skill,rank,ids:[id],value,point:{x,z}});return
      }
    }
    if(op==='fireball'&&actor.hero){
      const point={x,z}
      if(!Number.isInteger(x)||!Number.isInteger(z)||!floor.has(key(point))||distance(actor,point)>30||!clear(actor,point)||!dm&&!sight(actor).visible.includes(key(point)))return '请选择 150 尺内可见的落点'
      if(!actor.bag.fireScroll||!dm&&state.turn&&state.acted)return '卷轴或动作不足'
      const level=dm&&Number.isInteger(rank)&&rank>=3&&rank<=9?rank:3
      const damage=dice(6,level+5),height=p=>(heights?.get(key(p))||0)+(p.altitude||0)/5
      const inside=p=>Math.hypot(p.x-x,p.z-z,height(p)-height(point))<=4&&clear(point,p)
      if(!dm){if(!--actor.bag.fireScroll)delete actor.bag.fireScroll;if(state.turn)state.acted=true}
      events.push({blast:point,id});reveal(actor,'火球术')
      log(actor.name+' · 火球术卷轴 '+level+' 环 '+(level+5)+'d6 = '+damage+' 火焰')
      for(const u of units)if(!u.gone&&(u.hp||u.hero&&!u.dead)&&footprint(u).some(c=>inside({...c,altitude:u.altitude}))){
        const shield=cover(point,u,blockers,units)
        if(shield===9)continue
        const n=resist(u,1,15,shield)?Math.floor(damage/2):damage
        hp(u,-n,actor,false,false,'火焰')
      }
      for(const o of [...props,...(state.quest?.objects||[])])if(!o.taken&&!needsCheck(o)&&inside(o)&&(o.flammable||['bunk','bench','barrel','rope','chest','door','wagon'].includes(o.kind||o.id))){
        ;(state.burning??={})[key(o)]=true
      }
      return
    }
    if(op==='climb'){
      if(!Number.isSafeInteger(x)||!Number.isSafeInteger(z)||!speed(actor,false)||prone(actor)||actor.altitude&&!actor.climbing)return '当前不能攀爬'
      const known=dm?null:new Set(sight(actor).seen)
      const steps=climbPath(actor,x,z,props,heights,floor,units)
      if(!steps?.length||known&&steps.some(([x,z])=>!known.has(x+','+z)))return '无法攀至该处'
      const fear=sourceOf(actor,'frightened',units)
      let last=actor
      for(const [x,z,altitude] of steps){
        const dest={...actor,x,z,altitude}
        if(fear&&dist(dest,fear)<dist(last,fear))return '不能靠近恐慌来源'
        last=dest
      }
      if(!dm&&state.turn&&steps.reduce((n,v)=>n+v[3],0)>state.moves)return '剩余移动距离不足'
      state.moving={free:dm,id,steps,passed:[],special:op}
      continueMove()
    }else if(op==='jump'){
      if(!Number.isSafeInteger(x)||!Number.isSafeInteger(z)||!speed(actor,false)||prone(actor)||actor.altitude&&!actor.climbing)return '当前无法跳跃'
      const dx=x-actor.x,dz=z-actor.z,d=Math.hypot(dx,dz),high=value==='high'
      if(!high&&(!d||d>jumpRange(actor))||high&&d>1)return '超出当前跳跃距离'
      const walls=new Map(props.filter(p=>p.collision?.move).map(p=>[key(p),p.wallHeight??15]))
      const h=p=>(heights?.get(key(p))||0)*5
      const dest={...actor,x,z,altitude:walls.get(key({x,z}))||0}
      const rise=h(dest)+dest.altitude-h(actor)-(actor.altitude||0)
      if(!floor.has(key(dest))&&!dest.altitude||!dm&&!sight(actor).seen.includes(key(dest))||units.some(u=>u!==actor&&u.hp&&!u.gone&&!dist(dest,u)))return '落点不可用'
      const fear=sourceOf(actor,'frightened',units)
      if(fear&&dist(dest,fear)<dist(actor,fear))return '不能靠近恐慌来源'
      const feet=high?(d?Math.max(0,rise):highJump(actor)):d*5
      if(high&&(!feet||feet>highJump(actor))||!high&&rise>highJump(actor))return '高度超出跳高能力'
      if(!dm&&state.turn&&feet/5>state.moves)return '剩余移动距离不足'
      let obstacle=0
      if(!high)for(let i=1;i<d*2;i++){
        const t=i/(d*2),p={x:Math.round(actor.x+dx*t),z:Math.round(actor.z+dz*t)}
        if(key(p)!==key(dest)&&key(p)!==key(actor))obstacle=Math.max(obstacle,(walls.get(key(p))||0)+h(p)-h(actor)-(actor.altitude||0)-rise*t)
      }
      if(obstacle>feet/4)return '障碍超过跳远距离的四分之一'
      if(obstacle>0&&rollMode(dice,false,false,actor)+checkBonus(actor,0,'运动')<10){actor.runUp=0;log(actor.name+' · 运动 DC 10 失败，撞上障碍');return}
      state.moving={free:dm,id,steps:[[x,z]],passed:[],special:'jump',cost:feet/5,landing:dest.altitude,high}
      continueMove()
    }else if(op==='move'||op==='approach'){
      if(actor.climbing)return '请用攀爬或跳跃离开墙面'
      if(!speed(actor))return '当前速度为 0'
      const seen=dm?null:sight(actor).seen
      let goal,follow
      if(op==='approach'){
        if(skill){
          if(!['strike','shoot','scepter','knock'].includes(skill)||!target?.hp||target.gone||target===actor||
            !dm&&(!sees(actor,target)||state.turn&&state.acted))return '无法攻击该目标'
          const reach=rangeOf(actor,skill,skills[skill])
          goal=p=>distance(p,target)<=reach&&clear(p,target)&&cover(p,target,blockers,units)!==9
          follow={role,to,skill}
          if(distance(actor,target)<=reach)return act(role,{op:'skill',id,to,skill})
        }else{
          const obj=state.quest?.objects.find(o=>o.id===to)
          if(!obj||obj.taken||needsCheck(obj)||!dm&&!sight(actor).visible.includes(key({x:Math.round(obj.x),z:Math.round(obj.z)})))return '物品不在视野内'
          goal=p=>closeEnough(p,obj)
          if(goal(actor))return
        }
      }else if(seen&&!seen.includes(x+','+z))return '该处尚未探索'
      const route=seen&&(scene.cave||goal)?pathfinder(seen.filter(k=>floor.has(k)),props,heights,water):path
      const steps=route(units,actor,x,z,goal)
      if(!steps?.length)return '无法到达'
      const fear=sourceOf(actor,'frightened',units)
      if(fear&&steps.some(([x,z],i)=>dist({...actor,x,z},fear)<dist(i?{...actor,x:steps[i-1][0],z:steps[i-1][1]}:actor,fear)))return '不能主动靠近恐慌来源'
      if(!dm&&state.turn&&movement(actor,steps,water).cost>state.moves){
        if(!goal)return '剩余移动距离不足'
        follow=null
        while(steps.length&&(movement(actor,steps,water).cost>state.moves||
          units.some(u=>u!==actor&&u.hp&&!u.gone&&!dist({...actor,x:steps.at(-1)[0],z:steps.at(-1)[1]},u))))steps.pop()
        if(!steps.length)return '剩余移动距离不足'
      }
      const bodies=state.quest?.objects.filter(o=>o.id.startsWith('horse'))||[]
      const trigger=actor.hero&&!state.quest?.sprung&&units.some(u=>u.goblin&&u.concealed)?steps.findIndex(([x,z])=>bodies.some(o=>Math.max(Math.abs(o.x-x),Math.abs(o.z-z))<=1)):-1
      if(trigger>=0)steps.splice(trigger+1)
      const blocked=steps.findIndex(([x,z])=>units.some(u=>u.concealed&&u.hp&&u!==actor&&!dist({...actor,x,z},u)))
      if(blocked>=0){steps.splice(blocked);follow=null}
      if(!steps.length)return '无法到达'
      state.moving={free:dm,id,steps,follow,passed:[],trigger:trigger>=0&&steps.length===trigger+1}
      continueMove()
    }else if(op==='skill'&&target&&(skill==='stand'&&prone(actor)&&target===actor||actions(actor).includes(skill)||actor.hero&&(skill==='strike'&&actor.hands.melee[0]||skill==='shoot'&&actor.hands.ranged[0]))){
      const s=skills[skill]
      if(!dm&&state.turn&&state.reservedAttack&&!attackActions.has(skill)&&!minorAction(actor,s)&&!s.instant&&skill!=='stand')return '已切换武器，动作须用于攻击'
      if(!dm&&state.turn&&actor.hero&&['shoot','strike','knock'].includes(skill)&&actor.weapon!==(skill==='shoot'?'ranged':'melee'))return '请先切换到对应武器组'
      if(s.area&&!['splash','self'].includes(s.area[0])||skill==='fireball')return '需要指定地面'
      if(!Number.isInteger(rank)||rank<1||rank>9)return '环位无效'
      if(skill==='offhand'&&!actor.lightAttack)return '先以主手轻型武器攻击'
      if(['push','trip','grapple'].includes(skill)){
        if(skill==='grapple'&&target.conditions?.grappled)return '目标已被擒抱'
        if(target===actor||size(target)>size(actor)+1)return '目标体型不符'
        if(skill==='grapple'&&(actor.hands.melee.filter(Boolean).length+Number(!!items[actor.hands.melee[0]]?.two)+Number(!!actor.torchEnd)+units.filter(u=>u.conditions?.grappled===id).length>=2))return '擒抱需要空手'
      }
      if(['throw','improvise'].includes(skill)&&(!Object.hasOwn(items,value)||!actor.bag[value]&&!Object.values(actor.hands).flat().includes(value)))return '请选择持有的物件'
      if(skill==='stand'){
        if(!speed(actor))return '速度为 0 无法起身'
        const cost=Math.floor(speed(actor)/10)
        if(!dm&&state.turn&&state.moves<cost)return '剩余移动力不足以起身'
        if(!dm&&state.turn){state.moves-=cost;state.spent+=cost}
        s.run({actor});return log(actor.name+' · 起身')
      }
      if(s.healing&&target.nilbogism)return '林布哥只能通过逆转命运恢复生命'
      if(s.requiresSight&&(actor===target||!sees(actor,target)))return '需要可见目标'
      if(skill==='escape'){
        value??=has(actor,'grappled')?'grappled':'restrained'
        if(!['grappled','restrained'].includes(value)||!has(actor,value))return '当前没有该状态'
      }
      if(skill==='aidDying'&&(!target.hero&& !target.knockedUntil||target.dead||target.hp&&!target.knockedUntil||target.stable))return '请选择濒死或被击昏的目标'
      if(skill==='help'){
        if(target===actor)return '请选择其他生物'
        if(team(actor)===team(target)){
          if(!actor.prof?.includes(value))return '请选择你熟练的技能'
        }else value=null
      }
      if(skill==='guidance'&&!checks.flat().includes(value))return '请选择一项技能'
      if(skill==='sneak'||skill==='hide'){
        if(actor.concealed)return '已经躲藏'
        if(units.some(u=>team(u)!==team(actor)&&u.hp&&sees(u,actor)&&cover(u,actor,blockers,units)<5))return '仍在敌人视野内，请先移至遮蔽或掩护后'
      }
      if(skill==='laughter'&&(!target.hero||target.unconscious||target.concealed||!sight(actor).visible.includes(key(target))))return '请指定视野中的冒险者'
      if(!dm&&s.feature){const err=featureError(actor,skill,value,state);if(err)return err}
      if(!dm&&state.turn===id&&s.level!=null&&(state.quickened&&s.level||actor.metamagic==='quickenedSpell'&&(state.leveled||s.minor||s.reaction)))return '本回合不符合瞬发法术条件'
      if(!dm&&s.level!=null&&(actor.raging||state.turn&&state.surge&&!minorAction(actor,s)&&!s.reaction))return '当前不能使用魔法动作'
      if(!dm&&state.turn&&!s.instant&&(s.reaction?actor.reacted:minorAction(actor,s)?state.minor:state.acted))return '本回合已使用该类动作'
      if(s.level&&!(skill==='ph_huntersMark'&&actor.freeMark&&rank===1)&&(!Number.isInteger(rank)||rank<s.level||rank>9||(dm?rank>1&&!actor.capacity?.[rank]&&!slotsAt(actor,rank):!slotsAt(actor,rank)||state.turn===actor.id&&state.casted)))return '所选环级法术位用尽或本回合已消耗法术位'
      if(postHitSpells.has(skill)){
        const h=actor.lastWeaponHit
        if(!h||!state.turn&&h.until<Date.now()||skill==='ph_hailofThorns'&&h.melee||skill.endsWith('Smite')&&!h.melee)return '请在相应武器命中后立即施放'
      }
      if(skill==='lay'&&(!(dm?actor.poolMax:actor.pool)||target.hp===target.max||!Number.isInteger(value)||value<1||value>(dm?actor.poolMax:actor.pool)))return '请检查圣疗池、治疗量和目标生命'
      if(skill==='mageArmor'&&(!target.hero||['mail','leather'].includes(target.gear.护甲)))return '需要未着甲的角色'
      if(!s.range&&actor!==target)return '该能力只能对自身使用'
      if(s.picks&&(!Array.isArray(picks)||picks[0]!==to||(picks.length<1||picks.length>pickCount(s,rank)||skill!=='missile'&&new Set(picks).size!==picks.length)))return '请检查选择数量与重复目标'
      const targets=s.picks?picks.map(id=>units.find(u=>u.id===id)):[target]
      for(const t of new Set(targets)){
        if(!t||t.gone||t!==actor&&t.concealed&&!dm)return '目标不可用'
        if(s.picks&&t.concealed)return '需要看见目标'
        if(actor!==t&&(!clear(actor,t)||cover(actor,t,blockers,units)===9))return '全掩护，无法直接指定'
        if(!sees(actor,t)&&(!s.attack||!dm))return '目标不在视野内'
        if((s.attack||s.harmful||skill==='laughter')&&actor.conditions?.charmed===t.id)return '不能伤害魅惑来源'
        if(t.dead)return '目标已死亡'
        if(!t.hp&&!s.healing&&!(t.hero&&s.attack))return '目标已倒地'
        if(!t.hp&&s.healing&&units.some(u=>u.hp&&distance(u,t)===0))return '请先移开占位单位'
        if(distance(actor,t)>rangeOf(actor,skill,s))return '目标超出范围'
      }
      const protectedTarget=targets.find(t=>t.id===actor.charm?.source)
      if(protectedTarget&&(s.attack||s.harmful||skill==='laughter'))return '魅惑期间不能伤害或攻击魅惑来源'
      attempt(actor,{free:dm,skill,rank,ids:targets.map(t=>t.id),value})
    }else return '操作无效'
  }
  if(!state.pending&&state.turn&&!units.some(u=>u.id===state.turn&&u.hp&&!u.unconscious))next()
}
const nilbogText=entries.nilbog?.split('\n')??[]
for(const [k,label] of Object.entries({scepter:'傻瓜杖',mock:'嘲弄巧言',slip:'迅捷逃逸',sneak:'迅捷逃逸'})){
  const detail=k==='slip'?entries.disengage:k==='sneak'?entries.hide:undefined
  const desc=[nilbogText.find(line=>line.startsWith(label)),detail].filter(Boolean).join('\n')
  if(desc)skills[k].desc=desc
}
const board={training,relics:!!scene.relics,rules:entries,traits,gearText,...map,icons:false,skills:Object.fromEntries(Object.entries(skills).map(([k,{name,range,desc,level,minor,ritual,reaction,picks,scaling,focus,instant,feature,area,saveStat,attack,fixed}])=>[k,{name,range,desc:entries[k]||desc,level,minor,ritual,reaction,picks,scaling,focus,instant,feature,area,saveStat,attack,fixed}]))}
let history=[],reloading=false

function snapshot(owner){
 return {owner,data:structuredClone({state,explored,at:Date.now()})}
}
function restore(record){
 const {state:old,explored:fog,at}=structuredClone(record.data)
  units.splice(0,units.length,...old.units);units.forEach(trainingSlots)
  for(const k of Object.keys(state))delete state[k]
  Object.assign(state,old,{units})
  for(const o of state.quest?.objects||[])if(hiddenRules.has(o.id))o.discovery=hiddenRules.get(o.id)
  syncGates()
  explored.clear()
  for(const [id,tiles] of fog)explored.set(id,tiles)
  if(state.pending)state.pending.nonce=nonce()
  const elapsed=Math.max(0,Date.now()-at)
  if(state.clockEnd)state.clockEnd+=elapsed
  for(const f of state.fields||[])f.until+=elapsed
  for(const u of units){
    for(const k of ['stoneEnd','rageEnd','innateEnd','recklessEnd','torchEnd','litEnd','mageArmorEnd','strideEnd','buffEnd','runUntil','favorEnd','slowEnd','sapEnd','saveAt','wakeAt','knockedUntil'])if(u[k])u[k]+=elapsed
    for(const field of ['charm','mocked'])if(u[field]?.until){u[field].until+=elapsed;expireEffect(u,field)}
    // Undo records may predate the monster's new stat block.
    if(u.id==='nilbog'&&!u.nilbogism)Object.assign(u,nilbogFeatures)
    for(const m of Object.values(u.marks||{}))m.until+=elapsed
    if(u.shieldUntil){u.shieldUntil+=elapsed;expireShield(u)}
    if(u.focusEnd){u.focusEnd+=elapsed;scheduleFocus(u)}
  }
}
if(training)seatParty()
const initial=training?snapshot('dm'):null

function save(){
 const snap=snapshot('dm').data
 return {...snap,explored:[...snap.explored].map(([id,set])=>[id,[...set]]),seats:[...seatsByUser],version:1}
}
function checkpoint(){
 if(!reloading)persist(save())
}
if(saved){
 if(saved.version!==1)throw Error('存档版本不匹配')
 restore({data:{...saved,explored:new Map(saved.explored.map(([id,a])=>[id,new Set(a)]))}})
 environment.sky=state.sky||environment.sky
}
seatParty()
if(training)state.trainingVersion=1
// The ambush starts with successful Hide checks (d20 + 6, total at least 15).
for(const u of units)if(u.concealed)u.stealth??=dice(12)+14
function packet(role,changes=[]){
  const viewer=units.find(u=>u.id===role)
  const fog=role==='dm'?full:viewer?sight(viewer):{visible:[],seen:[],dim:[]}
  const visible=new Set(fog.visible)
  const roster=units.filter(u=>u.hero||controlsUnit(role,u)||viewer&&sees(viewer,u,fog))
  const lenses=training&&role==='dm'?Object.fromEntries(units.map(u=>{
    const f=sight(u,true)
    f.ids=units.filter(t=>sees(u,t,f)).map(t=>t.id)
    return [u.id,f]
  })):undefined
  const quest=state.quest&&{...state.quest,objects:state.quest.objects.filter(o=>!o.taken&&(!needsCheck(o)||role==='dm'&&!hiddenRules.has(o.id))&&visible.has(Math.round(o.x)+','+Math.round(o.z))).map(({discovery,guard,release,unlock,workers,...o})=>o)}
  const shown=id=>roster.some(u=>u.id===id)
  const hidden=units.filter(u=>!shown(u.id))
  if(quest&&role!=='dm')delete quest.checks
  const say=m=>(shown(m.id)?m.name:'主持人')+'：'+m.text
  const logs=state.logs.flatMap(line=>{
    if(line.chat)return role==='lobby'?[]:[say(line.chat)]
    if(line.privateTo)return role==='dm'?[line.detail]:role===line.privateTo?[line.summary]:[]
    return hidden.some(u=>line.includes(u.name))?[]:[line]
  })
  const p=state.pending
  const pending=p&&(controlsUnit(role,units.find(v=>v.id===p.id))?describeChoice(p,shown):{waiting:true})
  const turn=state.turn&&!shown(state.turn)?'unknown':state.turn
  const notice=changes.find(e=>e.notice?.privateTo===role)?.notice.summary
  const filtered=changes.filter(e=>e.blast?visible.has(key(e.blast)):e.notice?false:e.discovery?shown(e.id)&&!!quest?.objects.some(o=>o.id===e.discovery):
    e.speech?shown(e.speech.id):e.steps?shown(e.id)&&(controlsUnit(role,units.find(u=>u.id===e.id))||e.steps.every(([x,z])=>visible.has(x+','+z))):shown(e.from)&&shown(e.to)).map(e=>e.blast&&!shown(e.id)?{blast:e.blast}:e)
  const seen=new Set(fog.seen)
  const known=o=>seen.has(key(o))
  // For the large maps every terrain cell is in floor; blockers sit on top.
  // Only send explored cells. Pack coord, elevation and surface into flat triples.
  const geometry=scene.deep?{tiles:[],walls:[],markers:scene.markers.filter(known)}:scene.cave?{
    ground:map.ground.filter(known),floor:map.floor.filter(k=>seen.has(k)),
    props:map.props.filter(known),lights:map.lights.filter(known),
    markers:scene.relics&&role!=='dm'?[]:(scene.markers||[]).filter(known)
  }:undefined
  if(scene.deep){
    const types=Object.keys(map.colors)
    for(const p of ground)if(known(p))geometry.tiles.push(p.z*1024+p.x,Math.round(p.height*1000),types.indexOf(p.id))
    for(const p of props)if(p.collision.move&&known(p))geometry.walls.push(p.z*1024+p.x)
  }
  const areas=state.areas&&Object.fromEntries(Object.entries(state.areas).filter(([i])=>role==='dm'||known(scene.markers[i-1])))
  if(areas)for(const p of props)if(p.gate&&known(p)){
    const i=Number(p.gate.slice(5))
    areas[i]={...areas[i],open:!p.collision.move}
  }
  return {notice,geometry,state:{...state,fields:state.fields?.filter(f=>visible.has(key(f))).map(({id,x,z,radius})=>({id,x,z,radius})),burning:Object.keys(state.burning||{}).filter(k=>visible.has(k)),areas,lenses,sky:environment.sky,moving:undefined,pending,chat:role==='lobby'?[]:(state.chat||[]).map(say),quest,turn,units:roster,logs,fog,omniscient:role==='dm'},events:filtered}
}
const occupied=()=>[...wss.clients].map(c=>c.role).filter(id=>id&&id!=='dm'&&id!=='lobby')
function broadcast(data){
  const json=JSON.stringify(data)
  for(const c of wss.clients)if(c.role&&c.readyState===1)c.send(json)
}

function join(id,gm){
 if(reloading)return
 let ws=users.get(id)
 if(ws&&gm!==(ws.role==='dm')){leave(id);ws=null}
 if(!ws){
   const last=seatsByUser.get(id)
   const role=gm?'dm':last&&units.some(u=>u.hero&&u.id===last)&&!occupied().includes(last)?last:'lobby'
   ws={role,readyState:1,send:raw=>send(id,JSON.parse(raw))}
   users.set(id,ws);wss.clients.add(ws)
 }
 send(id,{role:ws.role,...packet(ws.role),guide:ws.role==='dm'&&scene.relics?relicGuide:undefined,library:ws.role==='dm'?catalog:undefined,board:scene.cave?{...board,ground:[],floor:[],props:[],lights:[]}:board,occupied:occupied()})
 broadcast({occupied:occupied()})
}
function leave(id){
 const ws=users.get(id)
 if(!ws)return
 users.delete(id);wss.clients.delete(ws)
    if(ws.role&&state.quest?.driver===ws.role)later(()=>{
      if(!reloading&&state.quest.driver===ws.role&&!occupied().includes(ws.role)){
        state.quest.driver=null
        for(const c of wss.clients)if(c.role&&c.readyState===1)c.send(JSON.stringify(packet(c.role)))
        checkpoint()
      }
    },5000)
    if(ws.role)broadcast({occupied:occupied()})

}
function receive(id,msg){
 const ws=users.get(id)
 if(!ws||reloading||!msg||typeof msg.op!=='string'||JSON.stringify(msg).length>2048)return
 const send=data=>ws.send(JSON.stringify(data))
 try{
      if(msg.op==='choose'&&ws.role!=='dm'){
        if(msg.to!=='lobby'&&!units.some(u=>u.hero&&u.id===msg.to))return send({error:'角色不存在'})
        if(occupied().includes(msg.to))return send({error:'该角色已被选择'})
        if(state.quest?.driver===ws.role){
          state.quest.driver=null
          for(const c of wss.clients)if(c!==ws&&c.role&&c.readyState===1)c.send(JSON.stringify(packet(c.role)))
        }
        ws.lastRole=ws.role;ws.role=msg.to

        for(const [k,v] of seatsByUser)if(v===msg.to||k===id)seatsByUser.delete(k)
        if(msg.to!=='lobby')seatsByUser.set(id,msg.to)
        send({role:ws.role,...packet(ws.role)})
        checkpoint()
        return broadcast({occupied:occupied()})
      }
      if(ws.role==='lobby')return send({error:'请先选择角色'})
      if(msg.op==='aim'){
        const a=units.find(u=>u.id===msg.id),t=units.find(u=>u.id===msg.to)
        const result={aim:msg.request,chance:null}
        if(!Number.isSafeInteger(msg.request))return
        if(a&&t&&controlsUnit(ws.role,a))result.chance=preview(a,t,msg,ws.role==='dm')
        return send(result)
      }
      events=[]
      const restart=training&&ws.role==='dm'&&msg.op==='resetTraining'
      const reset=msg.op==='undo'||restart
      if(restart){
        restore(initial);history=[];environment.sky='day';state.trainingVersion=1
      }else if(reset){
        const record=history.at(-1)
        if(!record)return send({error:'已回到最早的战局记录'})
        if(ws.role!=='dm'&&record.owner!==ws.role)return send({error:'上一步由其他人操作，请主持人撤销'})
        restore(record)
        if(training)environment.sky=state.sky||'day'
        history.pop()
        log(seats[ws.role]+' 撤销了上一步')
      }else{
        const record=snapshot(ws.role)
        const error=act(ws.role,msg)
        if(error)return send({error})
        while(state.pending){
          const p=state.pending
          const key=p.kind==='oa'?'oa':p.kind==='shield'?'shieldSpell':null
          const pref=key&&units.find(u=>u.id===p.id)?.reactionPrefs?.[key]
          if(!['auto','off'].includes(pref))break
          react(p.id,pref==='auto',p.nonce)
        }
        if(state.quest?.driver&&!units.find(u=>u.id===state.quest.driver)?.hp)state.quest.driver=null
        history.push(record);if(history.length>100)history.shift()
      }
      refreshGrapples()
      if(training)state.sky=environment.sky
      for(const c of wss.clients)if(c.role&&c.readyState===1)c.send(JSON.stringify({...packet(c.role,events),reset,restart}))
      checkpoint()
    }catch(e){console.error(e);send({error:'操作失败'})}

}
function extinguish(u){
  delete u.torchEnd
  if(!u.litEnd){u.light=u.savedLight||0;u.lit=!!u.light}
  delete u.savedLight
}
function tick(){
  if(reloading)return
  later(tick,250)
  if(state.pending||state.rolling||state.moving||!users.size)return
  const now=Date.now()
  let dirty=false
  if(state.worldTurns&&state.turn&&now>=(state.clockEnd||0)){
    const ending=units.find(u=>u.id===state.turn)
    if(ending?.laughing)laughSave(units.find(u=>u.id===ending.laughing),ending,'end')
    else next()
    dirty=true
  }
  if(!state.turn&&state.fields?.some(f=>f.until<=now)){state.fields=state.fields.filter(f=>f.until>now);dirty=true}
  if(!state.turn&&now>=(state.worldEnd||0)){
    for(const u of units){delete u.savageUsed;delete u.sneakUsed}
    state.worldEnd=now+6000;state.worldRound=(state.worldRound||0)+1;dirty=true
  }
  for(const u of units){
    if(u.wakeAt&&now>=u.wakeAt&&u.stable){hp(u,1);dirty=true}
    if(u.knockedUntil&&now>=u.knockedUntil){delete u.knockedUntil;if(u.hp)u.unconscious=false;dirty=true}
    for(const field of ['mageArmor','stride'])if(u[field+'End']&&now>=u[field+'End']){delete u[field];delete u[field+'End'];dirty=true}
    if(u.torchEnd&&now>=u.torchEnd){extinguish(u);dirty=true}
    if(u.litEnd&&now>=u.litEnd){delete u.litEnd;u.light=u.torchEnd?40:0;u.lit=!!u.torchEnd;dirty=true}
    if(state.turn)continue
    for(const k of ['raging','innate','reckless']){const timer=k==='raging'?'rageEnd':k+'End';if(u[timer]&&now>=u[timer]){delete u[k];delete u[timer];dirty=true}}
    if(u.stoneEnd&&now>=u.stoneEnd){delete u.stoneEnd;delete u.tremor;dirty=true}
    for(const [k,m] of Object.entries(u.marks||{}))if(now>=m.until){expireMark(u,k);dirty=true}
    if(dying(u)&&now>=(u.saveAt??=now+6000)){deathSave(u);dirty=true}
    if(u.runUntil&&now>=u.runUntil){u.runUp=0;delete u.runUntil;dirty=true}
    for(const k of ['sap','slow','favor'])if(u[k+'End']&&now>=u[k+'End']){delete u[k];delete u[k+'End'];dirty=true}
    if(u.buffEnd&&now>=u.buffEnd){
      for(const k of ['dodging','disengaged','dashing','helping','lightAttack','buffEnd'])delete u[k]
      dirty=true
    }
  }
  if(dirty){
    for(const c of wss.clients)if(c.role&&c.readyState===1)c.send(JSON.stringify(packet(c.role)))
    checkpoint()
  }
}
state.worldEnd=Date.now()+6000
later(tick,250)
return {join,leave,receive,save,replicate:checkpoint,close(){
  reloading=true
  for(const timer of timers)clearTimeout(timer)
  timers.clear();users.clear();wss.clients.clear()
}}
}
