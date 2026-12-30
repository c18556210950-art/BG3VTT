const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function opening(horses,wagon){
  return {objects:[
    {id:'wagon',name:'双马补给车',model:wagon,x:1,z:16},
    ...horses,
    {id:'case',name:'皮革地图匣',x:12,z:15,item:'case'},
    {id:'scrap',name:'沾血的碎布',x:14,z:15,item:'scrap'},
    {id:'arrows',name:'散落的黑羽箭',x:11,z:16,item:'arrows',count:5},
    {id:'tracks',name:'杂乱的足迹',x:16,z:13},
  ],driver:null,checks:{}}
}
export function interact(state,actor,to,choice,log){
  const q=state.quest,obj=q.objects.find(o=>o.id===to)
  if(!obj||obj.taken)return '此处已没有该物品'
  if(distance(actor,obj)>2)return '请先靠近到 10 尺内'
  if(obj.item&&choice==='take'){
    actor.bag[obj.item]=(actor.bag[obj.item]||0)+(obj.count||1)
    obj.taken=true;log(actor.name+' 拾取了'+obj.name)
  }else if(to==='wagon'&&choice==='drive'){
    if(q.driver&&q.driver!==actor.id)return '已有其他人驾驶'
    q.driver=q.driver?null:actor.id
    log(actor.name+(q.driver?' 握住缰绳，货车将随行。':' 放开缰绳，马车停下。'))
  }else return '当前无法进行该操作'
}
export function travel(state,a,steps){
  const q=state.quest
  if(!q||!a.hero)return
  for(let i=0;i<steps.length;i++){
    const [x,z]=steps[i]
    for(const o of q.objects){
      if(o.id==='wagon'&&q.driver===a.id){
        if(z<13){q.driver=null;continue}
        if(x!==o.x)o.facing=x>o.x?1:-1
        o.x=Math.max(0,Math.min(18,x-(o.facing||1)*1.7));o.z=z
      }
    }
  }
}
