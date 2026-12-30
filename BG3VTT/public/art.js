import * as T from 'three'
import {loadModel} from './models.js'
export {art,portrait} from './icon-view.js'
// Reuse each hero's preview when moving between the lobby and inventory.
const previews=new Map()
export function display(u,container){
  if(!container||!u.model)return
  if(previews.has(u.id)){container.append(previews.get(u.id));return}
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true}),canvas=renderer.domElement
  renderer.setSize(420,520,false)
  previews.set(u.id,canvas);container.append(canvas)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,420/520,.01,50)
  camera.position.set(0,.94,3.55);camera.lookAt(0,.77,0)
  const pivot=new T.Group()
  pivot.rotation.y=-.28
  scene.add(pivot,new T.HemisphereLight(0xffeed1,0x85738c,3))
  canvas.onpointermove=e=>{if(e.buttons)pivot.rotation.y+=e.movementX*.017}
  loadModel(u.model,pivot,renderer).then(model=>{
    renderer.setAnimationLoop(()=>{
      if(!canvas.isConnected||!canvas.offsetWidth)return
      model.update(1/60,'idle')
      renderer.render(scene,camera)
      if(model.draw){renderer.resetState();model.draw(camera);renderer.resetState()}
    })
  }).catch(console.error)
}