// Scene v1. Plain JSON, X/Z grid in five-foot cells, Y up. No engine objects.
export const types=['terrain','actor','prop','light','interaction','scenery']
export function validateObject(o){
  const fail=reason=>{throw Error((o?.id??'?')+' '+reason)}
  if(typeof o?.id!=='string'||!/^[-a-zA-Z0-9_:]{1,80}$/.test(o.id)||['dm','lobby','unknown'].includes(o.id)||o.id in Object.prototype)fail('invalid id')
  if(!types.includes(o.type))fail('invalid type')
  const auto=o.type==='actor'&&o.spawn==='party'&&o.x==null&&o.z==null
  const valid=o.type==='scenery'?Number.isFinite:Number.isSafeInteger
  if(!auto&&(!valid(o.x)||!valid(o.z)))fail('invalid x/z')
  if(o.collision!=null&&(typeof o.collision!=='object'||Array.isArray(o.collision)||Object.entries(o.collision).some(([k,v])=>!['move','sight'].includes(k)||typeof v!=='boolean')))fail('invalid collision')
  if(o.type==='terrain'&&(typeof o.walkable!=='boolean'||!o.surface||typeof o.surface!=='string'||!Number.isFinite(o.height??0)))fail('invalid terrain')
  if(o.type==='actor'&&!o.template&&(!o.name||!Array.isArray(o.skills)||!Number.isFinite(o.hp)))fail('invalid actor')
  if(o.type==='interaction'&&!o.name)fail('missing name')
  if(o.type==='scenery'&&(!o.url||!Number.isFinite(o.angle)||o.scale?.length!==3))fail('invalid scenery')
  const l=o.type==='light'?o:o.light
  if(o.type!=='actor'&&l&&(!Number.isFinite(l.radius)||l.radius<0||!Number.isFinite(l.intensity)||l.intensity<0))fail('invalid light')
  if(o.text!=null&&(typeof o.text!=='string'||/[<>]/.test(o.text)))fail('invalid text')
  if(o.name!=null&&(typeof o.name!=='string'||/[<>]/.test(o.name)))fail('invalid name')
  if(o.model&&(!o.model.url||typeof o.model.url!=='string'||!Number.isFinite(o.model.scale??1)))fail('invalid model')
}
export function validate(scene){
  if(scene.version!==1||!Array.isArray(scene.objects))throw Error('expected Scene v1')
  if(scene.title!=null&&(typeof scene.title!=='string'||/[<>]/.test(scene.title)))throw Error('invalid title')
  if(scene.center&&(!Array.isArray(scene.center)||scene.center.length!==2||!scene.center.every(Number.isFinite)))throw Error('invalid center')
  const ids=new Set(),tiles=new Set()
  for(const o of scene.objects){
    validateObject(o)
    if(ids.has(o.id))throw Error('duplicate '+o.id)
    ids.add(o.id)
    if(o.type==='terrain'){
      const key=o.x+','+o.z
      if(tiles.has(key))throw Error('duplicate tile '+key)
      tiles.add(key)
    }
  }
  if(!tiles.size)throw Error('missing terrain')
  return ids.size
}
