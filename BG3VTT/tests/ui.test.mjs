import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {skills,cast} from '../rules.js'
import {traits} from '../book.js'
import {items,panels} from '../public/game.js'
import {icons} from '../public/icons.js'

test('Every action, feature, item and hero has local artwork',()=>{
  const keys=[...Object.keys(skills),...Object.keys(items),...panels.map(([id])=>id),
    ...Object.values(traits).flat().map(([name])=>name)]
  for(const [id,hero] of Object.entries(cast))if(traits[hero.title])keys.push(id,'face_'+id)
  for(const key of keys)assert.ok(icons[key],key)
  const frames=[...readFileSync(new URL('../public/style.css',import.meta.url),'utf8').matchAll(/url\(\.\/ui\/([^)]+)\.png\)/g)].map(m=>m[1])
  for(const id of new Set([...Object.values(icons),...frames])){
    const file=readFileSync(new URL('../public/ui/'+encodeURIComponent(id)+'.png',import.meta.url))
    assert.equal(file.readUInt32BE(),0x89504e47,id)
  }
})
import {weaponChance} from '../public/chance.js'
import {createRoom} from '../engine.js'
import {statusList} from '../public/status.js'
import {groups} from '../public/deck.js'
import {nativeIcons} from '../public/native.js'
test('native CSS, placeholder and skill resources resolve',()=>{
  for(const k of Object.values(nativeIcons))assert.ok(readFileSync(new URL('../public/ui/'+k+'.png',import.meta.url)).length>70,k)
  for(const file of ['native.css','hud.css','folio.css']){
    const css=readFileSync(new URL('../public/'+file,import.meta.url),'utf8')
    for(const [,name] of css.matchAll(/url\(["']?(?:\.\/)?ui\/([^"')]+)/g))assert.ok(readFileSync(new URL('../public/ui/'+name,import.meta.url)).length>70,name)
  }
})
test('d20 probabilities include natural rolls, cancellation, cover, range and Bless',()=>{
  const a={...cast.sun,hero:true,x:0,z:0},t={x:1,z:0,armor:16}
  const chance=(m,c=0)=>weaponChance(a,t,false,m,c)
  assert.deepEqual(chance({}),{percent:50,edge:0})
  assert.deepEqual(chance({adv:true}),{percent:75,edge:1})
  assert.deepEqual(chance({dis:true}),{percent:25,edge:-1})
  assert.equal(chance({adv:true,dis:true},2).percent,40)
  assert.equal(chance({},9),null)
  a.bless='dawn'
  assert.equal(chance({}).percent,63)
  t.armor=100
  assert.equal(chance({}).percent,5)
  t.armor=0
  assert.equal(chance({}).percent,95)
  t.x=9
  assert.equal(chance({}),null)
  assert.equal(weaponChance(a,t,true,{},0).edge,-1)
})
test('only the controlling seat can change reactions and request a private weapon preview',t=>{
 const log=[]
 const room=createRoom({persist(){},send(id,p){log.push([id,p])}})
 t.after(()=>room.close())
 room.join('gm',true);room.join('p',false)
 room.receive('p',{op:'choose',to:'sun'})
 const state=log.filter(([id,p])=>id==='p'&&p.state).at(-1)[1].state
 const a=state.units.find(u=>u.id==='sun')
 const [general,spells,bag]=groups(a)
 assert.ok(general.includes('strike')&&!general.includes('lay')&&spells.includes('lay')&&bag.includes('potion'))
 room.receive('p',{op:'reactionPref',id:'moon',skill:'oa',value:'auto'})
 assert.ok(log.at(-1)[1].error)
 room.receive('p',{op:'reactionPref',id:'sun',skill:'oa',value:'off'})
 assert.equal(log.at(-1)[1].state.units.find(u=>u.id==='sun').reactionPrefs.oa,'off')
 const aim={op:'aim',request:1,id:'sun',skill:'shoot',to:'moon'}
 log.length=0
 room.receive('p',aim)
 assert.equal(log.length,1);assert.equal(log[0][0],'p')
 assert.ok(log[0][1].chance)
 room.receive('p',{...aim,id:'moon',to:'sun'})
 assert.deepEqual(log.at(-1),['p',{aim:1,chance:null}])
 room.receive('p',{...aim,to:'unavailable'})
 assert.deepEqual(log.at(-1),['p',{aim:1,chance:null}])
})
test('status countdown follows the concentrating caster',()=>{
 const a={id:'sun',bless:'dawn'},b={id:'dawn',focusTurns:7,focusSpell:'bless'}
 assert.equal(statusList(a,{skills},[a,b]).find(x=>x.icon==='bless').turns,7)
})

import {defaultAttack} from '../public/game.js'
function pair(t,hero='sun'){
 const log=[]
 const r=createRoom({persist(){},send(id,p){log.push([id,p])}})
 t.after(()=>r.close())
 r.join('gm',true);r.join('p',false)
 r.receive('p',{op:'choose',to:hero})
 return (op,data={},user='p')=>{
   log.length=0;r.receive(user,{op,id:hero,...data})
   const result=log.find(([id,p])=>id===user&&(p.state||p.error))?.[1]
   assert.ok(result)
   if(result.state)assert.deepEqual(log.filter(([,p])=>p.state).map(([id])=>id).sort(),['gm','p'])
   return result
 }
}
test('environment turns, legal jumps and climbing spend movement on both clients',t=>{
 const send=pair(t)
 const start=send('world').state
 assert.equal(start.turn,'sun')
 assert.ok(start.worldTurns)
 assert.ok(send('jump',{x:5,z:3}).error)
 const after=send('jump',{x:3,z:2}).state
 assert.equal(after.moves,start.moves-1)
 assert.equal(after.minor,false)
 assert.ok(send('jump',{x:5,z:2}).error)
 assert.equal(send('climb',{x:3,z:3}).state.moves,after.moves-2)
 assert.equal(send('world').state.turn,null)
 const wall=send('climb',{x:4,z:4}).state
 assert.equal(wall.units.find(u=>u.id==='sun').altitude,12)
 assert.ok(send('move',{x:6,z:4}).error)
 assert.equal(send('climb',{x:3,z:3}).state.units.find(u=>u.id==='sun').altitude,0)
})
test('slot capacity requires GM, higher spells pay once and validate targets',t=>{
 const send=pair(t,'moon')
 assert.ok(send('slotCapacity',{rank:2,value:4}).error)
 assert.ok(send('slotCapacity',{rank:2,value:1},'gm').state)
 const cast={to:'moon',skill:'falseLife',rank:2}
 assert.ok(send('skill',{...cast,rank:2.5}).error)
 assert.ok(send('skill',{...cast,skill:'missile',picks:Array(5).fill('moon')}).error)
 const mage=send('skill',cast).state.units.find(u=>u.id==='moon')
 assert.equal(mage.slots,2)
 assert.equal(mage.higher[2],0)
 assert.ok(mage.temp>=11&&mage.temp<=17)
 assert.ok(send('skill',cast).error)
})
test('monster previews follow the selected weapon group',t=>{
 const send=pair(t)
 const g=send('weapon',{id:'g1',value:'ranged'},'gm').state.units.find(u=>u.id==='g1')
 assert.equal(defaultAttack(g),'shoot')
 assert.equal(defaultAttack({...g,weapon:null}),'strike')
})

test('PHB 2024 multi-target confirmation allows a nonempty subset',t=>{
 const send=pair(t,'moon')
 assert.ok(send('skill',{to:'imp',skill:'missile',rank:1,picks:[]}).error)
 const r=send('castPath',{to:'imp',skill:'missile',rank:1,picks:['imp']})
 assert.equal(r.state.units.find(u=>u.id==='moon').slots,1)
})
