import * as T from 'three'

// A single local atlas. Inset the crops so mipmaps never sample a neighbour.
// Mirroring each axis keeps the boundary texels identical on successive tiles.
export function relicLayer(scene,board,hits,tip){
  const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(.5,.5,1,16)
  const jewel=new T.OctahedronGeometry(.5),stone=new T.DodecahedronGeometry(.5)
  const sphere=new T.SphereGeometry(.5,20,12),spire=new T.ConeGeometry(.5,1,12)
  // Continue top-face UVs across the grid. A texture spans 2 × 2 cells
  // and its reflected copy fills the next pair. Z increases southward.
  const paving=Array.from({length:16},(_,i)=>{
    const g=cube.clone(),uv=g.attributes.uv
    for(let v=8;v<12;v++)uv.setXY(v,(i%4+uv.getX(v))/2,(4-Math.floor(i/4)-1+uv.getY(v))/2)
    return g
  })
  const mats=Array.from({length:16},(_,i)=>new T.MeshStandardMaterial({
    color:board.colors['r'+i],roughness:[6,7,15].includes(i)?.55:.9,metalness:[6,7,15].includes(i)?.36:0}))
  mats.push(...[0xffbd60,0x64e4ff,0x81edb4,0x31503e,0x161e2b].map(color=>new T.MeshBasicMaterial({color})))
  const pickOnly=mats.push(new T.MeshBasicMaterial({visible:false}))-1
  const terrace=new T.CylinderGeometry(.5,.5,1,64)
  const terraceUV=terrace.attributes.uv
  for(let i=0;i<terraceUV.count;i++)terraceUV.setXY(i,terraceUV.getX(i)*4,terraceUV.getY(i)*4)
  const atlas=new Image()
  atlas.onload=()=>{
    const d=atlas.width/4
    for(let i=0;i<16;i++){
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=304
      canvas.getContext('2d').drawImage(atlas,i%4*d+4,Math.floor(i/4)*d+4,d-8,d-8,0,0,304,304)
      const tex=new T.CanvasTexture(canvas)
      tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping
      tex.anisotropy=4;tex.colorSpace=T.SRGBColorSpace
      mats[i].bumpMap=tex;mats[i].bumpScale=[6,7,15].includes(i)?.012:.048
      mats[i].map=tex;mats[i].color.set(0xffffff);mats[i].needsUpdate=true
    }
  }
  atlas.onerror=()=>tip('失落的圣物材质图集未能载入')
  atlas.src=new URL('./materials.png',import.meta.url)
  scene.background=new T.Color(0x172637)
  scene.fog=new T.FogExp2(0x172637,.009)
  const group=new T.Group(),temp=new T.Object3D(),batches=new Map()
  scene.add(group)
  let previous='',ox,oy,oz,shade
  function part(m,x,y,z,w,h,d,g=cube,ry=0,rz=0,point=null){
    const k=[g.id,m,!!point].join()
    if(!batches.has(k))batches.set(k,{g,m,parts:[],points:[]})
    const batch=batches.get(k)
    temp.position.set(ox+x,oy+y,oz+z);temp.scale.set(w,h,d)
    temp.rotation.set(0,ry,rz);temp.updateMatrix()
    batch.parts.push([temp.matrix.clone(),shade])
    if(point)batch.points.push(point)
  }
  function model({kind,material,angle=0,collision}){
    const post=(x,z,h=1)=>{part(7,x,h/2,z,.09,h,.09,round);part(6,x,h,z,.14,.12,.14,round)}
    const lamp=(x,z,h)=>{post(x,z,h);part(16,x,h+.16,z,.19,.32,.19,round);part(6,x,h+.39,z,.32,.2,.32,spire)}
    const horse=(m,y)=>{
      part(m,0,y,0,1.25,.66,.59,sphere)
      part(m,.48,y+.35,0,.39,.92,.4,round,0,-.38)
      part(m,.82,y+.76,0,.74,.32,.36,sphere,0,-.27)
      part(6,1,y+1.1,0,.11,.68,.11,spire,0,-.64)
      for(const x of [-.4,.4])for(const z of [-.16,.16])part(m,x,y-.42,z,.12,.85,.12,round)
    }
    switch(kind){
      case 'summit':
        part(0,0,-.2,0,12.85,.39,12.85,terrace)
        part(10,0,-.09,0,9.24,.18,9.24,terrace)
        part(15,0,-.04,0,4.56,.1,4.56,terrace)
        for(let i=0;i<72;i++){
          const a=i*Math.PI/36,x=Math.cos(a),z=Math.sin(a)
          for(const r of [2.28,4.64,6.26])part(6,x*r,.019,z*r,.065,.018,r*.092,cube,-a)
          if(z<0&&Math.abs(x)<.27)continue
          part(6,6.29*x,.43,z*6.29,.07,.09,.59,cube,-a)
          if(i%2===0)post(6.29*x,6.29*z,.42)
        }
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4
          part(6,Math.cos(a)*1.09,.022,Math.sin(a)*1.09,1.63,.019,.14,cube,-a)
        }
        break
      case 'shop':
        part(11,0,1,-1.32,1.96,2,1.7)
        part(5,0,1.98,-1.32,2.13,.21,1.93)
        for(const x of [-.73,.73])part(5,x,1,-.42,.16,2,.13)
        part(16,0,1.14,-.44,1.22,.85,.12)
        for(const x of [-.3,0,.3])part(7,x,1.14,-.34,.064,.9,.05)
        part(7,0,1.18,-.35,1.38,.07,.05)
        part(15,0,1.68,-.17,1.94,.15,.95)
        break
      case 'kiosk':
        for(const x of [-.72,.72])post(x,0,1.43)
        for(let i=-2;i<=2;i++)part(i%2?12:14,i*.34,1.44,0,.34,.08,1.03)
        part(5,0,.25,0,1.54,.5,.62)
        for(let i=0;i<6;i++)part(i%2?6:15,i*.22-.55,.56,0,.18,.2,.24,stone)
        break
      case 'terrace':{
        part(0,0,-.14,0,8.5,.28,8.5,terrace)
        part(6,0,-.34,0,8.68,.14,8.68,round)
        part(2,0,-1.88,0,8.38,3,8.38,round)
        for(let i=0;i<72;i++){
          const a=.32+i*.078,c=Math.cos(a),s=Math.sin(a),y=-.43*a
          part(1,5*c,y-.13,5*s,1.72,.23,.47,cube,-a)
          part(6,5.82*c,y+.41,5.82*s,.075,.08,.5,cube,-a)
          if(i%3===0)part(7,5.82*c,y+.15,5.82*s,.075,.58,.075,round)
          if(i%12===0)lamp(4*c,4*s,.55)
          part(6,3.75*c,.008,3.75*s,.056,.018,.35,cube,-a)
        }
        for(const z of [-1.43,1.43])for(let x=4;x<=8;x++){
          part(6,x,.36,z,1,.072,.08);post(x+.42,z,.37)
        }
        break
      }
      case 'skyline':{
        // Distant spires sit below the play plane. Two arcs of lit windows
        // keep the city legible when the table is viewed at grazing angles.
        for(let j=0;j<13;j++){
          const a=j*2.4,r=9+j%4*2,x=r*Math.cos(a),z=r*Math.sin(a)
          const y=-6-(j*7)%10,w=1.5+j%3
          part(2,x,y-10,z,w,20,w,round)
          part(15,x,y+1,z,w+.2,3,w+.2,spire)
          part(6,x,y+2.6,z,.08,1.2,.08,round)
          for(let f=0;f<3;f++){
            part(1,x,y-2*f,z,w+.25,.2,w+.25,round)
            for(let i=0;i<8;i++){
              const b=i*Math.PI/4
              part((i+j+f)%3?16:20,x+w*.5*Math.cos(b),y-2*f-.8,z+w*.5*Math.sin(b),.16,.62,.16)
            }
          }
        }
        break
      }
      case 'hull':
        part(5,0,-.68,0,8,1.3,6,sphere)
        for(const s of [-1,1]){
          part(6,0,-.21,2.5*s,7.25,.23,.15)
          part(15,0,-.56,2.44*s,6.9,.42,.28)
          for(let x=-3;x<=3;x++)part(17,x,-.51,2.6*s,.23,.23,.15,jewel)
        }
        break
      case 'fence':
        for(let i=-2;i<=2;i++){
          post(i*.2,0,.91)
          part(6,i*.2,1.055,0,.1,.28,.1,spire)
        }
        for(const y of [.24,.76])part(7,0,y,0,1,.08,.08)
        break
      case 'arches':
        for(const z of [-1.38,1.38])for(let i=0;i<21;i++){
          const a=(i+.5)*Math.PI/21
          part(1,3.4*Math.cos(a),-4.8+4*Math.sin(a),z,1.15,.63,.37,cube,0,a)
        }
        break
      case 'clock':
        part(1,0,.72,0,.65,1.44,.74)
        part(6,0,1.62,0,1.35,1.35,.25,sphere)
        part(14,0,1.62,.11,1.14,1.14,.15,sphere)
        for(let i=0;i<12;i++)part(5,.45*Math.sin(i*.524),1.62+.45*Math.cos(i*.524),.2,.055,.12,.04,cube,0,-i*.524)
        part(7,.15,1.7,.22,.4,.045,.035,cube,0,.49)
        part(7,0,1.41,.22,.045,.47,.035)
        break
      case 'undercarriage':
        part(7,-.5,-2.28,0,8.1,.46,5.2)
        for(const z of [-2.56,2.56]){
          part(6,-.5,-1.95,z,8,.22,.15)
          part(17,-.5,-2.29,z,8,.09,.17)
          for(const x of [-3,2])part(7,x,-2.61,z,1.12,1.12,.23,sphere)
        }
        break
      case 'debris':
        for(let i=0;i<5;i++)part(i%2?1:9,.34*Math.cos(i*4),.064,.37*Math.sin(i*4),.16+i*.046,.14,.28,stone,i)
        break
      case 'wall':case 'door':
        if(!collision.move)break
        if(material===15&&ox%3!==0){
          part(15,0,.24,0,1,.48,.33)
          part(6,0,1,0,1,.13,.35)
          part(7,-.46,.71,0,.09,.56,.29)
          part(13,0,.74,0,.8,.46,.075)
          break
        }
        part(kind==='door'?5:material??1,0,.5,0,.99,1,.99)
        part(2,0,1,0,1,.12,1)
        part(kind==='door'?6:7,0,1.08,0,.91,.04,.91)
        if((ox+oz)%5===0)lamp(0,0,1.22)
        break
      case 'tower':{
        const r=ox<30?6:4
        part(2,2,-10,0,r*2,19,r*2,round)
        for(let i=1;i<6;i++){
          part(1,2,-3*i,0,2*r+.4,.4,2*r+.4,round)
          for(let j=0;j<16;j++)part(16,2+r*Math.cos(j*Math.PI/8),-3*i+1, r*Math.sin(j*Math.PI/8),.23,.65,.23)
        }
        break
      }
      case 'airship':
        part(14,0,2,0,7,2.3,2.35,sphere)
        for(const x of [-2,-1,0,1,2]){
          const r=1.18*Math.sqrt(1-x*x/12.25)
          for(let i=0;i<24;i++){
            const a=i*Math.PI/12
            part(6,x,2+r*Math.cos(a),r*Math.sin(a),.09,.1,.34,cube,0,0)
          }
        }
        part(5,0,.43,0,4,.72,1,sphere)
        for(let i=0;i<40;i++)part(16,0,2+1.8*Math.cos(i*.157),1.8*Math.sin(i*.157),.09,.33,.33,sphere)
        break
      case 'coach':part(5,0,.27,1.55,4.9,.81,1.98,sphere)
        part(13,0,.63,1.55,3.4,.14,1.47)
        for(const side of [-1,1]){
          part(6,0,.64,1.55+side*.76,3.8,.18,.1)
          part(12,side*1.26,.8,1.55,.48,.28,1.3)
        }
        part(6,2.1,.93,1.55,.34,1.22,.37,round,0,-.34)
        part(6,2.59,1.52,1.55,.93,.43,.43,stone,0,-.18)
        for(const z of [1.4,1.7]){
          part(6,2.26,1.86,z,.16,.83,.16,spire,0,.73)
          part(17,2.67,1.62,z,.086,.086,.086,sphere)
        }break
      case 'prow':horse(6,.78);break
      case 'unicorn':part(2,0,.16,0,1.75,.32,1.75,round);horse(10,1.1);break
      case 'pillar':case 'ruin':{
        const h=kind==='pillar'?2.1:.6+Math.abs(ox*oz%7)*.18
        part(1,0,h/2,0,.55,h,.55,round)
        for(const y of [.14,h])part(6,0,y,0,.77,.18,.77,round)
        if(kind==='ruin')part(9,.33,.21,.28,.68,.49,.57,stone)
        break
      }
      case 'lamp':lamp(0,0,1.36);break
      case 'rail':post(-.45,0,.53);part(6,0,.56,0,1,.07,.08);part(7,0,.2,0,1,.18,.08);break
      case 'hedge':part(1,0,.2,0,.74,.4,1);part(19,0,.64,0,1,1.15,1.25,stone);break
      case 'table':case 'bar':case 'chair':
        for(const x of [-.31,.31])for(const z of [-.24,.24])part(5,x,.22,z,.08,.44,.08)
        part(4,0,.45,0,.98,.1,.73,kind==='table'?round:cube)
        if(kind==='chair')part(5,0,.63,-.32,.87,.48,.08)
        else {part(14,-.14,.515,0,.34,.022,.26,cube,.32);part(15,.22,.62,.1,.14,.26,.14,round)}
        break
      case 'couch':case 'bed':
        part(5,0,.15,0,.97,.28,.94);part(kind==='bed'?14:12,0,.34,0,.95,.18,.93)
        part(kind==='bed'?13:12,0,.5,-.34,.96,.33,.26);break
      case 'shelf':
        part(5,0,.61,-.31,.98,1.22,.1)
        for(let i=0;i<3;i++){
          part(4,0,.4*i+.12,0,1,.08,.57)
          for(let j=0;j<5;j++)part([12,13,6,5,14][j],j*.17-.34,.4*i+.29,0,.15,.28,.35)
        }break
      case 'cask':case 'vent':
        part(kind==='vent'?7:4,0,.36,0,.69,.72,.69,round)
        for(const y of [.12,.64])part(6,0,y,0,.73,.07,.73,round)
        break
      case 'crate':case 'chest':
        part(5,0,.32,0,.91,.64,.72)
        for(const x of [-.33,.33])part(6,x,.33,0,.08,.7,.76)
        part(6,0,.42,.37,.14,.17,.05);break
      case 'bell':post(0,0,1.35);part(6,0,1.18,0,.68,.62,.68,spire);part(6,0,.85,0,.74,.09,.74,round);break
      case 'fire':case 'crystal':case 'panel':
        part(7,0,.27,0,.66,.54,.66,round);part(6,0,.56,0,.78,.12,.78,round)
        for(let i=-1;i<2;i++)part(kind==='fire'?16:17,i*.17,.85,0,.28,.8-Math.abs(i)*.29,.28,jewel,0,-i*.3)
        break
      case 'lift':case 'disc':
        part(kind==='disc'?18:6,0,.04,0,kind==='disc'?.88:2,.07,kind==='disc'?.88:2,round)
        if(kind==='lift')for(const x of [-.88,.88]){post(x,-.74,2);post(x,.74,2)}
        break
      case 'shed':
        for(const x of [-1.46,1.46]){rowPosts(x);part(4,x,.4,1,.09,.82,3)}
        part(4,0,.58,-.42,3,1.16,.1);part(5,0,1.56,-.42,3,.16,.2)
        break
      case 'wreck':part(7,0,.14,0,.65,.28,.89,stone);part(6,.35,.1,.36,.25,.23,.27,stone);break
      case 'spiral':
        post(0,0,1.55)
        for(let i=0;i<16;i++)part(1,.49*Math.cos(i*.33),.08*i,.49*Math.sin(i*.33),.86,.12,.26,cube,-i*.33)
        break
      case 'step':for(let i=-1;i<2;i++)part(1,-Math.sin(angle)*i*.32,.07*(i+2),Math.cos(angle)*i*.32,1.5,.12,.32,cube,angle);break
      case 'stall':part(1,-.47,.65,0,.08,1.3,1);part(10,0,.23,0,.6,.46,.69,round);part(2,0,.47,0,.32,.02,.4,round);break
      case 'graffiti':for(let i=0;i<7;i++)part(12,i*.27-.8,.025,0,.1,.03,.7,cube,i%2?.47:-.47);break
      case 'track':
        for(const z of [-.36,.36])part(17,0,.08,z,1,.06,.08)
        if(ox%4===1)part(17,0,.29,0,.61,.54,.61,jewel)
        break
      case 'car':
        for(const z of [.4,2.8]){
          part(6,0,1.36,z,7.86,.13,.16)
          part(17,0,1.37,z,.42,.23,.2,jewel)
        }
        part(15,0,.53,1.6,7.8,1.45,2.5);part(15,0,1.29,1.6,7.9,.19,2.6)
        for(let i=-3;i<=3;i++){
          part(16,i,.77,.33,.63,.51,.07);part(6,i,1.42,1.6,.08,.09,2.56)
        }
        for(const x of [-3,3])part(7,x,-.22,1.6,1.1,.71,2.3)
    }
    function rowPosts(x){for(const z of [-.42,2.42])post(x,z,1.56)}
  }
  const lighting={sources:[],zones:[],revision:0}
  return {lighting,render(visible,seen,dim){
    const gates=board.props.filter(p=>p.gate).map(p=>+p.collision.move).join('')
    const key=[board.ground.length,gates,...visible,'dim',...dim].join('|')
    if(previous===key)return
    previous=key
    for(const mesh of [...group.children]){
      if(mesh.userData.points)hits.splice(hits.indexOf(mesh),1)
      group.remove(mesh);mesh.dispose()
    }
    batches.clear()
    lighting.revision++;lighting.dirty=true
    lighting.sources=[];lighting.zones=[]
    const zones=new Map()
    const levels=new Map()
    function at(p){
      const k=p.x+','+p.z
      ox=p.x;oz=p.z;oy=levels.get(k)??0
      shade=visible.has(k)?dim.has(k)?.52:1:.22
    }
    for(const t of board.ground){
      if(t.air)continue
      if(t.walkable){
        const k=[t.zone,Math.floor(t.x/7),Math.floor(t.z/7)].join()
        if(!zones.has(k))zones.set(k,t)
      }
      levels.set(t.x+','+t.z,t.height)
      at(t)
      const m=Number(t.id.slice(1))
      part(t.roundTop||t.disk?pickOnly:m,0,-.065,0,1,.13,1,paving[ox%4+4*(oz%4)],0,0,{x:ox,z:oz,wall:!t.walkable})
      if(t.zone!==7&&!t.roundTop)part(m===8?9:2,0,-1.22,0,.99,2.17,.99)
    }
    lighting.zones=[...zones.values()]
    for(const p of board.props){
      at(p);model(p)
      if(shade<.5)continue
      const source=(x,y,z,color,power,range,weight=1,fire=false)=>lighting.sources.push({x:ox+x,y:oy+y,z:oz+z,color,power,range,weight,fire})
      switch(p.kind){
        case 'terrace':
          for(let i=0;i<6;i++){const a=.32+i*.936;source(3.85*Math.cos(a),.82,3.85*Math.sin(a),0xffa352,5,5)}
          break
        case 'wall':if((ox+oz)%5===0)source(0,1.68,0,0xffab67,6,5);break
        case 'lamp':source(0,1.53,0,0xffab54,9,7);break
        case 'fire':source(0,1.07,0,0xff7223,15,8,3,true);break
        case 'panel':case 'crystal':source(0,1.15,0,0x52dfff,10,7,2);break
        case 'lift':source(0,1.9,0,0x79bdff,9,7);break
        case 'car':source(0,1.5,-.72,0x57ceff,16,8,2);break
        case 'disc':source(0,.39,0,0x6affe3,3,4);break
        case 'shop':source(0,1.3,.2,0xffae65,6,5);break
        case 'coach':source(2.55,1.65,1.52,0x77deff,9,6,2);break
      }
    }
    for(const {g,m,parts,points} of batches.values()){
      const mesh=new T.InstancedMesh(g,mats[m],parts.length)
      mesh.userData.surface=m
      mesh.castShadow=m<16&&!points.length
      mesh.receiveShadow=m<16
      parts.forEach(([matrix,v],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(v,v,v))})
      if(points.length){mesh.userData.points=points;hits.push(mesh)}
      group.add(mesh)
    }
  }}
}
