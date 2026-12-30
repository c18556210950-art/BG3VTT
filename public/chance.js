import {attack,armor} from './game.js'
import {level,dist} from './tactics.js'

// Same d20 thresholds, cancellation, exhaustion and Bless as rules.weapon.
export function weaponChance(a,t,ranged,mode,cover){
  const w=attack(a,ranged)
  if(cover===9||dist(a,t)>w.range)return null
  const dis=!!(mode.dis||dist(a,t)>w.normal||a.mocked||a.sap)
  const edge=Number(!!mode.adv)-Number(dis)
  const bonuses=a.bless?[1,2,3,4]:[0]
  let total=0
  for(const bonus of bonuses){
    const threshold=armor(t)+cover-w.hit+2*level(a)-bonus
    const p=Math.min(.95,Math.max(.05,(21-threshold)/20))
    total+=edge===1?1-(1-p)**2:edge===-1?p*p:p
  }
  return {percent:Math.round(total*100/bonuses.length),edge}
}
