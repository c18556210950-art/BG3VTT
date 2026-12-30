import {art} from './icon-view.js'
import {items,actions} from './game.js'
export const common=['jump','hide','throw','dash','disengage','help','push','trip','grapple','unarmed','torchAttack','aidDying','improvise','dodge','escape','stand']
export const weapons=['strike','shoot','knock','offhand']
export const labels={jump:'跳跃',climb:'攀爬',alert:'警戒 · 交换先攻',oa:'借机攻击',smite:'至圣斩',smiteCrit:'重击至圣斩',sense:'神圣感知',holy:'神圣武器',turnDead:'驱散邪魔',rebuke:'神圣斥责',protection:'防护善恶',searing:'炽焰斩',thunder:'雷鸣斩',wrath:'激愤斩',aid:'援助术',restore:'次级复原术',magicWeapon:'魔法武器'}
export const paladin=['sense','holy','turnDead','rebuke','smite','protection','searing','thunder','wrath','aid','restore','magicWeapon']
export const rank=k=>['aid','restore','magicWeapon'].includes(k)?2:paladin.indexOf(k)>=4?1:0
export const reactions=u=>['oa',...(u.known?.includes('shieldSpell')?['shieldSpell']:[]),...(u.id==='sun'||u.smite?['smite']:[]),...(u.alert?['alert']:[])]
export const roman=['','Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ','Ⅵ','Ⅶ','Ⅷ','Ⅸ']
export const img=name=>'<img draggable="false" alt="" class="icon" src="./ui/'+name+'.png">'
export const badge=n=>n?'<small class="rank">'+roman[n]+'</small>':''
export const hotkeys={jump:'Z',climb:'X',hide:'C',help:'V'}
export const ghost=(button,k)=>k==='smite'?button('reactionPage',art(k)+badge(1),k,'至圣斩｜近战或徒手命中后消耗附赠动作与法术位，点击设置触发方式','slot'):k==='jump'||k==='climb'?button('travelMode',art(k==='climb'?'运动':k),k,labels[k]+'｜'+(k==='jump'?'助跑 10 尺后跳远为力量值，立定减半':'任意落点 · 双倍移动消耗'),'slot'):button('previewOnly',art(k)+badge(rank(k)),k,labels[k]+'｜尚未接入规则','slot sample',true)
export function groups(a,board){
  const active=actions(a)
  const general=a.hero?[...common.filter(k=>active.includes(k)||labels[k]),...weapons.filter(k=>a.hands[k==='shoot'?'ranged':'melee'][0]||k==='offhand')]:[...active,'jump']
  const spells=a.hero?[...active.filter(k=>!common.includes(k)&&!weapons.includes(k)&&k!=='fireball'),...(a.id==='sun'?paladin:[])]:[]
  return [general,spells,Object.keys(a.bag||{}).filter(k=>a.bag[k]>0&&(['fireScroll','torch'].includes(k)||items[k]?.heal||items[k]?.slot||items[k]?.hand&&!Object.values(a.hands).flat().includes(k)||items[k]?.quest&&k!=='gold')).sort((x,y)=>Number(!!items[y].heal)-Number(!!items[x].heal))]
}
