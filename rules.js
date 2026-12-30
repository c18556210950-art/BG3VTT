import {buildSkills} from './phb.js'
import {level,rollMode,has} from './public/tactics.js'
import {enabled,checkBonus,armor,attack,sign,mod} from './public/game.js'
const first={hero:true,level:1,pb:2,slots:2,hd:1,temp:0,sight:600,light:0,speed:30}
const alert=['警觉','先攻加熟练加值，掷先攻后可与自愿盟友交换顺序。']
const tough=['强健','每级额外 2 HP，已计入。']
const dwarf=[
  ['矮人韧性','毒素伤害抗性，对抗中毒的豁免有优势，由主持人裁定。'],
  ['矮人坚韧','每级额外 1 点生命，已计入。'],
  ['石中精妙','接触石面时可用附赠动作获得 60 尺震颤感知，持续 10 分钟，每长休 2 次，由主持人裁定。']
]
export const nilbogFeatures={
  nilbogism:true,reversal:true,stealthBonus:6,
  meleeAttack:{hit:4,die:6,add:2,normal:1,range:1},
  skills:['scepter','mock','laughter','hand','slip','sneak']
}
export const cast = {
  sun:{...first,name:'布伦',title:'圣武士',background:'士兵',race:'矮人',languages:'通用语、矮人语、地精语',
    dark:120,weapon:'melee',max:13,hitDie:10,stats:[16,10,15,8,12,14],increase:'力量 +1，体质 +2',casting:5,saves:[4,5],
    prof:['运动','威吓','洞悉','游说'],training:'简易及军用武器、全部护甲、盾牌、骰子组',
    traits:[['圣疗','圣疗池 5 点 · 附赠动作 · 触及'],['施法','魅力施法 · 准备 2 道一环法术'],['野蛮攻击者','每回合一次，武器命中时可掷两组武器伤害骰取高。'],['武器精通','长剑削弱，标枪减速。'],...dwarf],
    savage:true,mastery:{sword:'sap',javelin:'slow'},skills:['lay'],pool:5,poolMax:5,known:['heal','favor','bless','faith','detect'],prepared:['heal','favor'],limit:2,
    hands:{melee:['sword','shield'],ranged:['javelin',null]},gear:{护甲:'mail'},bag:{javelin:5,emblem:1,priest:1,gold:59}},
  moon:{...first,name:'伊芙琳',title:'法师',background:'罪犯',race:'高等精灵',languages:'通用语、精灵语、龙语',
    dark:60,weapon:'melee',max:8,hitDie:6,stats:[8,14,14,17,12,10],increase:'敏捷 +1，智力 +2',casting:3,saves:[3,4],
    prof:['巧手','隐匿','奥秘','调查','察觉'],training:'简易武器、盗贼工具',alert:true,recovery:true,
    ritualBook:true,traits:[alert,['仪式专家','法术书中的仪式法术无需准备即可按仪式施放。'],['奥术回想','每长休一次，短休结束时可恢复一个一环法术位。'],['高等精灵血统','额外戏法为魔法伎俩，使用智力。敏锐感官提供察觉熟练。'],['精类血统与出神','对抗魅惑的豁免有优势，魔法不能使你入睡，出神 4 小时完成长休。']],
    skills:['bolt','light','hand','trick'],known:['missile','mageArmor','falseLife','shieldSpell','detect','languages'],prepared:['missile','mageArmor','falseLife','shieldSpell'],limit:4,
    hands:{melee:['staff',null],ranged:['dagger',null]},gear:{护甲:'robe'},bag:{dagger:3,tome:1,scholar:1,tools:1,crowbar:1,pouch:2,clothes:1,gold:21}},
  dawn:{...first,name:'莱娅',title:'牧师',background:'农夫',race:'人类',languages:'通用语、天界语、矮人语',
    dark:0,weapon:'melee',max:12,hitDie:8,stats:[14,12,14,10,17,8],increase:'体质 +1，感知 +2',casting:4,saves:[4,5],
    prof:['驯兽','自然','洞悉','医药','察觉'],training:'简易及军用武器、全部护甲、盾牌、木匠工具',alert:true,
    traits:[['神圣职阶 · 守护者','获得军用武器和重甲训练。'],tough,alert,['足智多谋','长休后获得英雄激励，由主持人记录。']],
    skills:['light','guidance','thaumaturgy'],known:['heal','word','bless','faith','detect'],prepared:['heal','word','bless','faith'],limit:4,
    hands:{melee:['sword','shield'],ranged:['javelin',null]},gear:{护甲:'mail'},bag:{emblem:1,priest:1,javelin:2,gold:9}},
  grove:{...first,name:'苔岩',title:'德鲁伊',background:'农夫',race:'矮人',languages:'通用语、矮人语、木族语、德鲁伊语',
    dark:120,weapon:'melee',max:13,hitDie:8,stats:[10,14,14,12,17,8],increase:'体质 +1，感知 +2',casting:4,saves:[3,4],
    prof:['驯兽','自然','察觉','求生'],training:'简易及军用武器、轻中甲、盾牌、草药工具、木匠工具',
    traits:[['原初职阶 · 守望者','获得军用武器和中甲训练。'],['德鲁伊语','可留下隐秘信息，动物交谈始终准备。'],tough,...dwarf],
    skills:['guidance','wisp','animals'],known:['heal','word','stride','detect'],prepared:['heal','word','stride','detect'],limit:4,
    hands:{melee:['wood',null],ranged:['dagger',null]},gear:{护甲:'leather'},bag:{dagger:2,potion:1,gold:10}},
  guard: {name:'灰烬守卫', max:36, armor:13, skills:['strike','nova']},
  imp:   {name:'骷髅卫兵', max:10, armor:11, skills:['strike']},
  rat:   {name:'骷髅剑士', max:10, armor:11, skills:['strike']}
}
// Optional: cast.guard.model = {url:'/models/guard.glb', scale:0.012, yaw:0}
// Optional: buildings.altar = {url:'/models/shrine.glb', scale:0.6}
export const buildings = {}
function attackRoll(dice,log,unseen,other=false,advantage=false,actor){
  if(actor?.halflingLuck)return rollMode(dice,advantage,unseen||other,actor)
  const first=dice(20)
  if(!!(unseen||other)===!!advantage)return first
  const second=dice(20)
  if(advantage){log('攻击优势 ['+first+', '+second+'] → '+Math.max(first,second));return Math.max(first,second)}
  log(('攻击劣势')+' ['+first+', '+second+'] → '+Math.min(first,second))
  return Math.min(first,second)
}
function weapon(ranged,nonlethal=false,kind=''){
  return ({free,actor,target,hp,fx,dice,log,distance,unseen,hit,mode,shield,value})=>{
    const off=kind==='offhand',improvised=['throw','improvise'].includes(kind)
    const w=attack(off?{...actor,hands:{...actor.hands,melee:[actor.hands.melee[1],actor.hands.melee[0]]}}:actor,ranged)
    if(off&&!enabled(actor,'ph_twoWeaponFighting'))w.add=Math.min(0,w.add)
    if(kind==='torch')Object.assign(w,{hit:mod(actor,0)+actor.pb,die:0,add:0,normal:1})
    if(kind==='unarmed'){
      const add=mod(actor,actor.martial&&actor.stats[1]>actor.stats[0]?1:0)
      Object.assign(w,{hit:add+actor.pb,die:enabled(actor,'ph_unarmedFighting')?(actor.hands.melee.some(Boolean)?6:8):actor.martial?6:actor.brawler?4:0,add})
    }
    if(actor.marks?.shillelagh&&['staff','wood'].includes(actor.hands?.melee?.[0])&&!ranged)Object.assign(w,{die:8,add:mod(actor,actor.casting),hit:actor.pb+mod(actor,actor.casting)})
    if(improvised){
      const equivalent=actor.equivalents?.[value]
      const add=mod(actor,0)
      Object.assign(w,{hit:add+(equivalent?actor.pb:0),die:equivalent?.die||4,add,normal:kind==='throw'?(equivalent?.normal||4):1})
      log('临时武器 · '+(equivalent?.name||actor.objectTypes?.[value]||'钝击'))
      if(kind==='throw'&&!free){
        if(actor.bag[value]){if(!--actor.bag[value])delete actor.bag[value]}
        else for(const hand of Object.values(actor.hands)){const i=hand.indexOf(value);if(i>=0){hand[i]=null;break}}
      }
    }
    if(ranged&&enabled(actor,'ph_archery')&&!['dagger','javelin'].includes(actor.hands?.ranged?.[0]))w.hit+=2
    if(!kind&&!ranged&&enabled(actor,'ph_dueling')&&actor.hands?.melee[0]&&actor.hands.melee[0]!=='staff'&&(!actor.hands.melee[1]||actor.hands.melee[1]==='shield'))w.add+=2
    if(ranged&&enabled(actor,'ph_thrownWeaponFighting')&&['dagger','javelin'].includes(actor.hands?.ranged?.[0]))w.add+=2
    w.hit-=(actor.marks?.bane?dice(4):0)+(target.marks?.bladeWard?dice(4):0)
    w.hit+=(actor.bless?dice(4):0)-2*level(actor)
    const mastery=(!kind||kind==='offhand')&&actor.mastery?.[actor.hands[ranged?'ranged':'melee'][off?1:0]]
    const disadvantage=mode.dis||distance(actor,target)>w.normal||actor.mocked||actor.sap
    const extra=actor.goblin&&mode.adv&&!disadvantage
    const roll=attackRoll(dice,log,mode.dis,disadvantage,mode.adv,actor)
    actor.sap=false;delete actor.mocked
    fx(actor,target,ranged||kind==='throw'?'arc':kind==='torch'?'bolt':'steel')
    log('攻击 '+roll+' '+sign(w.hit)+' 对 AC '+(armor(target)+shield))
    if(!free&&ranged&&actor.hero){
      const k=actor.hands.ranged[0]
      if(actor.bag[k]){if(!--actor.bag[k])delete actor.bag[k]}
      else actor.hands.ranged[0]=null
    }
    if(roll===1||roll!==20&&roll+w.hit<(armor(target)+shield))return log('未命中')
    const damage=()=>!w.die?1:enabled(actor,'ph_greatWeaponFighting')&&!ranged&&w.die>=8&&!actor.hands?.melee?.[1]?Array.from({length:roll===20||mode.critical?2:1},()=>Math.max(3,dice(w.die))).reduce((a,b)=>a+b):dice(w.die,roll===20||mode.critical?2:1)
    const savage=actor.savage&&!actor.disabled?.savage&&!actor.savageUsed&&w.die
    if(savage){actor.savageUsed=true;log('野蛮攻击者 · 本回合武器伤害掷两次取高')}
    const n=Math.max(0,(savage?Math.max(damage(),damage()):damage())+w.add+(actor.favor&&w.die?dice(4,roll===20||mode.critical?2:1):0))
    let bonus=extra?dice(4,roll===20||mode.critical?2:1):0
    if(actor.raging&&!ranged&&kind!=='throw'&&w.add===mod(actor,0))bonus+=2
    if(actor.id&&(target.marks?.hunt?.source===actor.id||target.marks?.hex?.source===actor.id))bonus+=dice(6,roll===20||mode.critical?2:1)
    if(actor.sneakAttack&&!actor.sneakUsed&&mode.adv&&!disadvantage&&['dagger','shortsword'].includes(actor.hands?.[ranged?'ranged':'melee']?.[0])){bonus+=dice(6,roll===20||mode.critical?2:1);actor.sneakUsed=true;log('偷袭')}
    if(bonus)log('额外伤害 +'+bonus)
    hit({weaponHit:true,melee:!ranged&&kind!=='throw',damage:n+bonus,total:roll+w.hit,critical:roll===20||mode.critical,nonlethal,mastery})
  }
}
// All temporary HP sources use the same keep-higher policy.
function grantTemp(target,amount,log){
  const before=target.temp||0
  target.temp=Math.max(before,amount)
  log(target.name+' · 临时生命 '+before+' → '+target.temp+'（掷得 '+amount+'，取较高值）')
}
function healing(name,range,die,minor=false){
  return {level:1,name,range,minor,scaling:true,healing:true,desc:'恢复 2d'+die+' + 施法属性调整值点生命。',run({actor,target,dice,hp,fx,rank=1}){
    fx(actor,target,'life');hp(target,dice(die,2*rank)+mod(actor,actor.casting))
  }}
}
function spellAttack(name,range,die,desc,color){
  return {level:0,name,range,desc,attack:true,run({actor,target,dice,fx,log,unseen,hit,distance,mode,shield}){
    const bonus=actor.pb+mod(actor,actor.casting)-2*level(actor)+(actor.bless?dice(4):0)
    const roll=attackRoll(dice,log,mode.dis,actor.mocked||actor.sap,mode.adv,actor)
    actor.sap=false;delete actor.mocked;fx(actor,target,color);log('法术攻击 '+roll+' '+sign(bonus))
    if(roll===20||roll!==1&&roll+bonus>=(armor(target)+shield))hit({damage:dice(die,roll===20||mode.critical?2:1),total:roll+bonus,critical:roll===20||mode.critical})
    else log('未命中')
  }}
}
const utility=(name,range,desc,level=0,extra={})=>({name,range,desc,level,...extra,run({log}){log(name+' · 由主持人裁定效果')}})
function hide({actor,dice,log,afraid}){
  const bonus=actor.stealthBonus!=null?actor.stealthBonus-2*level(actor):checkBonus(actor,1,'隐匿')
  const roll=rollMode(dice,false,has(actor,'poisoned')||afraid||actor.gear?.护甲==='mail',actor)
  actor.stealth=roll+bonus
  actor.concealed=actor.stealth>=15
  log(actor.name+' · 隐匿 '+roll+' '+sign(bonus)+' = '+actor.stealth+' / DC 15 · '+(actor.concealed?'成功':'失败'))
}
export const skills = {
  aidDying:{name:'急救',range:1,healing:true,desc:'协助动作，感知（医药）DC 10，稳定濒死者或唤醒被击昏者。',run({actor,target,stabilize,dice,log,afraid}){
    const total=rollMode(dice,false,afraid||has(actor,'poisoned'),actor)+checkBonus(actor,4,'医药')+(actor.guidedSkill==='医药'?dice(4):0)
    log(actor.name+' · 急救 '+total+' / DC 10')
    if(total>=10){
      if(target.hp){target.unconscious=false;delete target.knockedUntil}
      else stabilize(target)
    }
  }},
  torchAttack:{name:'火把攻击',range:1,attack:true,desc:'简易近战武器，命中造成 1 点火焰伤害。',run:weapon(false,false,'torch')},
  unarmed:{name:'徒手打击',attack:true,range:1,desc:'力量攻击，命中造成 1 + 力量调整值钝击。',run:weapon(false,false,'unarmed')},
  offhand:{name:'副手攻击',minor:true,attack:true,range:1,desc:'先用轻型武器攻击，再用另一把轻型武器攻击。伤害只加负调整值。',run:weapon(false,false,'offhand')},
  improvise:{name:'临时武器',range:1,attack:true,desc:'选择物品近战，默认无熟练，1d4。',run:weapon(false,false,'improvise')},
  throw:{name:'投掷物件',range:12,attack:true,desc:'临时投掷，常规 20 尺，最大 60 尺。',run:weapon(false,false,'throw')},
  fireball:{name:'火球术卷轴',range:30,desc:'选择一点，半径 20 尺球体内敏捷豁免 DC 15，8d6 火焰，成功减半。'},
  ...Object.fromEntries([['push','推开 5 尺'],['trip','推倒'],['grapple','擒抱']].map(([k,name])=>[k,{name,range:1,harmful:true,desc:'目标选择力量或敏捷豁免，对抗 8 + 力量调整值 + 熟练。',run({ask,actor,target}){ask('contest',target,actor,{maneuver:k,dc:8+mod(actor,0)+actor.pb})}}])),

  hide:{name:'躲藏',range:0,desc:'掷敏捷（隐匿），DC 15。需要脱离敌方视线。',run:hide},
  help:{name:'协助',range:1,desc:'选择 5 尺内的敌人，让队友下一次攻击它获得优势。选择队友则协助其进行你熟练的技能检定。',run({actor,target,value}){
    actor.helping={id:target.id,skill:value||null}
  }},
  escape:{name:'结束擒抱',range:0,desc:'消耗动作，使用运动或体操中较高的加值尝试挣脱受擒或束缚。',run({actor,value,escape}){escape(actor,value)}},
  disengage:{name:'撤离',range:0,desc:'本回合移动不引发借机攻击。',run({actor}){actor.disengaged=true}},
  dodge:{name:'回避',range:0,desc:'直到下回合开始，看得见的攻击者攻击你有劣势，敏捷豁免有优势。失能或速度为零时失效。',run({actor}){actor.dodging=true}},
  dash:{name:'疾走',range:0,desc:'本回合额外获得等于当前速度的移动距离。',run({actor}){actor.dashing=true}},
  scepter:{name:'傻瓜杖',range:1,attack:true,run:weapon(false)},
  mock:{name:'嘲弄巧言',range:12,harmful:true,requiresSight:true,audible:true,run({actor,target,ask,fx}){
    fx(actor,target,'arc')
    ask('mock',target,actor)
  }},
  slip:{name:'迅捷逃逸 · 撤离',minor:true,range:0,run({actor}){actor.disengaged=true}},
  sneak:{name:'迅捷逃逸 · 躲藏',minor:true,range:0,run:hide},
  stand:{name:'起身',range:0,desc:'消耗一半速度',run({actor}){actor.prone=false;if(actor.conditions)delete actor.conditions.prone}},
  laughter:{name:'塔莎狂笑术',range:6,verbal:true,desc:'随意施法 · 感知豁免 DC 12 · 专注，至多 1 分钟',run({actor,target,save,fx}){
    fx(actor,target,'arc');save(actor,target,'initial')
  }},
  shieldSpell:{level:1,reaction:true,name:'护盾术',range:0,desc:'反应 · 被命中或成为魔法飞弹目标时，AC +5 并免疫魔法飞弹，直到自己下回合开始。'},
  knock:{attack:true,name:'击昏',range:1,desc:'近战攻击，致命时保留 1 HP 并昏迷。',run:weapon(false,true)},
  strike:{attack:true,name:'近战攻击',range:1,run:weapon(false)},
  shoot:{attack:true,name:'投射攻击',range:16,run:weapon(true)},
  lay:{healing:true,name:'圣疗',minor:true,range:1,desc:'附赠动作，消耗治疗池恢复生命。5 点也可用于解毒。',run({free,actor,target,value,hp,fx}){
    const n=Math.min(value||actor.pool,target.max-target.hp,free?actor.poolMax:actor.pool)
    if(!free)actor.pool-=n
    hp(target,n);fx(actor,target,'life')
  }},
  heal:healing('疗伤术',1,8),
  word:healing('治愈真言',12,4,true),
  guidance:{level:0,name:'神导术',range:1,focus:10,run({target,value}){target.guidedSkill=value}},
  thaumaturgy:utility('奇术',6,'创造微小神迹。'),
  animals:utility('动物交谈',0,'与野兽交流 10 分钟。',1,{ritual:true}),
  favor:{level:1,name:'神恩',minor:true,range:0,desc:'附赠动作，1 分钟内武器命中额外 1d4 光耀。',run({actor}){actor.favor=10}},
  bless:{level:1,name:'祝福术',range:6,scaling:true,picks:3,focus:10,run(){}},
  faith:{level:1,name:'虔诚护盾',minor:true,range:12,focus:100,run(){}},
  bolt:spellAttack('火焰箭',24,10,'远程法术攻击，命中造成 1d10 火焰伤害。','bolt'),
  wisp:spellAttack('星光微灵',12,8,'远程法术攻击，命中造成 1d8 光耀伤害。发光和限制隐形由主持人处理。','arc'),
  light:{level:0,name:'光亮术',range:1,desc:'以目标携带物为光源，明亮 20 尺，再延伸 20 尺微光。',run({actor,target,units}){
    for(const u of units)if(u.lit===actor.id||u.lit===true&&actor.id==='moon'){u.light=u.torchEnd?40:0;u.lit=!!u.torchEnd;delete u.litEnd}
    target.light=40;target.lit=actor.id;target.litEnd=Date.now()+3600000
  }},
  hand:utility('法师之手',6,'操控最多 10 磅的物体，持续 1 分钟。'),
  trick:utility('魔法伎俩',2,'高等精灵戏法，产生小型魔法效果。'),
  missile:{harmful:true,level:1,name:'魔法飞弹',range:24,scaling:true,picks:3,desc:'逐枚选择可见目标，可重复。三枚同时命中，各造成 1d4+1 力场伤害。',run({actor,targets,dice,fx,log,hits}){
    const groups=new Map()
    targets.forEach((t,i)=>{
      if(!groups.has(t))groups.set(t,[])
      groups.get(t).push(dice(4)+1)
      fx(actor,t,'arc',undefined,i-1)
    })
    hits([...groups].map(([t,rolls])=>{
      log(t.name+' · 飞弹 ×'+rolls.length+'（'+rolls.join(' + ')+'）')
      return {id:t.id,h:{damage:rolls.reduce((a,b)=>a+b),missile:true}}
    }))
  }},
  mageArmor:{level:1,name:'法师护甲',range:1,desc:'未穿甲目标基础护甲变为 13 + 敏捷调整值，持续 8 小时。',run({target}){target.mageArmor=true;target.mageArmorEnd=Date.now()+28800000}},
  falseLife:{scaling:true,level:1,name:'虚假生命',range:0,desc:'获得 2d4+4 临时生命，不叠加。',run({actor,dice,log,fx,rank=1}){grantTemp(actor,dice(4,2)+4+5*(rank-1),log);fx(actor,actor,'life')}},
  stride:{level:1,picks:1,scaling:true,name:'大步奔行',range:1,desc:'速度提高 10 尺，持续 1 小时。',run({targets}){for(const target of targets){target.stride=true;target.strideEnd=Date.now()+3600000}}},
  detect:utility('侦测魔法',0,'感知 30 尺内魔法，专注 10 分钟。',1,{ritual:true,focus:100}),
  languages:utility('通晓语言',0,'理解接触的文字和听到的语言，持续 1 小时。',1,{ritual:true}),
  nova:{name:'余烬爆发',desc:'对 15 尺 内的冒险者造成 2d6 伤害，狂怒时 3d6。',range:0,run({actor,units,distance,dice,hp,fx,clear}){
    for(const u of units) if(u.hero && u.hp && distance(actor,u)<=3&&clear(actor,u)){
      fx(actor,u,'fire')
      hp(u,-dice(6,actor.enraged?3:2))
    }
  }}
}
buildSkills(skills)
export function onDamage({target,log,fx}){
  if(target.id==='guard' && target.hp>0 && target.hp<=target.max/2 && !target.enraged){
    target.enraged=true
    log('灰烬守卫狂怒！余烬爆发提升至 3d6。')
    fx(target,target,'fire')
  }
}