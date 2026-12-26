(()=>{
'use strict'
const {read,save,esc,log}=workshop
const levels=['A1','A2','B1','B2','C1']
const lessons=window.gramaticaDatos.slice().sort((a,b)=>levels.indexOf(a.level)-levels.indexOf(b.level))
const byId=new Map(lessons.map(l=>[l.id,l]))
const questions=new Map(taller.map((q,i)=>[String(i),q]))
const lessonFor=new Map()
const question=i=>questions.get(String(i))
const full=(p,a)=>p.replace('___',a)
const marked=(p,a)=>esc(p).replace('___',`<mark>${esc(a)}</mark>`)
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0301\u0308]/g,'')
const $=s=>document.querySelector(s)
const on=(s,f)=>document.querySelectorAll(s).forEach(el=>el.onclick=()=>f(el))
const btn=(attr,label,style='')=>`<button type="button" ${attr} class="${style}">${esc(label)}</button>`
// Only combine independent slots. All alternatives keep the subject, tense and register required by the frame.
// Verb forms come from the same offline conjugator as the verb tables.
const engine=new SpanishVerbs.Conjugator()
const situations=[
 ['enviar','el presupuesto','发送报价单'],
 ['revisar','el texto','审阅文本'],
 ['leer','el contrato','阅读合同'],
 ['abrir','la oficina','开门办公'],
 ['escribir','la crónica','撰写报道'],
 ['hacer','el pedido','下单']
].map(([v,obj,zh])=>({v,obj,zh,forms:engine.conjugateSync(v)[0].conjugation}))
const frames={
 base9:['Cada lunes, @.','每个星期一，@。','Presente','PreteritoIndefinido','这里说当前仍在重复的日常安排。'],
 base24:['Ayer @ por primera vez.','昨天，@，这是第一次。','PreteritoIndefinido','PreteritoImperfecto','第一次完成的事件落在昨天这个已结束的时间段里。'],
 base26:['En aquella época, @ cada lunes.','那时候，@，每周一都如此。','PreteritoImperfecto','FuturoImperfecto','回忆当时的例行工作，没在数做过几次。'],
 mid4:['Cuando llamó la directora, @.','主管打来电话时，@这件事已经完成。','PreteritoPluscuamperfecto','FuturoPerfecto','打电话在过去，此事发生得更早。'],
 mid6:['Te prometo que mañana @.','我向你保证，明天@。','FuturoImperfecto','PreteritoIndefinido','承诺指向未来，用将来时。'],
 mid9:['La directora quiere que @ hoy mismo.','主管希望@，就在今天。','S.Presente','Presente','主管希望别人采取行动，愿望从句用虚拟式。'],
 mid21:['Para mañana a esta hora, @.','到明天这个时候，@这件事就已经完成了。','FuturoPerfecto','PreteritoPluscuamperfecto','从将来那个时间点回看已完成的事。'],
 mid24:['Me alegra que @ a tiempo.','我很高兴，@，而且已按时完成。','S.PreteritoPerfecto','PreteritoPerfecto','现在评价此前已经完成的行动，从句用完成虚拟式。'],
 mid25:['Ayer el director pidió que @ antes de las seis.','昨天主管要求@，期限是六点以前。','S.PreteritoImperfectoRa','CondicionalSimple','过去发出的要求支配虚拟式。本题练 -ra 形式，-se 形式也成立。'],
 mid26:['Me sorprendió que @ tan pronto.','@，当时竟然已经完成了，令我颇为惊讶。','S.PreteritoPluscuamperfectoRa','PreteritoPluscuamperfecto','惊讶发生在过去，触发评价的动作还要更早。-se 形式也成立。']
}
function verbVariants(l){
 const f=frames[l.id]
 if(!f)return []
 const [es,cn,good,bad,why]=f,out=[]
 for(const {v,obj,zh,forms} of situations){
  for(const [i,person,who] of [[1,'tú','你'],[3,'nosotros','我们'],[5,'ellas','她们']]){
   const get=t=>t.startsWith('S.')?forms.Subjuntivo[t.slice(2)][i]:forms.Indicativo[t][i]
   const alt=/Ra$/.test(good)?get(good.replace(/Ra$/,'Se')):null
   if(get(good)===get(bad))continue
   const prompt=es.replace('@',person+' ___ '+obj)+' ('+v+')'
   out.push([prompt,get(good),get(bad),cn.replace('@',who+zh),why+' '+person+' 对应 '+get(good)+'，这里不用 '+get(bad)+'。',alt])
  }
 }
 return out
}
const pairs={
 base11:['La reunión es en Madrid.','会议在马德里举行。','La directora está en Madrid.','主管人在马德里。','中文都说“在”，英语都用 is。西语先区分是在给活动定举办地，还是在给一个人定位。'],
 base12:['Hay un libro en la mesa.','桌上有本书。','El libro está en la mesa.','那本书在桌上。','先问“有什么？”再问“它在哪儿？”。英语也分 There is a book 和 The book is。'],
 mid1:['Cuando llegué, Ana salía.','我到时，安娜正往外走。','Cuando llegué, Ana salió.','我到了，安娜就出去了。','同一个到达时刻，salía 把它放进离开的过程，salió 则接着讲下一件事。'],
 mid10:['Sé que estás aquí.','我知道你在这里。','Me alegra que estés aquí.','我很高兴你在这里。','两句都可以谈事实。前句在确认信息，后句把它作为情绪产生的原因。虚拟式不等于不真实。'],
 mid12:['Cuando llega el barco, llamo al agente.','每次船到港，我就打给代理。','Cuando llegue el barco, llamaré al agente.','等船到了，我会打给代理。','英语 when the ship arrives 在两种语境中形式相同。这里西语让你在规律和未发生的时间条件之间做选择。'],
 mid15:['Busco a una traductora que habla quechua.','我在找一位会说克丘亚语的译员，心里已有具体人选。','Busco una traductora que hable quechua.','我想找个会说克丘亚语的译员，谁符合都可以。','habla 在描述已识别的人，hable 在规定筛选条件。指人宾语前的 a 也常跟具体性有关。'],
 mid27:['Si tengo tiempo, iré.','如果有时间我就去。','Si tuviera tiempo, iría.','要是有时间，我就会去。','英语 If I had time 也用过去形式拉开心理距离。这里要判断条件有多现实，不能把 tuviera 直接译成过去。'],
 mid31:['Aunque llueve, salimos.','虽然在下雨，我们还是出门。','Aunque llueva, saldremos.','就算下雨，我们也会出门。','前句报告天气，后句说下雨也改变不了决定。虚拟式还有淡化已知信息的用法。'],
 advanced9:['Se buscan técnicos.','招聘技术员。','Se busca a los técnicos.','正在找那些技术员。','前句中 técnicos 是被动主语。后句用 a 标记明确的人作宾语，构成无人称句，动词保持单数。']
}

function expand(l){
 const out=[]
 const combine=(frames,slots)=>{
  for(const [p,zh,why] of frames)for(const [v,x,cn,inf] of slots)
   out.push([p.replace('@','___'),v,x,zh.replace('@',cn),why+' '+inf])
 }
 if(l.id==='mid12'){
  const events=[['llegue el tren','llega el tren','火车到站','llegar 的第三人称单数虚拟式是 llegue，g 保留原读音。'],['termine la reunión','termina la reunión','会议结束','terminar 是 -ar 动词，换成 -e。'],['salga el informe','sale el informe','报告发布','salir 从 salgo 取词干 salg-。'],['abra la oficina','abre la oficina','办公室开门','abrir 在这里用 -a。']]
  combine([['Mañana, cuando @, te llamaré.','明天等@，我就给你打电话。','打电话还在将来，cuando 给它设置一个尚未到来的时间点。'],['En cuanto @, os mandaré un mensaje.','一@，我就发消息给你们。','en cuanto 以未来事件为触发点，后面用虚拟式现在时。'],['Esperaremos aquí hasta que @.','我们会在这里等到@。','hasta que 标出等待的终点。它还没实现，不能按惯例陈述。']],events)
  combine([['Cada vez que @, recibo un aviso.','每次@，我都会收到通知。','cada vez que 和 recibo 描述反复发生的事实。'],['Normalmente, cuando @, llamo a casa.','一般@时，我会给家里打电话。','normalmente 把这件事放进日常规律，用直陈式。']],events.map(([a,b,c])=>[b,a,c,'换成虚拟式要给出一次尚待实现的时间背景。']))
 }
 if(l.id==='base5'){
  for(const [n,cn,i] of [['El contrato','这份合同',0],['La propuesta','这份提案',1],['Los informes','这些报告',2],['Las facturas','这些发票',3]]){
   for(const [stem,zh] of [['list','准备好了'],['incomplet','不完整'],['duplicad','重复了'],['actualizad','已更新']]){
    const form=j=>stem+['o','a','os','as'][j]
    out.push([n+(i<2?' está ':' están ')+'___.',form(i),form(i^1),cn+zh+'。',n+' 是'+['阳性单数','阴性单数','阳性复数','阴性复数'][i]+'，即使被 estar 隔开，描述它的词也要与它保持一致。'])
   }
  }
 }
 return out
}
for(const l of lessons){
 l.keys=[]
 l.index=fold([l.level,l.title,l.es,l.logic,l.form,l.bridge,l.group,...(pairs[l.id]||[]),...l.examples.flat()].join(' '))
 const add=([p,a,b,zh,why,alt],id)=>{
  const k=l.id+'-'+id
  const sample=l.examples.find(row=>row[0]!==p)
  questions.set(k,[l.title,p,a,b,zh,why,full(sample[0],sample[1])+'　'+sample[3],alt])
  lessonFor.set(k,l)
  l.keys.push(k)
 }
 l.examples.forEach((row,i)=>add(row,i))
 verbVariants(l).forEach((row,i)=>add(row,'c'+i))
 expand(l).forEach((row,i)=>add(row,'v'+i))
}
const legacyLinks=['mid12','mid12','mid31','mid15','mid13','mid25','mid27','mid28','mid1','mid4','base11','base39','plus7','advanced9','advanced5','plus5','plus6','base42','mid37','mid17','mid19','advanced8','advanced7','mid22']
legacyLinks.forEach((id,i)=>lessonFor.set(String(i),byId.get(id)))
const lessonLink=k=>lessonFor.has(k)?btn(`data-revisit="${lessonFor.get(k).id}"`,'回看语法'):''
const lessonSearch=()=>lessons.map(l=>[`${l.level} · ${l.title} · ${l.es}`,'grammar',{lesson:l.id}])
const listKey='grammarRun'
const validRun=r=>r===null||!!(r&&Array.isArray(r.ids)&&r.ids.length>0&&r.ids.length<=1000&&r.ids.every(id=>typeof id==='string'&&questions.has(id))&&Array.isArray(r.answers)&&r.answers.length<=r.ids.length&&r.answers.every(a=>typeof a==='string')&&['choice','write','mixed'].includes(r.mode)&&typeof r.name==='string')
const active=()=>{const r=read(listKey,null);return validRun(r)?r:null}
const normalize=s=>s.trim().normalize('NFC').replace(/\s+/g,' ').toLocaleLowerCase('es')
const correct=(k,s)=>[question(k)[2],question(k)[7]].some(v=>v&&normalize(s)===normalize(v))
function arrange(ids,n){
 const stats=read('grammarStats'),errors=read('errorsV3'),now=Date.now()
 const rank=k=>{
  const s=stats[k],e=errors[k]
  if(e&&!e.done)return -3
  if(s?.due<=now)return -2
  if(!s)return /-([45]|[cv]\d+)$/.test(k)?-1:0
  return 1
 }
 const a=ids.map(k=>[k,rank(k),Math.random()])
 a.sort((a,b)=>a[1]-b[1]||a[2]-b[2])
 // Spread equivalent frames across the set while retaining error/due priority.
 const result=[]
 for(const group of [-3,-2,-1,0,1]){
  const pending=a.filter(x=>x[1]===group).map(x=>x[0])
  while(pending.length&&result.length<n){
   const seen=new Set()
   for(let i=0;i<pending.length&&result.length<n;){
    const key=pending[i].split('-')[0]
    if(seen.has(key)){i++;continue}
    seen.add(key)
    result.push(pending.splice(i,1)[0])
   }
  }
 }
 return result
}
function start(c,ids,name,mode='choice',n=ids.length){
 if(!ids.length)return
 const run={ids:arrange([...new Set(ids)],n),answers:[],name,mode}
 save(listKey,run)
 c.show('grammar',{run:true})
}
function record(c,k,answer,startTime){
 const ok=correct(k,answer),now=Date.now()
 const errors=read('errorsV3'),old=errors[k],stats=read('grammarStats')
 if(!ok||old){
  errors[k]={...old,done:ok,count:(old?.count||0)+Number(!ok),answer:ok?old.answer:answer,at:ok?old.at:now}
  save('errorsV3',errors)
 }
 const prev=stats[k]||{},streak=ok?(prev.streak||0)+1:0
 stats[k]={n:(prev.n||0)+1,right:(prev.right||0)+Number(ok),streak,at:now,due:now+[0,1,3,7,14,30][Math.min(streak,5)]*86400000}
 save('grammarStats',stats)
 log({type:'grammar',i:k,ok,answer,ms:now-startTime})
 c.setCompleted('grammar')
}
const menu=(current='')=>`<div class="gm-menu">${[['library','语法库'],['drill','练习库'],['saved','收藏']].map(([id,label])=>btn(`data-goto="${id}" aria-pressed="${current===id}"`,label)).join('')}</div>`
const go=(c,opts)=>c.show('grammar',opts)
function bindMenu(c){
 on('[data-goto]',el=>go(c,{tab:el.dataset.goto}))
 on('[data-open-lesson]',el=>go(c,{lesson:el.dataset.openLesson}))
 on('[data-continue-run]',()=>go(c,{run:true}))
}
const header=(tab,name,meta)=>`<div class="gm-head"><div><div class="gm-cap">GRAMÁTICA　/　${esc(meta)}</div><h1>${esc(name)}</h1></div>${menu(tab)}</div>`
const empty='没有符合条件的语法点。试试切换级别或缩短关键词。'
const favs=()=>new Set(read('grammarStars',[]))
function library(c,tab){
 const state=read('grammarView'),saved=favs()
 let level=levels.includes(state.level)?state.level:'',topic=state.topic||'',query=state.query||''
 if(c.options.lesson){level='';topic='';query=''}
 if(tab==='saved'){level='';topic='';query=''}
 const all=tab==='saved'?lessons.filter(l=>saved.has(l.id)):lessons
 const groups=[...new Set(lessons.map(l=>l.group))]
 let current=byId.get(c.options.lesson||state.id)
 const run=active()
 c.shell(`<div class="gm">${header(tab,tab==='drill'?'语法练习库':tab==='saved'?'收藏的语法':'语法库',lessons.length+' 个知识点　·　'+(questions.size-taller.length)+' 道配套题')}
 <div class="gm-bar"><div class="gm-level">${['',...levels].map(k=>btn(`data-level-filter="${k}"`,k||'全部')).join('')}</div><select id="gm-group" aria-label="按语法主题筛选"><option value="">全部主题</option>${groups.map(g=>`<option>${esc(g)}</option>`).join('')}</select><input id="gm-search" type="search" aria-label="检索语法库" placeholder="搜索语法、例句或用法"></div>
 ${run&&run.answers.length<run.ids.length?`<div class="gm-resume">${btn('data-continue-run','继续练习 · '+run.name+'　'+run.answers.length+'/'+run.ids.length)}<span>开始另一组会替换未完成的进度，已答记录保留。</span></div>`:''}
 <div class="gm-layout"><aside><div class="gm-count" aria-live="polite"></div><div id="gm-list"></div></aside><div class="gm-content"></div></div>
 <details class="gm-notes"><summary>分级、出题与复习说明</summary><p>参考塞万提斯学院课程计划的语法目录，按学习顺序归类。同一种结构会跨级出现，分级仅作学习建议。例句和题目为自编内容。</p>
 ${['a1-a2','b1-b2','c1-c2'].map(k=>`<a target="_blank" rel="noopener" href="https://cvc.cervantes.es/ensenanza/biblioteca_ele/plan_curricular/niveles/02_gramatica_inventario_${k}.htm">${k.toUpperCase()} 原目录 ↗</a>`).join('　')}
 <p>每课用例句生成选词和默写题，另有新语境。部分课还会根据人称、性数或时间关系组合变式。题数按完整西语句子去重统计。另保留 24 道原版语境题，可从练习库选择，切换题型不重复计数。组卷优先选未订正、到期和未做过的题。连续答对后按 1、3、7、14、30 天复习，答错即重新安排。</p></details></div>`)
 const field=$('#gm-search'),group=$('#gm-group'),list=$('#gm-list'),pane=$('.gm-content')
 field.value=query;group.value=topic
 function render(reset=false){
  const terms=fold(query.trim().replace(/[、，,／/]+/g,' ')).split(/\s+/)
  const rank=l=>terms.reduce((sum,t)=>sum+(fold(l.title+' '+l.es).includes(t)?4:fold(l.form).includes(t)?2:0),0)
  const rows=all.filter(l=>(!level||l.level===level)&&(!topic||topic===l.group)&&terms.every(t=>l.index.includes(t)))
  if(query.trim())rows.sort((a,b)=>rank(b)-rank(a))
  if(reset||!rows.includes(current))current=rows[0]
  const stats=read('grammarStats')
  save('grammarView',{level,topic,query,id:current?.id||state.id})
  document.querySelectorAll('[data-level-filter]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.levelFilter===level))
  $('.gm-count').textContent=rows.length+' 个知识点　·　'+rows.reduce((n,l)=>n+l.keys.length,0)+' 题'
  list.innerHTML=rows.map(l=>`<button data-lesson="${l.id}" aria-current="${l===current}"><span>${l.level}　${esc(l.group)}${saved.has(l.id)?'　★':''}</span><strong>${esc(l.title)}</strong><small>${esc(l.es)} · ${l.keys.filter(k=>stats[k]).length}/${l.keys.length}</small></button>`).join('')
  const chosen=list.querySelector('[aria-current=true]')
  if(chosen){
   if(list.scrollWidth>list.clientWidth)list.scrollLeft=chosen.offsetLeft-list.firstChild.offsetLeft
   else if(chosen.offsetTop<list.scrollTop||chosen.offsetTop+chosen.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=chosen.offsetTop
  }
  on('[data-lesson]',el=>{current=byId.get(el.dataset.lesson);render();if(tab==='drill'){$('#gm-scope').value='one';$('#gm-scope').onchange()}})
  if(tab==='drill')drill(c,pane,rows,current)
  else if(current)lesson(c,pane,current,rows,saved,tab,render)
  else{
   pane.innerHTML=`<p>${tab==='saved'&&!saved.size?'打开语法库，在知识点标题旁点击「收藏」。':empty}</p>${btn('data-goto="library"','查看全部')}`
   pane.querySelector('button').onclick=()=>{save('grammarView',{});go(c,{tab:'library'})}
  }
 }
 field.oninput=()=>{query=field.value;render(true)}
 group.onchange=()=>{topic=group.value;render(true)}
 on('[data-level-filter]',el=>{level=el.dataset.levelFilter;render(true)})
 bindMenu(c);render()
}

function lesson(c,pane,l,rows,saved,tab,render){
 const stats=read('grammarStats'),n=rows.indexOf(l),next=rows[n+1],prior=rows[n-1]
 const attempts=l.keys.map(k=>stats[k]).filter(Boolean)
 const errors=read('errorsV3'),misses=l.keys.filter(k=>errors[k]?.done===false),pair=pairs[l.id]
 const star=saved.has(l.id)
 pane.innerHTML=`<section class="gm-article">
  <div class="gm-line"><div class="gm-cap">${l.level}　/　${esc(l.es)}</div>${btn(`id="gm-star" aria-pressed="${star}"`,star?'已收藏':'收藏')}</div>
  <h2>${esc(l.title)}</h2>
  <div class="gm-lead" lang="es">${marked(...l.examples[0])}</div>
  <p class="gm-zh">${esc(l.examples[0][3])}</p><details><summary>看这句话的解析</summary>${esc(l.examples[0][4])}</details>
  <h3>为什么这样说</h3><p>${esc(l.logic)}</p>
  <div class="gm-form"><b>常用结构</b><span>${esc(l.form)}</span></div>
  <p class="gm-bridge">${esc(l.bridge)}</p>
  ${pair?`<div class="gm-pair"><h3>换个说法，意思怎么变？</h3><div lang="es">${esc(pair[0])}</div><p>${esc(pair[1])}</p><div lang="es">${esc(pair[2])}</div><p>${esc(pair[3])}</p><p>${esc(pair[4])}</p></div>`:''}
  <div class="gm-actions">${btn('id="gm-practice"','练这一课 · '+l.keys.length+' 题','primary')}${btn('id="gm-transfer"','只练新语境')}${misses.length?btn('id="gm-fix"','重做 '+misses.length+' 道错题'):''}
  <small>已练 ${attempts.length} / ${l.keys.length}</small></div>
  <div class="gm-line"><h3>放进句子里</h3>${btn('id="gm-mask" aria-pressed="false"','遮住关键形式')}</div>
  <ol class="gm-examples">${l.examples.slice(1,4).map(([p,a,b,z,why])=>`<li><div lang="es">${marked(p,a)}</div><p>${esc(z)}</p><details><summary>为什么用这个形式</summary>${esc(why)}</details></li>`).join('')}</ol>
  <div class="gm-actions">${prior?btn(`data-neighbor="${prior.id}"`,'← 上一课'):''}${next?btn(`data-neighbor="${next.id}"`,'下一课 · '+next.title+' →'):''}</div>
 </section>`
 $('#gm-star').onclick=()=>{
  if(star)saved.delete(l.id);else saved.add(l.id)
  save('grammarStars',[...saved])
  if(tab==='saved')go(c,{tab});else render()
 }
 $('#gm-practice').onclick=()=>start(c,l.keys,l.title)
 $('#gm-transfer').onclick=()=>start(c,l.keys.slice(4),l.title+' · 新语境')
 if(misses.length)$('#gm-fix').onclick=()=>start(c,misses,l.title+' · 错题')
 $('#gm-mask').onclick=e=>{
  const hide=e.target.getAttribute('aria-pressed')!=='true'
  e.target.setAttribute('aria-pressed',hide)
  e.target.textContent=hide?'显示关键形式':'遮住关键形式'
  pane.querySelectorAll('mark').forEach((m,i)=>m.textContent=hide?'_____':l.examples[i][1])
 }
 on('[data-neighbor]',el=>{listPick(el.dataset.neighbor);window.scrollTo(0,0)})
 function listPick(id){document.querySelector(`[data-lesson="${id}"]`)?.click()}
}
function drill(c,pane,rows,l){
 const keys=rows.flatMap(x=>x.keys),stats=read('grammarStats'),errors=read('errorsV3')
 const old=taller.map((_,i)=>String(i))
 const pools={range:keys,one:l?.keys||[],fresh:keys.filter(k=>!stats[k]),due:keys.filter(k=>stats[k]?.due<=Date.now()),wrong:keys.filter(k=>errors[k]&&!errors[k].done),legacy:old}
 const names={range:'综合练习',one:l?.title||'本课',fresh:'未练过',due:'到期复习',wrong:'未订正',legacy:'原版语境题 · 不限级别'}
 const count=keys.reduce((n,k)=>n+(stats[k]?.n||0),0)
 const right=keys.reduce((n,k)=>n+(stats[k]?.right||0),0)
 pane.innerHTML=`<div class="gm-cap">PRÁCTICA　/　${keys.length} 题</div><h2>生成一组练习</h2>
 <p>${keys.length?`范围内已练 ${keys.length-pools.fresh.length} 题，累计答对 ${right} / ${count} 次。${pools.wrong.length} 道待订正。`:empty}</p>
 <div class="gm-settings"><label>选题范围<select id="gm-scope">${Object.keys(pools).map(k=>`<option value="${k}" ${!pools[k].length?'disabled':''}>${esc(names[k])}（${pools[k].length}）</option>`).join('')}</select></label>
 <label>练习方式<select id="gm-mode"><option value="choice">选词填空</option><option value="write">默写关键形式</option><option value="mixed">交替练习</option></select></label>
 <label>题量<select id="gm-n">${[5,10,20,30].map(n=>`<option value="${n}">${n} 题</option>`).join('')}</select></label></div>
 <p class="gm-bridge">优先抽取错题和到期题，再补充新语境。选中目录中的一课可单独练习。默写只核对指定形式，保留重音，可先看候选词。</p>
 ${btn('id="gm-build"','生成练习','primary')}
 <h3>复习顺序</h3>
 <p>${pools.due.length?'已到期 '+pools.due.length+' 题。':'当前范围没有到期题。'}${keys.length?'下一组优先练习下列内容。':''}</p>
 ${[...new Set(arrange(keys,16).map(k=>lessonFor.get(k)))].slice(0,4).map(x=>btn(`data-preview="${x.id}"`,x.level+' · '+x.title,'gm-related')).join('')}`
 const scope=$('#gm-scope')
 const update=()=>{
  const n=Math.min(+$('#gm-n').value,pools[scope.value].length)
  $('#gm-build').textContent='生成练习 · '+n+' 题'
 }
 update();scope.onchange=update;$('#gm-n').onchange=update
 $('#gm-build').onclick=()=>start(c,pools[scope.value],names[scope.value],$('#gm-mode').value,+$('#gm-n').value)
 on('[data-preview]',el=>go(c,{lesson:el.dataset.preview}))
}
function quiz(c,run,single){
 const pos=run.answers.length,ids=run.ids,done=pos===ids.length
 const right=run.answers.filter((a,i)=>correct(ids[i],a)).length
 const wrap=body=>{
  c.shell(`<div class="gm gm-quiz">${header('drill',run.name,done?'RESUMEN':(pos+1)+' / '+ids.length)}<progress max="${ids.length}" value="${pos}" aria-label="已完成题量"></progress>${body}</div>`)
  bindMenu(c)
 }
 if(done){
  const missed=ids.filter((id,i)=>!correct(id,run.answers[i]))
  wrap(`<h2>本组答对 ${right} / ${ids.length}</h2>
  <div class="gm-actions">${missed.length?btn('id="gm-again"','重做错题','primary'):''}${btn('id="gm-another"','再生成一组')}</div>
  ${ids.map((id,i)=>{
   const [title,p,a,b,z,why]=question(id)
   return `<details class="gm-result"><summary>${correct(id,run.answers[i])?'答对':'待订正'}　${esc(title)}　·　${esc(p)}</summary><p>你的答案　${esc(run.answers[i])}</p><div lang="es">${marked(p,a)}</div><p>${esc(z)}</p><p>${esc(why)}</p>${lessonLink(id)}</details>`
  }).join('')}`)
  if(missed.length)$('#gm-again').onclick=()=>start(c,missed,'本组错题',run.mode)
  $('#gm-another').onclick=()=>go(c,{tab:'drill'})
  on('[data-revisit]',el=>go(c,{lesson:el.dataset.revisit}))
  return
 }
 const k=ids[pos],l=lessonFor.get(k)
 const [title,p,a,b,z,why,other]=question(k)
 const writing=run.mode==='write'||(run.mode==='mixed'&&pos%2)
 const choices=Math.random()<.5?[a,b]:[b,a]
 const started=Date.now()
 wrap(`<section class="gm-task"><div class="gm-cap">${l?l.level+'　/　':''}${esc(title)}</div>
 <div class="gm-sentence" lang="es">${esc(p)}</div><p>${esc(z)}</p>
 ${writing?`<form id="gm-answer"><label>默写指定形式<input lang="es" required maxlength="160" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="保留重音符号"></label><button class="primary">核对</button></form><details><summary>查看两种候选形式</summary>${choices.map(esc).join('　/　')}</details>`:`<div class="gm-actions">${choices.map((v,i)=>btn(`data-pick="${i}" lang="es"`,v)).join('')}</div>`}
 <div id="explain" aria-live="polite"></div></section>`)
 let answered=false
 function submit(answer){
  if(answered||!answer.trim())return
  answered=true
  const ok=correct(k,answer)
  record(c,k,answer,started)
  run.answers.push(answer)
  if(!single)save(listKey,run)
  document.querySelectorAll('.gm-task button,.gm-task input').forEach(el=>el.disabled=true)
  $('.gm-quiz progress').value=pos+1
  $('#explain').innerHTML=`<h3 class="${ok?'gm-ok':'gm-miss'}">${ok?'答对了':writing?'和目标形式不同 · '+esc(a):'这里用 '+esc(a)}</h3>
   <div lang="es" class="gm-lead">${marked(p,a)}</div><p>${esc(why)}</p>
   ${writing&&!ok?'<p>本题按指定形式核对。存在其他合理表达时，请结合语境判断。</p>':''}
   ${l?`<p class="gm-bridge">${esc(l.logic)}</p>`:''}
   <h3>换个语境</h3><p>${esc(other)}</p>
   <div class="gm-actions">${btn('id="next"',single?'回到错题本':pos+1===ids.length?'本组回顾':'下一题','primary')}${lessonLink(k)}</div>`
  $('#next').onclick=()=>single?c.show('errors'):go(c,{run:true})
  on('[data-revisit]',el=>go(c,{lesson:el.dataset.revisit}))
  $('#next').focus({preventScroll:true})
  $('#explain').scrollIntoView({block:'nearest'})
 }
 if(writing)$('#gm-answer').onsubmit=e=>{e.preventDefault();submit(e.target.querySelector('input').value.trim())}
 else on('[data-pick]',el=>submit(choices[+el.dataset.pick]))
}
function grammar(c){
 const o=c.options
 if(o.i!=null&&question(o.i))return quiz(c,{ids:[String(o.i)],answers:[],mode:'choice',name:'语境练习'},true)
 if(o.run&&active())return quiz(c,active(),false)
 library(c,['saved','drill'].includes(o.tab)?o.tab:'library')
}
Object.assign(workshop,{grammar,question,lessonLink,lessonSearch,validRun,grammarQuestions:questions})
})()
