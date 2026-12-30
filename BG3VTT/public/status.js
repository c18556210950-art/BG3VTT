import {effects,has,level,prone} from './tactics.js'

// Shared between portrait, initiative and character sheet. Rules stay on the server.
export function statusList(u,board,units){
  const list=[]
  const add=(title,detail,key='',icon='',source=null)=>{
    const focus=source||units.find(t=>t.id===u[icon]&&t.focusTurns)
    const end=focus?.focusEnd||u[icon+'End']||u[icon]?.until||(icon==='shielded'?u.shieldUntil:0)
    const turns=focus?.focusTurns||(icon==='favor'?u.favor:u[icon]?.ends)||(['disengaged','dashing','helping','dodging','shielded','sap','slow'].includes(icon)?1:0)
    list.push({title,detail,key,icon,end,turns})
  }
  const names={asleep:'睡眠术',searing:'炽焰斩',thorns:'捕获打击',feather:'羽落术',healBlock:'阻断治疗',noOA:'无法借机攻击',noReaction:'无法反应',guided:'光导箭',outlined:'妖火',bane:'灾祸术',bladeWard:'剑刃防护',hex:'脆弱诅咒',hunt:'猎人印记',agathys:'黯冰狱铠',sanctuary:'庇护术',leap:'跳跃术',heroism:'英雄气概',resistance:'抵抗术',duel:'强令对决',protected:'防护善恶',sprint:'脚底抹油',shillelagh:'橡棍术',mindSliver:'心灵之楔'}
  for(const [k,m] of Object.entries(u.marks||{}))if(names[k])list.push({title:names[k],detail:'来源 '+(units.find(t=>t.id===m.source)?.name||'未知'),icon:'ph_'+k,turns:m.turns,end:u.initiative==null?m.until:0})
  if(u.raging)add('狂暴','近战伤害调整，无法施法','','strike')
  if(u.innate)add('先天术法','法术攻击优势，豁免难度 +1','','bolt')
  if(u.bardDie)add('吟游诗人激励','可用 1d6，由主持人确定时机','','help')
  if(u.dragId)add('拖带',u.dragCost?'每尺额外消耗一尺':'不额外消耗移动力','','grapple')
  if(u.dead)add('死亡','需复生或由主持人裁定。','','knock')
  else if(u.stable)add('稳定','不再进行死亡豁免，受伤会再次濒死。','','heal')
  else if(u.hero&&!u.hp)add('濒死','死亡豁免 · 成功 '+(u.death?.pass||0)+' / 3 · 失败 '+(u.death?.fail||0)+' / 3','','knock')
  if(u.focusTurns){
    const name=board.skills[u.focusSpell||'laughter']?.name||'专注'
    add('专注 · '+name,'点击终止专注，无需动作。剩余至多 '+u.focusTurns+' 轮。','endFocus',u.focusSpell||'laughter',u)
  }
  for(const [key,[label,desc]] of Object.entries(effects)){
    if(!has(u,key)&&!(key==='prone'&&prone(u)))continue
    const source=units.find(t=>t.id===u.conditions?.[key])
    const sourceText=source?' 来源：'+source.name:''
    const action=key==='prone'&&!u.laughing&&!has(u,'unconscious')?'stand':['grappled','restrained'].includes(key)?key:''
    const tip=action==='stand'?'点击起身，消耗一半速度。':action?'点击尝试挣脱，消耗一个动作。':''
    add(label+(key==='exhaustion'?' '+level(u):''),tip+desc+sourceText,action,key)
  }
  for(const [k,title,detail] of [
    ['nilbogism','林布哥症','受到伤害时可使用逆转命运。'],['concealed','躲藏','隐匿检定 '+u.stealth],['dashing','疾走','本回合获得额外移动。'],
    ['dodging','回避','可见攻击者攻击劣势，敏捷豁免优势。'],['disengaged','撤离','移动不引发借机攻击。'],
    ['helping','协助','协助下一次攻击或指定的技能检定。'],['laughing','狂笑','失能、倒地，无法起身。'],
    ['charm','魅惑','不能伤害来源。'],['mocked','嘲弄','下一次攻击劣势。'],['sap','削弱','下一次攻击劣势。'],
    ['slow','减速','速度减少 10 尺。'],['stride','大步奔行','速度增加 10 尺。'],['favor','神恩','武器命中额外 1d4。'],
    ['mageArmor','法师护甲','基础 AC 13 加敏捷调整值。'],['shielded','护盾术','AC +5，免疫魔法飞弹。'],
    ['faith','虔诚护盾','AC +2。'],['bless','祝福术','攻击与豁免 +1d4。'],['guidance','神导术',u.guidedSkill+'检定 +1d4。'],
    ['torch','火把','明亮 20 尺，微光再延伸 20 尺。'],['lit','光亮术','携带光源。'],['enraged','狂怒','余烬爆发增强。'],['temp','临时生命','临时生命 '+u.temp],
    ['altitude',u.altitude<0?'潜水':u.climbing?'攀爬':'飞行','高度 '+u.altitude+' 尺。'],['tremor','震颤感知','范围 '+u.tremor+' 尺。']
  ])if((u[k]&&!(k==='lit'&&u.torchEnd&&!u.litEnd))||k==='torch'&&u.torchEnd)add(title,detail,'',k)
  for(const t of units)if(t.helping?.id===u.id)add(t.helping.skill?'受助':'被干扰',t.name+' · '+(t.helping.skill||'下一次队友攻击有优势'))
  return list
}
