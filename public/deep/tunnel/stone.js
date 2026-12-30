import * as T from 'three'
import {sdf,places,ground,ceiling,nearest,route,rev,states,bridge} from './plan.js'
const {floor,abs,sin,cos,hypot,PI}=Math
export function seed(i){return ()=>((i=Math.imul(1664525,i)+1013904223>>>0)/4294967296)}
export function library(){
 const maps=new Map(),mats=new Map(),loader=new T.TextureLoader(),clock={value:0},cut={value:1},target={value:new T.Vector3()},layer={value:100}
 function tex(key){
 if(!maps.has(key)){
 const t=loader.load(route(key+'.webp'));t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4
 if(key[0]==='a')t.colorSpace=T.SRGBColorSpace
 maps.set(key,t)
 }
 return maps.get(key)
 }
 function material(i,glow=0,type=''){
 const key=[i,glow,type].join()
 if(mats.has(key))return mats.get(key)
 const cutout=i>=40
 const m=new T.MeshStandardMaterial({map:tex('a'+i),side:T.DoubleSide,metalness:i>=12&&i<=15?.7:.035,roughness:1,
 alphaTest:cutout?.42:0,emissive:glow,emissiveMap:glow?tex('a'+i):null,emissiveIntensity:glow?1.65:0})
 if(!cutout){
 m.normalMap=tex('n'+i);m.normalScale.setScalar(.67)
 m.roughnessMap=m.aoMap=tex('r'+i);m.aoMapIntensity=.77
 }
 if(type){
 m.customProgramCacheKey=()=>type
 m.onBeforeCompile=s=>{
 Object.assign(s.uniforms,{cut,target,layer,clock,other:{value:tex('a'+(type==='wall'?9:4))}})
 s.vertexShader='varying vec3 wp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;')
 s.fragmentShader='varying vec3 wp;uniform float cut,layer,clock;uniform vec3 target;uniform sampler2D other;\n'+s.fragmentShader.replace('#include <map_fragment>',`
 vec3 n=abs(normalize(cross(dFdx(wp),dFdy(wp))));
 n=pow(n,vec3(5.));n/=max(.0001,n.x+n.y+n.z);
 vec3 p=wp*.22+.023*sin(wp.zxy*1.65);
 vec3 rock=texture2D(map,p.xz).rgb*n.y+texture2D(map,p.xy).rgb*n.z+texture2D(map,p.zy).rgb*n.x;
 vec2 coord=p.xz*.61+vec2(p.y*.23,p.y*.86);
 float veins=smoothstep(.12,.94,sin(dot(wp,vec3(.51,.41,.235))+.43*sin(wp.z*1.98))*.6+.35*sin(wp.x*1.13+wp.y));
 vec3 fine=texture2D(other,coord).rgb;
 diffuseColor.rgb*=mix(rock,fine,.56*veins)*(.84+.24*sin(wp.x*.27+sin(wp.z*.62)));
 if(wp.y>layer)discard;
 ${type==='wall'?`
 vec3 line=target-cameraPosition;float t=clamp(dot(wp-cameraPosition,line)/max(dot(line,line),.01),0.,1.);
 if(cut>.5 && wp.y>target.y+.38 && (t<.99 && distance(wp,cameraPosition+t*line)<4.6 || (cut>1.5 && dot(wp.xz-target.xz,cameraPosition.xz-target.xz)>-1.)))discard;
 diffuseColor.rgb*=.82+.19*sin(wp.y*6.+sin(wp.x+wp.z));
 totalEmissiveRadiance+=veins*fine.g*vec3(.04,.16,.19)*(.85+.15*sin(clock*.7+wp.z));`:''}
 `)
 }
 }
 mats.set(key,m);return m
 }
 return {tex,material,clock,cut,target,layer,dispose(){for(const t of maps.values())t.dispose();for(const m of mats.values())m.dispose()}}
}
export function terrain(scene,loops,lib,scatter){
 const chunks=new Map(),S=20
 function cell(i,j){
 const key=i+','+j
 if(!chunks.has(key))chunks.set(key,{x:i*S,z:j*S,lines:[]})
 return chunks.get(key)
 }
 for(const path of loops)path.forEach((a,j)=>{
 const b=path[(j+1)%path.length],n=Math.ceil(hypot(a[0]-b[0],a[1]-b[1])/.55)
 let prev=a
 for(let k=1;k<=n;k++){
 const t=k/n,p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
 cell(floor(prev[0]/S),floor(prev[1]/S)).lines.push([prev,p])
 prev=p
 }
 })
 for(let i=0;i<27;i++)for(let j=0;j<20;j++)if(sdf(i*S+10,j*S+10)>0)cell(i,j)
 function build(c){
 const {x,z}=c,idx=nearest(x+10,z+10),rng=seed(7+x+z*531),g=c.group=new T.Group()
 scene.add(g)
 function mesh(p,uv,indices,m){
 const b=new T.BufferGeometry()
 b.setAttribute('position',new T.Float32BufferAttribute(p,3));b.setAttribute('uv',new T.Float32BufferAttribute(uv,2));b.setIndex(indices);b.computeVertexNormals()
 const o=new T.Mesh(b,m);g.add(o);o.receiveShadow=true;return o
 }
 for(const roof of [false,true]){
 const p=[],uv=[],f=[],N=roof?20:50
 for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
 const u=x+i*S/N,v=z+j*S/N,h=ground(u,v,true),d=sdf(u,v)
 p.push(u,h+(roof?ceiling(u,v)+.3*sin(v*2+u*3):0),v);uv.push(u*.23,v*.23)
 if(i<N&&j<N&&d>-(roof?2.2:1.14)){
 const k=j*(N+1)+i;f.push(k,k+N+1,k+1,k+1,k+N+1,k+N+2)
 }
 }
 const o=mesh(p,uv,f,lib.material(roof?0:idx===14?3:[4,7].includes(idx)?7:[2,9,13].includes(idx)?2:6,0,'floor'))
 if(roof)c.roof=o
 }
 const p=[],uv=[],f=[],cache=new Map(),L=18
 function strip([u,v]){
 const key=u+','+v
 if(cache.has(key))return cache.get(key)
 const k=p.length/3;cache.set(key,k)
 const dx=sdf(u+.19,v)-sdf(u-.19,v),dz=sdf(u,v+.19)-sdf(u,v-.19),l=hypot(dx,dz)||1
 const h=ground(u,v,true),H=ceiling(u,v)
 for(let j=0;j<=L;j++){
 const t=j/L,y=h-.85+(H+1.82)*t
 const wave=.22*sin(u*1.7+v*.9+sin(y*.8))+.126*sin(y*4.5+sin(u+v))+.086*sin(u*4-v*6+y*2)
 const r=(.08+wave)*Math.min(1,t*4)+.82*t**7
 p.push(u+r*dx/l,y,v+r*dz/l)
 uv.push((u*.77+v*.63)*.19,y*.24)
 }
 return k
 }
 for(const [a,b] of c.lines){
 const k=strip(a),m=strip(b)
 for(let j=0;j<L;j++)f.push(k+j,m+j,k+j+1,k+j+1,m+j,m+j+1)
 }
 if(f.length)mesh(p,uv,f,lib.material(idx===14?3:[2,9].includes(idx)?2:[5,10,13].includes(idx)?1:0,0,'wall'))
 c.detail=scatter(g,x,z,rng,idx,c.lines)
 }
 function free(c){scene.remove(c.group);c.group.traverse(o=>{if(o.isInstancedMesh)o.dispose();else o.geometry?.dispose()});c.group=null}
 return (q,mode,roof,quality)=>{
 const r=[33,49,68][quality]
 for(const c of chunks.values()){
 const d=hypot(q.x-c.x-10,q.z-c.z-10)
 if(d<r&&!c.group)build(c)
 if(!c.group)continue
 if(d>r+32){free(c);continue}
 c.group.visible=d<r;c.roof.visible=roof
 c.detail.visible=d<r*.76
 }
 }
}
