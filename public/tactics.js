export const effects={
 blinded:['目盲','无法看见，攻击劣势，被攻击有优势。'],
 charmed:['魅惑','不能攻击或伤害来源，来源交涉有优势。'],
 deafened:['耳聋','依靠听觉的感知失败。'],
 exhaustion:['力竭','每级 D20 检定 −2、速度 −5 尺，六级死亡。'],
 frightened:['恐慌','看见来源时攻击和属性检定劣势，不可主动接近来源。'],
 grappled:['受擒','速度为零，攻击擒抱者以外的目标有劣势。'],
 incapacitated:['失能','不能行动、反应或说话，失去专注，先攻劣势。'],
 invisible:['隐形','未被看穿时攻击优势、被攻击劣势，先攻优势。'],
 paralyzed:['麻痹','失能且无法移动，力敏豁免失败，近身命中重击。'],
 petrified:['石化','失能且无法移动，力敏豁免失败，伤害抗性，免疫中毒。'],
 poisoned:['中毒','攻击和属性检定劣势。'],
 prone:['倒地','爬行耗费翻倍，攻击劣势，近身受击优势，远处受击劣势。'],
 restrained:['束缚','速度为零，攻击和敏捷豁免劣势，受击有优势。'],
 stunned:['震慑','失能，力敏豁免失败，受击有优势。'],
 unconscious:['昏迷','失能、倒地、无法移动，力敏豁免失败，近身命中重击。']
}
export const has=(u,key)=>!!(u?.conditions?.[key]||(['prone','unconscious'].includes(key)&&u?.[key]))
export const prone=u=>has(u,'prone')||has(u,'unconscious')
export const helpless=u=>['paralyzed','petrified','stunned','unconscious'].some(k=>has(u,k))
export const unable=u=>helpless(u)||has(u,'incapacitated')||u.laughing
export const level=u=>Number(u.conditions?.exhaustion||0)
const owner=u=>u.summoner??u.ownerId??u.summonerId
export const controlsUnit=(role,u)=>!!u&&(role==='dm'||role===u.id||!u.hero&&!!role&&role!=='lobby'&&owner(u)===role)
export const team=u=>u.teamId??(u.hero||owner(u)?'party':'foes')
export const size=u=>u.size??(u.goblin||u.nilbogism?1:2)
// Large creatures occupy a 2x2 square from the north-west anchor.
export const span=u=>size(u)===3?2:1
export function footprint(u){
  const {x,z}=u
  return span(u)===1?[{x,z}]:[{x,z},{x:x+1,z},{x,z:z+1},{x:x+1,z:z+1}]
}
const gap=(a,b,x,y)=>Math.max(0,x-y-span(b)+1,y-x-span(a)+1)
export const verticalGap=(a,b)=>gap(a,b,(a.altitude||0)/5,(b.altitude||0)/5)
export const dist=(a,b)=>Math.max(gap(a,b,a.x,b.x),gap(a,b,a.z,b.z),verticalGap(a,b))
export const speed=(u,fly=u.altitude>0&&!u.climbing)=>['grappled','restrained','paralyzed','petrified','unconscious'].some(k=>has(u,k))?0:
  Math.max(0,(fly?u.fly||0:u.speed??30)+(u.monkSpeed&&!fly&&!['mail','leather'].includes(u.gear?.护甲)&&u.hands?.melee?.[1]!=='shield'?10:0)+(u.stride?10:0)-(u.slow?10:0)-level(u)*5+(u.gear?.足部==='boots'?5:0))
export const sourceOf=(u,key,units)=>units.find(t=>t.id===u.conditions?.[key])
export function rollMode(dice,adv,dis,u){
  let r=dice(20)
  const paired=!!adv!==!!dis
  let other=paired?dice(20):0
  if(u?.halflingLuck){
    if(r===1)r=dice(20)
    else if(other===1)other=dice(20)
  }
  return paired?(adv?Math.max:Math.min)(r,other):r
}
export function saving(u,stat,cover=0){
  return {fail:stat<=1&&helpless(u),dis:stat===1&&has(u,'restrained'),bonus:(stat===1?cover:0)-level(u)*2}
}
export const coverNames={0:'无遮蔽',2:'半掩护 +2',5:'¾ 掩护 +5',9:'全掩护'}
// Inset both ends slightly. A line running flush with a wall is not a firing gap.
const corners=[[-.46,-.46],[.46,-.46],[.46,.46],[-.46,.46]]
function at(p,[dx,dz]){return {x:p.x+dx,z:p.z+dz,altitude:p.altitude||0}}

// Segment against each occupied square. Reject corner-only contact unless the
// same point is pinched between two solid squares.
function lineGrade(a,b,blocks){
  const dx=b.x-a.x,dz=b.z-a.z
  let grade=0,touches
  for(const p of blocks){
    let near=0,far=1
    if(dx){
      const mid=(p.x-a.x)/dx,r=.5/Math.abs(dx)
      near=Math.max(near,mid-r);far=Math.min(far,mid+r)
    }else if(Math.abs(a.x-p.x)>.5)continue
    if(dz){
      const mid=(p.z-a.z)/dz,r=.5/Math.abs(dz)
      near=Math.max(near,mid-r);far=Math.min(far,mid+r)
    }else if(Math.abs(a.z-p.z)>.5)continue
    if(near>far+1e-8)continue
    const height=4+a.altitude+(b.altitude-a.altitude)*(near+far)/2
    if(height>p.top||height<p.bottom)continue
    if(far-near<1e-8){
      if(p.grade===9){
        const t=Math.round(near*1e7)
        if(touches?.has(t))return 9
        ;(touches??=new Set()).add(t)
      }
      continue
    }
    if(p.grade===9)return 9
    grade=Math.max(grade,p.grade)
  }
  return grade
}
export function traceCover(a,b,props,units=[],vision=false){
  if(span(a)>1||span(b)>1){
    let best
    for(const origin of footprint(a))for(const end of footprint(b)){
      const shot=traceSingle({...a,...origin},{...b,...end},props,units,vision)
      if(!best||shot.bonus<best.bonus)best=shot
    }
    return best
  }
  return traceSingle(a,b,props,units,vision)
}
function traceSingle(a,b,props,units,vision){
  const blocks=[]
  const minX=Math.min(a.x,b.x),maxX=Math.max(a.x,b.x),minZ=Math.min(a.z,b.z),maxZ=Math.max(a.z,b.z)
  const between=p=>p.x>=minX&&p.x<=maxX&&p.z>=minZ&&p.z<=maxZ&&
    !(a.x===p.x&&a.z===p.z)&&!(b.x===p.x&&b.z===p.z)
  for(const p of props)if(between(p)){
    const grade=vision||p.collision?.sight?9:p.cover||0
    if(grade)blocks.push({x:p.x,z:p.z,grade,top:p.wallHeight??(grade===9?15:5),bottom:0})
  }
  for(const p of units){
    if(!p.hp||p.gone||p.id&&(p.id===a.id||p.id===b.id)||team(p)===team(b)&&size(p)<=size(b))continue
    for(const cell of footprint(p))if(between(cell)){
      blocks.push({...cell,grade:2,bottom:p.altitude||0,top:(p.altitude||0)+span(p)*5})
    }
  }
  const start=at(a,[0,0]),end=at(b,[0,0])
  const straight={bonus:0,from:start,to:end,blocked:0}
  if(!blocks.length)return straight
  const center=lineGrade(start,end,blocks)
  if(vision&&center!==9)return straight
  let best={...straight,bonus:9,blocked:4},shortest=Infinity
  for(const origin of corners){
    const from=at(a,origin)
    let blocked=0,partial=0,to,short=Infinity
    for(const point of corners){
      const target=at(b,point),grade=lineGrade(from,target,blocks)
      if(grade===9){blocked++;continue}
      if(vision)return straight
      partial=Math.max(partial,grade)
      const length=(from.x-target.x)**2+(from.z-target.z)**2
      if(length<short){short=length;to=target}
    }
    if(!to)continue
    const bonus=Math.max(partial,blocked===3?5:blocked?2:0)
    if(bonus<best.bonus||bonus===best.bonus&&(blocked<best.blocked||blocked===best.blocked&&short<shortest)){
      best={bonus,blocked,from,to};shortest=short
    }
  }
  if(center<=best.bonus)return {...straight,bonus:best.bonus,blocked:best.blocked}
  return best
}
export const cover=(a,b,props,units)=>traceCover(a,b,props,units).bonus
export function attackMode(a,b,unseen,hidden,afraid){
  const close=dist(a,b)<=1
  return {
    dis:unseen||afraid||has(a,'poisoned')||has(a,'restrained')||prone(a)||prone(b)&&!close||
      has(a,'grappled')&&a.conditions.grappled!==b.id,
    adv:hidden||!!b.reckless||!!b.marks?.guided||!!b.marks?.outlined||helpless(b)||has(b,'restrained')||prone(b)&&close,
    critical:close&&(has(b,'paralyzed')||has(b,'unconscious'))
  }
}
