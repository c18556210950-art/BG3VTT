// Standalone lighting and flight entry, bundled by relics-preview.mjs.
import {sharnLight} from 'lighting'
const lighting=sharnLight(scene,renderer,sun,console.warn,true)
const byId=id=>document.getElementById(id)
const nav=byId('flight'),play=byId('play'),scrub=byId('time'),mode=byId('mode'),quality=byId('quality')
const mobile=matchMedia('(pointer:coarse)').matches
quality.value=mobile?'0':'2'
quality.onchange=()=>{lighting.setQuality(+quality.value);resize()}
const intro=byId('intro'),pressed=new Set()
let clock=0,active=false,manual=false,elapsed=0,last=0,shot=0
const duration=18
const forward=new T.Vector3(),right=new T.Vector3(),motion=new T.Vector3()
const route=[
 [12,10,9],[36,10,8],[48,16,7],[75,10,9],[98,8,5],[20,43,15],[52,40,9],[82,40,9],
 [106,38,8],[51,72,7],[65,73,8],[36,98,11],[33,102,14],[16,127,10],[80,127,6],[76,141,11]
]
function tracking(){
 const n=+select.value,[x,z,r]=route[n-1]
 const u=clock/duration,t=u*u*(3-2*u),v=(t-.5)*2
 const look=new T.Vector3(x,.5,z)
 if([14,16].includes(n)){
   const along=n===14?6+69*t:9+74*t
   camera.position.set(along,shot===2?2.3:4.8+Math.sin(t*Math.PI)*2.2,z+Math.sin(t*6.28)*.68)
   look.set(along+6,.4,z)
 }else if(n===8&&shot===2){
   camera.position.set(94-5*t,3.1-t,46-2*t)
   look.set(88,.68,41)
 }else{
   const a=shot===0?1.13-t*1.74:shot===1?-.8+t*1.7:.5-.98*t
   const d=r*(shot===0?2.08-1.18*t:shot===1?1.19:.85-.35*t)
   const h=shot===0?r*(1.02-.53*t):shot===1?r*.96:r*(.42-.15*t)+.58
   camera.position.set(x+Math.sin(a)*d,h,z+Math.cos(a)*d)
   look.y+=v*.18
   if(n===1)look.z-=2*t
   if(n===6)look.y-=1.4*t
 }
 controls.target.copy(look)
 controls.update()
 scrub.value=clock
}
function label(){play.textContent=active?'暂停':manual?'继续巡游':'播放'}
function free(){
 if(!manual){active=false;manual=true;label()}
}
function toggle(){
 if(manual){manual=false;tracking()}
 active=!active;label()
}
function startSite(){
 clock=0;manual=false;active=true;refresh();tracking();label()
}
function resize(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,[1,1.35,1.8][+quality.value]))
 renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
}
controls.minDistance=.25;controls.maxPolarAngle=Math.PI*.94
controls.addEventListener('start',free)
select.onchange=startSite
mode.onchange=()=>{shot=+mode.value;startSite()}
play.onclick=toggle
scrub.oninput=()=>{manual=false;active=false;clock=+scrub.value;tracking();label()}
byId('topview').onclick=()=>{free();refresh(true)}
byId('reset').onclick=()=>{free();refresh()}
byId('hide').onclick=()=>{nav.hidden=true;byId('show').hidden=false}
byId('show').onclick=()=>{nav.hidden=false;byId('show').hidden=true}
byId('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
byId('enter').onclick=()=>{intro.remove();startSite()}
window.addEventListener('keydown',e=>{
 if(intro.isConnected||e.target.matches('select,input'))return
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle();return}
 if(e.code==='KeyH'){byId(nav.hidden?'show':'hide').click();return}
 if(['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE'].includes(e.code)){free();pressed.add(e.code)}
})
window.addEventListener('keyup',e=>pressed.delete(e.code))
window.addEventListener('blur',()=>pressed.clear())
function fly(dt){
 camera.getWorldDirection(forward)
 right.crossVectors(forward,camera.up).normalize()
 const key=k=>Number(pressed.has('Key'+k))
 motion.copy(forward).multiplyScalar(key('W')-key('S')).addScaledVector(right,key('D')-key('A'))
 motion.y+=key('E')-key('Q')
 motion.normalize().multiplyScalar(dt*5.8)
 motion.y=Math.max(motion.y,.32-camera.position.y)
 camera.position.add(motion);controls.target.add(motion);controls.update()
}
window.onresize=resize
resize();refresh();tracking()
renderer.setAnimationLoop(ms=>{
 const dt=Math.min(.08,Math.max(0,(ms-last)/1000));last=ms
 if(active){
   clock+=dt
   if(clock>=duration){
     select.value=+select.value===16?1:+select.value+1
     startSite()
   }
   tracking()
 }else if(pressed.size)fly(dt)
 if(active||manual)elapsed+=dt
 lighting.frame(elapsed,controls.target,layer)
 renderer.render(scene,camera)
})
