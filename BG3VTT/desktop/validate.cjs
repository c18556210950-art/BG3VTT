// Compile and link without evaluating modules or opening a room.
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm')
const root=path.resolve(process.argv[2])
const modules=new Map()
function read(file){
  if(!modules.has(file)){
    const source=fs.readFileSync(file,'utf8')
    modules.set(file,file.endsWith('.cjs')?new vm.Script(source,{filename:file}):
      new vm.SourceTextModule(source,{identifier:file}))
  }
  return modules.get(file)
}
function scan(dir){
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
    const file=path.join(dir,entry.name)
    if(entry.isDirectory())scan(file)
    else if(/\.c?js$/.test(file))read(file)
  }
}
const html=fs.readFileSync(path.join(root,'public/index.html'),'utf8')
const {imports}=JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1])
function resolve(name,ref){
  let dir=path.dirname(ref.identifier)
  if(!name.startsWith('.')){
    const key=Object.keys(imports).find(k=>k===name||k.endsWith('/')&&name.startsWith(k))
    if(!key)throw Error(ref.identifier+' unknown import '+name)
    name=imports[key]+name.slice(key.length)
    dir=path.join(root,'public')
  }
  return read(path.resolve(dir,name))
}
async function check(){
  for(const file of fs.readdirSync(root))if(/\.c?js$/.test(file))read(path.join(root,file))
  for(const dir of ['desktop','public','dev','scene'])scan(path.join(root,dir))
  for(const mod of modules.values())if(mod.status==='unlinked')await mod.link(resolve)
  console.log('Checked '+modules.size+' scripts including nested modules and imports')
}
check().catch(error=>{console.error(error);process.exitCode=1})
