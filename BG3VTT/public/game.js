import {team,dist,prone,level,footprint,verticalGap,has,speed,unable} from './tactics.js'
export const kit={
  goggles:{name:'夜视镜',slot:'头部',info:'黑暗视觉 60 尺',icon:'TrueSight',lb:1},
  cloak:{name:'防护斗篷',slot:'披风',info:'AC 和豁免 +1',attune:true,icon:'Defend',lb:1},
  charm:{name:'守护项链',slot:'颈部',info:'豁免 +1',attune:true,icon:'Devotion',lb:1},
  gauntlets:{name:'精准护手',slot:'手部',info:'武器攻击命中 +1',attune:true,icon:'SteelMelee',lb:2},
  boots:{name:'轻步靴',slot:'足部',info:'速度 +5 尺',icon:'SearingArrows',lb:1},
  belt:{name:'旅行腰带',slot:'腰部',info:'普通皮革腰带',icon:'ChestOfGold',lb:1},
  ward:{name:'护身戒指',slot:'戒指',info:'AC +1',attune:true,icon:'Defend',lb:0},
  luck:{name:'幸运戒指',slot:'戒指',info:'属性检定 +1',attune:true,icon:'Bless',lb:0}
}
export const attuned=u=>Object.values(u.gear||{}).filter(k=>kit[k]?.attune)
export const wears=(u,k)=>Object.values(u.gear||{}).includes(k)
export const items={...kit,
  caveBoots:{lb:2,name:'跑跳之靴',slot:'足部',icon:'SearingArrows'},
  caveWand:{lb:1,name:'魔法飞弹魔杖',quest:'魔法物品',icon:'StaffOfSilence'},
  caveVitality:{lb:.5,name:'活力药水',quest:'魔法物品',icon:'PotionRed'},
  caveMap:{lb:0,name:'神秘地图',quest:'物品',icon:'Scroll'},
  caveLightbringer:{lb:4,name:'光明使者',quest:'魔法物品',icon:'SteelMelee'},
  caveDragonguard:{lb:20,name:'龙之守护',quest:'魔法物品',icon:'SteelArmor'},
  caveGauntlets:{lb:2,name:'食人魔力量护手',slot:'手部',icon:'SteelMelee'},
  caveKey:{lb:0,name:'锻砧形铁钥匙',quest:'钥匙',icon:'ChestOfGold'},
  case:{lb:1,name:'空皮革地图匣',icon:'Scroll',quest:'物品'},
  arrows:{lb:0.05,name:'黑羽箭',icon:'SearingArrows',quest:'物品'},
  scrap:{lb:0.1,name:'沾血的碎布',icon:'RobeOfTheMagi',quest:'物品'},
  gold:{lb:0.02,name:'金币',icon:'ChestOfGold',quest:'物品'},
  wood:{lb:4,name:'德鲁伊法器 · 木杖',icon:'StaffOfSilence',hand:'melee',two:true,info:'双手 1d8 钝击'},
  leather:{lb:10,name:'皮甲',icon:'LeatherUpgradeOne',slot:'护甲',info:'AC 11 + 敏捷调整值'},
  shortsword:{light:true,lb:2,name:'短剑',hand:'melee',info:'轻型 · 灵巧 · 1d6 穿刺'},
  fireScroll:{lb:.1,name:'火球术卷轴',info:'选择目标点 · 150 尺 · 半径 20 尺 · 敏捷 DC 15 · 8d6 火焰'},
  torch:{lb:1,name:'火把',info:'点燃或熄灭，明亮 20 尺、微光再延伸 20 尺'},
  sword:{lb:3,name:'长剑',icon:'SteelMelee',hand:'melee',info:'1d8 挥砍 · 削弱'},
  shield:{lb:6,name:'盾牌',icon:'Defend',hand:'melee',off:true,ac:2,info:'AC +2'},
  javelin:{lb:2,name:'标枪',icon:'SearingArrows',hand:'ranged',info:'1d6 穿刺 · 30/120 尺 · 减速'},
  dagger:{light:true,lb:1,name:'匕首',icon:'ClawsOfAttack',hand:'ranged',info:'1d4 穿刺 · 20/60 尺'},
  staff:{lb:4,name:'奥术法器 · 长棍',icon:'StaffOfSilence',hand:'melee',two:true,info:'双手 1d8 钝击'},
  mail:{lb:55,name:'链甲',icon:'SteelArmor',slot:'护甲',info:'AC 16 · 隐匿劣势'},
  robe:{lb:4,name:'长袍',icon:'RobeOfTheMagi',slot:'护甲',info:'普通衣物'},
  emblem:{lb:0,name:'圣徽',icon:'Devotion',quest:'圣武士施法法器'},
  priest:{lb:29,name:'祭司套组',icon:'ChestOfGold',quest:'标准祭司套组'},
  scholar:{lb:22,name:'学者套组',icon:'ChestOfGold',quest:'标准学者套组'},
  tome:{lb:3,name:'法术书',icon:'SpellBookBLS',quest:'六个一环法术'},
  tools:{lb:1,name:'盗贼工具',icon:'ClawsOfAttack',quest:'工具熟练'},
  crowbar:{lb:5,name:'撬棍',icon:'Hammer',quest:'冒险装备'},
  pouch:{lb:1,name:'小包',icon:'ChestOfGold',quest:'容器'},
  clothes:{lb:4,name:'旅行服',icon:'RobeOfTheMagi',quest:'普通衣物'},
  potion:{lb:0.5,name:'治疗药水',icon:'PotionRed',heal:8},
  berry:{name:'神莓',lb:0,heal:1,info:'附赠动作食用，恢复 1 HP'},
  salve:{lb:0.5,name:'草药膏',icon:'HealingSalve',heal:4},
  scroll:{lb:0,name:'群疗卷轴',icon:'ScrollOfHealing',heal:5,group:true}
}
export function burden(u){
  const worn=[...Object.values(u.gear),...Object.values(u.hands).flat()]
  const gear=worn.reduce((n,k)=>n+(items[k]?.lb??0),0)
  const bag=Object.entries(u.bag).reduce((n,[k,count])=>n+items[k].lb*count,0)
  return {gear,bag:+bag.toFixed(2),total:+(gear+bag).toFixed(2),limit:u.stats[0]*15*(u.powerful?2:1)}
}
export const mod=(u,i)=>Math.floor((u.stats[i]-10)/2)
export const sign=v=>v>=0?'+'+v:String(v)
export const gridDistance=dist
export const enabled=(u,id)=>!!u.resources?.includes(id)&&!u.disabled?.[id]
export const armor=u=>Number(enabled(u,'ph_defense')&&['mail','leather'].includes(u.gear?.护甲))+(u.faith?2:0)+(!u.hero?u.armor:(u.gear.护甲==='mail'?16:(u.gear.护甲==='leather'?11:Math.max(u.mageArmor?13:10,u.defense&&!(u.defense===4&&u.hands.melee[1]==='shield')?10+mod(u,u.defense):10))+mod(u,1))+(u.hands.melee[1]==='shield'?2:0)+(u.shielded?5:0)+Number(wears(u,"cloak"))+Number(wears(u,"ward")))
export function attack(u,ranged){
  if(!u.hero)return ranged&&u.rangedAttack?{...u.rangedAttack}:u.meleeAttack?{...u.meleeAttack}:{hit:4,die:u.goblin?6:8,add:u.goblin?2:3,normal:ranged?16:1,range:ranged?64:1}
  const w=u.hands[ranged?'ranged':'melee'][0],add=mod(u,['dagger','shortsword'].includes(w)&&u.stats[1]>u.stats[0]?1:0)
  const [die,normal,range]=({shortsword:[6,1,1],sword:[u.hands.melee[1]?8:10,1,1],wood:[8,1,1],staff:[8,1,1],javelin:[6,6,24],dagger:[4,4,12]})[w]||[0,1,1]
  return {hit:add+u.pb+Number(wears(u,"gauntlets")),die,add,normal,range}
}
export const attributes=['力量','敏捷','体质','智力','感知','魅力']
export const checks=[['运动'],['体操','巧手','隐匿'],[],['奥秘','历史','调查','自然','宗教'],['驯兽','洞悉','医药','察觉','求生'],['欺瞒','威吓','表演','游说']]
export const saveBonus=(u,i)=>(u.stats?mod(u,i):u.goblin?[0,2,0,0,-1,-1][i]:0)+(u.saves?.includes(i)?u.pb:0)+Number(wears(u,"cloak"))+Number(wears(u,"charm"))
export const checkBonus=(u,i,name)=>(u.stats?mod(u,i):0)+(u.prof?.includes(name)?(u.pb||2)*(u.expertise?.includes(name)?2:1):u.jack&&name&&!u.disabled?.cl_Bard_JackofAllTrades?Math.floor(u.pb/2):0)+Number(wears(u,"luck"))-2*level(u)
export const minorAction=(u,s)=>s?.minor||!!(u.metamagic==='quickenedSpell'&&s?.level!=null&&!s.reaction&&!s.instant)
export const rangeOf=(u,k,s)=>{
 if(k==='shoot')return attack(u,true).range
 const r=s.range+(k==='ph_eldritchBlast'&&enabled(u,'ph_eldritchSpear')?6*(u.level||1):0)
 return u.metamagic==='distantSpell'&&s.level!=null&&r>0?(r===1?6:r*2):r
}
export const panels=[['bag','物品栏'],['book','法术书'],['sheet','角色属性']]
export const movementLimit=(u,fly=u.altitude>0&&!u.climbing)=>Math.floor(speed(u,fly)/5)*(u.dashing?2:1)
export const dodging=u=>!!u.dodging&&!unable(u)&&speed(u)>0
export const canEscape=u=>has(u,'grappled')||has(u,'restrained')
export const actions=u=>{
  const attack=!u.hero||!u.weapon?[]:u.weapon==='melee'?[...(u.hands.melee[0]?['strike']:[]),'knock']:u.hands.ranged[0]?['shoot']:[]
  return [...new Set([...attack,...(u.hero?[...(u.torchEnd?['torchAttack']:[]),'aidDying','unarmed','push','trip','grapple','throw','improvise',...(u.hands.melee.length===2&&u.hands.melee.every(k=>items[k]?.light)?['offhand']:[]),...(u.bag.fireScroll?['fireball']:[])]:[]),...u.skills.filter(k=>!u.hero||!u.weapon||k!=='strike'),...(u.prepared||[]).filter(k=>k!=='shieldSpell'),'hide','help',...(canEscape(u)?['escape']:[]),'disengage','dodge','dash'])]
}
export const feet=n=>Number((n*5).toFixed(1))+' 尺'
// 2024 square grid: all eight adjacent squares cost 5 feet.
export function waterTiles(ground){
  const water=new Map(ground.filter(t=>['water','stream'].includes(t.id)).map(t=>[t.x+','+t.z,t.depth??(t.id==='stream'?5:15)]))
  water.difficult=new Set(ground.filter(t=>t.difficult).map(t=>t.x+','+t.z))
  return water
}
function stepWeight(a,water,x,z,diagonal){
  const swim=water?.has(x+','+z)&&!(a.altitude>0)
  const factor=water?.difficult?.has(x+','+z)&&!(a.altitude>0)?2:swim?(a.swim>0?speed(a,false)/a.swim:2):1
  return Math.max(1,Math.round(2*factor)+Number(prone(a))*2+(a.dragCost||0)*2)
}
export function movement(a,steps,water){
  let x=a.x,z=a.z,weight=a.halfStep?1:0
  for(const [i,j] of steps){
    weight+=stepWeight(a,water,i,j,i!==x&&j!==z)
    x=i;z=j
  }
  return {cost:Math.floor(weight/2),halfStep:weight%2===1}
}
export function pathfinder(floor,props,heights,water,{fixedProps=false}={}){
  // The view replaces its geometry on sync. Host-side doors can change in place.
  let cachedWalls,cachedAltitude
  const tiles=new Set(floor)
  const key=(x,z)=>x+','+z
  return (units,a,x,z,goal)=>{
    const altitude=a.altitude||0
    let walls=cachedWalls
    if(!walls||cachedAltitude!==altitude){
      walls=new Set()
      for(const p of props)if(p.collision?.move&&(p.wallHeight??15)>altitude)walls.add(key(p.x,p.z))
      if(fixedProps){cachedWalls=walls;cachedAltitude=altitude}
    }
    const offsets=footprint({...a,x:0,z:0})
    const fits=(i,j)=>offsets.every(o=>tiles.has(key(i+o.x,j+o.z))&&!walls.has(key(i+o.x,j+o.z)))
    if(!goal&&(a.x!==x||a.z!==z)&&!fits(x,z))return
    const grade=(i,j,p,q)=>!heights||a.altitude>0||offsets.every(o=>
      Math.abs((heights.get(key(i+o.x,j+o.z))??0)-(heights.get(key(p+o.x,q+o.z))??0))<=1.75)
    const blocked=new Set(),occupied=new Set()
    for(const u of units){
      if(u.id===a.id||u.id===a.dragId||u.gone||!u.hp||verticalGap(a,u))continue
      for(const cell of footprint(u))for(const off of offsets){
        const i=cell.x-off.x,j=cell.z-off.z
        occupied.add(key(i,j))
        if(!goal&&i===x&&j===z)return
        if(team(u)!==team(a))blocked.add(key(i,j))
      }
    }
    // Dijkstra buckets keep the cheapest route, including around wall corners.
    const queue=[[{i:a.x,j:a.z}]],best=new Map([[key(a.x,a.z),0]])
    for(let cost=0;cost<queue.length;cost++)for(const node of queue[cost]||[]){
      const {i,j}=node
      if(best.get(key(i,j))!==cost)continue
      if(goal?!occupied.has(key(i,j))&&goal({...a,x:i,z:j}):x===i&&z===j){
        const steps=[]
        for(let p=node;p.prev;p=p.prev)steps.push([p.i,p.j])
        return steps.reverse()
      }
      for(const [p,q] of [[i+1,j],[i-1,j],[i,j+1],[i,j-1],[i+1,j+1],[i+1,j-1],[i-1,j+1],[i-1,j-1]]){
        const diagonal=i!==p&&j!==q,k=key(p,q),next=cost+stepWeight(a,water,p,q,diagonal)
        if(a.altitude<0&&(water?.get(k)||0)<-a.altitude)continue
        if(blocked.has(k)||best.get(k)<=next||!fits(p,q)||!grade(i,j,p,q))continue
        if(diagonal&&(!fits(i,q)||!fits(p,j)||!grade(i,j,i,q)||!grade(i,j,p,j)))continue
        best.set(k,next)
        queue[next]??=[]
        queue[next].push({i:p,j:q,prev:node})
      }
    }
  }
}
export const slotsAt=(u,n)=>n===1?u.slots||0:u.higher?.[n]||0
export const ranks=(u,n=1)=>Array.from({length:9},(_,i)=>i+1).filter(i=>i>=n&&(i===1||u.capacity?.[i]||slotsAt(u,i)))
export const pickCount=(s,n)=>s?.picks?s.picks+(s.fixed?0:n-1):0
export const jumpRange=u=>(u.stats?.[0]??10)*(u.runUp>=10?1:.5)/5
export const highJump=u=>Math.max(0,3+(u.stats?mod(u,0):0))*(u.runUp>=10?1:.5)
export function climbPath(a,x,z,props,heights,floor,units){
 const top=new Map(props.filter(p=>p.collision?.move).map(p=>[p.x+','+p.z,p.wallHeight??15]))
 const n=Math.max(Math.abs(x-a.x),Math.abs(z-a.z)),steps=[]
 if(!n||n>600)return
 let last=a,half=a.halfStep?1:0
 for(let i=1;i<=n;i++){
   const p={...a,x:Math.round(a.x+(x-a.x)*i/n),z:Math.round(a.z+(z-a.z)*i/n)}
   const k=p.x+','+p.z
   p.altitude=top.get(k)||0
   if(!floor.has(k)&&!p.altitude||units.some(t=>t.id!==a.id&&!t.gone&&t.hp&&!dist(p,t)))return
   const rise=(heights?.get(k)||0)-(heights?.get(last.x+','+last.z)||0)+(p.altitude-(last.altitude||0))/5
   half+=2
   steps.push([p.x,p.z,p.altitude,2*Math.max(Math.floor(half/2),Math.ceil(Math.abs(rise))),half%2])
   half%=2;last=p
 }
 return steps
}
export const defaultAttack=u=>u.hero?(u.hands[u.weapon||'melee'][0]?(u.weapon==='ranged'?'shoot':'strike'):null):
  u.weapon==='ranged'&&u.skills.includes('shoot')?'shoot':['strike','scepter','shoot'].find(k=>u.skills.includes(k))
