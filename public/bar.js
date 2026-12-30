import {items,actions,ranks,slotsAt} from './game.js'
import {art} from './art.js'
import {hotkeys,roman,groups,ghost,img,labels,rank,badge,reactions} from './deck.js'
const footer=document.querySelector('footer')
const storage=()=> 'bg3.bar.v5.'+owner
let owner,page=0,filter='',prefs,refresh,drag,resize,camp=false,visible=[],key='',list
function save(){try{localStorage.setItem(storage(),JSON.stringify(prefs))}catch{}}
function reset(){filter='';page=0;camp=false;drag=null}
function customCells(pool,count){
  const slots=Array.from({length:count},(_,i)=>pool.includes(list[i])?list[i]:null)
  if(page===5&&!filter&&key==='自定义')return slots
  for(const k of pool){
    if(slots.includes(k)||list.includes('!'+k))continue
    const i=slots.indexOf(null)
    if(i<0)break
    slots[i]=k
  }
  return slots
}
export function toolbar({a,board,button,spellTip,itemTip,locked,minor,skill,choosing,draw,state,token,statuses,dm}){
  refresh=draw
  if(owner!==a.id){
    owner=a.id;reset()
    try{prefs=JSON.parse(localStorage.getItem(storage()))}catch{prefs=null}
    prefs??={rows:a.hero?4:2,locked:false,cuts:[7,13],layout:{}}
  }
  const battle=!!state.turn,attack=skill==='strike'||skill==='shoot',ranged=skill==='shoot'
  const active=actions(a),sections=groups(a,board),all=sections.flat()
  const traits=[...(board.traits[a.title]||[]),...(a.resourceTraits||[]),...(a.hero?[['击昏','近战致命一击保留 1 HP','nonlethal']]:[]),...(a.id==='sun'?[['削弱','长剑命中使下次攻击劣势','sap'],['缓速','标枪造成伤害后减速 10 尺','slow']]:[])]
  const tabs=['分栏','常用',a.title||'特性','物品','被动','自定义']
  const rows=prefs.rows,[c1,c2]=prefs.cuts
  const split=a.hero&&!choosing&&!attack&&!filter&&!page
  const cols=split?16:17
  key=attack?skill:filter||tabs[page]
  list=prefs.layout[key]??=[]
  const pool=attack?[skill,...(ranged?['throw']:['knock','offhand']).filter(k=>sections[0].includes(k)),...sections[1].filter(k=>!ranged&&['smite','wrath','searing','thunder','favor'].includes(k)),...sections[2].filter(k=>items[k].heal)]:
    filter?all.filter(k=>filter==='戏法'?board.skills[k]?.level===0:filter==='动作'?!items[k]&&!board.skills[k]?.minor&&!['offhand'].includes(k):
      filter==='附赠动作'?items[k]?.heal||board.skills[k]?.minor||['offhand'].includes(k):
      filter==='职业特性'?sections[1].includes(k):filter==='特性'?false:(board.skills[k]?.level??rank(k))===(['','一环','二环','三环','四环','五环','六环','七环','八环','九环'].indexOf(filter))):
    page===4?[]:page===5?all:sections[page-1]||all
  visible=customCells(pool,rows*cols)
  if(split){
    visible.fill(null)
    const bounds=[0,c1,c2,16]
    for(const [i,k] of list.entries())if(i<visible.length&&all.includes(k))visible[i]=k
    sections.forEach((group,j)=>{
      const indices=visible.map((_,i)=>i).filter(i=>i%16>=bounds[j]&&i%16<bounds[j+1])
      for(const k of group)if(!visible.includes(k)&&!list.includes('!'+k)){
        const i=indices.find(i=>!visible[i])??visible.indexOf(null)
        if(i>=0)visible[i]=k
      }
    })
  }
  const passive=!attack&&(filter==='特性'||!filter&&page===4)
  const canDrag=!prefs.locked&&!passive&&!attack
  function tile(k){
    if(!k||k==='dip'||k==='climb')return ''
    if(items[k])return button('item',art(k)+'<em>'+a.bag[k]+'</em>',k,itemTip(k,a.bag[k]),'slot',['fireScroll','torch'].includes(k)?false:items[k].heal?minor:!!battle)
    if(labels[k])return ghost(button,k)
    const direct=a.hero&&['shoot','strike'].includes(k)
    const s=board.skills[k]
    return button(direct?'attack':'cast',art(k)+badge(s.level)+(a.limits?.[k]?'<em>'+(a.limits[k]-(a.phbSpent?.[k.split('_').at(-1)]||0))+'</em>':'')+(s.scaling?'<b class="up">+</b>':''),k,spellTip(k),'slot '+(skill===k?'on':''),(!direct&&!active.includes(k))||locked(a,k))
  }
  const cells=visible.map((k,i)=>{
    const t=passive?traits[i]:null
    const html=passive?t?button('passive',art(t[0]),t[2]||(/警戒|警觉/.test(t[0])?'alert':/凶蛮|野蛮|凶猛/.test(t[0])?'savage':t[0]),t[0]+'｜'+t[1],'slot feat '+((t[2]==='nonlethal'?a.disabled?.nonlethal:!a.disabled?.[t[2]||(/警戒|警觉/.test(t[0])?'alert':/凶蛮|野蛮|凶猛/.test(t[0])?'savage':t[0])])?'on':'')):'' :tile(k)
    return '<div class="cell" draggable="'+!!(canDrag&&k)+'" data-idx="'+i+'" data-key="'+(passive?'':k||'')+'">'+html+(!passive&&hotkeys[k]?'<kbd>'+hotkeys[k]+'</kbd>':'')+'</div>'
  }).join('')
  const cuts=split?[c1,c2].map((c,i)=>'<div class="divider" data-cut="'+i+'" style="grid-column:'+(c+i+1)+';grid-row:1 / span '+rows+'" title="拖动调整分栏"></div>').join(''):''
  const grid=split?';grid-template-columns:repeat('+c1+',1fr) 29px repeat('+(c2-c1)+',1fr) 29px repeat('+(16-c2)+',1fr)':''
  const chooser=choosing?'<div class="rankPicker"><div>'+art(choosing)+[...new Set([...ranks(a,board.skills[choosing].level),2,3])].filter(n=>n>=board.skills[choosing].level).sort((a,b)=>a-b).map(n=>button('chooseRank',roman[n]+'<i>▪</i>',n,n+' 环法术位 · '+(n>1&&!a.capacity?.[n]?'未解锁':'剩余 '+slotsAt(a,n)),'',!slotsAt(a,n)&&(!dm||n>1&&!a.capacity?.[n]))).join('')+'</div>升环施法 · '+({heal:'每升一环增加 2d8 治疗',word:'每升一环增加 2d4 治疗',falseLife:'每升一环增加 5 临时生命',bless:'每升一环多选一个目标',missile:'每升一环多一枚飞弹'}[choosing]||'按具体法术说明结算升环效果')+'</div>':''
  const tabBar=choosing?board.skills[choosing].name+button('cancelCast','×','','取消','clearFilter'):!a.hero&&!filter&&!attack?a.name:attack||filter?'<strong>'+(attack?ranged?'远程攻击':'主手攻击':filter)+'</strong>'+button(attack?'cancelCast':'barFilter','×','','关闭筛选','clearFilter'):
    tabs.map((name,i)=>button('barPage',i?name:img('ico_concertina'),i,name,(page===i?'current ':'')+(i?'':'concertina'))).join('')
  function resource(id,html,hint,spent=false){
    return button('barFilter',html,id,id+'｜'+hint,'resource '+(filter===id?'current ':'')+(spent?'spent':''))
  }
  const resources=resource('动作','<i class="green"></i>',!dm&&battle&&state.acted?'已消耗':'筛选动作',!dm&&battle&&state.acted)+
    resource('附赠动作','<i class="orange"></i>',!dm&&battle&&state.minor?'已消耗':'筛选附赠动作',!dm&&battle&&state.minor)+
    (a.hero?resource('职业特性',art(a.id==='sun'?'lay':a.id)+'<b>'+(a.pool??'')+'</b>',a.title+(a.pool!=null?' · 圣疗 '+a.pool+'/'+a.poolMax:''))+
    resource('特性',img('ico_classAction'),'查看被动特性')+resource('戏法','<sup>✧</sup><b>戏法</b>','零环法术 · 不消耗法术位')+
    ranks(a).map(n=>{
      const left=slotsAt(a,n),max=n===1?a.slotMax||2:a.capacity?.[n]||left
      return resource('一二三四五六七八九'[n-1]+'环','<sup>'+roman[n]+'</sup><span class="points">'+Array.from({length:max},(_,j)=>'<i class="'+(j>=left?'empty':'')+'"></i>').join('')+'</span>','可用法术位 '+left+'/'+max,!dm&&!left)
    }).join(''):'')
  const rack=a.hero?'<div class="weapons">'+['melee','ranged'].map((mode,i)=>{
    const w=a.hands[mode][0],title=i?'远程':'近战',k=i?'shoot':'strike'
    return button('attack',w?art(w):art(mode+0),k,title+'攻击｜'+(items[w]?.name||'未装备'),'palm '+(skill===k?'selected':''),!w||locked(a,k))
  }).join('')+['melee','ranged'].map((m,i)=>button('weapon',img('ico_'+m),m,'切换'+(i?'远程':'近战')+'武器','switchWeapon '+(a.weapon===m?'selected':''),a.weapon===m||!!(!dm&&battle&&(state.turn!==a.id||state.changedWeapon||state.acted&&!state.attacked)))).join('')+
    button('dual',img('ico_dualwield_Off'),'','装备短剑和副手匕首 / 卸下双持','switchWeapon')+button('torch',img('ico_torch_d'),'',a.torchEnd?'熄灭火把':'点燃火把','switchWeapon')+'</div>':'<div class="weapons">'+['strike','shoot'].map((k,i)=>{
      const id=!i&&!active.includes(k)&&active.includes('scepter')?'scepter':k
      return button('cast',active.includes(id)?art(id):'',id,i?'远程攻击':'主手攻击','palm',!active.includes(id)||locked(a,id))
    }).join('')+['melee','ranged'].map((m,i)=>button('weapon',img('ico_'+m),m,i?'远程':'近战','switchWeapon '+((a.weapon||'melee')===m?'selected':''),!active.includes(i?'shoot':'strike'))).join('')+'</div>'
  const left='<div class="leftWing">'+(a.hero?button('togglePanel',art(a.id),'bag','装备物品栏 [ I键 ]','classKey'):button('inspectUnit','☠',a.id,'怪物属性','classKey beastKey'))+button('focus',token(a),a.id,'聚焦角色','medal')+'<div class="effects">'+statuses(a,'wing')+'</div>'+(a.temp?'<span class="tempHeart" data-tip="临时生命 · '+a.temp+'">'+a.temp+'</span>':'')+(a.focusTurns?button('effect',art(a.focusSpell),'endFocus','专注 · '+board.skills[a.focusSpell]?.name+'｜点击结束专注','focusKey'):'')+rack+'</div>'
  const right='<div class="rightWing"><div class="wheel"></div>'+button(battle?'next':'world',battle?'结束回合':img('ico_turnHourglass_active'),a.id,battle?'结束回合':'进入回合模式 [ Shift + 空格 ]','end',battle&&!dm&&state.turn!==a.id)+
    (state.worldTurns?button('world','退出回合模式','','退出回合模式 [ Shift + 空格 ]','exitWorld'):a.hero?button('campMenu',img('ico_camp_d'),'','营地与休息','campKey')+(camp?'<div class="campMenu">'+button('camp',art('short'),'short','短休｜使用生命骰，可进行奥术回想')+button('camp',art('long'),'long','长休｜恢复生命和职业资源')+button('previewOnly',img('ico_camp_d'),'','前往营地 · 尚未接入','',true)+'</div>':''):'')+'</div>'
  const react=(a.hero?reactions(a):['oa']).map(k=>button(a.hero?'reactionPage':'inspectUnit',art(k),a.hero?k:a.id,(labels[k]||board.skills[k]?.name)+' · 反应','reaction '+((a.reactionPrefs?.[k]==='off'||a.reacted&&!['smite','alert'].includes(k))?'spent':''))).join('')
  return left+'<div class="centerDeck"><div class="bar_body deckPad"><div class="bar_resources">'+resources+'</div><div class="reactions">'+react+'</div><div id="cells" style="--cols:'+cols+grid+'">'+(choosing?chooser+'<div style="grid-row:1 / span '+Math.max(2,rows)+'"></div>':cells+cuts)+
    (!choosing&&page===5&&!filter&&!attack&&!visible.some(Boolean)?'<div class="emptyDeck">将动作、法术、物品从角色详情和物品栏中拖拽到此处以快速使用它们。</div>':'')+
    (attack?'<span class="attackName">'+(items[a.hands?.[ranged?'ranged':'melee']?.[0]]?.name||'')+'</span>':'')+'</div><div class="barTools">'+button('barLock',img(prefs.locked?'ico_lock_active_on_d':'ico_lock_active_off_d'),'',prefs.locked?'解锁快捷栏':'锁定快捷栏')+button('barRows','＋','1','增加一行','',rows>=4)+button('barRows','−','-1','减少一行','',rows<=1)+'</div></div><nav class="bar_bottom">'+tabBar+'</nav></div>'+right
}
export function wireBar(){
  const scale=Math.min(innerWidth/2900,innerHeight/2070,1.25)
  footer.style.setProperty('--scale',scale)
  document.documentElement.style.setProperty('--dock',Math.ceil(footer.getBoundingClientRect().height+58*scale)+'px')
}

footer.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  const {do:op,id}=b.dataset
  switch(op){
    case 'barPage':page=+id;filter='';break
    case 'barFilter':filter=filter===id?'':id;break
    case 'barLock':prefs.locked=!prefs.locked;break
    case 'barRows':prefs.rows=Math.min(4,Math.max(1,prefs.rows+Number(id)));break
    case 'campMenu':camp=!camp;return refresh()
    case 'camp':camp=false;return b.parentNode.hidden=true
    default:return
  }
  camp=false;save();refresh()
})
function remember(){
  const removed=list.filter(v=>v?.startsWith('!'))
  list=prefs.layout[key]=[...visible,...list.slice(visible.length).filter(v=>!v?.startsWith('!'))]
  for(const v of removed)if(!list.includes(v))list.push(v)
}
footer.addEventListener('contextmenu',e=>{
  const cell=e.target.closest('.cell[draggable=true]')
  if(!cell)return
  e.preventDefault();remember()
  const k=cell.dataset.key
  list[+cell.dataset.idx]=null
  if(page!==5)list.push('!'+k)
  save();refresh()
})
document.addEventListener('dragstart',e=>{
  const node=e.target.closest('[data-drag],.cell[draggable=true]')
  if(!node||prefs.locked||!node.dataset.drag&&!node.dataset.key)return
  drag={k:node.dataset.drag||node.dataset.key,owner,key}
  e.dataTransfer.setData('text/plain',drag.k)
  footer.classList.add('dropping')
})
document.addEventListener('dragend',()=>{drag=null;footer.classList.remove('dropping')})
footer.addEventListener('dragover',e=>{if(drag)e.preventDefault()})
footer.addEventListener('drop',e=>{
  const cell=e.target.closest('.cell')
  if(!cell||!drag||prefs.locked||drag.owner!==owner||drag.key!==key||page===4||key==='特性')return
  e.preventDefault();remember()
  const i=+cell.dataset.idx,old=list.indexOf(drag.k)
  if(old>=0)list[old]=list[i]
  list[i]=drag.k;drag=null;footer.classList.remove('dropping');save();refresh()
})
footer.addEventListener('pointerdown',e=>{
  if(!e.target.matches('.divider')||prefs.locked)return
  e.preventDefault();resize=+e.target.dataset.cut;footer.setPointerCapture(e.pointerId)
})
footer.addEventListener('pointermove',e=>{
  if(resize==null)return
  const r=footer.querySelector('#cells').getBoundingClientRect()
  const pos=Math.round((e.clientX-r.x)*16/r.width)
  const c=prefs.cuts
  const next=Math.max(resize?c[0]+1:1,Math.min(resize?15:c[1]-1,pos))
  if(next!==c[resize]){c[resize]=next;save();refresh()}
})
footer.onlostpointercapture=()=>resize=null
window.addEventListener('resize',()=>refresh?.())
