import {folio,subpage,searchBag,sortBag,clearSearch} from './folio.js'
import {controlsUnit} from './tactics.js'
import {highJump,waterTiles,ranks,slotsAt,pickCount,defaultAttack,jumpRange,wears} from './game.js'
import {team,saving} from './tactics.js'
import {img} from './deck.js'
import {span,effects,has,prone,unable,speed,level} from './tactics.js'
import {statusList} from './status.js'
import {movementLimit} from './game.js'
import {showStory,closeStory,inspecting} from './story.js'
import {toolbar,wireBar} from './bar.js'
import {toggleMap,updateMap,miniZoom} from './map.js'
import {sceneView} from './view.js'
import {attributes,checks,saveBonus,checkBonus,gridDistance,burden,items,actions,armor,mod,sign,attack,minorAction,rangeOf,feet} from './game.js'
import {art,display,portrait} from './art.js'
const $=s=>document.querySelector(s)
let chatOnly=false,party=false,logHeight=14,groupSummons=true
import {openLibrary} from './library.js'
let library=[],guide=[]
function openGuide(chapter){
  const dialog=document.createElement('dialog')
  dialog.style.cssText='width:min(720px,84vw);max-height:75vh;background:#181f25;color:#e6dac4;border:1px solid #927344;padding:24px;line-height:1.75;user-select:text'
  const nav=document.createElement('div'),select=document.createElement('select'),close=document.createElement('button'),article=document.createElement('article')
  nav.style.cssText='position:sticky;top:-24px;padding:12px;background:#181f25;display:flex;justify-content:space-between'
  for(const [i,item] of guide.entries())select.add(new Option(item.title,i))
  close.textContent='关闭';close.onclick=()=>dialog.close()
  select.value=chapter
  select.onchange=()=>{
    article.replaceChildren()
    for(const line of guide[select.value].lines){
      const p=document.createElement('p');p.textContent=line;article.append(p)
    }
    dialog.scrollTop=0
  }
  nav.append(select,close);dialog.append(nav,article)
  document.body.append(dialog);dialog.onclose=()=>dialog.remove()
  select.onchange();dialog.showModal()
}
let state,role,board,view,selected,skill,timer,tab,person,occupied=[],inspected
let picks=[],handObject=null,lens=false,sourceId,conditionsOpen=false
const conditionsOf=u=>Object.keys(effects).filter(k=>has(u,k))
const me=()=>unit(selected),unit=id=>state.units.find(u=>u.id===id),heroes=()=>state.units.filter(u=>u.hero)
const dm=()=>role==='dm',can=u=>controlsUnit(role,u)
const aliases={concealed:'hide',dashing:'dash',dodging:'dodge',disengaged:'disengage',helping:'help',laughing:'laughter',charm:'charmed',mocked:'mock',sap:'knock',shielded:'shieldSpell',lit:'light',temp:'falseLife',enraged:'nova',prone:'stand',grappled:'escape',restrained:'escape',petrified:'shield',exhaustion:'encumbered',stunned:'knock',incapacitated:'knock',deafened:'thunder',altitude:'jump',tremor:'察觉',nilbogism:'laughter'}
const seconds=t=>Math.max(0,Math.ceil((t-Date.now())/1000))
function statuses(u,compact=false){
  const list=statusList(u,board,state.units)
  if(u.hero)for(const k of Object.values(u.gear))if(items[k]?.attune||k==='goggles')list.push({title:items[k].name,icon:k,detail:items[k].info})
  if(u.hero&&burden(u).total>burden(u).limit)list.push({title:'超重',detail:'携带重量超过负重上限',icon:'encumbered'})
  return list.filter(t=>compact!=='wing'||t.key!=='endFocus'&&t.icon!=='temp').map(({title,detail,key,icon,end,turns})=>{
    const duration=end?seconds(end)+' 秒':turns?turns+' 回合':icon==='mageArmor'?'持续至长休':'生效中'
    const timer=end?'<b data-end="'+end+'">'+seconds(end)+'s</b>':turns?'<b>'+turns+'</b>':''
    const until=end||turns&&(state.clockEnd||u.buffEnd)
    const label=(until?'<i class="buffClock" data-until="'+until+'" data-duration="'+Math.max(icon==='mageArmor'?28800000:['torch','stride','lit'].includes(icon)?3600000:icon==='favor'?60000:6000,(turns||1)*6000,until-Date.now())+'"></i>':turns?'<i class="buffClock" style="--left:'+Math.min(360,360*turns/(icon==='favor'?10:board.skills[icon]?.focus||turns))+'deg"></i>':'')+art(aliases[icon]||icon||'help')+timer+(compact?'':escapeText(title))
    const hint=title+'｜'+duration+'　'+detail
    if(key&&can(u))return button('effect',label,key,hint,'effect actionable')
    return '<span class="effect" data-tip="'+escapeText(hint)+'">'+label+'</span>'
  }).join('')
}
setInterval(()=>{for(const b of document.querySelectorAll('[data-end]')){
  b.textContent=seconds(+b.dataset.end)+'s'
  const node=b.closest('[data-tip]')
  node.dataset.tip=node.dataset.tip.replace(/｜\d+ 秒/,'｜'+seconds(+b.dataset.end)+' 秒')
}},1000)
setInterval(()=>{for(const w of document.querySelectorAll('[data-world]'))w.textContent=seconds(state.clockEnd)+'s';for(const el of document.querySelectorAll('.buffClock[data-until]'))el.style.setProperty('--left',Math.max(0,Math.min(1,(el.dataset.until-Date.now())/el.dataset.duration))*360+'deg')},80)
let walkingTo,water=new Map()
const pendingLoot=new Map()
const shownLogs=()=>state.logs.filter(line=>![...pendingLoot.values()].some(e=>e.object&&line.endsWith(' · 发现了'+e.object.name)))
function syncMovement(msg){
  const reset=msg.reset||!!msg.role
  if(reset)pendingLoot.clear()
  const steps=msg.events||[]
  const found=steps.filter(e=>e.discovery&&e.step&&!reset&&steps.some(m=>m.steps&&m.id===e.id))
  for(const e of found){
    e.index=view.queued(e.id)+e.step
    pendingLoot.set(e.discovery,e)
  }
  for(const event of pendingLoot.values())event.object=null
  if(state.quest)state.quest.objects=state.quest.objects.filter(o=>{
    const e=pendingLoot.get(o.id)
    if(!e)return true
    e.object=o
    return false
  })
  view.sync(state.units,steps,state.fog,reset,state.quest,state.omniscient,state.areas,state.burning,state.fields)
  for(const e of found)view.onStep(e.id,e.index,()=>{
    if(pendingLoot.get(e.discovery)!==e)return
    pendingLoot.delete(e.discovery)
    if(!e.object||!state.quest)return
    state.quest.objects.push(e.object)
    view.refreshObjects(state.quest)
    draw()
  })
}
let aimId,aimSkill,request=0,rank=1,choosing=null
const special=k=>k==='jump'||k==='climb'
const countFor=k=>pickCount(board.skills[k],rank)
function travelMode(k){
  choosing=tab=null;picks=[];skill=skill===k?null:k;draw()
}
function aim(id,e){
  const box=$('#aim')
  const k=skill||id&&defaultAttack(me())
  if(choosing||tab||!id||!unit(id)||!skill&&team(me())===team(unit(id))||!board.skills[k]?.range){
    if(aimId)request++
    aimId=null;box.hidden=true;return
  }
  box.style.left=Math.min(innerWidth-152,e.clientX+16)+'px'
  box.style.top=Math.min(innerHeight-74,e.clientY+16)+'px'
  if(aimId!==id||aimSkill!==k){aimId=id;aimSkill=k;box.hidden=true;send('aim',{to:id,skill:k,picks,request:++request})}
}
const locked=(u,k)=>{
  const s=board.skills[k]
  if(dm())return !u.hp||!!unable(u)
  if(u.limits?.[k]&&u.phbSpent?.[k.split('_').at(-1)]>=u.limits[k])return true
  return !u.hp||!!unable(u)||!!(state.turn&&(state.turn!==u.id&&!s?.reaction||k!=='stand'&&!s?.instant&&(s?.reaction?u.reacted:minorAction(u,s)?state.minor:state.acted)))||
    !!(s?.level&&!(k==='ph_huntersMark'&&u.freeMark)&&(!ranks(u,s.level).some(n=>slotsAt(u,n))||state.turn===u.id&&state.casted))||k==='lay'&&!u.pool
}
const ws=(parent.bg3vttDesktop??parent.game.modules.get('bg3vtt').api).connect(window)
function tip(t){$('#toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3300)}
function send(op,data={}){if(ws.readyState===1)ws.send(JSON.stringify({op,id:selected,...data}))}
ws.onmessage=e=>{
  const msg=JSON.parse(e.data)
  if(msg.library)library=msg.library
  if(msg.aim!=null){
    if(msg.aim!==request||!aimId)return
    if(!msg.chance){
      view.approach(null);$('#aim').hidden=true
      const target=unit(aimId),r=rangeOf(me(),aimSkill,board.skills[aimSkill])
      if(target&&gridDistance(me(),target)>r){
        $('#aim').innerHTML=art(aimSkill)+'<small>'+'无可用路线'+'</small>'
        $('#aim').hidden=false
      }
      return
    }
    const {edge,percent,steps,cost,short,save}=msg.chance,box=$('#aim')
    view.approach(steps,unit(aimId),short)
    box.innerHTML=art(aimSkill)+(save?'豁免失败 ':'')+percent+'%'+(cost?'<span class="walkCost">'+(short?'移动不足 · ':'先移动 ')+feet(cost)+'</span>':'')+(edge?'<small>'+img(edge>0?'ico_advantage':'ico_disadvantage')+(edge>0?'优势':'劣势')+'</small>':'')
    box.className=edge<0?'bad':edge?'good':''
    box.hidden=false
    return
  }
  if(msg.error){walkingTo=null;return tip(msg.error)}
  if(msg.occupied)occupied=msg.occupied
  if(msg.notice)tip(msg.notice)
  if(msg.state){
    const changed=state?.turn!==msg.state.turn
    const before=state?.units.find(u=>u.id===selected)
    if(msg.guide)guide=msg.guide
    state=msg.state
    if(msg.board){board=msg.board;

      if(board.title)document.title=$('#map small').textContent=$('#atlas h2').textContent=board.title
      view=sceneView(board,click,tip,aim)}
    if(msg.geometry?.tiles){
      const {tiles,walls,markers}=msg.geometry,types=Object.keys(board.colors)
      board.ground=[];board.floor=[];board.markers=markers
      for(let i=0;i<tiles.length;i+=3){
        const x=tiles[i]%1024,z=Math.floor(tiles[i]/1024)
        board.ground.push({x,z,height:tiles[i+1]/1000,id:types[tiles[i+2]]})
        board.floor.push(x+','+z)
      }
      board.props=walls.map(n=>({x:n%1024,z:Math.floor(n/1024),kind:'wall',wallHeight:25,cover:9,collision:{move:true,sight:true}}))
    }else if(msg.geometry)Object.assign(board,msg.geometry)
    if(msg.geometry||msg.board)water=waterTiles(board.ground)
    if(msg.restart){selected=dm()?'sun':role;inspected=null;lens=false;conditionsOpen=false;sourceId=null;view.focus({x:9,z:6})}
    if(!lens)syncMovement(msg)
    const after=state.units.find(u=>u.id===selected)
    if(board.relics&&before&&after&&Math.hypot(before.x-after.x,before.z-after.z)>10&&!msg.events?.some(e=>e.steps))view.focus(after)
    if(msg.reset||msg.state.pending||msg.state.rolling){choosing=skill=tab=null;picks=[];closeStory()}
    if(msg.role){
      role=msg.role;choosing=skill=tab=inspected=null
      selected=dm()?state.turn||state.units[0].id:role
      if(!dm()&&unit(role))view.focus(unit(role))
    }
    if(changed){choosing=skill=inspected=null;if(dm())selected=state.turn||selected}
    if(dm()&&!me())selected=heroes()[0].id
    if(!dm()&&unit(role)&&(!can(me())||me()?.gone))selected=role
    if(inspected&&!unit(inspected))inspected=null
    if(msg.role||msg.reset||state.rolling||changed||walkingTo&&walkingTo.id!==selected)walkingTo=null
    if(walkingTo&&!state.pending){
      const intent=walkingTo
      openOnArrival(intent)
      if(!intent.queued&&msg.events?.some(e=>e.steps&&e.id===intent.id))walkingTo=null
    }
    if(msg.role&&role==='lobby')closeStory()
  }
  draw()
}
const escapeText=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const explain=(label,hint)=>'<span class="explain" data-tip="'+escapeText(hint)+'">'+label+'</span>'
function acText(u){
  const base=!u.hero?'基础护甲 '+u.armor:u.gear.护甲==='mail'?'链甲 16':
    (u.gear.护甲==='leather'?'皮甲 11':u.mageArmor?'法师护甲 13':'无甲 10')+' · 敏捷 '+sign(mod(u,1))
  return explain('AC '+armor(u),'护甲等级（AC） · '+u.name+'｜总计 '+armor(u)+'\n'+base+(u.faith?' · 信仰之盾 +2':'')+(u.hero&&wears(u,'cloak')?' · 披风 +1':'')+(u.hero&&wears(u,'ward')?' · 防护装备 +1':'')+(u.hands?.melee[1]==='shield'?' · 盾牌 +2':'')+(u.shielded?' · 护盾术 +5':'')+' = '+armor(u))
}
function weaponBonus(u,ranged){
  const w=attack(u,ranged)
  return (u.hands[ranged?'ranged':'melee'][0]==='dagger'?'敏捷 ':'力量 ')+sign(w.add)+' · 熟练 '+sign(u.pb)+(w.hit!==w.add+u.pb?' · 装备 '+sign(w.hit-w.add-u.pb):'')+(level(u)?' · 力竭 '+sign(-2*level(u)):'')+' = '+sign(w.hit-2*level(u))
}
function button(op,label,id='',hint='',css='',disabled=false){
  return '<button class="'+css+'" data-do="'+op+'" data-id="'+id+'" data-tip="'+escapeText(hint)+'" '+(hint&&label.includes('<img')?'aria-label="'+escapeText(hint.split('｜')[0])+'" ':'')+(disabled?'disabled':'')+'>'+label+'</button>'
}
const hp=u=>'<span class="hp" style="--life:'+100*u.hp/u.max+'%">'+u.hp+'/'+u.max+'</span>'
const token=u=>'<span class="token">'+portrait(u)+hp(u)+'</span>'
const slots=n=>'<i class="slot"></i>'.repeat(Math.max(0,n))
function lobby(){
  $('#lobby').innerHTML='<div class="crest"></div><small>'+escapeText(board.title||'烬火地窟')+'</small><h1>选择你的冒险者</h1><div class="cards">'+heroes().map((u,i)=>{
    const busy=occupied.includes(u.id)
    return button('choose','<small>—　'+['Ⅰ','Ⅱ','Ⅲ','Ⅳ'][i]+'　—</small><div class="stage" id="pose-'+u.id+'">'+(u.model?'':art(u.id))+'</div>'+hp(u)+'<h2>'+u.name+'</h2><small>'+u.race+'　·　'+u.title+'</small><div class="starting">'+[...u.skills,...(u.prepared||[])].slice(0,5).map(art).join('')+'</div><strong>'+(busy?'已被选择':'进入场景')+'</strong>',u.id,'','card',busy)
  }).join('')+'</div><p>选择一名角色加入队伍</p>'
  for(const u of heroes())display(u,$('#pose-'+u.id))

}
const nearby=o=>Math.hypot(o.x-me().x,o.z-me().z,(me().altitude||0)/5)<=2
function openOnArrival(intent){
  if(intent.queued||selected!==intent.id)return
  const target=()=>state.quest?.objects.find(o=>o.id===intent.to)
  if(!target()||!nearby(target()))return
  intent.queued=true
  view.afterWalk(intent.id,()=>{
    if(walkingTo!==intent)return
    walkingTo=null
    const o=target()
    if(o&&selected===intent.id&&me()?.hp&&!me().gone&&!state.pending&&!state.rolling&&!tab&&!inspecting()&&nearby(o))
      showStory(o.id,state,me(),button)
  })
}
function click(id,p,object,shift=false){
  walkingTo=null
  if(tab||role==='lobby')return
  if(choosing)return tip('请先选择法术位')
  if(skill==='fireball'||board.skills[skill]?.area&&!['self','splash'].includes(board.skills[skill].area[0])){
    const point=id?unit(id):p
    if(!point)return
    send(skill==='fireball'?'fireball':'castArea',{skill,x:point.x,z:point.z,value:$('#breathShape')?.value,rank:skill==='fireball'?Number($('#fireRank')?.value||3):rank});skill=null;return draw()
  }
  if(special(skill)){
    if(id===selected&&$('#jumpKind')?.value==='high')p=me()
    if(!p)return tip('请点击落脚点')
    send(skill,{x:p.x,z:p.z,value:$('#jumpKind')?.value});skill=null;return draw()
  }
  if(skill==='hand'&&object){
    const o=state.quest?.objects.find(v=>v.id===object)
    if(!o?.item)return tip('请选择可移动的物品')
    handObject=object
    return draw()
  }
  if(skill==='hand'&&handObject){
    if(!p)return tip('请点选放下物品的地格')
    send('handObject',{to:handObject,x:p.x,z:p.z})
    handObject=skill=null
    return draw()
  }
  if(object){
    const o=state.quest?.objects.find(o=>o.id===object)
    if(!o)return
    walkingTo={id:selected,to:object}
    if(nearby(o))return openOnArrival(walkingTo)
    return send('approach',{to:object})
  }
  if(id&&id!==selected&&((dm()&&shift)||(!dm()&&!skill&&!can(unit(id))&&team(unit(id))!==team(me())))){
    const k=defaultAttack(me())
    if(!k)return tip('未装备武器')
    skill=null
    send('approach',{to:id,skill:k})
    return draw()
  }
  if(skill){
    if(!id)return tip('点选目标，或按 Esc 取消')
    const s=board.skills[skill]
    if(s.picks){
      const t=unit(id)
      if(skill!=='missile'&&picks.includes(id)){picks=picks.filter(k=>k!==id);return draw()}
      if(picks.length>=countFor(skill))return tip('已选满，请施放或撤回')
      if(!t?.hp||t.marked||t.blocked||!state.fog.visible.includes(t.x+','+t.z))return tip('请选择可见且未倒地的目标')

      picks.push(id)
      return draw()
    }
    const value=['throw','improvise'].includes(skill)?$('#objectWeapon')?.value:skill==='lay'?Number($('#layPoints')?.value||me().pool):$('#assistSkill')?.value
    send(['strike','knock','scepter','shoot'].includes(skill)?'approach':me().hero&&s.range?'castPath':'skill',{skill,rank,to:id,value});skill=null
  }else if(id){
    if(can(unit(id))){sourceId=selected;selected=id}
    inspected=id
  }else if(p){inspected=null;send('move',p)}
  draw()
}
function cast(k,n){
  if(!actions(me()).includes(k)||locked(me(),k))return
  picks=[];handObject=null
  rank=n||1
  choosing=null
  if(k==='ph_huntersMark'&&me().freeMark)n=1
  if(!n&&board.skills[k].level){choosing=k;skill=null;return draw()}
  if(!board.skills[k].range){skill=null;send('skill',{skill:k,rank,to:selected})}
  else skill=skill===k?null:k
  draw()
}
function attackText(u,ranged,markup=false){
  const w=attack(u,ranged)
  w.hit-=2*level(u)
  return '命中 '+(markup?explain(sign(w.hit),weaponBonus(u,ranged)):sign(w.hit))+' · '+(w.die?'1d'+w.die:'1')+sign(w.add)+(ranged?' · '+w.normal*5+'/'+w.range*5+' 尺':' · 5 尺')
}
function spellTip(k,u=me()){
  const s=board.skills[k],r=rangeOf(u,k,s)
  const weapon=['shoot','strike','knock','scepter'].includes(k)
  const limit=u.limits?.[k],charges=limit?' · '+(limit-(u.phbSpent?.[k.split('_').at(-1)]||0))+'/'+limit+' 次':''
  const title=weapon&&u.hero?items[u.hands[k==='shoot'?'ranged':'melee'][0]]?.name:''
  return (title?title+' · ':'')+s.name+charges+(s.level===0?'　戏法':s.level?'　'+s.level+' 环':'')+' · '+(r?feet(r):'自身')+(s.minor?' · 附赠动作':'')+'｜'+(weapon?attackText(u,k==='shoot')+' ':'')+(s.desc||'')
}
function itemTip(k,count=1){
  const i=items[k]
  const info=i.info&&!i.hand&&!i.slot?i.info:board.gearText?.[k]||i.quest||(i.hand||i.slot?(i.info||'')+' · 点击穿脱':'恢复 '+i.heal+' 生命')
  return i.name+(i.attune?' · 需同调':'')+'｜'+info+' · '+i.lb+' 磅'+(count>1?' / 件　共 '+Number((count*i.lb).toFixed(2))+' 磅':'')
}
function itemButton(u,k,n='',css=''){
  return button('item',art(k)+'<em>'+n+'</em>',k,itemTip(k,n),'slot '+css,!can(u))
}
function decision(a){
  const el=$('#decision'),p=state.pending
  el.hidden=!p&&!state.rolling
  if(el.hidden)return
  if(state.rolling&&!p){
    const swaps=state.units.filter(u=>can(u)&&u.alert&&!u.disabled?.alert&&!u.swapUsed&&!unable(u)&&u.initiative!=null&&u.reactionPrefs?.alert!=='off').map(u=>'<div>警戒 · '+u.name+' 交换先攻 '+state.units.filter(v=>v!==u&&team(v)===team(u)&&v.initiative!=null&&!unable(v)).map(v=>button('swap',v.name,u.id+'|'+v.id)).join('')+'</div>').join('')
    el.innerHTML=swaps+'<strong>先攻检定</strong><div>'+state.units.filter(u=>u.initiative!=null).map(u=>u.name+' '+u.initiative).join('　›　')+'</div>'+(dm()?button('start','开始第一轮'):'等待主持人确认')
    return
  }
  if(p.waiting){el.textContent='等待豁免或反应…';return}
  const u=unit(p.id),isSave=p.kind==='save'
  if(['smite','contest','swap'].includes(p.choice)){
    el.innerHTML='<strong>'+escapeText(u.name+' · '+p.title)+'</strong><div>'+escapeText(p.source+' · '+p.detail)+'</div>'+(p.ranks?p.ranks.map(n=>button('react',n?n+' 环':'免费',n)).join(''):button('react',p.accept,'yes'))+button('react',p.choice==='contest'?'敏捷豁免':'放弃','no')
    return
  }
  const bonus=isSave?attributes[p.stat]+'豁免 '+sign(p.bonus)+'　DC '+p.dc+(p.autoFail?' · 自动失败':!!p.advantage===!!p.disadvantage?'':p.advantage?' · 优势':' · 劣势'):'反应'
  const yes=isSave?(p.autoFail?'确认失败':'掷'+attributes[p.stat]+'豁免'):p.accept
  el.innerHTML='<strong>'+escapeText(u.name+' · '+p.title)+'</strong><div>'+escapeText(p.source+' · '+p.detail)+'<br>'+bonus+'</div>'+
    button('react',yes,'yes')+button('react',isSave?'自愿失败':'放弃','no')+
    (u.hero?'<small>玩家和主持人均可提交，以首次提交为准</small>':'')
}
function draw(){
  hideHint()
  const waiting=role==='lobby'
  $('#lobby').hidden=!waiting;$('#hud').hidden=waiting;$('#sheet').hidden=!tab
  if(waiting){view.select(null,0);return lobby()}
  const a=me(),t=unit(inspected)||a
  const active=actions(a),battle=!!state.turn
  decision(a)
  if(!special(skill)&&((!active.includes(skill)&&!directAttack(a,skill))||locked(a,skill)))skill=null
  if(choosing&&(tab||!active.includes(choosing)||locked(a,choosing)||state.pending||state.rolling))choosing=null
  view.select(a.id,special(skill)?skill==='jump'?jumpRange(a):0:skill?rangeOf(a,skill,board.skills[skill]):0,battle&&!dm()?(state.turn===a.id?state.moves:0):Infinity,state.turn,skill,picks)
  const oldStrip=$('.initiative'),oldScroll=oldStrip?.scrollLeft||0,previous=oldStrip?.querySelector('.current')?.dataset.id
  $('aside').innerHTML=button('party',img('ico_sheet_active_d'),'','队伍详情 [ Tab键 ]','partyKey')+heroes().map(u=>{
    const pets=state.units.filter(t=>!t.hero&&!t.gone&&[t.summoner,t.ownerId,t.summonerId].includes(u.id))
    return '<div class="partyRow">'+button('portrait',token(u),u.id,u.name+'｜点击聚焦，施法时选择目标',u.id===a.id?'on':'')+'<div class="partyBuffs">'+statuses(u,true)+'</div>'+
      (pets.length?'<div class="summons">'+button('summonGroup','⛓','','开关召唤分组')+(groupSummons?pets.map(t=>button('unit',token(t),t.id,t.name)).join(''):'')+'</div>':'')+'</div>'
  }).join('')+'<div class="partyTools">'+button('previewOnly',img('ico_party_groupAll_d'),'','队伍分组 · 尚未接入','',true)+button('previewOnly',img('ico_party_hideAll_d'),'','全队躲藏 · 尚未接入','',true)+'</div>'+
    (dm()?'':button('choose','换人','lobby','释放当前角色并返回选人大厅','switch'))
  $('header').innerHTML='<div class="initiative">'+(battle?'第 '+state.round+' 轮　':'')+state.units.filter(u=>board.cave
    ?!u.gone&&(battle?u.initiative!=null:!u.hero&&Math.hypot(u.x-a.x,u.z-a.z)<=13)
    :state.worldTurns?u.initiative!=null:battle||!u.hero).map(u=>button('unit',portrait(u)+(u.focusTurns?'<span class="initFocus" data-tip="'+escapeText('专注 · '+(board.skills[u.focusSpell]?.name||'专注')+'｜'+u.focusTurns+' 回合')+'">'+art(u.focusSpell)+'</span>':'')+(conditionsOf(u).length?'<small class="badge">'+effects[conditionsOf(u)[0]][0]+'</small>':'')+(u.initiative!=null&&!state.worldTurns?'<b>'+u.initiative+'</b>':''),u.id,u.name+(u.goblin?' · 迅捷逃逸 · 优势命中额外 1d4':'')+(u.marked?' · 位置已知，攻击劣势':'　'+u.hp+'/'+u.max),(team(u)==='party'?'ally ':'enemy ')+(u.id===state.turn?'on current':''))).join('')+(state.worldTurns?'<span class=worldMark data-tip=环境回合>◎</span>':'')+'</div>'+
    '<div class="target">'+t.name+(t.blocked?' · 视线受阻':t.marked?' · 隐身 · 攻击劣势':'')+(t.shielded?' · 护盾术':'')+(t.enraged?' · 狂怒':'')+'　'+acText(t)+hp(t)+(t.charm?' · 魅惑': '')+(t.mocked?' · 嘲弄劣势':'')+(t.laughing?' 狂笑 · 失能 · 倒地':t.prone?' 倒地':'')+(t.concealed&&dm()?' · 躲藏 DC '+t.stealth:'')+(dm()&&a.concealed?button('noise','出声破隐'):'')+(t.id==='nilbog'?button('reference','原文','nilbog'):'')+(dm()?button('hp','−','-1')+button('hp','+','1')+button('combat',state.worldTurns?'退出回合模式':battle?'脱离战斗':'进入战斗')+(board.road?button('reveal',state.units.some(u=>u.goblin&&u.concealed)?'显示地精':'隐藏地精'):''):'')+'</div>'
  const strip=$('.initiative'),current=strip.querySelector('.current')
  strip.style.display=dm()?'':'none'
  strip.scrollLeft=oldScroll
  if(current){
    current.setAttribute('aria-current','step')
    if(previous!==current.dataset.id)strip.scrollLeft=current.offsetLeft-(strip.clientWidth-current.offsetWidth)/2
  }
  strip.onwheel=e=>{if(strip.scrollWidth>strip.clientWidth){e.preventDefault();strip.scrollLeft+=e.deltaY||e.deltaX}}
  if(!t.hero)$('.target').insertAdjacentHTML('beforeend',button('inspectUnit','查看状态',t.id))
  const fog=lens&&state.lenses?.[a.id]
  if(fog)view.sync(state.units,[],fog,true,state.quest,false)
  $('#mapKeys').innerHTML=button('miniZoom','＋','1','放大小地图')+button('miniZoom','−','-1','缩小小地图')+button('focus',img('ico_centerCam_d'),'','聚焦角色')+button('map',img('ico_map_d'),'','地图 [ M键 ]')+button('fold',img('ico_combatlog_d'),'','开关冒险记录')
  updateMap(board,fog?{...state,fog}:state,selected,view.focus)
  const controls=$('#training')
  const wet=water.has(a.x+','+a.z)&&!(a.altitude>0)
  controls.innerHTML='<div class="readout">'+(!state.turn?'世界 · 第 '+(state.worldRound||1)+' 回合<br>':state.worldTurns?'环境回合 · <b data-world></b><br>':'')+(span(a)>1?'大型 · 2×2 格 · ':'')+(wet?'游泳 '+(a.altitude||0)+' 尺':a.altitude?(a.climbing?'攀爬 ':'飞行 ')+a.altitude+' 尺':'地面')+' · 速度 '+(wet?a.swim||speed(a)/2:speed(a))+' 尺<br>下次斜移 '+5*(1+(a.dragCost||0)+Number(!!prone(a))+Number(wet&&!a.swim))+' 尺</div>'+
    state.units.filter(t=>t.conditions?.grappled===a.id).map(t=>button('drag',a.dragId===t.id?'停止拖带':'拖带',t.id,t.name+' · '+(a.dragCost?'每尺额外消耗一尺':'拖带开关'))+button('release','松手',t.id,t.name)).join('')+
    (wet?'<div class="flightKeys">'+button('rise','R ↑','5','上浮 5 尺','',!a.altitude&&!a.fly)+button('rise','F ↓','-5','下潜 5 尺','',-a.altitude>=water.get(a.x+','+a.z))+'</div>':a.fly?'<div class="flightKeys">'+button('rise','R ↑','5','升高 5 尺')+button('rise','F ↓','-5','降低 5 尺','',!a.altitude)+
      button('flight',a.altitude?'降落':'起飞')+'<small>飞行'+(battle?'剩余 '+(state.turn===a.id?Math.max(0,(movementLimit(a,true)-state.spent)*5):0):'速度 '+speed(a,true))+' 尺</small></div>':'')+
    (dm()?(a.hero?button('library','PHB','','规则库 [ F7 ]'):'')+button('conditions','状态','','设置状态与来源'):'')+
    (dm()&&board.training?button('lens',lens?'返回全图':'角色视角')+
      button('sky',({day:'日光',night:'灯光',blackout:'无光'})[state.sky],'','切换日光、仅灯光、关闭场景灯光')+
      button('resetTraining','重置训练场'):'')
  if((board.deep||board.relics)&&dm()){
    const markers=board.markers||[]
    const nearest=closestSite()
    controls.innerHTML+='<div class="deepTools"><select id="deepSite" aria-label="定位地图区域">'+markers.map(p=>'<option value="'+p.number+'" '+(p===nearest?'selected':'')+'>'+p.number+' · '+escapeText(p.name)+'</option>').join('')+'</select>'+button('deepFocus','定位')+'</div>'
    if(board.deep==='whorlstone')controls.innerHTML+='<div class="deepTools">'+button('deepArea','环境','theme','切换所选区域的主题对象 [Alt+T]')+button('deepArea','门','door','开关门 [Alt+O]')+button('deepArea','桥','bridge','切换方尖碑大厅的桥 [Alt+B]')+button('deepArea','复原','reset','复原当前区域环境 [Alt+R]')+'</div>'
    if(board.relics)controls.innerHTML+='<div class="deepTools">'+button('relocate','全队前往','party')+button('relocate','仅选中','single')+button('guide','手册')+'</div>'
    $('#deepSite').onchange=()=>visitSite(+$('#deepSite').value)
  }
  if(conditionsOpen&&dm()){
    const others=state.units.filter(u=>u!==a)
    const src=others.find(u=>u.id===sourceId)||others[0]
    controls.innerHTML+='<section class="conditions"><label>来源 <select id="origin">'+others.map(u=>'<option value="'+u.id+'" '+(u===src?'selected':'')+'>'+u.name+'</option>').join('')+'</select></label><div>'+
      Object.entries(effects).map(([k,[label,info]])=>button('condition',label,k,info,has(a,k)?'on':'')).join('')+'</div>'+button('coverSave','敏捷豁免')+(a.hero?button('listenTest','听觉察觉'):'')+button('condition','清除状态','clear')+
      (!battle&&a.hero?'<div>法术位 <select id="slotTier">'+Array.from({length:8},(_,i)=>'<option value="'+(i+2)+'">'+(i+2)+' 环</option>').join('')+'</select><select id="slotAmount">'+[1,2,3,4,0].map(n=>'<option>'+n+'</option>').join('')+'</select>'+button('setSlots','设置并补满')+'</div>':'')+'</section>'
  }
  const minor=!a.hp||!dm()&&battle&&(state.turn!==a.id||state.minor)
  const count=countFor(skill)
  const bless=skill!=='missile'
  const choices=skill==='guidance'?checks.flat():skill==='help'?a.prof||[]:[]
  const savedSelections=['breathShape','fireRank','jumpKind','objectWeapon','asWeapon'].map(k=>[k,$('#'+k)?.value])
  const selector=skill==='sp_Dragonborn_BreathWeapon'?'<select id="breathShape"><option value="cone">15 尺锥形</option><option value="line">30 尺线形</option></select>':skill==='fireball'&&dm()?'<select id="fireRank">'+Array.from({length:7},(_,i)=>'<option value="'+(i+3)+'">'+(i+3)+' 环 · '+(8+i)+'d6</option>').join('')+'</select>':['throw','improvise'].includes(skill)?'<select id="objectWeapon">'+[...new Set([...Object.keys(a.bag),...Object.values(a.hands).flat()])].filter(k=>k&&items[k]).map(k=>'<option value="'+escapeText(k)+'">'+items[k].name+'</option>').join('')+'</select>'+(dm()?'<select id="asWeapon"><option>钝击</option><option>穿刺</option><option>挥砍</option><option>火焰</option><option value="club">等效短棒</option><option value="sword">等效长剑</option><option value="javelin">等效标枪</option></select>'+button('assignWeapon','裁定'):''):choices.length?'<select id="assistSkill" aria-label="协助或神导的技能">'+choices.map(k=>'<option>'+k+'</option>').join('')+'</select>':''
  const selection=count?'<span class="picks"><b class="pickDial" style="--arc:'+360*picks.length/count+'deg">'+(count-picks.length)+'</b>'+picks.length+'/'+count+' · '+(picks.map(id=>unit(id)?.name||'不可见').join('、')||(bless?'选择 1 至 '+count+' 个目标':'逐枚点选，可重复'))+
    button('unpick','撤回','','','',!picks.length)+button('launch','✓ '+(bless?'施放':'发射'),'','已选目标立即施放','',!picks.length)+button('cancelCast','取消')+'</span>':skill==='help'?(choices.length?'选队友辅助检定或选敌人干扰':'选邻近敌人干扰'):skill==='hand'?(handObject?'点选放下物品的地格':'选择物品，或点选生物由主持人裁定'):'请选择目标'
  $('footer').innerHTML=toolbar({a,board,button,spellTip,itemTip,locked,minor,skill,choosing,draw,state,token,statuses,dm:dm()})+
    (skill&& !['strike','shoot'].includes(skill)||battle&&!skill?'<div class="status">'+(skill?special(skill)?(skill==='jump'?'<select id="jumpKind"><option value="long">跳远 '+feet(jumpRange(a))+'</option><option value="high">跳高 '+highJump(a)+' 尺 · 触及 '+(highJump(a)+1.5*(a.heightFeet||5))+' 尺</option></select> '+(a.runUp>=10?'助跑':'立定'):'攀爬 · 选择落点 · 双倍移动消耗'):board.skills[skill].name+'　·　'+selector+selection:(unit(state.turn)?.name||'迷雾中')+'　'+feet(state.moves))+'</div>':'')+
    (skill==='lay'?'<select id="layPoints" aria-label="圣疗点数">'+Array.from({length:dm()?a.poolMax:a.pool},(_,i)=>'<option value="'+(i+1)+'">圣疗 '+(i+1)+'</option>').join('')+'</select>':'')
  for(const [key,v] of savedSelections){const el=$("#"+key);if(el&&[...el.options].some(o=>o.value===v))el.value=v}
  wireBar()
  const logs=$('#logs')
  logs.replaceChildren(...(chatOnly?state.chat||[]:shownLogs()).map(l=>{const d=document.createElement('div');d.textContent=l;return d}))
  logs.scrollTop=logs.scrollHeight

  if(tab)panel()
  else party=false
  if(inspecting())showStory(inspecting(),state,a,button)
}
function resources(u){
  const n=mod(u,u.casting)+u.pb
  const bonus=attributes[u.casting]+' '+sign(mod(u,u.casting))+' · 熟练 '+sign(u.pb)
  return '法术攻击 '+explain(sign(n),bonus+' = '+sign(n))+' · '+explain('DC '+(8+n),'基础 8 · '+bonus+' = '+(8+n))+(u.pool!=null?' · 圣疗 '+u.pool+'/'+u.poolMax:u.recovery!=null?' · 奥术回想 '+(u.recovery?'可用':'已用'):'')
}
function directAttack(a,k){
  return !!(a.hero&&((k==='strike'&&a.hands.melee[0])||(k==='shoot'&&a.hands.ranged[0])))
}
let beastDetail=false,position,dragging
function monsterSheet(u){
  const race=u.race||u.creatureType||(u.goblin||u.nilbogism?'地精':({spider:'巨蜘蛛',skeleton:'骷髅',undead:'不死生物',wraith:'缚灵',zombie:'僵尸',drow:'卓尔',brute:'熊地精'}[u.mini]||u.name))
  const row=(k,v)=>'<div class="dataRow"><span>'+k+'</span>'+v+'</div>'
  const saves=attributes.map((n,i)=>{
    const roll=saving(u,i)
    return button('check',n[0]+'<br>'+sign(saveBonus(u,i)+roll.bonus),n,n+'豁免｜'+(roll.fail?'自动失败':roll.dis?'劣势':'检定'),u.saves?.includes(i)?'trained':'',!can(u))
  }).join('')
  const stats=attributes.map((n,i)=>'<span>'+n[0]+'<b>'+(u.stats?.[i]??'—')+'</b></span>').join('')
  const details=row('生命值',u.hp+'/'+u.max)+(u.temp?row('临时生命',u.temp):'')+row('护甲等级',acText(u))+row('种族',escapeText(race))+'<h3>属性</h3>'+
    row('先攻',sign(u.goblin||u.nilbogism?2:0))+row('移动速度',speed(u,false)+' 尺')+
    [[u.fly,'飞行'],[u.dark,'黑暗视觉范围'],[u.blindsight,'盲视'],[u.tremor,'震颤感知']].map(([n,k])=>n?row(k,n+' 尺'):'').join('')+
    row('类别',escapeText(race))+row('体型',['微型','小型','中型','大型','巨型','超巨型'][u.size??(u.goblin||u.nilbogism?1:2)]||'—')+
    (u.weight?row('重量',u.weight+' 磅'):'')+(u.stats?row('负重',u.stats[0]*15+' 磅'):'')+'<h3>熟练项加值 '+(u.pb?sign(u.pb):'—')+'</h3>'+escapeText(u.training||'')+'<h3>豁免检定加值</h3><div class="saves">'+saves+'</div><h3>标签</h3>'+escapeText([race,...(u.tags||[])].join(' · '))
  const main='<p>'+escapeText(race)+(u.level?' · 等级 '+u.level:'')+'</p><div class="beastFace">'+token(u)+'<div class="acBadge">'+acText(u)+'</div></div><h2>'+escapeText(u.name)+'</h2><div class="numbers">'+stats+'</div><h3>抗性</h3>'+escapeText(u.resistances?.join?.(' · ')||'—')+'<h3>重要特性</h3>'+
    (u.goblin?'迅捷逃逸 · 优势命中额外 1d4 伤害':'')+(u.nilbogism?'林布哥症 · 逆转命运':'')+
    u.skills.map(k=>button('cast',art(k)+board.skills[k].name,k,spellTip(k,u),'featureLine',!can(u)||locked(u,k))).join('')+'<div class="conditionsList">'+statuses(u)+'</div>'
  return '<article class="folio beast">'+button('close','×','','关闭','close')+'<div class="folioHead"></div><div class="pose">'+(u.model?'':portrait(u))+'</div><div class="overview"><div class="subtabs">'+['总览','详情'].map((n,i)=>button('beastTab',img(i?'ico_identity_d':'ico_class'),i,n,i===Number(beastDetail)?'active':'')).join('')+'</div><div class="paper scroll">'+(beastDetail?details:main)+'</div></div></article>'
}
function place(){
  const panel=$('#sheet.single .folio')
  if(!position||!panel||$('#sheet').hidden)return
  const r=panel.getBoundingClientRect()
  panel.style.translate='none'
  const base=panel.getBoundingClientRect()
  const x=Math.max(0,Math.min(innerWidth-r.width,position.x))
  const y=Math.max(26,Math.min(innerHeight-r.height,position.y))
  panel.style.translate=(x-base.x)+'px '+(y-base.y)+'px'
}
const sheet=$('#sheet')
sheet.addEventListener('pointerdown',e=>{
  if(e.button||!e.target.closest('.single .folioHead,.single .heroTitle')||e.target.closest('button,input'))return
  const r=e.target.closest('.folio').getBoundingClientRect()
  dragging={dx:e.clientX-r.x,dy:e.clientY-r.y}
  sheet.setPointerCapture(e.pointerId);e.preventDefault()
})
sheet.addEventListener('pointermove',e=>{
  if(!dragging)return
  position={x:e.clientX-dragging.dx,y:e.clientY-dragging.dy};place()
})
sheet.onlostpointercapture=()=>dragging=null
window.addEventListener('resize',place)
function panel(){
  const u=unit(person)
  if(!u){tab=null;$('#sheet').hidden=true;return}
  if(!u.hero){
    sheet.className='veil single'
    sheet.innerHTML=monsterSheet(u)
    display(u,sheet.querySelector('.pose'));place()
    return
  }
  folio({tab,party,person:u,heroes:heroes(),selected,button,board,state,can,locked,resources,spellTip,itemButton,weaponBonus,acText,escapeText,statuses});place()
}
function open(k,all=false){
  party=!!k&&all
  if(!tab||!unit(person)?.hero||party)person=k==='sheet'?(unit(inspected)?.id||selected):me().hero?selected:heroes()[0].id
  if(party||k==='book'||k==='bag')if(!unit(person)?.hero)person=heroes()[0].id
  if(k==='sheet'&&unit(person)?.hero&&!party)subpage(person,'statView',2)
  tab=k;skill=null;clearSearch();draw()
}
document.addEventListener('input',e=>{if(e.target.id==='search')searchBag(e.target.value)})
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-do]')
  if(!b)return
  const {do:op,id}=b.dataset
  const who=b.closest('[data-hero]')?.dataset.hero||b.closest('.partyRow')?.querySelector('[data-do=portrait]')?.dataset.id||(b.closest('#sheet')?person:selected)
  if(['barPage','barFilter','barRows','barLock','campMenu','previewOnly'].includes(op))return
  switch(op){
    case 'setSlots':return send('slotCapacity',{rank:+$('#slotTier').value,value:+$('#slotAmount').value})
    case 'miniZoom':return miniZoom(+id)
    case 'logSize':logHeight=Math.max(6,Math.min(45,logHeight+Number(id)*4));$('#logs').style.maxHeight=logHeight+'vh';return
    case 'party':return party&&tab?open(null):open('bag',true)
    case 'summonGroup':groupSummons=!groupSummons;return draw()
    case 'sortBag':sortBag();return panel()
    case 'reactionPage':person=who;subpage(person,'spellView',2);return open('book')
    case 'reactionPref':{const [skill,value]=id.split(':');return send(op,{id:who,skill,value})}
    case 'statView':case 'spellView':subpage(who,op,id);return panel()
    case 'beastTab':beastDetail=!!Number(id);return panel()
    case 'inspectUnit':party=false;beastDetail=false;person=id;tab='sheet';skill=null;return draw()
    case 'effect':{
      if(id==='endFocus')return send('endFocus',{id:who})
      return send('skill',{id:who,to:who,skill:id==='stand'?'stand':'escape',value:id})
    }
    case 'rise':return send('flight',{value:Number(id)})
    case 'guide':return openGuide(board.markers.find(m=>m.number===+$('#deepSite').value)?.chapter??0)
    case 'relocate':return send('relocate',{value:+$('#deepSite').value,skill:id})
    case 'deepFocus':return visitSite(+$('#deepSite').value)
    case 'deepArea':return changeArea(id,+$('#deepSite').value)
    case 'lens':lens=!lens;if(!lens)view.sync(state.units,[],state.fog,true,state.quest,true);return draw()
    case 'conditions':conditionsOpen=!conditionsOpen;return draw()
    case 'coverSave':return send('check',{value:'敏捷',to:$('#origin').value})
    case 'listenTest':return send('check',{value:'察觉',sense:'hearing'})
    case 'condition':sourceId=$('#origin').value;return send(op,{value:id,to:sourceId})
    case 'sky':return send(op,{value:({day:'night',night:'blackout',blackout:'day'})[state.sky]})
    case 'library':if(dm()&&me().hero)openLibrary(library,me,send,escapeText,draw);return
    case 'unpick':picks.pop();return draw()
    case 'travelMode':return travelMode(id)
    case 'chooseRank':if(choosing)return cast(choosing,+id);return
    case 'cancelCast':choosing=skill=null;picks=[];return draw()
    case 'launch':
      if(picks.length&&picks.length<=countFor(skill)&&!locked(me(),skill))send('castPath',{skill,rank,to:picks[0],picks})
      picks=[];skill=null;return draw()
    case 'start':case 'disengage':return send(op)
    case 'assignWeapon':return send('equivalent',{to:$('#objectWeapon').value,value:$('#asWeapon').value})
    case 'passive':return send('passive',{id:who,value:id})
    case 'swap':{const [from,to]=id.split('|');return send('swap',{id:from,to})}
    case 'react':return send('react',{nonce:state.pending?.nonce,value:id!=='no',rank:id==='0'?0:+id||1})
    case 'logTab':
      chatOnly=id==='chat'
      for(const el of document.querySelectorAll('[data-do="logTab"]'))el.classList.toggle('on',el===b)
      $('#journal').classList.remove('folded');return draw()
    case 'dismiss':return closeStory()
    case 'camp':return showStory(id,state,me(),button)
    case 'rest':closeStory();return send('rest',{value:id})
    case 'interact':send('interact',{to:inspecting(),value:id});closeStory();return
    case 'map':return toggleMap()
    case 'category':return
    case 'reference':{
      const dialog=document.createElement('dialog')
      dialog.className='entry'
      dialog.textContent=board.rules[id]
      dialog.prepend(Object.assign(document.createElement('button'),{textContent:'关闭',onclick:()=>dialog.close()}))
      dialog.onclose=()=>dialog.remove()
      document.body.append(dialog);dialog.showModal();return
    }
    case 'attack':choosing=null;
      if(b.closest('#sheet'))selected=who
      if(!directAttack(me(),id)||locked(me(),id))return
      skill=skill===id?null:id;tab=null;picks=[];return draw()
    case 'drag':case 'release':return send(op,{to:id})
    case 'weapon':choosing=skill=null;return send('weapon',{value:id})
    case 'choose':return send('choose',{to:id})
    case 'portrait':case 'unit':if(tab&&unit(id)?.hero){person=id;if(dm())selected=id;return draw()}if(!skill&&!e.shiftKey)view.focus(unit(id));return click(id,null,null,e.shiftKey)
    case 'focus':return view.focus(me())
    case 'roll':return send('roll',{value:'1d20'})
    case 'hp':return send('hp',{to:inspected||selected,value:Number(id)})
    case 'togglePanel':subpage(selected,'statView',0);return open(tab===id&&!party?null:id)
    case 'panel':return open(id,party)
    case 'person':if(dm())selected=id;person=id;party=false;clearSearch();return draw()
    case 'close':return open(null)
    case 'cast':if(special(id))return travelMode(id);if(tab){if(b.closest('#sheet'))selected=who;tab=inspected=null}return cast(id)
    case 'check':{if(id==='察觉')open(null);return send('check',{id:who,value:id,to:inspected!==who?inspected:undefined})}
    case 'ritual':return send('ritual',{id:who,skill:id})
    case 'prepare':return send('prepare',{id:who,skill:id})
    case 'item':if(id==='fireScroll'){if(!can(unit(who)))return;selected=who;tab=null;return cast('fireball')}if(items[id]?.quest)return tip(items[id].quest);return send('item',{id:who,value:id})
    case 'fold':return $('#journal').classList.toggle('folded')
    default:send(op)
  }
})
$('form').onsubmit=e=>{
  e.preventDefault()
  const input=$('form input'),value=input.value.trim()
  if(!value)return
  send('chat',{value});input.value='';input.blur()
}
function closestSite(){
  const p=view.center()
  const d=o=>Math.hypot(p.x-o.x,p.z-o.z)
  return board.markers?.reduce((best,o)=>!best||d(o)<d(best)?o:best,null)
}
function visitSite(n){
  const site=board.markers?.find(o=>o.number===n)
  if(!site)return
  view.focus(site)
  if($('#deepSite'))$('#deepSite').value=n
  tip(n+' · '+site.name)
}
function changeArea(skill,value){
  if(skill==='bridge'&&value!==14)return tip('请先定位到第 14 区方尖碑大厅')
  if(skill==='door'&&![7,8,10,14].includes(value))return tip('第 7、8、10、14 区设有门')
  send('area',{value,skill})
}
window.addEventListener('keydown',e=>{
  if(!state||role==='lobby'||ws.readyState!==1)return
  if(e.code==='F7'&&dm()&&me().hero){e.preventDefault();return openLibrary(library,me,send,escapeText,draw)}
  if(board.deep&&dm()&&e.altKey&&!e.repeat&&!tab&&!inspecting()&&!e.target.closest('input,textarea,[contenteditable]')){
    const num=/^Digit([0-9])$/.exec(e.code)
    const action=({KeyT:'theme',KeyO:'door',KeyB:'bridge',KeyR:'reset'})[e.code]
    if(num){e.preventDefault();return visitSite((+num[1]||10)+(e.shiftKey?10:0))}
    if(action&&board.deep==='whorlstone'){e.preventDefault();return changeArea(action,closestSite().number)}
  }
  if(inspecting()&&!(e.ctrlKey&&e.key.toLowerCase()==='z')){if(e.key==='Escape')closeStory();return}
  if(!e.target.matches('input')&&!e.repeat){
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();skill=null;return send('undo')}
    if(!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()==='m'){if(tab)open(null);return toggleMap()}
  }
  if(!$('#atlas').hidden){if(e.key==='Escape')toggleMap();return}
  if(e.key==='Escape'&&hint.classList.contains('pinned'))return hideHint()
  if(e.key==='Escape'){walkingTo=null;choosing=tab=skill=inspected=null;draw();return}
  if(e.target.matches('input')||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
  if(!tab&&!e.isComposing&&!e.target.closest('select,textarea,[contenteditable],dialog')&&(me()?.fly||water.has(me()?.x+','+me()?.z))&&['KeyR','KeyF'].includes(e.code)){
    e.preventDefault()
    return send('flight',{value:e.code==='KeyR'?5:-5})
  }
  if(e.key==='Tab'){e.preventDefault();return party&&tab?open(null):open('bag',true)}
  if(e.code==='KeyT'&&!hint.hidden){
    if(hint.classList.contains('pinned'))return hideHint()
    pin();hint.classList.add('expanded');showHint(fullText)
    return fitHint(hint.offsetLeft,hint.offsetTop)
  }
  if(e.isComposing||e.target.closest('textarea,select,dialog,[contenteditable]'))return
  if(!tab&&!e.shiftKey){
    if(e.code==='KeyZ')return travelMode('jump')
    if(e.code==='KeyX')return travelMode('climb')
    if(e.code==='KeyC')return cast('hide')
    if(e.code==='KeyV')return cast('help')
  }
  if(!tab&&e.shiftKey&&e.code==='Space'&&(!state.turn||state.worldTurns)){e.preventDefault();return send('world')}
  const k=({c:e.shiftKey?'sheet':null,i:'bag',k:'book'})[e.key.toLowerCase()]
  if(k){if(k==='bag')subpage(selected,'statView',0);open(tab===k&&!party?null:k)}
  if(e.key==='Enter'&&!tab){e.preventDefault();$('#journal').classList.remove('folded');$('form input').focus();return}

})
const hint=$('#hint')
let fullText='',hintCost='',hintArt=''
function showHint(text){
  hint.textContent=text.replace(/\n[ \t]*\n+/g,'\n')
  if(hintArt)hint.insertAdjacentHTML('afterbegin',hintArt)
  if(hintCost){
    const cost=document.createElement('div')
    cost.className='hintCost'
    for(const part of hintCost.split(' · ')){
      const tag=document.createElement('span');tag.className=part.startsWith('●')?'action':part.startsWith('▪')?'magic':'';tag.textContent=part;cost.append(tag)
    }
    hint.append(cost)
  }
}
function describe(node){
  const {do:op,id:k}=node.dataset,s=board.skills[k],i=items[k]
  hintArt='';hintCost=''
  if(op==='item'&&i){
    hintArt=art(k);hintCost=[i.off?'盾牌':i.hand?(i.hand==='melee'?'近战武器':'远程武器'):i.slot||(i.heal?'消耗品':'物品'),i.two?'双手':k==='dagger'?'轻型 · 灵巧':i.heal?'▲ 附赠动作':'',i.lb+' 磅'].filter(Boolean).join(' · ')
  }else if(s&&['cast','prepare','attack','reactionPage'].includes(op)){
    hintArt=art(k)
    hintCost=[s.instant?'触发特性':s.reaction?'✦ 反应':s.minor?'▲ 附赠动作':'● 动作',s.level?'▪ '+(skill===k?rank:s.level)+' 环法术位':'',s.focus?'专注 '+s.focus+' 回合':'',k==='lay'?'圣疗池':''].filter(Boolean).join(' · ')
  }else if(op==='travelMode')hintCost=k==='jump'?'消耗实际跳跃距离':'移动消耗 ×2'
  else if(node.matches('.featureLine,.feat'))hintCost='被动特性'
  else if(op==='previewOnly'&&k){
    const costs={holy:'● 动作 · 引导誓言',sense:'▲ 附赠动作',turnDead:'● 动作 · 引导誓言',rebuke:'● 动作 · 引导誓言',smite:'近战命中后 · ▲ 附赠动作 · ▪ 1 环起',searing:'● 动作 · ▲ 附赠动作 · ▪ 1 环法术位',thunder:'● 动作 · ▲ 附赠动作 · ▪ 1 环法术位',wrath:'● 动作 · ▲ 附赠动作 · ▪ 1 环法术位',aid:'● 动作 · ▪ 2 环法术位',restore:'● 动作 · ▪ 2 环法术位',magicWeapon:'▲ 附赠动作 · ▪ 2 环法术位',protection:'● 动作 · ▪ 1 环法术位'}
    hintCost=costs[k]||'尚未接入规则';hintArt=art(k)
  }
}
function hideHint(){
  hint.hidden=true;fullText='';hint.classList.remove('pinned','expanded')
}
function fitHint(x,y){
  hint.style.left=Math.max(4,Math.min(innerWidth-hint.offsetWidth-8,x))+'px'
  hint.style.top=Math.max(4,Math.min(innerHeight-hint.offsetHeight-8,y))+'px'
}
function pin(){if(!hint.hidden)hint.classList.add('pinned')}
window.addEventListener('keydown',e=>{if(e.key==='Shift')pin()})
window.addEventListener('keyup',e=>{if(e.key==='Shift')hideHint()})
window.addEventListener('blur',hideHint)
hint.addEventListener('pointerenter',()=>{
  if(!hint.classList.contains('pinned'))return
  const {left,top}=hint.getBoundingClientRect()
  hint.classList.add('expanded');showHint(fullText)
  fitHint(left,top)
})
document.addEventListener('pointermove',e=>{
  if(hint.classList.contains('pinned'))return
  const node=e.target.closest('[data-tip]'),text=node?.dataset.tip
  if(!text)return hideHint()
  fullText=text.replace('｜','\n').replace(/\n[ \t]*\n+/g,'\n')
  describe(node)
  hint.hidden=false
  showHint(fullText.length>176?fullText.slice(0,176)+'…\n[ T键 ] 查看详情':fullText)
  fitHint(e.clientX+14,e.clientY-hint.offsetHeight-12)
  if(e.shiftKey)pin()
})
