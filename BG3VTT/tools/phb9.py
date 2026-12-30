import fitz,re,json,sys
from pathlib import Path
doc=fitz.open(sys.argv[1])
toc=doc.get_toc()
def page(n):return re.sub(r'~\s*\d+\s*~','',doc[n-1].get_text()).strip()
def flat(t):return re.sub(r'\s','',t).replace('’',"'")
def split(s):
 a=re.search('[A-Za-z]',s)
 return (s[:a.start()].strip(),s[a.start():].strip()) if a else (s,'')
out=[]
def add(kind,group,name,n,body,key=None,**data):
 cn,en=split(name)
 slug=re.sub('[^a-zA-Z0-9]','',en)
 slug=slug[:1].lower()+slug[1:]
 out.append(dict(id=key or 'ph_'+slug,kind=kind,group=group,name=cn,en=en,page=n,text=body,**data))
def sections(entries,end):
 for i,(_,s,n) in enumerate(entries):
  other=entries[i+1][1] if i+1<len(entries) else end
  txt=flat(page(n)+page(n+1))
  k=txt.find(flat(s))
  if k<0:print('miss',s,n);continue
  t=txt[k+len(flat(s)):]
  j=t.find(flat(other))
  if j<0:print('end?',s,len(t))
  yield s,n,t[:j if j>=0 else None]
for s,n,b in sections([e for e in toc if e[0]==3 and 111<=e[2]<=112],'种族详述'):
 add('背景','背景',s,n,b.split('装备')[0],gear=b.split('装备：')[-1].split('GP。')[0][:150])
for s,n,b in sections([e for e in toc if e[0]==3 and 120<=e[2]<=121][:10],'通用专长'):
 add('起源专长','起源',s,n,b)
for s,n,b in sections([e for e in toc if e[0]==3 and 113<=e[2]<=118],'第五章'):
 cn,en=split(s)
 b=b.split('特殊特质：')[-1]
 names={'阿斯莫':'天界抗性 黑暗视觉 治愈之手 光辉掌者 天启','龙裔':'龙族血统 吐息武器 伤害抗性 黑暗视觉 龙族飞翼','矮人':'黑暗视觉 矮人体魄 矮人刚毅 石中精妙','精灵':'黑暗视觉 妖精血统 敏锐感官 出神 精灵血系','侏儒':'黑暗视觉 侏儒狡黠 侏儒血系','歌利亚':'巨人先祖 云之远迹 火之燃烧 霜之刺骨 山之翻撞 石之坚韧 岚之暴鸣 大型形态 身强力壮','半身人':'勇气 半身人灵巧 幸运 天生善匿','人类':'适应力 技能 多才多艺','兽人':'激昂冲锋 黑暗视觉 坚韧不屈','提夫林':'黑暗视觉 异界存在 邪魔遗赠'}[cn]
 matches=list(re.finditer('('+'|'.join(names.split())+r")([A-Za-z']+)(?:（[^）]*）)?。",b))
 if len(matches)!=len(names.split()):print(cn,[m[1] for m in matches])
 for i,m in enumerate(matches):
  add('种族',cn,m[1]+m[2],n,b[m.end():matches[i+1].start() if i+1<len(matches) else None],key='sp_'+en+'_'+m[2].replace("'",""))
for l,s,n in toc:
 if l!=2 or not 37<=n<=104:continue
 cn,en=split(s)
 txt='\n'.join(page(i) for i in range(n,n+4))
 a=list(re.finditer(r'(?m)^(\d+) *级：([^\n]+)',txt))
 for m,m2 in zip(a,a[1:]):
  if int(m[1])>2:break
  add('职业',cn,m[2].strip(),n+next(i for i in range(4) if m.start()<sum(len(page(k))+1 for k in range(n,n+i+1))),flat(txt[m.end():m2.start()]),key='cl_'+en+'_'+flat(split(m[2])[1]).replace("'",""),tier=int(m[1]))
mapping=dict(zip('FireBolt Guidance Light MageHand Prestidigitation StarryWisp Thaumaturgy Bless ComprehendLanguages CureWounds DetectMagic DivineFavor FalseLife HealingWord Longstrider MageArmor MagicMissile Shield ShieldofFaith SpeakwithAnimals DivineSmite'.split(),'bolt guidance light hand trick wisp thaumaturgy bless languages heal detect favor falseLife word stride mageArmor missile shieldSpell faith animals smite'.split()))
spells=[e for e in toc if e[0]==4 and 148<=e[2]<=162]
for s,n,b in sections(spells[:next(i for i,e in enumerate(spells) if e[1]=='援助术Aid')],'二环'):
 cn,en=split(s)
 if not re.match('戏法|防护戏法|一环',b):print('bad',s,b[:20])
 header=b.split('施法时间')[0]
 time=b.split('施法时间：')[-1].split('施法距离')[0]
 dist=b.split('施法距离：')[-1].split('法术成分')[0]
 if len(time)>80 or len(dist)>20:print('fields',s,time[:15],dist[:20])
 r=re.search(r'\d+',dist)
 add('法术','戏法' if '戏法' in header else '一环',s,n,b,mapping.get(flat(en)),level=int(not '戏法' in header),time=time[:70],range=int(r[0])/5 if r else 1 if '触' in dist else 0,classes=header.split('（')[-1].rstrip('）').split('、'))
for category,n,total in [('超魔法',88,10),('魔能祈唤',97,14),('战斗风格',127,10)]:
 txt=page(n)
 heads=list(re.finditer(r"(?m)^([一-鿿]{2,10}[A-Z][A-Za-z ’'-]+ *)$",txt))[1:total+2]
 for i,m in enumerate(heads[:total]):
  name=m[1].strip()
  body=flat(txt[m.end():heads[i+1].start() if i+1<len(heads) else None])
  add('职业选项',category,name,n,body,tier=2 if category=='超魔法' or '等级2+' in body else 1)
from collections import Counter
print(Counter(x['group'] for x in out),[x for x,n in Counter(x['id'] for x in out).items() if n>1])
Path('phb-data.js').write_text('export const phb='+json.dumps(out,ensure_ascii=False,indent=1),encoding='utf8')

