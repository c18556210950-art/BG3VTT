// Bounded dice grammar. Never evaluate chat as JavaScript.
export function rollText(input,dice){
  const text=input.trim().replace(/^[.。]r/i,'').trim()||'d'
  const parts=/^((?:\d{0,2}d\d{0,3}(?:k[hl]?\d{1,2})?|\d{1,4})(?:\s*[+-]\s*(?:\d{0,2}d\d{0,3}(?:k[hl]?\d{1,2})?|\d{1,4}))*)(?:\s+(.+)|([\u3400-\u9fff].*))?$/i.exec(text)
  if(!parts||text.length>100)return
  const expr=parts[1].replace(/\s/g,'').toLowerCase(),reason=parts[2]||parts[3]
  let total=0,count=0
  const detail=[]
  for(const [,op,value] of expr.matchAll(/([+-]?)([^+-]+)/g)){
    const m=/^(\d*)d(\d*)(?:k([hl]?)(\d+))?$/.exec(value)
    const sign=op==='-'?-1:1
    if(!m){total+=sign*Number(value);detail.push(op+value);continue}
    const n=Number(m[1]||1),s=Number(m[2]||20),keep=Number(m[4]||n)
    count+=n
    if(!n||s<2||count>30||!keep||keep>n)return
    const rolls=Array.from({length:n},()=>dice(s))
    detail.push(op+'['+rolls.join(', ')+']')
    total+=sign*rolls.sort((a,b)=>m[3]==='l'?a-b:b-a).slice(0,keep).reduce((a,b)=>a+b,0)
  }
  return (reason?reason+' · ':'')+(expr==='d'?'d20':expr)+' → '+detail.join('')+' = '+total
}