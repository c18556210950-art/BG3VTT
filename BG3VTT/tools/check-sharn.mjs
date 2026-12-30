import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const html=fs.readFileSync('../SharnFlight/失落的圣物-飞行参观.html','utf8')
const {imports}=JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1])
const code=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1]
const mods={}
for(const [id,url] of Object.entries(imports)){
 const src=Buffer.from(url.split(',')[1],'base64').toString()
 if(id==='lighting'||id==='model')assert(!src.includes('import.meta.url'))
 mods[id]=new vm.SourceTextModule(src,{identifier:id})
}
const mod=new vm.SourceTextModule(code)
await mod.link(k=>mods[k])
const data=JSON.parse(code.match(/const \{markers,ground,props,colors,figures\}=(.*)/)[1])
const groups=JSON.parse(code.match(/const groups=(.*)/)[1])
for(const m of data.markers){
 const zones=groups.find(g=>g.includes(m.number))
 assert(zones&&data.ground.some(t=>t.x===m.x&&t.z===m.z&&zones.includes(t.zone)),m.name)
}
console.log('Offline modules linked:',Object.keys(mods),'sites:',data.markers.length)
