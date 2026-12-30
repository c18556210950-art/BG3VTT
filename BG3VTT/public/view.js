import {span,prone,traceCover,coverNames,has} from './tactics.js'
import {portraitToken} from './cave-art.js'
import {deepLayer} from './deep/layer.js'
import {sharnLight} from './relics/light.js'
import {relicLayer} from './relics/layer.js'
import {caveLayer} from './cave-layer.js'
import {forest} from './forest.js'
import {climbPath,waterTiles,movement,pathfinder,feet,gridDistance} from './game.js'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {loadModel,terrainTexture} from './models.js'

export function sceneView(board,click,tip,aim=()=>{}){
  const canvas=document.querySelector('#world'),renderer=new T.WebGLRenderer({canvas,antialias:true})
  const desktop = location.hostname === "bg3vtt.example"
  renderer.setClearColor(0x0b101b)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.08,board.cave?230:140)
  const controls=new OrbitControls(camera,canvas)
  controls.mouseButtons.LEFT=null
  controls.mouseButtons.RIGHT=T.MOUSE.ROTATE;controls.mouseButtons.MIDDLE=T.MOUSE.PAN
  controls.minDistance=3;controls.maxDistance=board.cave?102:38;controls.maxPolarAngle=1.34
  controls.screenSpacePanning=false;controls.enableDamping=true
  const center=new T.Vector3(board.center[0],0,board.center[1])
  controls.target.copy(center)
  camera.position.copy(center).add(new T.Vector3(1,board.training?21:13,board.training?16:11))
  function resize(){
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
    const ratio = desktop ? devicePixelRatio : Math.min(devicePixelRatio,board.world?1.4:2)
    renderer.setDrawingBufferSize(innerWidth,innerHeight,ratio)
    canvas.style.width=innerWidth+'px'
    canvas.style.height=innerHeight+'px' 
  }
  window.addEventListener('resize',resize);resize()
  const sun=new T.DirectionalLight(0xffecc9,1.25)
  sun.position.set(-4,10,5)
  scene.add(sun,new T.HemisphereLight(0xd2e0ff,0x6a5263,1.1))
  const box=new T.BoxGeometry(),gem=new T.OctahedronGeometry(.6),gold=0xe7ae54
  const mats=new Map(),actors=new Map(),models=new Set(),effects=[],fires=[],hits=[]
  function place(parent,o,x,y,z){parent.add(o);o.position.set(x,y,z);return o}
  function group(parent,x=0,y=0,z=0){return place(parent,new T.Group(),x,y,z)}
  function part(p,color,x,y,z,w,h,d,geo=box,lit=true){
    const k=color+'-'+lit
    if(!mats.has(k))mats.set(k,lit?new T.MeshStandardMaterial({color,flatShading:true}):new T.MeshBasicMaterial({color}))
    const mesh=place(p,new T.Mesh(geo,mats.get(k)),x,y,z)
    mesh.scale.set(w,h,d);return mesh
  }
  function ring(p,r,color,y=.04){
    const m=place(p,new T.Mesh(new T.RingGeometry(r-.035,r,56),new T.MeshBasicMaterial({color,side:T.DoubleSide})),0,y,0)
    m.rotation.x=-Math.PI/2;return m
  }
  function attach(root,body,spec){
    if(!spec)return
    loadModel(spec,root,renderer).then(model=>{
      if(!root.parent){model.destroy();return}
      body.visible=false;root.userData.model=model;model.root=root;models.add(model)
    }).catch(e=>{console.error(e);tip('模型载入失败 · '+e.message)})
  }
  const world=board.world?.create({scene,camera,controls,renderer,canvas})
  if(world){world.focus({x:center.x,z:center.z});renderer.setClearColor(0x16445a)}
  const levels=new Map(board.ground.map(p=>[p.x+','+p.z,p.height??0]))
  const elevation=world?.height||((x,z)=>levels.get(Math.round(x)+','+Math.round(z))??0)
  const batches=new Map()
  function scenery(root,spec){
    let batch=batches.get(spec.url)
    if(!batch){
      batch=[]
      batches.set(spec.url,batch)
      loadModel({...spec,landscape:true,scale:1/128},new T.Group(),renderer).then(m=>{
        m.instances=batch;m.root=new T.Group();models.add(m)
      }).catch(e=>{console.error(e);tip('场景素材加载失败 · '+e.message)})
    }
    batch.push(root)
  }
  const floor=new Set(board.floor),groundMat=Object.create(null)
  const terrain=[],decor=[]
  const deep=board.deep?deepLayer(scene,board,renderer,camera,controls,tip):null
  const cave=board.relics?relicLayer(scene,board,hits,tip):deep||(board.cave?caveLayer(scene,board,hits):null)
  const sharn=board.relics?sharnLight(scene,renderer,sun,tip):null
  const veil=[0x040509,0x0b1019,0x243448].map((color,i)=>new T.MeshBasicMaterial({color,transparent:true,opacity:[1,.76,.48][i]}))
  const plane=new T.PlaneGeometry(1.003,1.003)
  for(const [id,url] of Object.entries(world?{}:board.textures)){
    const lava=board.emissive.includes(id)
    const m=groundMat[id]=new T.MeshStandardMaterial({color:board.colors[id]??0xffffff,emissive:lava?0xff7833:0x000000,emissiveIntensity:lava?.75:0})
    terrainTexture(url).then(tex=>{
      m.map=tex
      if(lava)m.emissiveMap=tex
      m.needsUpdate=true
    }).catch(e=>tip(e.message))
  }
  for(const {x,z,id,height=0} of world||cave?[]:board.ground){
    const playable=floor.has([x,z].join())
    const geo=plane
    groundMat[id]??=new T.MeshStandardMaterial({color:board.colors[id]??0x637467})
    const y=height
    const tile=place(scene,new T.Mesh(geo,groundMat[id]),x,playable?y:y-.12,z)
    tile.rotation.x=-Math.PI/2
    const mask=place(scene,new T.Mesh(geo,veil[0]),x,y+.024,z)
    mask.rotation.x=-Math.PI/2
    terrain.push({mask,tile,key:x+','+z})
    if(playable){
      tile.userData.point={x,z};hits.push(tile)
      part(scene,0x211d26,x,y-.17,z,1,.32,1)
    }
  }
  for(const prop of cave?[]:board.props){
    const root=group(scene,prop.x,elevation(prop.x,prop.z),prop.z)
    decor.push({root,key:prop.x+','+prop.z})
    if(prop.model)attach(root,group(root),prop.model)
    else{
      const h=prop.cover===9?1.85:prop.cover===5?1.05:.62
      part(root,prop.color??(prop.cover===9?0x343845:prop.cover===5?0x74513f:0x796746),0,h/2,0,.98,h,.98)
      part(root,prop.cover===9?0x818697:prop.cover===5?0xe48c54:0xe6bf74,0,h,0,.98,.06,.98)
    }
  }
  const woods=world?null:forest(scene,board,hits,attach,scenery,elevation)
  for(const l of cave?[]:board.lights)if(l.intensity){
    const lamp=place(scene,new T.PointLight(l.color??0xffffff,l.intensity,l.range??5),l.x,elevation(l.x,l.z)+(l.y??1.5),l.z)
    if(l.flicker)fires.push(lamp)
  }
  function miniature(u){
    const offset=(span(u)-1)/2
    const root=group(scene,u.x+offset,0,u.z+offset),face=group(root),body=group(face)
    root.scale.setScalar(span(u))
    face.rotation.y=u.id==='ogre'?-.32:u.hero?Math.PI/2:-Math.PI/2
    const shadow=place(root,new T.Mesh(new T.CircleGeometry(.44,32),
      new T.MeshBasicMaterial({color:0x0a060e,transparent:true,opacity:.55,depthWrite:false})),0,.019,0)
    shadow.rotation.x=-Math.PI/2
    ring(root,.405,u.hero?0x65e2cb:u.teamId==='neutral'?0xe5c78d:0xf65f46)
    const width=offset?.98:.74
    const hit=part(root,0xffffff,0,.65,0,width,u.id==='guard'?1.9:1.3,width)
    if(offset)for(const side of [-1,1]){
      part(root,0xfaa054,side*.485,.018,0,.014,.01,.97,box,false)
      part(root,0xfaa054,0,.018,side*.485,.97,.01,.014,box,false)
    }
    hit.visible=false;hit.userData.id=u.id;hits.push(hit)
    portraitToken(body,u)
    const lamp=u.hero?place(root,new T.PointLight(0xffbc78,0,6),0,1.3,0):null
    let pin
    if((u.goblin||board.cave&&!u.hero)&&!board.training){
      pin=document.createElement('button')
      pin.className='dmPin';pin.onclick=e=>click(u.id,null,null,e.shiftKey)
      document.body.append(pin)
    }
    const marker=group(scene,u.x,.03,u.z)
    ring(marker,.38,0x80e5ff)
    const stem=part(marker,0x80e5ff,0,1,0,.025,2,.025,box,false)
    marker.visible=false
    return {root,face,body,marker,stem,offset,steps:[],action:0,pin,lamp}
  }
  const cursor=ring(scene,.51,0xffdd88,.055),range=new T.LineLoop(new T.BufferGeometry().setFromPoints(Array.from({length:128},(_,i)=>new T.Vector3(Math.cos(i*Math.PI/64),0,Math.sin(i*Math.PI/64)))),new T.LineBasicMaterial({color:0xffefd1,transparent:true,opacity:.8,depthTest:false}))
  scene.add(range)
  let selected,roster,reach
  function effect(e){
    const a=actors.get(e.from),b=actors.get(e.to)
    if(a!==b)a.face.rotation.y=Math.atan2(b.root.position.x-a.root.position.x,b.root.position.z-a.root.position.z)
    a.action=.9;a.mode=e.color==='steel'?'attack':'cast'
    const root=group(scene),body=group(root)
    const color=({bolt:0xff7024,arc:0x73dbff,life:0x6dffa2,fire:0xff6336,steel:0xffdc8a})[e.color]||gold
    for(let i=0;i<12;i++)part(body,color,0,0,0,.09,.23,.09,gem,false)
    root.rotation.y=a.face.rotation.y
    effects.push({a,b,root,body,lane:e.lane||0,t:0})
    if(e.color==='bolt'){
      const core=part(body,0xffed91,0,0,0,.36,.36,.36,gem,false)
      core.userData.core=true
      root.add(new T.PointLight(0xff792f,2.5,3))
    }else attach(root,body,e.model)
  }
  const blasts=[],burns=new Map(),ballGeo=new T.SphereGeometry(1,18,12)
  const blastRange=ring(scene,4,0xff873c)
  blastRange.visible=false
  function flame(parent,r,color){
    const mesh=new T.Mesh(ballGeo,new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
    mesh.scale.setScalar(r);parent.add(mesh);return mesh
  }
  function syncFires(keys){
    for(const [k,g] of burns)if(!keys.includes(k)){scene.remove(g);g.children.forEach(o=>o.material.dispose());burns.delete(k)}
    for(const k of keys)if(!burns.has(k)){
      const [x,z]=k.split(',').map(Number),g=group(scene,x,elevation(x,z)+.28,z)
      for(let i=0;i<6;i++)flame(g,.16,i%2?0xff4c09:0xffbc19).position.set(Math.sin(i)*.24,.12,Math.cos(i)*.24)
      burns.set(k,g)
    }
  }
  let sound
  function rumble(){
    if(!window.AudioContext)return
    try{
      sound??=new AudioContext()
      if(sound.state!=='running')return
      const src=sound.createBufferSource(),filter=sound.createBiquadFilter(),gain=sound.createGain()
      const buf=sound.createBuffer(1,sound.sampleRate,sound.sampleRate),data=buf.getChannelData(0)
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
      src.buffer=buf
      const t=sound.currentTime
      filter.frequency.setValueAtTime(880,t);filter.frequency.exponentialRampToValueAtTime(75,t+.72)
      gain.gain.setValueAtTime(.6,t);gain.gain.exponentialRampToValueAtTime(.001,t+1)
      src.connect(filter).connect(gain).connect(sound.destination);src.start()
    }catch{}
  }
  function fireball(e){
    const {x,z}=e.blast,end=new T.Vector3(x,elevation(x,z)+.35,z)
    const start=(actors.get(e.id)?.root.position||end).clone();start.y+=.8
    const g=group(scene),core=flame(g,.18,0xffc342),light=new T.PointLight(0xff6824,16,11)
    g.add(light)
    const sparks=Array.from({length:138},(_,i)=>{
      const m=flame(g,.1,[0xff430e,0xff9d22,0xffee96][i%3])
      m.userData.dir=new T.Vector3().randomDirection().multiplyScalar(1+Math.random()*3)
      return m
    })
    blasts.push({g,core,sparks,start,end,light,time:0})
  }
  function fireFrame(dt,t){
    for(const g of burns.values())g.children.forEach((m,i)=>{m.scale.y=.22+.18*Math.abs(Math.sin(8*t+i));m.position.y=m.scale.y})
    for(const b of [...blasts]){
      const {g,core,sparks,start,end,light}=b
      b.time+=dt
      const f=Math.min(1,b.time/.52),age=Math.max(0,b.time-.52),r=1-Math.exp(-age*7)
      if(age&&!b.heard){b.heard=true;rumble()}
      g.position.lerpVectors(start,end,f);g.position.y+=Math.sin(f*Math.PI)*.6
      core.scale.setScalar(.15+3.85*r);core.material.opacity=age?Math.max(0,.46-age*.64):1
      light.intensity=age?280*Math.exp(-age*4):14
      sparks.forEach((m,i)=>{
        if(!age){m.position.copy(start).sub(end).multiplyScalar(Math.min(f,i/750));m.scale.setScalar(.09*(1-i/140));return}
        m.position.copy(m.userData.dir).multiplyScalar(r);m.position.y-=age*age*1.6
        m.scale.setScalar((i%4?.45:.11)*Math.max(.01,1-age*.67));m.material.opacity=Math.max(0,1-age*.84)
      })
      if(age>1.4){scene.remove(g);[core,...sparks].forEach(m=>m.material.dispose());blasts.splice(blasts.indexOf(b),1)}
    }
  }
  let seen=new Set(),visible=new Set()
  const echoes=[]
  const outline=new T.BufferGeometry().setFromPoints([
    [-.1,.65],[.1,.65],[.16,.54],[.1,.32],[.26,.24],[.31,-.13],[.19,-.12],
    [.15,-.6],[.04,-.6],[0,-.16],[-.04,-.6],[-.15,-.6],[-.19,-.12],[-.31,-.13],
    [-.26,.24],[-.1,.32],[-.16,.54]
  ].map(([x,y])=>new T.Vector3(x,y,0)))
  const ink=new T.LineBasicMaterial({color:0x7de7df,transparent:true,opacity:.85,depthTest:false})
  const night=new T.MeshBasicMaterial({color:0x666b76})
  for(const t of terrain)t.base=t.tile.material
  const activeRing=ring(scene,.58,0x56f7dc,.07)
  const arrow=place(scene,new T.Mesh(new T.ConeGeometry(.16,.31,4),new T.MeshBasicMaterial({color:0x56f7dc,depthTest:false})),0,0,0)
  arrow.rotation.x=Math.PI;arrow.renderOrder=100
  const arrivals=new Map()
  // Attach discoveries to the rendered step, even when another move is queued.
  const reveals=new WeakMap()
  function onStep(id,count,fn){
    const step=actors.get(id)?.steps[count-1]
    if(!step)return fn()
    if(!reveals.has(step))reveals.set(step,[])
    reveals.get(step).push(fn)
  }
  function afterWalk(id,fn){
    const actor=actors.get(id)
    if(!actor?.steps.length)return fn()
    if(!arrivals.has(id))arrivals.set(id,[])
    arrivals.get(id).push(fn)
  }
  let activeId
  const patches=[]
  let fieldSignature=''
  function sync(units,events,fog,reset,quest,dm,areas,burning=[],fields=[]){
    const signature=JSON.stringify(fields)
    if(signature!==fieldSignature){
      fieldSignature=signature
      for(const m of patches){scene.remove(m);m.material.dispose();m.geometry.dispose()}
      patches.length=0
      for(const f of fields){
        const cloud=f.id==='ph_fogCloud',r=f.radius
        const color=({ph_entangle:0x629648,ph_fogCloud:0xc0d0dc,ph_grease:0x362820,ph_faerieFire:0x9571ff})[f.id]||0x6dbfe1
        const m=new T.Mesh(cloud?new T.SphereGeometry(r,24,12):new T.PlaneGeometry(r*2,r*2),new T.MeshBasicMaterial({color,transparent:true,opacity:cloud?.32:.4,side:T.DoubleSide,depthWrite:false}))
        if(!cloud)m.rotation.x=-Math.PI/2
        const offset=cloud||r%1?0:.5
        m.position.set(f.x+offset,elevation(f.x,f.z)+.09,f.z+offset)
        scene.add(m);patches.push(m)
      }
    }
    syncFires(burning)

    if(reset)arrivals.clear()
    seen=new Set(fog.seen);visible=new Set(fog.visible)
    const dark=new Set(fog.dark)
    for(const e of echoes)e.visible=false
    fog.echo?.forEach(({x,z},i)=>{
      if(!echoes[i]){
        const e=echoes[i]=place(scene,new T.LineLoop(outline,ink),0,0,0)
        e.renderOrder=99
      }
      echoes[i].visible=true;echoes[i].position.set(x,.65,z)
    })
    woods?.sync(quest,visible)
    const dim=new Set(fog.dim)
    if(cave){
      floor.clear();levels.clear()
      for(const k of board.floor)floor.add(k)
      for(const p of board.ground)levels.set(p.x+','+p.z,p.height??0)
      water=waterTiles(board.ground)
      route=pathfinder(floor,board.props,levels,water,{fixedProps:!!deep})
      blockers.length=0
      for(const prop of board.props)blockers.push(prop)
      cave.render(visible,seen,dim,areas,dm)
    }
    for(const {mask,key,tile,base} of terrain){
      tile.material=dark.has(key)?night:base
      mask.visible=!visible.has(key)||dim.has(key)
      mask.material=veil[!seen.has(key)?0:!visible.has(key)?1:2]
    }
    for(const {root,key} of decor)root.visible=visible.has(key)
    for(const a of actors.values()){a.root.visible=a.marker.visible=false;if(a.pin)a.pin.hidden=true}
    if(reset)for(const e of effects)e.t=1

    roster=units
    for(const u of units){
      if(!actors.has(u.id))actors.set(u.id,miniature(u))
      const a=actors.get(u.id)
      a.root.visible=!u.gone&&(dm||!!u.marked||(fog.ids?fog.ids.includes(u.id):visible.has(u.x+','+u.z)))
      if(a.lamp){a.lamp.intensity=u.light?8:0;a.lamp.distance=(u.light||0)/5+.5}
      a.swimPace=u.swim?5*u.swim/(u.speed||30):2.5
      a.altitude=(u.altitude||0)/5
      if(reset||a.height==null)a.height=a.altitude
      const token=a.body.children[0]
      token.material.color.set(has(u,'petrified')?0x949ca3:dark.has(u.x+','+u.z)?0xbcc6dc:0xffffff)
      token.material.opacity=has(u,'invisible')?.45:1
      if(a.pin){
        a.pin.hidden=!a.root.visible||!dm&&!u.marked
        a.pin.classList.toggle('marked',!!u.marked)
        a.pin.textContent=u.name+(u.blocked?' · 视线受阻':u.marked?' · 位置已知 · 劣势':u.detected?' · 已被察觉':(u.concealed?' · 隐身':'')+' '+u.hp+'/'+u.max+(u.temp?' · 临时 +'+u.temp:''))
      }
      a.face.visible=!u.marked
      const moving=events.some(e=>e.id===u.id&&e.steps)
      const tail=a.steps.at(-1)||[a.root.position.x-a.offset,a.root.position.z-a.offset]
      if(reset||!a.root.visible||(!moving&&(tail[0]!==u.x||tail[1]!==u.z))){
        a.steps=[];a.root.position.set(u.x+a.offset,0,u.z+a.offset);a.action=0
      }
      a.escape=false;a.dead=!u.hp
      a.face.rotation.x=prone(u)?-1.45:0
      a.face.position.y=prone(u)?.23:0


    }
    for(const e of events)if(e.speech){
      const a=actors.get(e.speech.id)
      if(!a?.root.visible)continue
      if(!a.bubble){
        a.bubble=document.createElement('div')
        a.bubble.className='speech'
        document.body.append(a.bubble)
      }
      a.bubble.textContent=e.speech.text
      a.until=performance.now()+Math.min(14000,3500+e.speech.text.length*100)
    }else if(e.blast)fireball(e)
    else if(e.steps){const a=actors.get(e.id)
      if(e.escape&&a){a.escape=true;a.root.visible=true;a.steps=e.steps}
      else if(a?.root.visible)a.steps.push(...e.steps.map(step=>e.special==='jump'?[step[0],step[1],'jump',0,e.lift]:step))}
    else if(!e.discovery&&actors.has(e.from)&&actors.has(e.to))effect(e)
  }
  const ray=new T.Raycaster()
  const blockers=[...board.props,...board.ground.filter(p=>p.collision?.sight)]
  let moveMode
  let water=waterTiles(board.ground),route=pathfinder(board.floor,board.props)
  const label=document.querySelector('#distance')
  const destination=ring(scene,.31,0xfff7d9,.09)
  const line=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffebbd,depthTest:false,transparent:true,opacity:.87}))
  scene.add(line)
  let pointer,lastKey,budget,lastPointer
  function pick(e){
    ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera)
    const candidates=ray.intersectObjects(hits,false).filter(h=>{
      if(h.object.userData.points)return moveMode==='climb'||!h.object.userData.points[h.instanceId].wall
      const {id,point,object}=h.object.userData
      if(object)return !!woods?.get(object)
      return id?actors.get(id)?.root.visible:seen.has(point.x+','+point.z)
    })
    const hit=candidates.find(h=>h.object.userData.id===selected&&actors.get(selected)?.altitude<0)||
      candidates.find(h=>h.object.userData.id||h.object.userData.object)||candidates[0]
    const data=hit?.object.userData
    if(!hit&&deep)return deep.pick(ray.ray,levels,floor)
    if(hit||!world)return data?.points?{point:data.points[hit.instanceId]}:data
    const point=world.pick(e)
    if(point&&floor.has(point.x+','+point.z)&&seen.has(point.x+','+point.z))return {point}
  }
  const marks=[],walkLine=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffdf95,depthTest:false,transparent:true}))
  const zone=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({color:0xffad56,opacity:.23,transparent:true,depthTest:false,side:T.DoubleSide,depthWrite:false}))
  const edge=new T.LineLoop(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffedc5,transparent:true,depthTest:false}))
  const originRing=ring(scene,.48,0xffe2a1)
  scene.add(walkLine,zone,edge)
  function highlight(ids){
    for(const m of marks){scene.remove(m.halo);m.halo.geometry.dispose();m.halo.material.dispose();m.badge.remove()}
    marks.length=0
    for(const id of new Set(ids)){
      const actor=actors.get(id)
      if(!actor?.root.visible)continue
      const halo=ring(scene,.68,0xffdc70)
      halo.material.depthTest=false;halo.material.transparent=true
      const badge=document.createElement('span');badge.className='pickMark'
      badge.textContent=ids.map((v,i)=>v===id?i+1:0).filter(Boolean).join(' · ')
      document.body.append(badge);marks.push({halo,badge,actor})
    }
  }
  function approach(steps,target,short){
    const a=roster.find(u=>u.id===selected)
    walkLine.visible=originRing.visible=!!(a&&steps?.length&&target)
    if(!walkLine.visible)return
    label.textContent=(target.name?target.name+' · ':'')+(short?'移动不足 · ':'先移动 ')+feet(movement(a,steps,water).cost)
    label.classList.toggle('bad',!!short)
    const pts=[[a.x,a.z],...steps].map(([x,z])=>new T.Vector3(x,elevation(x,z)+.15+(a.altitude||0)/5,z))
    originRing.position.copy(pts.at(-1))
    walkLine.material.color.set(short?0xff533b:0xffe1a0)
    walkLine.geometry.dispose();walkLine.geometry=new T.BufferGeometry().setFromPoints(pts)
    line.visible=true;line.material.color.set(0xfff1d7);line.geometry.dispose()
    line.geometry=new T.BufferGeometry().setFromPoints([pts.at(-1),new T.Vector3(target.x,elevation(target.x,target.z)+.45+(target.altitude||0)/5,target.z)])
  }
  function showZone(a,p){
    const info=moveMode==='sp_Dragonborn_BreathWeapon'&&document.querySelector('#breathShape')?.value==='line'?['line',6]:moveMode==='fireball'?['sphere',4]:board.skills[moveMode]?.area
    zone.visible=edge.visible=!!info
    if(!info)return
    const [shape,r]=info,angle=Math.atan2(p.z-a.z,p.x-a.x)
    const points=[],center=shape==='self'?a:p
    function point(x,z){return new T.Vector3(x,elevation(Math.round(x),Math.round(z))+.16,z)}
    if(shape==='cone'||shape==='cube'||shape==='line'){
      for(const [f,w] of shape==='line'?[[0,-.5],[r,-.5],[r,.5],[0,.5]]:shape==='cone'?[[0,0],[r,-r/2],[r,r/2]]:[[0,-r/2],[r,-r/2],[r,r/2],[0,r/2]])points.push(point(a.x+f*Math.cos(angle)-w*Math.sin(angle),a.z+f*Math.sin(angle)+w*Math.cos(angle)))
    }else if(shape==='square'){
      const offset=r%2?0:.5
      for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]])points.push(point(p.x+offset+x*r/2,p.z+offset+z*r/2))
    }else for(let i=0;i<72;i++)points.push(point(center.x+r*Math.cos(i*Math.PI/36),center.z+r*Math.sin(i*Math.PI/36)))
    const tri=[]
    for(let i=1;i<points.length-1;i++)tri.push(points[0],points[i],points[i+1])
    zone.geometry.dispose();edge.geometry.dispose()
    zone.geometry=new T.BufferGeometry().setFromPoints(tri);edge.geometry=new T.BufferGeometry().setFromPoints(points)
  }
  function clear(){
    walkLine.visible=originRing.visible=zone.visible=edge.visible=false
    blastRange.visible=false;aim(null);label.hidden=true;line.visible=destination.visible=false;lastKey=lastPointer=null
  }
  clear()
  function measure(){
    if(!pointer||!selected)return clear()
    if(world||deep){
      const id=[pointer.clientX,pointer.clientY,selected,...camera.position.toArray().map(x=>x.toFixed(3)),...controls.target.toArray().map(x=>x.toFixed(3))].join()
      if(lastPointer===id)return
      lastPointer=id
    }
    const hit=pick(pointer),a=roster.find(u=>u.id===selected)
    const target=woods?.get(hit?.object)||roster.find(u=>u.id===hit?.id),p=target||hit?.point
    if(!p||!a)return clear()
    if(world&&!target&&Math.hypot(p.x-a.x,p.z-a.z)>125)return clear()
    label.style.left=Math.max(4,Math.min(innerWidth-218,pointer.clientX+17))+'px'
    label.style.top=Math.max(6,pointer.clientY-46)+'px'
    const k=[p.x,p.z,hit.id,hit.object].join()
    const aimAt=target?.id&&target!==a&&target.hp?target.id:null
    if(k===lastKey)return
    lastKey=k
    walkLine.visible=originRing.visible=false;showZone(a,p)
    blastRange.visible=false
    const direct=reach>0||target,steps=moveMode==='climb'?climbPath(a,p.x,p.z,board.props,levels,floor,roster):direct?[[p.x,p.z]]:route(roster,a,p.x,p.z)
    const climbing=moveMode==='climb',jumping=moveMode==='jump'
    const d=climbing?steps?.reduce((n,p)=>n+p[3],0):jumping?Math.hypot(a.x-p.x,a.z-p.z):direct?gridDistance(a,p):steps&&movement(a,steps,water).cost
    const bad=!steps||(reach>0?d>reach:!target&&d>budget)
    label.hidden=false;label.classList.toggle('bad',bad)
    const trace=target&&target!==a&&target.hp?traceCover(a,target,blockers,roster):null
    const obstacle=trace?.bonus||0
    label.textContent=(target?target.name+' · ':'')+(steps?feet(d):'无法到达')+(obstacle?' · '+coverNames[obstacle]:'')+(bad&&steps?(reach?' · 超出射程':' · 移动不足'):'')
    const top=climbing?Math.max(0,...board.props.filter(o=>o.collision?.move&&o.x===p.x&&o.z===p.z).map(o=>o.wallHeight??15)):0
    if(climbing){
      const delta=(elevation(p.x,p.z)-elevation(a.x,a.z))*5+top-(a.altitude||0)
      const paid=a.climbProgress?.to===p.x+','+p.z?a.climbProgress.spent:0
      label.textContent=steps?'攀爬 · '+feet(d)+(bad?' · 移动不足':''):'无法攀至该处'
    }
    destination.visible=true;destination.position.set(p.x,elevation(p.x,p.z)+.09+top/5,p.z)
    destination.material.color.set(bad?0xff5544:0xfff7d9)
    line.visible=!!steps?.length
    if(line.visible){
      line.material.color.set(obstacle===9?0xff5544:obstacle?0xffc565:destination.material.color)
      line.geometry.dispose()
      const points=trace?[trace.from,trace.to].map(({x,z,altitude})=>new T.Vector3(x,elevation(x,z)+.8+altitude/5,z)):
        [[a.x,a.z],...steps].map(([x,z])=>new T.Vector3(x,elevation(x,z)+.1+(a.altitude||0)/5,z))
      if(jumping&&!target||moveMode==='fireball'||board.skills[moveMode]?.level!=null){
        const start=points[0],end=trace?points[1]:destination.position
        line.geometry=new T.BufferGeometry().setFromPoints(Array.from({length:21},(_,i)=>{
          const t=i/20,q=start.clone().lerp(end,t);q.y+=(jumping?4:Math.min(9,1.25+start.distanceTo(end)*.48))*t*(1-t);return q
        }))
      }else{
        if(climbing)points[points.length-1]=destination.position
        line.geometry=new T.BufferGeometry().setFromPoints(points)
      }
    }
    aim(aimAt,pointer)
    if(!target&&reach>0&&moveMode!=='jump'&&gridDistance(a,p)>reach){
      const path=route(roster,a,0,0,q=>gridDistance(q,p)<=reach&&traceCover(q,p,blockers,roster).bonus!==9)
      if(path?.length){const cost=movement(a,path,water).cost;approach(path,p,cost>budget);label.textContent=(cost>budget?'移动不足 · ':'先移动 ')+feet(cost)}
    }
  }
  canvas.addEventListener('pointermove',e=>{pointer=e.buttons?null:e})
  canvas.addEventListener('pointerleave',()=>{pointer=null;clear()})
  canvas.addEventListener('click',e=>{
    const hit=pick(e)
    if(world&&hit?.point){
      const a=roster?.find(u=>u.id===selected)
      if(a&&Math.hypot(a.x-hit.point.x,a.z-hit.point.z)>125)return tip('距离较远，请沿道路分段移动')
    }
    if(hit)click(hit.id,hit.point,hit.object,e.shiftKey)
  })
  const keys=new Set()
  window.addEventListener('keydown',e=>{
    if(!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.target.matches('input,textarea,select,[contenteditable],dialog')&&['KeyQ','KeyE','KeyW','KeyA','KeyS','KeyD'].includes(e.code))keys.add(e.code)
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',()=>keys.clear())
  function pan(dt){
    if(!document.querySelector('#story').hidden||!keys.size||!selected||!document.querySelector('#sheet').hidden||!document.querySelector('#atlas').hidden)return
    const spin=Number(keys.has('KeyE'))-Number(keys.has('KeyQ'))
    if(spin)camera.position.sub(controls.target).applyAxisAngle(new T.Vector3(0,1,0),spin*dt*1.8).add(controls.target)
    const delta=new T.Vector3(Number(keys.has('KeyD'))-Number(keys.has('KeyA')),0,Number(keys.has('KeyS'))-Number(keys.has('KeyW')))
    delta.normalize().applyAxisAngle(new T.Vector3(0,1,0),controls.getAzimuthalAngle()).multiplyScalar(dt*controls.getDistance()*.65)
    camera.position.add(delta);controls.target.add(delta)
  }
  function shown(root){
    for(let p=root;p;p=p.parent)if(!p.visible)return false
    return true
  }
  const clock=new T.Clock()
  renderer.setAnimationLoop(()=>{
    if(document.hidden||!frameElement?.offsetWidth||!document.querySelector('#lobby').hidden)return
    if(world&&(document.hidden||!document.querySelector('#lobby').hidden||!document.querySelector('#sheet').hidden||!document.querySelector('#atlas').hidden))return
    const dt=Math.min(.08,clock.getDelta()),t=clock.elapsedTime
    const base=world||cave?elevation(controls.target.x,controls.target.z):0
    const lift=T.MathUtils.damp(controls.target.y,base+(actors.get(selected)?.altitude||0),9,dt)-controls.target.y
    controls.target.y+=lift;camera.position.y+=lift
    pan(dt);controls.update();sharn?.frame(t,controls.target,cave);deep?.frame(t);world?.frame();woods?.frame(camera,controls.target,dt,roster);camera.updateMatrixWorld();measure()
    fires.forEach((f,i)=>f.intensity=10+Math.sin(t*9+i)*1.2)
    for(const a of actors.values()){
      const p=a.root.position,step=a.steps[0]
      if(a.escape&&!step)a.root.visible=false
      if(a.root.visible&&step){
        const x=step[0]+a.offset,z=step[1]+a.offset,dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz)
        a.face.rotation.y=Math.atan2(dx,dz)
        const pace=water.has(step[0]+','+step[1])&&!(a.altitude>0)?a.swimPace:5
        if(step[4]&&step[2]==='jump'&&(step[3]+=dt)<.55){
          p.x+=dx*dt/(.55-step[3]+dt);p.z+=dz*dt/(.55-step[3]+dt)
        }else if(d<=dt*pace){
          p.set(x,0,z);a.steps.shift()
          for(const fn of reveals.get(step)||[])fn()
        }
        else{p.x+=dx*dt*pace/d;p.z+=dz*dt*pace/d}
      }
      if(step?.[2]==='jump'&&a.steps[0]===step){
        const left=Math.hypot(step[0]+a.offset-p.x,step[1]+a.offset-p.z)
        step[3]||=left+dt*5
        const f=step[4]?step[3]/.55:left/step[3]
        a.arc=4*f*(1-f)*(step[4]||1)
      }else a.arc=0
      a.height=T.MathUtils.damp(a.height,typeof step?.[2]==='number'?step[2]/5:a.altitude,12,dt)
      const ground=elevation(p.x,p.z)
      p.y=ground+a.height+a.arc+(a.altitude?Math.sin(t*3)*.08:0)
      a.marker.visible=a.root.visible&&a.height>.02
      if(a.marker.visible){
        a.marker.position.set(p.x,ground+.05,p.z)
        a.stem.position.y=a.height/2;a.stem.scale.y=a.height
      }
      if(a.bubble){
        const v=p.clone();v.y+=a.pin&&!a.pin.hidden?1.9:1.45;v.project(camera)
        a.bubble.hidden=!a.root.visible||Math.abs(v.z)>1||performance.now()>a.until
        a.bubble.style.left=(1+v.x)*50+'%';a.bubble.style.top=(1-v.y)*50+'%'
        if(performance.now()>a.until){a.bubble.remove();a.bubble=null}
      }
      if(a.pin&&!a.pin.hidden){
        const v=p.clone();v.y+=1.35;v.project(camera)
        a.pin.style.display=Math.abs(v.z)>1?'none':''
        a.pin.style.left=(1+v.x)*50+'%';a.pin.style.top=(1-v.y)*50+'%'
      }
      a.action-=dt
      a.face.userData.mode=a.dead?'dead':a.action>0?a.mode:step?'walk':'idle'
      a.body.userData.animate?.(t,a.face.userData.mode)
    }
    const active=actors.get(activeId)
    arrow.visible=activeRing.visible=!!active?.root.visible
    if(arrow.visible){
      const pos=active.root.position,n=active.root.scale.x
      activeRing.position.copy(pos);activeRing.position.y+=.08;activeRing.scale.setScalar(n)
      arrow.position.set(pos.x,pos.y+1.4*n+.36+Math.sin(t*4)*.06,pos.z)
    }
    for(const {halo,badge,actor} of marks){
      const p=actor.root.position
      halo.position.copy(p);halo.position.y+=.12
      const v=p.clone();v.y+=1.25;v.project(camera)
      badge.hidden=!actor.root.visible||Math.abs(v.z)>1
      badge.style.left=(1+v.x)*50+'%';badge.style.top=(1-v.y)*50+'%'
    }
    for(const mark of [cursor,range]){
      const p=actors.get(selected)?.root.position
      if(p){mark.position.set(p.x,p.y+.06,p.z);if(mark===cursor)mark.scale.setScalar(actors.get(selected).root.scale.x)}
    }
    for(const e of [...effects]){
      e.root.visible=e.a.root.visible&&e.b.root.visible
      e.t+=dt
      const v=Math.min(1,e.t*2.5)
      e.root.position.lerpVectors(e.a.root.position,e.b.root.position,v)
      e.root.position.y+=.82+Math.sin(v*Math.PI)*(.45+e.lane*.38)
      e.body.children.forEach((o,i)=>{
        if(o.userData.core)return
        const r=.12+Math.max(0,e.t-.4)*2
        o.position.set(Math.sin(i*2.62+t*5)*r,Math.cos(i*3)*r,Math.cos(i*2.62+t*5)*r)
      })
      if(e.t>.83){
        scene.remove(e.root);effects.splice(effects.indexOf(e),1)
        const model=e.root.userData.model
        if(model){models.delete(model);try{model.destroy()}catch(err){console.error(err)}finally{renderer.resetState()}}
      }
    }
    for(const m of models){
      try{m.update(dt,m.root.userData.mode||'idle')}
      catch(err){console.error(err);models.delete(m);renderer.resetState();tip('动画更新失败 · '+err.message)}
    }
    for(const e of echoes)if(e.visible)e.quaternion.copy(camera.quaternion)
    fireFrame(dt,t)
    renderer.render(scene,camera)
    for(const [id,list] of arrivals){
      const actor=actors.get(id)
      if(actor?.root.visible&&actor.steps.length)continue
      arrivals.delete(id)
      for(const fn of list)fn()
    }
    world?.display(controls.getDistance(),dt)
    for(const m of models)if(m.draw&&shown(m.root)){
      renderer.resetState()
      try{
        if(m.instances){
          for(const instance of m.instances)if(instance.visible)m.draw(camera,instance)
        }else m.draw(camera)
      }catch(err){console.error(err);models.delete(m);tip(err.message)}finally{renderer.resetState()}
    }
  })
  return {sync,center:()=>controls.target,afterWalk,onStep,queued:id=>actors.get(id)?.steps.length||0,refreshObjects:quest=>woods?.sync(quest,visible),approach,select(id,r,m,turn,mode,picks=[]){highlight(mode?picks:[]);moveMode=mode;activeId=turn;clear();budget=m;reach=r;selected=id;range.visible=r>0;range.scale.setScalar(r)},
    focus(u){if(world)return world.focus(u);const d=(span(u)-1)/2,target=new T.Vector3(u.x+d,elevation(u.x,u.z)+(u.altitude||0)/5,u.z+d);camera.position.add(target.clone().sub(controls.target));controls.target.copy(target)}}
}
