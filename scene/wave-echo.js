const step=36
const grid=(x,z)=>({x:Math.round(x/step),z:Math.round(z/step)})
const key=({x,z})=>x+','+z
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
const points=text=>text.trim().split(/\s+/).map(pair=>pair.split(',').map(Number))
function inside(x,z,poly){
  let hit=false
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [a,b]=poly[i],[c,d]=poly[j]
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit
  }
  return hit
}

export function waveEcho(){
  const tiles=new Map(),objects=[]
  function tile(x,z,surface,height=0,walkable=true){
    const pos={x,z},id='tile:'+x+':'+z
    tiles.set(key(pos),{id,type:'terrain',...pos,surface,height,walkable})
  }
  function area(outline,surface='rock',height=0,walkable=true){
    const poly=points(outline)
    for(let z=2;z<99;z++)for(let x=2;x<74;x++){
      if(inside(x*step,z*step,poly))tile(x,z,surface,typeof height==='function'?height(x*step,z*step):height,walkable)
    }
  }
  function room(x,z,right,bottom,height=0){
    area(`${x},${z} ${right},${z} ${right},${bottom} ${x},${bottom}`,'flagstone',height)
  }
  function path(line,width=33,surface='rock',height=0){
    const coords=points(line)
    for(let i=1;i<coords.length;i++){
      const [a,b]=coords[i-1],[c,d]=coords[i],dx=c-a,dz=d-b
      for(let z=Math.floor((Math.min(b,d)-width)/step);z<=(Math.max(b,d)+width)/step;z++)
        for(let x=Math.floor((Math.min(a,c)-width)/step);x<=(Math.max(a,c)+width)/step;x++){
          const t=clamp(((x*step-a)*dx+(z*step-b)*dz)/(dx*dx+dz*dz),0,1)
          if(Math.hypot(x*step-a-dx*t,z*step-b-dz*t)<=width)
            tile(x,z,surface,typeof height==='function'?height(x*step,z*step):height)
        }
    }
  }
  // Each coordinate is measured on the supplied plan. Two cells ~= one printed square.
  area('224,2650 402,2575 534,2640 570,2544 713,2500 832,2590 882,2740 795,2840 848,2930 752,2958 795,3052 640,3070 545,3024 472,3100 365,3057 410,2955 360,2860 280,2770')
  path('460,3050 398,3130 298,3230 231,3330 96,3422',44)
  area('568,2564 698,2516 794,2570 867,2778 772,2810 709,2690 568,2660','pit',-4)
  path('580,2738 616,2695 652,2650',34,'stairs',(_x,z)=>clamp((z-2650)/22-4,-4,0))
  // 2: cut mine passages and loops, with the western approach to the pool.
  for(const line of ['598,2572 531,2380 495,2375 363,2030 349,1780 371,1460',
    '531,2380 265,2380 265,2304 173,2304','265,2380 265,2457',
    '531,2380 710,2380 710,2090','710,2250 980,2250 980,2380 899,2380',
    '710,2250 1139,2250 1139,2530','365,2030 555,2030 555,1745',
    '555,1874 778,1874 778,2090','220,1606 192,1867 350,1867',
    '236,2090 1139,2090 1139,2160 1294,2160','560,2090 560,2260',
    '850,2090 850,2240','918,2090 918,1770','1065,2090 1065,1933',
    '1065,2770 1065,2530 913,2530','1065,2530 1715,2530']){
    path(line,35,'mine',(x,z)=>x<900?clamp((z-2360)/53,0,4)*-1:0)
  }
  // 3–7: abandoned entrance and the worked stone rooms.
  area('892,2710 1046,2750 1240,2690 1348,2670 1480,2756 1660,2670 1665,2780 1500,2815 1460,2940 1368,2909 1248,2904 1120,2850 972,2817')
  path('790,2730 905,2774 1065,2789',40,'mine',(x)=>clamp((x-820)/34-4,-4,0))
  path('1361,2540 1361,2790 1435,2890 1435,3178',36)
  path('1284,3123 1580,3123',32,'flagstone')
  room(960,2930,1110,3150);room(1030,3010,1320,3210)
  room(1545,2930,1692,3210)
  room(1260,2050,1465,2415);room(1260,1980,1328,2052)
  path('1370,2370 1370,2528',35,'flagstone')
  area('1570,2258 1890,2200 1850,2280 1870,2330 1800,2360 1810,2425 1690,2425 1650,2330 1570,2350')
  room(1690,1980,1908,2200);path('1785,2170 1785,2255',28,'flagstone')
  path('1582,2528 1582,1918 1520,1840',35)
  // 8: luminous fungi and the narrow connection into the starry cavern.
  area('1840,2635 1940,2565 1965,2450 2030,2420 1955,2285 2002,2250 2090,2374 2180,2350 2210,2270 2310,2370 2430,2435 2420,2540 2570,2630 2420,2650 2398,2700 2525,2780 2470,2810 2330,2760 2240,2700 2160,2760 2100,2670 2030,2635','fungus')
  path('1640,2740 1730,2720 1840,2680 1940,2620',44)
  path('2220,2435 2252,2270 2262,2120',37)
  // 9: split-level cavern, with rock ramps at the two mapped staircases.
  area('685,1540 818,1500 856,1415 941,1350 1080,1340 1210,1450 1300,1400 1414,1540 1655,1570 1750,1560 1830,1640 1940,1730 1840,1840 1690,1920 1500,1940 1320,1915 1220,1830 1010,1785 905,1810 846,1750 755,1730 704,1670',
    'rock',(x,z)=>x<1140?(z>1615&&z<1700?clamp((1140-x)/55,0,2):2):x>1610?(z>1690&&z<1770?clamp((x-1610)/55,0,2):2):0)
  path('1290,1570 1290,1140',38,'stairs',(x,z)=>clamp((1510-z)/65,0,2))
  // 10–12: lakeshore, barracks and dry waterwheel channel.
  area('212,881 338,858 480,910 580,825 620,875 555,974 590,1034 570,1160 594,1228 574,1360 426,1420 398,1500 320,1487 225,1430 200,1340 172,1220 211,1130 215,1070 330,1020 275,996 215,970')
  area('235,902 350,868 464,914 553,853 568,887 519,968 572,1029 517,1105 509,1230 438,1301 348,1310 247,1368 221,1302 174,1240 212,1100 350,1040 300,990 235,960','water',-.48)
  path('563,1140 854,1140',34,'stairs')
  path('704,1315 704,751 980,763',35)
  room(812,1030,1180,1250);room(817,960,885,1030)
  path('1134,1138 1440,1138',34,'flagstone',2)
  area('1398,966 1360,894 1450,745 1530,751 1685,815 1655,1130 1818,1100 1840,1395 1650,1405 1620,1490 1450,1450 1388,1390 1388,1050','rock',2)
  path('1707,1630 1707,1370',38,'stairs',(x,z)=>clamp((1550-z)/57,0,2))
  path('1510,622 1510,942 1690,1127 1895,1127 2122,911',36,'channel',1)
  path('1720,1290 2040,1290 2040,1360 2160,1360',42,'rock',2)
  // 13–15: independent roofless stone buildings, with traversable lanes around them.
  area('1980,1960 2002,1870 2120,1810 2115,1710 2070,1670 2110,1550 2070,1450 2120,1360 2080,1300 2167,1177 2230,1150 2250,1200 2362,1170 2420,1090 2510,1200 2470,1240 2580,1395 2560,1660 2572,1902 2470,1920 2420,2000 2330,2120 2190,2170 2085,2150 2040,2110',
    'star',(x,z)=>clamp((1835-z)/73,0,2))
  // Remove the building shells; openings are added afterwards.
  area('2260,1315 2400,1315 2400,1245 2580,1245 2580,1630 2260,1630','masonry',2,false)
  room(2293,1342,2400,1595,2);room(2380,1405,2550,1595,2);room(2435,1279,2550,1372,2)
  path('2225,1507 2320,1507',31,'flagstone',2)
  path('2379,1296 2460,1296',24,'flagstone',2)
  path('2505,1350 2505,1450',24,'flagstone',2)
  area('2328,1890 2585,1890 2585,2264 2400,2264 2400,2203 2328,2203','masonry',0,false)
  room(2364,1928,2550,2180);room(2430,2220,2550,2264)
  path('2270,2015 2400,2015',31,'flagstone')
  path('2508,2136 2508,2240',39,'flagstone')
  // 16–18: coastal ledge, old stream bed and the real four-cell-deep rift.
  area('1840,490 2010,462 2140,344 2180,256 2080,230 2010,203 1960,99 2650,99 2650,625 2540,610 2445,462 2350,575 2328,710 2265,820 2295,915 2150,950 2025,922 1910,830 1870,690 1780,620','water',-1)
  path('1810,552 1820,619 1890,686 1860,777 1910,853 1993,934 2160,965 2320,961 2460,987 2438,1146',42,'ledge',(x,z)=>z>990?clamp((1150-z)/75+2,2,3):3)
  area('2132,472 2248,414 2362,347 2400,378 2295,482 2300,572 2230,621 2190,565','rock',3,false)
  path('1760,534 1670,509 1604,368 1520,301 1425,301 1350,381 1260,406',42)
  path('1740,532 1800,559 1830,610',39,'stairs',(x)=>clamp((x-1740)/38,0,3))
  area('1000,390 1090,276 1190,199 1288,198 1315,319 1325,430 1240,546 1290,690 1200,820 1130,927 1050,883 1010,853 925,842 850,763 870,663 824,627 894,534 926,426')
  area('1168,212 1260,194 1288,308 1260,459 1220,559 1330,555 1290,667 1225,740 1161,870 1106,898 1050,766 1031,645 1087,490 1094,340',
    'pit',-4)
  path('1225,244 1185,400 1175,531 1130,631 1045,633 873,660 732,607 634,676 582,850',31,'stream',(x)=>x>1060?-4:x<885?-.42:clamp((1050-x)/48-3.5,-4,-.42))
  path('978,743 1040,745 1122,743',35,'stairs',(x)=>clamp((1015-x)/24,-4,0))
  path('1187,645 1298,631 1510,631',34,'channel',1)
  // 19–20: pillar hall and the locked priest's chamber.
  room(155,229,515,665,2);room(522,229,668,441,2);room(658,300,741,442,2)
  path('324,612 342,776 894,776',34,'flagstone',(x,z)=>clamp((772-z)/58,0,2))
  path('180,776 342,776',34,'flagstone')
  path('473,482 778,482 778,417 970,417',34,'stairs',(x)=>clamp((936-x)/58,0,2))
  path('646,417 646,480',24,'flagstone',2)

  function prop(id,kind,px,pz,cover=0,extra={}){
    const pos=grid(px,pz)
    if(!tiles.has(key(pos)))throw Error('Prop outside cave '+id)
    objects.push({id,type:'prop',kind,...pos,cover,
      ...(cover?{collision:{move:true,sight:cover===9},wallHeight:cover===9?25:5}:{}),...extra})
  }
  function use(id,name,px,pz,extra={}){
    const pos=grid(px,pz)
    if(!tiles.has(key(pos)))throw Error('Interaction outside cave '+id)
    objects.push({id,type:'interaction',...pos,name,text:'互动占位。',action:'inspect',...extra})
  }
  function door(id,name,px,pz,axis,extra={}){
    use(id,name,px,pz,{action:'door',...extra})
    const pos=grid(px,pz),alongX=axis==='x'
    for(const offset of [-1,0,1]){
      const x=pos.x+(alongX?offset:0),z=pos.z+(alongX?0:offset)
      if(!tiles.get(key({x,z}))?.walkable)continue
      prop(id+':'+(offset+1),'door',x*step,z*step,9,{gate:id,axis,wallHeight:60})
    }
  }
  door('guard-door','警卫室门',1332,3132,'z')
  door('assay-door','试金师门',1548,3132,'z')
  door('south-door','南营房门',1368,2412,'x')
  door('south-west-door','南营房西门',1260,2160,'z')
  door('store-door','储物间门',1800,2196,'x')
  door('north-west-door','北营房西门',828,1152,'z')
  door('north-east-door','北营房路障',1188,1152,'z',{dc:20})
  door('quarters-door','法师居所烧焦的门',2340,2016,'z',{dc:15})
  door('quarters-back','法师居所后门',2508,2196,'x')
  door('forge-door','工坊西门',2268,1512,'z',{open:true})
  door('forge-north','工坊北门',2412,1296,'z',{dc:15})
  door('forge-inner','工坊内门',2520,1404,'x')
  door('temple-door','神庙正门',324,684,'x')
  door('prison-door','牢门',648,432,'x',{dc:15,stat:1,tool:'tools',unlock:'prison-key'})
  use('entrance-rope','入口绳索',612,2700,{action:'inspect',text:'通往下层矿道。沿绳索标出的路线移动。'})
  use('camp','矿工补给',468,2808,{action:'torch',text:'可领取一支点燃的火把。'})
  use('tharden','萨登的遗体',504,2772)
  use('stride-boots','跑跳之靴',540,2772,{item:'caveBoots'})
  use('mine-face','半挖掘的矿面',540,1728)
  use('old-relief','矿工浮雕',1296,2772)
  use('old-lantern','黄铜灯笼',1332,2736)
  use('guards-bones','散落骸骨',1116,3096)
  use('assay-scales','试金秤',1656,3060)
  use('pay-chest','上锁的付款箱',1620,2988,{item:'gold',count:90,dc:20,stat:1,tool:'tools'})
  use('south-brazier','南营房火盆',1368,2268)
  use('store-rest','安全休息点',1800,2124,{action:'rest'})
  use('spore-bed','真菌毯',2196,2520,{action:'hazard',text:'毒孢子 · 体质豁免 DC 11。'})
  use('hall-table','宴会长桌',1404,1728)
  use('hall-steps','高台阶梯',1080,1656)
  use('pool-bones','水下骨骸',432,1188,{discovery:{skill:'察觉',dc:12,group:'pool'}})
  use('missile-wand','魔法飞弹魔杖',396,1188,{item:'caveWand',discovery:{skill:'察觉',dc:12,group:'pool'}})
  use('north-brazier','北营房火盆',1008,1116)
  use('vitality','活力药水',1116,1188,{item:'caveVitality',guard:'bugbear11-1'})
  use('smelter','高炉',1548,1296)
  use('wheel','水车与风箱',1548,1044)
  use('star-crystal','星光矿晶',2196,1632)
  use('mormesk-talk','与墨梅斯克交涉',2448,1980,{action:'talk',dc:10,stat:5,check:'游说'})
  use('charred-chest','烧焦的铁箱',2520,2124,{item:'gold',count:50})
  use('secret-map','典籍中的地图',2448,2124,{item:'caveMap',discovery:{skill:'察觉',dc:12}})
  use('spectator-talk','与观察者眼魔交涉',2376,1476,{action:'talk',dc:15,stat:5,check:'欺瞒',release:'spectator'})
  use('forge','绿焰火盆',2412,1512,{action:'inspect',text:'附魔交互占位 · 奥秘 DC 15。'})
  use('lightbringer','光明使者',2448,1584,{item:'caveLightbringer',guard:'spectator'})
  use('dragonguard','龙之守护',2520,1584,{item:'caveDragonguard',guard:'spectator'})
  use('surge','浪涌岩架',2160,972,{text:'浪涌和水位由主持人裁定。'})
  use('old-stream','古河床',1494,302)
  use('rift-rope','裂谷绳索',1044,756,{text:'沿绳索标出的路线可下到谷底。'})
  use('rift-loot','食人魔力量护手',1116,756,{item:'caveGauntlets',discovery:{skill:'察觉',dc:20}})
  use('temple-statue','杜马松雕像',324,288,{action:'trap',dc:10,stat:0})
  use('temple-notes','黑蜘蛛的记录',216,468)
  use('temple-loot','桌上的钱袋',252,468,{item:'gold',count:130})
  use('prison-key','锻砧形铁钥匙',288,432,{item:'caveKey',guard:'nezznar'})
  use('nundro-rescue','解开南卓的绳索',648,324,{action:'rescue',release:'nundro'})

  const fittings=[
    ['stalagmite',5,[[456,2700],[720,2880],[648,2988],[792,1656],[1080,1548],[2052,2484],[2304,2592]]],
    ['barrel',2,[[1728,2016],[1728,2052],[1728,2088],[1872,2016],[1872,2052],[1872,2088],[1788,2160]]],
    ['bunk',2,[[1440,2088],[1440,2160],[1296,2232],[1296,2304],[1296,2376],[1440,2376],[864,1080],[900,1224],[1116,1224],[2532,2160],[576,252]]],
    ['bench',2,[[1008,3060],[1044,3096],[1656,3060],[1656,3096],[1332,1620],[1368,1620],[1404,1620],[1440,1620],[1332,1728],[1368,1728],[1404,1728],[1440,1728],[1800,1728],[2304,1368],[2520,1584],[216,468]]],
    ['rubble',2,[[252,792],[1062,1980],[936,2520],[1440,3168],[1044,3132],[2484,1944],[576,2088]]],
    ['mushroom',0,[[2016,2484],[2088,2448],[2160,2484],[2196,2520],[2232,2520],[2268,2520],[2412,2700],[2448,2736],[2016,2340]]],
    ['crystal',0,[[2160,1548],[2196,1632],[2232,1692],[2088,1944],[2232,1872],[2268,2088],[2448,1728]]],
    ['pillar',9,[[180,270],[486,270],[180,414],[486,414],[180,558],[486,558]]],
    ['brazier',2,[[1368,2268],[1008,1116],[1260,1548],[1512,1872],[2412,1512],[576,396]]],
    ['chest',2,[[1620,2988],[2520,2124]]],
    ['rope',0,[[612,2700],[1044,756]]],
    ['statue',9,[[324,288]]],
    ['furnace',9,[[1548,1296]]],
    ['wheel',2,[[1548,1044]]]
  ]
  for(const [kind,cover,positions] of fittings)positions.forEach(([x,z],i)=>{if(tiles.has(key(grid(x,z))))prop(kind+':'+i,kind,x,z,cover)})
  function light(id,x,z,color,intensity,radius,bright){
    objects.push({id,type:'light',...grid(x,z),color,intensity,radius,bright,range:radius/5,y:2})
  }
  light('camp-light',486,2772,0xffb462,23,50,30)
  light('barracks-light',1008,1116,0xffa750,20,30,15)
  light('spore-light',2160,2520,0x81eb9c,28,50,50)
  light('star-light',2196,1836,0x95bafe,23,45,25)
  light('forge-light',2412,1512,0x6affbf,25,35,20)
  light('pit-light',1098,650,0x8aade9,18,30,12)
  light('temple-light',324,468,0xffac79,20,38,20)
  light('skull-light',1620,1224,0x91ff90,14,20,10)

  for(const [id,x,z] of [['sun',468,2844],['moon',504,2844],['dawn',468,2880],['grove',504,2880]])
    objects.push({id,type:'actor',template:id,...grid(x,z)})
  function mob(id,name,px,pz,hp,armor,stats,hit,die,add,extra={}){
    objects.push({id,type:'actor',name,...grid(px,pz),hp,max:hp,armor,stats,speed:30,dark:60,
      skills:['strike'],meleeAttack:{hit,die,add,normal:1,range:1},...extra})
  }
  const groups={
    jelly:['赭黄果冻',45,8,[15,6,14,2,6,1],4,6,2,{mini:'ooze',speed:10,blindsight:60}],
    stirge:['蚊蝠',2,14,[4,16,11,2,8,6],5,4,3,{mini:'bat',fly:40,altitude:15,concealed:true}],
    skeleton:['骷髅',13,13,[10,14,15,6,8,5],4,6,2,{mini:'skeleton',skills:['strike','shoot'],rangedAttack:{hit:4,die:6,add:2,normal:16,range:64}}],
    ghoul:['食尸鬼',22,12,[13,15,10,7,10,6],4,4,2,{mini:'undead'}],
    bugbear:['熊地精',27,16,[15,14,13,8,11,9],4,8,2,{mini:'brute'}],
    zombie:['矿工丧尸',22,8,[13,6,16,3,6,5],3,6,1,{mini:'undead',speed:20}],
    spider:['巨蜘蛛',26,14,[14,16,12,2,11,4],5,8,3,{mini:'spider',size:3}]
  }
  function pack(type,zone,locations){
    const [name,...stat]=groups[type]
    locations.forEach(([x,z],i)=>mob(type+zone+'-'+(i+1),name+' '+(i+1),x,z,...stat.slice(0,-1),{...stat.at(-1),encounter:zone}))
  }
  pack('jelly',2,[[756,2232]])
  pack('stirge',3,[[1116,2772],[1152,2772],[1188,2772],[1224,2772],[1260,2772],[1296,2808],[1332,2808],[1368,2808],[1404,2808],[1440,2808]])
  pack('skeleton',4,[[1008,2952],[1044,2988],[1080,3024],[1116,3050],[1152,3060],[1188,3060],[1224,3096],[1260,3096],[1188,3168]])
  pack('ghoul',6,[[1332,2124],[1368,2196],[1404,2304]])
  pack('ghoul',9,[[792,1584],[864,1584],[900,1620],[936,1656],[972,1692],[972,1584],[1044,1512]])
  pack('bugbear',11,[[864,1116],[900,1152],[936,1188],[1044,1188],[1116,1080]])
  pack('zombie',12,[[1440,1160],[1476,1224],[1476,1368],[1512,1404],[1584,1404],[1620,1368],[1692,1296],[1764,1332]])
  mob('flameskull','燃焰之颅',1620,1224,40,13,[1,17,14,16,10,11],5,6,3,{encounter:12,mini:'skull',fly:40,altitude:10,skills:['shoot'],rangedAttack:{hit:5,die:6,add:3,normal:12,range:12}})
  mob('mormesk','缚灵·墨梅斯克',2484,1980,67,13,[6,16,16,12,14,15],6,8,3,{encounter:14,mini:'wraith',fly:60,altitude:5})
  mob('spectator','观察者眼魔',2448,1468,39,14,[8,14,14,13,14,11],4,6,2,{encounter:15,mini:'eye',fly:30,altitude:5,skills:['strike','shoot'],rangedAttack:{hit:4,die:6,add:2,normal:18,range:18}})
  pack('bugbear',18,[[972,792],[1116,708],[1152,672]])
  mob('vhalak','瓦拉克（卓尔）',972,720,52,14,[11,18,14,11,12,14],6,6,4,{mini:'drow',encounter:18})
  pack('bugbear',19,[[252,432],[252,504]])
  pack('spider',19,[[216,288],[396,288],[216,540],[396,540]])
  mob('nezznar','黑蜘蛛·涅兹纳尔',288,468,27,11,[9,13,10,16,14,13],5,6,3,{mini:'drow',encounter:19,skills:['strike','shoot'],rangedAttack:{hit:5,die:6,add:3,normal:12,range:24}})
  mob('nundro','南卓·寻岩者',612,324,4,10,[10,10,10,10,10,10],2,4,0,{mini:'civilian',teamId:'party',conditions:{unconscious:true,restrained:true}})
  // Rock or masonry faces sit on the first solid cell outside the excavated space.
  const walls=[]
  for(const cell of tiles.values())if(cell.walkable){
    for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1]]){
      const x=cell.x+dx,z=cell.z+dz,k=key({x,z}),neighbour=tiles.get(k)
      if(neighbour&&neighbour.surface!=='masonry')continue
      tile(x,z,neighbour?'masonry':'wall',cell.height,false)
      walls.push({x,z})
    }
  }
  for(const {x,z} of new Map(walls.map(pos=>[key(pos),pos])).values())
    prop('wall:'+x+':'+z,tiles.get(key({x,z})).surface,x*step,z*step,9,{wallHeight:60})
  const markers=[
    [630,2820,'入口营地'],[704,2230,'矿道'],[1360,2820,'旧入口'],[1140,3105,'旧警卫室'],[1620,3024,'试金师办公室'],
    [1368,2304,'南部营房'],[1740,2310,'储物间'],[2030,2530,'真菌洞窟'],[1440,1840,'大洞窟'],[410,1140,'黑水池'],
    [950,1150,'北部营房'],[1740,1290,'冶炼洞窟'],[2230,1850,'星光洞窟'],[2450,2020,'法师居所'],[2400,1540,'法术工坊'],
    [2080,700,'轰鸣洞窟'],[1350,370,'古河床'],[1000,770,'崩塌洞窟'],[340,460,'杜马松神庙'],[630,340,'祭司居所']
  ].map(([x,z,name],i)=>({...grid(x,z),name,number:i+1}))
  return {markers,id:'wave-echo',version:1,title:'回声洞',center:[14,79],cave:true,daylight:false,
    colors:{rock:0x667078,mine:0x535c61,flagstone:0x8b8173,wall:0x222832,masonry:0x41404a,pit:0x45415a,
      water:0x276b83,stream:0x4b8191,channel:0x514f49,stairs:0x8a7b68,ledge:0x686b7d,fungus:0x577361,star:0x4f5774},
    objects:[...tiles.values(),...objects]}
}
