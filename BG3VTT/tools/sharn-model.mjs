// Export the playable geometry as indexed meshes and instance transforms for bpy.
import {writeFileSync,mkdirSync} from 'node:fs'
import * as T from 'three'
import {relics} from '../scene/relics.js'
import {relicLayer} from '../public/relics/layer.js'
mkdirSync('../SharnFlight',{recursive:true})
globalThis.Image=class {}
const {objects,colors}=relics(),scene=new T.Scene()
const ground=objects.filter(t=>t.type==='terrain'&&t.zone===8).map(t=>({...t,id:t.surface}))
const seen=new Set(ground.map(t=>[t.x,t.z].join()))
const props=objects.filter(t=>t.type==='prop'&&seen.has([t.x,t.z].join()))
relicLayer(scene,{ground,props,colors},[],console.error).render(seen,seen,new Set())
const meshes=[]
scene.traverse(o=>{
 if(!o.isInstancedMesh||!o.material.visible)return
 const g=o.geometry
 meshes.push({material:o.userData.surface,vertices:[...g.attributes.position.array],uv:[...g.attributes.uv.array],indices:g.index?[...g.index.array]:Array.from({length:g.attributes.position.count},(_,i)=>i),transforms:[...o.instanceMatrix.array]})
})
writeFileSync('../SharnFlight/terrace.json',JSON.stringify(meshes))
