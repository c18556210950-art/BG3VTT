import test from 'node:test'
import assert from 'node:assert/strict'
import {createRoom} from '../engine.js'
import {tiny} from '../dev/tiny.js'
import {movement,jumpRange,highJump} from '../public/game.js'
function fixture(t,hero='sun'){
  const scene=tiny(),mob=scene.objects.find(x=>x.id==='imp')
  Object.assign(mob,{x:4,z:3,hp:90,max:90,armor:10})
  const messages={}
  const room=createRoom({scene,training:true,persist(){},send(k,p){if(p.state||p.error||p.aim)messages[k]=p}})
  t.after(()=>room.close())
  room.join('gm',true);room.join('p',false)
  room.receive('p',{op:'choose',to:hero})
  const roll=crypto.getRandomValues.bind(crypto)
  t.mock.method(crypto,'getRandomValues',a=>a instanceof Uint32Array?a.fill(14):roll(a))
  const send=(op,args={},seat='p',bad=false)=>{
    delete messages[seat]
    room.receive(seat,{op,id:hero,...args})
    const p=messages[seat]
    assert.ok(p,op)
    if(bad)assert.ok(p.error,op)
    else assert.ok(!p.error,p.error)
    return p.state||p
  }
  return {send,room}
}
const get=(s,id='sun')=>s.units.find(u=>u.id===id)
test('Light attack unlocks one offhand, omits positive damage bonus, uses bonus action',t=>{
 const {send}=fixture(t)
 send('dual');send('reactionPref',{skill:'smite',value:'off'})
 send('world')
 const attack=skill=>({skill,to:'imp'})
 send('skill',attack('offhand'),'p',true)
 const main=send('skill',attack('strike'))
 assert.equal(main.acted,true)
 assert.equal(get(main).lightAttack,true)
 const before=get(main,'imp').hp
 const off=send('skill',attack('offhand'))
 assert.equal(off.minor,true)
 assert.equal(before-get(off,'imp').hp,3)
 send('skill',attack('offhand'),'p',true)
})
test('Smite after hit consumes one slot, bonus action but no reaction and adds undead die',t=>{
 const {send}=fixture(t)
 send('world')
 const s=send('skill',{skill:'strike',to:'imp'})
 assert.equal(s.pending?.choice,'smite')
 const before=get(s,'imp').hp
 const hit=send('react',{nonce:s.pending.nonce,value:true,rank:1})
 assert.equal(get(hit).slots,1)
 assert.ok(hit.minor&&!get(hit).reacted)
 assert.equal(get(hit,'imp').sap,'sun')
 assert.equal(before-get(hit,'imp').hp,31)
})
test('Scroll spends an action, not a slot; includes allies and ignores player rank override',t=>{
 const {send}=fixture(t)
 send('world')
 const s=send('fireball',{x:4,z:3,rank:9})
 assert.equal(get(s).bag.fireScroll,undefined)
 assert.equal(get(s).slots,2)
 assert.equal(get(s,'imp').hp,78)
 assert.ok(get(s).hp<13)
 assert.ok(s.logs.some(l=>l.includes('8d6')))
})
test('Alert swap needs consent during initiative only',t=>{
 const {send}=fixture(t,'moon')
 send('swap',{to:'sun'},'p',true)
 const s=send('combat',{},'gm')
 const prev=get(s,'moon').initiative
 const ask=send('swap',{to:'sun'},'p')
 assert.ok(ask.pending.waiting)
 const gm=send('chat',{value:'ready'},'gm')
 const done=send('react',{nonce:gm.pending.nonce,value:true},'gm')
 assert.equal(get(done).initiative,prev)
 assert.ok(!get(done).reacted)
 send('swap',{to:'sun'},'p',true)
})
test('Adjacent visible enemy imposes disadvantage on ranged preview',t=>{
 const {send}=fixture(t)
 const a=send('aim',{skill:'shoot',to:'imp',request:1})
 assert.equal(a.chance.edge,-1)
})
test('Torch lights and extinguishes, one fire damage',t=>{
 const {send}=fixture(t)
 assert.equal(get(send('torch')).light,40)
 send('reactionPref',{skill:'smite',value:'off'})
 const s=send('skill',{skill:'torchAttack',to:'imp'})
 assert.equal(get(s,'imp').hp,89)
 assert.equal(get(send('torch')).light,0)
})
test('Swim, crawling, run-up and standing jumps',()=>{
 const a={x:0,z:0,stats:[16]},water=new Map([['1,1',10]])
 assert.equal(movement(a,[[1,1]],water).cost,2)
 assert.equal(movement({...a,swim:30},[[1,1]],water).cost,1)
 assert.equal(jumpRange(a)*5,8);assert.equal(highJump(a),3)
 a.runUp=10;assert.equal(jumpRange(a)*5,16);assert.equal(highJump(a),6)
})
test('Dying hero receives death saves in initiative, becomes stable after three successes',t=>{
 const {send}=fixture(t)
 send('hp',{to:'sun',value:-13},'gm')
 send('combat',{},'gm')
 let s=send('start',{},'gm')
 for(let n=0;n<90&&!get(s).stable;n++)s=send('next',{},'gm')
 assert.ok(get(s).stable)
 assert.equal(get(s).hp,0)
 assert.equal(get(s).death,undefined)
 const awake=get(send('hp',{to:'sun',value:2},'gm'))
 assert.ok(awake.hp===2&&!awake.unconscious&&!awake.stable)
})
test('Stabilize, damage at zero HP and massive damage',t=>{
 const {send}=fixture(t)
 send('move',{x:3,z:4})
 send('hp',{to:'dawn',value:-12},'gm')
 const s=send('skill',{to:'dawn',skill:'aidDying'})
 assert.ok(get(s,'dawn').stable)
 const hit=get(send('hp',{to:'dawn',value:-1},'gm'),'dawn')
 assert.ok(!hit.stable&&hit.death.fail===1)
 const killed=get(send('hp',{to:'dawn',value:-12},'gm'),'dawn')
 assert.ok(killed.dead)
})
test('Saves and reload retain consumed scroll, no new grants',t=>{
 const {room,send}=fixture(t)
 send('fireball',{x:5,z:3})
 const loaded=createRoom({scene:tiny(),saved:room.save(),persist(){},send(){}})
 t.after(()=>loaded.close())
 assert.equal(get(loaded.save().state).bag.fireScroll,undefined)
})
test('Grapple needs a free hand, uses target save choice and no reaction',t=>{
 const {send}=fixture(t)
 const payload={skill:'grapple',to:'imp'}
 send('skill',payload,'p',true)
 send('item',{value:'shield'})
 send('skill',payload)
 const ask=send('chat',{value:'check'},'gm')
 assert.equal(ask.pending.choice,'contest')
 const result=send('react',{value:false,nonce:ask.pending.nonce},'gm')
 assert.ok(!get(result,'imp').reacted)
})
