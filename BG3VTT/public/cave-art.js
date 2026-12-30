import * as T from 'three'
import {meshes} from './cave-meshes.js'
import {icons} from './icons.js'
import {faceKey} from './icon-view.js'

const shapes=new Map(),faces=new Map()
export function shape(kind){
  if(!shapes.has(kind)){
    const [vertices,indices]=meshes[kind],g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.setIndex(indices)
    g.computeVertexNormals()
    shapes.set(kind,g)
  }
  return shapes.get(kind)
}
// Camera-facing portrait discs use the same images as the party bar.
export function portraitToken(body,u){
  const cell=Number.isInteger(u.faceIndex)?u.faceIndex:null
  const file=cell!==null?'sharn'+cell:icons[faceKey(u)]||icons.face_civilian
  if(!faces.has(file)){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=256
    const ctx=canvas.getContext('2d')
    const disc=(r,color)=>{
      ctx.beginPath();ctx.arc(128,128,r,0,Math.PI*2)
      ctx.fillStyle=color;ctx.fill()
    }
    disc(127,'#1b1110');disc(122,'#d9af65');disc(115,'#211d21')
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    const img=new Image()
    img.onload=()=>{
      const side=Math.min(img.width,img.height)
      ctx.save();disc(110,'#211d21');ctx.clip()
      if(cell!==null)ctx.drawImage(img,cell%4*side/4,Math.floor(cell/4)*side/4,side/4,side/4,18,18,220,220)
      else ctx.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,18,18,220,220)
      ctx.restore();map.needsUpdate=true
    }
    img.src=cell!==null?new URL('./relics/portraits.png',import.meta.url):'./ui/'+encodeURIComponent(file)+'.png'
    faces.set(file,map)
  }
  const token=new T.Sprite(new T.SpriteMaterial({map:faces.get(file),alphaTest:.1}))
  body.add(token)
  token.position.y=.6
  token.scale.setScalar(.88)
  body.userData.animate=(t,mode)=>{
    token.position.y=mode==='dead'?.19:.6
    token.scale.setScalar(mode==='attack'?1:mode==='dead'?.5:.88)
  }
}
export const fittings={
  barrel:[0x98663c,.65,.82,.65],chest:[0xcf9a52,.8,.6,.55],bench:[0x988a79,1,.42,.45],
  bunk:[0xac7961,.7,.18,1.16],pillar:[0x948682,.88,2.35,.88],stalagmite:[0x87828b,.62,1.68,.66],
  rubble:[0x767179,.94,.5,.88],crystal:[0x729cfa,.95,.78,.97],mushroom:[0x6bd9ae,.52,.83,.52]
}
export function caveSurfaces(){
  const materials={}
  const texture=(name,color=false)=>{
    const t=new T.TextureLoader().load('./textures/'+name+'.webp',undefined,undefined,()=>{
      for(const m of Object.values(materials)){
        if(m.map===t){m.map=null;m.color.setScalar(.4);m.needsUpdate=true}
        if(m.normalMap===t){m.normalMap=null;m.needsUpdate=true}
      }
    })
    if(color)t.colorSpace=T.SRGBColorSpace
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.anisotropy=4
    return t
  }
  const stone=texture('BLD_HUM_Ruin_Wall_Stone_Tileable_A_BM',true)
  const slab=texture('DEC_GEN_Stone_Slab_A_BM',true)
  const soil=texture('TT_Forest_Soil_Rocks_A_NM'),cliff=texture('TT_Cliff_Sandstone_B_NM')
  for(const id of ['rock','mine','flagstone','wall','masonry','pit','water','stream','channel','stairs','ledge','fungus','star']){
    const wet=id==='water'||id==='stream',built=['masonry','flagstone','stairs'].includes(id)
    const m=new T.MeshStandardMaterial({
      map:wet?null:built?stone:slab,normalMap:built||id==='wall'?cliff:soil,
      normalScale:new T.Vector2(.85,.85),roughness:wet?.24:.89,
      transparent:wet,opacity:wet?.58:1,depthWrite:!wet,
      emissive:wet?0x0a4051:0
    })
    m.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vec3 cell=(instanceMatrix*vec4(position,1.)).xyz;
        vec2 projected=(cell.xz+cell.y*vec2(.31,.86))*.32;
        #ifdef USE_MAP
          vMapUv=projected;
        #endif
        #ifdef USE_NORMALMAP
          vNormalMapUv=projected;
        #endif
      `)
    }
    materials[id]=m
  }
  return materials
}
