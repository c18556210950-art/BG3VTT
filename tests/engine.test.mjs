import {buildRoom} from '../room-catalog.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRoom} from '../engine.js'
import {tiny} from '../dev/tiny.js'
import {validate} from '../scene/schema.js'
import {compile} from '../scene/runtime.js'
import {lighting} from '../sight.js'
import {movement,pathfinder,armor,actions} from '../public/game.js'

test('generation and validation',()=>{
  const s=tiny()
  assert.deepEqual(s,tiny())
  assert.equal(validate(s),291)
  const {board,units,opaque,daylight}=compile(s)
  assert.equal(units[0].max,13)
  assert.equal(board.lights.length,1)
  const {sight}=lighting(board.ground,opaque,board.lights,daylight)
  assert(!sight(units[0]).visible.includes('5,5'))
  s.objects.push(s.objects[0])
  assert.throws(()=>validate(s),/duplicate/)
})
test('movement collision',()=>{
  const {board,units}=compile(tiny())
  const route=pathfinder(board.floor,board.props)
  assert.equal(route(units,units[0],4,4),undefined)
  assert.deepEqual(route(units,units[0],4,3),[[4,3]])
})

function table(t,controlled=[],configure=()=>{}){
 const scene=tiny()
 for(const o of scene.objects)if(controlled.includes(o.id)&&!o.template)o.template='sun'
 configure(scene)
 let response
 const room=createRoom({scene,training:true,persist(){},send(id,p){if(p.error||id==='gm'&&p.state)response=p}})
 t.after(()=>room.close())
 room.join('gm',true)
 for(const id of controlled){
   room.join(id,false)
   room.receive(id,{op:'choose',to:id})
 }
 return {packet:response,async send(msg,fail=false){
   response=null
   room.receive(controlled.includes(msg.id)&&['skill','flight','move','approach'].includes(msg.op)?msg.id:'gm',{id:'sun',...msg})
   assert(response)
   if(fail)assert(response.error)
   else assert(!response.error,response.error)
   return response
 }}
}
test('movement and undo',async t=>{
  const {send,packet}=await table(t)
  assert.deepEqual(packet.board.textures,{})
  const move=await send({op:'move',x:4,z:3})
  assert.equal(move.state.units[0].x,4)
  assert.equal((await send({op:'undo'})).state.units[0].x,3)
})
test('interaction pickup',async t=>{
  const {send}=await table(t)
  const {state}=await send({op:'interact',to:'case',value:'take'})
  assert.equal(state.units[0].bag.case,1)
  assert.equal(state.quest.objects.length,0)
})
test('combat damage and initiative',async t=>{
  const {send}=await table(t)
  assert.equal((await send({op:'hp',to:'imp',value:-2})).state.units[1].hp,8)
  assert((await send({op:'combat'})).state.rolling)
  const {state}=await send({op:'start'})
  assert(state.turn)
  assert.notEqual((await send({op:'next'})).state.turn,state.turn)
})
import {traceCover,cover,attackMode,saving,speed,effects} from '../public/tactics.js'
async function startAt(send,id){
  await send({op:'combat'})
  let {state}=await send({op:'start'})
  for(let i=0;state.turn!==id&&i<state.units.length;i++)({state}=await send({op:'next'}))
  assert.equal(state.turn,id)
  return state
}
test('combat dash, prone recovery and action economy',async t=>{
  const {send}=await table(t,['g8'])
  await startAt(send,'g8')
  const cast=skill=>({id:'g8',op:'skill',skill,to:'g8'})
  const dashed=await send(cast('dash'))
  assert.equal(dashed.state.moves,12)
  assert(dashed.state.acted)
  assert(!actions(dashed.state.units.find(u=>u.id==='g8')).includes('stand'))
  const stood=await send(cast('stand'))
  assert.equal(stood.state.moves,9)
  await send(cast('stand'),true)
  await send(cast('dodge'),true)
})
test('combat escape requires a condition and spends an action even on failure',async t=>{
  const {send}=await table(t,['g9', 'g4'])
  for(const [id,value] of [['g9','restrained'],['g4','grappled']]){
    await send({op:'resetTraining'})
    await startAt(send,id)
    const msg={op:'skill',skill:'escape',to:id,id,value}
    await send({...msg,value:'poisoned'},true)
    const {state}=await send(msg)
    const u=state.units.find(v=>v.id===id)
    assert(state.acted)
    const line=state.logs.at(-1)
    assert.match(line,/挣脱.*(成功|失败)/)
    assert.equal(actions(u).includes('escape'),line.endsWith('失败'))
    await send(msg,true)
  }
})
test('combat concentration replacement, cancellation and damage',async t=>{
  const {send}=await table(t)
  const unit=(p,id)=>p.state.units.find(u=>u.id===id)
  const msg={id:'dawn',op:'skill',skill:'faith',to:'sun'}
  const p=await send(msg)
  assert.equal(armor(unit(p,'sun')),20)
  assert.equal(unit(p,'dawn').focusSpell,'faith')
  const bless=await send({...msg,skill:'bless',picks:['sun','moon']})
  assert.equal(armor(unit(bless,'sun')),18)
  assert.equal(unit(bless,'moon').bless,'dawn')
  const end=await send({id:'dawn',op:'endFocus'})
  assert(!unit(end,'sun').bless&&!unit(end,'dawn').focusTurns)
  await send({id:'dawn',op:'endFocus'},true)
  await send({op:'resetTraining'})
  await send(msg)
  const damage=await send({op:'hp',to:'dawn',value:-1})
  const fail=await send({op:'react',nonce:damage.state.pending.nonce,value:false})
  assert(!unit(fail,'dawn').focusTurns&&!unit(fail,'sun').faith)
})
test('combat help, dodge, disengage and hide checks',async t=>{
  const {send}=await table(t)
  const at=(p,id)=>p.state.units.find(u=>u.id===id)
  await send({op:'move',x:4,z:3})
  await send({op:'skill',skill:'hide',to:'sun'},true)
  const helped=await send({op:'skill',skill:'help',to:'imp'})
  assert.equal(at(helped,'sun').helping.id,'imp')
  const hit=await send({id:'moon',op:'skill',skill:'bolt',to:'imp'})
  assert(!at(hit,'sun').helping)
  const dodge=await send({op:'skill',skill:'dodge',to:'sun'})
  assert(at(dodge,'sun').dodging)
  const out=await send({op:'skill',skill:'disengage',to:'sun'})
  assert(at(out,'sun').disengaged)
})
test('2024 diagonal movement costs one square in every direction',()=>{
  const a={x:0,z:0}
  const steps=[[1,1],[2,2],[3,3],[4,4]]
  assert.deepEqual(steps.map((_,n)=>movement(a,steps.slice(0,n+1)).cost),[1,2,3,4])
  assert.deepEqual(movement(a,[[1,0],[2,1]]),{cost:2,halfStep:false})
  assert.equal(movement({...a,prone:true},steps).cost,8)
})
test('movement Large token occupies all four cells and shields both rows',()=>{
  const {board,units}=compile(tiny())
  const ogre=units.find(u=>u.id==='ogre'),sun=units.find(u=>u.id==='sun')
  const route=pathfinder(board.floor,board.props)
  for(const x of [10,11])for(const z of [2,3])assert.equal(route(units,sun,x,z),undefined)
  assert.equal(route(units,ogre,6,1),undefined)
  assert.equal(route(units,ogre,18,2),undefined)
  for(const z of [2,3]){
    const a={...sun,x:8,z},b={id:'friend',x:12,z}
    assert.equal(cover(a,b,[],[ogre]),2)
    assert.equal(cover(a,{...b,size:3},[],[ogre]),0)
    assert.equal(cover({...a,altitude:15},{...b,altitude:15},[],[ogre]),0)
  }
  assert.equal(cover(units.find(u=>u.id==='g1'),units.find(u=>u.id==='nilbog'),board.props,units),2)
  assert.equal(cover({x:10,z:0},{x:10,z:5},[],[ogre]),2)
  assert.equal(cover({x:11,z:0},{x:11,z:5},[],[ogre]),2)
})
test('combat flight spends the same budget as horizontal and diagonal movement',async t=>{
  const {send}=await table(t,['wyrm'])
  await send({op:'combat'})
  let {state}=await send({op:'start'})
  for(let i=0;state.turn!=='wyrm'&&i<20;i++)({state}=await send({op:'next'}))
  assert.equal(state.turn,'wyrm')
  const fly=value=>send({id:'wyrm',op:'flight',value})
  assert.equal(state.moves,12)
  assert.equal((await fly(5)).state.moves,11)
  assert.equal((await send({id:'wyrm',op:'move',x:15,z:9})).state.moves,10)
  assert.equal((await fly(-5)).state.moves,9)
  assert.equal((await send({id:'wyrm',op:'move',x:14,z:8})).state.moves,8)
  assert.equal((await fly(-5)).state.moves,7)
  assert.equal((await fly(-5)).state.moves,0)
  await send({id:'wyrm',op:'flight',value:-5},true)
  await send({id:'wyrm',op:'flight',value:20},true)
  assert.equal((await fly(5)).state.moves,5)
  for(let i=0;i<5;i++)await fly(5)
  await send({id:'wyrm',op:'flight',value:5},true)
  await send({id:'wyrm',op:'move',x:15,z:8},true)
})
test('movement flight respects large creature height',async t=>{
  const {send}=await table(t)
  await send({id:'wyrm',op:'move',x:11,z:3})
  const response=await send({id:'wyrm',op:'flight',value:-5},true)
  assert.match(response.error,/生物/)
})
test('movement through ally, no stacking or crossing an enemy',()=>{
  const a={id:'a',hero:true,x:0,z:0},b={id:'b',hero:true,x:1,z:0,hp:5}
  const route=pathfinder(['0,0','1,0','2,0'],[])
  assert.deepEqual(route([a,b],a,2,0),[[1,0],[2,0]])
  assert.equal(route([a,b],a,1,0),undefined)
  b.hero=false
  assert.equal(route([a,b],a,2,0),undefined)
})
test('combat cover, same side size, height and condition modifiers',()=>{
  const a={id:'a',x:0,z:0},b={id:'b',hero:true,x:3,z:0},p={x:2,z:0,hero:true,hp:5}
  for(const c of [2,5,9])assert.equal(cover(a,b,[{...p,cover:c}],[]),c)
  assert.equal(cover(a,b,[],[p]),0)
  assert.equal(cover(a,b,[],[{...p,size:3}]),2)
  assert.equal(cover(a,b,[],[{...p,hero:false}]),2)
  assert.equal(cover({...a,altitude:10},b,[{...p,cover:2}],[]),0)
  b.conditions={restrained:true}
  assert.equal(speed(b),0)
  assert.deepEqual(saving(b,1,5),{fail:false,dis:true,bonus:5})
  b.conditions={paralyzed:true}
  assert(saving(b,0).fail)
  assert(attackMode({...a,x:2},b).critical)
  assert(!attackMode(a,b).critical)
  assert.deepEqual(new Set(tiny().objects.flatMap(o=>Object.keys(o.conditions||{}))),new Set(Object.keys(effects)))
})
test('corner cover permits a peek but blocks flat walls and diagonal seams',()=>{
  const a={x:0,z:2},b={x:1,z:0}
  const wall=[1,2,3,4].map(x=>({x,z:1,collision:{sight:true}}))
  for(let turn=0;turn<4;turn++){
    const shot=traceCover(a,b,wall)
    assert.deepEqual([shot.bonus,shot.blocked],[5,3])
    assert.equal(cover(b,a,wall,[]),2)
    assert(lighting([a,b],wall,[],true).clear(a,b))
    for(const p of [a,b,...wall])[p.x,p.z]=[-p.z,p.x]
  }
  const straight={x:1,z:2}
  assert.equal(cover(straight,b,wall,[]),9)
  assert(!lighting([straight,b],wall,[],true).clear(straight,b))
  const seam=[{x:0,z:1},{x:1,z:0}].map(p=>({...p,collision:{sight:true}}))
  assert.equal(cover({x:0,z:0},{x:1,z:1},seam,[]),9)
})
import {skills} from '../rules.js'
test('combat goblin advantage damage and disadvantage cancellation',()=>{
  const actor={goblin:true,hp:10,x:0,z:0},target={armor:10,x:1,z:0}
  function shoot(dis){
    let damage
    skills.shoot.run({actor,target,mode:{adv:true,dis},shield:0,hit:h=>damage=h.damage,
      log:()=>{},fx:()=>{},distance:()=>1,dice:s=>s===20?12:s})
    return damage
  }
  assert.equal(shoot(false),12)
  assert.equal(shoot(true),8)
})
test('combat corner shot in the live training server',async t=>{
  const {send}=await table(t)
  await send({op:'move',x:6,z:1})
  await send({id:'g1',op:'move',x:8,z:1})
  const shot={op:'skill',skill:'shoot',to:'g1'}
  assert.match((await send(shot,true)).error,/全掩护/)
  const moved=await send({id:'g1',op:'move',x:8,z:0})
  assert(moved.state.lenses.sun.ids.includes('g1'))
  const result=await send(shot)
  assert(result.state.logs.some(l=>l.includes('半掩护 +2')))
  assert(result.state.logs.some(l=>l.includes('对 AC 17')))
})
test('vision darkness, range, wall, torch and anonymous vibration',()=>{
  const u={id:'u',x:0,z:0,hp:3},foe={id:'foe',x:3,z:0,hp:2}
  const ground=Array.from({length:6},(_,x)=>({x,z:0}))
  const {sight}=lighting(ground,[{x:2,z:0}],[],false,[u,foe])
  assert.deepEqual(sight(u).visible,[])
  u.dark=5;u.tremor=30
  assert.deepEqual(sight(u).dark,['0,0','1,0'])
  assert.deepEqual(sight(u).echo,[{x:3,z:0}])
  foe.altitude=10
  assert.deepEqual(sight(u).echo,[])
  u.dark=0;u.light=40
  assert.deepEqual(sight(u).visible,['0,0','1,0','2,0'])
  u.conditions={blinded:true}
  assert.deepEqual(sight(u).visible,[])
})
test('training reset, attunement limit, light and flight',async t=>{
  const {send}=await table(t)
  for(const value of ['cloak','gauntlets','charm'])await send({op:'item',value})
  assert.match((await send({op:'item',value:'ward'},true)).error,/同调/)
  const dark=await send({op:'sky',value:'blackout'})
  assert.equal(dark.state.lenses.dawn.visible.length,0)
  assert(dark.state.lenses.sun.echo.length)
  assert(dark.state.lenses.moon.dark.length)
  const landed=await send({op:'flight',id:'wyrm'})
  assert.equal(landed.state.units.find(u=>u.id==='wyrm').altitude,0)
  await send({op:'condition',value:'restrained'})
  await send({op:'move',x:4,z:3},true)
  await send({op:'combat'})
  const reset=await send({op:'resetTraining'})
  assert(reset.restart)
  assert.equal(reset.state.sky,'day')
  assert(!reset.state.rolling)
  assert.equal(reset.state.units.find(u=>u.id==='wyrm').altitude,10)
  assert.deepEqual(reset.state.units[0].gear,{护甲:'mail'})
  assert.equal(reset.state.units[0].bag.cloak,1)
  await send({op:'undo'},true)
})

test('identity, private state, reconnect, save and GM-only actions',t=>{
 let snapshot
 const received={}
 const options={send(id,p){if(p.state||p.error)received[id]=p},persist(s){snapshot=JSON.parse(JSON.stringify(s))}}
 let r=createRoom(options)
 r.join('gm',true); r.join('alice',false);r.join('bob',false)
 r.receive('alice',{op:'choose',to:'sun'})
 assert.equal(received.alice.role,'sun')
 assert(!received.alice.state.omniscient&&!received.alice.state.lenses)
 r.receive('bob',{op:'choose',to:'sun'})
 assert(received.bob.error)
 r.receive('alice',{op:'move',id:'sun',x:4,z:3})
 assert.equal(received.gm.state.units[0].x,4)
 r.receive('alice',{op:'resetTraining',role:'dm',id:'sun'})
 assert(received.alice.error)
 r.close()
 r=createRoom({...options,saved:snapshot})
 r.join('alice',false);r.join('gm',true)
 assert.equal(received.alice.role,'sun')
 assert.equal(received.gm.state.units[0].x,4)
 r.receive('gm',{op:'resetTraining'})
 assert.equal(received.alice.state.units[0].x,3)
 r.close()
})

test('Wave Echo exposes explored geometry and persists an operated door',t=>{
  const received={}
  const send=(id,p)=>{if(p.state||p.error)received[id]=p}
  const room=buildRoom({id:'wave-echo'},{send,persist(){}})
  t.after(()=>room.close())
  room.join('gm',true)
  room.join('player',false)
  assert.equal(received.player.geometry.ground.length,0)
  const all=received.gm.geometry.ground.length
  assert(all>4000)
  const saved=room.save()
  const hero=saved.state.units.find(u=>u.id==='sun')
  Object.assign(hero,{x:38,z:87,light:40,lit:true})
  const resumed=buildRoom({id:'wave-echo',saved},{send,persist(){}})
  t.after(()=>resumed.close())
  resumed.join('player',false)
  resumed.receive('player',{op:'choose',to:'sun'})
  const initial=received.player
  assert(initial.geometry.ground.length<all)
  assert(!initial.state.units.some(u=>u.id==='nezznar'))
  assert(!initial.state.quest.objects.some(o=>o.id==='prison-door'))
  resumed.receive('player',{op:'interact',id:'sun',to:'guard-door',value:'door'})
  assert(!received.player.error)
  assert(received.player.geometry.props.filter(p=>p.gate==='guard-door').every(p=>!p.collision.move))
  const reloaded=buildRoom({id:'wave-echo',saved:resumed.save()},{send,persist(){}})
  t.after(()=>reloaded.close())
  reloaded.join('player',false)
  assert(reloaded.save().state.quest.objects.find(o=>o.id==='guard-door').open)
})
