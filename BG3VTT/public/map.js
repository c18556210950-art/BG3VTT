import {span} from './tactics.js'
const small=document.querySelector('#map canvas'),large=document.querySelector('#atlas canvas')
const atlas=document.querySelector('#atlas')
const tileArt={}
let miniScale=1
export function miniZoom(delta){miniScale=Math.min(2.5,Math.max(.4,miniScale*1.25**delta));render()}
let state,board,selected,focus,center,zoom=1,scale,drag
export function updateMap(data,s,id,locate){
  if(!board){
    board=data
    for(const [k,path] of Object.entries(board.textures)){
      const image=new Image()
      image.onload=()=>{tileArt[k]=image;render()}
      image.src=path
    }
  }
  state=s;selected=id;focus=locate
  render()
}
function render(){
  if(!state)return
  const seen=new Set(state.fog.seen),visible=new Set(state.fog.visible),dim=new Set(state.fog.dim)
  const cells=board.ground
  if(!cells.length)return
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
  for(const {x,z} of cells){
    x0=Math.min(x0,x);x1=Math.max(x1,x)
    z0=Math.min(z0,z);z1=Math.max(z1,z)
  }
  center??=board.world?{x:2816,z:2688}:{x:(x0+x1)/2,z:(z0+z1)/2}
  for(const c of [small,large]){
    const big=c===large
    if(big&&atlas.hidden)continue
    c.width=big?1440:420;c.height=big?900:420
    const ctx=c.getContext('2d'),origin=big?center:state.units.find(u=>u.id===selected)
    if(!origin)continue
    if(!big)document.querySelector("#coords").textContent="X:"+origin.x+" Y:"+origin.z
    const size=big&&board.world?zoom*Math.min(c.width/6000,c.height/5800):big?zoom*Math.min(c.width/(x1-x0+2),c.height/(z1-z0+2)):miniScale*c.width/21
    if(big)scale=size
    ctx.translate(c.width/2-size*origin.x,c.height/2-size*origin.z)
    ctx.scale(size,size)
    if(big&&board.world){
      board.world.atlas(ctx,size)
      for(const u of state.units){
        ctx.beginPath();ctx.arc(u.x,u.z,5/size,0,Math.PI*2)
        ctx.fillStyle=u.id===selected?'#fff283':'#5fe7ff';ctx.fill()
      }
      continue
    }
    const extent=big?Infinity:Math.ceil(c.width/(2*size))+1
    for(const {x,z,id,air} of cells){
      if(!big&&(Math.abs(x-origin.x)>extent||Math.abs(z-origin.z)>extent))continue
      const k=x+','+z
      if(!seen.has(k)||air)continue
      ctx.fillStyle=board.shades[id]||(board.colors[id]!=null?'#'+board.colors[id].toString(16).padStart(6,'0'):null)||'#826655';ctx.fillRect(x-.5,z-.5,1.015,1.015)
      const img=tileArt[id]
      if(img){
        const w=img.height/4
        ctx.globalAlpha=.64;ctx.drawImage(img,w*3,w*3,w,w,x-.5,z-.5,1.015,1.015);ctx.globalAlpha=1
      }
      ctx.fillStyle=!visible.has(k)?'#040710bb':dim.has(k)?'#18295077':'#0000'
      ctx.fillRect(x-.5,z-.5,1.01,1.01)
    }
    if(board.world&&!big)for(const o of board.landscape){
      if(Math.abs(o.x-origin.x)>12||Math.abs(o.z-origin.z)>12)continue
      ctx.fillStyle=/^(ZP|GP)/.test(o.kind)?'#265b3f':/^(YS|BS)/.test(o.kind)?'#433a2f':'#6b4a32'
      ctx.fillRect(o.x-.28,o.z-.28,.56,.56)
    }
    for(const {x,z,kind:id} of board.props){
      if(!big&&board.deep&&(Math.abs(x-origin.x)>extent||Math.abs(z-origin.z)>extent))continue
      if(!seen.has(x+','+z))continue
      const color=({torch:'#ffb332',gold:'#ffdd72',altar:'#35dbdb',pillar:'#c4a97d',arch:'#9c9186'})[id]||'#726476'
      ctx.globalAlpha=visible.has(x+','+z)?1:.35
      if(['torch','altar'].includes(id)){
        const light=ctx.createRadialGradient(x,z,0,x,z,2.6)
        light.addColorStop(0,color+'b0');light.addColorStop(1,color+'00')
        ctx.globalCompositeOperation='source-atop';ctx.fillStyle=light;ctx.fillRect(x-3,z-3,6,6);ctx.globalCompositeOperation='source-over'
      }
      ctx.fillStyle='#211511';ctx.fillRect(x-.39,z-.39,.78,.78)
      ctx.fillStyle=color;ctx.fillRect(x-.28,z-.28,.56,.56);ctx.globalAlpha=1
    }
    if(big&&board.markers)for(const {x,z,name,number} of board.markers){
      ctx.font=Math.max(.64,14/size)+'px sans-serif';ctx.textAlign='center'
      ctx.lineWidth=3/size;ctx.strokeStyle='#11151c';ctx.fillStyle='#f7dbad'
      const label=number+' '+name
      ctx.strokeText(label,x,z);ctx.fillText(label,x,z)
    }
    for(const o of state.quest?.objects||[]){
      ctx.fillStyle='#fae6b7';ctx.fillRect(o.x-.16,o.z-.16,.32,.32)
      if(big&&['north','east','wagon'].includes(o.id)){ctx.font='.45px serif';ctx.textAlign='center';ctx.fillText(o.name,o.x,o.z+.68)}
    }
    for(const u of state.units){
      if(state.fog.ids&&!state.fog.ids.includes(u.id))continue
      if(!u.marked&&!visible.has(u.x+','+u.z))continue
      const d=(span(u)-1)/2
      ctx.beginPath();ctx.arc(u.x+d,u.z+d,.39*span(u),0,Math.PI*2)
      ctx.fillStyle=u.marked?'#db96fb':!u.hp?'#555':u.id===selected?'#ffdc5f':u.hero?'#61f3ff':u.teamId==='neutral'?'#d3bb89':'#ff3a34'
      ctx.fill();ctx.strokeStyle='#110d0a';ctx.lineWidth=.11;ctx.stroke()
      if(big){ctx.font='.4px serif';ctx.textAlign='center';ctx.strokeText(u.name,u.x,u.z-.55);ctx.fillStyle='white';ctx.fillText(u.name,u.x,u.z-.55)}
    }
  }
}
export function toggleMap(){
  atlas.hidden=!atlas.hidden
  if(!atlas.hidden){center=null;zoom=1;render()}
}
large.onwheel=e=>{e.preventDefault();zoom=Math.max(1,Math.min(8,zoom*Math.exp(-e.deltaY*.001)));render()}
large.onpointerdown=e=>{drag=[e.clientX,e.clientY];large.setPointerCapture(e.pointerId)}
large.onpointermove=e=>{
  if(!drag)return
  center.x-=e.movementX*large.width/large.clientWidth/scale
  center.z-=e.movementY*large.height/large.clientHeight/scale;render()
}
large.onpointerup=e=>{
  if(drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<4){
    const p={x:center.x+(e.offsetX/large.clientWidth-.5)*large.width/scale,z:center.z+(e.offsetY/large.clientHeight-.5)*large.height/scale}
    const s=board.world?.sites.find(s=>Math.hypot(s.x-p.x,s.z-p.z)<43/scale)
    focus(s||p)
    toggleMap()
  }
  drag=null
}
large.onpointercancel=()=>drag=null
const keys=new Set()
window.addEventListener('keydown',e=>{
  if(!atlas.hidden&&'wasd'.includes(e.key.toLowerCase())&&!e.target.matches('input'))keys.add(e.key.toLowerCase())
})
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
window.addEventListener('blur',()=>keys.clear())
setInterval(()=>{
  if(atlas.hidden||!keys.size)return
  center.x+=(keys.has('d')-keys.has('a'))*14/scale
  center.z+=(keys.has('s')-keys.has('w'))*14/scale
  render()
},32)