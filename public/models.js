import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
export async function terrainTexture(url){
  const tex=await new T.TextureLoader().loadAsync(url)
  tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  return tex
}
function indexOfClip(names,mode,clips){
  const patterns={idle:/stand|idle/i,walk:/walk|run/i,cast:/spell|cast|attack/i,attack:/attack|strike/i,dead:/death|die/i}
  const i=names.findIndex(n=>clips?.[mode]?n===clips[mode]:patterns[mode].test(n))
  return i<0?Math.max(0,names.findIndex(n=>patterns.idle.test(n))):i
}
export async function loadModel(spec,parent,renderer){
  const {url,scale=1,yaw=0,clips}=spec
  const pivot=new T.Group()
  pivot.rotation.y=yaw;pivot.scale.setScalar(scale)
  let last=-1
  if(/\.glb$/i.test(url)){
    const {scene,animations}=await new GLTFLoader().loadAsync(url)
    const mixer=new T.AnimationMixer(scene),names=animations.map(c=>c.name)
    pivot.add(scene);parent.add(pivot)
    return {update(dt,mode){
      const i=indexOfClip(names,mode,clips)
      if(i!==last&&animations[i]){
        mixer.stopAllAction()
        const action=mixer.clipAction(animations[i]).reset()
        if(mode==='dead'){action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true}
        action.play();last=i
      }
      mixer.update(dt)
    },destroy(){
      mixer.stopAllAction()
      scene.traverse(o=>{o.geometry?.dispose();for(const m of [o.material].flat())if(m){
        for(const v of Object.values(m))if(v?.isTexture)v.dispose()
        m.dispose()
      }})
    }}
  }
  throw Error('需要 GLB 模型')
}
