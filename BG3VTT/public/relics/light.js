import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'

// A single local shadow frustum follows the table. No shadow passes per lamp.
export function sharnLight(scene,renderer,sun,tip,flight=false){
  const hemi=scene.children.find(o=>o.isHemisphereLight)
  const presets=[
    [0x7395bb,0xffb377,2.15,.92,.024], // high towers
    [0x38354a,0xffce99,1.38,1.1,.032], // timber and masonry
    [0x192b40,0x91bdff,1.32,.8,.043], // lost city
    [0x39475c,0xadcaff,1.85,1,.023] // station and rail
  ]
  let quality=-1,profile=-1,lights=[],last=-10,revision=-1
  const low=matchMedia('(pointer:coarse)').matches
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.24
  renderer.shadowMap.type=T.PCFSoftShadowMap
  scene.add(sun.target)
  Object.assign(sun.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:.2,far:80})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00016;sun.shadow.normalBias=.028
  hemi.color.set(0xa5cfff);hemi.groundColor.set(0x776079)
  const rim=new T.DirectionalLight(0x88caff,.56)
  rim.position.set(8,6,1);scene.add(rim)
  new HDRLoader().load(new URL('./terminus.hdr',import.meta.url).href,tex=>{
    tex.mapping=T.EquirectangularReflectionMapping
    scene.environment=tex
  },undefined,()=>tip('塔顶环境贴图未载入，已保留现场灯光'))
  const halo=document.createElement('canvas')
  halo.width=halo.height=96
  const ctx=halo.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48)
  for(const [v,c] of [[0,1],[.16,.4],[.48,.095],[1,0]])g.addColorStop(v,'rgba(255,255,255,'+c+')')
  ctx.fillStyle=g;ctx.fillRect(0,0,96,96)
  const glow=new T.CanvasTexture(halo)
  function setQuality(q){
    quality=q
    for(const l of lights){scene.remove(l);l.children[0].material.dispose()}
    lights=Array.from({length:[3,6,10][q]},()=>{
      const lamp=new T.PointLight(0xffaf60,0,7,2)
      const sprite=new T.Sprite(new T.SpriteMaterial({map:glow,depthWrite:false,transparent:true,blending:T.AdditiveBlending}))
      lamp.add(sprite);scene.add(lamp);return lamp
    })
    renderer.shadowMap.enabled=sun.castShadow=q>0
    sun.shadow.map?.dispose();sun.shadow.map=null
    sun.shadow.mapSize.setScalar(q===2?2048:1024)
    sun.shadow.autoUpdate=false
    last=-10
  }
  setQuality(low?0:flight?2:1)
  const from=new T.Vector3(),focus=new T.Vector3()
  function frame(time,target,layer){
    const data=layer.lighting
    if(!data)return
    if(data.revision!==revision||time-last>.18||time<last){
      revision=data.revision;last=time
      const f=target
      const nearest=data.zones.reduce((a,b)=>!a||Math.hypot(b.x-f.x,b.z-f.z)<Math.hypot(a.x-f.x,a.z-f.z)?b:a,null)
      const z=nearest?.zone??1
      const p=z===6?2:[1,4,7,8,16].includes(z)?0:z>=12?3:1
      if(profile!==p){
        profile=p
        const [fog,key,strength,fill,density]=presets[p]
        scene.background.set(fog);scene.fog.color.set(fog);scene.fog.density=density*(flight?1:.57)
        sun.color.set(key);sun.intensity=strength;hemi.intensity=fill
        scene.environmentIntensity=[.49,.28,.16,.38][p]
        if(!flight)hemi.intensity+=.25
      }
      focus.set(Math.round(f.x),0,Math.round(f.z))
      if(!from.equals(focus)||data.dirty){
        from.copy(focus);sun.target.position.copy(focus)
        sun.position.copy(focus).add(new T.Vector3(-18,20,-11))
        sun.shadow.needsUpdate=true;data.dirty=false
      }
      const near=data.sources.filter(o=>Math.abs(o.x-f.x)<19&&Math.abs(o.z-f.z)<19)
      for(const o of near)o.score=((o.x-f.x)**2+(o.z-f.z)**2)/o.weight
      near.sort((a,b)=>a.score-b.score)
      lights.forEach((l,i)=>{
        const s=near[i]
        l.userData.source=s
        l.children[0].visible=!!s
        if(!s){l.intensity=0;return}
        l.position.set(s.x,s.y,s.z);l.color.set(s.color);l.distance=s.range
        l.children[0].material.color.copy(l.color)
        l.children[0].scale.setScalar(s.range*.34)
      })
    }
    for(const l of lights){
      const s=l.userData.source
      if(!s)continue
      const pulse=s.fire?1+.09*Math.sin(time*8.1+s.x)+.045*Math.sin(time*14):1
      const fade=Math.max(0,1-s.score/310)
      l.intensity=s.power*pulse*fade
      l.children[0].material.opacity=.42*fade*pulse
    }
  }
  return {frame,setQuality}
}
