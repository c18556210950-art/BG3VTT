import {cast,skills} from '../rules.js'
import {footprint} from '../public/tactics.js'
import {items} from '../public/game.js'
import {validate} from './schema.js'

export function actor(o){
  if(o.template&&!Object.hasOwn(cast,o.template))throw Error('unknown template '+o.template)
  const u=structuredClone({...cast[o.template],...o})
  u.hp??=u.max
  if(!u.name||!Number.isFinite(u.max)||u.max<=0||!Number.isFinite(u.hp)||u.hp<0||u.hp>u.max||
    !Array.isArray(u.skills)||u.skills.some(k=>!Object.hasOwn(skills,k))||
    (u.hero&&(!u.hands||!u.gear||!u.stats||!u.bag)))throw Error('invalid actor '+o.id)
  return u
}
export function checkItem(o){
  if(o.item&&!Object.hasOwn(items,o.item))throw Error('unknown item '+o.item)
}
export function compile(scene){
  validate(scene)
  const {road=false,center=[0,0],title,textures={},colors={},daylight=false}=scene
  const floor=new Set(),ground=[],props=[],units=[],landscape=[],lights=[],objects=[],blocked=[]
  for(const o of scene.objects){
    const {id,type,x,z,collision}=o
    if(collision?.move&&type!=='prop')blocked.push(x+','+z)
    if(type==='terrain'){
      if(o.walkable)floor.add(x+','+z)
      ground.push({...o,id:o.surface})
    }else if(type==='actor'){
      units.push(actor(o))
    }else if(type==='interaction'){
      checkItem(o)
      objects.push({...o})
    }else if(type==='scenery')landscape.push(o)
    else if(type==='prop')props.push(o)
    if(type==='light')lights.push(o)
    if(type==='prop'&&o.light)lights.push({...o.light,x,z})
    if(type==='terrain'&&o.glow)lights.push({x,z,radius:o.glow,intensity:0})
  }
  for(const k of blocked)floor.delete(k)
  if(!units.some(u=>u.hero&&u.x!=null)||!floor.size)throw Error('need a placed hero and walkable terrain')
  if(scene.native){
    const taken=new Set(blocked)
    for(const p of props)if(p.collision?.move&&!p.gate)taken.add(p.x+','+p.z)
    for(const u of units)if(u.x!=null)for(const cell of footprint(u)){
      const k=cell.x+','+cell.z
      if(taken.has(k)||!floor.has(k))throw Error('blocked spawn '+u.id)
      taken.add(k)
    }
  }
  const quest=objects.length||road?{title,objects,checks:{},driver:null}:null
  const {shades={},blendTerrain=false,emissive=[]}=scene
  const board={title,deep:scene.deep,cave:!!scene.cave,center,road,shades,blendTerrain,emissive,colors,landscape,lights,ground,textures,props,floor:[...floor]}
  const opaque=scene.objects.filter(o=>o.collision?.sight)
  return {floor,units,quest,board,opaque,daylight}
}
