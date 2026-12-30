// node tools/import-whorlstone.mjs <extracted web directory>
import fs from 'node:fs'
import path from 'node:path'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {ground,places} from '../public/deep/tunnel/plan.js'

const source=process.argv[2],dest='public/deep/tunnel/assets'
globalThis.FileReader=class {
 async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
}

// Unpack quantized vertices before applying the local Blender transform.
function geometry(mesh){
 const g=new T.BufferGeometry().setIndex(mesh.geometry.index)
 for(const key of ['position','normal']){
  const a=mesh.geometry.attributes[key],v=new T.Vector3(),out=new Float32Array(a.count*3)
  for(let j=0;j<a.count;j++)v.fromBufferAttribute(a,j).toArray(out,j*3)
  g.setAttribute(key,new T.BufferAttribute(out,3))
 }
 return g.applyMatrix4(mesh.matrixWorld)
}

// Keep complete posts, chains and inlays together even at the bridge ends.
function split(g){
 const p=g.attributes.position,indices=g.index.array,parents=Array.from({length:p.count},(_,i)=>i)
 function find(i){
  while(i!==parents[i])i=parents[i]=parents[parents[i]]
  return i
 }
 // Blender splits vertices at sharp edges.
 const seen=new Map()
 for(let i=0;i<p.count;i++){
  const key=[p.getX(i),p.getY(i),p.getZ(i)].join()
  if(seen.has(key))parents[i]=seen.get(key)
  else seen.set(key,i)
 }
 for(let i=0;i<indices.length;i+=3){
  const a=find(indices[i])
  parents[find(indices[i+1])]=a
  parents[find(indices[i+2])]=a
 }
 const bounds=new Map(),v=new T.Vector3()
 for(let i=0;i<p.count;i++){
  const id=find(i)
  if(!bounds.has(id))bounds.set(id,new T.Box3())
  bounds.get(id).expandByPoint(v.fromBufferAttribute(p,i))
 }
 const groups={}
 for(let i=0;i<indices.length;i+=3){
  const box=bounds.get(find(indices[i])),{x,z}=box.getCenter(v)
  const spire=Math.hypot(x+10,z-3)<2.35,egg=Math.hypot(x-5,z+6)<1.8
  const part=spire?(box.min.y>12?'obelisk':'base'):egg?'egg':'bridge'
  ;(groups[part]??=[]).push(indices[i],indices[i+1],indices[i+2])
 }
 return groups
}

for(const id of [4,14]){
 const file='room'+id+'.glb',data=fs.readFileSync(path.join(source,file))
 const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(new Uint8Array(data).buffer,'')
 const out=new T.Group(),[,X,Z]=places[id-1]
 scene.updateMatrixWorld()
 // Sample the original 291 x 212 floor to seat the plants on the playable terrain.
 let earth
 scene.traverse(o=>{if(o.material?.name==='Earth')earth=geometry(o).attributes.position})
 const heights=new Float32Array(291*212).fill(NaN)
 const cell=(x,z)=>Math.round((x+36)*290/72)+291*Math.round((z+27)*211/54)
 for(let j=0;j<earth.count;j++)heights[cell(earth.getX(j),earth.getZ(j))]=earth.getY(j)
 if(heights.some(Number.isNaN))throw Error('Unexpected floor grid')
 scene.traverse(o=>{
  if(!o.isMesh)return
  const key=o.material.name
  if(['Earth','Ceiling','Bedrock'].includes(key))return
  const g=geometry(o),p=g.attributes.position
  if(!['Marble','Onyx','Gold','Ruby','Scale'].includes(key)){
   for(let j=0;j<p.count;j++){
    const x=p.getX(j),z=p.getZ(j),delta=ground(X+x,Z+z,true)-heights[cell(x,z)]
    p.setY(j,p.getY(j)+delta)
   }
  }
  const groups=['Onyx','Gold'].includes(key)?split(g):{[key==='Marble'?'bridge':'decor']:g.index.array}
  for(const [part,indices] of Object.entries(groups)){
   const vertices=[...new Set(indices)],remap=new Map(vertices.map((n,j)=>[n,j]))
   const geo=new T.BufferGeometry().setIndex(Array.from(indices,n=>remap.get(n)))
   for(const [name,a] of Object.entries(g.attributes)){
    const values=new Float32Array(vertices.length*3)
    vertices.forEach((n,j)=>values.set(a.array.subarray(n*3,n*3+3),j*3))
    geo.setAttribute(name,new T.BufferAttribute(values,3))
   }
   const mesh=new T.Mesh(geo,o.material)
   mesh.name=part+'_'+key
   out.add(mesh)
  }
 })
 const bytes=await new GLTFExporter().parseAsync(out,{binary:true})
 fs.writeFileSync(path.join(dest,file),new Uint8Array(bytes))
 console.log(file,bytes.byteLength,out.children.map(m=>m.name))
}
for(let i=0;i<4;i++){
 const file='live'+i+'.webp'
 fs.copyFileSync(path.join(source,file),path.join(dest,file))
}
