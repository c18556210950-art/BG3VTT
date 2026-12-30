// Export just the physical diorama. Never starts the room or includes the GM handbook.
import {readFileSync as read,writeFileSync,mkdirSync} from 'node:fs'
import {relics} from '../scene/relics.js'
mkdirSync('../SharnFlight',{recursive:true})
const {objects,markers,colors}=relics()
const root='node_modules/three/'
const js=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64')
const png=file=>'data:image/png;base64,'+read('public/relics/'+file+'.png').toString('base64')
const imports={
 core:js(read(root+'build/three.core.min.js')),
 three:js(read(root+'build/three.module.min.js','utf8').replaceAll('./three.core.min.js','core')),
 'three/addons/loaders/HDRLoader.js':js(read(root+'examples/jsm/loaders/HDRLoader.js')),
 lighting:js(read('public/relics/light.js','utf8').replace("new URL('./terminus.hdr',import.meta.url).href",JSON.stringify('data:application/octet-stream;base64,'+read('public/relics/terminus.hdr').toString('base64')))),
 orbit:js(read(root+'examples/jsm/controls/OrbitControls.js')),
 model:js(read('public/relics/layer.js','utf8').replace("new URL('./materials.png',import.meta.url)",JSON.stringify(png('materials'))))
}
const ground=objects.filter(o=>o.type==='terrain').map(t=>({...t,id:t.surface}))
const props=objects.filter(o=>o.type==='prop')
const figures=objects.filter(o=>o.type==='actor'&&o.faceIndex!=null).map(({x,z,faceIndex})=>[x,z,faceIndex])
writeFileSync('../SharnFlight/失落的圣物-飞行参观.html',`<!DOCTYPE html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>失落的圣物 · 萨恩飞行参观</title>
<style>*{box-sizing:border-box}body{margin:0;color:#f2dfb7;background:#172637;font:14px system-ui}nav,footer{position:fixed;background:#101a23ec;border:1px solid #99815b88;padding:13px 16px;border-radius:10px;left:2vw}nav{display:flex;gap:10px;align-items:center;flex-wrap:wrap;top:2vh;max-width:96vw}footer{bottom:2vh;color:#c6cdd0}select,button{color:inherit;background:#23323c;border:1px solid #99815b88;padding:7px;cursor:pointer;border-radius:5px}strong{letter-spacing:3px}canvas{display:block}[hidden]{display:none!important}#intro{position:fixed;inset:0;z-index:5;display:flex;align-items:end;padding:7vw;background:linear-gradient(10deg,#030e19ec,transparent 70%),url(data:image/jpeg;base64,${read('../SharnFlight/terminus.jpg').toString('base64')}) center/cover}h1{font:500 clamp(34px,5vw,74px) serif;letter-spacing:.14em;margin:10px 0}#enter{margin-top:1em;background:#dfc190;color:#162130;padding:12px 24px}#show{position:fixed;right:2vw;top:2vh}#flight{max-width:min(94vw,820px)}#time{accent-color:#cda065;flex:1}small{width:100%;color:#c2cdd8;line-height:1.65}button:hover{background:#436374}
</style>
<section id="intro"><div>艾伯伦　/　萨恩　　16 处地点<h1>失落的圣物</h1>特米努斯 · 塔城暮色<br><button id="enter">进入飞行参观　→</button></div></section>
<nav id="flight"><strong>失落的圣物</strong><select aria-label="地点"></select>
<select id="mode" aria-label="镜头"><option value="0">进场</option><option value="1">环绕</option><option value="2">近景</option></select>
<select id="quality" aria-label="画质"><option value="0">流畅</option><option value="1">均衡</option><option value="2">精细</option></select>
<button id="topview">俯视</button><button id="reset">复位</button><label><input type="checkbox">人物</label>
<button id="play">播放</button><input id="time" type="range" min="0" max="18" step=".01" value="0" aria-label="镜头时间">
<button id="full">全屏</button><button id="hide">隐藏</button><small>拖动接管 · 右键平移 · 滚轮缩放 · WASD 飞行 · Q / E 降升 · 空格暂停 · H 显隐</small></nav><button id="show" hidden>菜单</button>
<script type="importmap">${JSON.stringify({imports})}</script>
<script type="module">
import * as T from 'three'
import {OrbitControls} from 'orbit'
import {relicLayer} from 'model'
const {markers,ground,props,colors,figures}=${JSON.stringify({markers,ground,props,colors,figures})}
const scene=new T.Scene(),camera=new T.PerspectiveCamera(37,1,.1,200)
const renderer=new T.WebGLRenderer({antialias:true})
document.body.append(renderer.domElement)
const controls=new OrbitControls(camera,renderer.domElement)
controls.maxPolarAngle=1.42;controls.minDistance=3;controls.maxDistance=86
const sun=new T.DirectionalLight(0xffebd0,1.65)
sun.position.set(-4,10,5)
scene.add(sun,new T.HemisphereLight(0xd2e0ff,0x6a5263,1.36))
const board={colors,ground:[],props:[]}
const layer=relicLayer(scene,board,[],console.warn)
const select=document.querySelector('select'),show=document.querySelector('input')
const tokens=new T.Group()
scene.add(tokens)
const image=new Image()
image.onload=()=>{
 const d=image.width/4
 const portraits=Array.from({length:16},(_,i)=>{
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const ctx=canvas.getContext('2d')
  ctx.arc(128,128,126,0,Math.PI*2);ctx.fillStyle='#d4b57a';ctx.fill()
  ctx.beginPath();ctx.arc(128,128,118,0,Math.PI*2);ctx.clip()
  ctx.drawImage(image,i%4*d,Math.floor(i/4)*d,d,d,0,0,256,256)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
  return new T.SpriteMaterial({map})
 })
 for(const [x,z,i] of figures){
  const f=new T.Sprite(portraits[i]);f.position.set(x,(ground.find(t=>t.x===x&&t.z===z).height||0)+.56,z)
  tokens.add(f)
 }
 for(const t of tokens.children)t.visible=board.ground.some(p=>p.x===t.position.x&&p.z===t.position.z)
}
image.src='${png('portraits')}'
markers.forEach(m=>select.add(new Option(m.number+'　'+m.name,m.number)))
select.value=markers[Number(location.hash.slice(1))-1]?.number||8
const groups=[[1],[2,3],[4],[5],[6],[7],[8],[9],[10,11],[12,13],[14,15],[16]]
function refresh(flat=false){
 const n=+select.value,m=markers[n-1],zones=groups.find(g=>g.includes(n))||[n]
 board.ground=ground.filter(t=>zones.includes(t.zone))
 const keys=new Set(board.ground.map(t=>t.x+','+t.z))
 board.props=props.filter(p=>keys.has(p.x+','+p.z))
 layer.render(keys,keys,new Set())
 for(const t of tokens.children)t.visible=keys.has(t.position.x+','+t.position.z)
 const [x,z,r]=[[12,9,31],[36,10,21],[48,16,21],[75,10,24],[98,8,13],[20,44,39],[52,40,26],[82,40,25],[106,37,25],[51,72,20],[65,73,21],[35,98,28],[29,101,39],[11,127,16],[80,127,13],[76,141,20]][n-1]
 controls.target.set(x,0,z)
 camera.position.set(x+(flat?0:r*.29),r*(flat?1.2:.88),z+(flat?.01:r*.68));controls.update()
}
tokens.visible=false
show.onchange=()=>tokens.visible=show.checked
${read('tools/sharn-flight.mjs','utf8')}
</script><!--${read(root+'LICENSE','utf8')}--></html>`)
