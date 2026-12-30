import {traceCover,has,dist} from './public/tactics.js'
export function lighting(ground,opaque,lights,daylight,units=[],environment={}){
  const key=p=>p.x+','+p.z
  const cache=new Map()
  let solid=opaque.filter(p=>p.collision?.sight!==false)
  // Grid traversal keeps sight checks local on the two large maps.
  const cells=environment.deep?new Set(ground.map(key)):null
  const walls=environment.deep?new Map(opaque.map(p=>[key(p),p])):null
  function clear(a,b){
    if(cells){
      const dx=b.x-a.x,dz=b.z-a.z,n=Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))*2)
      for(let i=1;i<n;i++){
        const x=Math.round(a.x+dx*i/n),z=Math.round(a.z+dz*i/n)
        if(x===a.x&&z===a.z||x===b.x&&z===b.z)continue
        const k=x+','+z,wall=walls.get(k)
        if(!cells.has(k)||wall?.collision?.sight&&4+(a.altitude||0)*(1-i/n)+(b.altitude||0)*i/n<(wall.wallHeight??15))return false
      }
      return true
    }
    const id=key(a)+','+(a.altitude||0)+'/'+key(b)+','+(b.altitude||0)
    if(!cache.has(id)){
      if(cache.size>=30000)cache.clear()
      cache.set(id,traceCover(a,b,solid,[],true).bonus!==9)
    }
    return cache.get(id)
  }
  const all=ground.map(key),explored=new Map()
  const full={visible:all,seen:all,dim:[],dark:[],echo:[]}
  function sight(u,preview=false){
    const seen=preview?new Set():explored.get(u.id)||new Set(),visible=[],dim=[],dark=[],echo=[]
    const sources=[...(environment.sky==='blackout'?[]:lights),...units.filter(t=>t.light).map(t=>({...t,radius:t.light,bright:t.lit?20:t.light}))]
    const fogs=(environment.fields?.()||[]).filter(f=>f.id==='ph_fogCloud')
    const day=environment.sky?environment.sky==='day':daylight
    const blind=has(u,'blinded')||has(u,'unconscious')||has(u,'petrified')
    const range=Math.max(u.dark||0,u.gear?.头部==='goggles'?60:0)
    for(const p of ground){
      if(cells&&Math.max(Math.abs(p.x-u.x),Math.abs(p.z-u.z))*5>Math.max(u.sight??600,u.blindsight||0))continue
      const k=key(p),d=5*Math.hypot(p.x-u.x,p.z-u.z)
      const sense=u.blindsight&&d<=u.blindsight&&!has(u,'unconscious')
      if(!sense&&d>0&&fogs.some(f=>{
        const dx=p.x-u.x,dz=p.z-u.z
        const t=Math.max(0,Math.min(1,((f.x-u.x)*dx+(f.z-u.z)*dz)/(dx*dx+dz*dz)))
        return Math.hypot(u.x+t*dx-f.x,u.z+t*dz-f.z)<=f.radius
      }))continue
      if(!sense&&(blind||d>(u.sight??600)))continue
      let light=day?2:0
      if(!day)for(const l of sources){
        const r=5*Math.hypot(l.x-p.x,l.z-p.z)
        if(l.radius>0&&r<=l.radius&&clear(l,p))light=Math.max(light,r<=(l.bright??l.radius)?2:1)
      }
      if(!sense&&light===0){
        if(!range||d>range)continue
      }
      if(!clear(u,p))continue
      if(!sense&&light===0){dark.push(k);dim.push(k)}
      else if(light===1&&(!range||d>range))dim.push(k)
      visible.push(k);seen.add(k)
    }
    if(!preview)explored.set(u.id,seen)
    if(u.tremor&&!u.altitude&&!has(u,'unconscious'))for(const t of units){
      if(t!==u&&t.hp&&!t.gone&&!t.altitude&&dist(u,t)*5<=u.tremor&&(!visible.includes(key(t))||has(t,'invisible')||t.concealed))echo.push({x:t.x,z:t.z})
    }
    return {visible,seen:[...seen],dim,dark,echo}
  }
  function sees(a,b,fog=sight(a)){
    if(a===b)return true
    if(!clear(a,b)||b.gone)return false
    if(a.blindsight&&dist(a,b)*5<=a.blindsight&&!has(a,'unconscious'))return true
    return !b.concealed&&(!has(b,'invisible')||!!b.marks?.outlined)&&fog.visible.includes(key(b))
  }
  return {sight,full,key,explored,clear,sees,invalidate(){solid=opaque.filter(p=>p.collision?.sight!==false);cache.clear()}}
}
