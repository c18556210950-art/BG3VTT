import {slotsAt,ranks,items,checks,attributes,attack,armor,actions,attuned,burden,checkBonus,saveBonus,mod,sign} from './game.js'
import {speed,level} from './tactics.js'
import {art,portrait,display} from './art.js'
import {common,weapons,ghost,labels,paladin,rank,badge,roman,reactions,img} from './deck.js'

const root=document.querySelector('#sheet')
const statsView=new Map(),spellView=new Map()
let sorted=false,search=''
const pairs=entries=>entries.map(([name,value])=>'<div class="dataRow"><span>'+name+'</span>'+value+'</div>').join('')
const titles=['总览','技能','详情']
const info=(text,tip,esc)=>'<span data-tip="'+esc(tip)+'">'+text+'</span>'
function overview(u,c){
  const {button,can,locked,statuses,board,escapeText:esc}=c
  const page=statsView.get(u.id)||0
  const tabs='<div class="subtabs">'+titles.map((name,i)=>button('statView',img(['ico_class','ico_skills','ico_identity_d'][i]),i,name,i===page?'active':'')).join('')+'</div>'
  const traits=[...(board.traits[u.title]||[]),...(u.resourceTraits||[])]
  const scores='<div class="numbers">'+attributes.map((k,i)=>info('<span>'+(u.saves.includes(i)?'✦':'　')+'<br>'+k[0]+'<b>'+u.stats[i]+'</b></span>',k+'｜调整值 '+sign(mod(u,i)),esc)).join('')+'</div>'
  const summary='<p>'+u.race+'</p><div class="job">'+art(u.id)+'</div><p>'+esc(u.subclass||'')+'</p><h3>等级 '+(u.level||1)+' '+u.title+'</h3>'+scores+
    '<h3>状态</h3><div class="conditionsList">'+(statuses(u)||'无')+'</div><h3>抗性</h3><p>'+(u.race==='矮人'?'毒素':'无')+'</p><h3>重要特性</h3>'+traits.map(([n,t])=>'<div class="featureLine" data-tip="'+esc(n+'｜'+t)+'">'+art(n)+esc(n)+'</div>').join('')
  const skills='<h3>✦ 熟练项加值 '+sign(u.pb)+'</h3>'+checks.map((names,i)=>names.length?'<section class="checkSet">'+attributes[i]+' ('+sign(mod(u,i))+')'+names.map(k=>{
    const bonus=checkBonus(u,i,k),prof=u.prof.includes(k)
    return button('check',art(k)+k+'<b>'+(prof?'✦　':'')+sign(bonus)+'</b>',k,k+'｜'+attributes[i]+' '+sign(mod(u,i))+(prof?' · 熟练 '+sign(u.pb):'')+' · 检定合计 '+sign(bonus)+(k==='察觉'?' · 30 尺 · 消耗动作':''),'',!can(u)||k==='察觉'&&locked(u))
  }).join('')+'</section>':'').join('')
  const details=pairs([['生命值',u.hp+'/'+u.max],['临时生命',u.temp||0],['护甲等级',armor(u)],['职业',(u.level||1)+' 级 '+u.title],['种族',u.race],['背景',u.background]])+'<h3>属性</h3>'+
    pairs([['先攻',sign(mod(u,1)+(u.alert?u.pb:0))],['移动速度',speed(u)+' 尺'],['黑暗视觉范围',Math.max(u.dark||0,u.gear.头部==='goggles'?60:0)+' 尺'],['被动察觉',10+checkBonus(u,4,'察觉')],['类别','类人生物'],['体型','中型'],['负重',burden(u).limit+' 磅'],['生命骰',u.hd+'d'+u.hitDie]])+
    '<h3>熟练项加值 ('+sign(u.pb)+')</h3><p>'+u.training+'</p><p>'+u.languages+'</p><h3>豁免检定加值</h3><div class="saves">'+attributes.map((n,i)=>button('check',n[0]+'<br>'+sign(saveBonus(u,i)-2*level(u)),n,n+'豁免｜'+(u.saves.includes(i)?'熟练 '+sign(u.pb):'未熟练')+(u.bless?' · 祝福术 +1d4':''),u.saves.includes(i)?'trained':'',!can(u))).join('')+'</div><h3>标签</h3><div class="tags">'+[u.race,u.title,u.background,u.subclass,...(u.tags||[])].filter(Boolean).map(t=>'<span>'+esc(t)+'</span>').join('')+'</div>'
  return '<div class="overview">'+tabs+'<div class="paper scroll">'+[summary,skills,details][page]+'</div></div>'
}
function xp(u,esc){
  const current=u.xp??0,next=u.nextXP??300
  return '<div class="experience">等级 '+(u.level||1)+info('<meter max="'+next+'" value="'+current+'"></meter>','当前经验 '+current+'｜升级尚需经验 '+Math.max(0,next-current),esc)+'经验值</div>'
}
function equipment(u,c){
  const {button,escapeText:esc,itemButton,weaponBonus,acText}=c
  const empty=(k,n)=>'<i class="slot empty" data-tip="'+n+'">'+(k.startsWith('EQ_')?img(k):art(k))+'</i>'
  const column=slots=>'<div class="gearCol">'+slots.map(([s,k])=>u.gear[s]?itemButton(u,u.gear[s],'','equipped'):empty(k||s,s+(k?' · 尚未接入':''))).join('')+'</div>'
  const hands=['melee','ranged'].map((mode,i)=>{
    const [main,off]=u.hands[mode],w=attack(u,!!i),label=i?'远程':'近战'
    return '<div class="weaponLine">'+label+'<div>'+(main?itemButton(u,main,'','equipped'):empty(mode+0,label+'主手'))+(off?itemButton(u,off,'','equipped'):items[main]?.two?'<i class="slot empty">'+art(main)+'</i>':empty(mode+1,label+'副手'))+'</div>'+
      (main?info(sign(w.hit-2*level(u)),label+'攻击加值｜'+weaponBonus(u,!!i)+(u.bless?' · 祝福术 +1d4':''),esc)+'<br>'+info(Math.max(0,1+w.add+(u.favor?1:0))+'～'+Math.max(0,w.die+w.add+(u.favor?4:0)),label+'伤害｜'+items[main].name+'　1d'+w.die+sign(w.add)+' '+(items[main].info?.match(/挥砍|钝击|穿刺/)?.[0]||'')+(u.favor?'\n神恩 +1d4 光耀':'')+'\n'+(main==='dagger'?'敏捷':'力量')+' '+sign(w.add),esc):'—<br>—')+'</div>'
  })
  return '<div class="equipment">'+xp(u,esc)+'<div class="dress">'+column([['头部'],['披风'],['护甲'],['手部'],['足部'],['火把','EQ_torch']])+
    '<div class="pose" data-pose="'+u.id+'">'+(u.model?'':portrait(u))+'</div>'+
    column([['营地服装','EQ_shirt'],['营地鞋','EQ_shoes'],['内衣','EQ_underwear'],['颈部'],['左戒'],['右戒'],['腰部'],['乐器','EQ_instrument']])+'</div>'+
    '<div class="handStats">'+hands[0]+'<div><div class="acBadge">'+acText(u)+'</div>攻击加值<br>伤害</div>'+hands[1]+'</div><small>同调 '+attuned(u).length+'/3</small></div>'
}
function inventory(u,c){
  const {gear,bag,total,limit}=burden(u)
  let keys=Object.keys(u.bag).filter(k=>items[k]&&u.bag[k]>0)
  if(sorted)keys.sort((a,b)=>items[a].name.localeCompare(items[b].name,'zh'))
  return '<div class="inventory"><div class="packGrid scroll">'+keys.map(k=>c.itemButton(u,k,u.bag[k])).join('')+'<i class="slot"></i>'.repeat(56-keys.length%7)+'</div><div class="load '+(total>limit?'over':'')+'" data-tip="负重｜装备 '+gear+' · 行囊 '+bag+' 磅">⚖ <meter max="'+limit+'" value="'+total+'"></meter> '+total+' / '+limit+'</div></div>'
}
function reactionRows(u,c){
  const {button,board,can}=c
  return '<div class="reactionRows"><p>选择要使用的反应。警戒与至圣斩不消耗反应。警戒仅在掷先攻时询问交换。</p>'+reactions(u).map(k=>{
    const pref=u.reactionPrefs?.[k]||'ask',sample=false,disabled=sample||!can(u)
    const hint=sample?'尚未接入规则':pref==='off'?'已关闭':pref==='auto'?'触发时自动使用':'触发时询问'
    return '<div class="reactRow">'+button('reactionPref',(pref==='off'||sample?'○':'◉')+art(k)+(labels[k]||board.skills[k].name),k+':'+(pref==='off'?'ask':'off'),hint,'',disabled)+button('reactionPref','询问　'+(pref==='ask'&&!sample?'☑':'☐'),k+':'+(pref==='ask'?'auto':'ask'),hint,'',disabled||pref==='off'||k==='alert')+'</div>'
  }).join('')+'</div>'
}
function book(u,c){
  const {button,board,can,spellTip,locked,state,resources}=c
  const page=spellView.get(u.id)||0,active=actions(u)
  const tab='<div class="subtabs">'+[u.title+' ('+u.prepared.length+'/'+u.limit+')','常用','反应'].map((n,i)=>button('spellView',n,i,n,i===page?'active':'')).join('')+'</div>'
  function cell(k,prepare=false){
    if(labels[k])return ghost(button,k)
    const s=board.skills[k],direct=['shoot','strike'].includes(k)
    const disabled=!can(u)||(prepare?!!state.turn:locked(u,k)||(!direct&&!active.includes(k))||direct&&!u.hands[k==='shoot'?'ranged':'melee'][0])
    return button(prepare?'prepare':direct?'attack':'cast',art(k)+badge(s.level)+(s.scaling?'<b class="up">+</b>':''),k,(prepare?(u.prepared.includes(k)?'移除 · ':'准备 · '):'')+spellTip(k,u),'slot '+(prepare&&u.prepared.includes(k)?'prepared':''),disabled)
  }
  const row=(name,content,cls='')=>content?'<section class="spellRow '+cls+'"><span>'+name+'</span><div>'+content+'</div></section>':''
  const tiles=(keys,prep=false)=>keys.map(k=>cell(k,prep)).join('')
  const extra=u.id==='sun'?paladin:[]
  const rituals=[...u.skills,...(u.ritualBook?u.known:u.prepared)].filter(k=>board.skills[k].ritual)
  const slotRow=n=>'<span class="bookPoints" data-tip="'+n+' 环法术位｜'+(slotsAt(u,n)+' / '+(n===1?u.slotMax||2:u.capacity?.[n]||0))+'">'+roman[n]+'<br>'+Array.from({length:n===1?u.slotMax||2:u.capacity?.[n]||0},(_,i)=>'<i class="'+(i>=slotsAt(u,n)?'spent':'')+'"></i>').join('')+'</span>'
  const classPage='<div class="spellMeta">'+resources(u)+'</div>'+
    row('职业动作',tiles([...u.skills.filter(k=>board.skills[k].level==null),...extra.filter(k=>!rank(k))]))+
    row('职业特性',[...(board.traits[u.title]||[]),...(u.resourceTraits||[])].map(([n,t,key])=>button('passive',art(n),key||(/警戒|警觉/.test(n)?'alert':/凶蛮|野蛮|凶猛/.test(n)?'savage':n),n+'｜'+t,'slot feat',!can(u))).join(''))+
    row('戏法',tiles(u.skills.filter(k=>board.skills[k].level===0)))+
    row('常备',tiles(u.skills.filter(k=>board.skills[k].level>0)))+
    row(art('book'),tiles(u.prepared,true)+'<i class="slot"></i>'.repeat(Math.max(0,u.limit-u.prepared.length)),'preparedStrip')+
    [...new Set([...ranks(u),2])].sort((a,b)=>b-a).filter(n=>u.capacity?.[n]||[...u.known,...extra].some(k=>(board.skills[k]?.level||rank(k))===n)).map(n=>row(roman[n],tiles([...u.known.filter(k=>board.skills[k].level===n),...extra.filter(k=>rank(k)===n)],true)+slotRow(n))).join('')+
    row('仪式',rituals.map(k=>button('ritual',art(k),k,'仪式 · '+spellTip(k,u),'slot',!can(u)||!!state.turn)).join(''))
  const shared='<h3>'+u.race+'</h3>'+row('武器动作',tiles(weapons))+row('普通动作',tiles(common.filter(k=>labels[k]||active.includes(k))))+row('被动',button('passive',art('knock'),'nonlethal','非致命伤害｜近战致命一击保留 1 HP','slot feat '+(u.disabled?.nonlethal?'on':''),!can(u)))
  return '<div class="spellBook">'+tab+'<div class="paper scroll"><div class="bookBody">'+(page===2?reactionRows(u,c):'<div class="bookBadge">'+art(u.id)+(u.level||1)+'级</div><div class="bookList">'+(page===1?shared:classPage)+'</div>')+'</div></div></div>'
}
export function subpage(id,type,index){(type==='spellView'?spellView:statsView).set(id,Number(index))}
export function clearSearch(){search=''}
export function searchBag(text){
  search=text
  for(const b of root.querySelectorAll('.packGrid button'))b.hidden=!items[b.dataset.id].name.includes(text)
}
export function sortBag(){sorted=!sorted}
export function folio(c){
  const {tab,party,heroes,person,button,escapeText:esc}=c
  const group=party?heroes:[person]
  const tabButton=(id,name,icon)=>button('panel',img(icon)+(party?name:''),id,name,tab===id?'active':'')
  const menu=tabButton('bag',party?'物品栏':'装备','ico_sheet_active_d')+tabButton('book','法术书','ico_spells_active_d')+
    (party?tabButton('sheet','角色详情','ico_identity_d'):button('previewOnly',img('ico_alchemy_inactive_d'),'','炼金术 · 尚未接入','',true)+button('previewOnly',img('ico_illithid_active_d'),'','灵吸怪威能 · 尚未接入','',true))
  const meta='<div class="currency">'+[['ico_campSupplies','营地补给',c.state.supplies],['ico_inspirationPoint','激励点',c.state.inspiration],['ico_gold','金币总数',heroes.reduce((n,u)=>n+(u.bag.gold||0),0)]].map(([icon,name,n])=>info((n??'—')+img(icon),name+'｜'+(n??'尚未接入'),esc)).join('')+'</div>'
  const query='<div class="bagQuery">'+button('sortBag','⇅','','按名称排序')+'<input id="search" placeholder="显示所有物品" value="'+esc(search)+'"></div>'
  const columns=group.map(u=>{
    const title='<div class="heroTitle">'+button('person',esc(u.name),u.id,'查看角色')+(party&&tab==='bag'?'<span>'+(u.bag.gold||0)+img('ico_gold')+'</span>':'')+'</div>'
    const content=tab==='book'?book(u,c):party&&tab==='sheet'?overview(u,c):
      (party?'':overview(u,c))+equipment(u,c)+'<div class="bagSide">'+(party?'':query)+inventory(u,c)+'</div>'
    return '<section data-hero="'+u.id+'" class="folioColumn '+(u===person?'chosen':'')+'">'+title+'<div class="folioContent">'+content+'</div></section>'
  }).join('')
  const offsets=[...root.querySelectorAll('.scroll')].map(n=>n.scrollTop)
  const scrollX=root.querySelector('.folioColumns')?.scrollLeft||0
  root.className='veil '+(party?'party':'single')+' '+tab
  root.innerHTML='<article class="folio">'+button('close','×','','关闭 · Esc','close')+'<div class="folioHead">'+(party&&tab==='bag'?query:'')+'<nav>'+menu+'</nav>'+meta+'</div><div class="folioColumns">'+columns+'</div></article>'
  root.querySelectorAll('.scroll').forEach((n,i)=>n.scrollTop=offsets[i]||0)
  root.querySelector('.folioColumns').scrollLeft=scrollX
  if(search)searchBag(search)
  for(const u of group)display(u,[...root.querySelectorAll('[data-pose]')].find(el=>el.dataset.pose===u.id))
  for(const el of root.querySelectorAll('[data-do="cast"],[data-do="prepare"],[data-do="item"],[data-do="attack"]')){
    if(el.closest('[data-hero]').dataset.hero!==c.selected)continue
    const k=el.dataset.id
    if(items[k]||actions(heroes.find(h=>h.id===c.selected)).includes(k)||el.dataset.do==='attack'){el.draggable=true;el.dataset.drag=k}
  }
}
