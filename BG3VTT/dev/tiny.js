import {nilbogFeatures} from '../rules.js'
export function tiny(){
  const objects=Array.from({length:19*13},(_,i)=>{
    const x=i%19,z=Math.floor(i/19)
    return {id:'tile:'+x+':'+z,type:'terrain',x,z,surface:(x+z)%2?'slate':'stone',walkable:true}
  })
  const add=(id,x,z,fields,condition,source=true)=>objects.push({id,type:'actor',x,z,...fields,conditions:condition?{[condition]:source}:{}})
  add('sun',3,3,{template:'sun',tremor:60})
  add('imp',5,3,{template:'imp'},'poisoned')
  add('moon',2,5,{template:'moon'},'exhaustion',1)
  add('dawn',3,5,{template:'dawn'},'deafened')
  add('grove',4,5,{template:'grove'},'invisible')
  add('nilbog',12,3,{name:'林布哥',hp:7,max:7,armor:13,dark:60,...nilbogFeatures,stats:[8,14,10,10,8,15],dummy:true})
  add('wyrm',14,8,{name:'绿龙雏龙',hp:38,max:38,armor:17,stats:[15,12,13,14,10,13],speed:30,fly:60,altitude:10,dark:60,blindsight:10,skills:['strike'],meleeAttack:{hit:4,die:10,add:2,normal:1,range:1}})
  add('ogre',10,2,{name:'岩甲食人魔',size:3,hp:59,max:59,armor:11,speed:40,stats:[19,8,16,5,7,7],skills:['strike'],meleeAttack:{hit:6,die:12,add:4,normal:1,range:1}})
  const demos=[['blinded',9,2],['charmed',11,5,'moon'],['frightened',14,3,'sun'],['grappled',12,5,'g2'],
    ['incapacitated',16,5],['paralyzed',3,9],['petrified',5,10],['prone',7,9],
    ['restrained',10,10],['stunned',12,9],['unconscious',16,10]]
  demos.forEach(([condition,x,z,source],i)=>add('g'+(i+1),x,z,{name:'地精 '+(i+1),goblin:true,hp:10,max:10,armor:15,dark:60,stealthBonus:6,stats:[8,15,10,10,8,8],skills:['strike','shoot','slip','sneak']},condition,source))
  function wall(id,x,z,cover){
    objects.push({id,type:'prop',x,z,cover,wallHeight:cover===9?12:5,collision:{move:true,sight:cover===9}})
  }
  wall('crate',4,4,9)
  for(const z of [1,2,3,4,7,8])wall('west-'+z,7,z,9)
  for(const x of [8,9,10,13,14,15])wall('south-'+x,x,7,9)
  for(const x of [3,4,10,11,15])wall('half-'+x,x,6,2)
  for(const x of [5,6,12,13,16])wall('high-'+x,x,6,5)
  objects.push({id:'lamp',type:'light',x:4,z:2,color:0xffb654,intensity:7,radius:20,bright:10},
    {id:'case',type:'interaction',item:'case',name:'地图匣',x:2,z:3})
  return {version:1,title:'战术训练场',center:[9,6],daylight:true,colors:{stone:0x59636b,slate:0x4d5861},objects}
}
