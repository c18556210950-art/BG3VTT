import {phb} from './phb-data.js'
import {mod,checkBonus,armor,attack} from './public/game.js'
import {has,level,prone,rollMode,team,dist,unable} from './public/tactics.js'
export const records=new Map(phb.map(x=>[x.id,x]))
const idOf=x=>x.id.split('_').at(-1)
const passive=new Set('DangerSense UnarmoredDefense WeaponMastery Expertise JackofAllTrades Spellcasting DivineOrder Druidic PrimalOrder FightingStyle MartialArts UnarmoredMovement PaladinsSmite FavoredEnemy DeftExplorer SneakAttack ThievesCant EldritchInvocations PactMagic RitualAdept Scholar CelestialResistance Darkvision LightBearer DraconicAncestry DamageResistance DwarvenResilience DwarvenToughness FeyAncestry KeenSenses Trance ElvenLineage GnomeCunning GiantAncestry PowerfulBuild Brave HalflingNimbleness Lucky NaturallyStealthy Resourceful Skillful Versatile RelentlessEndurance OtherworldlyPresence FiendishLegacy alert savageAttacker tough tavernBrawler skilled magicInitiate'.split(' '))
for(const k of 'archery blindFighting defense dueling greatWeaponFighting thrownWeaponFighting twoWeaponFighting unarmedFighting eldritchMind agonizingBlast devilsSight eldritchSpear repellingBlast'.split(' '))passive.add(k)
const uses={Rage:2,SecondWind:2,ActionSurge:1,ChannelDivinity:2,WildShape:2,MagicalCunning:1,ArcaneRecovery:1,InnateSorcery:2,HealingHands:1,UncannyMetabolism:1,AdrenalineRush:2,Stonecunning:2,BreathWeapon:2,CloudsJaunt:2,FiresBurn:2,FrostsChill:2,HillsTumble:2,StonesEndurance:2,StormsThunder:2,lucky:2,musician:1,LargeForm:1,DraconicFlight:1,CelestialRevelation:1}
const autoFeatures='Expertise Scholar DeftExplorer Skillful KeenSenses skilled DamageResistance DraconicAncestry BreathWeapon DwarvenResilience CelestialResistance GnomeCunning WeaponMastery Spellcasting PactMagic FavoredEnemy RitualAdept PowerfulBuild FiresBurn FrostsChill HillsTumble StormsThunder healer Rage SecondWind ActionSurge UnarmoredDefense DangerSense RecklessAttack BardicInspiration JackofAllTrades ChannelDivinity WildShape CunningAction MartialArts UnarmoredMovement MonksFocus LayonHands PaladinsSmite SneakAttack InnateSorcery FontofMagic MagicalCunning ArcaneRecovery HealingHands Darkvision Stonecunning DwarvenToughness AdrenalineRush RelentlessEndurance LightBearer OtherworldlyPresence Resourceful alert savageAttacker tough tavernBrawler'.split(' ')
const featureRange={BardicInspiration:12,HealingHands:1,LayonHands:1,ChannelDivinity:6,healer:1,musician:6,FiresBurn:24,FrostsChill:24,HillsTumble:24,StormsThunder:12,BreathWeapon:3}
export function grant(u,id){
 const x=records.get(id)
 if(!x)return
 u.resources??=[]
 if(u.resources.includes(id))return
 u.resources.push(id)
 const k=idOf(x),rank=u.level||1
 if(x.kind==='背景'){
   const feat=phb.find(t=>t.kind==='起源专长'&&x.text.includes('专长：'+t.name))
   if(feat)grant(u,feat.id)
   u.prof=[...new Set([...(u.prof||[]),...(x.text.match(/技能熟练：(.+?)工具熟练/)?.[1]||'').split(/与|和|、/).filter(Boolean).map(v=>({欺瞒:'欺瞒',特技:'体操'})[v]||v)])]
   u.tools=[...new Set([...(u.tools||[]),x.text.split('工具熟练：')[1]].filter(Boolean))]
   u.background=x.name
   return
 }
 if(x.kind==='法术'){
   if(id==='smite')u.smite=true
   else if(id==='shieldSpell'){if(!u.known.includes(id))u.known.push(id);if(!u.prepared.includes(id))u.prepared.push(id)}
   else if(!u.skills.includes(id)&&!u.prepared.includes(id))u.skills.push(id)
   return
 }
 if(passive.has(k))(u.resourceTraits??=[]).push([x.name,x.text,id])
 if(!passive.has(k)&&!u.skills.includes(id))u.skills.push(id)
 if(uses[k]||k==='BardicInspiration')(u.limits??={})[id]=uses[k]||Math.max(1,mod(u,5))
 if(k==='blindFighting')u.blindsight=Math.max(u.blindsight||0,10)
 if(k==='devilsSight')u.dark=Math.max(u.dark||0,120)
 if(k==='Rage')u.rageMax=2
 if(k==='alert')u.alert=true
 if(k==='savageAttacker')u.savage=true
 if(k==='Darkvision')u.dark=Math.max(u.dark||0,({矮人:120,兽人:120})[x.group]||60)
 if(k==='RitualAdept')u.ritualBook=true
 if(k==='PowerfulBuild')u.powerful=true
 if(k==='DwarvenResilience')u.resistPoison=true
 if(k==='GnomeCunning')u.gnomeCunning=true
 if(k==='CelestialResistance')u.celestialResist=true
 if(k==='Lucky')u.halflingLuck=true
 if(k==='LightBearer')grant(u,'light')
 if(k==='OtherworldlyPresence')grant(u,'thaumaturgy')
 if(k==='AdrenalineRush'||k==='Resourceful')u[k]=true
 if(k==='RelentlessEndurance')u.endurance=true
 if(k==='PaladinsSmite'){grant(u,'smite');u.freeSmite=true}
 if(k==='FavoredEnemy'){grant(u,'ph_huntersMark');u.freeMark=2}
 if(k==='Spellcasting'||k==='PactMagic'){u.casting=({牧师:4,德鲁伊:4,游侠:4,圣武士:5,魔契师:5,吟游诗人:5,术士:5,法师:3})[x.group]??u.casting}
 if(k==='CunningAction')for(const key of ['slip','sneak','swiftDash'])if(!u.skills.includes(key))u.skills.push(key)
 if(k==='UnarmoredMovement')u.monkSpeed=true
 if(k==='WeaponMastery')u.mastery={...u.mastery,sword:'sap',javelin:'slow'}
 if(k==='LayonHands'){u.poolMax=Math.max(u.poolMax||0,5*rank);u.pool=u.poolMax}
 if(k==='UnarmoredDefense')u.defense=x.group==='武僧'?4:2
 if(k==='JackofAllTrades')u.jack=true
 if(k==='MartialArts')u.martial=true
 if(k==='tavernBrawler')u.brawler=true
 if(k==='DangerSense')u.dangerSense=true
 if(k==='SneakAttack')u.sneakAttack=true
 if(k==='ArcaneRecovery')u.recovery=true
 if(k==='FontofMagic')u.sorcery=2
 if(k==='MonksFocus')u.ki=2
 if(k==='BardicInspiration')u.inspirationMax=Math.max(1,mod(u,5))
 if((k==='tough'&& !['dawn','grove'].includes(u.id))||(k==='DwarvenToughness'&& !['sun','grove'].includes(u.id))){
   const n=rank*(k==='tough'?2:1);u.hp+=n;u.max+=n
 }
}
export function restFeatures(u,long){
 const spent=u.phbSpent??={}
 for(const k of Object.keys(spent)){
  if(long||['ActionSurge','AdrenalineRush'].includes(k))spent[k]=0
  else if(['Rage','SecondWind','WildShape','ChannelDivinity'].includes(k))spent[k]=Math.max(0,spent[k]-1)
 }
 if(u.ki!=null)u.ki=2
 if(long){
  if(u.sorcery!=null)u.sorcery=2
  if(u.Resourceful)u.heroic=true
  if(u.endurance!=null)u.endurance=true
  if(u.freeSmite!=null)u.freeSmite=true
  if(u.freeMark!=null)u.freeMark=2
 }
}
export function featureLimit(u,id){
 const x=records.get(id)
 if(!x||x.kind==='法术')return
 const k=idOf(x)
 if(k==='BardicInspiration')return u.inspirationMax
 return uses[k]
}
export function featureError(u,id,value,state){
 const k=id.split('_').at(-1),max=featureLimit(u,id)
 if(max&&(u.phbSpent?.[k]||0)>=max)return '特性次数已用完'
 if(records.get(id)?.group==='超魔法'&&(!u.sorcery||u.sorcery<(['heightenedSpell','quickenedSpell'].includes(k)?2:1)))return '术法点不足'
 if(k==='quickenedSpell'&&state.turn&&(state.leveled||state.minor||state.casted))return '本回合已施放有环法术或用过附赠动作'
 if(k==='MonksFocus'&&!u.ki)return '武功点不足'
 if(k==='FontofMagic'&&(!(u.sorcery>=2)||u.slots>=3))return '需要 2 术法点与空缺的一环位'
 if(k==='ActionSurge'&&(!state.turn||!state.acted))return '请先使用本回合动作'
 if(k==='LayonHands'&&!u.pool)return '圣疗池已用完'
}
const bonus=new Set('Rage SecondWind BardicInspiration WildShape LayonHands InnateSorcery FontofMagic MonksFocus AdrenalineRush Stonecunning CloudsJaunt LargeForm DraconicFlight CelestialRevelation'.split(' '))
function feature(x,k){
 const instant=x.group==='超魔法'||['RecklessAttack','ActionSurge','UncannyMetabolism','TacticalMind','Metamagic','lucky','StonesEndurance','FiresBurn','FrostsChill','HillsTumble','StormsThunder'].includes(k)
 return {name:x.name,desc:x.text,range:featureRange[k]||0,area:areas[x.id],saveStat:k==='BreathWeapon'?1:undefined,minor:bonus.has(k),instant,feature:true,healing:['LayonHands','HealingHands','ChannelDivinity','healer'].includes(k),
 run({actor:a,target:t,free,hp,dice,log,fx,state,endFocus,value,point,units,clear,resist,moveTarget}){
  if(!free&&featureLimit(a,x.id)){a.phbSpent??={};a.phbSpent[k]=(a.phbSpent[k]||0)+1}
  if(x.group==='超魔法'){
    if(!free)a.sorcery-=['heightenedSpell','quickenedSpell'].includes(k)?2:1
    a.metamagic=k;log(x.name+' · 下一次施法，条件与选项按第 88 页裁定');return
  }
  const rank=a.level||1
  switch(k){
   case 'armorofShadows':a.mageArmor=true;a.mageArmorEnd=Date.now()+28800000;break
   case 'fiendishVigor':a.temp=Math.max(a.temp||0,12);break
   case 'otherworldlyLeap':markUnit(a,'leap',a,10);break
   case 'ActionSurge':state.acted=false;state.surge=true;break
   case 'SecondWind':hp(a,dice(10)+rank);break
   case 'HealingHands':hp(t,dice(4,a.pb));break
   case 'LayonHands':{const n=Math.min(free?a.poolMax:a.pool,t.max-t.hp);if(!free)a.pool-=n;hp(t,n);break}
   case 'ChannelDivinity':{const n=dice(8)+Math.max(1,mod(a,4));hp(t,team(a)===team(t)?n:-n,a);break}
   case 'BardicInspiration':t.bardDie=6;break
   case 'Rage':endFocus(a);a.raging=10;break
   case 'RecklessAttack':a.reckless=true;break
   case 'WildShape':a.temp=Math.max(a.temp||0,rank);log('荒野变形 · 兽形数据由主持人指定');break
   case 'BreathWeapon':{
     const dmg=dice(10),dc=8+a.pb+mod(a,2),shape=value==='line'?['line',6]:areas[x.id]
     log('吐息武器 · '+(a.ancestry||'龙族')+' '+dmg+' · DC '+dc)
     for(const u of units)if(u!==a&&u.hp&&!u.gone&&areaContains(shape,a,point||t,u)&&clear(a,u)){
       hp(u,-(resist(u,1,dc)?Math.floor(dmg/2):dmg),a,false,false,a.ancestry);fx(a,u,'bolt')
     }
     break
   }
   case 'MonksFocus':if(!free)a.ki--;a.dodging=true;a.disengaged=true;break
   case 'healer':if(t.hd){t.hd--;hp(t,dice(t.hitDie||8)+a.pb)}else log('目标没有可用生命骰');break
   case 'FiresBurn':hp(t,-dice(10),a,false,false,'火焰');break
   case 'FrostsChill':hp(t,-dice(6),a,false,false,'寒冷');markUnit(t,'slow',a,1);break
   case 'StormsThunder':hp(t,-dice(8),a,false,false,'雷鸣');break
   case 'HillsTumble':t.prone=true;break
   case 'AdrenalineRush':a.dashing=true;a.temp=Math.max(a.temp||0,a.pb);break
   case 'Stonecunning':a.tremor=60;a.stoneEnd=Date.now()+600000;break
   case 'InnateSorcery':a.innate=10;break
   case 'FontofMagic':if(!free)a.sorcery-=2;a.slots++;break
   case 'MagicalCunning':case 'ArcaneRecovery':a.slots=Math.min(a.slotMax||2,a.slots+1);break
   case 'UncannyMetabolism':a.ki=2;hp(a,dice(6)+rank);break
   case 'lucky':a.lucky=true;break
   default:log(x.name+' · 按 PHB 第 '+x.page+' 页由主持人裁定')
  }
  fx(a,t,'life')
 }}
}
export const areas={
 ph_acidSplash:['sphere',1],ph_armsofHadar:['self',2],ph_burningHands:['cone',3],ph_colorSpray:['cone',3],ph_thunderwave:['cube',3],ph_thunderclap:['self',1],ph_wordofRadiance:['self',1],ph_entangle:['square',4],ph_faerieFire:['square',4],ph_fogCloud:['sphere',4],ph_grease:['square',2],ph_sleep:['sphere',1],ph_iceKnife:['splash',1],ph_createorDestroyWater:['square',6],ph_silentImage:['square',3],ph_purifyFoodandDrink:['sphere',1],sp_Dragonborn_BreathWeapon:['cone',3]
}
const saves={acidSplash:1,armsofHadar:0,bane:5,burningHands:1,charmPerson:4,colorSpray:2,command:4,compelledDuel:4,dissonantWhispers:4,entangle:0,faerieFire:1,grease:1,hellishRebuke:1,inflictWounds:2,mindSliver:3,sacredFlame:1,sleep:4,tashasHideousLaughter:4,thunderclap:2,thunderwave:2,tolltheDead:4,viciousMockery:4,wordofRadiance:2,animalFriendship:4}
const damage={acidSplash:[1,6],chillTouch:[1,10],eldritchBlast:[1,10],mindSliver:[1,6],poisonSpray:[1,12],produceFlame:[1,8],rayofFrost:[1,8],sacredFlame:[1,8],shockingGrasp:[1,8],sorcerousBurst:[1,8],thornWhip:[1,6],thunderclap:[1,6],tolltheDead:[1,8],trueStrike:[1,8],viciousMockery:[1,6],wordofRadiance:[1,6],armsofHadar:[2,6,true],burningHands:[3,6,true],chromaticOrb:[3,8],dissonantWhispers:[3,6,true],guidingBolt:[4,6],hellishRebuke:[2,10,true],iceKnife:[1,10],inflictWounds:[2,10,true],rayofSickness:[2,8],thunderwave:[2,8,true],witchBolt:[2,12]}
const damageType={acidSplash:'强酸',chillTouch:'暗蚀',poisonSpray:'毒素',produceFlame:'火焰',rayofFrost:'寒冷',sacredFlame:'光耀',shockingGrasp:'闪电',thunderclap:'雷鸣',tolltheDead:'暗蚀',wordofRadiance:'光耀',armsofHadar:'暗蚀',burningHands:'火焰',guidingBolt:'光耀',hellishRebuke:'火焰',iceKnife:'寒冷',inflictWounds:'暗蚀',rayofSickness:'毒素',thunderwave:'雷鸣',witchBolt:'闪电'}
const mark={chillTouch:'healBlock',shockingGrasp:'noOA',rayofFrost:'slow',armsofHadar:'noReaction',colorSpray:'blinded',viciousMockery:'mocked',mindSliver:'mindSliver',guidingBolt:'guided',rayofSickness:'poisoned',entangle:'restrained',grease:'prone',faerieFire:'outlined',bane:'bane',bladeWard:'bladeWard',hex:'hex',huntersMark:'hunt',friends:'charmed',charmPerson:'charmed',animalFriendship:'charmed',tashasHideousLaughter:'incapacitated',sleep:'incapacitated',sanctuary:'sanctuary',heroism:'heroism',jump:'leap',expeditiousRetreat:'sprint',resistance:'resistance',shillelagh:'shillelagh',compelledDuel:'duel',protectionfromEvilandGood:'protected'}
const targets={bane:3,charmPerson:1,animalFriendship:1,command:1,heroism:1,jump:1,tashasHideousLaughter:1,featherFall:5}
const casts={produceFlame:6,trueStrike:1,burningHands:3,colorSpray:3,thunderwave:3}
const focusTime=x=>!x.text.includes('持续时间：专注')?0:x.text.includes('1小时')?600:x.text.includes('10分钟')?100:10
export const catalog=phb.map(x=>{
 const k=idOf(x)
 const status=x.kind==='法术'?(damage[k]||mark[k]||['fogCloud','silentImage','armorofAgathys','sparetheDying','goodberry','featherFall','searingSmite','thunderousSmite','wrathfulSmite','ensnaringStrike','hailofThorns'].includes(k)?'部分自动':x.id.startsWith('ph_')||['animals','trick','languages','detect','thaumaturgy','hand'].includes(k)?'主持人裁定':'已有结算'):x.kind==='背景'?'技能与专长':autoFeatures.includes(k)||['Lucky','distantSpell','extendedSpell','quickenedSpell','archery','blindFighting','defense','dueling','greatWeaponFighting','thrownWeaponFighting','twoWeaponFighting','unarmedFighting','armorofShadows','eldritchMind','fiendishVigor','otherworldlyLeap','devilsSight','agonizingBlast','repellingBlast','eldritchSpear'].includes(k)?'部分自动':uses[k]?'次数管理':'主持人裁定'
 return {...x,status}
})
export function buildSkills(skills){
 skills.swiftDash={name:'灵巧动作 · 疾走',minor:true,range:0,desc:'附赠动作疾走',run({actor}){actor.dashing=true}}
 for(const x of phb){
  const k=idOf(x)
  if(x.kind==='背景'||skills[x.id]||x.id==='smite')continue
  if(x.kind!=='法术'){
   if(!passive.has(k))skills[x.id]=feature(x,k)
   continue
  }
  const saveStat=saves[k],die=damage[k],attackRoll=!!die&&saveStat==null
  skills[x.id]={name:x.name,level:x.level,desc:x.text,range:casts[k]??x.range,minor:x.time.includes('附赠'),reaction:x.time.startsWith('反应'),ritual:x.time.includes('仪式'),focus:focusTime(x),attack:attackRoll,harmful:!!die||saveStat!=null,saveStat,area:areas[x.id],picks:targets[k],fixed:k==='featherFall',healing:k==='sparetheDying',scaling:!!x.level&&x.text.includes('升环'),run:spell(x,k)}
 }
}
export function markUnit(u,key,a,turns,focus=false){
 u.marks??={}
 u.marks[key]={source:a.id,turns,full:turns,focus,until:Date.now()+turns*6000}
 if(['blinded','poisoned','charmed','restrained','incapacitated','frightened'].includes(key)){
  u.conditions??={}
  if(!u.conditions[key])u.conditions[key]=a.id
 }else if(key==='prone')u.prone=true
 else if(key==='slow')u.slow=a.id
 else if(key==='mocked')u.mocked={ends:1}
}
export function expireMark(u,k){
 const m=u.marks?.[k]
 if(!m)return
 if(u.conditions?.[k]===m.source)delete u.conditions[k]
 if(k==='asleep'&&u.hp)u.unconscious=false
 if(k==='slow'&&u.slow===m.source)delete u.slow
 if(k==='mocked')delete u.mocked
 delete u.marks[k]
}
export function areaContains([type,r],a,p,t){
 const dx=t.x-a.x,dz=t.z-a.z,d=Math.hypot(p.x-a.x,p.z-a.z)||1
 const f=(dx*(p.x-a.x)+dz*(p.z-a.z))/d,w=Math.abs(dx*(p.z-a.z)-dz*(p.x-a.x))/d
 const height=Math.abs((t.altitude||0)-(p.altitude||0))/5
 switch(type){
 case 'line':return f>0&&f<=r+.01&&w<=.51&&height<=.5
 case 'cone':return f>0&&f<=r+.01&&w<=f/2+.01&&height<=f/2+.5
 case 'cube':return f>0&&f<=r+.01&&w<=r/2&&height<=r
 case 'square':return t.x-p.x>=-Math.floor((r-1)/2)&&t.x-p.x<=Math.floor(r/2)&&t.z-p.z>=-Math.floor((r-1)/2)&&t.z-p.z<=Math.floor(r/2)&&height<r
 case 'self':return t.id!==a.id&&dist(a,t)<=r
 default:return Math.hypot(t.x-p.x,t.z-p.z,height)<=r+.01
 }
}
function spell(x,k){
 return ({actor:a,target:t,targets:chosen,rank=1,log,hp,dice,fx,hit,mode,shield,resist,units,clear,stabilize,point,moveTarget,blockers,cover,free})=>{
  const die=damage[k],stat=saves[k],area=areas[x.id],dc=8+a.pb+mod(a,a.casting??3)+(a.innate?1:0)
  const p=point||t,origin=area?.[0]==='self'?a:p
  const list=area?units.filter(u=>u.hp&&!u.gone&&areaContains(area,a,origin,u)&&clear(area[0]==='cone'||area[0]==='cube'?a:origin,u)&&(k!=='wordofRadiance'||team(u)!==team(a))):chosen
  if(k==='featherFall'){for(const u of chosen)markUnit(u,'feather',a,10);return}
  if(['searingSmite','wrathfulSmite','thunderousSmite','ensnaringStrike','hailofThorns'].includes(k)){
    const last=a.lastWeaponHit,v=units.find(u=>u.id===last?.id)
    delete a.lastWeaponHit
    if(!v)return
    if(k==='hailofThorns'){
      const amount=dice(10,rank)
      for(const u of units)if(u.hp&&!u.gone&&dist(v,u)<=1&&clear(v,u))hp(u,-(resist(u,1,dc)?Math.floor(amount/2):amount),a)
    }else if(k==='ensnaringStrike'){
      if(!resist(v,0,dc)){markUnit(v,'restrained',a,10,true);markUnit(v,'thorns',a,10,true);v.marks.thorns.rank=rank}
    }else{
      hp(v,-dice(6,(rank+(k==='thunderousSmite'?1:0))*(last.critical?2:1)),a)
      if(k==='searingSmite'){markUnit(v,'searing',a,10);Object.assign(v.marks.searing,{rank,dc})}
      if(k==='wrathfulSmite'&&!resist(v,4,dc)){markUnit(v,'frightened',a,10);v.marks.frightened.dc=dc}
      if(k==='thunderousSmite'&&!resist(v,0,dc)){moveTarget(v,a,2,false);v.prone=true}
    }
    fx(a,v,'bolt');return
  }
  if(k==='sparetheDying'){if(!t.hp&&!t.dead)stabilize(t);return}
  if(k==='armorofAgathys'){a.temp=Math.max(a.temp||0,5*rank);markUnit(a,'agathys',a,600);a.agathys=5*rank;return}
  if(k==='goodberry'){a.bag.berry=(a.bag.berry||0)+10;return}
  if(k==='expeditiousRetreat')a.dashing=true
  if(k==='huntersMark'&&!free&&a.freeMark>0)a.freeMark--
  if(!die&&!mark[k]&&stat==null){if(focusTime(x))markUnit(a,k,a,focusTime(x),true);log(x.name+' · 按 PHB 第 '+x.page+' 页裁定后续效果');return}
  const count=die?die[0]+(x.level&&k!=='iceKnife'?rank-1:0):0
  const shared=die&&stat!=null?dice(k==='tolltheDead'&&t.hp<t.max?12:die[1],count):0
  const apply=(u,ok)=>{
    if(ok||k==='sleep'&&/精灵/.test(u.race))return
    if(mark[k])markUnit(u,mark[k],a,focusTime(x)||({charmPerson:600,animalFriendship:14400,jump:10,sanctuary:10}[k]||1),!!focusTime(x))
    if(k==='thornWhip')moveTarget(u,a,2,true)
    if(k==='thunderwave')moveTarget(u,a,2,false)
    if(k==='heroism')u.temp=Math.max(u.temp||0,mod(a,a.casting))
    if(k==='tashasHideousLaughter')u.prone=true
    if(k==='sleep'&&u.marks?.incapacitated)u.marks.incapacitated.sleepDC=dc
    if(k==='command'||k==='dissonantWhispers'||k==='charmPerson')log(u.name+' · 主持人处理行动或态度变化')
  }
  if(die&&stat==null){
    const adv=mode.adv||!!a.innate,dis=mode.dis||a.mocked||a.sap
    const r=rollMode(dice,adv,dis,a),total=r+a.pb+mod(a,a.casting??3)-2*level(a)+(a.bless?dice(4):0)-(a.marks?.bane?dice(4):0)
    delete a.mocked;delete a.sap
    const critical=r===20||mode.critical
    log(x.name+' · '+total+' 对 AC '+(armor(t)+shield))
    if(r===20||r!==1&&total>=armor(t)+shield){
      const n=k==='trueStrike'?attack(a,false).die||1:die[1]
      let amount=dice(n,count*(critical?2:1))+(k==='trueStrike'?mod(a,a.casting):0)
      if(k==='sorcerousBurst')for(let i=0;i<mod(a,a.casting)&&amount===(i+1)*8;i++)amount+=dice(8)
      if(k==='eldritchBlast'&&a.resources?.includes('ph_agonizingBlast')&&!a.disabled?.ph_agonizingBlast)amount+=mod(a,5)
      hit({damage:amount,total,critical,phbEffect:k,damageType:damageType[k],meleeSpell:['shockingGrasp','chillTouch','thornWhip'].includes(k)})
    }else log('未命中')
    fx(a,t,'arc')
    if(k!=='iceKnife')return
  }
  const ice=k==='iceKnife'?dice(6,rank+1):0
  for(const u of list){
    const save=k==='iceKnife'?1:stat
    const bonus=save===1&&k!=='sacredFlame'?cover(origin===u?a:origin,u,blockers,units):0
    if(bonus===9)continue
    const ok=save!=null&&resist(u,save,dc,bonus)
    if(die)hp(u,-(ok?(die[2]?Math.floor(shared/2):0):ice||shared),a,false,false,damageType[k])
    if(u.hp)apply(u,ok)
    fx(a,u,die?'bolt':'life')
  }
 }
}
export function afterSpellHit(k,a,t,pull){
 if(mark[k])markUnit(t,mark[k],a,1)
 if(k==='eldritchBlast'&&a.resources?.includes('ph_repellingBlast')&&!a.disabled?.ph_repellingBlast)pull(t,a,2,false)
 if(k==='thornWhip')pull(t,a,2,true)
}
