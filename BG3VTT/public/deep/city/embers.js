import * as T from 'three'

// Stable world-space particles, with an extra sparse wrapping volume near the lens.
export function embers(scene,sources,clock){
 const geometry=new T.BufferGeometry(),points=[],seeds=[]
 let n=819
 function random(){n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296}
 function particle(x,y,z,scale){
  points.push(x,y,z);seeds.push(random(),random(),random(),scale)
 }
 for(let i=0;i<1600;i++)particle(random()*80,random()*56,random()*80,0)
 for(const [x,y,z,s] of sources)for(let i=0;i<28;i++)particle(x,y,z,Math.min(3,s))
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geometry.setAttribute('spark',new T.Float32BufferAttribute(seeds,4))
 const mat=new T.ShaderMaterial({
  transparent:true,depthTest:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{clockSec:clock,heightPx:{value:900}},
  vertexShader:`
   attribute vec4 spark;
   uniform float clockSec,heightPx;
   varying float glow,heat;
   varying vec2 tangent;
   vec3 path(float sec,float t){
    float phase=spark.x*6.283185;
    vec3 p=position;
    if(spark.w<.01){
     p+=vec3(sec*(1.35+spark.z)+2.*sin(phase+sec*.47),sec*(.52+spark.y)+sin(phase*3.+sec*.87),sec*.47+2.3*cos(phase+sec*.6));
     vec3 span=vec3(80.,56.,80.);
     p=mod(p-cameraPosition+span*.5,span)-span*.5+cameraPosition;
    }else{
     float extent=sqrt(spark.w);
     float spread=.32+t*(3.+spark.y*7.);
     p+=vec3(spread*sin(phase+t*3.)+12.*t*t+sin(sec*1.08+phase)*t*3.,t*(14.+spark.z*18.)+sin(t*13.+phase)*t,spread*cos(phase+t*4.))*extent;
    }
    return p;
   }
   void main(){
    float rate=.076+spark.y*.116;
    float t=fract(spark.x+clockSec*rate);
    vec3 p=path(clockSec,t);
    vec4 q=viewMatrix*vec4(p,1.);
    vec3 speed=mat3(viewMatrix)*(p-path(clockSec-.06,t-rate*.06));
    tangent=normalize(vec2(speed.x,-speed.y)+vec2(.0001));
    float d=length(q.xyz);
    float opacity=spark.w<.01?(1.-smoothstep(15.,28.,d))*.78:1.-smoothstep(36.,140.,d);
    glow=smoothstep(.0,.11,t)*(1.-smoothstep(.48,1.,t))*opacity*smoothstep(.8,3.4,d);
    glow*=.78+.22*sin(clockSec*(7.+spark.z*5.)+spark.x*32.);
    heat=(1.-t)*.8+spark.z*.2;
    gl_Position=projectionMatrix*q;
    gl_PointSize=clamp(heightPx*(.048+spark.z*.092)/max(-q.z,.1),2.5,25.);
   }`,
  fragmentShader:`
   varying float glow,heat;
   varying vec2 tangent;
   void main(){
    vec2 p=gl_PointCoord-.5;
    vec2 uv=vec2(dot(p,tangent),dot(p,vec2(tangent.y,-tangent.x)));
    float f=exp(-dot(uv*vec2(4.,10.),uv*vec2(4.,10.)))+.16*exp(-dot(p,p)*14.);
    gl_FragColor=vec4(mix(vec3(1.6,.047,.005),vec3(4.8,1.91,.22),heat),glow*f);
   }`
 })
 const o=new T.Points(geometry,mat);o.frustumCulled=false;o.renderOrder=4;scene.add(o)
 return (h,q)=>{mat.uniforms.heightPx.value=h;geometry.setDrawRange(0,q?points.length/3:Math.floor(points.length/6))}
}
