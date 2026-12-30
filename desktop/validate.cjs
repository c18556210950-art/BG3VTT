// Compile the exact payload as browser modules, including nested function bodies.
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm')
const root=path.resolve(process.argv[2])
let count=0
for(const dir of ['','desktop','desktop/player','public','dev','scene']){
  for(const file of fs.readdirSync(path.join(root,dir))){
    if(!/\.c?js$/.test(file))continue
    const full=path.join(root,dir,file), source=fs.readFileSync(full,'utf8')
    if(file.endsWith('.cjs')) new vm.Script(source,{filename:full})
    else {
      const mod=new vm.SourceTextModule(source,{identifier:full})
      for(const name of mod.dependencySpecifiers)
        if(name.startsWith('.')&&!fs.existsSync(path.resolve(root,dir,name)))throw Error(full+' missing '+name)
    }
    count++
  }
}
console.log('Checked '+count+' packaged scripts')
