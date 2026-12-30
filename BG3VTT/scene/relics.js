// Map 4.14, one cell = 5 ft. Separate islands let one room retain the whole party.
export const relicTitle='艾伯伦 · 失落的圣物'
export const profiles={
  // portrait, hp, armor, abilities, attack bonus, damage die, damage bonus, ranged die
  veteran:[0,58,17,[16,13,14,10,11,10],5,8,3,10],
  forged:[1,30,16,[16,12,16,10,10,10],5,8,3],
  noble:[2,9,15,[11,12,11,12,14,16],3,8,1],
  sage:[3,16,12,[10,14,11,16,15,14],4,4,2],
  shifter:[4,19,14,[12,16,14,10,14,10],5,6,3,6],
  kobold:[5,5,12,[7,15,9,8,7,8],4,4,2,4],
  acolyte:[5,9,12,[7,15,10,9,14,9],4,4,2,8],
  goblin:[6,7,15,[8,14,10,10,8,8],4,6,2,6],
  bugbear:[7,27,16,[15,14,13,8,11,9],4,8,2,6],
  gnoll:[8,22,15,[14,12,11,6,10,7],4,6,2,8],
  kenku:[9,13,13,[10,16,10,11,10,10],5,6,3,6],
  harpy:[10,38,11,[12,13,12,7,10,13],3,4,1],
  worg:[11,26,13,[16,13,13,7,11,8],5,6,3],
  spy:[12,21,12,[10,15,10,12,14,16],4,6,2,6],
  bandit:[13,11,12,[11,12,12,10,10,10],3,6,1,8],
  garra:[14,30,12,[17,10,14,7,14,14],5,12,3,6],
  sprite:[15,2,15,[3,18,10,14,13,11],6,4,0,4],
  changeling:[0,22,13,[8,15,12,14,10,16],4,6,2],
  guard:[null,11,16,[13,12,12,10,11,10],3,6,1],
  civilian:[null,4,10,[10,10,10,10,10,10],2,4,0]
}
const types={veteran:'人类老兵',forged:'战铸人',noble:'人类贵族',sage:'离梦人',shifter:'化兽者',kobold:'狗头人',acolyte:'狗头人侍僧',goblin:'地精',bugbear:'熊地精',gnoll:'鬣狗人',kenku:'天狗',harpy:'鸟妖',worg:'座狼',spy:'轻足半身人',bandit:'人类匪徒',garra:'半食人魔',sprite:'小仙灵',changeling:'人类老兵',guard:'人类守卫',civilian:'平民'}
export function relics(){
  const objects=[],tiles=new Map(),markers=[]
  let X,Z,zone
  const pos=(x,z)=>({x:X+x,z:Z+z})
  function site(x,z,name,a,b,chapter){
    X=x;Z=z;zone=markers.length+1
    markers.push({...pos(a,b),name,chapter,number:zone})
  }
  function tile(x,z,m=0,height=0){
    const p=pos(x,z),k=p.x+','+p.z
    tiles.set(k,{type:'terrain',id:'t:'+k.replace(',',':'),...p,surface:'r'+m,height,walkable:true,zone})
  }
  function rect(x,z,w,d,m,h){
    for(let i=0;i<w;i++)for(let j=0;j<d;j++)tile(x+i,z+j,m,h)
  }
  function disc(x,z,r,m,h=0){
    for(let i=-Math.floor(r);i<=r;i++)for(let j=-Math.floor(r);j<=r;j++)
      if(Math.hypot(i,j)<=r)tile(x+i,z+j,m,h)
  }
  function prop(kind,x,z,block=true,extra={}){
    objects.push({type:'prop',id:'p'+objects.length,...pos(x,z),kind,cover:block?2:0,collision:{move:block,sight:false},...extra})
  }
  function row(kind,x,z,n,dx=1,dz=0,block=true){
    for(let i=0;i<n;i++)prop(kind,x+i*dx,z+i*dz,block)
  }
  function use(x,z,name,text,extra={}){
    const id='relic-'+zone+'-'+x+'-'+z
    objects.push({id,type:'interaction',...pos(x,z),name,text,action:'inspect',...extra})
    return id
  }
  function door(x,z,name,locked=false,secret=false){
    tile(x,z,2)
    const gate=use(x,z,name,locked?'门锁牢固。运动 DC 17。亦可使用盗贼工具 DC 15。':'向内开启的木门。',{
      action:'door',...(locked?{pickDC:15,dc:17,check:'运动'}:{}),...(secret?{discovery:{skill:'察觉',dc:15}}:{})})
    prop(secret?'wall':'door',x,z,true,{gate,cover:9,collision:{move:true,sight:true}})
  }
  function npc(k,name,x,z,enemy=false,extra={}){
    const [face,max,armor,stats,hit,die,add,bow]=profiles[k]
    const id='sharn-'+zone+'-'+k+'-'+x+'-'+z
    const ranged=k==='gnoll'?1:add
    objects.push({type:'actor',id,name,creatureType:types[k],pb:2,...pos(x,z),max,hp:max,armor,stats,faceIndex:face,mini:'civilian',
      teamId:enemy?'foes':'neutral',encounter:enemy?zone:undefined,speed:30,dark:enemy?60:0,
      skills:bow?['strike','shoot']:['strike'],meleeAttack:{hit,die,add,range:1,normal:1},
      ...(bow?{rangedAttack:{hit:k==='gnoll'?3:hit,die:bow,add:ranged,normal:k==='gnoll'?30:16,range:k==='gnoll'?120:64}}:{}),...extra})
    return id
  }
  const captive={conditions:{restrained:true}}
  site(12,12,'黎兰达塔 · 委托',0,2,1)
  disc(0,0,6.3,0);disc(0,0,4.3,10);disc(0,0,2.3,15);rect(-1,-11,3,6,4)
  for(const t of tiles.values())if(t.z>=6)t.roundTop=true
  prop('summit',0,0,false)
  ;['sun','moon','dawn','grove'].forEach((id,i)=>objects.push({type:'actor',id,template:id,...pos(i%2,2+(i>>1))}))
  npc('veteran','杰曼·维尔罗伊',0,-1)
  for(const x of [-4,4]){prop('lamp',x,3);prop('pillar',x,-3);if(x===-4)prop('tower',-2,0,false)}
  prop('skyline',0,0,false);prop('airship',0,-9,false);prop('lift',0,5,false)
  use(-1,-1,'警卫队令状','受维尔罗伊委派，前往高墙区齿轮嘉年华接触科尔。预付每人 25 金币，带回线人另付 50。')
  site(30,4,'高墙区 · 齿轮嘉年华',5,9,2)
  rect(0,0,12,10,4);rect(5,10,2,1,3);rect(-2,11,28,4,3);rect(18,6,4,12,11)
  row('bar',1,2,5);row('cask',1,0,3);prop('fire',10,0);prop('bell',10,6)
  for(const x of [2,8])for(const z of [4,7]){prop('table',x,z);npc('forged','战铸顾客',x+1,z)}
  npc('forged','英戈特',4,9);npc('forged','斯梅尔特',4,1);npc('forged','科尔',1,3)
  use(5,8,'骰桌上的铁环','非战铸人入场 5 铜币。免费参加投环、纸牌与敲钟比赛。')
  for(const x of [1,9,14,23]){prop('lamp',x,11);prop('crate',x,14)}
  site(30,4,'高墙区 · 小巷追击',12,13,3)
  for(const x of [13,16,23,25])prop('shop',x,11,false)
  for(const x of [12,16,22,25])prop('kiosk',x,14,false)
  prop('crate',18,15);prop('cask',21,7)
  npc('shifter','猎犬',20,10,true)
  for(let i=0;i<3;i++)npc('kobold','狗头人 '+(i+1),19+i,14,true,{size:1})
  npc('acolyte','狗头人侍僧',18,8,true,{size:1})
  site(69,3,'秘银塔 · 独角兽庄园',6,11,4)
  rect(0,0,14,14,10);rect(5,2,4,11,12);row('couch',4,1,5)
  for(const x of [1,12]){
    row('hedge',x,4,6,0,1);prop('pillar',x,1);prop('lamp',x,12)
    for(const z of [2,11,13])npc('guard','庄园守卫',x===1?3:10,z)
  }
  row('fence',0,13,3,1,0,false);row('fence',11,13,3,1,0,false)
  prop('unicorn',6,7);npc('noble','阿尔登·多里安',5,2);npc('sage','维斯泰',7,2)
  use(8,2,'玫瑰色法晶','晶体上浮现一座封闭升降机的轮廓。向北数第五栋，留意美杜莎。')
  site(95,5,'封闭升降机',3,6,5)
  rect(0,0,7,8,7);rect(1,1,5,5,6);prop('lift',3,3,false);prop('panel',3,0)
  npc('shifter','露娜',1,1);npc('noble','沃妮·伊尔·卡德温',2,1);npc('bugbear','奥根',6,6,true,{concealed:true,stealth:20})
  use(3,1,'美杜莎浮雕','独角兽群中混入了一张蛇发面孔，边沿有细缝。')
  site(20,45,'旧萨恩 · 挖掘场',0,9,6)
  for(let x=-16;x<=16;x++)for(let z=-14;z<=14;z++)
    if(Math.hypot(x*.85,z)<13+Math.sin(x*2+z*.7))tile(x,z,8)
  disc(0,-3,5.6,9,-1);disc(0,-3,4.95,8,-2)
  for(const x of [-12,-8,8,12])for(const z of [-6,1,6])prop('ruin',x,z)
  for(const t of tiles.values())if(t.zone===6){
    const r=Math.hypot(t.x-X,t.z-Z+3)
    if(r>5&&r<7.5)t.difficult=true
    if(r>8&&(t.x*31+t.z*17)%9===0)prop('debris',t.x-X,t.z-Z,false)
  }
  npc('civilian','普芬斯顿·内泽莱克',-5,8,false,{size:1,creatureType:'侏儒鬼魂',fly:40,concealed:true,stealth:99,skills:[]})
  prop('lift',0,10,false)
  rect(5,7,3,3,4);prop('shed',6,7,false)
  const workers=[]
  for(let i=0;i<11;i++)workers.push(npc('forged','被囚工人 '+(i+1),i%4-2,Math.floor(i/4)-4,false,captive))
  prop('wreck',2,-3,false)
  for(const [x,z] of [[-3,-5],[3,-5],[-3,-1],[3,-1]])npc('goblin','达斯克地精',x,z,true,{size:1,concealed:true,stealth:13})
  const boy=npc('civilian','卡登·多里安',6,8,false,{...captive,size:1,skills:[]})
  use(6,9,'旧镣铐','锁孔附近泛着油光。先检查毒物。强行挣脱须运动 DC 17。',{action:'rescue',pickDC:15,release:boy,dc:17,check:'运动'})
  use(0,0,'工人锁链','十一名幸存者共用一条长链，坑壁有可供攀爬的落脚点。',{action:'freeWorkers',workers})
  site(52,40,'空中马车 · 浮碟伏击',0,0,7)
  // Air cells transmit sight between the floating disks and coach, but are not floors.
  for(let x=-7;x<=6;x++)for(let z=-6;z<=5;z++){
    tile(x,z,7)
    Object.assign(tiles.get((X+x)+','+(Z+z)),{air:true,walkable:false})
  }
  rect(-3,-2,7,5,4);rect(-2,-1,5,3,13)
  for(const z of [-2,2])row('rail',-3,z,7,1,0,false)
  prop('skyline',0,0,false);prop('hull',0,0,false)
  prop('prow',3,0);npc('changeling','维尔罗伊',2,0)
  for(const [x,z] of [[-7,-4],[0,-6],[6,-4],[-6,5],[5,5]]){
    tile(x,z,15);prop('disc',x,z,false);npc('gnoll','浮碟射手',x,z,true,{fly:60})
  }
  site(80,40,'T1–T2 · 马车平台与商业楼梯',2,0,9)
  disc(0,0,5.7,2);disc(0,0,4.15,0);rect(4,-1,5,3,0);rect(9,-1,3,2,0)
  for(let x=-5;x<=5;x++)for(let z=-5;z<=5;z++){
    if(Math.hypot(x,z)>4.15&&Math.hypot(x,z)<=5.7&&(x<0||Math.abs(z)>1)){
      const a=(Math.atan2(z,x)+Math.PI*2)%(Math.PI*2)
      tile(x,z,2,-a*.43)
    }
  }
  for(const t of tiles.values()){
    if(t.zone===8&&(t.x<X+4||Math.abs(t.z-Z)>1))t.roundTop=true
    if(t.zone===7&&t.surface==='r15')t.disk=true
  }
  prop('terrace',0,0,false)
  prop('skyline',0,0,false);prop('lamp',0,0);prop('tower',-2,0,false);prop('coach',8,1,false)
  use(7,1,'系泊锁链','南边的龙首马车用铁链锁住。AC 19，10 HP，盗贼工具 DC 17。')
  for(let i=0;i<8;i++)npc(i<2?'noble':'civilian','候车旅客',i%4-2,i<4?-2:2)
  site(103,34,'T3–T4 · 高层公寓',8,0,10)
  // Last quarter turn of the exterior staircase at the apartment landing.
  for(let i=0;i<10;i++){
    const a=i*Math.PI/18
    const x=-1-Math.round(6*Math.cos(a)),z=-6+Math.round(6*Math.sin(a))
    rect(x,z,2,2,2,(9-i)*.15)
    prop('step',x,z,false,{angle:a})
  }
  rect(0,0,9,1,0);rect(8,0,3,3,0);prop('spiral',10,1)
  rect(8,4,3,6,4);rect(0,2,7,4,4);rect(0,7,7,3,4)
  door(9,3,'T4a 工作室',true);door(2,1,'T4b 公寓门',true);door(2,6,'T4c 卧室')
  npc('civilian','玛蒂莎·库兰德拉',9,5,false,{creatureType:'人类魔匠师',hp:9,max:9,stats:[8,11,10,15,13,10]});prop('bed',9,9);prop('table',8,5)
  row('shelf',3,2,3);row('couch',5,3,2,0,1);prop('bar',1,4)
  for(const [x,z] of [[6,3],[6,4],[0,5],[1,5]])npc('kenku','天狗扒手',x,z,true,{concealed:true,stealth:13})
  prop('fire',3,8);prop('bed',6,8,false);npc('gnoll','努尔',2,8,true)
  const sergeant=npc('veteran','杰曼·维尔罗伊',6,8,false,{hp:5,conditions:{restrained:true,unconscious:true}})
  use(5,8,'染血的绳索','床垫上的警长仍有呼吸。',{action:'rescue',release:sergeant})
  use(3,9,'火盆旁的纸张','前往沃洛特的闪电列车收据，以及旧萨恩战铸工人的名单与住址。')
  site(45,67,'T3、T5 · 下层公寓',8,3,11)
  rect(0,1,6,6,4);rect(0,8,6,3,4);rect(7,1,4,3,0);rect(7,5,4,6,4)
  door(6,3,'西公寓',true);door(4,7,'卧室');door(9,4,'南公寓',true)
  prop('spiral',8,1);prop('table',4,2);prop('bed',5,9);prop('bed',10,9);row('bar',0,6,3)
  rect(11,2,7,3,0);rect(12,-1,1,9,0);row('rail',13,2,5,1,0,false);row('rail',13,4,5,1,0,false)
  npc('harpy','达斯克鸟妖',16,3,true,{fly:40});npc('civilian','过桥行人',14,2)
  site(45,67,'T6–T10 · 天空桥与藏身处',13,3,12)
  rect(18,3,6,2,0);rect(25,3,3,3,7);rect(18,6,5,6,4);rect(24,7,4,5,2)
  door(24,3,'升降机门');door(19,5,'暗门',false,true);door(23,8,'审讯室')
  prop('arches',15,3,false)
  prop('graffiti',21,3,false);prop('lift',26,4,false);prop('bed',22,6);prop('table',19,9)
  npc('shifter','巴特拉姆',19,6,true);npc('worg','座狼',21,9,true,{speed:50})
  const spy=npc('spy','科林·德尔马科',26,9,false,{...captive,hp:10,size:1})
  prop('chair',26,9,false);use(25,9,'椅背绳结','蒙着头的半身人在呻吟。',{action:'rescue',release:spy})
  site(4,92,'T10–T13 · 站厅与商铺',36,2,13)
  rect(31,0,8,7,10);rect(40,0,3,3,7);door(39,1,'T10 站厅升降机');prop('lift',41,1,false)
  rect(27,0,3,6,4);door(30,1,'T11 小卖部');row('shelf',27,1,4,0,1);npc('kenku','古蒂',28,3)
  use(29,3,'萨恩探事报','报摊上的天狗扶了扶眼镜，模仿着不同客人的声音。')
  rect(20,7,6,4,4);door(26,7,'T12 售票亭',true);row('bar',25,8,3,0,1);npc('civilian','售票员',24,9)
  prop('chest',21,9);rect(13,7,6,4,0);door(12,9,'T13 浴室');row('stall',13,7,6);prop('crystal',16,10)
  site(4,92,'T14 · 闪电列车站台',34,8,14)
  rect(4,8,8,6,0);rect(4,12,38,2,0);rect(27,7,15,7,0);rect(42,8,7,2,0);rect(47,5,2,4,0)
  prop('clock',35,7,false)
  for(const x of [32,36])row('step',x,7,2,0,1,false)
  for(const x of [5,16,21,39])row('couch',x,12,3)
  for(let i=0;i<6;i++)npc('bandit','达斯克匪徒 '+(i+1),28+i*2,11,true)
  for(let i=0;i<10;i++)npc(i<2?'noble':'civilian','旅客',i+28,9)
  npc('civilian','列车员',40,13);npc('gnoll','搬运工克拉斯',10,12)
  for(let x=0;x<52;x++){
    tile(x,15,7,-.65)
    tiles.get((X+x)+','+(Z+15)).walkable=false
    prop('track',x,15,false)
    if(x%8===4)prop('car',x,15,false)
  }
  use(34,13,'即将发车','五轮内跳车，运动 DC 10。失败受 1d6 钝击并倒地。')
  site(4,125,'闪电列车 · 货厢至驾驶室',3,2,15)
  const cars=['货物','统舱','卧铺乙','卧铺甲','标准乙','标准甲','餐厅','餐车','头等','驾驶室']
  for(const [i,name] of cars.entries()){
    const a=i*9
    prop('undercarriage',a+4,2,false)
    rect(a,0,8,5,i===8?12:i===9?7:4)
    if(i<9)tile(a+8,2,7)
    for(const z of [0,4])row('rail',a,z,8,1,0,false)
    for(const dx of [0,7])for(const z of [0,4])prop('lamp',a+dx,z)
    npc('civilian',name+'乘务员',a+1,1)
    for(const dx of [3,5])for(const z of [1,3]){
      if(i===8)continue
      prop(['crate','chair','bed','bed','couch','couch','table','bar','couch','panel'][i],a+dx,z)
    }
  }
  site(4,125,'头等包厢 · 加拉',73,2,16)
  prop('couch',77,1);prop('table',75,1);prop('chest',78,3)
  npc('garra','加拉',76,2,true,{size:3});npc('sprite','洛特',78,1,true,{size:0,fly:40,conditions:{invisible:true}})
  use(78,2,'加拉的箱子','五十磅重，铜锁上有细密的划痕。钥匙、盗贼工具 DC 13 或运动 DC 15。',{action:'relicChest',pickDC:13,dc:15,check:'运动'})
  site(4,139,'列车车顶 · 追逐',73,2,17)
  for(let i=0;i<10;i++){
    rect(i*9,0,8,5,15);if(i<9)tile(i*9+8,2,7)
    for(const z of [0,4])row('rail',i*9,z,8,1,0,false)
    prop('vent',i*9+4,1)
  }
  // Build opaque perimeter cells only around enclosed rooms.
  const walls=new Map()
  for(const t of tiles.values()){
    const {x,z,zone}=t
    if([1,4,6,7,8,16].includes(zone)||zone===2&&z>=15||zone===10&&x>=57&&x<=62||zone===13&&z>=105)continue
    for(const [a,b] of [[x-1,z],[x+1,z],[x,z-1],[x,z+1]]){
      const k=a+','+b
      if(!tiles.has(k))walls.set(k,{x:a,z:b,zone})
    }
  }
  for(const {x,z,zone} of walls.values()){
    objects.push({id:'edge'+objects.length,type:'terrain',x,z,surface:'r2',walkable:false,zone})
    objects.push({id:'wall'+objects.length,type:'prop',x,z,kind:'wall',material:zone===2?11:zone===14?15:1,cover:9,collision:{move:true,sight:true}})
  }
  return {version:1,title:relicTitle,relics:true,cave:true,daylight:true,center:[12,13],markers,objects:[...tiles.values(),...objects],
    colors:[0x938878,0xb19a77,0x434656,0x695f51,0x966742,0x532f23,0xa88545,0x484a50,0x80674f,0x48403c,0xd5c7b2,0x9f624a,0x813e37,0x47706b,0xd2bb8a,0x4e7975].reduce((m,c,i)=>({...m,['r'+i]:c}),{})}
}

// Traverse only reachable cells on the destination side of closed doors.
export function relocate(site,group,units,floor,props){
  if(!group.length)return '没有可转移的角色'
  const blocked=new Set(props.filter(p=>p.collision?.move).map(p=>p.x+','+p.z))
  const cells=(x,z,u)=>u.size===3?[[x,z],[x+1,z],[x,z+1],[x+1,z+1]]:[[x,z]]
  const taken=new Set(units.filter(u=>!u.gone&&!group.includes(u)).flatMap(u=>cells(u.x,u.z,u).map(String)))
  const queue=[[site.x,site.z]],seen=new Set(),places=[]
  for(const [x,z] of queue){
    const key=x+','+z
    if(seen.has(key)||blocked.has(key)||!floor.has(key)||Math.hypot(x-site.x,z-site.z)>6)continue
    seen.add(key)
    const body=cells(x,z,group[places.length]).map(String)
    if(body.every(k=>floor.has(k)&&!blocked.has(k)&&!taken.has(k))){
      places.push({x,z});body.forEach(k=>taken.add(k))
      if(places.length===group.length)break
    }
    queue.push([x+1,z],[x-1,z],[x,z+1],[x,z-1])
  }
  if(places.length!==group.length)return '目标附近空间不足'
  group.forEach((u,i)=>Object.assign(u,places[i],{altitude:0,climbing:false}))
}
