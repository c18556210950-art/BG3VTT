import * as T from 'three'
import {details} from './details.js'

const rockSheet=new URL('./stone.png',import.meta.url).href
const metalSheet=new URL('./metal.png',import.meta.url).href
const masonrySheet=new URL('./masonry.png',import.meta.url).href
const openingSheet=new URL('./openings.png',import.meta.url).href
import {embers} from './embers.js'
const {sin,cos,PI,abs}=Math,TAU=2*PI,V=(...p)=>new T.Vector3(...p)
let seed=71513
function rng(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
import {cleft,shore,bridges,cols,houses,rocks,bed} from './plan.js'
export {cleft,floorAt} from './plan.js'
async function atlas(url){
 const im=new Image();im.src=url
 try{await im.decode()}catch{throw Error('贴图无法读取 · '+url.slice(0,46))}
 const el=document.querySelector('#boot #loading')
 if(el&&document.getElementById('boot')){el.dataset.n=String(1+Number(el.dataset.n||0));el.textContent='正在加载贴图 · '+el.dataset.n+'/4'}
 return Array.from({length:9},(_,i)=>{
  const c=document.createElement('canvas'),w=im.width/3,h=im.height/3
  c.width=Math.floor(w)-8;c.height=Math.floor(h)-8
  c.getContext('2d').drawImage(im,w*(i%3)+4,h*Math.floor(i/3)+4,w-8,h-8,0,0,c.width,c.height)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t
 })
}
export async function city(scene,renderer){
 seed=71513
 const [original,wrought,masonry,openings]=await Promise.all([rockSheet,metalSheet,masonrySheet,openingSheet].map(atlas))
 const maps=original.concat(wrought)
 if(document.querySelector('#boot #loading'))document.querySelector('#boot #loading').textContent='正在装配桥梁与城区…'
 const materials=maps.map((map,i)=>{
  const hot=[10,11,14].includes(i),tile=[0,1,2,3,4,5,6,7,8,16].includes(i)
  const m=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:i===0?.32:.095,metalness:i>=8?.24:.04,roughness:i>=8?.53:.81,side:T.DoubleSide,
   emissiveMap:hot?map:null,emissive:hot?0xffb062:0,emissiveIntensity:i===10?4:2.1})
  if(tile)m.onBeforeCompile=s=>{
   s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
    #include <uv_vertex>
    #ifdef USE_INSTANCING
     vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
     vec3 n=abs(normal);
     vec2 d=n.y>.8?dims.xz:vec2(n.z>n.x?dims.x:dims.z,dims.y);
     vMapUv*=max(vec2(1.),d/${i===0?'17.0':i===5?'4.0':'6.0'});
     vBumpMapUv=vMapUv;
    #endif`)
  }
  m.customProgramCacheKey=()=>tile?'tiles'+(i===0?0:i===5?5:1):'ornament'
  return m
 })
 const basic=(r,g,b)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b),side:T.DoubleSide})
 const steel=18,gold=19,hot=20,amber=21,blue=22,voidMat=23
 materials.push(...[0x304054,0xc08b49].map(color=>new T.MeshStandardMaterial({color,roughness:.42,metalness:.42})),basic(5,.56,.04),basic(4,1.79,.31),basic(.18,1.8,2.5),basic(.004,.006,.01))
 const wallID=materials.length,openingID=wallID+9
 for(const [i,map] of masonry.entries()){
  const m=materials[i>=6?3:1].clone()
  m.map=m.bumpMap=map;m.bumpScale=.16;m.metalness=[5,8].includes(i)?.25:.05
  m.customProgramCacheKey=()=>'district-wall'
  m.onBeforeCompile=s=>{
   s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
    #include <uv_vertex>
    #ifdef USE_INSTANCING
     vec3 d=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
     vec3 an=abs(normal);
     vec2 extent=an.y>.8?d.xz:vec2(an.z>an.x?d.x:d.z,d.y);
     vec2 seed=instanceMatrix[3].xz;
     vec2 drift=fract(seed*vec2(.327,.921)+seed.yx*.067);
     vMapUv=vMapUv*max(extent/(7.8+drift.x*4.5),vec2(.8))+drift;
     vBumpMapUv=vMapUv;
    #endif`)
  }
  materials.push(m)
 }
 for(const [i,map] of openings.entries()){
  const intensity=[0,.05,.5,1.54,.61,.96,2.6,.09,0][i]
  materials.push(new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.08,metalness:.16,roughness:.63,
   emissiveMap:map,emissive:i===4?0x65ddff:0xffaa64,emissiveIntensity:intensity}))
 }
 const geo={box:new T.BoxGeometry(),oct:new T.CylinderGeometry(.5,.5,1,8),drum:new T.CylinderGeometry(.5,.5,1,16),roof:new T.CylinderGeometry(.29,.56,1,4,1,false,PI/4).scale(1.414,1,1.414),cone:new T.ConeGeometry(.5,1,9),gem:new T.OctahedronGeometry(.5),ball:new T.IcosahedronGeometry(.5,1),ring:new T.TorusGeometry(.45,.05,6,24)}
 const batches=new Map(),tmp=new T.Object3D(),tint=new T.Color()
 function item(kind,m,x,y,z,w,h,d,a=0,tilt=0,rx=0,shade=1,quat){
  const key=kind+'-'+m
  if(!batches.has(key))batches.set(key,{g:geo[kind],m,rows:[]})
  tmp.position.set(x,y,z);tmp.scale.set(w,h,d)
  if(quat)tmp.quaternion.copy(quat);else tmp.rotation.set(rx,a,tilt,'YXZ')
  tmp.updateMatrix()
  batches.get(key).rows.push([tmp.matrix.clone(),shade])
 }
 const box=(...a)=>item('box',...a),drum=(m,x,y,z,w,h)=>item('drum',m,x,y,z,w,h,w)
 function rod(m,p,q,r=.13,type='oct'){
  const a=V(...p),b=V(...q),axis=b.clone().sub(a),mid=a.lerp(b,.5)
  item(type,m,mid.x,mid.y,mid.z,r,axis.length,r,0,0,0,1,new T.Quaternion().setFromUnitVectors(V(0,1,0),axis.normalize()))
 }
 const smoke=[],flames=[],lightSites=[]
 function fire(x,y,z,s=1){
  drum(steel,x,y-.18*s,z,1.5*s,.42*s);drum(gold,x,y,z,1.59*s,.11*s)
  for(let i=0;i<5;i++)item('gem',i?hot:amber,x+(rng()-.5)*s,y+.34*s,z+(rng()-.5)*s,.45*s,(.74+rng()*1.34)*s,.4*s,0,rng()-.5)
  flames.push([x,y+.55*s,z,s]);lightSites.push(V(x,y+.9*s,z))
 }
 function pillar(x,y,z,h,r,m=0,hanging=false){
  const N=11,K=7,pos=[],uv=[],idx=[],rot=rng()*TAU,noise=Array.from({length:N},()=>.72+.47*rng())
  for(let j=0;j<=K;j++)for(let i=0;i<=N;i++){
   const t=j/K,a=TAU*i/N+rot+.13*sin(j),w=r*noise[i%N]*(1.1-t*.94+.09*sin(a*5+j))
   pos.push(x+cos(a)*w+r*t*t*.22,y+(hanging?-1:1)*h*t,z+sin(a)*w)
   uv.push(i/N*Math.ceil(r/4),t*h/14)
   const k=j*(N+1)+i;if(i&&j)idx.push(k-N-2,k-1,k,k-N-2,k,k-N-1)
  }
  solid(pos,uv,idx,m)
 }
 const terrain=new Map()
 function solid(p,u,idx,m){
  if(!terrain.has(m))terrain.set(m,{p:[],u:[],idx:[]})
  const a=terrain.get(m),base=a.p.length/3
  for(const v of p)a.p.push(v)
  for(const v of u)a.u.push(v)
  for(const v of idx)a.idx.push(base+v)
 }
 function strip(samples,fn,m,scale=10){
  const p=[],uv=[],idx=[]
  for(let i=0;i<=samples;i++){
   const [a,b]=fn(i/samples)
   p.push(...a,...b);uv.push(a[0]/scale,(a[1]+a[2])/scale,b[0]/scale,(b[1]+b[2])/scale)
   const k=i*2;if(i)idx.push(k-2,k-1,k,k,k-1,k+1)
  }
  solid(p,uv,idx,m)
 }
 const across=t=>110+580*t
 for(const side of [-1,1]){
  strip(290,t=>{const x=across(t),z=cleft(x)+side*24;return [[x,0,z],[x,0,side<0?shore(x):607]]},7)
  const face=(x,j)=>{
   const z=cleft(x)+side*24,d=bed(x,z)-1,t=j/18
   const strata=Math.sin(2.7*j+.17*x)*.72+Math.sin(x*.7+.14*j)*.86+Math.sin(x*.18+j*.08)*1.8
   const lip=j===5||j===12?2.65:0
   return [x,d*t+.45*Math.sin(j+x)*Math.sin(Math.PI*t),z-side*Math.min(1,-d/16)*Math.min(1,j/2)*(1.43+strata+lip+t)]
  }
  for(let j=0;j<18;j++)strip(580,t=>[face(across(t),j),face(across(t),j+1)],j===5||j===12?6:0,7)
  for(let x=142;x<663;x+=4.5){
   let z=cleft(x)+side*24
   if(x<169||x>598)continue;box(1,x,-1.1,z,4.65,2.35,1.2,-.207)
   if(!bridges.some(b=>abs(x-b)<6))box(8,x,1,z,4.6,2,.83,-.207)
   const h=-bed(x,z);if(h>8)item('ball',0,x,-h*.64,z-side*2,4+rng()*5,h*.95,5+rng()*5,0,rng()*.24)
  }
 }
 strip(290,t=>{const x=across(t);return [[x,0,shore(x)],[x,-9,shore(x)]]},1)
 for(let j=-24;j<24;j+=2)strip(290,t=>{
  const x=across(t),z=cleft(x)+j
  return [[x,bed(x,z),z],[x,bed(x,z+2),z+2]]
 },j>=-6&&j<6?2:0,7)
 for(let i=0;i<540;i++){
  const x=170+rng()*426,z=cleft(x)+(rng()<.5?-1:1)*(8+12*rng())
  item('ball',0,x,bed(x,z),z,1+4*rng(),.6+4*rng(),1+rng()*3,rng()*6)
 }
 // Cavern vault, fluted pillars, sloping ledges and hanging mineral teeth
 box(0,400,160,310,1000,17,930)
 for(let i=0;i<126;i++){
  const a=i*TAU/126,x=400+293*cos(a),z=305+287*sin(a)
  if(abs(z-cleft(x))<33)continue
  item('ball',0,x,61,z,56+42*rng(),256,60+41*rng(),a,.13*sin(i))
  pillar(x,0,z,87+rng()*73,33,6)
 }
 for(let i=0;i<360;i++){
  const x=115+rng()*565,z=43+rng()*547
  pillar(x,159,z,14+rng()**2*57,2+rng()*12,i%4?0:6,true)
 }
 function column(x,z,r){
  pillar(x,-7,z,168,r*1.52);pillar(x,166,z,155,r*1.44,0,true)
  for(let j=0;j<10;j++){const a=j*TAU/10;pillar(x+r*cos(a),-.3,z+r*sin(a),12+rng()*47,r*.43,6)}
 }
 cols.forEach(p=>column(...p))
 // Masonry arch blocks are extruded from their individual wedge profiles.
 function arch(x,z,depth,base,r,rise){
  for(let i=0;i<24;i++){
   const a=i*PI/24+.002,b=(i+1)*PI/24-.002
   const p=[],u=[],f=[]
   for(const dx of [-depth/2,depth/2])for(const [t,j] of [[a,0],[b,0],[b,1],[a,1]]){
    p.push(x+dx,base+(rise+j*1.44)*sin(t),z+(r+j*1.46)*cos(t));u.push(t*4,j)
   }
   for(let k=0;k<4;k++){const l=(k+1)%4;f.push(k,l,l+4,k,l+4,k+4)}
   f.push(0,1,2,0,2,3,4,6,5,4,7,6);solid(p,u,f,i%3?1:8)
   const top=p[1+6]
   if(top<-.6)box(1,x,(top-.6)/2,z+(r+.7)*cos((a+b)/2),depth-.5,-top-.6,2.9)
  }
 }
 for(const x of bridges){
  const z=cleft(x)
  box(2,x,-.39,z,7.6,.86,54);arch(x,z,7.4,-16.4,22,14)
  for(const sign of [-1,1]){
   box(1,x,-25,z+sign*21,7.35,21,5.5)
   box(8,x,-16.4,z+sign*21,8.55,1.68,6.31)
  }
  for(const s of [-1,1]){
   box(1,x+3.6*s,.62,z,.63,1.2,52)
   box(19,x+3.6*s,1.25,z,.76,.12,52)
   for(let j=-3;j<=3;j++){
    box(8,x+3.6*s,1,z+j*7.9,1,2,1)
    if(j%2===0)fire(x+3.6*s,2,z+j*7.9,.7)
   }
  }
 }
 for(const x of [162,602]){
  const z=cleft(x)
  for(const s of [-1,1])box(8,x,-6,z+16*s,5,29,17)
  for(let k=-5;k<=5;k++)box(steel,x,1.7,z+k*1.4,.63,2.6,.62)
  for(let j=0;j<4;j++)box(12,x,3+j*1.9,z,6,1.9,48)
 }
 for(let i=0;i<90;i++){
  const x=177+415*rng(),z=cleft(x)+(i%2?1:-1)*(16+4*rng())
  const baseY=bed(x,z);box(i%2?8:5,x,baseY+2,z,3+rng()*2,4+rng()*2,4)
  if(i%3===0){box(11,x,baseY+3,z+(i%2?-2.05:2.05),2,1,.12);smoke.push([x,baseY+4,z,1.3])}
 }

 function chimney(x,y,z,h,r){
  item('oct',4,x,y+h*.5,z,2*r,h,2*r)
  for(const t of [.08,.64,.89,1])item('oct',8,x,y+h*t,z,r*2.34,r*.39,r*2.34)
  drum(hot,x,y+h+.21*r,z,1.7*r,.07)
  smoke.push([x,y+h,z,r])
 }
 // Use an independent seed for masonry so decoration never shifts the surveyed streets.
 function house(x,z,w,h,d,m=1,forge=false,base=0){
  let key=Math.floor(x*17671+z*5339)
  const roll=()=>((key=Math.imul(key,1664525)+1013904223>>>0)/4294967296)
  const pick=a=>a[Math.floor(roll()*a.length)]
  const dock=z<224,y=base+h
  const skin=wallID+pick(forge?[2,5,0]:dock?[1,4,2,3]:[0,3,2,4,5])
  const roof=wallID+pick(forge?[8,6]:[6,7,8])
  const style=pick([1,8,16,17,18])
  const win=openingID+pick(forge?[5,6,7]:dock?[3,5,5]:[3,4,5,7])
  const wallTone=.68+roll()*.32
  box(skin,x,base+h*.5,z,w,h,d,0,0,0,wallTone)
  box(style,x,base+.6,z,w+.56,1.23,d+.55)
  for(const s of [-1,1]){
   const front=z+s*d/2
   for(const sign of [-1,1]){
    box(style,x+sign*(w/2-.3),base+h/2,front,1.17,h,1.18)
    box(steel,x+sign*(w/2-.3),y-.3,front,1.6,.8,1.62)
   }
   const tw=Math.min(4,w*.4),door=x+(forge?0:(roll()-.5)*(w-tw-3)*.84)
   box(openingID+(forge?6:pick([0,1,2])),door,base+2.32,front+s*.13,tw,4.64,.32)
   box(style,door,base+4.81,front+s*.2,tw+1,.44,.85)
   if(!forge&&roll()<.48){
    box(roll()<.5?15:roof,door,base+4.54,front+s*.92,tw+.85,.17,1.93,0,0,s*.19)
    for(const dx of [-1,1])rod(5,[door+dx*tw*.48,base+.1,front+s*1.61],[door+dx*tw*.48,base+4.4,front+s*1.61],.14)
   }
   const count=Math.floor(w/(3.25+roll()*1.43)),sill=1.7+roll()*.7
   for(let j=0;j<count;j++){
    const off=((j+.5)/count-.5)*(w-1.21)
    if(h>8&&roll()>.13){
     const ww=1.55+roll()*.88
     box(roll()<.16?openingID+8:win,x+off,y-sill,front+s*.17,ww,2.19,.24)
     box(style,x+off,y-sill-1.16,front+s*.21,ww+.3,.21,.52)
    }
    if(abs(x+off-door)>tw*.5+1.15)box(openingID+pick([5,7,8]),x+off,base+2.45,front+s*.17,1.62,1.64,.26)
   }
   const n=Math.floor(d/4)
   for(let j=0;j<n;j++){
    const off=(j-(n-1)*.5)*3.68
    if(roll()>.12)box(win,x+s*(w/2+.09),y-2.34,z+off,.25,2.6,1.92)
   }
  }
  box(style,x,y,z,w+.91,.8,d+.89)
  const rise=1.42+roll()*3.3
  item('roof',roof,x,y+.31+rise*.5,z,w+1.6,rise,d+1.65)
  box(steel,x,y+.34+rise,z,w*.61,.32,d*.62)
  if(roll()<.45)box(openingID+7,x+w*.13,y+rise+.98,z+d*.09,2.2,1.57,2.38)
  if(forge||roll()<.29)chimney(x+w*(roll()-.5)*.52,y+1,z+(roll()-.5)*d*.4,5+roll()*9,1.12)
  if(forge)fire(x-w*.28,base+.66,z-d*.5-1.19,.83)
 }
 function tower(x,z,r,h){
  item('oct',wallID+(x%2?0:3),x,h/2,z,2*r,h,2*r)
  for(const t of [1,h*.53,h-2,h])item('oct',8,x,t,z,2.18*r,1.46,2.18*r)
  for(let k=0;k<8;k++){
   const a=(k+.5)*TAU/8,c=cos(a),s=sin(a)
   box(1,x+r*sin(a-PI/8),h/2,z+r*cos(a-PI/8),1.61,h+1.8,1.67,a-PI/8)
   for(let j=5;j<h-2;j+=6)box(openingID+3+((k+x+j)%3),x+r*.93*s,j,z+r*.93*c,2.4,3,.37,a)
   box(8,x+r*.99*s,h+1.66,z+r*.99*c,r*.51,2.34,1.44,a)
   box(19,x+r*.99*s,h+2.83,z+r*.99*c,r*.54,.21,1.54,a)
  }
  fire(x,h+.84,z,r*.69)
 }
 // Cut-stone royal facade between two natural pillars.
 const pal=533
 for(const s of [-1,1]){
  column(pal+s*33,451,10)
  tower(pal+23*s,433,7,30)
  tower(pal+15*s,456,6,38)
  for(let j=0;j<4;j++){
   const x=pal+s*(7.9+j*3.25)
   box(8,x,11.5,432,2.68,23,5.4)
   box(19,x,21.5,432,2.99,.9,6)
   box(15,x,14,429.17,1.88,11,.21)
   item('cone',gold,x,25,432,2.68,5,2.7)
  }
  for(const d of [0,8]){
   const x=pal+s*10.35,z=417+d
   drum(1,x,1.62,z,4,3.38);drum(8,x,3.28,z,5,.83);fire(x,3.85,z,3)
  }
 }
 box(1,pal,12,446,50,24,25)
 box(17,pal,17,435,15,34,6)
 box(9,pal,7.72,431.5,11,15.5,1.2)
 box(13,pal,21,431,8,8,1)
 for(let j=0;j<5;j++){
  box(8,pal,34+j*1.6,435,17-2.8*j,1.7,7)
  box(gold,pal,34.73+j*1.6,435,17.22-2.8*j,.22,7.32)
 }
 for(let j=0;j<12;j++)box(2,pal,.09*j,418+j,14,.2*j+.18,1.11)
 for(const s of [-1,1])for(let j=0;j<5;j++){
  box(steel,pal+s*(6.5+.73*j),10.5,431-j*.23,.58,21+j,1.48)
  rod(gold,[pal+s*(6.5+j*.73),21+j*.5,430-j*.23],[pal,27+j,430-j*.23],.45,'box')
 }
 // Ancient furnaces, flues, flywheels, exposed ribbed pipes.
 const wheels=[]
 function forgeHall(x,z){
  house(x,z,23,14,17,4,true)
  for(const s of [-1,1]){
   chimney(x+s*7,14,z+3,19,2.25)
   for(let k=0;k<4;k++){
    const xx=x+s*(3.8+1.39*k)
    drum(16,xx,7,z-9.31,.82,13)
    for(let j=1;j<=3;j++)drum(19,xx,j*3.8,z-9.31,1.07,.39)
   }
   rod(16,[x+s*3,13,z-9.31],[x+s*10,13,z-9.31],1.52)
   fire(x+s*4,1,z-11,1.51)
   box(10,x+s*7,4,z-10,4,4,.85)
  }
  const g=new T.Group();g.position.set(x,9,z-10.3);scene.add(g);wheels.push(g)
  function part(geo,m,a=0,r=0){
   const o=new T.Mesh(geo,materials[m]);o.position.set(r*cos(a),r*sin(a),0);o.rotation.z=a;g.add(o)
  }
  part(new T.TorusGeometry(3.23,.38,8,36),19)
  part(new T.BoxGeometry(1.6,1.6,.93),13)
  for(let j=0;j<6;j++)part(new T.BoxGeometry(5.96,.21,.34),steel,j*PI/6)
  for(let j=0;j<18;j++)part(new T.BoxGeometry(.6,.43,.67),19,j*TAU/18,3.71)
 }
 forgeHall(408,250);forgeHall(363,447);forgeHall(302,258)
 for(const [x,z,r,h] of [[565,188,9,36],[580,176,7,29],[547,177,6,25],[567,204,7,21],[617,145,8,23],[190,246,6,31],[199,252,6,22]])tower(x,z,r,h)
 house(611,157,25,13,14,4,true)
 house(557,199,24,17,19,1,true)
 for(let i=0;i<4;i++)chimney(550+i*5,18,197,17+4*(i%2),1.72)
 // The dragon's furnace: hot pool, basalt ribs and an open throat in the rock.
 const cave=550
 for(let i=0;i<28;i++){
  const a=TAU*i/28
  if(cos(a)<-.54)continue
  pillar(cave+38*sin(a),-2,552+26*cos(a),48+50*rng(),11+rng()*8,6)
 }
 item('drum',hot,cave,.17,548,48,.3,31)
 for(let k=0;k<39;k++){
  const a=TAU*rng(),r=7+rng()*17
  item('ball',0,cave+r*sin(a),.42,548+.61*r*cos(a),2+rng()*6,1+rng()*2,3+rng()*5)
 }
 for(const s of [-1,1]){
  for(let k=0;k<5;k++){
   const z=531+k*6,x=cave+s*(22-1.3*k)
   rod(6,[x,0,z],[x-s*5,19,z],6.8,'oct')
   rod(6,[x-s*5,19,z],[cave,27,z],5,'oct')
   fire(x-s*3,2,z,2.44)
  }
 }
 for(let i=0;i<9;i++)fire(531+i*4.8,1,555,2+rng()*4)
 // Blade Bazaar. Stalls face a clear central aisle.
 for(let j=0;j<5;j++)for(const s of [-1,1]){
  const x=501+9*s,z=190+j*8.4
  box(5,x,.82,z,5,1.6,6)
  for(const dx of [-2.6,2.6])for(const dz of [-3,3])rod(5,[x+dx,0,z+dz],[x+dx,5,z+dz],.21)
  item('roof',j%2?15:16,x,5.4,z,6.88,1.74,7.81)
  for(let k=-2;k<=2;k++){
   const px=x-1.91*s,pz=z+k*1.05
   item('gem',edgeColor(k),px,2.83,pz,.22,2.38,.47,0,-s*.27)
   box(gold,px,2,pz,.21,.17,.82)
  }
  fire(x-s*3,.46,z-3,.48)
 }
 function edgeColor(i){return i%2?19:18}
 box(2,501,.065,207,10,.11,53)
 for(const x of [481,520])house(x,210,12,8,24,1)
 // Dock piers, timber cranes, open boats, lantern posts and rope bridge.
 for(const x of [345,374,402,443,468]){
  const span=x===402?37:28
  box(5,x,-.24,180-span/2,7,.58,span)
  for(let i=0;i<span;i+=6)for(const s of [-1,1]){
   const xx=x+s*3.5,z=179-i
   drum(5,xx,-2,z,.76,6.25);drum(8,xx,.78,z,1,.52)
   if(i%12===0)fire(xx,1.2,z,.54)
   else box(5,x+s*2,.87,z,1.7,1.7,1.76)
  }
  const z=184-span
  rod(5,[x,0,z],[x,11,z],1,'box');rod(5,[x-1,9,z],[x+8,12,z],.77,'box')
  rod(19,[x,3,z],[x+6,11,z],.42);rod(steel,[x+7.8,11.9,z],[x+7.8,2,z],.1)
  box(8,x+7.8,1.4,z,2,1.6,2)
  const bx=x-7
  item('roof',5,bx,-3.39,z,4.1,1.72,13,0,PI)
  for(const s of [-1,1])box(5,bx+s*1.92,-2.25,z,.26,.71,13)
  for(let i=-2;i<=2;i++)box(5,bx,-2.29,z+i*2.35,4,.24,.56)
 }
 item('oct',0,289,-4,138,22,18,20)
 house(289,138,13,8,12,5,false,5)
 for(let i=0;i<42;i++){
  const y=5*(1-i/41)-sin(PI*i/41)*2
  box(5,289,y,144+i,3.8,.23,.92)
  for(const s of [-1,1]){
   box(5,289+s*1.82,y+1.3,144+i,.14,.16,1.13)
   if(i%4===0)box(5,289+s*1.82,y+.75,144+i,.25,1.8,.25)
  }
 }
 // Larger neighbourhoods cluster around natural chimneys. Exclude landmark courtyards and camera corridors.
 for(const r of rocks)pillar(...r)
 for(const h of houses)house(...h)
 details({item,box,drum,rod,fire,cleft,bridges})
 for(const [m,{p,u,idx}] of terrain){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(idx);g.computeVertexNormals()
  const o=new T.Mesh(g,materials[m]);o.receiveShadow=true;scene.add(o)
 }
 for(const {g,m,rows} of batches.values()){
  const mesh=new T.InstancedMesh(g,materials[m],rows.length)
  rows.forEach(([mat,shade],i)=>{mesh.setMatrixAt(i,mat);mesh.setColorAt(i,tint.setScalar(shade))})
  mesh.castShadow=(m<18&&m!==0)||m>=wallID;mesh.receiveShadow=m<20||m>=wallID;scene.add(mesh)
 }

 const clock={value:0}
 const flat=new T.Mesh(new T.PlaneGeometry(661,226),new T.MeshStandardMaterial({color:0x14516b,roughness:.3,side:T.DoubleSide,transparent:true,opacity:.76,depthWrite:false}))
 flat.position.set(395,-4,79);flat.rotation.x=-PI/2;scene.add(flat)
 const torches=Array.from({length:4},()=>{const l=new T.PointLight(0xff702c,60,21,1.7);scene.add(l);return l})
 const lights=[...lightSites]
 for(const [x,y,z,r,power,color] of [[548,8,546,58,1200,0xff3c0a],[531,9,420,53,880,0xff601b],[408,7,236,42,690,0xff6218],[393,9,164,82,620,0x49c8ff],[499,9,206,40,380,0xffb657]]){
  const l=new T.PointLight(color,power,r,1.7);l.position.set(x,y,z);scene.add(l)
 }
 const particles=[]
 function cloud(sources,count,mode){
  const g=new T.BufferGeometry(),p=[],seeds=[]
  for(const [x,y,z,r] of sources)for(let j=0;j<count;j++){
   p.push(x,y,z);seeds.push(r,rng(),rng(),rng())
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('seed',new T.Float32BufferAttribute(seeds,4))
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:mode===0?T.NormalBlending:T.AdditiveBlending,
   uniforms:{clockSec:clock,mode:{value:mode},heightPx:{value:900}},
   vertexShader:`attribute vec4 seed;uniform float clockSec,heightPx,mode;varying float life;varying float alpha;
    void main(){
     float t=fract(seed.y+clockSec*(mode<.5?.069:.42)*(.75+.42*seed.z));
     life=t;vec3 p=position;float r=seed.x;
     float w=mode<.5?(2.5+t*10.)*r:.045*r;
     p+=vec3((seed.z-.5)*t*6.+t*t*3.,t*(mode<.5?22.:6.),(seed.w-.5)*t*6.)*r;
     if(mode>1.5){p=position;w=r*(3.+.37*sin(10.*clockSec+seed.w*7.));}
     vec4 v=modelViewMatrix*vec4(p,1.);
     alpha=(1.-smoothstep(60.,280.,-v.z))*smoothstep(0.,2.,-v.z);
     gl_PointSize=clamp(heightPx*w/max(.5,-v.z),1.,280.);
     gl_Position=projectionMatrix*v;
    }`,
   fragmentShader:`varying float life;varying float alpha;uniform float mode;
   void main(){
    float d=length(gl_PointCoord-.5)*2.;float fall=max(0.,1.-d*d);
    float a=alpha*fall*fall;
    if(mode<.5)gl_FragColor=vec4(.065,.055,.054,a*.19*sin(3.14159*life));
    else if(mode<1.5)gl_FragColor=vec4(3.,.72,.08,a*(1.-life));
    else gl_FragColor=vec4(1.,.22,.025,a*.42);
   }`})
  const cloud=new T.Points(g,m);cloud.frustumCulled=false;scene.add(cloud);particles.push(m)
 }
 cloud(smoke,14,0);cloud(flames,12,1);cloud(flames,1,2)
 const drift=embers(scene,[...flames,...smoke.filter(p=>p[1]>0)],clock)
 let last=-1
 const px=new T.Vector2()
 return (time,cam,quality)=>{
  clock.value=time
  renderer.getDrawingBufferSize(px);particles.forEach(m=>m.uniforms.heightPx.value=px.y)
  drift(px.y,quality)
  for(const w of wheels)w.rotation.z=time*.34
  if(Math.abs(time-last)>.24){
   last=time;lights.sort((a,b)=>a.distanceToSquared(cam.position)-b.distanceToSquared(cam.position))
   torches.forEach((l,i)=>l.position.copy(lights[i]))
  }
  torches.forEach((l,i)=>l.intensity=(58+8*sin(time*9+i)+6*cos(time*13.6+i))/10.56)
 }
}





