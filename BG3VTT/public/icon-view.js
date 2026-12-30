import {nativeIcons} from './native.js'
import {icons} from './icons.js'
export function art(id){
  id=({shortsword:'sword',fireScroll:'fireball',trip:'push',grapple:'运动',unarmed:'knock',torch:'light',torchAttack:'light',alert:'警戒',缓速:'shoot',削弱:'strike',击昏:'knock'})[id]||id
  const file=Object.hasOwn(icons,id)?icons[id]:Object.hasOwn(nativeIcons,id)&&nativeIcons[id]
  if(file)return '<img class="icon" draggable="false" alt="" src="./ui/'+encodeURIComponent(file)+'.png">'
  return '<span class="glyph">◆</span>'
}
export function faceKey(u){
  const kind=icons['face_'+u.id]?u.id:['imp','rat'].includes(u.id)?'skeleton':u.goblin?'goblin':u.id.startsWith('zombie')?'zombie':u.mini
  return 'face_'+kind
}
export function portrait(u){
  const i=u.faceIndex
  if(Number.isInteger(i)&&i>=0&&i<16)return '<span class="icon" style="display:inline-block;width:100%;height:100%;background:url(./relics/portraits.png) '+(i%4*100/3)+'% '+(Math.floor(i/4)*100/3)+'% / 400% 400%"></span>'
  const number=/^g(\d+)$/.exec(u.id)?.[1]
  return art(faceKey(u))+(number?'<span class="serial">'+number+'</span>':'')
}
