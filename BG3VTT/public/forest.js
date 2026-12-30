import {shape} from './cave-art.js'
import * as T from 'three'
export function forest(scene,board,hits,attach,scenery,height){
  const box=new T.BoxGeometry(),orb=new T.DodecahedronGeometry(.5),pole=new T.CylinderGeometry(.45,.55,1,8)
  const mats=new Map(),objects=new Map(),trees=[]
  function piece(root,c,x,y,z,w,h,d,geo=box){
    if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,flatShading:true}))
    const m=new T.Mesh(geo,mats.get(c));m.position.set(x,y,z);m.scale.set(w,h,d);root.add(m);return m
  }
  function group(x,z){
    const g=new T.Group();g.position.set(x,0,z);scene.add(g);return g
  }
  const wood=0x684229
  for(const p of board.landscape){
    const g=group(p.x,p.z)
    g.position.y=height(p.x,p.z)
    g.rotation.y=p.angle+Math.PI/2
    g.scale.set(p.scale[0],p.scale[2],p.scale[1])
    scenery(g,p)
    trees.push({g,tree:p.tree,k:Math.round(p.x)+','+Math.round(p.z),known:false})
  }
  function wagon(g,horse){
    g.userData.team=[]
    for(const side of [-1,1]){
      const horseRoot=new T.Group()
      horseRoot.position.set(1.52,0,side*.39)
      g.add(horseRoot)
      g.userData.team.push(horseRoot)
      attach(horseRoot,new T.Group(),horse)
      piece(g,wood,1,.35,side*.22,1.45,.046,.046)
    }
  }
  function make(o){
    const g=group(o.x,o.z);g.position.y=height(o.x,o.z);g.userData.dest=g.position.clone()
    if(o.model)attach(g,new T.Group(),o.model)
    if(o.id==='wagon'&&o.model?.horse)wagon(g,o.model.horse)
    else if(o.id.startsWith('horse')){
      for(let i=0;i<4;i++){
        const arrow=new T.Group()
        g.add(arrow);arrow.position.set((i-1.5)*.18,.16,(i%2-.5)*.17)
        arrow.rotation.z=(i-1.5)*.24;arrow.rotation.x=.25+i*.09
        piece(arrow,wood,0,.27,0,.023,.65,.023,pole)
        piece(arrow,0x111018,0,.53,0,.084,.18,.027,orb)
      }
    }
    else if(board.deep||board.relics){ /* Scenery is supplied by the map layer. */ }
    else if(board.cave){
      if(o.id==='camp'||o.item&&o.id!=='pay-chest'){
        piece(g,0xb68147,0,.24,0,.59,.48,.45,shape('chest'))
        piece(g,0xfbd882,0,.29,.23,.08,.1,.04)
      }else if(!o.gate){
        piece(g,0x998263,0,.08,0,.58,.16,.51,shape('rubble'))
        piece(g,0xf3c976,0,.33,0,.12,.27,.12,orb)
      }
    }
    else if(o.id==='east'||o.id==='north'){
      piece(g,wood,0,.59,0,.1,1.18,.1)
      piece(g,0xba8344,0,1,0,.88,.29,.12)
      piece(g,0xedcc83,o.id==='east'?.42:-.42,1,0,.29,.29,.14,orb)
    }else if(o.id==='arrows'){
      for(let i=0;i<5;i++)piece(g,wood,i*.095-.2,.09,0,.026,.78,.032).rotation.z=.8+i*.18
    }else if(o.id==='tracks'){
      for(let i=0;i<5;i++)piece(g,0x48331e,i%2*.29-.14,.021,i*.2-.4,.19,.025,.28,orb)
    }else if(o.id==='case'){
      piece(g,wood,0,.15,0,.24,.73,.24,pole).rotation.z=1.35
      piece(g,0xe3b15e,.29,.22,0,.26,.09,.26,pole).rotation.z=1.35
    }else piece(g,o.id==='scrap'?0x972c24:0x5c792c,0,.08,0,.65,.19,.51,orb)
    const big=o.id==='wagon'||o.model
    const hit=piece(g,wood,0,big?.56:.24,0,big?1.2:.68,big?1.13:.5,.7)
    hit.visible=false;hit.userData.object=o.id;hits.push(hit)
    const mark=new T.Mesh(new T.RingGeometry(.31,.337,32),new T.MeshBasicMaterial({color:0xfccc69,side:T.DoubleSide}))
    mark.rotation.x=-Math.PI/2;mark.position.y=.045;g.add(mark)
    objects.set(o.id,g)
    return g
  }
  let list=[]
  return {
    sync(quest,visible){
      for(const obj of trees)obj.known=visible.has(obj.k)
      for(const g of objects.values())g.visible=false
      list=quest?.objects||[]
      for(const o of list){
        const g=objects.get(o.id)||make(o)
        g.visible=true;g.userData.dest.set(o.x,height(o.x,o.z),o.z);if(o.facing)g.rotation.y=o.facing<0?Math.PI:0
      }
    },
    get(id){return list.find(o=>o.id===id)},
    frame(camera,target,dt,units=[]){
      for(const g of objects.values()){
        const p=g.userData.dest,d=g.position.distanceTo(p)
        for(const h of g.userData.team||[])h.userData.mode=d>.02?'walk':'idle'
        if(d>0)g.position.lerp(p,Math.min(1,dt*5/d))
      }
      const dir=camera.position.clone().sub(target).setY(0).normalize()
      for(const {g,tree,known} of trees){
        const x=g.position.x-target.x,z=g.position.z-target.z
        const blocking=known&&units.some(u=>{
          if(!u.goblin)return false
          const dx=g.position.x-u.x,dz=g.position.z-u.z
          const depth=dx*dir.x+dz*dir.z
          return depth>-.4&&depth<(tree?3:.75)&&Math.abs(dx*dir.z-dz*dir.x)<.75
        })
        g.visible=known&&!blocking&&!(tree&&x*dir.x+z*dir.z>0&&Math.abs(x*dir.z-z*dir.x)<3&&Math.hypot(x,z)<5)
      }
    }
  }
}