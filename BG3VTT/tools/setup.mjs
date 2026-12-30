import fs from 'node:fs'
const create=(file,data)=>{if(!fs.existsSync(file))fs.writeFileSync(file,data,{flag:'wx'})}
fs.mkdirSync('public/ui',{recursive:true})
create('book.js','export const entries={}, traits={}, gearText={}\n')
create('phb-data.js','export const phb='+fs.readFileSync('tools/base.json','utf8')+'\n')
create('public/cave-meshes.js','export const meshes=new Proxy({}, {get:()=>[[-.4,0,-.4,.4,0,-.4,0,0,.4,0,.7,0],[0,1,2,0,3,1,1,3,2,2,3,0]]})\n')
const base='node_modules/three/'
for(const [source,target] of [['build','build'],['examples/jsm/controls','controls'],['examples/jsm/loaders','loaders'],['examples/jsm/utils','utils'],['LICENSE','LICENSE']]){
 fs.cpSync(base+source,'three/'+target,{recursive:true})
}
