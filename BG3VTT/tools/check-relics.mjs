// Static content audit. No room, renderer, or combat simulation.
import {relics} from '../scene/relics.js'
import {guide} from '../scene/relics-guide.js'
import {validate} from '../scene/schema.js'
import assert from 'node:assert/strict'
const scene=relics()
validate(scene)
const byType=type=>scene.objects.filter(p=>p.type===type)
const key=({x,z})=>[x,z].join()
const floor=new Set(byType('terrain').filter(t=>t.walkable).map(key))
const occupied=new Set(byType('prop').filter(p=>p.collision.move).map(key))
for(const u of byType('actor')){
  for(let i=0;i<(u.size===3?4:1);i++){
    const k=[u.x+i%2,u.z+(i>>1)].join()
    assert(floor.has(k)&&!occupied.has(k),u.name+' '+k)
    occupied.add(k)
  }
}
for(const p of byType('prop'))assert(byType('terrain').some(t=>key(t)===key(p)),p.kind+' '+key(p))
for(const p of byType('interaction'))assert(floor.has(key(p)),p.name)
for(const m of scene.markers){
  assert(guide[m.chapter]&&floor.has(key(m)),m.name)
  const seen=new Set(),queue=[[m.x,m.z]]
  let free=0
  for(const [x,z] of queue){
    const k=[x,z].join()
    if(seen.has(k)||!floor.has(k)||Math.hypot(x-m.x,z-m.z)>6)continue
    seen.add(k)
    if(!occupied.has(k))free++
    queue.push([x+1,z],[x-1,z],[x,z+1],[x,z-1])
  }
  assert(free>=4,m.name)
}
console.log({sites:scene.markers.length,chapters:guide.length,walkable:floor.size,props:byType('prop').length,npc:byType('actor').filter(u=>!u.template).length,interactions:byType('interaction').length})
// Openable doors can be crossed. Furniture and solid walls remain occupied.
const solid=new Set(byType('prop').filter(p=>p.collision.move&&!p.gate).map(key))
const visited=new Set(),ids=new Set(scene.objects.map(o=>o.id))
for(const m of scene.markers){
  const queue=[[m.x,m.z]]
  assert(!solid.has(key(m)),m.name+' is blocked')
  for(const [x,z] of queue){
    const k=[x,z].join()
    if(visited.has(k)||solid.has(k)||!floor.has(k))continue
    visited.add(k)
    queue.push([x+1,z],[x-1,z],[x,z+1],[x,z-1])
  }
}
for(const o of scene.objects){
  for(const id of [o.release,o.gate,...o.workers||[]].filter(Boolean))assert(ids.has(id),id)
  if(o.type==='interaction'||o.type==='actor'&&o.zone!==7&&!o.fly)assert(visited.has(key(o)),o.name+' '+key(o))
}
for(const p of byType('prop'))assert(!p.gate||byType('interaction').some(o=>o.id===p.gate&&key(o)===key(p)))
