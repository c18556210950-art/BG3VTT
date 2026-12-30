import * as T from 'three'

// Four inset UV islands keep the atlas borders out of the costume.
export function jester(root){
  const map=new T.TextureLoader().load('./textures/jester.png')
  map.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshStandardMaterial({map,flatShading:true})
  const node=(parent,x,y,z)=>{
    const g=new T.Group()
    parent.add(g);g.position.set(x,y,z);return g
  }
  function shape(parent,tile,x,y,z,w,h,d,angle=0,cone=false){
    const g=cone?new T.ConeGeometry(.5,1,8):new T.SphereGeometry(.5,10,7)
    const uv=g.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,.03+.5*(tile%2)+.44*uv.getX(i),.03+(tile<2?.5:0)+.44*uv.getY(i))
    const mesh=new T.Mesh(g,mat)
    parent.add(mesh);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.rotation.z=angle
    return mesh
  }
  const torso=node(root,0,.38,0),head=node(torso,0,.47,.045),limbs=[]
  shape(torso,1,0,.15,0,.39,.5,.32)
  shape(torso,2,0,.05,0,.41,.095,.345)
  shape(torso,3,0,.05,.17,.1,.1,.04)
  shape(torso,3,0,.32,0,.51,.1,.4)
  shape(head,0,0,.04,0,.51,.4,.41)
  shape(head,2,0,-.035,.174,.28,.088,.04)
  shape(head,0,0,.023,.22,.106,.135,.15)
  shape(head,1,0,.19,-.015,.56,.23,.46)
  for(const s of [-1,1]){
    shape(head,0,s*.279,.075,0,.15,.29,.09,-s*1.05,true)
    shape(head,3,s*.112,.069,.184,.115,.061,.04,s*.32)
    shape(head,2,s*.11,.071,.2,.032,.049,.018)
    shape(head,2,s*.113,.117,.17,.17,.037,.042,s*.31)
    shape(head,3,s*.084,-.026,.2,.042,.082,.04,-s*.18,true)
    shape(head,1,s*.18,.294,0,.21,.36,.2,-s*.99,true)
    shape(head,1,s*.345,.317,0,.133,.19,.13,-s*2.64,true)
    shape(head,3,s*.39,.22,0,.086,.086,.086)
    const arm=node(torso,s*.195,.257,0),leg=node(root,s*.093,.365,0)
    arm.rotation.z=s*.74
    shape(arm,1,0,-.107,0,.156,.29,.16)
    shape(arm,3,0,-.227,0,.142,.063,.14)
    shape(arm,0,0,-.3,.02,.122,.14,.13)
    shape(leg,1,0,-.12,0,.15,.31,.16)
    shape(leg,2,0,-.26,.04,.16,.207,.245)
    if(s===1){
      shape(arm,2,0,-.26,.15,.045,.045,.67)
      shape(arm,3,0,-.26,.5,.14,.14,.14)
    }
    limbs.push({s,arm,leg})
  }
  return (time,mode)=>{
    const walk=mode==='walk'?Math.sin(11*time):0
    root.rotation.x=mode==='dead'?-1.5:0
    torso.position.y=.38+.02*Math.sin(4*time)+.04*Math.abs(walk)
    head.rotation.z=.12*Math.sin(3*time)
    for(const {arm,leg,s} of limbs){
      arm.rotation.x=mode==='cast'?-2.25:-.45+s*walk*.6
      leg.rotation.x=-s*walk*.7
    }
  }
}
