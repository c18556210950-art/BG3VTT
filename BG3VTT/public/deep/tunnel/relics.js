import * as T from 'three'
import {halls} from './halls.js'
import {seed} from './stone.js'
import {layout,ground,places,states,rev,sdf,ceiling,feature} from './plan.js'
const {sin,cos,PI,hypot,abs}=Math,tau=2*PI,V=(...a)=>new T.Vector3(...a)
export function relics(scene,lib){
 const hall=halls(scene)
 const shapes={
 box:new T.BoxGeometry(),rod:new T.CylinderGeometry(1,1,1,12),tip:new T.ConeGeometry(1,1,7),
 hoop:new T.TorusGeometry(1,.067,7,32),ball:new T.SphereGeometry(1,16,12),card:new T.PlaneGeometry(),
 cap:new T.LatheGeometry([[.01,.37],[.21,.38],[.42,.34],[.74,.2],[.94,.06],[1,0],[.97,-.05],[.7,-.1],[.14,-.14]].map(a=>new T.Vector2(...a)),24),
 stem:new T.LatheGeometry([[1.32,0],[.96,.12],[.69,.43],[.73,.75],[.9,.94],[1.65,1]].map(a=>new T.Vector2(...a)),12),
 quartz:new T.LatheGeometry([[.87,0],[1,.14],[.78,.82],[0,1]].map(a=>new T.Vector2(...a)),6)}
 const materials=new Map()
 function simple(color){
 if(!materials.has(color))materials.set(color,new T.MeshBasicMaterial({color,side:T.DoubleSide}))
 return materials.get(color)
 }
 function kit(parent){
 const group=new T.Group();parent.add(group)
 const batch=new Map(),tmp=new T.Object3D()
 function add(shape,m,x,y,z,a,b,c,ry=0,rx=0,rz=0,glow=0,quat){
 const key=[shape,m,glow].join()
 if(!batch.has(key))batch.set(key,{shape,m,glow,list:[]})
 tmp.position.set(x,y,z);tmp.scale.set(a,b,c);tmp.rotation.set(rx,ry,rz,'YXZ');if(quat)tmp.quaternion.copy(quat)
 tmp.updateMatrix();batch.get(key).list.push(tmp.matrix.clone())
 }
 function finish(){
 for(const {shape,m,glow,list} of batch.values()){
 const mesh=new T.InstancedMesh(shapes[shape],m>100?simple(m):lib.material(m,glow),list.length)
 list.forEach((mat,i)=>mesh.setMatrixAt(i,mat));mesh.castShadow=m<40;mesh.receiveShadow=true;group.add(mesh)
 }
 return group
 }
 function bar(a,b,r,m=12,glow=0){
 const v=V(...b).sub(V(...a)),p=V(...a).lerp(V(...b),.5)
 add('rod',m,...p.toArray(),r,v.length(),r,0,0,0,glow,new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()))
 }
 function mushroom(x,z,h,m=17,y=ground(x,z)){
 const r=h*.39
 add('stem',19,x,y-.06,z,h*.087,h,h*.087)
 add('cap',m,x,y+h,z,r,r*.87,r*.93,x,.08*sin(x),.09*cos(z),m===16?0xff8022:0x44caca)
 add('ball',18,x,y+h-r*.076,z,r*.88,r*.078,r*.87,0,0,0,0x9adbd4)
 }
 function crystal(x,z,h,y=ground(x,z),m=10){
 for(let k=-1;k<=1;k++)add('quartz',m,x+k*h*.127,y-.27,z+.11*k,h*.122,h*(1-abs(k)*.32),h*.14,x,0,-k*.32,0x9ebdcc)
 }
 return {add,finish,bar,mushroom,crystal}
 }
 function scatter(g,x,z,rng,i,lines){
 const {add,finish,mushroom,crystal}=kit(g)
 for(let j=0;j<lines.length;j+=2){
 const [[u,v]]=lines[j],d=sdf(u+.33,v)-sdf(u-.33,v),e=sdf(u,v+.33)-sdf(u,v-.33),a=u+d,b=v+e,y=ground(a,b,true),h=ceiling(a,b)
 if(rng()<.24)add('tip',i===14?3:2,a,y+h-.76,b,.2+rng()*.43,1.8+rng()*2,.44,u,PI)
 if(sdf(a,b)<.22)continue
 if(rng()<.15)crystal(a,b,.51+rng()*(i===14?4:1.45),y)
 else if(rng()<.23)mushroom(a,b,.35+rng()*.85,i%2?23:16,y)
 else if(rng()<.45)add('card',40+(j%5),a,y+.36,b,1.2,1,1,u)
 if(rng()<.07)add('card',42,a,y+h-1.28,b,1.5,3.3,1,v)
 }
 for(let j=0;j<64;j++){
 const a=x+rng()*20,b=z+rng()*20,d=sdf(a,b);if(d<.24||d>2.4)continue
 const y=ground(a,b,true)
 if(j%4===0)add('card',48,a,y+.05,b,1,1,1,a,-PI/2)
 else add('quartz',0,a,y-.04,b,.05+rng()*.15,.07+rng()*.19,.13,a,.4)
 }
 return finish()
 }
 const groups=[],water=[],rings=[]
 function room(i,detailed){
 const [,X,Z,w,d,col]=places[i-1],state=states[i]||{},rng=seed(166+i),container=new T.Group()
 const {add:A,bar:B,finish,mushroom,crystal}=kit(container),Y=ground(X,Z),G=(u,v)=>ground(X+u,Z+v)
 const box=(u,v,y,a,b,c,m=39,rot=0)=>A('box',m,X+u,G(u,v)+y,Z+v,a,b,c,rot)
 const post=(u,v,h,r=.12,m=12)=>A('rod',m,X+u,G(u,v)+h/2,Z+v,r,h,r)
 const ring=(u,v,y,r,m=13)=>A('hoop',m,X+u,G(u,v)+y,Z+v,r,r,r,0,PI/2)
 const decal=(u,v,m,size=1)=>A('card',m,X+u,G(u,v)+.055,Z+v,size,size,1,u,-PI/2)
 function fire(u,v,h){
 post(u,v,h,.086);const y=G(u,v)+h
 A('ball',13,X+u,y,Z+v,.32,.15,.32)
 for(let k=0;k<5;k++)A('tip',k%2?0xffcd79:0xff6327,X+u+.16*sin(k*4),y+.25,Z+v+.16*cos(k*4),.12,.4+.53*rng(),.12,u,.12,k*.07)
 }
 function crate(u,v,s=1){
 box(u,v,s*.45,s,s*.9,s)
 for(const a of [-.38,.38])box(u+a*s,v,s*.45,.085,s*.94,s*1.04,12)
 }
 function vessel(u,v,r,h){
 const x=X+u,z=Z+v,y=G(u,v)
 A('rod',13,x,y+h*.49,z,r,h*.93,r)
 A('ball',13,x,y+h*.94,z,r,r*.46,r)
 for(const a of [.1,.78,.93])ring(u,v,h*a,r,12)
 post(u,v,h+r*.65,r*.18,15)
 B([x,y+h+r*.65,z],[x+2*r,y+h+r*.65,z],r*.11,13)
 B([x+2*r,y+h+r*.65,z],[x+2*r,y+.5,z],r*.115,13)
 A('hoop',13,x+2*r,y+1,z+r*.12,r*.3,r*.3,r*.3)
 }
 function liquid(u,v,a,b,level,color){
 const mat=new T.ShaderMaterial({uniforms:{t:lib.clock,tint:{value:new T.Color(color)},swirl:{value:i===9?1:0}},transparent:true,depthWrite:false,side:T.DoubleSide,
 vertexShader:'varying vec2 q; void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec2 q;uniform float t,swirl;uniform vec3 tint;
 void main(){float r=length(q);float a=atan(q.y,q.x);
 float b=sin(55.*r+t*2.5+swirl*a*5.+2.*sin(24.*q.y+t)+sin(q.x*16.-t));
 float light=pow(max(0.,b),9.)*.17;
 vec3 c=tint*(.19+1.08*r)+vec3(.38,.76,.84)*light;
 gl_FragColor=vec4(c,.86-.2*r);
 #include <colorspace_fragment>
 }`})
 const o=new T.Mesh(new T.CircleGeometry(1,72),mat)
 o.position.set(X+u,level-(state.water?1.15:0),Z+v);o.rotation.x=-PI/2;o.scale.set(a,b,1);container.add(o)
 }
 if(i===1){
 for(const [x,z] of [[118,286],[148,348],[140,330]]){
 for(let n=0;n<6;n++)mushroom(x+cos(n),z+sin(n),.5+n*.16,n%2?16:17)
 }
 
 for(let k=-12;k<13;k++)box(k,0,.03,.24,.14,2.2,39,.04*sin(k))
 for(const v of [-.66,.66])for(let k=-12;k<=12;k++)box(k,v,.16,1.05,.14,.11,15)
 if(!state.cart){
 box(3,0,.71,2.3,.74,1.44,14)
 for(const v of [-.76,.76])for(const u of [2.25,3.75])A('hoop',12,X+u,G(3,0)+.44,Z+v,.36,.36,.36)
 for(const v of [-.7,.7])box(3,v,1.34,2.4,.59,.12,12)
 }
 decal(-2,1.8,47,1.9);crate(1,-2);fire(7,2,1.52)
 }
 if(i===2||i===9||i===13){
 const [x,z,a,b]=feature(i===2?'pool':i===9?'vortex':'pit')
 liquid(x-X,z-Z,a,b,ground(x,z)+(i===2?.94:i===9?3.7:3.45),i===2?0x74975b:i===9?0x217495:0x685544)
 if(i===2)for(let k=-12;k<=-3;k++)if(k!==-6)A('box',39,X+k,Y+1.14,Z+1,1,.19,1.75,.12*sin(k))
 for(let k=0;k<26;k++){
 const u=a*cos(k)*1.13,v=b*sin(k)*1.14
 if(i===9){if(k%3===0)crystal(X+u,Z+v,1+rng()*3)}
 else {decal(u,v,k%2?46:49,1.45);if(k%5===0)crate(u,v,.74)}
 }
 }
 if(!detailed&&[3,4,7,14].includes(i)){
 for(let k=0;k<(i===4?136:54);k++){
 const u=(rng()-.5)*w*1.92,v=(rng()-.5)*d*1.8,x=X+u,z=Z+v
 if(sdf(x,z)<1||abs(v)<1.8||abs(u)<1.7)continue
 if(i===14){if(hypot(u,v)>17)crystal(x,z,2+rng()*5);continue}
 const h=i===4?.5+7*rng()**3:i===3?.65+2*rng():.55+rng()*.96
 mushroom(x,z,h,[16,17,23,22][k%4])
 if(i===3&&k%3===0)mushroom(x+.45,z,h*.85,16)
 }
 if(i===3&&!state.trail)for(let k=-9;k<=9;k++)decal(k,.42*sin(k),51,.82)
 }
 if(i===5){
 for(let k=0;k<150;k++){
 const t=k*.083,r=.85+.073*k,u=r*cos(t),v=r*.53*sin(t)
 A('ball',8,X+u,G(u,v)+.018,Z+v,.13,.049,.13,0,0,0,state.echo?0x55ffff:0x225577)
 }
 }
 if(i===6){
 for(let j=0;j<6;j++){
 const x=[424,408,419,426,412,421][j],z=[202,197,238,200,196,204][j],y=ground(x,z)
 if(!state.web){
 const at=(a,r)=>[x+cos(a)*r*2.7,y+2.48+sin(a)*r*2.25,z+sin(a*2)*r*.52]
 for(let k=0;k<13;k++){
 const a=tau*k/13
 B(at(a,0),at(a,1.25),.017,37)
 for(let h=1;h<=6;h++)B(at(a,h/6),at(a+tau/13,h/6),.013,36)
 }
 B([x,y+3,z],[x+.5,y+ceiling(x,z),z],.05,37)
 A('ball',38,x,y+3,z,.51,1,.54)
 }
 for(let k=0;k<8;k++)A('ball',37,x+sin(k)*.6,y+.29,z+cos(k)*.64,.32,.42,.32)
 decal(x-X+1,z-Z,46)
 }
 }
 if(i===7||i===8){
 if(i===7){
 if(!state.tank){vessel(-5,5,1.6,4.1);B([X-5,Y+5,Z+5],[X+8,Y+5,Z+5],.11,13)
 for(let k=-4;k<9;k+=2)B([X+k,Y+5,Z+5],[X+k,Y+4.45,Z+5],.08,15)}
 else liquid(-5,5,3,2,G(-5,5)+.13,0x55ec86)
 }else{
 vessel(-6,1,1,2.1);if(!state.lamp)fire(-4,2,1)
 for(let j=0;j<3;j++)for(let k=0;k<7;k++){
 if(k===0)box(4,-4,.7+j*.58,4,.09,.88);const x=X+2.6+k*.43,y=G(4,-4)+.94+j*.58
 A('ball',k%2?21:17,x,y,Z-4,.16,.22,.16);A('rod',13,x,y+.21,Z-4,.064,.2,.064)
 }
 }
 for(let k=0;k<5;k++)crate(4+k*1.1,-6,.95)
 decal(2,-6,47,2)
 }
 if(i===10){
 for(let k=0;k<11;k++){
 if(state.pillar&&k===0)continue
 const a=k*.74,r=.25+k*.57,u=-6+cos(a)*r,v=sin(a)*r
 post(u,v,3.5,.55,1);ring(u,v,3.23,.58)
 }
 for(let k=-1;k<=11;k+=.46){post(k,-6,3,.062);if(!state.open)post(k,-2,3,.062)}
 for(let k=-6;k<=-2;k+=.46)for(const j of [-1,5,11])post(j,k,3,.069)
 for(const k of [-6,-2])box(5,k,3,12.5,.14,.2,12)
 decal(5,0,50,3);crate(0,4,1.8)
 }
 if(i===11){
 for(const s of [-1,1]){decal(s*.68,0,46,1.35);decal(s*1.65,1,51,.8)}
 }
 if(i===11&&!state.bones)for(let k=0;k<20;k++)decal(2.7*cos(k*.314),sin(k*.314)*2,46,1.2)
 if(i===12){
 for(const u of [-22,-20,-18]){mushroom(X+u,Z-5,1.72,16);decal(u,-3,51)}
 
 for(const r of [4,6,7])ring(6,6,.22,r,state.altar?0xff6529:0x5ab1ad)
 for(let j=0;j<8;j++){
 const a=j*tau/8,pt=b=>[X+6+5.6*cos(b),G(6,6)+.22,Z+6+5.6*sin(b)]
 B(pt(a),pt(a+tau*3/8),.055,0xd6e8c6)
 if(j%2===0)fire(6+8*cos(a),6+8*sin(a),1)
 box(-9+j*1.6,-13,.26,1.3,.5,2.6,39,.3)
 }
 post(4,-2,4.7,1.1,34);for(const s of [-1,1]){A('ball',35,X+4+s*.76,G(4,-2)+5,Z-2,.74,1,.81);A('tip',32,X+4+s*1.2,G(4,-2)+6,Z-2,.35,1.5,.38)}
 decal(1,3,50,3)
 }
 if(i===14){
 for(let j=0;j<28;j++){
 const x=359+8*sin(j*3),z=34+4*cos(j)
 if(sdf(x,z)>.5)mushroom(x,z,.55+rng()*1.6,17)
 }
 if(!detailed){
 const a=G(-10,3)
 for(let j=0;j<3;j++)box(-10,3,.27+j*.5,4-j*.68,.55,4-j*.68,32)
 const H=state.obelisk?3:9
 A('box',32,402,a+1.5+H/2,56,2.1,H,2.1,.17)
 if(!state.obelisk)A('tip',32,402,a+H+3,56,1.48,2.6,1.48,.17)
 for(let j=0;j<4;j++)A('box',33,402,a+2+j*H/5,56,2.17,.24,2.17,.17)
 A('ball',21,417,G(5,-6)+1.18,47,.84,1.25,.84,0,0,0,0x771113);ring(5,-6,.29,1.29)
 if(!state.bridge){
 for(let k=0;k<=30;k++)A('box',39,402+k*.5,6.75,56-k*.3,.59,.19,2.24,.54)
 for(const b of [-1,1])B([402,6.55,56+b],[417,6.55,47+b],.13,12)
 }
 }
 }
 for(const [j,x,z,a,b] of layout.doors)if(j===i&&!state.open){
 const y=ground(x,z),l=hypot(a,b)
 for(let k=-1;k<=1;k+=.16)A('rod',i===14?7:12,x+a*k,y+1.6,z+b*k,.11,3.4,.11)
 for(const h of [.28,2.9])B([x-a,y+h,z-b],[x+a,y+h,z+b],.14,13)
 if(i===14)for(let k=-4;k<=4;k++)mushroom(x+a*k*.22,z+b*k*.22,.5+rng(),17)
 }
 if(state.warning){
 const [x,z,r]=state.warning
 A('hoop',0xff391e,x,ground(x,z)+.17,z,r,r,r,0,PI/2)
 }
 finish();scene.add(container);groups[i]=container
 }
 const prev=[]
 function dispose(g){scene.remove(g);g.traverse(o=>{if(o.isInstancedMesh)o.dispose();else if(o.isMesh){o.material.dispose();o.geometry.dispose()}})}
 function tick(p,r){
 for(let i=1;i<=14;i++){
 const [,x,z,w]=places[i-1],d=hypot(p.x-x,p.z-z)
 const detailed=hall(i,d<r+w)
 if(d<r+w){
 const stamp=JSON.stringify([detailed,states[i]||{}])
 if(prev[i]!==stamp||!groups[i]){if(groups[i])dispose(groups[i]);room(i,detailed);prev[i]=stamp}
 groups[i].visible=true
 }else if(groups[i])groups[i].visible=false
 }
 }
 return {scatter,tick,dispose(){for(const g of Object.values(shapes))g.dispose();for(const m of materials.values())m.dispose()}}
}
