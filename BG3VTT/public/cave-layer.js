import {fittings,shape,caveSurfaces} from './cave-art.js'
import * as T from 'three'

const box=new T.BoxGeometry(), rock=new T.DodecahedronGeometry(.59)
const pole=new T.CylinderGeometry(.45,.55,1,8), ball=new T.SphereGeometry(.5,10,6)
const plane=new T.PlaneGeometry(1.002,1.002).rotateX(-Math.PI/2)
const wheel=new T.TorusGeometry(.75,.11,7,20)
const matrix=new T.Object3D()
const wood=0x775342,iron=0x383b41,brass=0xad8151,jade=0x72df9a

export function caveLayer(scene,board,hits){
  const root=new T.Group()
  scene.add(root)
  const materials=new Map(),surfaces=caveSurfaces()
  let signature,batches,lights=[]
  function render(visible,seen,dim){
    const stamp=board.ground.length+':'+board.props.filter(p=>p.gate&&p.collision?.move).map(p=>p.id).join()+
      ':'+[...seen].join(';')+'|'+[...visible].join(';')+'|'+[...dim].join(';')
    if(signature===stamp)return
    signature=stamp
    for(const mesh of root.children){
      const i=hits.indexOf(mesh)
      if(i>=0)hits.splice(i,1)
      mesh.dispose()
    }
    root.clear()
    for(const lamp of lights)scene.remove(lamp)
    lights=[]
    batches=new Map()
    const at=new Map(board.ground.map(t=>[t.x+','+t.z,t]))
    const floor=new Set(board.floor)
    const brightness=k=>visible.has(k)?dim.has(k)?.56:1:.32
    function piece(g,c,x,y,z,w,h,d,rotate=0,light=1,pick=null,glow=false,surface=null){
      const color=new T.Color(c).multiplyScalar(light)
      const name=g.id+':'+(surface||color.getHex())+':'+!!pick+':'+glow
      let batch=batches.get(name)
      if(!batch){
        const materialKey=color.getHex()+':'+glow
        if(!surface&&!materials.has(materialKey))materials.set(materialKey,new T.MeshStandardMaterial({
          color,flatShading:true,roughness:.86,emissive:glow?color:0,emissiveIntensity:glow?.48:0
        }))
        batches.set(name,batch={g,material:surfaces[surface]||materials.get(materialKey),colors:[],instances:[],points:[]})
      }
      matrix.position.set(x,y,z);matrix.scale.set(w,h,d);matrix.rotation.set(0,rotate,0);matrix.updateMatrix()
      batch.instances.push(matrix.matrix.clone())
      if(surface)batch.colors.push(color.multiplyScalar(surface==='water'||surface==='stream'?1.4:3.1))
      if(pick)batch.points.push(pick)
    }
    for(const t of board.ground){
      const {x,z,id,height:y=0}=t,k=x+','+z
      if(!seen.has(k)||id==='wall'||id==='masonry')continue
      const playable=floor.has(k),shade=brightness(k)
      const color=new T.Color(board.colors[id]??0x667078).multiplyScalar(.86+((x*13+z*17)%6)*.045).getHex()
      const wet=id==='water'||id==='stream'
      piece(plane,color,x,y,z,1,1,1,0,shade,playable?{x,z}:null,false,surfaces[id]?id:null)
      if(wet)piece(plane,0x164158,x,y-(id==='stream'?1:3)-.04,z,1,1,1,0,shade,null,false,'rock')
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const neighbour=at.get((x+dx)+','+(z+dz))
        if(!neighbour||!seen.has((x+dx)+','+(z+dz)))continue
        const drop=y-(neighbour.height??0)
        if(drop>.04)piece(box,0x41434b,x+dx*.493,y-drop/2,z+dz*.493,dx?.04:1,drop,dz?.04:1,0,shade)
      }
    }
    for(const p of board.props){
      const {x,z,kind}=p,k=x+','+z
      if(!seen.has(k))continue
      const y=at.get(k)?.height??0,shade=brightness(k)
      const add=(g,c,dx,dy,dz,w,h,d,r=0,glow=false)=>piece(g,c,x+dx,y+dy,z+dz,w,h,d,r,shade,null,glow)
      if(kind==='wall'||kind==='masonry')piece(plane,0x393637,x,y+1.5,z,1,1,1,0,shade,{x,z,wall:true})
      if(fittings[kind]){
        const [color,w,h,d]=fittings[kind],organic=['crystal','stalagmite','rubble','mushroom'].includes(kind)
        add(shape(kind),color,0,h/2,0,w,h,d,organic?(x*7+z*13)%6:0,kind==='mushroom'||kind==='crystal')
        if(organic)add(shape('rubble'),0x59565d,.19,.09,-.21,.6,.25,.48,x)
        continue
      }
      if(kind==='wall'){
        const n=(x*7+z*13)%9
        piece(box,0x565466,x,y+.34,z,1,1.02,1,0,shade,null,false,'wall')
        piece(shape('wall'),0x756f75,x,y+.32,z,1.39,.94,1.41,n*1.4,shade,null,false,'wall')
        piece(shape(n%2?'wall':'rubble'),0x66697a,x,y+.98,z,1.31,1.42+n*.057,1.34,n*.32,shade,null,false,'wall')
      }else if(kind==='masonry'){
        piece(box,0x89818a,x,y+.68,z,1,1.45,1,0,shade,null,false,'masonry')
        add(box,0x746a70,0,1.41,0,1.018,.15,1.018)
      }else if(kind==='door'){
        const across=p.axis==='x',closed=p.collision?.move
        const angle=(across?0:Math.PI/2)+(closed?0:Math.PI/2)
        add(box,wood,0,.61,0,closed?.96:.72,1.24,.16,angle)
        for(const h of [.19,.96])add(box,iron,0,h,0,closed?.99:.75,.1,.19,angle)
      }else if(kind==='pillar'||kind==='statue'){
        add(box,0x6f6872,0,.14,0,.83,.28,.83)
        add(pole,0x8a8083,0,.96,0,.58,1.6,.58)
        add(kind==='pillar'?box:rock,0xa0999c,0,1.82,0,.73,.31,.67)
        if(kind==='statue')for(const side of [-1,1])add(ball,jade,side*.1,1.84,.31,.09,.09,.06,0,true)
      }else if(kind==='furnace'){
        add(box,iron,0,.43,0,1.45,.86,1.3)
        add(pole,0x777074,0,1.03,0,1.08,1.34,1.08)
        add(box,0x1b1e25,0,.44,.66,.7,.5,.08)
      }else if(kind==='wheel'){
        add(wheel,wood,0,.82,0,1,1,1,Math.PI/4)
        add(box,brass,0,.82,0,1.44,.08,.12,Math.PI/4)
        add(box,wood,0,.82,0,.1,1.45,.1)
      }else if(kind==='barrel'||kind==='brazier'){
        add(pole,kind==='barrel'?wood:iron,0,.29,0,.64,.58,.64)
        add(pole,brass,0,.47,0,.68,.09,.68)
        if(kind==='brazier')add(rock,x>65?jade:0xeab065,0,.56,0,.44,.23,.44,0,true)
      }else if(kind==='rope'){
        add(pole,wood,0,.37,0,.15,.74,.15)
        add(box,brass,0,.12,0,.22,.09,.97)
      }else{
        add(box,kind==='bunk'?0x827877:wood,0,.30,0,.85,.19,.57)
        for(const side of [-1,1])add(box,iron,side*.33,.14,0,.12,.29,.42)
        if(kind==='chest')add(box,iron,0,.43,0,.68,.09,.54)
      }
    }
    for(const {g,material,colors,instances,points} of batches.values()){
      const mesh=new T.InstancedMesh(g,material,instances.length)
      instances.forEach((m,i)=>mesh.setMatrixAt(i,m))
      colors.forEach((c,i)=>mesh.setColorAt(i,c))
      root.add(mesh)
      if(points.length){mesh.userData.points=points;hits.push(mesh)}
    }
    for(const l of board.lights){
      const k=l.x+','+l.z
      if(!visible.has(k))continue
      const lamp=new T.PointLight(l.color,l.intensity,l.range)
      lamp.position.set(l.x,(at.get(k)?.height??0)+(l.y??1.5),l.z)
      lights.push(lamp);scene.add(lamp)
    }
  }
  return {render}
}
