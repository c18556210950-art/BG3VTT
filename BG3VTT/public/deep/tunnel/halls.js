import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {places,route,rev,states} from './plan.js'

// Whorlstone Blender materials, lit by the shared tactical scene.
function style(model,textures){
 const ids={Crown:0,Rust:1,Stem:1,Onyx:3,Marble:2,Frond:0,Scale:3}
 const palette={Crown:0x8affe9,Rust:0xff6c28,Stem:0xfcdab0,Onyx:0x5f6f8c,Scale:0xff3026,Frond:0x5ec38e}
 const emission={Rim:[0x56ffe0,1.5],Thread:[0x58eee1,1.65],Rib:[0xff832c,.29],Gill:[0xffa04d,1.33],Prism:[0xa6e5ff,.52],Gold:[0xffb255,.14],Ruby:[0xa01406,.38],Scale:[0xac0d05,.25]}
 model.traverse(o=>{
 if(!o.isMesh)return
 const k=o.material.name
 const m=o.material
 m.side=T.DoubleSide;m.roughness=({Gold:.24,Scale:.24,Onyx:.2,Prism:.19,Crown:.41,Stem:.71})[k]??.65
 m.metalness=k==='Gold'?.86:k==='Onyx'?.43:k==='Scale'?.36:.04
 if(k in emission){m.emissive.set(emission[k][0]);m.emissiveIntensity=emission[k][1]}
 if(k in ids){
 m.color.set(palette[k]??0xffffff)
 m.customProgramCacheKey=()=> 'cave-halls-r3'
 m.onBeforeCompile=s=>{
 s.uniforms.lithic={value:textures[ids[k]]}
 s.vertexShader='varying vec3 cavePos,caveNorm;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncavePos=(modelMatrix*vec4(position,1.)).xyz;caveNorm=inverseTransformDirection(transformedNormal,viewMatrix);')
 s.fragmentShader=`varying vec3 cavePos,caveNorm;uniform sampler2D lithic;
 vec3 mineralSample(vec3 p,vec3 w){
  return texture2D(lithic,p.zy).rgb*w.x+texture2D(lithic,p.xz).rgb*w.y+texture2D(lithic,p.xy).rgb*w.z;
 }
 `+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 vec3 weightRock=pow(abs(normalize(caveNorm)),vec3(4.));
 weightRock/=max(.001,dot(weightRock,vec3(1.)));
 vec3 axesRock=cavePos+.047*sin(cavePos.zxy*1.8);
 vec3 mineralTex=mineralSample(axesRock*.29,weightRock)*.81+mineralSample(axesRock*.93+.35,weightRock)*.29;
 diffuseColor.rgb*=mineralTex;
 `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 vec3 exC=dFdx(-vViewPosition),eyC=dFdy(-vViewPosition);
 vec3 cxC=cross(eyC,normal),cyC=cross(normal,exC);
 float dpC=dot(exC,cxC);
 normal=normalize(normal-.026*sign(dpC)*(cxC*dFdx(mineralTex.g)+cyC*dFdy(mineralTex.g))/max(.0000001,abs(dpC)));
 `)
 }
 }
 if(k==='Prism'||k==='Gold'||k==='Scale')m.flatShading=true
 o.receiveShadow=true;o.castShadow=k!=='Thread'
 })
}

export function halls(root){
 const pending=new Set(),models=new Map()
 let textures
 async function load(id){
  pending.add(id)
  const loader=new T.TextureLoader()
  textures??=Promise.all([0,1,2,3].map(async i=>{
   const t=await loader.loadAsync(route('live'+i+'.webp'))
   t.colorSpace=T.SRGBColorSpace
   t.wrapS=t.wrapT=T.RepeatWrapping
   t.anisotropy=4
   return t
  }))
  const [{scene},maps]=await Promise.all([new GLTFLoader().loadAsync(route('room'+id+'.glb')),textures])
  style(scene,maps)
  const [,x,z]=places[id-1]
  scene.position.set(x,0,z)
  scene.visible=false
  models.set(id,scene)
  root.add(scene)
  rev.n++
 }
 return (id,visible)=>{
  if(id!==4&&id!==14)return false
  if(visible&&!pending.has(id))load(id).catch(e=>console.warn('涡石隧道沿用原布景',id,e))
  const model=models.get(id)
  if(!model)return false
  model.visible=visible
  if(visible&&id===14)model.traverse(o=>{
   if(o.name.startsWith('bridge_'))o.visible=!states[14]?.bridge
   if(o.name.startsWith('obelisk_'))o.visible=!states[14]?.obelisk
  })
  return true
 }
}
