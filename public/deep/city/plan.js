const {abs,sin}=Math;let seed=5781;const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
export const cleft=x=>346+(x-400)*.21
export const shore=x=>178+4*sin(x*.094)+4*sin(x*.04)-Math.max(0,x-535)*.45
export const bridges=[225,267,299,329,362,397,423,451,476,503,526,555]
export const floorAt=(x,z)=>abs(z-cleft(x))<24&&!bridges.some(b=>abs(x-b)<5)?-19:z<shore(x)?-4:0
export const cols=[[212,223,12],[257,208,9],[309,204,9],[330,253,12],[365,237,9],[440,276,14],[493,284,10],[558,298,11],[581,240,10],[275,385,10],[320,400,11],[382,404,11],[411,464,14],[335,483,13],[281,498,12],[449,511,12],[489,505,11],[590,484,13],[529,486,8],[209,485,12],[611,192,13],[245,112,12]]
export const houses=[],rocks=[]
 const reserved=[[501,207,34,37],[563,192,33,29],[611,150,24,24],[409,250,24,17],[363,447,23,17],[302,258,22,17],[533,443,43,34],[550,548,48,33],[191,245,16,16]]
 for(let row=0;row<19;row++)for(let col=0;col<24;col++){
  const x=170+col*19.8+3*rng(),z=189+row*19+3*rng()
  if(abs(z-cleft(x))<35||((x-400)/259)**2+((z-331)/259)**2>1.04||z<shore(x)+10)continue
  if(z>330&&(x<246||x>590)||z>530&&x<310||z<243&&abs(x-408)<15||z<300&&abs(x-500)<10||z>412&&abs(x-534)<10)continue
  if(cols.some(([u,v,r])=>Math.hypot(u-x,v-z)<r+9)||reserved.some(([u,v,w,d])=>abs(u-x)<w+6&&abs(v-z)<d+6))continue
  if(rng()<.12){rocks.push([x,-.5,z,13+36*rng(),6+rng()*3]);continue}
  houses.push([x,z,10+5*rng(),7+9*rng(),10+5*rng(),rng()<.6?1:4,rng()<.31])
 }


export const id='gracklstugh-tour',sid='GracklstughCity1',left=100,top=40,step=4,px=12.5,width=8000,height=7000
export const quays=[345,374,402,443,468]
export const towers=[[565,188,9],[580,176,7],[547,177,6],[567,204,7],[617,145,8],[190,246,6],[199,252,6],[510,433,7],[556,433,7],[518,456,6],[548,456,6]]
export const buildings=[...houses,[408,250,23,14,17,4,true],[363,447,23,14,17,4,true],[302,258,23,14,17,4,true],[611,157,25,13,14],[557,199,24,17,19],[481,210,12,8,24],[520,210,12,8,24],[289,138,13,8,12],[533,446,50,24,25]]
export const places=[
 ['黑暗湖码头',410,170,'docks',58],['断塔酒馆',289,146,'tavern',38],['刀剑市场',501,206,'market',37],['不熄锻炉',408,234,'smith',46],['拉杜格尔裂谷',397,346,'rift',65],['深王之殿',533,418,'court',44],['龙匠之巢',550,537,'fire',55],['守湖要塞',549,215,'court',31],['西部铁匠铺',302,245,'smith',39],['南部铁匠铺',363,433,'smith',37]]
export function bed(x,z){
 const t=Math.max(0,Math.min(1,(x-168)/48,(599-x)/39))
 const y=z-cleft(x)
 return t*(-35+1.1*sin(x*.067)+.74*sin(y*.23+x*.045)+.32*sin(y*.54)+.005*y*y)
}
export function ground(x,z,below=false){
 if(Math.abs(x-289)<10&&Math.abs(z-138)<7)return 5
 if(Math.abs(x-289)<2.5&&z>=144&&z<=185)return 5*(1-(z-144)/41)-Math.sin(Math.PI*(z-144)/41)*2
 if(quays.some(u=>Math.abs(x-u)<=3.55&&z>=180-(u===402?37:28)&&z<=180))return 0
 if(Math.abs(z-cleft(x))<24)return !below&&bridges.some(b=>Math.abs(x-b)<=3.8)?.05:bed(x,z)
 if(Math.abs(x-533)<7&&z>=418&&z<=430)return .19*(z-418)
 return z<shore(x)?-4:0
}
export const bounds=(x,z)=>x>=110&&x<690&&z>=50&&z<594
export const obstacles=buildings.map(([x,z,w,h,d])=>[x,z,w,d]).concat(towers.map(([x,z,r])=>[x,z,1.72*r,1.72*r]),cols.map(([x,z,r])=>[x,z,1.8*r,1.8*r]),rocks.map(([x,y,z,h,r])=>[x,z,r*1.6,r*1.6]))
export function passage(a,b){
 let prev=a.y;const count=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z))
 for(let i=1;i<=count;i++){
  const x=a.x+(b.x-a.x)*i/count,z=a.z+(b.z-a.z)*i/count
  if(!bounds(x,z))return false
  const next=ground(x,z,prev < -8);if(Math.abs(next-prev)>5)return false
  prev=next
  if(obstacles.some(([u,v,w,d])=>Math.abs(u-x)<w/2&&Math.abs(v-z)<d/2&&(Math.abs(u-a.x)>=w/2||Math.abs(v-a.z)>=d/2)))return false
 }
 return true
}


