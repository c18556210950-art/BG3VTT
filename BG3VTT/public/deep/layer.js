import * as T from 'three'
import {city} from './city/city.js'
import {install,nearest,route,states,places,ground,rev} from './tunnel/plan.js'
import {terrain,library} from './tunnel/stone.js'
import {relics} from './tunnel/relics.js'

// One renderer and one camera. Old scene builders only own this scenery group.
export function deepLayer(scene,board,renderer,camera,controls,tip){
  const town=board.deep==='gracklstugh',root=new T.Group()
  const W=town?160:528,H=town?140:384
  const data=new Uint8Array(W*H),mask=new T.DataTexture(data,W,H,T.RedFormat)
  mask.magFilter=mask.minFilter=T.NearestFilter
  const patched=new WeakSet()
  function maskMaterial(m){
    if(!m||patched.has(m))return
    patched.add(m)
    const compile=m.onBeforeCompile,cache=m.customProgramCacheKey()
    m.customProgramCacheKey=()=>cache+'-explored'
    m.onBeforeCompile=(s,r)=>{
      compile.call(m,s,r)
      s.uniforms.knownMap={value:mask}
      const start=/void\s+main\s*\(\s*(?:void)?\s*\)\s*\{/
      s.vertexShader='varying vec2 deepUV;\n'+s.vertexShader.replace(start,`$&
        vec4 deepLocal=vec4(position,1.);
        #ifdef USE_INSTANCING
          deepLocal=instanceMatrix*deepLocal;
        #endif
        deepUV=((modelMatrix*deepLocal).xz+0.5)/vec2(${W}.,${H}.);
      `)
      s.fragmentShader='uniform sampler2D knownMap;varying vec2 deepUV;\n'+s.fragmentShader.replace(start,`$&
        float exploredCell=texture2D(knownMap,deepUV).r;
        if(exploredCell<.05)discard;
      `).replace(/}\s*$/,'gl_FragColor.rgb*=exploredCell;\n}')
    }
  }
  function prepare(){
    root.traverseVisible(o=>{
      if(Array.isArray(o.material))o.material.forEach(maskMaterial)
      else if(o.material)maskMaterial(o.material)
    })
  }
  scene.add(root)
  scene.background=new T.Color(town?0x0b1621:0x060c15)
  scene.fog=new T.FogExp2(town?0x253348:0x122533,town?.0118:.026)
  controls.maxDistance=town?88:53
  let animate,stamp
  async function load(){
    if(town){
      root.scale.setScalar(.25)
      root.position.set(-25,0,-10)
      const tick=await city(root,renderer)
      root.traverse(o=>{if(o.isPointLight){o.distance/=4;o.intensity/=10.56}})
      const eye=new T.Vector3()
      prepare()
      animate=t=>tick(t,{position:eye.copy(camera.position).sub(root.position).multiplyScalar(4)},1)
      return
    }
    const read=async f=>{
      const response=await fetch(route(f))
      if(!response.ok)throw Error(f+' '+response.status)
      return response
    }
    const [raw,loops]=await Promise.all([read('field.bin').then(r=>r.arrayBuffer()),read('shell.json').then(r=>r.json())])
    const bytes=new Uint8Array(raw)[0]===31?await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():raw
    install(new Int8Array(bytes))
    const lib=library(),props=relics(root,lib),cells=terrain(root,loops,lib,props.scatter)
    const key=new T.PointLight(0xffffff,88,27),back=new T.PointLight(0x3889bd,66,23),light=new T.PointLight(0xffe5bb,28,12)
    scene.add(key,back,light)
    const rand=()=>Math.random()*35-17.5
    const dust=new T.BufferGeometry()
    dust.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:1350},rand),3))
    const points=new T.Points(dust,new T.PointsMaterial({color:0xabe9dc,transparent:true,opacity:.67,size:.04,depthWrite:false,blending:T.AdditiveBlending}))
    scene.add(points)
    let lastX,lastZ,lastRevision,i
    animate=t=>{
      const p=controls.target
      lib.target.value.copy(p);lib.clock.value=t;lib.cut.value=2
      // Only horizontal movement or room changes affect chunk and prop visibility.
      if(lastX!==p.x||lastZ!==p.z||lastRevision!==rev.n){
        lastX=p.x;lastZ=p.z;lastRevision=rev.n
        i=nearest(p.x,p.z)
        const [,x,z,w,,color]=places[i-1]
        cells(p,0,false,1);props.tick(p,46);prepare()
        key.color.set('#'+color);key.position.set(x,ground(x,z)+4,z)
        back.position.set(x+w*.6,ground(x+w*.6,z)+3,z)
      }
      key.intensity=(i===14?220:88)*(1+.04*Math.sin(t*7))
      light.position.copy(p);light.position.y+=2
      points.position.copy(light.position);points.rotation.y=t*.022
      points.visible=i!==4||!states[i]?.spores
      scene.fog.density=i===14?.015:[2,9,13].includes(i)?.035:.024
    }
  }
  // The public build may have no atlases or terrain files. Use only the
  // cells already supplied to this client, including updated gates and fog.
  let grid
  function updateGrid(){
    if(!grid)return
    const cells=board.ground
    if(cells.length>grid.instanceMatrix.count){
      root.remove(grid)
      grid.dispose()
      grid=new T.InstancedMesh(grid.geometry,grid.material,cells.length)
      root.add(grid)
    }
    const blocked=new Set(board.props.filter(p=>p.collision?.move).map(p=>p.z*W+p.x))
    const matrix=new T.Matrix4(),color=new T.Color()
    let count=0
    for(const {x,z,id,height=0} of cells){
      const index=z*W+x
      if(!data[index])continue
      const wall=blocked.has(index),h=wall?2.2:1
      matrix.makeScale(.985,h,.985).setPosition(x,height+h/2-1,z)
      grid.setMatrixAt(count,matrix)
      color.set(wall?0x514855:board.colors[id]??0x827565)
      grid.setColorAt(count++,color.multiplyScalar(data[index]/255))
    }
    grid.count=count
    grid.instanceMatrix.needsUpdate=true
    if(grid.instanceColor)grid.instanceColor.needsUpdate=true
    grid.boundingSphere=null
  }
  load().catch(e=>{
    console.warn('地图资源加载失败',e)
    root.clear()
    root.position.set(0,0,0)
    root.scale.setScalar(1)
    grid=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),Math.max(1,board.ground.length))
    root.add(grid)
    updateGrid()
    tip('地图资源无法加载，已切换到简化地形')
  })
  return {
    render(visible,seen,dim,areas,dm){
      data.fill(dm?255:0)
      if(!dm)for(const k of seen){
        const [x,z]=k.split(',').map(Number)
        data[z*W+x]=!visible.has(k)?74:dim.has(k)?158:255
      }
      mask.needsUpdate=true
      updateGrid()
      if(!town){
        const next=JSON.stringify(areas||{})
        if(next!==stamp){
          for(let i=1;i<=14;i++)states[i]={...areas?.[i]}
          rev.n++;stamp=next
        }
      }
    },
    frame(t){
      const p=controls.target
      p.x=T.MathUtils.clamp(p.x,0,W-1);p.z=T.MathUtils.clamp(p.z,0,H-1)
      animate?.(t)
    },
    // Intersect only the host-supplied grid. Scenery never decides legality.
    pick(ray,levels,floor){
      const v=new T.Vector3()
      for(let d=0;d<camera.far;d+=.2){
        ray.at(d,v)
        if(v.y< -13)break
        const x=Math.round(v.x),z=Math.round(v.z),k=x+','+z
        if(!floor.has(k))continue
        const h=levels.get(k)
        if(Math.abs(v.y-h)<.14)return {point:{x,z}}
      }
    }
  }
}
