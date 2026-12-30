import {checks,attributes} from './game.js'
export function openLibrary(library,unit,send,escapeText,draw){
 const d=document.createElement('dialog')
 d.className='ruleShelf'
 const a=unit(),id=a.id
 d.innerHTML='<div class="shelfTop"><strong>玩家手册 <small>2024</small></strong><span></span><button aria-label="关闭">×</button></div><div class="shelfTools"><input type="search" placeholder="查中文、英文、职业或 ID"><select><option value="">全部类别</option>'+[...new Set(library.map(x=>x.kind))].map(k=>'<option>'+k+'</option>').join('')+'</select><select><option value="">全部分组</option>'+[...new Set(library.map(x=>x.group))].map(k=>'<option>'+k+'</option>').join('')+'</select></div><div class="shelfBody"><section></section><article></article></div>'
 d.querySelector('span').textContent=a.name+' · 授予资源'
 const [kind,group]=d.querySelectorAll('select'),input=d.querySelector('input'),list=d.querySelector('section'),info=d.querySelector('article')
 const esc=escapeText
 function show(x){
  const u=unit(),has=u.resources?.includes(x.id)||u.skills?.includes(x.id)||u.prepared?.includes(x.id)
  for(const row of list.children)row.classList.toggle('sel',row.value===x.id)
  const batch=['职业','种族'].includes(x.kind)
  info.innerHTML='<small>'+esc(x.group)+'　'+(x.tier?x.tier+' 级　':'')+'PDF '+x.page+' 页　·　'+esc(x.status)+'</small><h2>'+esc(x.name)+'</h2><small>'+esc(x.en)+'　'+esc(x.id)+'</small><p>'+esc(x.text+(x.gear?'　装备：'+x.gear:'')).replace(/(施法时间：|施法距离：|法术成分：|持续时间：|技能熟练：|工具熟练：|专长：)/g,'<br><b>$1</b>')+'</p><div><button '+(has?'disabled':'')+'>'+(has?'已获得':'授予单项')+'</button>'+(batch?'<button>授予'+esc(x.group)+(x.kind==='职业'?' 1 级':'基础特质')+'</button>'+(x.kind==='职业'?'<button>授予 1–2 级</button>':''):'')+'</div><small>探索时可授予。叠加到当前角色，保留原有能力。分支选项单独选择。可用撤销回退。</small>'
  info.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{send('phb',{id,value:x.id,skill:i?'group':'single',rank:i||1});setTimeout(()=>{if(d.open)show(x)},350)})
  if(x.kind==='背景'&&!u.increase&&!u.originIncrease){
    const choices=attributes.filter(s=>x.text.split('专长')[0].includes(s))
    const fields=Array.from({length:3},(_,i)=>{
      const sel=document.createElement('select')
      choices.forEach(s=>sel.add(new Option(s,attributes.indexOf(s))))
      sel.selectedIndex=i;info.append(sel);return sel
    })
    const apply=document.createElement('button');apply.textContent='应用背景属性'
    apply.onclick=()=>send('phb',{id,value:x.id,skill:'backgroundStats',picks:fields.map(e=>+e.value)})
    info.append(apply)
  }
  if(['龙族血统','伤害抗性','吐息武器'].includes(x.name)){
    const sel=document.createElement('select')
    for(const type of ['强酸','寒冷','火焰','闪电','毒素'])sel.add(new Option(type,type))
    const apply=document.createElement('button')
    apply.textContent='应用血统抗性与吐息类型'
    apply.onclick=()=>send('phb',{id,value:x.id,skill:'ancestry',to:sel.value})
    info.append(document.createElement('br'),sel,apply)
  }
  if(['熟习','技能','敏锐感官','专精','学者','熟练探险家'].includes(x.name)){
    const sel=document.createElement('select')
    for(const skill of checks.flat())sel.add(new Option(skill,skill))
    const apply=document.createElement('button')
    apply.textContent='应用技能选择'
    apply.onclick=()=>send('phb',{id,value:x.id,skill:'choice',to:sel.value})
    info.append(document.createElement('br'),sel,apply)
  }
 }
 function search(){
  const q=input.value.trim().toLowerCase()
  const rows=library.filter(x=>(!kind.value||x.kind===kind.value)&&(!group.value||x.group===group.value)&&[x.name,x.en,x.id,x.group,...(x.classes||[])].join(' ').toLowerCase().includes(q))
  list.replaceChildren();info.textContent='没有匹配条目'
  rows.forEach(x=>{const b=document.createElement('button');b.value=x.id;b.innerHTML=esc(x.name)+'<small>'+esc(x.group)+(x.tier?' · '+x.tier+' 级':'')+'</small>';b.onclick=()=>show(x);list.append(b)})
  list.scrollTop=0
  if(rows.length)show(rows[0])
 }
 input.oninput=group.onchange=search;kind.onchange=()=>{group.value='';search()}
 d.querySelector('button').onclick=()=>d.close()
 d.onclose=()=>{d.remove();draw()}
 d.onkeydown=e=>e.stopPropagation()
 document.body.append(d);search();d.showModal();input.focus()
}
