// Compact silhouettes for the royal sentries, dock workers and traders.
export function details({box,item,rod,drum,fire,cleft,bridges}){
 const {PI,cos,sin}=Math
 function sentry(x,y,z,size,face=0,monument=false){
  const s=size,a=face
  const pt=(u,h,v)=>[x+s*(cos(a)*u+sin(a)*v),y+h*s,z+s*(cos(a)*v-sin(a)*u)]
  const block=(m,u,h,v,w,b,d)=>box(m,...pt(u,h,v),s*w,s*b,s*d,a)
  const part=(g,m,u,h,v,w,b,d)=>item(g,m,...pt(u,h,v),s*w,s*b,s*d,a)
  const coat=monument?1:15,helm=monument?19:18
  for(const k of [-1,1]){
   block(18,k*.19,.27,0,.31,.54,.42);block(8,k*.19,.12,-.08,.34,.22,.57)
   part('oct',helm,k*.51,1.09,0,.35,.32,.55)
   rod(8,pt(k*.53,1.03,0),pt(k*.31,.73,-.45),s*.22)
   part('ball',helm,k*.31,.73,-.46,.24,.24,.26)
  }
  part('oct',coat,0,.82,0,.94,.78,.74)
  part('oct',8,0,.61,0,1.02,.16,.76)
  block(13,0,.6,-.39,.25,.22,.055)
  part('oct',1,0,1.39,0,.63,.55,.55)
  part('oct',helm,0,1.61,0,.75,.25,.66)
  block(19,0,1.52,-.31,.09,.35,.09)
  for(let k=-1;k<=1;k++){
   part('gem',monument?19:18,k*.15,1.1,-.34,.23,.68-.15*Math.abs(k),.24)
   if(k)block(21,k*.14,1.42,-.287,.118,.044,.04)
  }
  if(monument){
   rod(19,pt(0,.05,-.61),pt(0,1.34,-.61),s*.076)
   block(8,0,.84,-.61,.85,.09,.1)
   part('gem',19,0,.45,-.61,.23,.91,.13)
   block(18,0,.0,0,1.48,.23,1.68)
  }
 }
 for(const sign of [-1,1]){
  sentry(533+sign*15,1,423,6.1,0,true)
  for(let i=0;i<5;i++){
   const z=190+i*8.4
   sentry(501+sign*6.08,0,z+.89,1.04,-sign*PI*.5)
   const x=501+sign*5.72
   box(19,x,4.46,z,.13,.16,6.45)
   for(let j=-3;j<=3;j++)item('gem',i%2?15:16,x,4.22,z+j*.89,.13,1.3,.89)
   for(const dz of [-2.7,2.7]){
    box(18,x,3.69,z+dz,.38,.73,.38)
    box(21,x-sign*.2,3.69,z+dz,.08,.56,.29)
    item('roof',19,x,4.14,z+dz,.59,.22,.59)
   }
  }
 }
 for(const x of [345,374,402,443,468])sentry(x+.55,0,170,1.11,x*.13)
 for(const x of bridges){
  for(const side of [-1,1]){
   const z=cleft(x)+side*25
   for(const a of [-1,1]){
    const xx=x+a*3.74
    box(1,xx,2.2,z,1.92,4.42,2.03)
    for(const h of [.45,3.68,4.39])box(19,xx,h,z,2.18,.24,2.25)
    box(13,xx,2.37,z+side*1.06,1.5,1.5,.14)
    item('roof',8,xx,4.9,z,2.35,.81,2.39)
    fire(xx,5.37,z,.74)
   }
   if(side===1)sentry(x-2,0,z,1.13)
  }
 }
 for(const [x,z] of [[414,183],[394,203],[485,227],[378,187],[398,232],[348,172]]){
  box(5,x,.71,z,2.63,.29,3.71)
  for(const side of [-1,1]){
   box(5,x+side*1.29,1.09,z,.11,.83,3.71)
   box(5,x,1.09,z+side*1.81,2.65,.83,.14)
   for(const sign of [-1,1]){
    const xx=x+1.43*side,zz=z+sign*1.23
    item('ring',18,xx,.7,zz,1.39,1.39,1.39,PI*.5)
    for(let j=0;j<4;j++){
     const a=j*.785
     rod(5,[xx,.7-.64*cos(a),zz-.64*sin(a)],[xx,.7+.64*cos(a),zz+.64*sin(a)],.1)
    }
   }
  }
  for(let j=0;j<11;j++)item('ball',0,x+.75*sin(j*8),1.41+.27*sin(j),z+1.17*cos(j*3),.96,.96,.99)
 }
}
