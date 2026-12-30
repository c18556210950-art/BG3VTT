import * as city from '../public/deep/city/plan.js'
import {layout,feature,ground,bridge} from '../public/deep/tunnel/plan.js'
import {rows} from './tunnel-grid.js'

export const themes=['cart','water','trail','spores','echo','web','tank','lamp','water','pillar','bones','altar','water','obelisk']
const liquids=['pool','vortex','pit'].map((key,j)=>{
  const [x,z,w,d]=feature(key)
  return {x,z,w,d,area:[2,9,13][j],surface:ground(x,z,true)+[.94,3.7,3.45][j]}
})
const solids=[[1,88,314,1.25,.84],[6,421,204,1.3],[7,373,228,1.6],[10,231,144,.82],[14,402,56,1.2]]
const cityGrid=(x,z)=>[Math.round((x-city.left)/4),Math.round((z-city.top)/4)]
export function deepScene(id,title){
  const town=id==='gracklstugh',objects=[],free=new Map()
  const markers=(town?city.places:layout.rooms).map(([name,a,b],i)=>{
    const [x,z]=town?cityGrid(a,b):[a,b]
    return {name,number:i+1,x,z}
  })
  const colors={stone:0x7c7265,water:0x235977,wall:0x302d33,rift:0x3d3141,bridge:0xbe9c6f,fungus:0x50897b}
  function tile(x,z,height,surface,block,extra={}){
    const k=x+':'+z
    objects.push({id:'t:'+k,type:'terrain',x,z,height,surface,walkable:true})
    if(block)objects.push({id:'p:'+k,type:'prop',x,z,kind:'wall',wallHeight:25,cover:9,collision:{move:true,sight:true},...extra})
    else if(surface!=='water')free.set(k,{x,z})
    return objects[objects.length-(block?2:1)]
  }
  if(town){
    for(let z=0;z<140;z++)for(let x=0;x<160;x++){
      const a=city.left+x*4,b=city.top+z*4
      if(!city.bounds(a,b))continue
      const h=city.ground(a,b),rift=Math.abs(b-city.cleft(a))<24
      const blocked=city.obstacles.some(([u,v,w,d])=>Math.abs(a-u)<w/2&&Math.abs(b-v)<d/2)
      tile(x,z,h/4,blocked?'wall':rift?h< -5?'rift':'bridge':h===-4?'water':'stone',blocked)
    }
  }else{
    for(const [wall,runs] of rows.entries())for(const [z,start,end] of runs)for(let x=start;x<end;x++){
      const gate=layout.doors.find(([,a,b,w,d])=>Math.abs(x-a)<w&&Math.abs(z-b)<d)
      const solid=solids.find(([,a,b,w,d])=>d?Math.abs(x-a)<w&&Math.abs(z-b)<d:Math.hypot(x-a,z-b)<w)
      const h=ground(x,z,true)
      const pool=liquids.find(p=>Math.hypot((x-p.x)/p.w,(z-p.z)/p.d)<1&&p.surface>h)
      const span=bridge(x,z)
      const extra=wall?{}:gate?{gate:'gate-'+gate[0],kind:'door'}:solid?{feature:solid[0]}:{}
      const cell=tile(x,z,span?6.85:pool?pool.surface:h,wall?'wall':span?'bridge':pool?'water':'stone',wall||gate||solid,extra)
      if(span||pool)Object.assign(cell,{bed:h,liquid:pool?.area,level:pool?.surface,span})
    }
    for(const [i,x,z] of layout.doors)objects.push({type:'interaction',id:'gate-'+i,x,z,action:'door',name:markers[i-1].name+' · 门'})
  }
  const center=town?cityGrid(402,177):layout.start[0]
  const byDistance=o=>Math.hypot(o.x-center[0],o.z-center[1])
  const spawns=[...free.values()].sort((a,b)=>byDistance(a)-byDistance(b))
  for(const template of ['sun','moon','dawn','grove']){
    const pos=spawns.shift()
    objects.push({type:'actor',id:template,template,...pos,sight:town?150:100,...(!town&&template==='sun'?{light:40,lit:true}:{})})
  }
  return {version:1,id,title,deep:id,cave:true,daylight:town,center,objects,markers,colors}
}

export function syncTunnel(state,ground,props,heights,water){
  const areas=state.areas??={}
  for(const p of props)if(p.feature){
    const closed=!areas[p.feature]?.[themes[p.feature-1]]
    p.collision={move:closed,sight:closed};p.cover=closed?9:0
  }
  for(const t of ground)if(t.span||t.liquid){
    const k=t.x+','+t.z
    const level=t.level-(areas[t.liquid]?.water?1.15:0)
    if(t.span&&!areas[14]?.bridge){t.height=6.85;t.id='bridge'}
    else if(t.liquid&&level>t.bed){t.height=level;t.id='water'}
    else{t.height=t.bed;t.id='stone'}
    heights.set(k,t.height)
    if(t.id==='water')water.set(k,15)
    else water.delete(k)
  }
}
